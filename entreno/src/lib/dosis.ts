// Interpreta las dosis del plan: «3 × 8-10», «3 × 6», «3 × 6-8 por pierna»,
// «2 × 20″ por lado», «3 × 20 m por lado», «5′», «3 rondas», «6 ×», «10 por lado»…

export type Medida = 'reps' | 'segundos' | 'metros';

export interface Dosis {
  /** Series previstas (null si la dosis no lo dice). */
  series: number | null;
  /** Rango objetivo por serie, en la unidad de `medida`. */
  min: number | null;
  max: number | null;
  medida: Medida;
  porLado: boolean;
}

const UNIDAD: Record<string, Medida> = { '″': 'segundos', '"': 'segundos', m: 'metros', '′': 'segundos', "'": 'segundos' };

function objetivo(txt: string): Pick<Dosis, 'min' | 'max' | 'medida'> {
  const m = txt.trim().match(/^(\d+)(?:\s*-\s*(\d+))?\s*(″|"|′|'|m\b)?/);
  if (!m) return { min: null, max: null, medida: 'reps' };
  let min = Number(m[1]);
  let max = m[2] ? Number(m[2]) : min;
  const u = m[3] ?? '';
  if (u === '′' || u === "'") {
    min *= 60;
    max *= 60;
  }
  return { min, max, medida: UNIDAD[u] ?? 'reps' };
}

export function leerDosis(dosis: string | null | undefined): Dosis {
  const d = (dosis ?? '').trim();
  const porLado = /por (lado|pierna|sentido|brazo)/.test(d);
  // «N × …» o «N-M × …»
  const conSeries = d.match(/^(\d+)(?:\s*-\s*\d+)?\s*×\s*(.*)$/);
  if (conSeries) return { series: Number(conSeries[1]), ...objetivo(conSeries[2]), porLado };
  // «3 rondas»
  const rondas = d.match(/^(\d+)\s*rondas?/);
  if (rondas) return { series: Number(rondas[1]), min: null, max: null, medida: 'reps', porLado };
  // Una sola serie: «5′», «10 por lado», «40-60 contactos»
  return { series: 1, ...objetivo(d), porLado };
}

/** Valor que cuenta de una serie según la medida de la dosis. */
export function valorSerie(s: { reps: number | null; segundos: number | null; metros: number | null }, medida: Medida) {
  return medida === 'segundos' ? s.segundos : medida === 'metros' ? s.metros : s.reps;
}

export const ETIQUETA_MEDIDA: Record<Medida, string> = { reps: 'Reps', segundos: 'Seg', metros: 'm' };
