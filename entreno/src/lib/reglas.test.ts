import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leerDosis } from './dosis';
import {
  aplicarFactor, cargaPorDefecto, factorCarga, pesoPropuesto, rodillaPeorPendiente, semaforo, tocaSubir, type SerieMedida,
} from './reglas';
import { sesionesDelDia, type Futsal, type Partido, type Programa } from './programa';

const programa: Programa = JSON.parse(readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8'));

describe('1. escenario → sesión del día', () => {
  const partidos: Partido[] = ['sab', 'dom', 'no'];
  const futsales: Futsal[] = ['ambos', 'martes', 'jueves', 'ninguno'];
  it('las 12 combinaciones y los 7 días coinciden con escenarios.semana', () => {
    let n = 0;
    for (const p of partidos)
      for (const f of futsales)
        for (let d = 0; d < 7; d++) {
          expect(sesionesDelDia(programa, p, f, d)).toEqual(programa.escenarios.semana[p][f][d]);
          n++;
        }
    expect(n).toBe(84);
  });
  it('casos concretos del plan', () => {
    expect(sesionesDelDia(programa, 'sab', 'martes', 3)).toEqual(['supB', 'pistaC']);
    expect(sesionesDelDia(programa, 'no', 'ninguno', 5)).toEqual(['piernaPot']);
    expect(sesionesDelDia(programa, 'dom', 'ambos', 6)).toEqual(['partido']);
  });
});

describe('3. semáforo de dolor', () => {
  it.each([[0, 'sigue'], [1, 'sigue'], [2, 'sigue'], [3, 'baja25'], [4, 'baja25'], [5, 'para'], [8, 'para'], [null, 'sigue']] as const)(
    'dolor %s → %s',
    (d, r) => expect(semaforo(d)).toBe(r),
  );
  it('baja un 25 % redondeando a 1 kg, o a 2 kg con barra', () => {
    expect(aplicarFactor(22, 0.75, false)).toBe(17); // 16,5 → 17
    expect(aplicarFactor(60, 0.75, true)).toBe(46); // 45 → 46 (múltiplo de 2)
    expect(aplicarFactor(100, 0.75, true)).toBe(76); // 75 → 76
  });
});

describe('4. reglas de 24 h y de 7 días', () => {
  const base = { hoy: '2026-12-21', ultimoEntreno: '2026-12-19', rodillaPeorPendiente: false, esPierna: true };
  it('nada que ajustar', () => expect(factorCarga(base).factor).toBe(1));
  it('rodilla peor → 0,7 en pierna', () => {
    expect(factorCarga({ ...base, rodillaPeorPendiente: true }).factor).toBe(0.7);
    expect(factorCarga({ ...base, rodillaPeorPendiente: true, esPierna: false }).factor).toBe(1);
  });
  it('7 días o más sin entrenar → 0,8', () => {
    expect(factorCarga({ ...base, ultimoEntreno: '2026-12-14' }).factor).toBe(0.8);
    expect(factorCarga({ ...base, ultimoEntreno: '2026-12-15' }).factor).toBe(1);
  });
  it('si coinciden, el menor', () => {
    const r = factorCarga({ ...base, ultimoEntreno: '2026-12-01', rodillaPeorPendiente: true });
    expect(r.factor).toBe(0.7);
    expect(r.motivos).toHaveLength(2);
  });
  it('el check «peor» vale hasta la siguiente sesión de pierna', () => {
    const checks = [{ fecha: '2026-12-15', estado: 'peor' }];
    expect(rodillaPeorPendiente(checks, ['2026-12-14'], '2026-12-17')).toBe(true);
    expect(rodillaPeorPendiente(checks, ['2026-12-14', '2026-12-16'], '2026-12-17')).toBe(false);
    expect(rodillaPeorPendiente(checks, ['2026-12-17'], '2026-12-17')).toBe(true); // la de hoy aún no cuenta
    expect(rodillaPeorPendiente([...checks, { fecha: '2026-12-16', estado: 'igual' }], [], '2026-12-17')).toBe(false);
  });
  it('la propuesta combina subida y factor', () => {
    const barra = { incremento: 2.5, barra: true };
    expect(pesoPropuesto(60, true, barra, 1)).toBe(62.5);
    expect(pesoPropuesto(60, false, barra, 0.8)).toBe(48);
    expect(pesoPropuesto(null, true, barra, 1)).toBeNull();
  });
});

describe('5. progresión', () => {
  const s = (reps: number, rir: number, extra: Partial<SerieMedida> = {}): SerieMedida => ({
    kg: 20, reps, segundos: null, metros: null, rir, hecha: true, ...extra,
  });
  it('entiende los formatos de dosis', () => {
    expect(leerDosis('3 × 8-10')).toMatchObject({ series: 3, min: 8, max: 10, medida: 'reps', porLado: false });
    expect(leerDosis('3 × 6')).toMatchObject({ series: 3, min: 6, max: 6 });
    expect(leerDosis('3 × 6-8 por pierna')).toMatchObject({ series: 3, max: 8, porLado: true });
    expect(leerDosis('2 × 20″ por lado')).toMatchObject({ series: 2, max: 20, medida: 'segundos', porLado: true });
    expect(leerDosis('3 × 20 m por lado')).toMatchObject({ series: 3, max: 20, medida: 'metros' });
    expect(leerDosis('5′')).toMatchObject({ series: 1, max: 300, medida: 'segundos' });
    expect(leerDosis('3 rondas')).toMatchObject({ series: 3, max: null });
    expect(leerDosis('6 ×')).toMatchObject({ series: 6, max: null });
    expect(leerDosis('6-8 × 30″ / 30″')).toMatchObject({ series: 6, max: 30, medida: 'segundos' });
    expect(leerDosis('10 por lado')).toMatchObject({ series: 1, max: 10, porLado: true });
  });
  it('3 × 8-10: sube solo si todas llegan a 10 con RIR ≥ 2', () => {
    expect(tocaSubir('3 × 8-10', [s(10, 2), s(10, 3), s(10, 2)])).toBe(true);
    expect(tocaSubir('3 × 8-10', [s(10, 2), s(9, 3), s(10, 2)])).toBe(false);
    expect(tocaSubir('3 × 8-10', [s(10, 2), s(10, 1), s(10, 2)])).toBe(false);
    expect(tocaSubir('3 × 8-10', [s(10, 2), s(10, 2)])).toBe(false); // faltan series
    expect(tocaSubir('3 × 8-10', [s(10, 2), s(10, 2), s(10, 2, { hecha: false })])).toBe(false);
    expect(tocaSubir('3 × 8-10', [s(10, 2), s(10, 2), s(10, 2, { rir: null })])).toBe(false);
  });
  it('fijos, por lado, tiempos y distancias', () => {
    expect(tocaSubir('3 × 6', [s(6, 2), s(6, 2), s(7, 2)])).toBe(true);
    expect(tocaSubir('3 × 6-8 por pierna', [s(8, 2), s(8, 2), s(8, 2)])).toBe(true);
    const t = (seg: number) => s(0, 2, { reps: null, segundos: seg });
    expect(tocaSubir('2 × 20″ por lado', [t(20), t(22)])).toBe(true);
    expect(tocaSubir('2 × 20″ por lado', [t(20), t(15)])).toBe(false);
    const m = (met: number) => s(0, 3, { reps: null, metros: met });
    expect(tocaSubir('3 × 20 m', [m(20), m(20), m(20)])).toBe(true);
    expect(tocaSubir('3 rondas', [s(3, 2), s(3, 2), s(3, 2)])).toBe(false); // sin rango, no propone
  });
  it('escalones por tipo de material', () => {
    expect(cargaPorDefecto('Hip thrust con barra')).toEqual({ incremento: 2.5, barra: true });
    expect(cargaPorDefecto('Press inclinado con mancuernas')).toEqual({ incremento: 2, barra: false });
    expect(cargaPorDefecto('Elevaciones laterales en polea')).toEqual({ incremento: 1, barra: false });
  });
});
