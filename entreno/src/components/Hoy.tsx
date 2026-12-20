import { useMemo, useState } from 'preact/hooks';
import { itemRef } from '../lib/analisis';
import { enUso, escenarioEfectivo, fechasEntrenadas, filasDe, notaParaHoy, rodillaPeor, semanaDe, sesionesDeFecha, ultimoEntreno, type Datos } from '../lib/estado';
import { DIAS, DIAS_CORTOS, diaDelMes, diaSemana, horaMadrid, lunesDe, sumarDias, type Fecha } from '../lib/fecha';
import { indice, sesionesDelDia, superseries, type Bloque, type Futsal, type Partido, type Programa, type Sesion } from '../lib/programa';
import { esSesionDePierna, factorCarga } from '../lib/reglas';
import { cambiarSemanaConservando, guardarCheck, guardarDia, guardarNotaSesion, idSesion, intercambiarDias, quitarDia } from '../lib/registro';
import { leerDosis } from '../lib/dosis';
import { Item, TextoGuardado } from './Item';

/** Ítems visibles de un día y cuántos están hechos (todas sus series marcadas). */
export function progresoDia(p: Programa, d: Datos, fecha: Fecha) {
  const { sesion } = indice(p);
  let total = 0;
  let hechos = 0;
  const sem = escenarioEfectivo(p, d, lunesDe(fecha));
  for (const sid of sesionesDeFecha(p, d, fecha).ids) {
    const s = sesion.get(sid)!;
    const shId = idSesion(fecha, sid);
    (s.bloques ?? []).forEach((b, bi) => {
      if (b.soloSiSinPartido && sem.partido !== 'no') return;
      b.items.forEach((it, ii) => {
        total++;
        const ref = itemRef(sid, bi, ii, it);
        const elegido = d.elecciones.get(it.ejercicio);
        const alt = it.alternativas.find((a) => a.ejercicio === elegido);
        const plan = leerDosis(alt ? (alt.dosis ?? it.dosis) : it.dosis).series ?? 1;
        const ss = d.series.filter((x) => x.sesionHechaId === shId && x.itemRef === ref);
        const n = Math.max(plan, ...ss.map((x) => x.orden + 1));
        if (ss.filter((x) => x.hecha).length >= n) hechos++;
      });
    });
  }
  return { total, hechos };
}

export function Hoy({ programa, datos, hoy }: { programa: Programa; datos: Datos; hoy: Fecha }) {
  const idx = useMemo(() => indice(programa), [programa]);
  const lunes = lunesDe(hoy);
  const [dia, setDia] = useState(diaSemana(hoy));
  const [editar, setEditar] = useState(false);
  const [editarDia, setEditarDia] = useState(false);
  const fecha = sumarDias(lunes, dia);
  const sem = semanaDe(datos, lunes);
  const efectivo = escenarioEfectivo(programa, datos, lunes);
  const { ids, cambiado } = sesionesDeFecha(programa, datos, fecha);
  const sesiones = ids.map((id) => idx.sesion.get(id)!);
  const { total, hechos } = progresoDia(programa, datos, fecha);
  const notaAnterior = notaParaHoy(datos, fecha);

  // A mitad de semana, los días ya entrenados se quedan como estaban.
  const cambiar = (partido: Partido, futsal: Futsal) =>
    cambiarSemanaConservando(
      lunes,
      (f) => sesionesDeFecha(programa, datos, f),
      (f) => sesionesDelDia(programa, partido, futsal, diaSemana(f)),
      (f) => datos.sesiones.some((x) => x.fecha === f),
      hoy,
      partido,
      futsal,
    );
  const aMitad = lunes < hoy && hoy <= sumarDias(lunes, 6);

  return (
    <>
      <header class="band">
        <div class="wrap">
          <h1>Semana de entreno</h1>
          {editar ? (
            <div class="ctl">
              <div>
                <span class="lbl" id="lbl-partido">Partido</span>
                <Segmentos
                  etiqueta="lbl-partido"
                  opciones={programa.escenarios.partido}
                  valor={sem.partido}
                  onCambio={(v) => cambiar(v as Partido, sem.futsal)}
                />
              </div>
              <div>
                <span class="lbl" id="lbl-futsal">Entrenos de futsal</span>
                <Segmentos
                  etiqueta="lbl-futsal"
                  opciones={programa.escenarios.futsal}
                  valor={sem.futsal}
                  onCambio={(v) => cambiar(sem.partido, v as Futsal)}
                />
              </div>
              {aMitad && <p class="legend">Los días ya entrenados se quedan como estaban. Para mover un partido o un futsal aplazado, usa «Cambiar este día».</p>}
              <button type="button" class="cambiar" onClick={() => setEditar(false)}>
                Listo
              </button>
            </div>
          ) : (
            <div class="resumen-sem">
              <span>
                Partido: <b>{programa.escenarios.partido[sem.partido]}</b> · Futsal: <b>{programa.escenarios.futsal[sem.futsal]}</b>
              </span>
              <button type="button" class="cambiar" onClick={() => setEditar(true)}>
                Cambiar semana
              </button>
            </div>
          )}
          <div class="week">
            {DIAS.map((n, i) => {
              const f = sumarDias(lunes, i);
              const sd = sesionesDeFecha(programa, datos, f);
              const ss = sd.ids.map((id) => idx.sesion.get(id)!);
              const pr = progresoDia(programa, datos, f);
              return (
                <button
                  key={i}
                  type="button"
                  class={`day${f === hoy ? ' today' : ''}${i === dia ? ' sel' : ''}${sd.cambiado ? ' cambiado' : ''}`}
                  aria-pressed={i === dia}
                  aria-label={`${n} ${diaDelMes(f)}: ${ss.map((s) => s.titulo).join(' y ')}${sd.cambiado ? ', cambiado' : ''}${pr.total && pr.hechos === pr.total ? ', hecho' : ''}`}
                  onClick={() => {
                    setDia(i);
                    setEditarDia(false);
                  }}
                >
                  <small>{DIAS_CORTOS[i]}</small>
                  <b>{diaDelMes(f)}</b>
                  <span class="dot" style={{ background: `var(--${ss[0].color})` }} />
                  <span class="tag">{ss.map((s) => s.corto).join(' ')}</span>
                  {pr.total > 0 && pr.hechos > 0 && <span class="hecho-dia">{pr.hechos === pr.total ? '✓' : `${pr.hechos}/${pr.total}`}</span>}
                </button>
              );
            })}
          </div>
          <p class="legend">
            {Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).some((f) => datos.dias.has(f))
              ? 'Semana con días cambiados a mano (✎). Toca uno y «Cambiar este día» para deshacerlo.'
              : programa.escenarios.notas[efectivo.partido]}
            {sem.heredada && ' · Elección heredada de la semana anterior.'}
          </p>
        </div>
      </header>

      <main class="band">
        <div class="wrap">
          {fecha === hoy && <CheckMatinal datos={datos} hoy={hoy} />}
          {notaAnterior && (
            <div class="aviso nota-ant">
              <b>Nota del {DIAS[diaSemana(notaAnterior.fecha)].toLowerCase()} {diaDelMes(notaAnterior.fecha)}:</b> {notaAnterior.notaSiguiente}
            </div>
          )}
          <div class="head">
            <div>
              <p class="when">
                {fecha === hoy ? 'Hoy · ' : ''}
                {DIAS[dia]} {diaDelMes(fecha)}
              </p>
              <h2>{sesiones.map((s) => s.titulo).join(' + ')}</h2>
              <button type="button" class="mini cambiar-dia" aria-expanded={editarDia} onClick={() => setEditarDia(!editarDia)}>
                {editarDia ? 'Cerrar' : 'Cambiar este día'}
              </button>
              {cambiado && !editarDia && <p class="when">Cambiado a mano · el plan decía otra cosa</p>}
            </div>
            {total > 0 && (
              <div class="prog-caja">
                <div class="prog">
                  {hechos} de {total} hechos
                </div>
                <div class="bar">
                  <i style={{ width: `${(hechos / total) * 100}%` }} />
                </div>
              </div>
            )}
          </div>
          {editarDia && (
            <EditorDia programa={programa} datos={datos} lunes={lunes} dia={dia} ids={ids} cambiado={cambiado} onCerrar={() => setEditarDia(false)} />
          )}
          {sesiones.map((s) => (
            <SesionDia key={s.id} programa={programa} ejercicios={idx.ejercicio} datos={datos} sesion={s} fecha={fecha} partido={efectivo.partido} />
          ))}
          <Reglas programa={programa} />
        </div>
      </main>
    </>
  );
}

function SesionDia(p: {
  programa: Programa;
  ejercicios: ReturnType<typeof indice>['ejercicio'];
  datos: Datos;
  sesion: Sesion;
  fecha: Fecha;
  partido: Partido;
}) {
  const { sesion: s, datos, fecha } = p;
  const ajuste = factorCarga({
    hoy: fecha,
    ultimoEntreno: ultimoEntreno(datos, fecha),
    rodillaPeorPendiente: rodillaPeor(datos, fecha),
    esPierna: esSesionDePierna(s.id),
  });
  const sh = datos.sesiones.find((x) => x.id === idSesion(fecha, s.id));
  const pareja = (b: Bloque, bi: number, ii: number) => {
    const j = superseries(b, p.ejercicios).get(ii);
    if (j == null) return undefined;
    const it = b.items[j];
    return {
      indice: j,
      nombre: p.ejercicios.get(enUso(datos, it).ejercicio)!.nombre,
      filas: filasDe(datos, it, idSesion(fecha, s.id), itemRef(s.id, bi, j, it)),
      ref: itemRef(s.id, bi, j, it),
    };
  };
  return (
    <article class="ses" style={{ '--c': `var(--${s.color})` }}>
      <div class="top">
        <h3>{s.titulo}</h3>
        {s.duracion && <div class="meta">{s.duracion}</div>}
        <div class="focus">{s.foco}</div>
      </div>
      {s.bloques && ajuste.motivos.length > 0 && (
        <div class="semaforo amarillo regla" role="note">
          <b>Cargas propuestas al {Math.round(ajuste.factor * 100)} %.</b> {ajuste.motivos.join(' ')}
        </div>
      )}
      {s.info && (
        <div class="info">
          <ul>
            {s.info.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {(s.bloques ?? []).map((b, bi) =>
        b.soloSiSinPartido && p.partido !== 'no' ? null : (
          <div class="blk" key={bi}>
            <h4>{b.titulo}</h4>
            {b.nota && <p class="bn">{b.nota}</p>}
            {b.items.map((it, ii) => (
              <Item
                pareja={pareja(b, bi, ii)}
                key={`${bi}-${ii}`}
                ejercicios={p.ejercicios}
                datos={datos}
                fecha={fecha}
                sesionId={s.id}
                bloque={bi}
                indice={ii}
                item={it}
                ajuste={ajuste}
              />
            ))}
          </div>
        ),
      )}
      {s.id !== 'descanso' && (
        <div class="notas-ses">
          <TextoGuardado etiqueta="Notas de la sesión" valor={sh?.nota ?? ''} onGuardar={(t) => guardarNotaSesion(fecha, s.id, { nota: t })} />
          <TextoGuardado
            etiqueta="Para el próximo día (aparecerá arriba la próxima vez)"
            valor={sh?.notaSiguiente ?? ''}
            onGuardar={(t) => guardarNotaSesion(fecha, s.id, { notaSiguiente: t })}
          />
        </div>
      )}
    </article>
  );
}

function Segmentos<T extends string>(p: { etiqueta: string; opciones: Record<T, string>; valor: T; onCambio: (v: T) => void }) {
  return (
    <div class="seg" role="group" aria-labelledby={p.etiqueta}>
      {(Object.entries(p.opciones) as [T, string][]).map(([v, l]) => (
        <button key={v} type="button" aria-pressed={p.valor === v} onClick={() => p.onCambio(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Antes de las 12:00, el día siguiente a una sesión con pierna. */
function CheckMatinal({ datos, hoy }: { datos: Datos; hoy: Fecha }) {
  const [oculto, setOculto] = useState(() => sessionStorage.getItem('check-oculto') === hoy);
  const ayer = sumarDias(hoy, -1);
  const tocaba = horaMadrid() < 12 && fechasEntrenadas(datos, esSesionDePierna).includes(ayer);
  const hecho = datos.checks.find((c) => c.fecha === hoy);
  if (!tocaba || oculto) return null;
  if (hecho)
    return (
      <div class="aviso">
        Rodilla esta mañana: <b>{hecho.estado}</b> que tu línea base.
        {hecho.estado === 'peor' && ' La próxima sesión de pierna irá con cargas al 70 %.'}
      </div>
    );
  return (
    <div class="aviso check" role="group" aria-label="Check matinal de rodilla">
      <p>
        <b>Check de la mañana.</b> Ayer hubo pierna. ¿La rodilla está mejor, igual o peor que tu línea base?
      </p>
      <div class="seg claro">
        {(['mejor', 'igual', 'peor'] as const).map((e) => (
          <button key={e} type="button" onClick={() => guardarCheck(hoy, e)}>
            {e[0].toUpperCase() + e.slice(1)}
          </button>
        ))}
        <button
          type="button"
          class="ghost"
          onClick={() => {
            sessionStorage.setItem('check-oculto', hoy);
            setOculto(true);
          }}
        >
          Ahora no
        </button>
      </div>
    </div>
  );
}

function Reglas({ programa }: { programa: Programa }) {
  return (
    <details class="reglas">
      <summary>Reglas que no cambian</summary>
      <div class="rules">
        {programa.reglas.map((r) => (
          <div class="rule" key={r.titulo}>
            <h3>{r.titulo}</h3>
            <ul>
              {r.lineas.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

/** Cambiar las sesiones de un día: intercambiarlo con otro o elegirlas a mano. */
function EditorDia(p: { programa: Programa; datos: Datos; lunes: Fecha; dia: number; ids: string[]; cambiado: boolean; onCerrar: () => void }) {
  const { programa, datos, lunes, dia } = p;
  const fecha = sumarDias(lunes, dia);
  const [sel, setSel] = useState<string[]>(p.ids);
  const nombre = (id: string) => programa.sesiones.find((s) => s.id === id)?.titulo ?? id;
  const corto = (ids: string[]) => ids.map((id) => programa.sesiones.find((s) => s.id === id)?.corto ?? id).join(' + ');
  const conDatos = p.ids.filter(
    (id) => !sel.includes(id) && datos.series.some((x) => x.sesionHechaId === idSesion(fecha, id) && x.hecha),
  );
  const alternar = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id].slice(-3));
  const hecho = async (f: Promise<unknown>) => {
    await f;
    p.onCerrar();
  };
  return (
    <section class="tarjeta dia-editor" aria-label={`Cambiar el ${DIAS[dia].toLowerCase()}`}>
      <h3>Cambiar el {DIAS[dia].toLowerCase()} {diaDelMes(fecha)}</h3>
      <p class="hint">Solo afecta a este día; el resto de la semana sigue el plan. Para un partido o un futsal aplazado, ponlo en su día nuevo y elige otra cosa para el día original.</p>
      <span class="lbl-dia">Intercambiar con</span>
      <div class="dias-cambio">
        {DIAS.map((n, i) => {
          if (i === dia) return null;
          const f = sumarDias(lunes, i);
          const otro = sesionesDeFecha(programa, datos, f).ids;
          return (
            <button
              key={i}
              type="button"
              class="opt"
              aria-label={`Intercambiar con ${n.toLowerCase()} ${diaDelMes(f)}: ${otro.map(nombre).join(' y ')}`}
              onClick={() => hecho(intercambiarDias({ fecha, ids: p.ids }, { fecha: f, ids: otro }))}
            >
              <span>
                {DIAS_CORTOS[i]} {diaDelMes(f)}
              </span>
              <small>{corto(otro)}</small>
            </button>
          );
        })}
      </div>
      <span class="lbl-dia">O elige las sesiones de este día (hasta tres)</span>
      <div class="opts" role="group" aria-label="Sesiones del día">
        {programa.sesiones.map((s) => (
          <button key={s.id} type="button" class="opt" style={{ '--c': `var(--${s.color})` }} aria-pressed={sel.includes(s.id)} onClick={() => alternar(s.id)}>
            <span>
              {s.titulo}
              {s.propia && <small> · rutina propia</small>}
            </span>
            {sel.includes(s.id) && <small>{sel.length > 1 ? `${sel.indexOf(s.id) + 1}.ª` : '✓'}</small>}
          </button>
        ))}
      </div>
      {conDatos.length > 0 && (
        <p class="hint">
          Ya hay series registradas de {conDatos.map(nombre).join(' y ')} este día: siguen guardadas y cuentan en Progreso, aunque deje de verse aquí.
        </p>
      )}
      <div class="tools">
        <button type="button" class="primario" disabled={!sel.length || sel.join() === p.ids.join()} onClick={() => hecho(guardarDia(fecha, sel))}>
          Guardar este día
        </button>
        {p.cambiado && (
          <button type="button" class="mini" onClick={() => hecho(quitarDia(fecha))}>
            Volver al plan
          </button>
        )}
      </div>
    </section>
  );
}
