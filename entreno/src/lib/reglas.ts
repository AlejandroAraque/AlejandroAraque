// Reglas de Alejandro tal como están en programa.json. Lógica pura, sin IndexedDB.
import { leerDosis, valorSerie } from './dosis';
import type { Fecha } from './fecha';
import { diasEntre } from './fecha';

export interface SerieMedida {
  kg: number | null;
  reps: number | null;
  segundos: number | null;
  metros: number | null;
  rir: number | null;
  hecha: boolean;
}

// --- Semáforo de dolor --------------------------------------------------
export type Semaforo = 'sigue' | 'baja25' | 'para';

export function semaforo(dolor: number | null | undefined): Semaforo {
  if (dolor == null) return 'sigue';
  if (dolor >= 5) return 'para';
  if (dolor >= 3) return 'baja25';
  return 'sigue';
}

// --- Cargas ---------------------------------------------------------------
export interface Carga {
  /** Escalón de progresión en kg. */
  incremento: number;
  /** Con barra se redondea a 2 kg al reducir; si no, a 1 kg. */
  barra: boolean;
}

const BARRA = /barra|hexagonal|multipower|landmine|press banca|sentadilla a banco|hip thrust/i;
const MANCUERNA = /mancuerna|kettlebell/i;
const POLEA = /polea|jalón|máquina|face pull|curl femoral|extensión de cuádriceps|sóleo sentado/i;

/** Carga por defecto según el nombre; se puede cambiar por ejercicio en ajustes. */
export function cargaPorDefecto(nombre: string): Carga {
  if (BARRA.test(nombre)) return { incremento: 2.5, barra: true };
  if (MANCUERNA.test(nombre)) return { incremento: 2, barra: false };
  if (POLEA.test(nombre)) return { incremento: 1, barra: false };
  return { incremento: 2.5, barra: false };
}

export const redondear = (kg: number, paso: number) => Math.round(kg / paso) * paso;

/** Peso con un factor aplicado (0,75 del semáforo, 0,7 o 0,8 de las reglas), redondeado a 1 kg o 2 kg con barra. */
export function aplicarFactor(kg: number, factor: number, barra: boolean): number {
  return redondear(kg * factor, barra ? 2 : 1);
}

// --- Progresión -----------------------------------------------------------
/**
 * ¿Toca subir? Todas las series de la última sesión hechas, tantas como pide la
 * dosis, cada una en lo alto del rango y con RIR ≥ 2.
 */
export function tocaSubir(dosis: string | null, ultimas: SerieMedida[]): boolean {
  const d = leerDosis(dosis);
  if (d.max == null) return false;
  const hechas = ultimas.filter((s) => s.hecha);
  if (!hechas.length || hechas.length < (d.series ?? 1)) return false;
  return hechas.every((s) => {
    const v = valorSerie(s, d.medida);
    return v != null && v >= d.max! && s.rir != null && s.rir >= 2;
  });
}

// --- Reglas de 24 h y de 7 días -------------------------------------------
export interface Contexto {
  hoy: Fecha;
  /** Última fecha con alguna serie hecha, antes de hoy. */
  ultimoEntreno: Fecha | null;
  /** La rodilla amaneció peor y aún no ha habido sesión de pierna después. */
  rodillaPeorPendiente: boolean;
  esPierna: boolean;
}

export interface Ajuste {
  factor: number;
  motivos: string[];
}

export function factorCarga(c: Contexto): Ajuste {
  let factor = 1;
  const motivos: string[] = [];
  if (c.ultimoEntreno && diasEntre(c.ultimoEntreno, c.hoy) >= 7) {
    factor = Math.min(factor, 0.8);
    motivos.push(`${diasEntre(c.ultimoEntreno, c.hoy)} días sin entrenar: primera sesión al 80 %.`);
  }
  if (c.esPierna && c.rodillaPeorPendiente) {
    factor = Math.min(factor, 0.7);
    motivos.push('La rodilla amaneció peor que tu línea base: pierna con un 30 % menos (o fuera).');
  }
  return { factor, motivos };
}

export const esSesionDePierna = (sesionId: string) => sesionId.startsWith('pierna');

/**
 * Regla de 24 h: el último check «peor» sigue vigente mientras no haya habido
 * una sesión de pierna después de ese check (sin contar la de hoy).
 */
export function rodillaPeorPendiente(
  checks: { fecha: Fecha; estado: string }[],
  sesionesPierna: Fecha[],
  hoy: Fecha,
): boolean {
  const ultimo = [...checks].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1);
  if (!ultimo || ultimo.estado !== 'peor') return false;
  return !sesionesPierna.some((f) => f > ultimo.fecha && f < hoy);
}

/** Propuesta de peso para una serie. */
export function pesoPropuesto(
  ultimoKg: number | null,
  sube: boolean,
  carga: Carga,
  factor: number,
): number | null {
  if (ultimoKg == null || ultimoKg <= 0) return ultimoKg;
  const base = sube ? ultimoKg + carga.incremento : ultimoKg;
  return factor < 1 ? aplicarFactor(base, factor, carga.barra) : base;
}
