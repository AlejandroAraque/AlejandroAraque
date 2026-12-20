import { useMemo, useState } from 'preact/hooks';
import { itemRef } from '../lib/analisis';
import { fechasEntrenadas, notaParaHoy, rodillaPeor, ultimoEntreno, type Datos } from '../lib/estado';
import { DIAS, DIAS_CORTOS, diaDelMes, diaSemana, horaMadrid, lunesDe, sumarDias, type Fecha } from '../lib/fecha';
import { indice, sesionesDelDia, type Futsal, type Partido, type Programa, type Sesion } from '../lib/programa';
import { esSesionDePierna, factorCarga } from '../lib/reglas';
import { guardarCheck, guardarNotaSesion, guardarSemana, idSesion } from '../lib/registro';
import { SEMANA_POR_DEFECTO } from '../lib/semanas';
import { leerDosis } from '../lib/dosis';
import { Item, TextoGuardado } from './Item';

/** Elección de la semana: la suya o la de la última semana anterior guardada. */
export function semanaDe(d: Datos, lunes: Fecha): { partido: Partido; futsal: Futsal; propia: boolean; heredada: boolean } {
  const propia = d.semanas.find((s) => s.lunes === lunes);
  if (propia) return { partido: propia.partido, futsal: propia.futsal, propia: true, heredada: false };
  const previa = d.semanas.filter((s) => s.lunes < lunes).sort((a, b) => a.lunes.localeCompare(b.lunes)).at(-1);
  return previa
    ? { partido: previa.partido, futsal: previa.futsal, propia: false, heredada: true }
    : { ...SEMANA_POR_DEFECTO, propia: false, heredada: false };
}

/** Ítems visibles de un día y cuántos están hechos (todas sus series marcadas). */
export function progresoDia(p: Programa, d: Datos, fecha: Fecha) {
  const { sesion } = indice(p);
  let total = 0;
  let hechos = 0;
  const sem = semanaDe(d, lunesDe(fecha));
  for (const sid of sesionesDelDia(p, sem.partido, sem.futsal, diaSemana(fecha))) {
    const s = sesion.get(sid)!;
    const shId = idSesion(fecha, sid);
    (s.bloques ?? []).forEach((b, bi) => {
      if (b.soloSiSinPartido && sem.partido !== 'no') return;
      b.items.forEach((it, ii) => {
        total++;
        const ref = itemRef(sid, bi, ii);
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
  const fecha = sumarDias(lunes, dia);
  const sem = semanaDe(datos, lunes);
  const ids = sesionesDelDia(programa, sem.partido, sem.futsal, dia);
  const sesiones = ids.map((id) => idx.sesion.get(id)!);
  const { total, hechos } = progresoDia(programa, datos, fecha);
  const notaAnterior = notaParaHoy(datos, fecha);

  const cambiar = (partido: Partido, futsal: Futsal) => guardarSemana(lunes, partido, futsal);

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
              const ss = sesionesDelDia(programa, sem.partido, sem.futsal, i).map((id) => idx.sesion.get(id)!);
              const f = sumarDias(lunes, i);
              const pr = progresoDia(programa, datos, f);
              return (
                <button
                  key={i}
                  type="button"
                  class={`day${f === hoy ? ' today' : ''}${i === dia ? ' sel' : ''}`}
                  aria-pressed={i === dia}
                  aria-label={`${n} ${diaDelMes(f)}: ${ss.map((s) => s.titulo).join(' y ')}${pr.total && pr.hechos === pr.total ? ', hecho' : ''}`}
                  onClick={() => setDia(i)}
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
            {programa.escenarios.notas[sem.partido]}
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
          {sesiones.map((s) => (
            <SesionDia key={s.id} programa={programa} ejercicios={idx.ejercicio} datos={datos} sesion={s} fecha={fecha} partido={sem.partido} />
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
