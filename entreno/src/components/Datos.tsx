import { useState } from 'preact/hooks';
import { VERSION_APP } from '../lib/actualizacion';
import { exportar, importar, nombreCopia, resumenCopia, validarCopia, type Copia } from '../lib/copia';
import type { Datos as DatosRegistro } from '../lib/estado';
import { DIAS, diaDelMes, diaSemana, diasEntre, hoy } from '../lib/fecha';
import type { Programa } from '../lib/programa';
import { guardarAjuste } from '../lib/registro';
import { Editor } from './Editor';

const fechaLarga = (iso: string) => {
  const d = new Date(iso);
  const f = hoy(d);
  return `${DIAS[diaSemana(f)].toLowerCase()} ${diaDelMes(f)}/${Number(f.slice(5, 7))}/${f.slice(0, 4)}`;
};

async function guardarArchivo(c: Copia) {
  const texto = JSON.stringify(c, null, 1);
  const nombre = nombreCopia(hoy());
  const archivo = new File([texto], nombre, { type: 'application/json' });
  // En el móvil, la hoja de compartir permite guardarlo en Archivos o Drive.
  const tactil = matchMedia('(pointer: coarse)').matches;
  if (tactil && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: 'Copia de entreno' });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(archivo);
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

export function Datos(p: { programa: Programa; editado: boolean; hayVersionNueva: boolean; datos: DatosRegistro; persistente: boolean | null }) {
  const { programa, datos } = p;
  const [descanso, setDescanso] = useState(String(datos.ajustes.descanso));
  const [mensaje, setMensaje] = useState<string | null>(null);
  const ultima = datos.ajustes.ultimaCopia;

  const exportarCopia = async () => {
    const ok = await guardarArchivo(await exportar());
    if (ok) {
      await guardarAjuste('ultimaCopia', new Date().toISOString());
      setMensaje('Copia exportada.');
    }
  };

  const importarArchivo = async (archivo: File | undefined) => {
    if (!archivo) return;
    setMensaje(null);
    let copia: Copia;
    try {
      copia = JSON.parse(await archivo.text());
    } catch {
      return setMensaje('Ese archivo no es un JSON válido.');
    }
    const errores = validarCopia(copia);
    if (errores.length) return setMensaje(`No se puede importar: ${errores.join(' ')}`);
    const r = resumenCopia(copia);
    const ok = confirm(
      `Vas a sustituir TODOS los datos de este dispositivo por la copia del ${fechaLarga(r.fecha)}: ` +
        `${r.sesiones} sesiones, ${r.series} series hechas y ${r.tests} tests, con su plan.\n\n` +
        `Lo que hay ahora en el dispositivo (${datos.sesiones.length} sesiones, ${datos.series.filter((s) => s.hecha).length} series) se perderá. ¿Seguir?`,
    );
    if (!ok) return;
    try {
      await importar(copia);
      setMensaje('Copia importada.');
    } catch (e) {
      setMensaje(`Error al importar: ${(e as Error).message}`);
    }
  };

  return (
    <>
      <div class="head">
        <h2>Datos</h2>
      </div>

      <section class="tarjeta">
        <h3>Copia de seguridad</h3>
        <p class="hint">
          Todo está en este dispositivo. Exporta de vez en cuando y guarda el archivo fuera del móvil (Archivos, Drive, correo).
          {ultima ? ` Última copia: ${fechaLarga(ultima)}${diasEntre(hoy(new Date(ultima)), hoy()) > 14 ? ', hace más de dos semanas' : ''}.` : ' Aún no has exportado ninguna.'}
        </p>
        <div class="tools">
          <button type="button" class="primario" onClick={exportarCopia}>
            Exportar copia
          </button>
          <label class="mini archivo">
            Importar copia…
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                importarArchivo(f);
              }}
            />
          </label>
        </div>
        {mensaje && (
          <p class="aviso" role="status">
            {mensaje}
          </p>
        )}
      </section>

      <Editor programa={programa} hayVersionNueva={p.hayVersionNueva} />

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
            {p.persistente === null ? 'el navegador no lo permite' : p.persistente ? 'sí' : 'no concedido (el navegador puede borrar los datos: exporta copias)'}
          </li>
          <li>
            Versión de la app: {VERSION_APP}
          </li>
          <li>
            Plan: programa.json versión {programa.version} del {programa.generado}
            {p.editado ? ', con cambios del editor' : ''}.
          </li>
        </ul>
      </section>
    </>
  );
}
