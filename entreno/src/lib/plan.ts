// Plan en uso. La primera vez se copia programa.json a IndexedDB (con un uid
// estable por ítem). Si el plan no se ha editado y programa.json cambia, se
// actualiza solo; si se ha editado, se avisa y se conserva lo editado.
import { db, sello, type Contenido, type EntrenoDB } from './db';
import { asignarUids, faltanUids, validarPrograma, type Programa } from './programa';

export interface Original {
  programa: Programa;
  firma: string;
}

export async function leerProgramaOriginal(url = `${import.meta.env.BASE_URL}programa.json`): Promise<Original> {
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

async function guardarOriginal(base: EntrenoDB, o: Original, previo?: Contenido) {
  const reg: Contenido = { ...sello('plan'), programa: asignarUids(o.programa), editado: false, firma: o.firma };
  if (previo) reg.creadoEn = previo.creadoEn;
  await base.contenido.put(reg);
  return reg.programa;
}

export interface EstadoPlan {
  programa: Programa;
  /** El plan está editado y hay un programa.json distinto del que se partió. */
  hayVersionNueva: boolean;
}

export async function cargarPlan(base: EntrenoDB = db, leer: () => Promise<Original> = leerProgramaOriginal): Promise<EstadoPlan> {
  const guardado = await base.contenido.get('plan');
  let original: Original | null = null;
  try {
    original = await leer();
  } catch (e) {
    if (!guardado) throw e;
    console.warn(e); // sin red y sin caché: seguimos con lo guardado
  }
  if (original && (!guardado || (!guardado.editado && guardado.firma !== original.firma)))
    return { programa: await guardarOriginal(base, original, guardado), hayVersionNueva: false };
  let programa = guardado!.programa;
  // Planes guardados antes de existir los uid: se les da su posición (la de siempre).
  if (faltanUids(programa)) {
    programa = asignarUids(programa);
    await base.contenido.update('plan', { programa });
  }
  return { programa, hayVersionNueva: !!original && guardado!.editado && guardado!.firma !== original.firma };
}

/** Guarda el plan editado. Rechaza planes que no pasan la validación. */
export async function guardarPlan(programa: Programa, base: EntrenoDB = db) {
  const errores = validarPrograma(programa);
  if (errores.length) throw new Error(errores.join('\n'));
  await base.contenido.update('plan', { programa, editado: true, actualizadoEn: Date.now() });
}

/** Vuelve al programa.json original (el registro no se toca). */
export async function restaurarPlan(base: EntrenoDB = db, leer: () => Promise<Original> = leerProgramaOriginal) {
  const o = await leer();
  return guardarOriginal(base, o, await base.contenido.get('plan'));
}
