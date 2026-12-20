// Plan en uso. La primera vez se copia programa.json a IndexedDB (con un uid
// estable por ítem). Si el plan no se ha editado y programa.json cambia, se
// actualiza solo; si se ha editado, se avisa y se conserva lo editado.
import { db, sello, type Contenido, type EntrenoDB } from './db';
import { asignarUids, faltanUids, validarPrograma, type Programa, type Sesion } from './programa';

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

/** El plan sin las rutinas propias (lo que viene de programa.json, editado o no). */
const sinPropias = (p: Programa) => ({ ...p, sesiones: p.sesiones.filter((s) => !s.propia) });

/**
 * Rutinas propias de un plan, adaptadas a otro catálogo: se quitan ejercicios y
 * alternativas que ya no existan.
 */
function propiasPara(previo: Programa | undefined, catalogo: Programa): Sesion[] {
  const ej = new Set(catalogo.ejercicios.map((e) => e.id));
  return (previo?.sesiones ?? [])
    .filter((s) => s.propia)
    .map((s) => ({
      ...s,
      bloques: s.bloques?.map((b) => ({
        ...b,
        items: b.items.filter((it) => ej.has(it.ejercicio)).map((it) => ({ ...it, alternativas: it.alternativas.filter((a) => ej.has(a.ejercicio)) })),
      })),
    }));
}

async function guardarOriginal(base: EntrenoDB, o: Original, previo?: Contenido) {
  const nuevo = asignarUids(o.programa);
  // Las rutinas propias se conservan al actualizar o restaurar el plan.
  nuevo.sesiones = [...nuevo.sesiones, ...propiasPara(previo?.programa, nuevo)];
  const reg: Contenido = { ...sello('plan'), programa: nuevo, editado: false, firma: o.firma };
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

/**
 * Guarda el plan. Rechaza planes que no pasan la validación. Solo cuenta como
 * «editado» si cambia lo que viene de programa.json; crear o tocar rutinas propias no.
 */
export async function guardarPlan(programa: Programa, base: EntrenoDB = db) {
  const errores = validarPrograma(programa);
  if (errores.length) throw new Error(errores.join('\n'));
  const previo = await base.contenido.get('plan');
  const editado = !!previo?.editado || JSON.stringify(sinPropias(programa)) !== JSON.stringify(previo && sinPropias(previo.programa));
  await base.contenido.update('plan', { programa, editado, actualizadoEn: Date.now() });
}

/** Vuelve al programa.json original (el registro no se toca). */
export async function restaurarPlan(base: EntrenoDB = db, leer: () => Promise<Original> = leerProgramaOriginal) {
  const o = await leer();
  return guardarOriginal(base, o, await base.contenido.get('plan'));
}
