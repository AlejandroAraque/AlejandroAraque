import { useMemo, useState } from 'preact/hooks';
import { anadirItem, editarItem, moverItem, quitarItem } from '../lib/editor';
import { guardarPlan, restaurarPlan } from '../lib/plan';
import { indice, type Item, type Programa } from '../lib/programa';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function guardar(p: Programa) {
  try {
    await guardarPlan(p);
  } catch (e) {
    alert(`No se ha guardado: ${(e as Error).message}`);
  }
}

/** Editor sencillo: dosis y nota, reordenar, añadir y quitar ejercicios. */
export function Editor({ programa, hayVersionNueva }: { programa: Programa; hayVersionNueva: boolean }) {
  const editables = programa.sesiones.filter((s) => s.bloques?.length);
  const [sid, setSid] = useState(editables[0]?.id ?? '');
  const { ejercicio } = useMemo(() => indice(programa), [programa]);
  const sesion = editables.find((s) => s.id === sid) ?? editables[0];

  const restaurar = async () => {
    if (!confirm('¿Restaurar el plan original de programa.json? Se pierden los cambios del editor; lo registrado se conserva.')) return;
    await restaurarPlan();
  };

  return (
    <section class="tarjeta editor">
      <h3>Editar plan</h3>
      {hayVersionNueva && (
        <p class="aviso">
          Hay una versión nueva de programa.json. Tu plan está editado, así que se mantiene; restaura el original para usar la nueva.
        </p>
      )}
      <p class="hint">Los cambios se guardan al momento. Reordenar o quitar no toca lo ya registrado.</p>
      <label class="campo">
        <span>Sesión</span>
        <select value={sesion.id} onChange={(e) => setSid(e.currentTarget.value)}>
          {editables.map((s) => (
            <option key={s.id} value={s.id}>
              {s.titulo}
            </option>
          ))}
        </select>
      </label>
      {sesion.bloques!.map((b, bi) => (
        <div class="ed-bloque" key={bi}>
          <h4>{b.titulo}</h4>
          {b.items.map((it, ii) => (
            <FilaEditor
              key={it.uid ?? ii}
              item={it}
              nombre={ejercicio.get(it.ejercicio)?.nombre ?? it.ejercicio}
              primero={ii === 0}
              ultimo={ii === b.items.length - 1}
              onCambio={(c) => guardar(editarItem(programa, { sesionId: sesion.id, bloque: bi, indice: ii }, c))}
              onMover={(d) => guardar(moverItem(programa, { sesionId: sesion.id, bloque: bi, indice: ii }, d))}
              onQuitar={() => guardar(quitarItem(programa, { sesionId: sesion.id, bloque: bi, indice: ii }))}
            />
          ))}
          <Anadir programa={programa} onAnadir={(id, dosis) => guardar(anadirItem(programa, sesion.id, bi, id, dosis))} />
        </div>
      ))}
      <button type="button" class="mini peligro" onClick={restaurar}>
        Restaurar plan original
      </button>
    </section>
  );
}

function FilaEditor(p: {
  item: Item;
  nombre: string;
  primero: boolean;
  ultimo: boolean;
  onCambio: (c: { dosis: string; nota: string }) => void;
  onMover: (d: -1 | 1) => void;
  onQuitar: () => void;
}) {
  const [editando, setEditando] = useState(false);
  const [dosis, setDosis] = useState(p.item.dosis);
  const [nota, setNota] = useState(p.item.nota ?? '');
  const abrir = () => {
    setDosis(p.item.dosis);
    setNota(p.item.nota ?? '');
    setEditando(true);
  };
  return (
    <div class="ed-item">
      <div class="ed-fila">
        <div class="ed-nombre">
          <b>{p.nombre}</b>
          <span>
            {p.item.dosis}
            {p.item.nota ? ` · ${p.item.nota}` : ''}
          </span>
        </div>
        <div class="ed-botones">
          <button type="button" class="mini" aria-label={`Subir ${p.nombre}`} disabled={p.primero} onClick={() => p.onMover(-1)}>
            ↑
          </button>
          <button type="button" class="mini" aria-label={`Bajar ${p.nombre}`} disabled={p.ultimo} onClick={() => p.onMover(1)}>
            ↓
          </button>
          <button type="button" class="mini" aria-label={`Editar ${p.nombre}`} aria-expanded={editando} onClick={() => (editando ? setEditando(false) : abrir())}>
            ✎
          </button>
          <button
            type="button"
            class="mini"
            aria-label={`Quitar ${p.nombre}`}
            onClick={() => confirm(`¿Quitar «${p.nombre}» de esta sesión? Lo ya registrado se conserva.`) && p.onQuitar()}
          >
            ×
          </button>
        </div>
      </div>
      {editando && (
        <div class="pane">
          <label class="campo">
            <span>Dosis</span>
            <input type="text" value={dosis} onInput={(e) => setDosis(e.currentTarget.value)} />
          </label>
          <label class="campo">
            <span>Nota</span>
            <textarea rows={2} value={nota} onInput={(e) => setNota(e.currentTarget.value)} />
          </label>
          <div class="tools">
            <button
              type="button"
              class="primario"
              disabled={!dosis.trim()}
              onClick={() => {
                p.onCambio({ dosis: dosis.trim(), nota });
                setEditando(false);
              }}
            >
              Guardar
            </button>
            <button type="button" class="mini" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Anadir({ programa, onAnadir }: { programa: Programa; onAnadir: (id: string, dosis: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState('');
  const [elegido, setElegido] = useState<string | null>(null);
  const [dosis, setDosis] = useState('3 × 10');
  const lista = q.trim() ? programa.ejercicios.filter((e) => norm(e.nombre).includes(norm(q))).slice(0, 8) : [];
  const cerrar = () => {
    setAbierto(false);
    setQ('');
    setElegido(null);
  };
  if (!abierto)
    return (
      <button type="button" class="mini" onClick={() => setAbierto(true)}>
        + Añadir ejercicio
      </button>
    );
  const ej = programa.ejercicios.find((e) => e.id === elegido);
  return (
    <div class="pane">
      {!ej ? (
        <>
          <input class="buscar" type="search" placeholder="Buscar en el catálogo" aria-label="Buscar en el catálogo" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
          <div class="opts">
            {lista.map((e) => (
              <button key={e.id} type="button" class="opt" onClick={() => setElegido(e.id)}>
                <span>{e.nombre}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <b>{ej.nombre}</b>
          <label class="campo">
            <span>Dosis</span>
            <input type="text" value={dosis} onInput={(e) => setDosis(e.currentTarget.value)} />
          </label>
          <div class="tools">
            <button
              type="button"
              class="primario"
              disabled={!dosis.trim()}
              onClick={() => {
                onAnadir(ej.id, dosis.trim());
                cerrar();
              }}
            >
              Añadir
            </button>
          </div>
        </>
      )}
      <button type="button" class="mini" onClick={cerrar}>
        Cancelar
      </button>
    </div>
  );
}
