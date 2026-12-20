export type Frame = [number[], unknown[]?, Record<string, unknown>?];
export interface Dibujo {
  f: Frame[];
  cap?: string[];
  t?: number;
  b?: number;
  nf?: number;
}
export const D: Record<string, Dibujo>;
export function frameSVG(fr: Frame, dd: Dibujo): string;
