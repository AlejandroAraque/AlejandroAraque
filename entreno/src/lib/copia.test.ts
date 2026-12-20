import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { exportar, importar, resumenCopia, validarCopia } from './copia';
import { EntrenoDB, sello } from './db';
import { cargarPlan, firmar } from './plan';
import type { Programa } from './programa';
import { elegir, guardarAjuste, guardarCheck, guardarDia, guardarNotaEjercicio, guardarNotaSesion, guardarSemana, guardarSerie } from './registro';

const texto = readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8');
const leer = async () => ({ programa: JSON.parse(texto) as Programa, firma: firmar(texto) });

async function conDatos(nombre: string) {
  const base = new EntrenoDB(nombre);
  await cargarPlan(base, leer);
  await guardarSemana('2026-12-14', 'no', 'ninguno', base);
  for (const o of [0, 1, 2])
    await guardarSerie(
      { fecha: '2026-12-14', sesionId: 'pierna', itemRef: 'pierna/2/0', ejercicioId: 'hip-thrust-con-barra', orden: o, campos: { kg: 102.5, reps: 6, segundos: null, metros: null, rir: 2, dolor: o, hecha: o < 2 } },
      base,
    );
  await guardarNotaSesion('2026-12-14', 'pierna', { nota: 'Bien', notaSiguiente: 'Asiento en 4' }, base);
  await guardarNotaEjercicio('2026-12-14', 'pierna', 'hip-thrust-con-barra', 'Almohadilla gruesa', base);
  await elegir('dominadas', 'jalon-con-agarre-neutro', base);
  await guardarCheck('2026-12-15', 'peor', base);
  await base.tests.put({ ...sello('t1'), fecha: '2026-12-01', tipo: 'prensa-unipodal', izquierda: 20, derecha: 18, unidad: 'reps', nota: 'ñ «comillas»' });
  await guardarDia('2026-12-16', ['supB'], base);
  await guardarAjuste('descanso', 120, base);
  await guardarAjuste('escalones', { 'hip-thrust-con-barra': { incremento: 5 } }, base);
  return base;
}

describe('8. exportar → importar', () => {
  it('devuelve exactamente los mismos datos', async () => {
    const a = await conDatos('copia-a');
    const copia = await exportar(a, new Date('2026-12-20T10:00:00Z'));
    // Pasa por texto, como el archivo real
    const leida = JSON.parse(JSON.stringify(copia));
    expect(validarCopia(leida)).toEqual([]);
    const b = new EntrenoDB('copia-b');
    await guardarSemana('2026-01-05', 'sab', 'ambos', b); // datos previos que deben desaparecer
    await importar(leida, b);
    const deVuelta = await exportar(b, new Date('2026-12-20T10:00:00Z'));
    expect(deVuelta).toEqual(copia);
    expect(await b.semanas.get('2026-01-05')).toBeUndefined();
  });
  it('resumen para el aviso antes de sobrescribir', async () => {
    const copia = await exportar(await conDatos('copia-c'));
    expect(resumenCopia(copia)).toMatchObject({ sesiones: 1, series: 2, tests: 1 });
  });
  it('rechaza archivos que no son copias', async () => {
    expect(validarCopia({ foo: 1 })).toEqual(['No es una copia de esta app.']);
    expect(validarCopia({ app: 'entreno', formato: 2 })[0]).toContain('no soportado');
    expect(validarCopia({ app: 'entreno', formato: 1, tablas: { series: [{}] } })).toContain('La tabla series tiene filas sin id.');
    await expect(importar({ app: 'entreno' } as never, new EntrenoDB('copia-d'))).rejects.toThrow();
  });
});
