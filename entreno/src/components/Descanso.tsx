import { iniciarDescanso, irA, pararDescanso, quitarSiguiente, sumarDescanso, useDescanso, useSiguiente } from '../lib/temporizador';

export const mmss = (s: number) => `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;

/** Barra fija sobre las pestañas mientras corre el descanso. */
export function Descanso() {
  const d = useDescanso();
  const sig = useSiguiente();
  if (!d && sig)
    return (
      <div class="descanso super" role="status" aria-live="polite">
        <button type="button" class="descanso-t enlace" onClick={() => irA(sig.destino)}>
          ⇄ {sig.texto}
        </button>
        <button type="button" onClick={() => iniciarDescanso(sig.descanso)}>
          Descansar
        </button>
        <button type="button" aria-label="Cerrar" onClick={quitarSiguiente}>
          ×
        </button>
      </div>
    );
  if (!d) return null;
  const acabado = d.restante <= 0;
  const frac = acabado ? 1 : 1 - d.restante / d.total;
  return (
    <div class={`descanso${acabado ? ' fin' : ''}`} role="timer" aria-live={acabado ? 'assertive' : 'off'}>
      <div class="descanso-barra" style={{ transform: `scaleX(${frac})` }} />
      <span class="descanso-t">{acabado ? '¡Siguiente serie!' : `Descanso ${mmss(d.restante)}`}</span>
      {!acabado && (
        <>
          <button type="button" onClick={() => sumarDescanso(-15)} aria-label="Quitar 15 segundos">−15</button>
          <button type="button" onClick={() => sumarDescanso(15)} aria-label="Añadir 15 segundos">+15</button>
        </>
      )}
      <button type="button" onClick={pararDescanso}>{acabado ? 'Vale' : 'Saltar'}</button>
    </div>
  );
}
