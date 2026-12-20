import { useState } from 'preact/hooks';
import { aplicarActualizacion, useHayVersionNueva } from '../lib/actualizacion';

/** Aviso de versión nueva. «Luego» lo oculta; se aplica sola al abrir la app en frío. */
export function Actualizar() {
  const hay = useHayVersionNueva();
  const [luego, setLuego] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  if (!hay || luego) return null;
  return (
    <div class="actualizar" role="status">
      <span>Hay una versión nueva.</span>
      <button
        type="button"
        class="primario"
        disabled={aplicando}
        onClick={() => {
          setAplicando(true);
          aplicarActualizacion();
        }}
      >
        {aplicando ? 'Actualizando…' : 'Actualizar'}
      </button>
      <button type="button" class="mini" onClick={() => setLuego(true)}>
        Luego
      </button>
    </div>
  );
}
