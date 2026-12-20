// Estadísticas: volumen por grupo, dolor medio, e1RM, simetría de los tests.
import { lunesDe, sumarDias, type Fecha } from './fecha';
import type { Programa } from './programa';

export interface SerieRegistro {
  fecha: Fecha;
  itemRef: string;
  ejercicioId: string;
  kg: number | null;
  reps: number | null;
  dolor: number | null;
  hecha: boolean;
  orden?: number;
  segundos?: number | null;
  metros?: number | null;
}

/** itemRef = «sesionId/índiceBloque/índiceÍtem» (índices sobre sesion.bloques). */
export const itemRef = (sesionId: string, bloque: number, item: number) => `${sesionId}/${bloque}/${item}`;

export function bloqueDe(p: Programa, ref: string) {
  const [sid, bi] = ref.split('/');
  return p.sesiones.find((s) => s.id === sid)?.bloques?.[Number(bi)];
}

const NO_CUENTA = /^(Activación|Cierre)/;

/** Series hechas por grupo muscular. Una serie cuenta para todos sus grupos; no cuentan Activación ni Cierre. */
export function volumenPorGrupo(p: Programa, series: SerieRegistro[]): Record<string, number> {
  const ej = new Map(p.ejercicios.map((e) => [e.id, e]));
  const out: Record<string, number> = {};
  for (const s of series) {
    if (!s.hecha) continue;
    const b = bloqueDe(p, s.itemRef);
    if (!b || NO_CUENTA.test(b.titulo)) continue;
    for (const g of ej.get(s.ejercicioId)?.grupos ?? []) out[g] = (out[g] ?? 0) + 1;
  }
  return out;
}

export type Rango = [number, number];
const esRango = (x: unknown): x is Rango => Array.isArray(x) && x.length === 2 && x.every((n) => typeof n === 'number');
const esMapaRangos = (x: unknown): x is Record<string, Rango> =>
  !!x && typeof x === 'object' && !Array.isArray(x) && Object.values(x).length > 0 && Object.values(x).every(esRango);

/** Semana sin futsal ni partido: dos días de pierna. */
export const semanaLibre = (partido: string, futsal: string) => partido === 'no' && futsal === 'ninguno';

/**
 * Rangos de referencia de esa semana. Acepta un mapa directo de rangos o un
 * mapa por escenario, donde la clave que contiene «sin» es la de la semana sin
 * futsal ni partido y la otra, la de semanas con futsal o partido.
 */
export function referenciaDe(p: Programa, partido: string, futsal: string): Record<string, Rango> {
  const r = p.referenciaSeriesSemana;
  if (!r) return {};
  if (esMapaRangos(r)) return r;
  const entradas = Object.entries(r).filter(([, v]) => esMapaRangos(v)) as [string, Record<string, Rango>][];
  const libre = semanaLibre(partido, futsal);
  return entradas.find(([k]) => /sin/i.test(k) === libre)?.[1] ?? {};
}

export type EstadoVolumen = 'bajo' | 'ok' | 'alto' | 'sin-objetivo' | 'referencia';

/** Con referencia no hay aviso por debajo; solo si se pasa del máximo. */
export function estadoReferencia(n: number, ref: Rango): EstadoVolumen {
  return n > ref[1] ? 'alto' : 'referencia';
}
export function estadoVolumen(n: number, objetivo?: [number, number]): EstadoVolumen {
  if (!objetivo) return 'sin-objetivo';
  return n < objetivo[0] ? 'bajo' : n > objetivo[1] ? 'alto' : 'ok';
}

/** Dolor medio por semana (clave: lunes), solo series con dolor anotado. */
export function dolorPorSemana(series: SerieRegistro[]): { lunes: Fecha; media: number; n: number }[] {
  const acc = new Map<Fecha, { s: number; n: number }>();
  for (const x of series) {
    if (x.dolor == null || !x.hecha) continue;
    const k = lunesDe(x.fecha);
    const a = acc.get(k) ?? { s: 0, n: 0 };
    a.s += x.dolor;
    a.n++;
    acc.set(k, a);
  }
  return [...acc.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([lunes, { s, n }]) => ({ lunes, media: s / n, n }));
}

/** Epley: kg × (1 + reps/30). */
export const e1rm = (kg: number, reps: number) => kg * (1 + reps / 30);

export interface PuntoHistorial {
  fecha: Fecha;
  mejorE1rm: number | null;
  maxKg: number | null;
  series: SerieRegistro[];
}

export function historialEjercicio(series: SerieRegistro[], ejercicioId: string): PuntoHistorial[] {
  const porFecha = new Map<Fecha, SerieRegistro[]>();
  for (const s of series) if (s.ejercicioId === ejercicioId && s.hecha) porFecha.set(s.fecha, [...(porFecha.get(s.fecha) ?? []), s]);
  return [...porFecha.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fecha, ss]) => {
      const conKg = ss.filter((s) => s.kg != null && s.kg > 0);
      const e = conKg.filter((s) => s.reps != null && s.reps > 0).map((s) => e1rm(s.kg!, s.reps!));
      return {
        fecha,
        mejorE1rm: e.length ? Math.max(...e) : null,
        maxKg: conKg.length ? Math.max(...conKg.map((s) => s.kg!)) : null,
        series: ss,
      };
    });
}

/** Kilos totales (kg × reps) de las series hechas. */
export const tonelaje = (series: SerieRegistro[]) =>
  series.reduce((t, s) => t + (s.hecha && s.kg && s.reps ? s.kg * s.reps : 0), 0);

// --- Tests de rodilla -----------------------------------------------------
/** Pierna operada: derecha. */
export interface TipoTest {
  id: string;
  grupo: string; // id del test en programa.tests
  nombre: string;
  unidad: string;
  /** En tiempos, menos es mejor. */
  menorEsMejor: boolean;
}

export const TIPOS_TEST: TipoTest[] = [
  { id: 'prensa-unipodal', grupo: 'prensa-unipodal', nombre: 'Prensa a una pierna (60 kg, RIR 2)', unidad: 'reps', menorEsMejor: false },
  { id: 'hop-simple', grupo: 'hop-tests', nombre: 'Hop simple', unidad: 'cm', menorEsMejor: false },
  { id: 'hop-triple', grupo: 'hop-tests', nombre: 'Hop triple', unidad: 'cm', menorEsMejor: false },
  { id: 'hop-cruzado', grupo: 'hop-tests', nombre: 'Hop cruzado', unidad: 'cm', menorEsMejor: false },
  { id: 'hop-6m', grupo: 'hop-tests', nombre: 'Hop 6 m cronometrado', unidad: 's', menorEsMejor: true },
];

export const UMBRAL_SIMETRIA = 90;

/** Índice de simetría: operada / sana × 100 (en tiempos, sana / operada × 100). */
export function simetria(izquierda: number, derecha: number, menorEsMejor = false): number | null {
  if (!(izquierda > 0) || !(derecha > 0)) return null;
  return menorEsMejor ? (izquierda / derecha) * 100 : (derecha / izquierda) * 100;
}

/** Días mínimos hasta el siguiente test a partir de «6-8 semanas», «3-6 meses»… */
export function diasCada(cada: string): number {
  const m = cada.match(/(\d+)(?:\s*-\s*\d+)?\s*(semana|mes|día|dia)/);
  if (!m) return 0;
  const n = Number(m[1]);
  return m[2].startsWith('semana') ? n * 7 : m[2] === 'mes' ? n * 30 : n;
}

export function proximoTest(ultimo: Fecha | null, cada: string): Fecha | null {
  return ultimo ? sumarDias(ultimo, diasCada(cada)) : null;
}
