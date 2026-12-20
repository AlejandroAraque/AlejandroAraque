// Carga del plan: la primera vez copia programa.json a IndexedDB. Si el plan
// no se ha editado y programa.json cambia (nueva versión), se actualiza solo.
import { db, sello, type EntrenoDB } from './db';
import { validarPrograma, type Programa } from './programa';

export async function leerProgramaOriginal(url = '/programa.json'): Promise<{ programa: Programa; firma: string }> {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se pudo leer programa.json (${r.status})`);
  const texto = await r.text();
  const programa = JSON.parse(texto) as Programa;
  const errores = validarPrograma(programa);
  if (errores.length) throw new Error(`programa.json no es válido:\n${errores.join('\n')}`);
  return { programa, firma: firmar(texto) };
}

/** Hash corto (FNV-1a) para detectar cambios en programa.json. */
export function firmar(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

export async function cargarPlan(
  base: EntrenoDB = db,
  leer: () => Promise<{ programa: Programa; firma: string }> = leerProgramaOriginal,
): Promise<Programa> {
  const guardado = await base.contenido.get('plan');
  let original: { programa: Programa; firma: string } | null = null;
  try {
    original = await leer();
  } catch (e) {
    if (!guardado) throw e;
    console.warn(e); // sin red y sin caché: seguimos con lo guardado
  }
  if (original && (!guardado || (!guardado.editado && guardado.firma !== original.firma))) {
    const reg = { ...sello('plan'), programa: original.programa, editado: false, firma: original.firma };
    if (guardado) reg.creadoEn = guardado.creadoEn;
    await base.contenido.put(reg);
    return original.programa;
  }
  return guardado!.programa;
}
