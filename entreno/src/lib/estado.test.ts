import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { leerDatos, notaParaHoy, rodillaPeor, seriesPrevias, ultimoDolorDelDia, ultimoEntreno } from './estado';
import type { Programa } from './programa';
import { recomendaciones } from './recomendaciones';
import { guardarCheck, guardarNotaSesion, guardarSemana, guardarSerie, idSesion } from './registro';

const programa: Programa = JSON.parse(readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8'));
const hip = (fecha: string, orden: number, reps: number, rir: number, dolor: number | null = null) =>
  guardarSerie({
    fecha, sesionId: 'pierna', itemRef: 'pierna/2/0', ejercicioId: 'hip-thrust-con-barra', orden,
    campos: { kg: 100, reps, segundos: null, metros: null, rir, dolor, hecha: true },
  });

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('registro y lo que se deriva de él', () => {
  it('la sesión anterior del ejercicio sirve de precarga y propone subir', async () => {
    for (const o of [0, 1, 2]) await hip('2026-12-14', o, 6, 2);
    const d = await leerDatos();
    const prev = seriesPrevias(d, 'hip-thrust-con-barra', idSesion('2026-12-21', 'pierna'));
    expect(prev.map((s) => s.reps)).toEqual([6, 6, 6]);
    // Hip thrust 3 × 5-6, todas a 6 con RIR 2 → sube a 102,5
    expect(recomendaciones(programa, d, '2026-12-16').find((r) => r.tono === 'sube')?.texto).toContain('102,5 kg');
    // No hay previas antes de la primera sesión
    expect(seriesPrevias(d, 'hip-thrust-con-barra', idSesion('2026-12-14', 'pierna'))).toEqual([]);
  });

  it('dolor del día, último entreno y regla de 24 h', async () => {
    await hip('2026-12-14', 0, 6, 2, 1);
    await hip('2026-12-14', 1, 6, 2, 3);
    await guardarCheck('2026-12-15', 'peor');
    const d = await leerDatos();
    expect(ultimoDolorDelDia(d, '2026-12-14')).toBe(3);
    expect(ultimoEntreno(d, '2026-12-22')).toBe('2026-12-14');
    expect(rodillaPeor(d, '2026-12-18')).toBe(true);
    await hip('2026-12-19', 0, 6, 2);
    expect(rodillaPeor(await leerDatos(), '2026-12-21')).toBe(false);
  });

  it('la nota «para el próximo día» aparece solo el siguiente día de entreno', async () => {
    await guardarNotaSesion('2026-12-14', 'pierna', { notaSiguiente: 'Asiento en 4' });
    let d = await leerDatos();
    expect(notaParaHoy(d, '2026-12-15')?.notaSiguiente).toBe('Asiento en 4');
    expect(notaParaHoy(d, '2026-12-14')).toBeNull();
    await hip('2026-12-15', 0, 6, 2);
    d = await leerDatos();
    expect(notaParaHoy(d, '2026-12-16')).toBeNull();
  });
});

describe('recomendación de referencia', () => {
  const serieDe = (fecha: string, sesionId: string, itemRef: string, ejercicioId: string, orden: number) =>
    guardarSerie({ fecha, sesionId, itemRef, ejercicioId, orden, campos: { kg: 60, reps: 5, segundos: null, metros: null, rir: 2, dolor: null, hecha: true } });
  it('avisa solo al pasarse del máximo del escenario de esa semana', async () => {
    // Semana del 14 sin elección guardada → sábado, martes y jueves → conFutsalOPartido (pierna 6-9)
    for (let o = 0; o < 9; o++) await serieDe('2026-12-14', 'pierna', 'pierna/2/2', 'sentadilla-a-banco', o);
    let d = await leerDatos();
    expect(recomendaciones(programa, d, '2026-12-16').some((r) => r.titulo.startsWith('Por encima de la referencia'))).toBe(false);
    await serieDe('2026-12-14', 'pierna', 'pierna/2/2', 'sentadilla-a-banco', 9);
    d = await leerDatos();
    expect(recomendaciones(programa, d, '2026-12-16').find((r) => r.titulo.startsWith('Por encima de la referencia'))?.texto).toContain('pierna 10 (referencia 6-9)');
    // Misma carga en semana sin futsal ni partido (12-18): sin aviso
    await guardarSemana('2026-12-14', 'no', 'ninguno');
    d = await leerDatos();
    expect(recomendaciones(programa, d, '2026-12-16').some((r) => r.titulo.startsWith('Por encima de la referencia'))).toBe(false);
  });
});
