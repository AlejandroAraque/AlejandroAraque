// Guardados con espera (al escribir) que no deben perderse si la app se cierra,
// pasa a segundo plano o se recarga para actualizarse.
import { useEffect, useRef } from 'preact/hooks';

const pendientes = new Set<{ current: () => void }>();

/** Ejecuta ya todos los guardados que estaban esperando. */
export function guardarPendientes() {
  for (const p of pendientes) p.current();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') guardarPendientes();
  });
  addEventListener('pagehide', guardarPendientes);
}

/** Registra la función que guarda lo pendiente de un componente (si lo hay). */
export function usePendiente(guardar: () => void) {
  const ref = useRef(guardar);
  ref.current = guardar;
  useEffect(() => {
    pendientes.add(ref);
    return () => {
      pendientes.delete(ref);
    };
  }, []);
}
