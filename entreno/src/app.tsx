import { useEffect, useMemo, useState } from 'preact/hooks';
import { pedirPersistencia } from './lib/db';
import { useDatos, type Datos as DatosRegistro } from './lib/estado';
import { hoy as hoyMadrid } from './lib/fecha';
import { cargarPlan } from './lib/plan';
import type { Programa } from './lib/programa';
import { guardarAjuste } from './lib/registro';
import { ComoSeHace } from './components/ComoSeHace';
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
  const [programa, setPrograma] = useState<Programa | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>('hoy');
  const [persistente, setPersistente] = useState<boolean | null>(null);
  const datos = useDatos();
  const hoy = useHoy();

  useEffect(() => {
    cargarPlan().then(setPrograma, (e) => setError(String(e?.message ?? e)));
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
            {vista === 'datos' && <Datos programa={programa} datos={datos} persistente={persistente} />}
          </div>
        </main>
      )}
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

function Datos({ programa, datos, persistente }: { programa: Programa; datos: DatosRegistro; persistente: boolean | null }) {
  const items = programa.sesiones.flatMap((s) => s.bloques ?? []).flatMap((b) => b.items);
  const [descanso, setDescanso] = useState(String(datos.ajustes.descanso));
  return (
    <>
      <div class="head">
        <h2>Datos</h2>
      </div>
      <section class="tarjeta">
        <h3>Ajustes</h3>
        <label class="campo">
          <span>Descanso por defecto (segundos)</span>
          <input
            type="text"
            inputMode="numeric"
            value={descanso}
            onInput={(e) => setDescanso(e.currentTarget.value)}
            onChange={() => {
              const n = Math.round(Number(descanso));
              if (n >= 10 && n <= 900) guardarAjuste('descanso', n);
              else setDescanso(String(datos.ajustes.descanso));
            }}
          />
        </label>
        <div class="campo">
          <span id="lbl-tema">Tema</span>
          <div class="seg claro" role="group" aria-labelledby="lbl-tema">
            {(
              [
                ['auto', 'Automático'],
                ['light', 'Claro'],
                ['dark', 'Oscuro'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={datos.ajustes.tema === v} onClick={() => guardarAjuste('tema', v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section class="tarjeta">
        <h3>Registro</h3>
        <ul>
          <li>{datos.sesiones.length} sesiones con datos</li>
          <li>{datos.series.filter((s) => s.hecha).length} series hechas</li>
          <li>{datos.tests.length} tests</li>
          <li>
            Almacenamiento persistente:{' '}
            {persistente === null ? 'el navegador no lo permite' : persistente ? 'sí' : 'no concedido (el navegador puede borrar los datos)'}
          </li>
          <li>Todo se guarda en este dispositivo. Exportar e importar llega en la fase 5.</li>
        </ul>
      </section>
      <section class="tarjeta">
        <h3>Plan</h3>
        <ul>
          <li>
            {programa.ejercicios.length} ejercicios, {programa.sesiones.length} sesiones, {items.length} ítems
          </li>
          <li>
            programa.json versión {programa.version}, generado el {programa.generado}
          </li>
        </ul>
      </section>
    </>
  );
}
