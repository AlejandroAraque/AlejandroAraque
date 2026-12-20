import { useEffect, useMemo, useState } from 'preact/hooks';
import { db, type Contenido } from './lib/db';
import { useDatos, useLive } from './lib/estado';
import { hoy as hoyMadrid } from './lib/fecha';
import { cargarPlan } from './lib/plan';
import { pedirPersistencia } from './lib/db';
import type { Programa } from './lib/programa';
import { Actualizar } from './components/Actualizar';
import { ComoSeHace } from './components/ComoSeHace';
import { Datos } from './components/Datos';
import { Descanso } from './components/Descanso';
import { Hoy } from './components/Hoy';
import { Progreso } from './components/Progreso';

type Vista = 'hoy' | 'ejercicios' | 'progreso' | 'datos';
const VISTAS: [Vista, string][] = [
  ['hoy', 'Hoy'],
  ['ejercicios', 'Ejercicios'],
  ['progreso', 'Progreso'],
  ['datos', 'Datos'],
];

/** Fecha de hoy que cambia sola a medianoche (por si la app se queda abierta). */
function useHoy() {
  const [f, setF] = useState(hoyMadrid());
  useEffect(() => {
    const iv = setInterval(() => setF(hoyMadrid()), 30_000);
    const vis = () => setF(hoyMadrid());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  return f;
}

export function App() {
  const [listo, setListo] = useState(false);
  const [hayVersionNueva, setHayVersionNueva] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>('hoy');
  const [persistente, setPersistente] = useState<boolean | null>(null);
  const datos = useDatos();
  // El plan vive en IndexedDB: el editor, «Restaurar» e «Importar» se ven al momento.
  const plan = useLive<Contenido | undefined>(() => db.contenido.get('plan'), []);
  const programa = listo ? plan?.programa : undefined;
  const hoy = useHoy();

  useEffect(() => {
    cargarPlan().then(
      (r) => {
        setHayVersionNueva(r.hayVersionNueva);
        setListo(true);
      },
      (e) => setError(String(e?.message ?? e)),
    );
    pedirPersistencia().then(setPersistente, () => setPersistente(false));
  }, []);

  const tema = datos?.ajustes.tema ?? 'auto';
  useEffect(() => {
    if (tema === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = tema;
  }, [tema]);

  const cambiarVista = (v: Vista) => {
    setVista(v);
    window.scrollTo(0, 0);
  };

  if (error)
    return (
      <main class="band">
        <div class="wrap">
          <h2>No se pudo cargar el plan</h2>
          <pre class="err">{error}</pre>
        </div>
      </main>
    );
  if (!programa || !datos) return <main class="band cargando">Cargando…</main>;

  return (
    <>
      {vista === 'hoy' ? (
        <Hoy programa={programa} datos={datos} hoy={hoy} />
      ) : (
        <main class="band pagina">
          <div class="wrap">
            {vista === 'ejercicios' && <Catalogo programa={programa} />}
            {vista === 'progreso' && <Progreso programa={programa} datos={datos} hoy={hoy} />}
            {vista === 'datos' && <Datos programa={programa} editado={!!plan?.editado} hayVersionNueva={hayVersionNueva && !!plan?.editado} datos={datos} persistente={persistente} />}
          </div>
        </main>
      )}
      <Actualizar />
      <Descanso />
      <nav class="tabs" aria-label="Secciones">
        {VISTAS.map(([v, l]) => (
          <button key={v} type="button" aria-current={vista === v ? 'page' : undefined} onClick={() => cambiarVista(v)}>
            {l}
          </button>
        ))}
      </nav>
    </>
  );
}

function Catalogo({ programa }: { programa: Programa }) {
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState<string | null>(null);
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = useMemo(() => programa.ejercicios.filter((e) => norm(e.nombre).includes(norm(q))), [programa, q]);
  return (
    <>
      <div class="head">
        <h2>Ejercicios</h2>
        <span class="when">{programa.ejercicios.length} en el plan</span>
      </div>
      <input class="buscar" type="search" aria-label="Buscar ejercicio" placeholder="Buscar ejercicio" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      <div class="ses" style={{ '--c': 'var(--ball)' }}>
        <div class="blk">
          {lista.map((e) => (
            <div key={e.id} class="ex ex-cat">
              <button type="button" class="exbtn" aria-expanded={abierto === e.id} onClick={() => setAbierto(abierto === e.id ? null : e.id)}>
                <span class="n">{e.nombre}</span>
                <span class="d">{abierto === e.id ? '−' : '+'}</span>
              </button>
              {abierto === e.id && <ComoSeHace ej={e} />}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
