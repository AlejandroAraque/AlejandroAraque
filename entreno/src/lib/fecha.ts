// Fechas como 'YYYY-MM-DD' en hora local de Madrid. Nunca toISOString().
export const ZONA = 'Europe/Madrid';

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const fmtHora = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', hourCycle: 'h23' });

export type Fecha = string; // YYYY-MM-DD

export function hoy(ahora: Date = new Date()): Fecha {
  const p = Object.fromEntries(fmt.formatToParts(ahora).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Hora (0-23) en Madrid. */
export function horaMadrid(ahora: Date = new Date()): number {
  return Number(fmtHora.format(ahora));
}

const partes = (f: Fecha) => f.split('-').map(Number) as [number, number, number];
const aUTC = (f: Fecha) => {
  const [y, m, d] = partes(f);
  return Date.UTC(y, m - 1, d);
};
const deUTC = (t: number): Fecha => {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

export const sumarDias = (f: Fecha, n: number): Fecha => deUTC(aUTC(f) + n * 86_400_000);

/** 0 = lunes … 6 = domingo. */
export const diaSemana = (f: Fecha): number => (new Date(aUTC(f)).getUTCDay() + 6) % 7;

export const lunesDe = (f: Fecha): Fecha => sumarDias(f, -diaSemana(f));

export const diasEntre = (a: Fecha, b: Fecha): number => Math.round((aUTC(b) - aUTC(a)) / 86_400_000);

export const diaDelMes = (f: Fecha): number => partes(f)[2];

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
