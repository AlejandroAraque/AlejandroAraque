// Recomendaciones: solo aplican las reglas de programa.json a los datos
// registrados. No hay consejo propio.
import { bloqueDe, dolorPorSemana, estadoReferencia, estadoVolumen, historialEjercicio, proximoTest, referenciaDe, TIPOS_TEST, volumenPorGrupo } from './analisis';
import { conFecha, rodillaPeor, semanaDe, ultimoEntreno, type Datos } from './estado';
import { DIAS, diaDelMes, diaSemana, diasEntre, lunesDe, sumarDias, type Fecha } from './fecha';
import type { Programa } from './programa';
import { aplicarFactor, cargaPorDefecto, semaforo, tocaSubir } from './reglas';

export type Tono = 'sube' | 'aviso' | 'alto' | 'info' | 'bien';
export interface Recomendacion {
  tono: Tono;
  titulo: string;
  texto: string;
}

const fechaCorta = (f: Fecha) => `${DIAS[diaSemana(f)].toLowerCase()} ${diaDelMes(f)}`;
const kg = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** Dosis del ítem para el ejercicio realmente hecho (la de la alternativa si la tiene). */
export function dosisDe(p: Programa, ref: string, ejercicioId: string): string | null {
  const [, , ii] = ref.split('/');
  const it = bloqueDe(p, ref)?.items[Number(ii)];
  if (!it) return null;
  if (it.ejercicio === ejercicioId) return it.dosis;
  const a = it.alternativas.find((x) => x.ejercicio === ejercicioId);
  return a ? (a.dosis ?? it.dosis) : it.dosis;
}

export function recomendaciones(p: Programa, d: Datos, hoy: Fecha): Recomendacion[] {
  const out: Recomendacion[] = [];
  const ej = new Map(p.ejercicios.map((e) => [e.id, e]));
  const todas = conFecha(d.series);

  // Reglas de 24 h y de 7 días
  if (rodillaPeor(d, hoy))
    out.push({ tono: 'alto', titulo: 'Regla de 24 h', texto: 'La rodilla amaneció peor que tu línea base: la próxima sesión de pierna va con un 30 % menos (o fuera).' });
  const ult = ultimoEntreno(d, sumarDias(hoy, 1));
  if (ult && diasEntre(ult, hoy) >= 7)
    out.push({ tono: 'aviso', titulo: `${diasEntre(ult, hoy)} días sin entrenar`, texto: 'La primera sesión, al 80 % de las cargas.' });

  // Progresión: ejercicios cuya última sesión cumple la regla
  const ultimos = new Map<string, string>(); // ejercicio → última sesión
  for (const s of d.series) if (s.hecha && (ultimos.get(s.ejercicioId) ?? '') < s.sesionHechaId) ultimos.set(s.ejercicioId, s.sesionHechaId);
  for (const [ejId, shId] of ultimos) {
    const ss = d.series.filter((s) => s.sesionHechaId === shId && s.ejercicioId === ejId);
    const dosis = dosisDe(p, ss[0].itemRef, ejId);
    if (!tocaSubir(dosis, ss)) continue;
    const e = ej.get(ejId);
    if (!e) continue;
    const carga = { ...cargaPorDefecto(e.nombre), ...d.ajustes.escalones[ejId] };
    const max = Math.max(0, ...ss.map((s) => s.kg ?? 0));
    out.push({
      tono: 'sube',
      titulo: e.nombre,
      texto: max > 0 ? `Todas las series al tope (${dosis}) con RIR ≥ 2: sube a ${kg(max + carga.incremento)} kg.` : `Todas las series al tope (${dosis}) con RIR ≥ 2: toca subir la dificultad.`,
    });
  }

  // Semáforo de dolor en los últimos 14 días: la última vez de cada ejercicio
  const desde = sumarDias(hoy, -13);
  const vistos = new Set<string>();
  const recientes = todas.filter((s) => s.fecha >= desde && s.dolor != null).sort((a, b) => b.fecha.localeCompare(a.fecha));
  for (const s of recientes) {
    if (vistos.has(s.ejercicioId)) continue;
    vistos.add(s.ejercicioId);
    const delDia = recientes.filter((x) => x.fecha === s.fecha && x.ejercicioId === s.ejercicioId);
    const peor = delDia.reduce((m, x) => ((x.dolor ?? 0) > (m.dolor ?? 0) ? x : m));
    const luz = semaforo(peor.dolor);
    if (luz === 'sigue') continue;
    const e = ej.get(s.ejercicioId);
    const barra = { ...cargaPorDefecto(e?.nombre ?? ''), ...d.ajustes.escalones[s.ejercicioId] }.barra;
    out.push({
      tono: luz === 'para' ? 'alto' : 'aviso',
      titulo: `${e?.nombre ?? s.ejercicioId}: dolor ${peor.dolor}/10 el ${fechaCorta(s.fecha)}`,
      texto:
        luz === 'para'
          ? 'Semáforo rojo: la próxima vez, una alternativa sin dolor.'
          : `Semáforo amarillo: baja un 25 %${peor.kg ? ` (${kg(aplicarFactor(peor.kg, 0.75, barra))} kg)` : ''}.`,
    });
  }

  // Tendencia del dolor medio
  const dol = dolorPorSemana(todas);
  const estaSem = dol.find((x) => x.lunes === lunesDe(hoy));
  const ant = dol.find((x) => x.lunes === sumarDias(lunesDe(hoy), -7));
  if (estaSem && ant && estaSem.media - ant.media >= 1)
    out.push({
      tono: 'aviso',
      titulo: 'El dolor medio sube',
      texto: `De ${kg(Math.round(ant.media * 10) / 10)} a ${kg(Math.round(estaSem.media * 10) / 10)}/10 respecto a la semana pasada. Recuerda el semáforo y la regla de 24 h.`,
    });

  // Volumen de esta semana frente a objetivos
  const lunes = lunesDe(hoy);
  const vol = volumenPorGrupo(p, todas.filter((s) => s.fecha >= lunes && s.fecha <= sumarDias(lunes, 6)));
  const bajos = Object.entries(p.objetivosSeriesSemana).filter(([g, o]) => estadoVolumen(vol[g] ?? 0, o) === 'bajo');
  const altos = Object.entries(p.objetivosSeriesSemana).filter(([g, o]) => estadoVolumen(vol[g] ?? 0, o) === 'alto');
  if (diaSemana(hoy) >= 3 && bajos.length)
    out.push({
      tono: 'info',
      titulo: 'Volumen por debajo del objetivo',
      texto: bajos.map(([g, o]) => `${g} ${vol[g] ?? 0} de ${o[0]}-${o[1]}`).join(' · ') + ' series esta semana.',
    });
  if (altos.length)
    out.push({ tono: 'info', titulo: 'Volumen por encima del objetivo', texto: altos.map(([g, o]) => `${g} ${vol[g]} (objetivo ${o[0]}-${o[1]})`).join(' · ') + '.' });
  // Referencia (pierna, glúteo, isquio): solo aviso si se pasa del máximo
  const sem = semanaDe(d, lunes);
  const ref = Object.entries(referenciaDe(p, sem.partido, sem.futsal)).filter(([g]) => !(g in p.objetivosSeriesSemana));
  const pasados = ref.filter(([g, r]) => estadoReferencia(vol[g] ?? 0, r) === 'alto');
  if (pasados.length)
    out.push({
      tono: 'aviso',
      titulo: 'Por encima de la referencia de esta semana',
      texto: pasados.map(([g, r]) => `${g} ${vol[g]} (referencia ${r[0]}-${r[1]})`).join(' · ') + '.',
    });

  // Tests
  for (const t of p.tests) {
    const tipos = TIPOS_TEST.filter((x) => x.grupo === t.id).map((x) => x.id);
    const ultimo = d.tests.filter((x) => tipos.includes(x.tipo)).map((x) => x.fecha).sort().at(-1) ?? null;
    const prox = proximoTest(ultimo, t.cada);
    if (!ultimo) out.push({ tono: 'info', titulo: t.nombre, texto: `Sin registrar todavía. Toca cada ${t.cada}.` });
    else if (prox && prox <= hoy) out.push({ tono: 'aviso', titulo: t.nombre, texto: `Toca repetirlo (último: ${fechaCorta(ultimo)}, cada ${t.cada}).` });
  }

  // Récords recientes (mejor e1RM de siempre en los últimos 14 días)
  for (const ejId of ultimos.keys()) {
    const h = historialEjercicio(todas, ejId).filter((x) => x.mejorE1rm != null);
    if (h.length < 2) continue;
    const ultimo = h.at(-1)!;
    const antes = Math.max(...h.slice(0, -1).map((x) => x.mejorE1rm!));
    if (ultimo.fecha >= desde && ultimo.mejorE1rm! > antes)
      out.push({ tono: 'bien', titulo: `Récord: ${ej.get(ejId)?.nombre ?? ejId}`, texto: `e1RM ${kg(Math.round(ultimo.mejorE1rm!))} kg el ${fechaCorta(ultimo.fecha)} (antes ${kg(Math.round(antes))} kg).` });
  }

  return out;
}
