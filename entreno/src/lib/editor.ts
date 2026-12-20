// Operaciones del editor del plan. Todas devuelven un plan nuevo y conservan
// el uid de cada ítem, así el registro sigue apuntando al ejercicio correcto.
import type { Item, Programa, Sesion } from './programa';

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

// --- Rutinas propias ---------------------------------------------------------
/** Colores de sesión que ya existen en la hoja de estilos. */
export const COLORES_RUTINA = ['pierna', 'supA', 'supB', 'pista', 'suave', 'futsal'] as const;

export interface DatosRutina {
  titulo: string;
  corto: string;
  color: string;
  /** Cuenta como sesión de pierna para las reglas de 24 h y de rodilla. */
  pierna: boolean;
}

const aleatorio = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Crea una rutina propia, vacía o copiando los bloques de otra sesión. El id
 * empieza por «pierna-» si es de pierna (así la ven las reglas) o por «r-».
 */
export function nuevaRutina(p: Programa, datos: DatosRutina, copiarDe?: string): { programa: Programa; id: string } {
  const id = `${datos.pierna ? 'pierna-' : 'r-'}${aleatorio()}`;
  const origen = copiarDe ? p.sesiones.find((s) => s.id === copiarDe) : undefined;
  if (copiarDe && !origen?.bloques) throw new Error(`No se puede copiar la sesión ${copiarDe}`);
  const bloques = origen
    ? structuredClone(origen.bloques!).map((b, bi) => ({ ...b, items: b.items.map((it, ii) => ({ ...it, uid: `${id}/${bi}/${ii}` })) }))
    : [{ titulo: 'Ejercicios', nota: null, items: [] }];
  const sesion: Sesion = {
    id,
    titulo: datos.titulo.trim(),
    corto: datos.corto.trim() || datos.titulo.trim().slice(0, 8),
    color: datos.color,
    duracion: origen?.duracion ?? null,
    foco: origen ? `Basada en ${origen.titulo}.` : '',
    bloques,
    propia: true,
  };
  const c: Programa = structuredClone(p);
  c.sesiones.push(sesion);
  return { programa: c, id };
}

/** Cambia nombre, nombre corto, color o foco de una rutina propia. */
export function editarRutina(p: Programa, id: string, cambios: Partial<Pick<Sesion, 'titulo' | 'corto' | 'color' | 'foco'>>): Programa {
  const c: Programa = structuredClone(p);
  const s = c.sesiones.find((x) => x.id === id);
  if (!s?.propia) throw new Error('Solo se pueden cambiar las rutinas propias');
  Object.assign(s, cambios);
  return c;
}

/** Borra una rutina propia (lo ya registrado se conserva). */
export function borrarRutina(p: Programa, id: string): Programa {
  if (!p.sesiones.find((x) => x.id === id)?.propia) throw new Error('Solo se pueden borrar las rutinas propias');
  const c: Programa = structuredClone(p);
  c.sesiones = c.sesiones.filter((x) => x.id !== id);
  return c;
}

/** Añade un bloque vacío al final de una rutina propia. */
export function anadirBloque(p: Programa, id: string, titulo: string): Programa {
  const c: Programa = structuredClone(p);
  const s = c.sesiones.find((x) => x.id === id);
  if (!s?.propia) throw new Error('Solo se pueden añadir bloques a las rutinas propias');
  (s.bloques ??= []).push({ titulo: titulo.trim() || 'Bloque', nota: null, items: [] });
  return c;
}
