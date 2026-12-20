// Tipos y lógica pura sobre el contenido de programa.json.

export type Partido = 'sab' | 'dom' | 'no';
export type Futsal = 'ambos' | 'martes' | 'jueves' | 'ninguno';

export interface Ejercicio {
  id: string;
  nombre: string;
  dibujo: string | null;
  pasos: string[];
  clave: string;
  grupos: string[];
}

export interface Alternativa {
  ejercicio: string;
  dosis: string | null;
}

export interface Item {
  /**
   * Referencia estable del ítem para el registro (series.itemRef). En el plan
   * original es «sesión/bloque/índice»; el editor la conserva al reordenar y da
   * una nueva a los ítems añadidos.
   */
  uid?: string;
  ejercicio: string;
  dosis: string;
  nota: string | null;
  alternativas: Alternativa[];
}

export interface Bloque {
  titulo: string;
  nota: string | null;
  soloSiSinPartido?: boolean;
  items: Item[];
}

export interface Sesion {
  id: string;
  titulo: string;
  corto: string;
  color: string;
  duracion: string | null;
  foco: string;
  bloques?: Bloque[];
  info?: string[];
  /** Rutina creada por el usuario (no viene de programa.json). */
  propia?: boolean;
}

export interface TestDef {
  id: string;
  nombre: string;
  cada: string;
  mide: string;
}

export interface Programa {
  version: number;
  generado: string;
  zonaHoraria: string;
  semanaEmpiezaEn: string;
  ejercicios: Ejercicio[];
  sesiones: Sesion[];
  escenarios: {
    partido: Record<Partido, string>;
    futsal: Record<Futsal, string>;
    dias: string[];
    semana: Record<Partido, Record<Futsal, string[][]>>;
    notas: Record<Partido, string>;
  };
  reglas: { titulo: string; lineas: string[] }[];
  /** Series efectivas por semana: [mínimo, máximo] por grupo muscular. */
  objetivosSeriesSemana: Record<string, [number, number]>;
  /**
   * Referencia (no objetivo) para pierna, glúteo e isquio según el escenario de
   * la semana. Sin aviso por debajo; aviso solo si se pasa del máximo.
   */
  referenciaSeriesSemana?: {
    nota?: string;
    conFutsalOPartido: Record<string, [number, number]>;
    sinFutsalNiPartido: Record<string, [number, number]>;
  };
  tests: TestDef[];
}

/** Comprueba la forma del plan. Devuelve la lista de problemas (vacía si está bien). */
export function validarPrograma(p: Programa): string[] {
  const err: string[] = [];
  if (!Array.isArray(p?.ejercicios) || !Array.isArray(p?.sesiones) || !p?.escenarios?.semana)
    return ['Faltan ejercicios, sesiones o escenarios.semana'];
  const ej = new Set(p.ejercicios.map((e) => e.id));
  const ses = new Set(p.sesiones.map((s) => s.id));
  if (ej.size !== p.ejercicios.length) err.push('Hay ids de ejercicio repetidos');
  for (const s of p.sesiones) {
    if (!s.bloques && !s.info) err.push(`Sesión ${s.id} sin bloques ni info`);
    s.bloques?.forEach((b, bi) =>
      b.items.forEach((it, ii) => {
        const r = `${s.id}/${bi}/${ii}`;
        if (!ej.has(it.ejercicio)) err.push(`${r}: ejercicio desconocido ${it.ejercicio}`);
        it.alternativas.forEach((a) => {
          if (!ej.has(a.ejercicio)) err.push(`${r}: alternativa desconocida ${a.ejercicio}`);
        });
      }),
    );
  }
  for (const [partido, porFutsal] of Object.entries(p.escenarios.semana))
    for (const [futsal, dias] of Object.entries(porFutsal)) {
      if (dias.length !== 7) err.push(`${partido}/${futsal}: ${dias.length} días`);
      dias.flat().forEach((id) => {
        if (!ses.has(id)) err.push(`${partido}/${futsal}: sesión desconocida ${id}`);
      });
    }
  return err;
}

/** Ids de sesión de un día (0 = lunes). */
export function sesionesDelDia(p: Programa, partido: Partido, futsal: Futsal, dia: number): string[] {
  return p.escenarios.semana[partido][futsal][dia];
}

/** Bloques que se ven con ese partido: «soloSiSinPartido» solo cuando no hay partido. */
export function bloquesVisibles(s: Sesion, partido: Partido): Bloque[] {
  return (s.bloques ?? []).filter((b) => !b.soloSiSinPartido || partido === 'no');
}

export function indice(p: Programa) {
  return {
    ejercicio: new Map(p.ejercicios.map((e) => [e.id, e])),
    sesion: new Map(p.sesiones.map((s) => [s.id, s])),
  };
}

const normal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Parejas de superserie de un bloque, a partir de notas como «En superserie con
 * las dominadas»: la pareja es el otro ítem del bloque cuyo ejercicio original
 * contiene esa palabra. Devuelve índice → índice de la pareja, en los dos sentidos.
 */
export function superseries(b: Bloque, ejercicios: Map<string, Ejercicio>): Map<number, number> {
  const out = new Map<number, number>();
  b.items.forEach((it, i) => {
    const m = normal(it.nota ?? '').match(/superserie con (?:el |la |los |las )?([a-z0-9]+)/);
    if (!m) return;
    const j = b.items.findIndex((x, k) => k !== i && normal(ejercicios.get(x.ejercicio)?.nombre ?? '').includes(m[1]));
    if (j < 0) return;
    out.set(i, j);
    if (!out.has(j)) out.set(j, i);
  });
  return out;
}

/** Referencia de un ítem para el registro: su uid o, si no tiene, su posición. */
export const refItem = (sesionId: string, bloque: number, indice: number, it?: Item) => it?.uid ?? `${sesionId}/${bloque}/${indice}`;

/** Copia del plan con uid en todos los ítems (los que no lo tienen reciben su posición). */
export function asignarUids(p: Programa): Programa {
  const c: Programa = structuredClone(p);
  for (const s of c.sesiones)
    s.bloques?.forEach((b, bi) =>
      b.items.forEach((it, ii) => {
        it.uid ??= `${s.id}/${bi}/${ii}`;
      }),
    );
  return c;
}

export const faltanUids = (p: Programa) => p.sesiones.some((s) => s.bloques?.some((b) => b.items.some((i) => !i.uid)));

/**
 * Ítem al que apunta una referencia del registro. Si ya no está en el plan
 * (se quitó con el editor), devuelve al menos el bloque de su posición original.
 */
export function buscarRef(p: Programa, ref: string): { sesion: Sesion; bloque: Bloque; item?: Item } | null {
  for (const s of p.sesiones)
    for (const [bi, b] of (s.bloques ?? []).entries())
      for (const [ii, it] of b.items.entries()) if (refItem(s.id, bi, ii, it) === ref) return { sesion: s, bloque: b, item: it };
  const [sid, bi] = ref.split('/');
  const s = p.sesiones.find((x) => x.id === sid);
  const b = s?.bloques?.[Number(bi)];
  return s && b ? { sesion: s, bloque: b } : null;
}
