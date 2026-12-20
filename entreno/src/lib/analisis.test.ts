import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diasCada, dolorPorSemana, e1rm, estadoReferencia, historialEjercicio, proximoTest, referenciaDe, simetria, volumenPorGrupo, type SerieRegistro } from './analisis';
import type { Programa } from './programa';

const programa: Programa = JSON.parse(readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8'));
const ref = (sid: string, titulo: string, ej: string) => {
  const s = programa.sesiones.find((x) => x.id === sid)!;
  const bi = s.bloques!.findIndex((b) => b.titulo.startsWith(titulo));
  const ii = s.bloques![bi].items.findIndex((i) => i.ejercicio === ej);
  return `${sid}/${bi}/${ii}`;
};
const serie = (itemRef: string, ejercicioId: string, extra: Partial<SerieRegistro> = {}): SerieRegistro => ({
  fecha: '2026-12-21', itemRef, ejercicioId, kg: 20, reps: 10, dolor: null, hecha: true, ...extra,
});

describe('6. volumen semanal por grupo', () => {
  it('cuenta para todos los grupos y excluye activación y cierre', () => {
    const press = ref('supA', 'Hipertrofia', 'press-landmine-de-rodillas-a-una-mano'); // pecho + hombro
    const halo = ref('supA', 'Activación', 'halo-con-kettlebell');
    const nordico = ref('pierna', 'Unilateral', 'nordico-de-isquio');
    const equil = ref('pierna', 'Cierre', 'equilibrio-a-una-pierna-lanzando-pelota-a-la-pared');
    const v = volumenPorGrupo(programa, [
      serie(press, 'press-landmine-de-rodillas-a-una-mano'),
      serie(press, 'press-landmine-de-rodillas-a-una-mano'),
      serie(press, 'press-landmine-de-rodillas-a-una-mano', { hecha: false }),
      serie(halo, 'halo-con-kettlebell'),
      serie(nordico, 'curl-femoral-sentado'), // alternativa: cuenta el realmente hecho
      serie(equil, 'equilibrio-a-una-pierna-lanzando-pelota-a-la-pared'),
    ]);
    expect(v).toEqual({ pecho: 2, hombro: 2, isquio: 1 });
  });
});

describe('7. simetría de los tests', () => {
  it('operada / sana × 100', () => {
    expect(simetria(20, 18)).toBeCloseTo(90);
    expect(simetria(150, 120)).toBeCloseTo(80);
    expect(simetria(2.0, 2.2, true)).toBeCloseTo(90.909, 2); // en tiempo, menos es mejor
    expect(simetria(0, 10)).toBeNull();
  });
  it('cuándo toca el siguiente', () => {
    expect(diasCada('6-8 semanas')).toBe(42);
    expect(diasCada('3-6 meses')).toBe(90);
    expect(proximoTest('2026-12-01', '6-8 semanas')).toBe('2027-01-12');
    expect(proximoTest(null, '6-8 semanas')).toBeNull();
  });
});

describe('historial y dolor', () => {
  it('mejor e1RM (Epley) y carga máxima por sesión', () => {
    expect(e1rm(100, 6)).toBeCloseTo(120);
    const h = historialEjercicio(
      [serie('x/0/0', 'a', { kg: 100, reps: 6 }), serie('x/0/0', 'a', { kg: 105, reps: 3 }), serie('x/0/0', 'a', { fecha: '2026-12-14', kg: 90, reps: 8 })],
      'a',
    );
    expect(h.map((p) => p.fecha)).toEqual(['2026-12-14', '2026-12-21']);
    expect(h[1].maxKg).toBe(105);
    expect(h[1].mejorE1rm).toBeCloseTo(120);
  });
  it('dolor medio por semana', () => {
    const d = dolorPorSemana([
      serie('x', 'a', { fecha: '2026-12-14', dolor: 2 }),
      serie('x', 'a', { fecha: '2026-12-16', dolor: 4 }),
      serie('x', 'a', { fecha: '2026-12-21', dolor: 1 }),
      serie('x', 'a', { fecha: '2026-12-21', dolor: null }),
    ]);
    expect(d).toEqual([{ lunes: '2026-12-14', media: 3, n: 2 }, { lunes: '2026-12-21', media: 1, n: 1 }]);
  });
});

describe('9. referencia de volumen según el escenario (pierna, glúteo, isquio)', () => {
  it('sinFutsalNiPartido solo con partido «no» y futsal «ninguno»; el resto, conFutsalOPartido', () => {
    expect(referenciaDe(programa, 'no', 'ninguno')).toEqual({ pierna: [12, 18], gluteo: [6, 12], isquio: [6, 12] });
    for (const partido of ['sab', 'dom', 'no'])
      for (const futsal of ['ambos', 'martes', 'jueves', 'ninguno']) {
        if (partido === 'no' && futsal === 'ninguno') continue;
        expect(referenciaDe(programa, partido, futsal), `${partido}/${futsal}`).toEqual({ pierna: [6, 9], gluteo: [3, 6], isquio: [3, 6] });
      }
  });
  it('sin aviso por debajo, aviso solo por encima del máximo', () => {
    expect(estadoReferencia(0, [6, 9])).toBe('referencia');
    expect(estadoReferencia(9, [6, 9])).toBe('referencia');
    expect(estadoReferencia(10, [6, 9])).toBe('alto');
  });
  it('el volumen de la búlgara cuenta para pierna y glúteo', () => {
    const r = ref('pierna', 'Unilateral', 'bulgara-con-torso-inclinado');
    expect(volumenPorGrupo(programa, [serie(r, 'bulgara-con-torso-inclinado')])).toEqual({ pierna: 1, gluteo: 1 });
  });
});
