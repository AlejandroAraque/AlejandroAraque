import type { EntrenoDB, Semana } from './db';
import type { Futsal, Partido } from './programa';
import type { Fecha } from './fecha';

export const SEMANA_POR_DEFECTO: { partido: Partido; futsal: Futsal } = { partido: 'sab', futsal: 'ambos' };

/** Elección de la semana: la suya si la hay; si no, hereda la de la última semana anterior guardada. */
export async function semanaVigente(base: EntrenoDB, lunes: Fecha): Promise<{ partido: Partido; futsal: Futsal; propia: boolean }> {
  const propia = await base.semanas.get(lunes);
  if (propia) return { partido: propia.partido, futsal: propia.futsal, propia: true };
  const previa: Semana | undefined = await base.semanas.where('lunes').below(lunes).last();
  return { ...(previa ? { partido: previa.partido, futsal: previa.futsal } : SEMANA_POR_DEFECTO), propia: false };
}
