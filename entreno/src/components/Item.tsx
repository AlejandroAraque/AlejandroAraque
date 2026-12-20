import { useEffect, useRef, useState } from 'preact/hooks';
import { itemRef } from '../lib/analisis';
import type { Serie } from '../lib/db';
import { ETIQUETA_MEDIDA, leerDosis, type Medida } from '../lib/dosis';
import { notaPrevia, seriesPrevias, ultimoDolorDelDia, type Datos } from '../lib/estado';
import { DIAS, diaDelMes, diaSemana, type Fecha } from '../lib/fecha';
import type { Ejercicio, Item as ItemPlan } from '../lib/programa';
import { aplicarFactor, cargaPorDefecto, pesoPropuesto, semaforo, tocaSubir, type Ajuste, type Carga } from '../lib/reglas';
import { borrarSerie, elegir, fechaDeSesion, guardarNotaEjercicio, guardarSerie, idSesion, type CamposSerie } from '../lib/registro';
import { usePendiente } from '../lib/pendientes';
import { avisarSiguiente, iniciarDescanso, irA } from '../lib/temporizador';
import { ComoSeHace } from './ComoSeHace';

export const fmtKg = (n: number | null | undefined) => (n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','));
const num = (txt: string): number | null => {
  const t = txt.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const acotar = (n: number | null, max: number) => (n == null ? null : Math.max(0, Math.min(max, Math.round(n))));
const fechaCorta = (f: Fecha) => `${DIAS[diaSemana(f)].toLowerCase()} ${diaDelMes(f)}`;

export function cargaDe(ej: Ejercicio, datos: Datos): Carga {
  return { ...cargaPorDefecto(ej.nombre), ...datos.ajustes.escalones[ej.id] };
}

interface Props {
  ejercicios: Map<string, Ejercicio>;
  datos: Datos;
  fecha: Fecha;
  sesionId: string;
  bloque: number;
  indice: number;
  item: ItemPlan;
  ajuste: Ajuste;
  /** Superserie: índice del otro ítem del bloque, su nombre y sus filas. */
  pareja?: { indice: number; nombre: string; filas: number; ref: string };
}

export const idFila = (ref: string, orden: number) => `serie-${ref.replace(/\//g, '-')}-${orden}`;

/** Un ejercicio de la sesión con su registro por series. */
export function Item({ ejercicios, datos, fecha, sesionId, bloque, indice, item, ajuste, pareja }: Props) {
  const [abierto, setAbierto] = useState<null | 'como' | 'alt' | 'nota'>(null);
  const elegido = datos.elecciones.get(item.ejercicio);
  const alt = item.alternativas.find((a) => a.ejercicio === elegido);
  const ej = ejercicios.get(alt?.ejercicio ?? item.ejercicio)!;
  const dosis = alt ? (alt.dosis ?? item.dosis) : item.dosis;
  const d = leerDosis(dosis);
  const ref = itemRef(sesionId, bloque, indice, item);
  const shId = idSesion(fecha, sesionId);

  const guardadas = datos.series.filter((s) => s.sesionHechaId === shId && s.itemRef === ref);
  const porOrden = new Map(guardadas.map((s) => [s.orden, s]));
  const previas = seriesPrevias(datos, ej.id, shId);
  const sube = tocaSubir(dosis, previas);
  const carga = cargaDe(ej, datos);
  const dolorHoy = ultimoDolorDelDia(datos, fecha);
  const planificadas = d.series ?? 1;
  const n = Math.max(planificadas, ...guardadas.map((s) => s.orden + 1));
  const hechas = guardadas.filter((s) => s.hecha && s.orden < n).length;
  const hecho = hechas >= n;

  const borrador = (orden: number): CamposSerie => {
    const p = previas[orden] ?? previas.at(-1);
    return {
      kg: pesoPropuesto(p?.kg ?? null, sube, carga, ajuste.factor),
      reps: p?.reps ?? null,
      segundos: p?.segundos ?? null,
      metros: p?.metros ?? null,
      rir: p?.rir ?? null,
      dolor: dolorHoy,
      hecha: false,
    };
  };
  const filas = Array.from({ length: n }, (_, i) => ({ orden: i, guardada: porOrden.get(i), valores: porOrden.get(i) ?? borrador(i) }));

  const guardar = (orden: number, campos: CamposSerie, ts?: number) =>
    guardarSerie({ fecha, sesionId, itemRef: ref, ejercicioId: ej.id, orden, campos, ts });

  const marcarTodo = () => {
    const valor = !hecho;
    filas.forEach((f) => {
      if (!!f.guardada?.hecha !== valor) guardar(f.orden, { ...f.valores, hecha: valor });
    });
  };

  // Semáforo: la serie con más dolor manda.
  const peor = guardadas.reduce<Serie | null>((m, s) => (s.dolor != null && (!m || s.dolor > (m.dolor ?? 0)) ? s : m), null);
  const luz = semaforo(peor?.dolor);
  const kgReducido = peor?.kg ? aplicarFactor(peor.kg, 0.75, carga.barra) : null;
  const aplicarReduccion = () => {
    if (kgReducido == null || !peor) return;
    filas.filter((f) => f.orden > peor.orden && !f.guardada?.hecha).forEach((f) => guardar(f.orden, { ...f.valores, kg: kgReducido }));
  };

  const ultima = previas.length ? fechaDeSesion(previas[0].sesionHechaId) : null;
  const notaAnt = notaPrevia(datos, ej.id, shId);
  const notaHoy = datos.notas.find((x) => x.id === `${shId}|${ej.id}`)?.texto ?? '';
  const ultimoKg = previas.filter((s) => s.hecha && s.kg).map((s) => s.kg!);

  const opciones = [{ ejercicio: item.ejercicio, dosis: item.dosis }, ...item.alternativas];

  // Superserie: serie de A, serie de B y entonces descanso.
  const parRef = pareja?.ref ?? null;
  const alMarcar = (orden: number) => {
    if (!pareja || !parRef) return iniciarDescanso(datos.ajustes.descanso);
    const hechaPareja = datos.series.some((s) => s.sesionHechaId === shId && s.itemRef === parRef && s.orden === orden && s.hecha);
    if (hechaPareja || orden >= pareja.filas) return iniciarDescanso(datos.ajustes.descanso);
    avisarSiguiente({ texto: `Ahora: ${pareja.nombre} · serie ${orden + 1}`, destino: idFila(parRef, orden), descanso: datos.ajustes.descanso });
  };

  return (
    <div class={`ex${hecho ? ' done' : ''}`}>
      <div class="ex-cab">
        <button type="button" class={`chk${hecho ? ' on' : ''}`} aria-pressed={hecho} aria-label={`Ejercicio hecho: ${ej.nombre}`} onClick={marcarTodo}>
          {hecho ? '✓' : ''}
        </button>
        <div class="n">{ej.nombre}</div>
        <div class="d">{dosis}</div>
      </div>
      {alt ? <div class="no sw">En lugar de: {ejercicios.get(item.ejercicio)!.nombre}</div> : item.nota && <div class="no">{item.nota}</div>}
      {pareja && parRef && (
        <button type="button" class="superserie" onClick={() => irA(idFila(parRef, Math.min(hechas, pareja.filas - 1)))}>
          ⇄ Superserie con {pareja.nombre}
        </button>
      )}

      <div class="pistas">
        {ultima && (
          <span>
            Última vez ({fechaCorta(ultima)}): {previas.filter((s) => s.hecha).length} series
            {ultimoKg.length ? ` · ${fmtKg(Math.max(...ultimoKg))} kg` : ''}
          </span>
        )}
        {sube && (
          <span class="pista sube">
            ↑ Todas las series al tope con RIR ≥ 2: {ultimoKg.length ? `sube a ${fmtKg(Math.max(...ultimoKg) + carga.incremento)} kg` : 'toca subir la carga'}
          </span>
        )}
        {notaAnt && (
          <span class="pista nota">
            Nota del {fechaCorta(notaAnt.fecha)}: {notaAnt.texto}
          </span>
        )}
      </div>

      <div class="series" role="group" aria-label={`Series de ${ej.nombre}`}>
        <div class="serie cab" aria-hidden="true">
          <span />
          <span>Kg</span>
          <span>{ETIQUETA_MEDIDA[d.medida]}</span>
          <span>RIR</span>
          <span>Dolor</span>
        </div>
        {filas.map((f) => (
          <FilaSerie
            key={`${ej.id}-${f.orden}`}
            orden={f.orden}
            medida={d.medida}
            objetivo={d.max == null ? null : d.min === d.max ? String(d.max) : `${d.min}-${d.max}`}
            guardada={f.guardada}
            valores={f.valores}
            nombre={ej.nombre}
            id={idFila(ref, f.orden)}
            onGuardar={(c, ts) => guardar(f.orden, c, ts)}
            onHecha={() => alMarcar(f.orden)}
          />
        ))}
      </div>

      {luz === 'baja25' && (
        <div class="semaforo amarillo" role="alert">
          <b>Dolor {peor!.dolor}/10: baja un 25 %</b>
          {kgReducido != null && (
            <>
              {' '}→ {fmtKg(kgReducido)} kg.{' '}
              <button type="button" class="mini" onClick={aplicarReduccion}>
                Aplicar a las siguientes
              </button>
            </>
          )}
        </div>
      )}
      {luz === 'para' && (
        <div class="semaforo rojo" role="alert">
          <b>Dolor {peor!.dolor}/10: para este ejercicio y cambia a una alternativa sin dolor.</b>{' '}
          {item.alternativas.length > 0 && (
            <button type="button" class="mini" onClick={() => setAbierto('alt')}>
              Ver alternativas
            </button>
          )}
        </div>
      )}

      <div class="tools">
        <button type="button" class="mini" onClick={() => guardar(n, { ...borrador(n - 1), hecha: false })}>
          + Serie
        </button>
        {n > planificadas && !porOrden.get(n - 1)?.hecha && (
          <button type="button" class="mini" onClick={() => borrarSerie(fecha, sesionId, ref, n - 1)}>
            − Serie
          </button>
        )}
        <button type="button" class="tb" aria-expanded={abierto === 'como'} onClick={() => setAbierto(abierto === 'como' ? null : 'como')}>
          Cómo se hace
        </button>
        {item.alternativas.length > 0 && (
          <button type="button" class="tb" aria-expanded={abierto === 'alt'} onClick={() => setAbierto(abierto === 'alt' ? null : 'alt')}>
            Alternativas ({item.alternativas.length})
          </button>
        )}
        <button type="button" class="tb" aria-expanded={abierto === 'nota'} onClick={() => setAbierto(abierto === 'nota' ? null : 'nota')}>
          {notaHoy ? 'Nota ✎' : 'Nota'}
        </button>
      </div>

      {abierto === 'como' && <ComoSeHace ej={ej} />}
      {abierto === 'alt' && (
        <div class="pane">
          <p class="hint">Elige la que vas a hacer. Se queda guardada para las próximas semanas.</p>
          <div class="opts">
            {opciones.map((o, i) => {
              const sel = i === 0 ? !alt : alt?.ejercicio === o.ejercicio;
              return (
                <button
                  key={o.ejercicio}
                  type="button"
                  class="opt"
                  aria-pressed={sel}
                  onClick={() => {
                    elegir(item.ejercicio, i === 0 ? null : o.ejercicio);
                    setAbierto(null);
                  }}
                >
                  <span>
                    {ejercicios.get(o.ejercicio)!.nombre}
                    {i === 0 && <small> (original)</small>}
                  </span>
                  <small>{o.dosis ?? item.dosis}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {abierto === 'nota' && (
        <div class="pane">
          <TextoGuardado
            etiqueta="Nota para la próxima vez (asiento, agarre, sensaciones…)"
            valor={notaHoy}
            onGuardar={(t) => guardarNotaEjercicio(fecha, sesionId, ej.id, t)}
          />
        </div>
      )}
    </div>
  );
}

interface FilaProps {
  orden: number;
  medida: Medida;
  objetivo: string | null;
  guardada: Serie | undefined;
  valores: CamposSerie;
  nombre: string;
  id: string;
  onGuardar: (c: CamposSerie, ts: number) => void;
  onHecha: () => void;
}

type Campo = 'kg' | 'valor' | 'rir' | 'dolor';

/** Una serie: check + kg + reps/seg/m + RIR + dolor. Lo escrito se guarda al salir del campo. */
function FilaSerie({ orden, medida, objetivo, guardada, valores, nombre, id, onGuardar, onHecha }: FilaProps) {
  const [edit, setEditState] = useState<Partial<Record<Campo, string>>>({});
  const editRef = useRef(edit);
  const setEdit = (e: Partial<Record<Campo, string>>) => {
    editRef.current = e;
    setEditState(e);
  };
  const propio = useRef(0);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Si la serie cambia desde fuera después de nuestro último guardado (p. ej. «Aplicar a las
  // siguientes»), mostramos lo guardado. Los ecos de guardados propios anteriores no borran lo escrito.
  useEffect(() => {
    if (guardada && guardada.actualizadoEn > propio.current) setEdit({});
  }, [guardada?.actualizadoEn]);
  useEffect(() => () => clearTimeout(espera.current), []);

  const campoValor = medida === 'segundos' ? 'segundos' : medida === 'metros' ? 'metros' : 'reps';
  const base: Record<Campo, string> = {
    kg: fmtKg(valores.kg),
    valor: fmtKg(valores[campoValor]),
    rir: valores.rir == null ? '' : String(valores.rir),
    dolor: valores.dolor == null ? '' : String(valores.dolor),
  };
  const ver = (c: Campo) => editRef.current[c] ?? base[c];
  const hecha = !!guardada?.hecha;
  const guardar = (h: boolean) => {
    clearTimeout(espera.current);
    espera.current = undefined;
    const ts = Date.now();
    propio.current = ts;
    onGuardar(
      {
        ...valores,
        kg: num(ver('kg')),
        [campoValor]: num(ver('valor')),
        rir: acotar(num(ver('rir')), 5),
        dolor: acotar(num(ver('dolor')), 10),
        hecha: h,
      },
      ts,
    );
  };
  usePendiente(() => {
    if (espera.current !== undefined) guardar(hecha);
  });
  const input = (c: Campo, etiqueta: string, ph: string, modo: 'decimal' | 'numeric') => (
    <input
      type="text"
      inputMode={modo}
      enterKeyHint="done"
      aria-label={`${etiqueta}, serie ${orden + 1}, ${nombre}`}
      placeholder={ph}
      value={edit[c] ?? base[c]}
      onInput={(e) => {
        setEdit({ ...editRef.current, [c]: e.currentTarget.value });
        clearTimeout(espera.current);
        espera.current = setTimeout(() => guardar(hecha), 800);
      }}
      onChange={() => guardar(hecha)}
    />
  );
  return (
    <div id={id} class={`serie${hecha ? ' hecha' : ''}${guardada ? '' : ' borrador'}`}>
      <button
        type="button"
        class={`chk${hecha ? ' on' : ''}`}
        aria-pressed={hecha}
        aria-label={`Serie ${orden + 1} hecha`}
        onClick={() => {
          guardar(!hecha);
          if (!hecha) onHecha();
        }}
      >
        {hecha ? '✓' : orden + 1}
      </button>
      {input('kg', 'Kilos', '—', 'decimal')}
      {input('valor', ETIQUETA_MEDIDA[medida], objetivo ?? '—', medida === 'metros' ? 'decimal' : 'numeric')}
      {input('rir', 'RIR', '0-5', 'numeric')}
      {input('dolor', 'Dolor de rodilla', '0-10', 'numeric')}
    </div>
  );
}

/** Texto que se guarda solo (al escribir, con una pequeña espera, y al salir). */
export function TextoGuardado({ etiqueta, valor, onGuardar, filas = 2 }: { etiqueta: string; valor: string; onGuardar: (t: string) => void; filas?: number }) {
  const [t, setT] = useState(valor);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sucio = useRef(false);
  useEffect(() => {
    if (!sucio.current) setT(valor);
  }, [valor]);
  const guardar = (x: string) => {
    clearTimeout(espera.current);
    sucio.current = false;
    if (x !== valor) onGuardar(x);
  };
  usePendiente(() => {
    if (sucio.current) guardar(t);
  });
  return (
    <label class="campo">
      <span>{etiqueta}</span>
      <textarea
        rows={filas}
        value={t}
        onInput={(e) => {
          const x = e.currentTarget.value;
          setT(x);
          sucio.current = true;
          clearTimeout(espera.current);
          espera.current = setTimeout(() => guardar(x), 600);
        }}
        onBlur={() => guardar(t)}
      />
    </label>
  );
}
