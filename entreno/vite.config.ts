/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// Versión visible en Datos: fecha y hora de compilación en Madrid + commit (si hay git).
function version() {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  const fecha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  try {
    return `${fecha} · ${execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()}`;
  } catch {
    return fecha;
  }
}

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version()) },
  plugins: [
    preact(),
    VitePWA({
      // «prompt»: la versión nueva espera y la app avisa; no se recarga sola a mitad de sesión.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Semana de entreno',
        short_name: 'Entreno',
        description: 'Plan semanal de gimnasio y futsal con registro de series.',
        lang: 'es-ES',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0a1124',
        theme_color: '#1b3ea6',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Toda la app, incluido el plan, disponible sin red tras la primera visita.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
