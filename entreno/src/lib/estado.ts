// Todo el registro en memoria, vivo (se recalcula cuando cambia IndexedDB).
// Para una sola persona son pocos miles de filas: leerlo entero es lo simple.
import { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import type { SerieRegistro } from './analisis';
import { db, type CheckRodilla, type Dia, type Eleccion, type NotaEjercicio, type Semana, type Serie, type SesionHecha, type Test } from './db';
import { diaSemana, lunesDe, sumarDias, type Fecha } from './fecha';
import { sesionesDelDia, type Futsal, type Item, type Partido, type Programa } from './programa';
import { leerDosis } from './dosis';
import { esSesionDePierna, rodillaPeorPendiente } from './reglas';
import { SEMANA_POR_DEFECTO } from './semanas';
import { fechaDeSesion, leerAjustes, type Ajustes } from './registro';

export interface Datos {
  sesiones: SesionHecha[];
  series: Serie[];
  notas: NotaEjercicio[];
  elecciones: Map<string, string>;
  checks: CheckRodilla[];
  tests: Test[];
  semanas: Semana[];
  /** Días cambiados a mano, por fecha. */
  dias: Map<Fecha, Dia>;
  ajustes: Ajustes;
}

export function useLive<T>(fn: () => Promise<T>, deps: unknown[]): T | undefined {
  const [v, setV] = useState<T>();
  useEffect(() => {
    const sub = liveQuery(fn).subscribe({ next: setV, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
  }, deps);
  return v;
}

export async function leerDatos(): Promise<Datos> {
  const [sesiones, series, notas, elecciones, checks, tests, semanas, ajustes, dias] = await Promise.all([
    db.sesionesHechas.toArray(),
    db.series.toArray(),
    db.notasEjercicio.toArray(),
    db.elecciones.toArray(),
    db.checksRodilla.toArray(),
    db.tests.toArray(),
    db.semanas.toArray(),
    db.ajustes.toArray(),
    db.dias.toArray(),
  ]);
  return {
    sesiones,
    series,
    notas,
    elecciones: new Map(elecciones.map((e: Eleccion) => [e.ejercicioOriginalId, e.ejercicioElegidoId])),
    checks,
    tests,
    semanas,
    dias: new Map(dias.map((x) => [x.fecha, x])),
    ajustes: leerAjustes(ajustes),
  };
}

export const useDatos = () => useLive(leerDatos, []);

// --- Derivados ------------------------------------------------------------
export const conFecha = (series: Serie[]): SerieRegistro[] =>
  series.map((s) => ({ ...s, fecha: fechaDeSesion(s.sesionHechaId) }));

/** Series de la sesión anterior en la que se hizo ese ejercicio (anterior a `antesDe`, un id de sesión). */
export function seriesPrevias(d: Datos, ejercicioId: string, antesDe: string): Serie[] {
  let mejor: string | null = null;
  for (const s of d.series)
    if (s.ejercicioId === ejercicioId && s.sesionHechaId < antesDe && (!mejor || s.sesionHechaId > mejor)) mejor = s.sesionHechaId;
  return mejor ? d.series.filter((s) => s.sesionHechaId === mejor && s.ejercicioId === ejercicioId).sort((a, b) => a.orden - b.orden) : [];
}

/** Fechas con alguna serie hecha. */
export function fechasEntrenadas(d: Datos, filtro: (sesionId: string) => boolean = () => true): Fecha[] {
  const ids = new Set(d.series.filter((s) => s.hecha).map((s) => s.sesionHechaId));
  return [...new Set(d.sesiones.filter((s) => ids.has(s.id) && filtro(s.sesionId)).map((s) => s.fecha))].sort();
}

export const ultimoEntreno = (d: Datos, antesDe: Fecha): Fecha | null =>
  fechasEntrenadas(d).filter((f) => f < antesDe).at(-1) ?? null;

export const rodillaPeor = (d: Datos, hoy: Fecha) =>
  rodillaPeorPendiente(d.checks, fechasEntrenadas(d, esSesionDePierna), hoy);

/** Último dolor anotado ese día (para precargar el campo). */
export function ultimoDolorDelDia(d: Datos, fecha: Fecha): number | null {
  const delDia = d.series.filter((s) => s.dolor != null && fechaDeSesion(s.sesionHechaId) === fecha);
  return delDia.sort((a, b) => a.actualizadoEn - b.actualizadoEn).at(-1)?.dolor ?? null;
}

/** Última nota de ese ejercicio en una sesión anterior. */
export function notaPrevia(d: Datos, ejercicioId: string, antesDe: string): NotaEjercicio | null {
  return d.notas.filter((n) => n.ejercicioId === ejercicioId && n.sesionHechaId < antesDe).sort((a, b) => a.sesionHechaId.localeCompare(b.sesionHechaId)).at(-1) ?? null;
}

/** Nota «para el próximo día» del último día entrenado antes de `fecha` (si es de las dos últimas semanas). */
export function notaParaHoy(d: Datos, fecha: Fecha): SesionHecha | null {
  const previas = d.sesiones.filter((s) => s.fecha < fecha && s.notaSiguiente?.trim()).sort((a, b) => a.id.localeCompare(b.id));
  const ultima = previas.at(-1);
  if (!ultima) return null;
  const masReciente = d.sesiones.filter((s) => s.fecha < fecha).sort((a, b) => a.id.localeCompare(b.id)).at(-1);
  return masReciente && masReciente.fecha === ultima.fecha ? ultima : null;
}

/** Elección de la semana: la suya o la de la última semana anterior guardada. */
export function semanaDe(d: Datos, lunes: Fecha): { partido: Partido; futsal: Futsal; propia: boolean; heredada: boolean } {
  const propia = d.semanas.find((s) => s.lunes === lunes);
  if (propia) return { partido: propia.partido, futsal: propia.futsal, propia: true, heredada: false };
  const previa = d.semanas.filter((s) => s.lunes < lunes).sort((a, b) => a.lunes.localeCompare(b.lunes)).at(-1);
  return previa
    ? { partido: previa.partido, futsal: previa.futsal, propia: false, heredada: true }
    : { ...SEMANA_POR_DEFECTO, propia: false, heredada: false };
}


/** Ejercicio y dosis en uso de un ítem (la alternativa elegida si la hay). */
export function enUso(d: Datos, item: Item): { ejercicio: string; dosis: string } {
  const elegido = d.elecciones.get(item.ejercicio);
  const alt = item.alternativas.find((a) => a.ejercicio === elegido);
  return alt ? { ejercicio: alt.ejercicio, dosis: alt.dosis ?? item.dosis } : { ejercicio: item.ejercicio, dosis: item.dosis };
}

/** Filas de series de un ítem en una sesión: las previstas o más si se han añadido. */
export function filasDe(d: Datos, item: Item, shId: string, ref: string): number {
  const plan = leerDosis(enUso(d, item).dosis).series ?? 1;
  const ss = d.series.filter((x) => x.sesionHechaId === shId && x.itemRef === ref);
  return Math.max(plan, ...ss.map((x) => x.orden + 1));
}

/**
 * Sesiones de una fecha: las elegidas a mano para ese día si las hay (y siguen
 * existiendo en el plan), si no las del escenario de su semana.
 */
export function sesionesDeFecha(p: Programa, d: Datos, fecha: Fecha): { ids: string[]; cambiado: boolean } {
  const ses = new Set(p.sesiones.map((s) => s.id));
  const propio = d.dias.get(fecha)?.sesiones.filter((id) => ses.has(id));
  if (propio?.length) return { ids: propio, cambiado: true };
  const sem = semanaDe(d, lunesDe(fecha));
  return { ids: sesionesDelDia(p, sem.partido, sem.futsal, diaSemana(fecha)), cambiado: false };
}

/**
 * Partido y futsal que de verdad tiene la semana. Sin días cambiados es la
 * elección de la semana; con días cambiados se mira si queda algún partido o
 * futsal (para el bloque «Extra si no hay partido» y la referencia de volumen).
 */
export function escenarioEfectivo(p: Programa, d: Datos, lunes: Fecha): { partido: Partido; futsal: Futsal } {
  const sem = semanaDe(d, lunes);
  const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  if (!fechas.some((f) => d.dias.has(f))) return { partido: sem.partido, futsal: sem.futsal };
  const todas = fechas.flatMap((f) => sesionesDeFecha(p, d, f).ids);
  const partido: Partido = todas.includes('partido') ? (sem.partido === 'no' ? 'sab' : sem.partido) : 'no';
  const futsal: Futsal = todas.includes('futsal') ? (sem.futsal === 'ninguno' ? 'ambos' : sem.futsal) : 'ninguno';
  return { partido, futsal };
}
