import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EntrenoDB } from './db';
import { anadirItem, editarItem, moverItem, quitarItem } from './editor';
import { cargarPlan, firmar, guardarPlan, restaurarPlan } from './plan';
import { buscarRef, faltanUids, refItem, type Programa } from './programa';

const texto = readFileSync(new URL('../../public/programa.json', import.meta.url), 'utf8');
const leer = async () => ({ programa: JSON.parse(texto) as Programa, firma: firmar(texto) });
const original: Programa = JSON.parse(texto);
let n = 0;
const nueva = () => new EntrenoDB(`plan-${n++}`);

describe('carga del plan', () => {
  it('copia programa.json a IndexedDB la primera vez, con uid = posición, y lo usa sin red después', async () => {
    const base = nueva();
    const { programa: p } = await cargarPlan(base, leer);
    expect(p.ejercicios).toHaveLength(113);
    expect(faltanUids(p)).toBe(false);
    expect(p.sesiones.find((s) => s.id === 'pierna')!.bloques![2].items[0].uid).toBe('pierna/2/0');
    expect((await base.contenido.get('plan'))?.editado).toBe(false);
    const sinRed = await cargarPlan(base, () => Promise.reject(new Error('offline')));
    expect(sinRed.programa).toEqual(p);
  });
  it('el contenido no cambia al asignar los uid', async () => {
    const { programa: p } = await cargarPlan(nueva(), leer);
    const sinUid = structuredClone(p);
    sinUid.sesiones.forEach((s) => s.bloques?.forEach((b) => b.items.forEach((i) => delete i.uid)));
    expect(sinUid).toEqual(original);
  });
  it('migra un plan guardado sin uid', async () => {
    const base = nueva();
    await cargarPlan(base, leer);
    await base.contenido.update('plan', { programa: original, editado: true });
    const { programa } = await cargarPlan(base, leer);
    expect(faltanUids(programa)).toBe(false);
    expect(faltanUids((await base.contenido.get('plan'))!.programa)).toBe(false);
  });
  it('no pisa un plan editado aunque cambie programa.json, y avisa de la versión nueva', async () => {
    const base = nueva();
    const { programa } = await cargarPlan(base, leer);
    await guardarPlan(editarItem(programa, { sesionId: 'pierna', bloque: 2, indice: 0 }, { dosis: '4 × 5' }), base);
    const otro = async () => ({ ...(await leer()), firma: 'distinta' });
    const r = await cargarPlan(base, otro);
    expect(r.programa.sesiones.find((s) => s.id === 'pierna')!.bloques![2].items[0].dosis).toBe('4 × 5');
    expect(r.hayVersionNueva).toBe(true);
    // Restaurar vuelve al original
    const rest = await restaurarPlan(base, otro);
    expect(rest.sesiones.find((s) => s.id === 'pierna')!.bloques![2].items[0].dosis).toBe('3 × 5-6');
    expect((await base.contenido.get('plan'))?.editado).toBe(false);
    expect((await cargarPlan(base, otro)).hayVersionNueva).toBe(false);
  });
  it('guardarPlan rechaza un plan inválido', async () => {
    const base = nueva();
    const { programa } = await cargarPlan(base, leer);
    const roto = structuredClone(programa);
    roto.sesiones[0].bloques![0].items[0].ejercicio = 'no-existe';
    await expect(guardarPlan(roto, base)).rejects.toThrow('ejercicio desconocido');
  });
});

describe('editor del plan', () => {
  const pos = { sesionId: 'pierna', bloque: 2, indice: 0 };
  const items = (p: Programa) => p.sesiones.find((s) => s.id === 'pierna')!.bloques![2].items;
  let base: Programa;
  it('prepara', async () => {
    base = (await cargarPlan(nueva(), leer)).programa;
  });
  it('cambia dosis y nota sin tocar el original', () => {
    const p = editarItem(base, pos, { dosis: '4 × 6', nota: '' });
    expect(items(p)[0]).toMatchObject({ dosis: '4 × 6', nota: null, uid: 'pierna/2/0' });
    expect(items(base)[0].dosis).toBe('3 × 5-6');
  });
  it('reordenar conserva el uid: el registro sigue apuntando al mismo ejercicio', () => {
    const p = moverItem(base, pos, 1);
    expect(items(p).map((i) => i.ejercicio).slice(0, 2)).toEqual(['dominadas', 'hip-thrust-con-barra']);
    const r = buscarRef(p, 'pierna/2/0');
    expect(r?.item?.ejercicio).toBe('hip-thrust-con-barra');
    expect(refItem('pierna', 2, 1, items(p)[1])).toBe('pierna/2/0');
    expect(moverItem(base, pos, -1)).toEqual(base); // el primero no sube
  });
  it('quitar y añadir', () => {
    const q = quitarItem(base, pos);
    expect(items(q)).toHaveLength(3);
    // Un ítem quitado sigue sabiendo su bloque (para el volumen de semanas pasadas)
    expect(buscarRef(q, 'pierna/2/0')?.bloque.titulo).toBe('Fuerza');
    expect(buscarRef(q, 'pierna/2/0')?.item).toBeUndefined();
    const a = anadirItem(base, 'pierna', 2, 'face-pull', '3 × 15');
    const nuevo = items(a).at(-1)!;
    expect(nuevo).toMatchObject({ ejercicio: 'face-pull', dosis: '3 × 15', nota: null, alternativas: [] });
    expect(nuevo.uid).toMatch(/^pierna\/2\/\+/);
    expect(() => anadirItem(base, 'pierna', 2, 'no-existe', '1')).toThrow();
  });
});
