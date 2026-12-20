import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, EntrenoDB } from './db';
import { borrarRutina, nuevaRutina } from './editor';
import { escenarioEfectivo, leerDatos, sesionesDeFecha } from './estado';
import { diaSemana } from './fecha';
import { cargarPlan, firmar, guardarPlan, restaurarPlan } from './plan';
import { sesionesDelDia, validarPrograma, type Programa } from './programa';
import { cambiarSemanaConservando, guardarDia, guardarSemana, guardarSerie, intercambiarDias, quitarDia } from './registro';

const texto = readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8');
const programa: Programa = JSON.parse(texto);
const leer = async () => ({ programa: JSON.parse(texto) as Programa, firma: firmar(texto) });
const LUNES = '2026-12-14';
const dia = (i: number) => `2026-12-${14 + i}`;

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await guardarSemana(LUNES, 'sab', 'ambos');
});

describe('días cambiados a mano', () => {
  it('un día propio sustituye al escenario solo ese día y se puede deshacer', async () => {
    await guardarDia(dia(0), ['supA']);
    let d = await leerDatos();
    expect(sesionesDeFecha(programa, d, dia(0))).toEqual({ ids: ['supA'], cambiado: true });
    expect(sesionesDeFecha(programa, d, dia(2)).ids).toEqual(sesionesDelDia(programa, 'sab', 'ambos', 2));
    await quitarDia(dia(0));
    d = await leerDatos();
    expect(sesionesDeFecha(programa, d, dia(0))).toEqual({ ids: ['pierna'], cambiado: false });
  });

  it('intercambiar pierna (lunes) con Sup A (miércoles)', async () => {
    const d0 = await leerDatos();
    const lun = sesionesDeFecha(programa, d0, dia(0)).ids;
    const mie = sesionesDeFecha(programa, d0, dia(2)).ids;
    expect(lun).toEqual(['pierna']);
    expect(mie).toEqual(['supA']);
    await intercambiarDias({ fecha: dia(0), ids: lun }, { fecha: dia(2), ids: mie });
    const d = await leerDatos();
    expect(sesionesDeFecha(programa, d, dia(0)).ids).toEqual(['supA']);
    expect(sesionesDeFecha(programa, d, dia(2)).ids).toEqual(['pierna']);
  });

  it('una sesión que ya no existe en el plan no deja el día vacío', async () => {
    await guardarDia(dia(1), ['r-borrada']);
    const d = await leerDatos();
    expect(sesionesDeFecha(programa, d, dia(1))).toEqual({ ids: sesionesDelDia(programa, 'sab', 'ambos', 1), cambiado: false });
  });

  it('partido aplazado del sábado al miércoles: el escenario efectivo sigue teniendo partido', async () => {
    await guardarDia(dia(5), ['descanso']);
    await guardarDia(dia(2), ['partido']);
    let d = await leerDatos();
    expect(escenarioEfectivo(programa, d, LUNES).partido).toBe('sab');
    // Si se quita el partido de la semana, el bloque «Extra si no hay partido» vuelve a verse
    await guardarDia(dia(2), ['supA']);
    d = await leerDatos();
    expect(escenarioEfectivo(programa, d, LUNES)).toEqual({ partido: 'no', futsal: 'ambos' });
  });

  it('cambiar la semana a mitad conserva los días ya entrenados', async () => {
    const hoy = dia(3); // jueves
    // Entrenado lunes y martes; el miércoles no
    for (const [f, sid] of [[dia(0), 'pierna'], [dia(1), 'futsal']])
      await guardarSerie({ fecha: f, sesionId: sid, itemRef: `${sid}/0/0`, ejercicioId: 'x', orden: 0, campos: { kg: 1, reps: 1, segundos: null, metros: null, rir: null, dolor: null, hecha: true } });
    const d = await leerDatos();
    const antes = [0, 1, 2].map((i) => sesionesDeFecha(programa, d, dia(i)).ids);
    await cambiarSemanaConservando(
      LUNES,
      (f) => sesionesDeFecha(programa, d, f),
      (f) => sesionesDelDia(programa, 'no', 'ninguno', diaSemana(f)),
      (f) => d.sesiones.some((x) => x.fecha === f),
      hoy,
      'no',
      'ninguno',
    );
    const despues = await leerDatos();
    expect([0, 1].map((i) => sesionesDeFecha(programa, despues, dia(i)).ids)).toEqual(antes.slice(0, 2));
    // Sin registro (miércoles) y desde hoy, el escenario nuevo
    for (const i of [2, 3, 4, 5, 6])
      expect(sesionesDeFecha(programa, despues, dia(i))).toEqual({ ids: sesionesDelDia(programa, 'no', 'ninguno', i), cambiado: false });
    // Solo se fijan los días entrenados que habrían cambiado (el martes era futsal y ahora no)
    expect(despues.dias.has(dia(0))).toBe(antes[0].join() !== sesionesDelDia(programa, 'no', 'ninguno', 0).join());
    expect(despues.dias.has(dia(1))).toBe(true);
    expect(despues.dias.has(dia(2))).toBe(false);
  });
});

describe('rutinas propias', () => {
  it('copiar una sesión da uids nuevos y un plan válido', () => {
    const { programa: p, id } = nuevaRutina(programa, { titulo: 'Pierna hotel', corto: 'Hotel', color: 'pierna', pierna: true }, 'pierna');
    expect(id).toMatch(/^pierna-/);
    const r = p.sesiones.find((s) => s.id === id)!;
    expect(r.propia).toBe(true);
    expect(r.bloques!.flatMap((b) => b.items).every((it) => it.uid!.startsWith(`${id}/`))).toBe(true);
    expect(validarPrograma(p)).toEqual([]);
    expect(() => borrarRutina(p, 'pierna')).toThrow();
    expect(borrarRutina(p, id).sesiones).toHaveLength(programa.sesiones.length);
  });

  it('crear una rutina no marca el plan como editado y sobrevive a «Restaurar» y a un programa.json nuevo', async () => {
    const base = new EntrenoDB('rutinas-1');
    const { programa: p } = await cargarPlan(base, leer);
    const { programa: conRutina, id } = nuevaRutina(p, { titulo: 'Full body', corto: 'Full', color: 'supA', pierna: false });
    await guardarPlan(conRutina, base);
    expect((await base.contenido.get('plan'))!.editado).toBe(false);
    // programa.json cambia: se actualiza solo (no estaba editado) y la rutina sigue
    const otro = texto.replace('"version": 1', '"version": 2');
    const { programa: actualizado } = await cargarPlan(base, async () => ({ programa: JSON.parse(otro), firma: firmar(otro) }));
    expect(actualizado.version).toBe(2);
    expect(actualizado.sesiones.find((s) => s.id === id)?.titulo).toBe('Full body');
    // Editar el plan sí lo marca; restaurar quita esa edición pero conserva la rutina
    const editado = structuredClone(actualizado);
    editado.sesiones.find((s) => s.id === 'pierna')!.foco = 'Cambiado';
    await guardarPlan(editado, base);
    expect((await base.contenido.get('plan'))!.editado).toBe(true);
    const restaurado = await restaurarPlan(base, leer);
    expect(restaurado.sesiones.find((s) => s.id === 'pierna')!.foco).not.toBe('Cambiado');
    expect(restaurado.sesiones.find((s) => s.id === id)).toBeTruthy();
  });
});
