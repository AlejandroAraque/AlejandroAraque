// Operaciones del editor del plan. Todas devuelven un plan nuevo y conservan
// el uid de cada ítem, así el registro sigue apuntando al ejercicio correcto.
import type { Item, Programa } from './programa';

type Pos = { sesionId: string; bloque: number; indice: number };

function conBloque(p: Programa, sesionId: string, bloque: number, f: (items: Item[]) => void): Programa {
  const c: Programa = structuredClone(p);
  const b = c.sesiones.find((s) => s.id === sesionId)?.bloques?.[bloque];
  if (!b) throw new Error(`No existe el bloque ${bloque} de ${sesionId}`);
  f(b.items);
  return c;
}

export function editarItem(p: Programa, pos: Pos, cambios: { dosis?: string; nota?: string | null }): Programa {
  return conBloque(p, pos.sesionId, pos.bloque, (items) => {
    const it = items[pos.indice];
    if (cambios.dosis !== undefined) it.dosis = cambios.dosis;
    if (cambios.nota !== undefined) it.nota = cambios.nota?.trim() ? cambios.nota : null;
  });
}

/** Mueve un ítem dentro de su bloque (delta −1 sube, +1 baja). */
export function moverItem(p: Programa, pos: Pos, delta: -1 | 1): Programa {
  return conBloque(p, pos.sesionId, pos.bloque, (items) => {
    const j = pos.indice + delta;
    if (j < 0 || j >= items.length) return;
    [items[pos.indice], items[j]] = [items[j], items[pos.indice]];
  });
}

export function quitarItem(p: Programa, pos: Pos): Programa {
  return conBloque(p, pos.sesionId, pos.bloque, (items) => {
    items.splice(pos.indice, 1);
  });
}

export function nuevoUid(sesionId: string, bloque: number) {
  return `${sesionId}/${bloque}/+${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Añade un ejercicio del catálogo al final del bloque. */
export function anadirItem(p: Programa, sesionId: string, bloque: number, ejercicio: string, dosis: string): Programa {
  if (!p.ejercicios.some((e) => e.id === ejercicio)) throw new Error(`Ejercicio desconocido: ${ejercicio}`);
  return conBloque(p, sesionId, bloque, (items) => {
    items.push({ uid: nuevoUid(sesionId, bloque), ejercicio, dosis, nota: null, alternativas: [] });
  });
}
