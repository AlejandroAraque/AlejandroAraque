// IndexedDB con Dexie. Esquema versionado: cada cambio de forma es una
// nueva .version(n) con su .upgrade(), sin tocar las anteriores.
import Dexie, { type Table } from 'dexie';
import type { Futsal, Partido, Programa } from './programa';
import type { Fecha } from './fecha';

/** Campos comunes para poder sincronizar en la v2. */
export interface Registro {
  id: string;
  creadoEn: number;
  actualizadoEn: number;
}

export interface Semana extends Registro {
  lunes: Fecha; // id = lunes
  partido: Partido;
  futsal: Futsal;
}

export interface SesionHecha extends Registro {
  fecha: Fecha;
  sesionId: string;
  inicio: number | null;
  fin: number | null;
  nota: string;
  /** Desde v2: se muestra el siguiente día de entreno. */
  notaSiguiente: string;
}

/** Nota de un ejercicio en una sesión, para verla la próxima vez (v2). id = sesionHechaId|ejercicioId */
export interface NotaEjercicio extends Registro {
  sesionHechaId: string;
  ejercicioId: string;
  fecha: Fecha;
  texto: string;
}

export interface Serie extends Registro {
  sesionHechaId: string;
  itemRef: string; // sesión/bloque/índice
  ejercicioId: string; // el realmente hecho
  orden: number;
  kg: number | null;
  reps: number | null;
  segundos: number | null;
  metros: number | null;
  rir: number | null;
  dolor: number | null;
  hecha: boolean;
}

export interface Eleccion extends Registro {
  ejercicioOriginalId: string; // id = ejercicioOriginalId
  ejercicioElegidoId: string;
}

export interface CheckRodilla extends Registro {
  fecha: Fecha; // id = fecha
  estado: 'mejor' | 'igual' | 'peor';
}

export interface Test extends Registro {
  fecha: Fecha;
  tipo: string;
  izquierda: number;
  derecha: number;
  unidad: string;
  nota: string;
}

export interface Ajuste extends Registro {
  valor: unknown; // id = nombre del ajuste
}

/** Día con sesiones elegidas a mano (id = fecha): sustituyen a las del escenario. */
export interface Dia extends Registro {
  fecha: Fecha;
  sesiones: string[];
}

/** Plan en uso (id 'plan'): copia de programa.json que modifica el editor. */
export interface Contenido extends Registro {
  programa: Programa;
  editado: boolean;
  /** programa.json tal como se cargó, para saber si ha cambiado. */
  firma: string;
}

export class EntrenoDB extends Dexie {
  semanas!: Table<Semana, string>;
  sesionesHechas!: Table<SesionHecha, string>;
  series!: Table<Serie, string>;
  elecciones!: Table<Eleccion, string>;
  checksRodilla!: Table<CheckRodilla, string>;
  tests!: Table<Test, string>;
  ajustes!: Table<Ajuste, string>;
  contenido!: Table<Contenido, string>;
  notasEjercicio!: Table<NotaEjercicio, string>;
  dias!: Table<Dia, string>;

  constructor(nombre = 'entreno') {
    super(nombre);
    this.version(1).stores({
      semanas: 'id, lunes',
      sesionesHechas: 'id, fecha, sesionId',
      series: 'id, sesionHechaId, ejercicioId',
      elecciones: 'id',
      checksRodilla: 'id, fecha',
      tests: 'id, fecha, tipo',
      ajustes: 'id',
      contenido: 'id',
    });
    this.version(2)
      .stores({ notasEjercicio: 'id, ejercicioId, fecha' })
      .upgrade((tx) =>
        tx
          .table('sesionesHechas')
          .toCollection()
          .modify((s: SesionHecha) => {
            s.notaSiguiente ??= '';
          }),
      );
    this.version(3).stores({ dias: 'id, fecha' });
  }
}

export const db = new EntrenoDB();

export const TABLAS = [
  'semanas',
  'sesionesHechas',
  'series',
  'elecciones',
  'checksRodilla',
  'tests',
  'ajustes',
  'contenido',
  'notasEjercicio',
  'dias',
] as const;

export const nuevoId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export const sello = (id: string = nuevoId()): Registro => {
  const t = Date.now();
  return { id, creadoEn: t, actualizadoEn: t };
};

/** Pide almacenamiento persistente para que el navegador no borre los datos. */
export async function pedirPersistencia(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
