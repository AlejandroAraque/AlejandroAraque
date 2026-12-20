import { pararDescanso, sumarDescanso, useDescanso } from '../lib/temporizador';

export const mmss = (s: number) => `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;

/** Barra fija sobre las pestañas mientras corre el descanso. */
export function Descanso() {
  const d = useDescanso();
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
