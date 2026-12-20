import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bloquesVisibles, indice, validarPrograma, type Programa } from './programa';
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
