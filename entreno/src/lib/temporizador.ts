// Temporizador de descanso. Guarda la hora de fin (no un contador), así sigue
// bien aunque el móvil bloquee la pantalla o se cierre la app.
import { useEffect, useState } from 'preact/hooks';

export interface Estado {
  fin: number; // ms epoch
  total: number; // s
  avisado: boolean;
}

const CLAVE = 'entreno-descanso';
let estado: Estado | null = leer();
const oyentes = new Set<() => void>();

function leer(): Estado | null {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
  } catch {
    return null;
  }
}
function fijar(e: Estado | null) {
  estado = e;
  try {
    if (e) localStorage.setItem(CLAVE, JSON.stringify(e));
    else localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento: solo en memoria */
  }
  oyentes.forEach((f) => f());
}

/** Superserie: qué toca ahora (sin descanso entre A y B). */
export interface Siguiente {
  texto: string;
  /** id del elemento al que ir. */
  destino: string;
  descanso: number;
}
let siguiente: Siguiente | null = null;

export const iniciarDescanso = (segundos: number) => {
  siguiente = null;
  fijar({ fin: Date.now() + segundos * 1000, total: segundos, avisado: false });
};
export const pararDescanso = () => fijar(null);
export const irA = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('destello');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('destello');
};
export const avisarSiguiente = (s: Siguiente) => {
  siguiente = s;
  fijar(null);
  setTimeout(() => irA(s.destino), 50);
};
export const quitarSiguiente = () => {
  siguiente = null;
  oyentes.forEach((f) => f());
};
export const useSiguiente = () => {
  useDescanso();
  return siguiente;
};
export const sumarDescanso = (s: number) => {
  if (!estado) return;
  const fin = Math.max(Date.now(), estado.fin + s * 1000);
  fijar({ ...estado, fin, total: Math.max(1, estado.total + s), avisado: fin <= Date.now() && estado.avisado });
};

function avisar() {
  try {
    navigator.vibrate?.([250, 120, 250, 120, 400]);
  } catch {
    /* no hay vibración */
  }
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ac = new AC();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ac.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.18);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + t);
      o.stop(ac.currentTime + t + 0.2);
    });
    setTimeout(() => ac.close(), 1200);
  } catch {
    /* sin audio */
  }
}

/** Segundos restantes (negativo cuando ya ha terminado) y estado. */
export function useDescanso() {
  const [, tic] = useState(0);
  useEffect(() => {
    const f = () => tic((n) => n + 1);
    oyentes.add(f);
    const iv = setInterval(() => {
      if (estado && !estado.avisado && Date.now() >= estado.fin) {
        fijar({ ...estado, avisado: true });
        avisar();
      }
      // Un minuto después de acabar, se quita solo.
      if (estado && Date.now() - estado.fin > 60_000) fijar(null);
      f();
    }, 250);
    return () => {
      oyentes.delete(f);
      clearInterval(iv);
    };
  }, []);
  return estado ? { restante: Math.ceil((estado.fin - Date.now()) / 1000), total: estado.total } : null;
}
