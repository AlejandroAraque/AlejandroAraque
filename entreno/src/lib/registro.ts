// Escrituras del registro. Ids deterministas: así guardar es siempre un upsert
// y el id de la sesión empieza por su fecha (ordenar por id = ordenar por fecha).
import { db as dbPorDefecto, sello, type Ajuste, type CheckRodilla, type EntrenoDB, type Serie } from './db';
import { sumarDias, type Fecha } from './fecha';
import type { Futsal, Partido } from './programa';
import type { Carga } from './reglas';

export const idSesion = (fecha: Fecha, sesionId: string) => `${fecha}|${sesionId}`;
export const idSerie = (shId: string, itemRef: string, orden: number) => `${shId}|${itemRef}|${orden}`;
export const fechaDeSesion = (shId: string): Fecha => shId.slice(0, 10);
export const sesionIdDe = (shId: string) => shId.slice(11);

export type CamposSerie = Pick<Serie, 'kg' | 'reps' | 'segundos' | 'metros' | 'rir' | 'dolor' | 'hecha'>;

export async function asegurarSesion(base: EntrenoDB, fecha: Fecha, sesionId: string) {
  const id = idSesion(fecha, sesionId);
  const ahora = Date.now();
  const s = await base.sesionesHechas.get(id);
  if (s) {
    await base.sesionesHechas.update(id, { fin: ahora, actualizadoEn: ahora });
    return id;
  }
  await base.sesionesHechas.put({ ...sello(id), fecha, sesionId, inicio: ahora, fin: ahora, nota: '', notaSiguiente: '' });
  return id;
}

export async function guardarSerie(
  p: { fecha: Fecha; sesionId: string; itemRef: string; ejercicioId: string; orden: number; campos: CamposSerie; ts?: number },
  base: EntrenoDB = dbPorDefecto,
) {
  await base.transaction('rw', base.sesionesHechas, base.series, async () => {
    const shId = await asegurarSesion(base, p.fecha, p.sesionId);
    const id = idSerie(shId, p.itemRef, p.orden);
    const previa = await base.series.get(id);
    await base.series.put({
      ...(previa ?? sello(id)),
      actualizadoEn: p.ts ?? Date.now(),
      sesionHechaId: shId,
      itemRef: p.itemRef,
      ejercicioId: p.ejercicioId,
      orden: p.orden,
      ...p.campos,
    });
  });
}

export async function borrarSerie(fecha: Fecha, sesionId: string, itemRef: string, orden: number, base: EntrenoDB = dbPorDefecto) {
  await base.series.delete(idSerie(idSesion(fecha, sesionId), itemRef, orden));
}

export async function guardarNotaSesion(
  fecha: Fecha,
  sesionId: string,
  campos: { nota?: string; notaSiguiente?: string },
  base: EntrenoDB = dbPorDefecto,
) {
  await base.transaction('rw', base.sesionesHechas, async () => {
    const id = await asegurarSesion(base, fecha, sesionId);
    await base.sesionesHechas.update(id, { ...campos, actualizadoEn: Date.now() });
  });
}

export async function guardarNotaEjercicio(fecha: Fecha, sesionId: string, ejercicioId: string, texto: string, base: EntrenoDB = dbPorDefecto) {
  await base.transaction('rw', base.sesionesHechas, base.notasEjercicio, async () => {
    const shId = await asegurarSesion(base, fecha, sesionId);
    const id = `${shId}|${ejercicioId}`;
    if (!texto.trim()) return base.notasEjercicio.delete(id);
    const previa = await base.notasEjercicio.get(id);
    await base.notasEjercicio.put({ ...(previa ?? sello(id)), actualizadoEn: Date.now(), sesionHechaId: shId, ejercicioId, fecha, texto });
  });
}

/** Elegir alternativa (o volver al original con elegido = null). */
export async function elegir(original: string, elegido: string | null, base: EntrenoDB = dbPorDefecto) {
  if (!elegido || elegido === original) return base.elecciones.delete(original);
  const previa = await base.elecciones.get(original);
  await base.elecciones.put({ ...(previa ?? sello(original)), actualizadoEn: Date.now(), ejercicioOriginalId: original, ejercicioElegidoId: elegido });
}

export async function guardarSemana(lunes: Fecha, partido: Partido, futsal: Futsal, base: EntrenoDB = dbPorDefecto) {
  const previa = await base.semanas.get(lunes);
  await base.semanas.put({ ...(previa ?? sello(lunes)), actualizadoEn: Date.now(), lunes, partido, futsal });
}

export async function guardarCheck(fecha: Fecha, estado: CheckRodilla['estado'], base: EntrenoDB = dbPorDefecto) {
  const previa = await base.checksRodilla.get(fecha);
  await base.checksRodilla.put({ ...(previa ?? sello(fecha)), actualizadoEn: Date.now(), fecha, estado });
}

// --- Ajustes --------------------------------------------------------------
export interface Ajustes {
  descanso: number;
  escalones: Record<string, Partial<Carga>>;
  tema: 'auto' | 'light' | 'dark';
  /** Cuándo se exportó la última copia (ISO). */
  ultimaCopia?: string;
}
export const AJUSTES_POR_DEFECTO: Ajustes = { descanso: 90, escalones: {}, tema: 'auto' };

export function leerAjustes(filas: Ajuste[]): Ajustes {
  const a: Record<string, unknown> = { ...AJUSTES_POR_DEFECTO };
  for (const f of filas) a[f.id] = f.valor;
  return a as unknown as Ajustes;
}

export async function guardarAjuste<K extends keyof Ajustes>(clave: K, valor: Ajustes[K], base: EntrenoDB = dbPorDefecto) {
  const previa = await base.ajustes.get(clave);
  await base.ajustes.put({ ...(previa ?? sello(clave)), actualizadoEn: Date.now(), valor });
}

// --- Días cambiados a mano --------------------------------------------------
/** Fija las sesiones de un día (sustituyen a las del escenario). */
export async function guardarDia(fecha: Fecha, sesiones: string[], base: EntrenoDB = dbPorDefecto) {
  if (!sesiones.length) return quitarDia(fecha, base);
  const previo = await base.dias.get(fecha);
  await base.dias.put({ ...(previo ?? sello(fecha)), actualizadoEn: Date.now(), fecha, sesiones });
}

/** El día vuelve a lo que diga el escenario de la semana. */
export async function quitarDia(fecha: Fecha, base: EntrenoDB = dbPorDefecto) {
  await base.dias.delete(fecha);
}

/** Intercambia las sesiones de dos días (p. ej. pierna del lunes por Sup A del miércoles). */
export async function intercambiarDias(a: { fecha: Fecha; ids: string[] }, b: { fecha: Fecha; ids: string[] }, base: EntrenoDB = dbPorDefecto) {
  await base.transaction('rw', base.dias, async () => {
    await guardarDia(a.fecha, b.ids, base);
    await guardarDia(b.fecha, a.ids, base);
  });
}

/**
 * Cambia partido/futsal de una semana sin mover lo ya entrenado: los días
 * pasados con algo registrado que cambiarían se fijan con lo que tenían (para
 * cuando se aplaza un partido a mitad de semana). Los días sin registro siguen el escenario nuevo.
 */
export async function cambiarSemanaConservando(
  lunes: Fecha,
  antes: (fecha: Fecha) => { ids: string[]; cambiado: boolean },
  despues: (fecha: Fecha) => string[],
  conRegistro: (fecha: Fecha) => boolean,
  hoy: Fecha,
  partido: Partido,
  futsal: Futsal,
  base: EntrenoDB = dbPorDefecto,
) {
  await base.transaction('rw', base.dias, base.semanas, async () => {
    for (let i = 0; i < 7; i++) {
      const f = sumarDias(lunes, i);
      if (f >= hoy) break;
      const a = antes(f);
      if (conRegistro(f) && !a.cambiado && a.ids.join() !== despues(f).join()) await guardarDia(f, a.ids, base);
    }
    await guardarSemana(lunes, partido, futsal, base);
  });
}
