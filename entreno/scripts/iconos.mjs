// Genera los PNG del manifiesto a partir de public/favicon.svg con Playwright.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
// Maskable: fondo a sangre y el dibujo dentro de la zona segura (80 %).
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1b3ea6"/><rect y="256" width="512" height="256" fill="#14307f"/><circle cx="256" cy="256" r="96" fill="none" stroke="#fff" stroke-width="18"/><circle cx="256" cy="256" r="46" fill="#ff6a2b"/></svg>`;
const full = svg.replace(/rx="112"/g, 'rx="0"');
const salida = [
  ['icons/icon-192.png', svg, 192],
  ['icons/icon-512.png', svg, 512],
  ['icons/maskable-512.png', maskable, 512],
  ['apple-touch-icon.png', full, 180],
];
const b = await chromium.launch();
const p = await b.newPage();
for (const [f, s, n] of salida) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${s}`);
  await p.screenshot({ path: new URL(`../public/${f}`, import.meta.url).pathname, omitBackground: true });
}
await b.close();
console.log('iconos generados');
