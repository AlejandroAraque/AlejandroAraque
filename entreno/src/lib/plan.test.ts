import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EntrenoDB } from './db';
import { cargarPlan, firmar } from './plan';
import type { Programa } from './programa';

const texto = readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8');
const leer = async () => ({ programa: JSON.parse(texto) as Programa, firma: firmar(texto) });

describe('carga del plan', () => {
  it('copia programa.json a IndexedDB la primera vez y lo usa sin red después', async () => {
    const base = new EntrenoDB('t1');
    const p = await cargarPlan(base, leer);
    expect(p.ejercicios).toHaveLength(113);
    expect((await base.contenido.get('plan'))?.editado).toBe(false);
    const sinRed = await cargarPlan(base, () => Promise.reject(new Error('offline')));
    expect(sinRed).toEqual(p);
  });
  it('no pisa un plan editado aunque cambie programa.json', async () => {
    const base = new EntrenoDB('t2');
    await cargarPlan(base, leer);
    await base.contenido.update('plan', { editado: true, 'programa.sesiones': [] });
    const otro = async () => ({ ...(await leer()), firma: 'distinta' });
    expect((await cargarPlan(base, otro)).sesiones).toEqual([]);
  });
});
