'use strict';
/* Dibujos: ingredientes, platos y personajes. Cada ingrediente ocupa unos 90x90 centrado en (0,0). */

const NOMBRES = {
  patata: 'Patata', cebolla: 'Cebolla', huevo: 'Huevo', aceite: 'Aceite', sal: 'Sal', tomate: 'Tomate', pepino: 'Pepino', pimiento: 'Pimiento',
  ajo: 'Ajo', pan: 'Pan', arroz: 'Arroz', gamba: 'Gamba', azafran: 'Azafrán', limon: 'Limón', caldo: 'Caldo', harina: 'Harina', azucar: 'Azúcar',
  chocolate: 'Chocolate', leche: 'Leche', pescado: 'Pescado', galleta: 'Galleta', albahaca: 'Albahaca',
};
const COLOR = { patata: '#e8c070', cebolla: '#e0a5cb', huevo: '#ffd24a', aceite: '#c9c02f', sal: '#ffffff', tomate: '#ff5a36', pepino: '#7cc152', pimiento: '#d3202f', ajo: '#f2e8f2', pan: '#d99343', arroz: '#fdf5df', gamba: '#ff8f6b', azafran: '#ffab1f', limon: '#ffe14a', caldo: '#f0b429', harina: '#f7ecd8', azucar: '#ffffff', chocolate: '#6b3520', leche: '#ffffff', pescado: '#8fb8d8' };

const D = {
  patata() { forma('#d8a058', P('M-41 4C-43-20-18-34 6-32C30-30 45-12 41 8C38 28 16 34-8 33C-28 32-40 22-41 4Z')); for (const [x, y] of [[-20, -6], [8, -16], [20, 10], [-6, 16]]) mancha('#a86f33', el(x, y, 4, 2.6, .4)); },
  cebolla() { forma('#b5477f', P('M0-42C4-30 8-26 18-22C38-14 44 2 37 18C30 34 14 38 0 38C-14 38-30 34-37 18C-44 2-38-14-18-22C-8-26-4-30 0-42Z')); linea(P('M-10-20C-28 0-24 22-10 35M10-20C28 0 24 22 10 35M0-22V36'), '#8c2f60', 2.5); },
  huevo() { forma('#f8d9b4', P('M0-37C18-37 30-7 30 10C30 28 16 38 0 38C-16 38-30 28-30 10C-30-7-18-37 0-37Z')); mancha('#fff3e0', el(-10, -8, 6, 11, .3)); },
  aceite() { forma('#c9c02f', rr(-19, -12, 38, 54, 9)); forma('#dcd65a', rr(-7, -34, 14, 26, 4), { s: 0 }); forma('#e5392f', rr(-10, -44, 20, 13, 4)); forma('#fff', rr(-19, 4, 38, 22, 1), { l: 3, s: 0 }); mancha('#5a8a2c', el(-3, 15, 8, 5, -.5)); mancha('#5a8a2c', el(8, 14, 5, 3.5, .5)); },
  sal() { forma('#fff', P('M-18-16L18-16L25 40L-25 40Z')); forma('#9fb3c8', P('M-18-16C-18-42 18-42 18-16Z')); for (const x of [-7, 0, 7]) mancha(TINTA, el(x, -27, 2)); rotulo('SAL', 0, 16, 16, '#1b4fa8', null); },
  azucarero() { forma('#ffd9e6', P('M-18-16L18-16L25 40L-25 40Z')); mancha('#fff', P('M-19 6L19 6L23 37L-23 37Z')); linea(P('M-18-16L18-16L25 40L-25 40Z')); forma('#ff5c86', P('M-18-16C-18-42 18-42 18-16Z')); for (const x of [-7, 0, 7]) mancha(TINTA, el(x, -27, 2)); },
  tomate() { forma('#ff5a36', P('M0-26C20-38 44-22 41 6C38 30 18 38 0 37C-18 38-38 30-41 6C-44-22-20-38 0-26Z')); mancha('#ff9a7a', el(-20, -6, 6, 10, .5)); forma('#3f9b3c', P('M0-26L-22-30L-10-20L-14-6L0-17L14-6L10-20L22-30L4-28L6-42L-3-41Z'), { l: 3, s: 0 }); },
  pepino() { forma('#5aa83e', P('M-44 6C-46-12-34-19-20-18C0-14 14-16 26-19C40-20 48-8 45 4C42 18 24 19 4 18C-14 18-40 24-44 6Z')); linea(P('M-34-2C-14-4 10-2 34-6M-30 9C-10 8 14 8 32 5'), '#a5d977', 3); },
  pimiento() { forma('#d3202f', P('M-6-24C-30-34-43-14-36 10C-32 30-20 41-8 35C-4 32 4 32 8 35C20 41 32 30 36 10C43-14 30-34 6-24Z')); linea(P('M-13-20C-20 0-16 20-8 32M13-20C20 0 16 20 8 32'), '#8f0f22', 2.5); mancha('#ff7a78', el(-26, -4, 4, 10, .2)); forma('#3f9b3c', P('M-10-24C-6-30 6-30 10-24C4-20-4-20-10-24ZM-3-27L-6-44L5-43L3-27Z'), { l: 3, s: 0 }); },
  ajo() { forma('#fbf4fb', P('M0-42C2-28 6-24 16-18C36-8 40 8 32 24C24 38 10 38 0 36C-10 38-24 38-32 24C-40 8-36-8-16-18C-6-24-2-28 0-42Z')); linea(P('M-6-18C-20-2-20 20-10 35M6-18C20-2 20 20 10 35'), '#c79ac7', 3); },
  pan() { forma('#d98b3a', P('M-46 10C-48-8-32-22 0-22C32-22 48-8 46 10C44 24 24 26 0 26C-24 26-44 24-46 10Z')); for (const x of [-26, -4, 18]) linea(P(`M${x}-10L${x + 12} 8`), '#ffe0a3', 6); },
  arroz() { forma('#fdf5df', P('M-28-26C-20-20 20-20 28-26L31 34C20 42-20 42-31 34Z')); forma('#e5392f', P('M-28-26C-34-38 34-38 28-26C20-18-20-18-28-26Z'), { l: 3 }); rotulo('ARROZ', 0, 6, 14, '#1b4fa8', null); for (const [x, y] of [[-10, 23], [2, 27], [12, 21]]) mancha('#d8b978', el(x, y, 5, 2.4, .6)); },
  gamba() { linea(P('M26-22C38-36 44-30 46-40M24-24C28-40 36-42 36-46'), '#b03a24', 2.5); linea(P('M-14 24L-18 36M0 28L0 40M14 22L20 34'), '#b03a24', 3); forma('#ff8f6b', P('M30-26C44-14 40 12 22 24C2 36-24 30-34 12L-46 14L-42 0L-46-12L-32-8C-28 4-12 10 0 6C10 2 8-14 14-24C18-30 26-30 30-26Z')); linea(P('M12 4L22 22M-4 8L-4 29M-18 4L-24 22'), '#d95a38', 3); mancha(TINTA, el(25, -18, 3)); },
  azafran() { forma('#ffe9c2', rr(-22, -20, 44, 58, 8)); linea(P('M-12 24C-6 8-12 0-4-8M0 28C2 12-2 6 6-8M10 26C8 14 16 8 10-4M-10 10L8 22'), '#e0361a', 4); forma('#ffc02e', rr(-25, -36, 50, 18, 5)); },
  limon() { forma('#ffe14a', P('M-44 2C-38-4-34-26-4-28C24-30 34-10 38-4L45 0L38 6C34 16 22 30-4 28C-30 26-38 8-44 2Z')); mancha('#fff6b0', el(-14, -12, 10, 5, -.4)); },
  caldo() { forma('#1f9aa0', P('M-26-20L26-20L26 40L-26 40Z')); forma('#177a80', P('M-26-20L-16-40L16-40L26-20Z'), { s: 0 }); forma('#ffd24a', P('M-18 6L18 6C18 26 8 28 0 28C-8 28-18 26-18 6Z'), { l: 3 }); linea(P('M-8-2C-12-8-4-10-8-15M6-2C2-8 10-10 6-15'), '#fff', 3); },
  harina() { forma('#e9cfa2', P('M-28-24L28-24L32 38L-32 38Z')); forma('#cfae78', P('M-28-24L-24-38L24-38L28-24Z'), { s: 0 }); forma('#fff', el(0, 8, 21, 18), { l: 3, s: 0 }); linea(P('M0 22V-4M0 6L-9-2M0 6L9-2M0 14L-9 6M0 14L9 6'), '#d08b1f', 3.5); },
  azucar() { forma('#ff8fb0', rr(-29, -20, 58, 58, 5)); forma('#fff', P('M-22-20L-22-36L-4-36L-4-20ZM2-20L2-40L20-40L20-20Z'), { s: 0 }); rotulo('AZÚCAR', 0, 10, 13, '#fff', null); },
  chocolate() { forma('#6b3520', rr(-26, -40, 52, 78, 4)); linea(P('M0-38V0M-24-20H24'), '#3f1a0c', 3); forma('#e5392f', rr(-29, -2, 58, 44, 4)); linea(P('M-29 10H29'), '#ffc83d', 5); },
  leche() { forma('#fff', P('M-15-24C-24-14-24-8-24 0L-24 34C-24 40 24 40 24 34L24 0C24-8 24-14 15-24Z')); forma('#2a6fd0', rr(-16, -40, 32, 17, 5)); forma('#7db6ff', P('M-24 8C-12 2-6 14 4 8C14 2 18 12 24 8L24 26L-24 26Z'), { l: 0, s: 0 }); },
  pescado() { forma('#6fa3cf', P('M-46-18L-26-4C-10-26 26-28 44 0C26 28-10 26-26 6L-46 20L-38 0Z')); mancha('#cfe6f7', P('M-20 8C-6 20 22 20 38 4C20 10-4 12-20 8Z')); mancha('#fff', el(26, -5, 6)); mancha(TINTA, el(27, -5, 3)); linea(P('M12-14C6-4 6 6 12 14'), '#3f6f9b', 3); },
  galleta() { forma('#dfa253', el(0, 0, 34)); for (const [x, y] of [[-14, -10], [10, -16], [16, 8], [-6, 14], [-20, 8], [2, -2]]) mancha('#5a2a15', el(x, y, 5)); },
  albahaca() { forma('#3f9b3c', P('M0 34C-34 20-34-16-6-38C16-20 20 14 0 34Z')); forma('#58b84a', P('M2 34C6 6 22-6 42-6C42 18 26 32 2 34Z')); linea(P('M-2 30C-8 8-8-10-6-26M6 30C14 16 24 6 34 0'), '#236b2a', 2.5); },
  picatoste() { forma('#e2a04a', rr(-20, -18, 40, 36, 6)); mancha('#ffe0a3', rr(-13, -12, 20, 18, 4)); },
  rodajaLimon() { forma('#ffe14a', P('M-34-8A34 34 0 0 0 34-8Z')); forma('#fff9c9', P('M-26-6A26 26 0 0 0 26-6Z'), { l: 0, s: 0 }); linea(P('M0-6V18M0-6L-17 10M0-6L17 10'), '#e8b91a', 3); },
  tiraPimiento() { forma('#d3202f', P('M-36 6C-20-16 20-16 36 4C30 14 24 12 20 10C6 0-8 0-22 12C-30 16-36 14-36 6Z')); },
  dadoPepino() { forma('#d9f2b4', el(0, 0, 22, 19)); linea(el(0, 0, 21, 18), '#4d9a35', 5); for (const [x, y] of [[-7, -4], [6, -5], [0, 6]]) mancha('#a5c97a', el(x, y, 3, 2)); },
  churro() { const p = P('M-28 22C-44-10-18-34 0-14C18-34 44-10 28 22'); tubo(p, '#e39a3c', 17); linea(p, '#ffc874', 3); },
};

const cacheSprites = new Map();
function pon(n, x, y, s = 1, rot = 0, alfa = 1) {
  const e = Math.ceil(s * V.esc * V.dpr * 2) / 2 || 1, k = n + e;
  let c = cacheSprites.get(k);
  if (!c) {
    if (cacheSprites.size > 260) cacheSprites.clear();
    c = enLienzo(120 * e, 120 * e, () => { ctx.scale(e, e); ctx.translate(60, 60); grosor = s < .8 ? 1.15 : clamp(1.5 / s, .45, 1); D[n](); grosor = 1; });
    cacheSprites.set(k, c);
  }
  const a = ctx.globalAlpha; ctx.globalAlpha = a * alfa;
  if (rot) con(x, y, 1, rot, () => ctx.drawImage(c, -60 * s, -60 * s, 120 * s, 120 * s)); else ctx.drawImage(c, x - 60 * s, y - 60 * s, 120 * s, 120 * s);
  ctx.globalAlpha = a;
}

/* ---------- Platos terminados (unos 300x220 centrados) ---------- */
function platoBase(ry = 62) { sombraSuelo(4, 44, 150, ry * .7); forma('#fff', el(0, 22, 142, ry)); linea(el(0, 20, 122, ry * .82), '#1b4fa8', 5); mancha('#eef3fb', el(0, 20, 104, ry * .68)); }
const PLATOS = {
  tortilla() {
    platoBase();
    forma('#f0ab2e', P('M-98-18L-98 16C-98 62 98 62 98 16L98-18Z')); mancha('#ffd76a', P('M-96 8C-90 40-30 50 10 49L10 40C-40 40-88 28-96 2Z'));
    forma('#ffc83d', el(0, -18, 98, 38)); for (const [x, y, a, b] of [[-46, -26, 22, 8], [18, -36, 26, 7], [44, -10, 20, 8], [-16, -4, 24, 8], [-64, -10, 10, 5]]) mancha('#dd8b22', el(x, y, a, b, -.1));
    forma('#fff0bd', P('M4-14L64 12L64 44L4 18Z'), { l: 3 }); forma('#ffe08a', P('M4-14L104-14L104 14L64 44L64 12Z'), { l: 0, s: 0 }); mancha('#eef3fb', P('M4 18L64 44L104 16L98-4L64-4L4-14Z'));
    forma('#fff0bd', P('M4-14L58 14L58 46L4 18Z'), { l: 3, s: 0 }); forma('#f7dc92', P('M4-14L94-4L94 22L4 18Z'), { l: 3, s: 0 }); for (const [x, y] of [[20, 4], [36, 16], [46, 32], [22, 18], [40, 0], [66, 6], [80, 10]]) mancha('#e6b85a', el(x, y, 8, 3, .3));
    pon('albahaca', -52, -40, .5, -.4);
  },
  gazpacho() {
    platoBase(); forma('#fff', P('M-96-40C-92 30-50 48 0 48C50 48 92 30 96-40Z')); linea(P('M-84 0C-60 34 60 34 84 0'), '#1b4fa8', 6);
    forma('#fff', el(0, -42, 97, 32)); forma('#f4502a', el(0, -40, 84, 25), { l: 3 }); mancha('#ff7b55', el(-20, -48, 46, 9));
    pon('dadoPepino', -34, -42, .62); pon('picatoste', 4, -52, .55, .3); pon('dadoPepino', 36, -40, .56); pon('picatoste', -4, -32, .5, -.4); pon('albahaca', 24, -62, .5, .3);
  },
  paella() {
    sombraSuelo(4, 46, 156, 44); tubo(P('M-140 6C-174-6-174 34-140 26M140 6C174-6 174 34 140 26'), '#e5392f', 11);
    forma('#3b3340', el(0, 22, 146, 62)); forma('#5a5063', el(0, 14, 146, 60)); forma('#ffb81f', el(0, 12, 128, 49), { l: 3 });
    for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90); mancha(i % 3 ? '#ffd75e' : '#ee9410', el(Math.cos(a) * r * 118, 12 + Math.sin(a) * r * 43, 5, 2.4, a)); }
    pon('tiraPimiento', -40, 28, .8, .3); pon('tiraPimiento', 48, -4, .8, -.5); pon('gamba', -58, -8, .85, -.2); pon('gamba', 6, 22, .9, .3); pon('gamba', 74, 26, .8, .8); pon('rodajaLimon', 8, -26, .8); pon('rodajaLimon', -94, 20, .7, .4); pon('rodajaLimon', 100, 2, .7, -.4);
  },
  churros() {
    platoBase(); for (const [x, y, r] of [[-74, 0, -.5], [-24, -14, .2], [-56, 26, .4], [0, 22, -.2]]) pon('churro', x, y, 1.05, r);
    for (let i = 0; i < 34; i++) mancha('#fff', el(-40 + Math.cos(i * 2.1) * (i * 2.1), 8 + Math.sin(i * 2.1) * (i * .9), 2));
    tubo(P('M114-20C142-22 142 18 110 16'), '#fff', 9); forma('#fff', P('M36-42C36 20 46 40 76 40C106 40 116 20 116-42Z')); linea(P('M40-10C60 0 92 0 112-10'), '#1b4fa8', 5); forma('#fff', el(76, -42, 40, 14)); forma('#5a2a15', el(76, -41, 33, 10), { l: 3 }); mancha('#8b4a28', el(66, -44, 12, 3));
  },
};
function cuenco(color, ings = []) {
  platoBase(); forma('#ffc83d', P('M-96-40C-92 30-50 48 0 48C50 48 92 30 96-40Z')); forma('#ffdf86', el(0, -42, 97, 32)); forma(color, el(0, -40, 84, 25), { l: 3 });
  ings.slice(0, 5).forEach((n, i) => pon(n, -52 + i * 26, -50 + (i % 2) * 10, .5, (i - 2) * .2));
}
function pintaPlato(id, x, y, s = 1) { con(x, y, s, 0, () => PLATOS[id]()); }

/* ---------- La yaya (origen en los pies; 390 de alto) ---------- */
function yaya(x, y, s, { animo = 'feliz', mx = 0, my = 0, t = 0, habla = false, busto = false } = {}) {
  con(x, y, s, 0, () => {
    const resp = Math.sin(t * 2) * 2, triste = animo === 'triste', guay = animo === 'guay';
    if (!busto) { sombraSuelo(0, 0, 92, 15); forma('#f6c9a4', rr(-34, -48, 22, 42, 6)); forma('#f6c9a4', rr(12, -48, 22, 42, 6)); forma('#ff7fa5', P('M-44 0C-46-18-12-22-8 0Z')); forma('#ff7fa5', P('M8 0C12-22 46-18 44 0Z')); }
    tubo(P(guay ? 'M-58-196C-92-180-104-214-92-246' : 'M-58-196C-104-176-104-138-62-122'), '#2a5fc4', 30);
    if (guay) forma('#f6c9a4', el(-92, -252, 17));
    const cuerpo = P('M-46-236C-78-184-98-104-92-38C-52-22 52-22 92-38C98-104 78-184 46-236Z');
    forma('#2a5fc4', cuerpo); ctx.save(); ctx.clip(cuerpo); for (let i = 0; i < 36; i++) mancha('#fff', el(-88 + (i % 6) * 36 + (i / 6 | 0) % 2 * 18, -222 + (i / 6 | 0) * 36, 4.5)); ctx.restore();
    forma('#fff', P('M-32-216L32-216L38-152C62-122 68-82 62-46C30-36-30-36-62-46C-68-82-62-122-38-152Z')); linea(P('M-38-152C-14-144 14-144 38-152'), '#e5392f', 6);
    forma('#ffe1e1', P('M-26-116L26-116L22-76C10-70-10-70-22-76Z'), { l: 3 }); con(0, -94, 1.1, 0, () => mancha('#e5392f', P(CORAZON)));
    /* brazo con cuchara de palo */
    const g = guay ? Math.sin(t * 9) * .22 : Math.sin(t * 1.6) * .05;
    con(56, -200, 1, g, () => { tubo(P('M0 4C34 14 52-8 54-40'), '#2a5fc4', 30); tubo(P('M56-20L64-118'), '#c98644', 8); forma('#dc9f5c', el(66, -132, 15, 21, .1)); forma('#f6c9a4', el(56, -48, 17)); });
    /* cabeza */
    con(0, -296 + resp, 1, triste ? .06 : Math.sin(t * 1.3) * .02, () => {
      forma('#c3b6da', el(0, -74, 29, 25)); linea(P('M-16-78C-6-90 12-88 18-74'), '#9d8dbb', 3); forma('#e5392f', rr(-16, -58, 32, 10, 5), { l: 3 });
      forma('#c3b6da', P('M-68 8C-76-46-38-68 0-68C38-68 76-46 68 8C60 28-60 28-68 8Z'));
      forma('#f6c9a4', el(-63, 6, 11, 14)); forma('#f6c9a4', el(63, 6, 11, 14)); mancha('#ffc83d', el(-65, 20, 5)); mancha('#ffc83d', el(65, 20, 5));
      forma('#f9d2ae', P('M-60-4C-58-40 58-40 60-4C62 36 34 56 0 56C-34 56-62 36-60-4Z'));
      forma('#d3c8e6', P('M-61-6C-60-54-22-60 0-52C22-60 60-54 61-6C48-20 32-32 0-36C-32-32-48-20-61-6Z'), { s: .1 });
      mancha('#ff9d9d', el(-38, 24, 13, 9)); mancha('#ff9d9d', el(38, 24, 13, 9));
      const parp = (t % 4.3) > 4.15 && !guay;
      for (const l of [-1, 1]) {
        forma('rgba(255,255,255,.75)', el(l * 25, 2, 20, 19), { l: 3.5, s: 0 });
        if (guay || parp) linea(P(`M${l * 25 - 9} 5Q${l * 25} ${parp ? 8 : -7} ${l * 25 + 9} 5`), TINTA, 4.5);
        else { mancha(TINTA, el(l * 25 + mx * 6, 3 + my * 5, 6, 7.5)); mancha('#fff', el(l * 25 + mx * 6 - 2, my * 5, 2.2)); }
        linea(P(triste ? `M${l * 14}-28L${l * 36}-20` : `M${l * 14}-26Q${l * 26}-33 ${l * 38}-24`), '#9d8dbb', 5);
      }
      linea(P('M-5 1Q0-2 5 1'), TINTA, 3.5); forma('#f3b48c', el(0, 17, 8, 6), { l: 0, s: 0 });
      const ab = habla ? Math.abs(Math.sin(t * 13)) : 0;
      if (triste) linea(P('M-13 42Q0 30 13 42'), TINTA, 4);
      else if (ab > .15 || guay) forma('#9c2338', P(`M-17 31Q0 ${guay ? 35 : 33} 17 31Q14 ${36 + (guay ? 16 : ab * 15)} 0 ${36 + (guay ? 17 : ab * 16)}Q-14 ${36 + (guay ? 16 : ab * 15)}-17 31Z`), { l: 3.5, s: 0 });
      else linea(P('M-17 32Q0 48 17 32'), TINTA, 4);
    });
  });
}

/* ---------- Michi (origen en los pies; 130 de alto) ---------- */
function michi(x, y, s, { t = 0, mimo = false, mira = 0, salto = 0 } = {}) {
  sombraSuelo(x, y, 48 * s * (1 - salto / 120), 9 * s);
  con(x, y - salto, s, 0, () => {
    const c = '#54406b', w = Math.sin(t * (mimo ? 6 : 2)) * 14;
    tubo(P(`M34-14C74-10 78-44 ${62 + w}-72`), c, 14);
    forma(c, P('M-38 0C-46-40-28-74 0-74C28-74 46-40 38 0C20 6-20 6-38 0Z')); mancha('#fff', P('M-16-66C-26-34-20-10-10-3L10-3C20-10 26-34 16-66Z'));
    forma('#fff', el(-17, -4, 13, 8), { l: 3.5 }); forma('#fff', el(17, -4, 13, 8), { l: 3.5 });
    con(mira * 4, -92, 1, mimo ? Math.sin(t * 3) * .08 : 0, () => {
      forma(c, P('M-42-2C-46-24-44-44-40-52L-20-34C-8-39 8-39 20-34L40-52C44-44 46-24 42-2C38 26 18 32 0 32C-18 32-38 26-42-2Z')); mancha('#ff9db5', P('M-36-42L-25-32L-36-24Z')); mancha('#ff9db5', P('M36-42L25-32L36-24Z'));
      mancha('#fff', P('M0-6C-12 6-24 10-20 22C-10 32 10 32 20 22C24 10 12 6 0-6Z'));
      for (const l of [-1, 1]) {
        if (mimo || (t % 5) > 4.85) linea(P(`M${l * 20 - 9}-3Q${l * 20}-12 ${l * 20 + 9}-3`), '#ffe14a', 4.5);
        else { mancha('#ffe14a', el(l * 20, -5, 10, 11)); mancha(TINTA, el(l * 20 + mira * 4, -5, 4, 8.5)); }
        linea(P(`M${l * 26} 12L${l * 54} 6M${l * 26} 17L${l * 54} 19`), '#fff', 2);
      }
      forma('#ff7fa5', P('M-5 7L5 7L0 13Z'), { l: 2, s: 0 }); linea(P('M0 13Q-6 21-11 16M0 13Q6 21 11 16'), TINTA, 2.5);
    });
  });
}
function raton(x, y, s) {
  con(x, y, s, 0, () => { tubo(P('M24 10C48 14 40-10 58-6'), '#ff9db5', 4, 2.5); forma('#b8b0c4', P('M-34 12C-30-14 20-24 28 12C20 18-26 18-34 12Z')); forma('#ff9db5', el(-6, -12, 10)); mancha(TINTA, el(-20, 1, 3)); mancha('#ff7fa5', el(-35, 9, 4)); forma('#ffd24a', P('M-62 14L-40 0L-38 14Z'), { l: 3 }); });
}

/* Miniaturas en <canvas> para los paneles */
function mini(tipo, id, px, py = px) {
  const e = 2, esc0 = V.esc, dpr0 = V.dpr;
  const c = enLienzo(px * e, py * e, () => {
    ctx.scale(e, e); V.esc = 1; V.dpr = e;
    if (tipo === 'ing') con(px / 2, py / 2, 1, 0, () => pon(id, 0, 0, px / 100));
    if (tipo === 'plato') con(px / 2, py / 2 + 6 * px / 300, px / 330, 0, () => PLATOS[id]());
    if (tipo === 'cuenco') con(px / 2, py / 2 + 6 * px / 300, px / 330, 0, () => cuenco(id.color, id.ings));
    if (tipo === 'yaya') yaya(px / 2, py + 214 * (px / 190), px / 190, { animo: id, busto: true, t: 1 });
    if (tipo === 'medalla') { forma('#e5392f', P('M14 0L30 0L44 34L28 38Z')); forma('#1b4fa8', P('M66 0L50 0L36 34L52 38Z')); forma(id, el(40, 54, 24)); estrella(40, 55, 13, '#fff'); }
  });
  V.esc = esc0; V.dpr = dpr0; c.style.width = px + 'px'; c.style.height = 'auto'; c.style.aspectRatio = `${px}/${py}`; c.setAttribute('aria-hidden', 'true');
  return c;
}
