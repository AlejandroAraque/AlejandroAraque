// Copia de seguridad: todo IndexedDB en un JSON, y vuelta.
import { db as dbPorDefecto, TABLAS, type EntrenoDB } from './db';

export interface Copia {
  app: 'entreno';
  formato: 1;
  /** Versión del esquema de IndexedDB con la que se hizo. */
  esquema: number;
  exportadoEn: string;
  tablas: Record<(typeof TABLAS)[number], unknown[]>;
}

export async function exportar(base: EntrenoDB = dbPorDefecto, ahora = new Date()): Promise<Copia> {
  const tablas = {} as Copia['tablas'];
  await base.transaction('r', TABLAS.map((t) => base.table(t)), async () => {
    for (const t of TABLAS) tablas[t] = await base.table(t).toArray();
  });
  return { app: 'entreno', formato: 1, esquema: base.verno, exportadoEn: ahora.toISOString(), tablas };
}

/** Problemas de una copia (vacía si se puede importar). */
export function validarCopia(x: unknown): string[] {
  const c = x as Partial<Copia>;
  if (!c || typeof c !== 'object' || c.app !== 'entreno') return ['No es una copia de esta app.'];
  if (c.formato !== 1) return [`Formato de copia no soportado: ${String(c.formato)}`];
  const err: string[] = [];
  for (const [t, filas] of Object.entries(c.tablas ?? {})) {
    if (!(TABLAS as readonly string[]).includes(t)) err.push(`Tabla desconocida: ${t}`);
    else if (!Array.isArray(filas) || filas.some((f) => !f || typeof (f as { id?: unknown }).id !== 'string'))
      err.push(`La tabla ${t} tiene filas sin id.`);
  }
  if (!c.tablas?.contenido?.length) err.push('La copia no trae el plan.');
  return err;
}

export function resumenCopia(c: Copia) {
  const n = (t: keyof Copia['tablas']) => c.tablas[t]?.length ?? 0;
  const series = (c.tablas.series as { hecha?: boolean }[] | undefined)?.filter((s) => s.hecha).length ?? 0;
  return { fecha: c.exportadoEn, sesiones: n('sesionesHechas'), series, tests: n('tests') };
}

/** Sustituye TODO lo del dispositivo por la copia, en una sola transacción. */
export async function importar(c: Copia, base: EntrenoDB = dbPorDefecto) {
  const errores = validarCopia(c);
  if (errores.length) throw new Error(errores.join('\n'));
  await base.transaction('rw', TABLAS.map((t) => base.table(t)), async () => {
    for (const t of TABLAS) {
      await base.table(t).clear();
      const filas = c.tablas[t] ?? [];
      if (filas.length) await base.table(t).bulkPut(filas);
    }
  });
}

export const nombreCopia = (fecha: string) => `entreno-${fecha}.json`;
