import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bloquesVisibles, indice, superseries, validarPrograma, type Programa } from './programa';
import { D } from './figuras.js';

const programa: Programa = JSON.parse(readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8'));

describe('programa.json', () => {
  it('es válido', () => {
    expect(validarPrograma(programa)).toEqual([]);
  });
  it('tiene 12 escenarios de 7 días', () => {
    const esc = Object.values(programa.escenarios.semana).flatMap((p) => Object.values(p));
    expect(esc).toHaveLength(12);
    esc.forEach((dias) => expect(dias).toHaveLength(7));
  });
  it('todos los dibujos existen en figuras.js', () => {
    programa.ejercicios.filter((e) => e.dibujo).forEach((e) => expect(D[e.dibujo!], e.nombre).toBeDefined());
  });
  it('el bloque «Extra si no hay partido» solo se ve sin partido', () => {
    const pierna = indice(programa).sesion.get('pierna')!;
    const extra = (p: 'sab' | 'dom' | 'no') => bloquesVisibles(pierna, p).some((b) => b.soloSiSinPartido);
    expect(extra('no')).toBe(true);
    expect(extra('sab')).toBe(false);
    expect(extra('dom')).toBe(false);
  });
});

describe('contenido del plan', () => {
  it('113 ejercicios, todos con pasos, clave y grupos', () => {
    expect(programa.ejercicios).toHaveLength(113);
    programa.ejercicios.forEach((e) => {
      expect(e.pasos, e.id).toHaveLength(3);
      expect(e.clave, e.id).not.toBe('');
      expect(e.grupos.length, e.id).toBeGreaterThan(0);
    });
  });
});

describe('superseries', () => {
  const { ejercicio, sesion } = indice(programa);
  const bloque = (sid: string, titulo: string) => sesion.get(sid)!.bloques!.find((b) => b.titulo === titulo)!;
  it('Fuerza de pierna: hip thrust con dominadas y sentadilla con press', () => {
    for (const sid of ['pierna', 'piernaPot'])
      expect([...superseries(bloque(sid, 'Fuerza'), ejercicio)].sort()).toEqual([[0, 1], [1, 0], [2, 3], [3, 2]]);
  });
  it('Superior A: laterales en polea con el tríceps aunque no estén seguidos', () => {
    const b = bloque('supA', 'Hipertrofia');
    const s = superseries(b, ejercicio);
    const lat = b.items.findIndex((i) => i.ejercicio === 'elevaciones-laterales-en-polea');
    const tri = b.items.findIndex((i) => i.ejercicio === 'extension-de-triceps-por-encima-de-la-cabeza-en-polea');
    expect(s.get(lat)).toBe(tri);
    expect(s.get(tri)).toBe(lat);
    expect(s.size).toBe(2);
  });
  it('sin notas de superserie, sin parejas', () => {
    expect(superseries(bloque('supB', 'Hipertrofia'), ejercicio).size).toBe(0);
  });
});
