import { D, frameSVG } from '../lib/figuras.js';
import type { Ejercicio } from '../lib/programa';

/** Dibujos de inicio y final, pasos y clave de un ejercicio. */
export function ComoSeHace({ ej }: { ej: Ejercicio }) {
  const d = ej.dibujo ? D[ej.dibujo] : null;
  const caps = d ? (d.cap ?? (d.f.length === 1 ? ['Posición'] : ['Inicio', 'Final'])) : [];
  return (
    <div class="pane">
      {d && (
        <div class={`frames${d.f.length === 1 ? ' one' : ''}`}>
          {d.f.map((f, i) => (
            <figure key={i}>
              <div dangerouslySetInnerHTML={{ __html: frameSVG(f, d) }} />
              <figcaption>{caps[i]}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {ej.pasos.length > 0 && (
        <ol class="steps">
          {ej.pasos.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ol>
      )}
      {ej.clave && (
        <p class="key">
          <b>Clave.</b> {ej.clave}
        </p>
      )}
    </div>
  );
}
