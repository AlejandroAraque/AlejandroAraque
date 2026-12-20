import { useMemo, useState } from 'preact/hooks';
import {
  dolorPorSemana, estadoReferencia, estadoVolumen, historialEjercicio, referenciaDe, proximoTest, simetria, TIPOS_TEST, tonelaje, UMBRAL_SIMETRIA, volumenPorGrupo,
} from '../lib/analisis';
import { db, sello } from '../lib/db';
import { conFecha, escenarioEfectivo, type Datos } from '../lib/estado';
import { DIAS, diaDelMes, diaSemana, lunesDe, sumarDias, type Fecha } from '../lib/fecha';
import type { Programa } from '../lib/programa';
import { recomendaciones } from '../lib/recomendaciones';
import { cargaPorDefecto } from '../lib/reglas';
import { guardarAjuste } from '../lib/registro';
import { Barras, Lineas } from './Grafico';
import { cargaDe, fmtKg } from './Item';

const corta = (f: Fecha) => `${diaDelMes(f)}/${Number(f.slice(5, 7))}`;
const larga = (f: Fecha) => `${DIAS[diaSemana(f)]} ${diaDelMes(f)}/${Number(f.slice(5, 7))}`;
const GRUPO: Record<string, string> = {
  espalda: 'Espalda', pecho: 'Pecho', hombro: 'Hombro', brazos: 'Brazos', core: 'Core', pierna: 'Pierna', gluteo: 'Glúteo',
  isquio: 'Isquio', pantorrilla: 'Pantorrilla', cadera: 'Cadera', 'potencia-cardio': 'Potencia y cardio', 'movilidad-activacion': 'Movilidad y activación',
};
const nombreGrupo = (g: string) => GRUPO[g] ?? g;

export function Progreso({ programa, datos, hoy }: { programa: Programa; datos: Datos; hoy: Fecha }) {
  const series = useMemo(() => conFecha(datos.series), [datos.series]);
  const recs = useMemo(() => recomendaciones(programa, datos, hoy), [programa, datos, hoy]);
  const lunes = lunesDe(hoy);
  const semanas = Array.from({ length: 8 }, (_, i) => sumarDias(lunes, (i - 7) * 7));
  const enSemana = (l: Fecha) => series.filter((s) => s.fecha >= l && s.fecha <= sumarDias(l, 6));

  const resumen = (l: Fecha) => {
    const ss = enSemana(l).filter((s) => s.hecha);
    const dias = new Set(ss.map((s) => s.fecha)).size;
    const dol = ss.filter((s) => s.dolor != null);
    return { dias, series: ss.length, tonelaje: tonelaje(ss), dolor: dol.length ? dol.reduce((t, s) => t + s.dolor!, 0) / dol.length : null };
  };
  const esta = resumen(lunes);
  const ant = resumen(sumarDias(lunes, -7));
  const delta = (a: number, b: number) => (b ? ` (${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)} %)` : '');

  const dolor = dolorPorSemana(series);
  const dolorPorLunes = new Map(dolor.map((x) => [x.lunes, x.media]));

  return (
    <>
      <div class="head">
        <h2>Progreso</h2>
        <span class="when">Semana del {corta(lunes)}</span>
      </div>

      <section class="tarjeta">
        <h3>Recomendaciones</h3>
        <p class="hint">Salen solo de tus reglas y de lo que has registrado.</p>
        {recs.length ? (
          <ul class="recs">
            {recs.map((r, i) => (
              <li key={i} class={`rec ${r.tono}`}>
                <b>{r.titulo}</b>
                <span>{r.texto}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>Nada pendiente. Sigue el plan.</p>
        )}
      </section>

      <section class="tiles" aria-label="Esta semana">
        <div class="tile">
          <small>Días entrenados</small>
          <b>{esta.dias}</b>
          <span>semana pasada: {ant.dias}</span>
        </div>
        <div class="tile">
          <small>Series hechas</small>
          <b>{esta.series}</b>
          <span>
            {ant.series} la pasada{delta(esta.series, ant.series)}
          </span>
        </div>
        <div class="tile">
          <small>Kilos movidos</small>
          <b>{Math.round(esta.tonelaje).toLocaleString('es-ES')}</b>
          <span>kg × reps{delta(esta.tonelaje, ant.tonelaje)}</span>
        </div>
        <div class="tile">
          <small>Dolor medio</small>
          <b>{esta.dolor == null ? '—' : fmtKg(Math.round(esta.dolor * 10) / 10)}</b>
          <span>/10 · pasada: {ant.dolor == null ? '—' : fmtKg(Math.round(ant.dolor * 10) / 10)}</span>
        </div>
      </section>

      <Volumen programa={programa} datos={datos} series={series} lunes={lunes} />

      <section class="tarjeta">
        <h3>Series por semana</h3>
        <Barras
          titulo="Series hechas por semana, últimas 8 semanas"
          etiquetas={semanas.map(corta)}
          valores={semanas.map((l) => enSemana(l).filter((s) => s.hecha).length)}
          unidad="series"
        />
      </section>

      <section class="tarjeta">
        <h3>Dolor medio de rodilla por semana</h3>
        <Lineas
          titulo="Dolor medio por semana, de 0 a 10"
          etiquetas={semanas.map(corta)}
          series={[{ nombre: 'Dolor medio', clase: 's2', valores: semanas.map((l) => dolorPorLunes.get(l) ?? null) }]}
          unidad="/10"
          yMin={0}
          yMax={10}
        />
      </section>

      <Historial programa={programa} datos={datos} series={series} />
      <Tests programa={programa} datos={datos} hoy={hoy} />
    </>
  );
}

function Volumen({ programa, datos, series, lunes }: { programa: Programa; datos: Datos; series: ReturnType<typeof conFecha>; lunes: Fecha }) {
  const [desplaz, setDesplaz] = useState(0);
  const l = sumarDias(lunes, desplaz * 7);
  const vol = volumenPorGrupo(programa, series.filter((s) => s.fecha >= l && s.fecha <= sumarDias(l, 6)));
  const obj = programa.objetivosSeriesSemana;
  const sem = escenarioEfectivo(programa, datos, l);
  const ref = referenciaDe(programa, sem.partido, sem.futsal);
  const conRango = (g: string) => obj[g] ?? ref[g];
  const grupos = [
    ...Object.keys(obj),
    ...Object.keys(ref).filter((g) => !(g in obj)),
    ...Object.keys(vol).filter((g) => !(g in obj) && !(g in ref)).sort(),
  ];
  const max = Math.max(...grupos.map((g) => Math.max(vol[g] ?? 0, conRango(g)?.[1] ?? 0)), 1);
  return (
    <section class="tarjeta">
      <div class="tarjeta-cab">
        <h3>Volumen semanal</h3>
        <div class="nav-sem">
          <button type="button" class="mini" aria-label="Semana anterior" onClick={() => setDesplaz(desplaz - 1)}>
            ‹
          </button>
          <span>{desplaz === 0 ? 'Esta semana' : `Semana del ${corta(l)}`}</span>
          <button type="button" class="mini" aria-label="Semana siguiente" disabled={desplaz >= 0} onClick={() => setDesplaz(desplaz + 1)}>
            ›
          </button>
        </div>
      </div>
      <p class="hint">
        Series hechas por grupo. Cada serie cuenta para todos sus grupos; no cuentan activación ni cierre. Franja verde: objetivo. Franja gris: referencia
        {Object.keys(ref).length ? ` (${semanaLibreTexto(sem.partido, sem.futsal)})` : ''}, solo avisa si te pasas.
      </p>
      <div class="vol">
        {grupos.map((g) => {
          const n = vol[g] ?? 0;
          const o = obj[g];
          const r = !o ? ref[g] : undefined;
          const rango = o ?? r;
          const est = o ? estadoVolumen(n, o) : r ? estadoReferencia(n, r) : 'sin-objetivo';
          return (
            <div class="vol-fila" key={g}>
              <span class="vol-g">{nombreGrupo(g)}</span>
              <div
                class="vol-pista"
                role="img"
                aria-label={`${nombreGrupo(g)}: ${n} series${o ? `, objetivo ${o[0]} a ${o[1]}` : r ? `, referencia ${r[0]} a ${r[1]}` : ''}`}
              >
                {rango && <span class={`vol-obj${r ? ' ref' : ''}`} style={{ left: `${(rango[0] / max) * 100}%`, width: `${((rango[1] - rango[0]) / max) * 100}%` }} />}
                <span class={`vol-barra ${est}`} style={{ width: `${(n / max) * 100}%` }} />
              </div>
              <span class="vol-n">
                {n}
                {rango ? <small>/{rango[0]}-{rango[1]}</small> : null}
                {est === 'ok' ? ' ✓' : est === 'bajo' ? ' ↓' : est === 'alto' ? ' ↑' : ''}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const semanaLibreTexto = (partido: string, futsal: string) =>
  partido === 'no' && futsal === 'ninguno' ? 'semana sin futsal ni partido' : 'semana con futsal o partido';

function Historial({ programa, datos, series }: { programa: Programa; datos: Datos; series: ReturnType<typeof conFecha> }) {
  const conDatos = useMemo(() => {
    const ids = new Set(series.filter((s) => s.hecha).map((s) => s.ejercicioId));
    return programa.ejercicios.filter((e) => ids.has(e.id)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [series, programa]);
  const [id, setId] = useState<string>('');
  const ej = conDatos.find((e) => e.id === id) ?? conDatos[0];
  if (!ej)
    return (
      <section class="tarjeta">
        <h3>Historial por ejercicio</h3>
        <p class="hint">Cuando registres series aparecerán aquí.</p>
      </section>
    );
  const h = historialEjercicio(series, ej.id);
  const carga = cargaDe(ej, datos);
  const def = cargaPorDefecto(ej.nombre);
  const cambiarCarga = (c: Partial<typeof carga>) => guardarAjuste('escalones', { ...datos.ajustes.escalones, [ej.id]: { ...datos.ajustes.escalones[ej.id], ...c } });
  return (
    <section class="tarjeta">
      <h3>Historial por ejercicio</h3>
      <label class="campo">
        <span>Ejercicio</span>
        <select value={ej.id} onChange={(e) => setId(e.currentTarget.value)}>
          {conDatos.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </select>
      </label>
      <Lineas
        titulo={`Mejor serie (e1RM) y carga máxima de ${ej.nombre}`}
        etiquetas={h.map((x) => corta(x.fecha))}
        series={[
          { nombre: 'Mejor serie (e1RM)', clase: 's1', valores: h.map((x) => (x.mejorE1rm == null ? null : Math.round(x.mejorE1rm * 10) / 10)) },
          { nombre: 'Carga máxima', clase: 's2', valores: h.map((x) => x.maxKg) },
        ]}
        unidad="kg"
      />
      <p class="hint">e1RM = kg × (1 + reps/30), con la mejor serie de cada día.</p>
      <div class="tabla-scroll">
        <table class="tabla">
          <thead>
            <tr>
              <th>Día</th>
              <th>Series (kg × reps)</th>
              <th>e1RM</th>
            </tr>
          </thead>
          <tbody>
            {[...h].reverse().map((x) => (
              <tr key={x.fecha}>
                <td>{larga(x.fecha)}</td>
                <td>
                  {x.series
                    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
                    .map((s) => `${s.kg ? fmtKg(s.kg) + '×' : ''}${s.reps ?? (s.segundos != null ? s.segundos + '″' : s.metros != null ? s.metros + ' m' : '·')}`)
                    .join(', ')}
                </td>
                <td>{x.mejorE1rm ? fmtKg(Math.round(x.mejorE1rm)) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="fila-campos">
        <label class="campo">
          <span>Escalón para subir (kg)</span>
          <input
            type="text"
            inputMode="decimal"
            value={fmtKg(carga.incremento)}
            onChange={(e) => {
              const n = Number(e.currentTarget.value.replace(',', '.'));
              if (n > 0) cambiarCarga({ incremento: n });
            }}
          />
        </label>
        <label class="check-linea">
          <input type="checkbox" checked={carga.barra} onChange={(e) => cambiarCarga({ barra: e.currentTarget.checked })} />
          Con barra (al bajar, redondeo a 2 kg)
        </label>
      </div>
      {(carga.incremento !== def.incremento || carga.barra !== def.barra) && (
        <button
          type="button"
          class="mini"
          onClick={() => {
            const { [ej.id]: _, ...resto } = datos.ajustes.escalones;
            guardarAjuste('escalones', resto);
          }}
        >
          Volver al valor por defecto ({fmtKg(def.incremento)} kg{def.barra ? ', barra' : ''})
        </button>
      )}
    </section>
  );
}

function Tests({ programa, datos, hoy }: { programa: Programa; datos: Datos; hoy: Fecha }) {
  const [tipo, setTipo] = useState(TIPOS_TEST[0].id);
  const [izq, setIzq] = useState('');
  const [der, setDer] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const t = TIPOS_TEST.find((x) => x.id === tipo)!;
  const n = (s: string) => Number(s.replace(',', '.'));
  const valido = n(izq) > 0 && n(der) > 0;
  const guardar = async () => {
    if (!valido) return;
    await db.tests.put({ ...sello(), fecha, tipo, izquierda: n(izq), derecha: n(der), unidad: t.unidad, nota: '' });
    setIzq('');
    setDer('');
  };
  const lista = [...datos.tests].sort((a, b) => b.fecha.localeCompare(a.fecha));
  return (
    <section class="tarjeta">
      <h3>Tests de rodilla</h3>
      <p class="hint">Índice de simetría = pierna operada (derecha) / sana (izquierda) × 100; en el tiempo de 6 m, al revés. Umbral: {UMBRAL_SIMETRIA} %.</p>
      <ul class="proximos">
        {programa.tests.map((pt) => {
          const tipos = TIPOS_TEST.filter((x) => x.grupo === pt.id).map((x) => x.id);
          const ult = datos.tests.filter((x) => tipos.includes(x.tipo)).map((x) => x.fecha).sort().at(-1) ?? null;
          const prox = proximoTest(ult, pt.cada);
          return (
            <li key={pt.id}>
              <b>{pt.nombre}</b> · cada {pt.cada}.{' '}
              {ult ? (
                <>
                  Último: {larga(ult)}. {prox! <= hoy ? <strong class="toca">Toca ya.</strong> : `Siguiente desde el ${larga(prox!)}.`}
                </>
              ) : (
                <strong class="toca">Sin registrar.</strong>
              )}
            </li>
          );
        })}
      </ul>
      <div class="form-test">
        <label class="campo">
          <span>Test</span>
          <select value={tipo} onChange={(e) => setTipo(e.currentTarget.value)}>
            {TIPOS_TEST.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
        </label>
        <label class="campo">
          <span>Fecha</span>
          <input type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.currentTarget.value || hoy)} />
        </label>
        <label class="campo">
          <span>Izquierda (sana), {t.unidad}</span>
          <input type="text" inputMode="decimal" value={izq} onInput={(e) => setIzq(e.currentTarget.value)} />
        </label>
        <label class="campo">
          <span>Derecha (operada), {t.unidad}</span>
          <input type="text" inputMode="decimal" value={der} onInput={(e) => setDer(e.currentTarget.value)} />
        </label>
        {valido && (
          <p class="hint">
            Simetría: <b>{fmtKg(Math.round(simetria(n(izq), n(der), t.menorEsMejor)! * 10) / 10)} %</b>
          </p>
        )}
        <button type="button" class="primario" disabled={!valido} onClick={guardar}>
          Guardar test
        </button>
      </div>
      {lista.length > 0 && (
        <div class="tabla-scroll">
          <table class="tabla">
            <thead>
              <tr>
                <th>Día</th>
                <th>Test</th>
                <th>Izq · Der</th>
                <th>Simetría</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((x) => {
                const tt = TIPOS_TEST.find((y) => y.id === x.tipo);
                const si = simetria(x.izquierda, x.derecha, tt?.menorEsMejor);
                return (
                  <tr key={x.id}>
                    <td>{corta(x.fecha)}</td>
                    <td>{tt?.nombre ?? x.tipo}</td>
                    <td>
                      {fmtKg(x.izquierda)} · {fmtKg(x.derecha)} {x.unidad}
                    </td>
                    <td class={si != null && si >= UMBRAL_SIMETRIA ? 'ok' : 'bajo'}>
                      {si == null ? '—' : `${fmtKg(Math.round(si))} % ${si >= UMBRAL_SIMETRIA ? '✓' : '↓'}`}
                    </td>
                    <td>
                      <button
                        type="button"
                        class="mini"
                        aria-label={`Borrar test del ${corta(x.fecha)}`}
                        onClick={() => confirm('¿Borrar este test?') && db.tests.delete(x.id)}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
