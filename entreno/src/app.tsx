import { useEffect, useMemo, useState } from 'preact/hooks';
import { db, pedirPersistencia } from './lib/db';
import { cargarPlan } from './lib/plan';
import { indice, sesionesDelDia, type Programa, type Futsal, type Partido } from './lib/programa';
import { DIAS, DIAS_CORTOS, diaDelMes, diaSemana, hoy, lunesDe, sumarDias } from './lib/fecha';
import { semanaVigente } from './lib/semanas';
import { ComoSeHace } from './components/ComoSeHace';

type Vista = 'hoy' | 'ejercicios' | 'datos';

export function App() {
  const [programa, setPrograma] = useState<Programa | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>('hoy');
  const [persistente, setPersistente] = useState<boolean | null>(null);
  const [semana, setSemana] = useState<{ partido: Partido; futsal: Futsal } | null>(null);
  const fecha = hoy();
  const lunes = lunesDe(fecha);

  useEffect(() => {
    cargarPlan().then(setPrograma, (e) => setError(String(e?.message ?? e)));
    semanaVigente(db, lunes).then(setSemana);
    pedirPersistencia().then(setPersistente, () => setPersistente(false));
  }, [lunes]);

  if (error)
    return (
      <main class="band">
        <div class="wrap">
          <h2>No se pudo cargar el plan</h2>
          <pre class="err">{error}</pre>
        </div>
      </main>
    );
  if (!programa || !semana) return <main class="band cargando">Cargando…</main>;

  return (
    <>
      <Cabecera programa={programa} fecha={fecha} semana={semana} />
      <main class="band">
        <div class="wrap">
          {vista === 'hoy' && <Hoy programa={programa} fecha={fecha} semana={semana} />}
          {vista === 'ejercicios' && <Catalogo programa={programa} />}
          {vista === 'datos' && <Datos programa={programa} persistente={persistente} />}
        </div>
      </main>
      <nav class="tabs" aria-label="Secciones">
        {(
          [
            ['hoy', 'Hoy'],
            ['ejercicios', 'Ejercicios'],
            ['datos', 'Datos'],
          ] as [Vista, string][]
        ).map(([v, l]) => (
          <button key={v} type="button" aria-current={vista === v ? 'page' : undefined} onClick={() => setVista(v)}>
            {l}
          </button>
        ))}
      </nav>
    </>
  );
}

function Cabecera({ programa, fecha, semana }: { programa: Programa; fecha: string; semana: { partido: Partido; futsal: Futsal } }) {
  const { sesion } = useMemo(() => indice(programa), [programa]);
  const lunes = lunesDe(fecha);
  const hoyI = diaSemana(fecha);
  return (
    <header class="band">
      <div class="wrap">
        <h1>Semana de entreno</h1>
        <p class="sub">
          Partido: {programa.escenarios.partido[semana.partido]} · Futsal:{' '}
          {programa.escenarios.futsal[semana.futsal]}
        </p>
        <div class="week">
          {DIAS.map((n, i) => {
            const ids = sesionesDelDia(programa, semana.partido, semana.futsal, i);
            const ses = ids.map((id) => sesion.get(id)!);
            return (
              <div key={i} class={`day${i === hoyI ? ' today sel' : ''}`} aria-label={`${n}: ${ses.map((s) => s.corto).join(' ')}`}>
                <small>{DIAS_CORTOS[i]}</small>
                <b>{diaDelMes(sumarDias(lunes, i))}</b>
                <span class="dot" style={{ background: `var(--${ses[0].color})` }} />
                <span class="tag">{ses.map((s) => s.corto).join(' ')}</span>
              </div>
            );
          })}
        </div>
        <p class="legend">{programa.escenarios.notas[semana.partido]}</p>
      </div>
    </header>
  );
}

function Hoy({ programa, fecha, semana }: { programa: Programa; fecha: string; semana: { partido: Partido; futsal: Futsal } }) {
  const { sesion } = useMemo(() => indice(programa), [programa]);
  const d = diaSemana(fecha);
  const ses = sesionesDelDia(programa, semana.partido, semana.futsal, d).map((id) => sesion.get(id)!);
  return (
    <>
      <div class="head">
        <div>
          <p class="when">
            Hoy · {DIAS[d]} {diaDelMes(fecha)}
          </p>
          <h2>{ses.map((s) => s.titulo).join(' + ')}</h2>
        </div>
      </div>
      {ses.map((s) => (
        <article key={s.id} class="ses" style={{ '--c': `var(--${s.color})` }}>
          <div class="top">
            <h3>{s.titulo}</h3>
            {s.duracion && <div class="meta">{s.duracion}</div>}
            <div class="focus">{s.foco}</div>
          </div>
          {s.info && (
            <div class="info">
              <ul>
                {s.info.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          )}
        </article>
      ))}
      <p class="hint">Fase 1: esqueleto. El registro de la sesión llega en la fase 2.</p>
    </>
  );
}

function Catalogo({ programa }: { programa: Programa }) {
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState<string | null>(null);
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = programa.ejercicios.filter((e) => norm(e.nombre).includes(norm(q)));
  return (
    <>
      <div class="head">
        <h2>Ejercicios</h2>
        <span class="when">{programa.ejercicios.length} en el plan</span>
      </div>
      <input class="buscar" type="search" placeholder="Buscar ejercicio" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      <div class="ses" style={{ '--c': 'var(--ball)' }}>
        <div class="blk">
          {lista.map((e) => (
            <div key={e.id} class="ex ex-cat">
              <button
                type="button"
                class="exbtn"
                aria-expanded={abierto === e.id}
                onClick={() => setAbierto(abierto === e.id ? null : e.id)}
              >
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

function Datos({ programa, persistente }: { programa: Programa; persistente: boolean | null }) {
  const bloques = programa.sesiones.flatMap((s) => s.bloques ?? []);
  const items = bloques.flatMap((b) => b.items);
  return (
    <>
      <div class="head">
        <h2>Datos</h2>
      </div>
      <div class="rule">
        <h3>Plan cargado</h3>
        <ul>
          <li>{programa.ejercicios.length} ejercicios</li>
          <li>
            {programa.sesiones.length} sesiones, {bloques.length} bloques, {items.length} ítems
          </li>
          <li>{Object.values(programa.escenarios.semana).flatMap((x) => Object.keys(x)).length} escenarios de semana</li>
          <li>{programa.reglas.length} grupos de reglas, {programa.tests.length} tests</li>
          <li>
            Objetivos de volumen: {Object.keys(programa.objetivosSeriesSemana).join(', ')}
          </li>
          <li>
            programa.json versión {programa.version}, generado el {programa.generado}
          </li>
        </ul>
      </div>
      <div class="rule">
        <h3>Almacenamiento</h3>
        <ul>
          <li>
            Persistente:{' '}
            {persistente === null ? 'el navegador no lo permite' : persistente ? 'sí' : 'no concedido (el navegador puede borrar los datos)'}
          </li>
          <li>Todo se guarda en este dispositivo (IndexedDB).</li>
        </ul>
      </div>
    </>
  );
}
