// Actualización de la PWA. El service worker nuevo se descarga solo y espera;
// la app avisa y se cambia al pulsar «Actualizar» (o al volver a abrirla en frío),
// nunca a mitad de una serie.
import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { guardarPendientes } from './pendientes';

const CADA = 60 * 60 * 1000; // comprobar cada hora con la app abierta
const MIN_ENTRE = 60 * 1000; // y al volver a ella, como mucho una vez por minuto

let hayNueva = false;
let actualizar: ((recargar?: boolean) => Promise<void>) | null = null;
const avisos = new Set<(v: boolean) => void>();

export function iniciarActualizaciones() {
  actualizar = registerSW({
    immediate: true,
    onNeedRefresh() {
      hayNueva = true;
      for (const a of avisos) a(true);
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      let ultima = Date.now();
      const comprobar = () => {
        if (!navigator.onLine || Date.now() - ultima < MIN_ENTRE) return;
        ultima = Date.now();
        reg.update().catch(() => {});
      };
      setInterval(comprobar, CADA);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') comprobar();
      });
    },
  });
}

export function useHayVersionNueva() {
  const [v, setV] = useState(hayNueva);
  useEffect(() => {
    avisos.add(setV);
    setV(hayNueva);
    return () => {
      avisos.delete(setV);
    };
  }, []);
  return v;
}

/** Guarda lo pendiente y recarga con la versión nueva. */
export async function aplicarActualizacion() {
  (document.activeElement as HTMLElement | null)?.blur?.();
  guardarPendientes();
  await new Promise((r) => setTimeout(r, 300)); // que IndexedDB termine de escribir
  // Sin service worker al mando (primera visita) no habrá «controlling»: basta recargar.
  if (!navigator.serviceWorker?.controller) return location.reload();
  setTimeout(() => location.reload(), 3000); // por si el cambio de control no llega
  await actualizar?.(true);
}

/** Versión de la app: fecha y hora de la compilación (Madrid) y commit. */
export const VERSION_APP: string = __VERSION__;
