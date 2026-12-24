'use strict';
/* Base: utilidades, lienzo, vista, partículas, sonido y guardado.
   Los scripts son clásicos (no módulos) para que el juego funcione abriendo index.html con doble clic. */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const suave = t => t * t * (3 - 2 * t);
const $ = id => document.getElementById(id);
const CALMA = matchMedia('(prefers-reduced-motion: reduce)');
const hoy = new Date();
const NAVIDAD = hoy.getMonth() === 11 || (hoy.getMonth() === 0 && hoy.getDate() <= 6);

/* ---------- Lienzo y vista ---------- */
const lienzo = $('lienzo');
const ctxPantalla = lienzo.getContext('2d');
let ctx = ctxPantalla;          // las funciones de dibujo pintan siempre en `ctx`
const V = { w: 1, h: 1, dpr: 1, esc: 1, ox: 0, oy: 0, izq: 0, der: 0, arr: 0, aba: 0 };

function enLienzo(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  const antes = ctx; ctx = c.getContext('2d');
  try { fn(c); } finally { ctx = antes; }
  return c;
}
function fijaVista(esc, ox, oy) {
  Object.assign(V, { esc, ox, oy, izq: -ox / esc, arr: -oy / esc, der: (V.w - ox) / esc, aba: (V.h - oy) / esc });
}
function aplicaVista() { ctx.setTransform(V.dpr * V.esc, 0, 0, V.dpr * V.esc, V.dpr * V.ox, V.dpr * V.oy); }

/* ---------- Trazos ---------- */
const TINTA = '#3a1c2e';
let grosor = 1;
const LETRA = (px, peso = 800) => `${peso} ${px}px Grandstander, "Baloo 2", "Trebuchet MS", sans-serif`;
const P = d => new Path2D(d);
function rr(x, y, w, h, r = 8) { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; }
function el(cx, cy, rx, ry = rx, rot = 0) { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, rot, 0, TAU); return p; }
function poli(...pts) { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; }

/* Figura con contorno y plano de sombra recortado (la luz entra por arriba a la izquierda). */
function forma(color, path, { l = 4, s = .15, dx = -6, dy = -6, tinta = TINTA } = {}) {
  ctx.fillStyle = color; ctx.fill(path);
  if (s) {
    const q = new Path2D(); q.rect(-4000, -4000, 8000, 8000); q.addPath(path, new DOMMatrix([1, 0, 0, 1, dx, dy]));
    ctx.save(); ctx.clip(path); ctx.fillStyle = `rgba(80,0,60,${s})`; ctx.fill(q, 'evenodd'); ctx.restore();
  }
  if (l) { ctx.strokeStyle = tinta; ctx.lineWidth = l * grosor; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(path); }
}
function mancha(color, path) { ctx.fillStyle = color; ctx.fill(path); }
function linea(path, color = TINTA, l = 4) { ctx.strokeStyle = color; ctx.lineWidth = l * grosor; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(path); }
function tubo(path, color, w, l = 4) {
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = TINTA; ctx.lineWidth = w + l * 2 * grosor; ctx.stroke(path);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(path);
}
function sombraSuelo(x, y, rx, ry = rx * .2, a = .22) { mancha(`rgba(70,10,50,${a})`, el(x, y, rx, ry)); }
function rotulo(t, x, y, px, color = '#fff', borde = TINTA, alinea = 'center', l = px * .22) {
  ctx.font = LETRA(px); ctx.textAlign = alinea; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (borde) { ctx.strokeStyle = borde; ctx.lineWidth = l; ctx.strokeText(t, x, y); }
  ctx.fillStyle = color; ctx.fillText(t, x, y);
}
function mezcla(a, b, t) {
  const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = n(a), B = n(b); t = clamp(t, 0, 1);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join()})`;
}
function con(x, y, s, rot, fn) { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (s !== 1) ctx.scale(s, s); fn(); ctx.restore(); }

/* ---------- Partículas y textos flotantes ---------- */
let chispas = [];
function chispa(o) { if (chispas.length < 260) chispas.push({ t: 0, vida: .8, vx: 0, vy: 0, g: 0, r: 5, tipo: 'bola', color: '#fff', rot: 0, vr: 0, ...o }); }
function estalla(x, y, n, o = {}) {
  if (CALMA.matches) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(.4, 1) * (o.v || 200); chispa({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 0), g: 500, r: rnd(3, 7), vida: rnd(.5, .9), ...o }); }
}
function aviso(x, y, texto, color = '#fff', px = 34) { chispa({ x, y, tipo: 'texto', texto, color, r: px, vy: -60, vida: 1 }); }
function estrella(x, y, r, color) {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .46 : r; i ? p.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) : p.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  p.closePath(); forma(color, p, { l: r > 12 ? 4 : 2, s: r > 12 ? .15 : 0 });
}
const CORAZON = 'M0 9C-14-1-11-12-4-12C-1-12 0-9 0-7C0-9 1-12 4-12C11-12 14-1 0 9Z';
const NOTA = 'M-7 8C-7 3 1 2 1 6L1-12L10-14L10-8L4-7L4 8C4 13-7 13-7 8Z';
function mueveChispas(dt) {
  for (const p of chispas) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
  chispas = chispas.filter(p => p.t < p.vida);
}
function pintaChispas() {
  for (const p of chispas) {
    const k = p.t / p.vida; ctx.globalAlpha = clamp((1 - k) * 2, 0, 1);
    if (p.tipo === 'bola') mancha(p.color, el(p.x, p.y, p.r * (1 - k * .5)));
    else if (p.tipo === 'humo') { ctx.globalAlpha = (1 - k) * .4; mancha(p.color, el(p.x, p.y, p.r * (1 + k * 1.6))); }
    else if (p.tipo === 'estrella') estrella(p.x, p.y, p.r, p.color);
    else if (p.tipo === 'texto') rotulo(p.texto, p.x, p.y, p.r * Math.min(1, .5 + p.t * 5), p.color);
    else if (p.tipo === 'tira') con(p.x, p.y, 1, p.rot, () => tubo(P('M-24 0Q-10-14 4 0T28-4'), p.color, 10, 3));
    else con(p.x, p.y, p.r / 9, p.rot, () => forma(p.color, P(p.tipo === 'nota' ? NOTA : CORAZON), { l: 3, s: 0 }));
  }
  ctx.globalAlpha = 1;
}

/* ---------- Sonido (todo sintetizado) ---------- */
const Son = {
  ac: null, on: true, bucles: {}, emisora: 0, paso: 0, prox: 0,
  inicia() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      this.ac = new AC(); this.m = this.ac.createGain(); this.m.gain.value = this.on ? .5 : 0; this.m.connect(this.ac.destination);
      const n = this.ac.sampleRate * 2, b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.ruidoB = b;
      for (const [k, tipo, f] of [['siseo', 'highpass', 4200], ['agua', 'bandpass', 1100], ['motor', 'lowpass', 220]]) {
        const s = this.ac.createBufferSource(), q = this.ac.createBiquadFilter(), g = this.ac.createGain();
        s.buffer = b; s.loop = true; q.type = tipo; q.frequency.value = f; g.gain.value = 0;
        s.connect(q).connect(g).connect(this.m); s.start(); this.bucles[k] = g;
      }
      setInterval(() => this.musica(), 60);
    } catch { this.ac = null; }
  },
  silencia(v) { this.on = !v; if (this.m) this.m.gain.value = v ? 0 : .5; },
  bucle(k, v) { const g = this.bucles[k]; if (g) g.gain.setTargetAtTime(v, this.ac.currentTime, .06); },
  calla() { for (const k in this.bucles) this.bucle(k, 0); },
  tono(f, dur = .15, { tipo = 'triangle', vol = .25, a = f, en = 0 } = {}) {
    if (!this.ac) return; const t = this.ac.currentTime + en, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, a), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.m); o.start(t); o.stop(t + dur + .02);
  },
  ruido(dur = .1, f = 1500, vol = .3, tipo = 'bandpass', en = 0) {
    if (!this.ac) return; const t = this.ac.currentTime + en, s = this.ac.createBufferSource(), q = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.ruidoB; q.type = tipo; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(q).connect(g).connect(this.m); s.start(t, Math.random()); s.stop(t + dur + .02);
  },
  toque() { this.tono(520, .08, { a: 700, vol: .16 }); },
  bien() { [660, 880, 1175].forEach((f, i) => this.tono(f, .16, { en: i * .06, vol: .2 })); },
  regular() { this.tono(520, .14, { vol: .18 }); },
  mal() { this.tono(210, .28, { a: 110, tipo: 'sawtooth', vol: .13 }); },
  corte() { this.ruido(.05, 2600, .5); this.tono(180, .07, { a: 80, vol: .35 }); },
  puerta(abre) { this.tono(abre ? 130 : 180, .14, { a: abre ? 210 : 90, tipo: 'square', vol: .07 }); this.ruido(.08, 500, .25); },
  chof() { this.ruido(.22, 700, .45); this.tono(300, .16, { a: 90, vol: .2 }); },
  plop() { this.tono(260, .12, { a: 620, vol: .25, tipo: 'sine' }); },
  miau() { this.tono(620, .18, { a: 900, vol: .13, tipo: 'sawtooth' }); this.tono(900, .32, { a: 430, vol: .13, tipo: 'sawtooth', en: .16 }); },
  ronroneo() { for (let i = 0; i < 12; i++) this.tono(62, .05, { tipo: 'square', vol: .1, en: i * .07 }); },
  cuco() { [0, 1].forEach(i => { this.tono(784, .2, { vol: .22, tipo: 'sine', en: i * .75 }); this.tono(622, .32, { vol: .22, tipo: 'sine', en: i * .75 + .25 }); }); },
  metal(f) { [1, 2.76, 5.4].forEach((k, i) => this.tono(f * k, .9 - i * .25, { tipo: 'sine', vol: .2 / (i + 1) })); },
  habla(n) { for (let i = 0; i < Math.min(9, n / 7 | 0); i++) this.tono(rnd(300, 460), .06, { vol: .07, tipo: 'square', en: i * .075 }); },
  fanfarria(ok) { (ok ? [523, 659, 784, 1047, 784, 1047] : [392, 370, 349, 330]).forEach((f, i) => this.tono(f, ok ? .25 : .4, { en: i * (ok ? .12 : .28), vol: .22 })); },
  /* Radio: tres emisoras generadas sobre la marcha */
  musica() {
    if (!this.ac || !this.emisora || document.hidden) { this.prox = 0; return; }
    const ahora = this.ac.currentTime; if (this.prox < ahora - .3) this.prox = ahora + .05;
    while (this.prox < ahora + .2) { this.prox += this['radio' + this.emisora](this.paso++, this.prox - ahora); }
  },
  n: s => 440 * 2 ** (s / 12),
  radio1(i, en) { // rumba, cadencia andaluza
    const c = [[-12, 0, 3, 7], [-14, -2, 2, 5], [-16, -4, 0, 3], [-17, -5, -1, 2]][(i / 16 | 0) % 4], s = i % 16;
    if ([0, 3, 4, 6, 8, 11, 12, 14].includes(s)) c.slice(1).forEach((x, k) => this.tono(this.n(x), .16, { vol: .05, en: en + k * .012 }));
    if (s === 0 || s === 6 || s === 12) this.tono(this.n(c[0] - 12), .3, { vol: .14, en });
    if (s % 8 === 4 || s === 14) this.ruido(.04, 1900, .13, 'bandpass', en);
    if (i % 64 > 31 && s % 2 === 0 && (i * 7 % 5) < 3) this.tono(this.n([12, 10, 8, 7, 5, 8][(i * 5 >> 1) % 6]), .2, { vol: .06, en });
    return .135;
  },
  radio2(i, en) { // bossa tranquila
    const c = [[-19, -4, 0, 3, 8], [-26, -10, -4, 2, 5], [-21, -5, -2, 2, 7], [-24, -11, -5, 1, 4]][(i / 16 | 0) % 4], s = i % 16;
    if ([0, 3, 6, 10, 13].includes(s)) c.slice(1).forEach(x => this.tono(this.n(x), .34, { vol: .035, tipo: 'sine', en }));
    if (s === 0 || s === 8) this.tono(this.n(c[0]), .42, { vol: .13, tipo: 'sine', en });
    if (s % 2 === 0) this.ruido(.03, 6500, .05, 'highpass', en);
    if ([2, 5, 7, 12].includes(s) && (i / 16 | 0) % 2) this.tono(this.n(c[1 + (i * 3) % 4] + 12), .3, { vol: .05, en });
    return .15;
  },
  carol: [[-2, 1.5], [0, .5], [-2, 1], [-5, 3], [-2, 1.5], [0, .5], [-2, 1], [-5, 3], [5, 2], [5, 1], [2, 3], [3, 2], [3, 1], [-2, 3], [0, 2], [0, 1], [3, 1.5], [2, .5], [0, 1], [-2, 1.5], [0, .5], [-2, 1], [-5, 3], [0, 2], [0, 1], [3, 1.5], [2, .5], [0, 1], [-2, 1.5], [0, .5], [-2, 1], [-5, 3], [5, 2], [5, 1], [8, 1.5], [5, .5], [2, 1], [3, 3], [7, 3], [3, 1.5], [-2, .5], [-5, 1], [-2, 1.5], [-4, .5], [-7, 1], [-9, 6]],
  radio3(i, en) { // Noche de paz, en caja de música
    const [n, d] = this.carol[i % this.carol.length], t = d * .46;
    this.tono(this.n(n + 12), Math.min(1.5, t * 1.6), { vol: .12, tipo: 'sine', en }); this.tono(this.n(n + 24), .5, { vol: .03, en });
    if (d >= 1.5) this.tono(this.n(n - 12), t * 1.2, { vol: .06, en });
    return t;
  },
};

/* ---------- Guardado (solo en este navegador) ---------- */
const CLAVE = 'cocina-yaya-1';
let guardado = { notas: {}, inventos: [], mudo: false, visto: false };
try { Object.assign(guardado, JSON.parse(localStorage.getItem(CLAVE) || '{}')); } catch { /* sin guardado */ }
function guarda() { try { localStorage.setItem(CLAVE, JSON.stringify(guardado)); } catch { /* sin guardado */ } }
Son.on = !guardado.mudo;
