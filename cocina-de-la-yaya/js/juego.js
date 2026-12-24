'use strict';
/* Flujo del juego: portada, recetario, búsqueda de ingredientes, minijuegos y resultado. */

const RECETAS = [
  { id: 'tortilla', n: 'Tortilla de patatas', d: 'Jugosa, con cebolla y sin discusión.', ing: ['patata', 'cebolla', 'huevo', 'aceite', 'sal'], pasos: [['pelar'], ['cortar', { que: ['patata', 'cebolla'] }], ['cascar'], ['batir', { de: 'huevo' }], ['fuego', { que: ['tortilla'] }], ['voltear']] },
  { id: 'gazpacho', n: 'Gazpacho', d: 'Fresquito, para beber a morro.', ing: ['tomate', 'pepino', 'pimiento', 'ajo', 'pan', 'aceite'], pasos: [['lavar'], ['cortar', { que: ['tomate', 'pepino', 'pimiento'] }], ['licuar'], ['verter'], ['decorar', { plato: 'gazpacho' }]] },
  { id: 'paella', n: 'Paella de domingo', d: 'Con su gamba, su limón y su siesta.', ing: ['arroz', 'gamba', 'pimiento', 'caldo', 'azafran', 'limon'], pasos: [['cortar', { que: ['pimiento', 'limon'] }], ['fuego', { que: ['pimiento', 'gamba'] }], ['freir', { que: 'gamba' }], ['verter', { color: '#f0a92a', claro: '#ffd05c', que: 'jarra' }], ['decorar', { plato: 'paella' }]] },
  { id: 'churros', n: 'Churros con chocolate', d: 'Desayuno de feria a cualquier hora.', ing: ['harina', 'sal', 'aceite', 'azucar', 'chocolate', 'leche'], pasos: [['amasar'], ['churrera'], ['freir', { que: 'churro' }], ['batir', { de: 'chocolate' }], ['espolvorear']] },
];
const MEDALLAS = [[88, 'Oro', '#ffc83d'], [72, 'Plata', '#c3cfdb'], [50, 'Bronce', '#d98a4a'], [0, 'Chamuscado', '#6b5a70']];
const medalla = n => MEDALLAS.find(m => n >= m[0]);

let modo = 'cocina', escena = escenaCocina, mj = null, partida = null, ultimo = 0, panelAbierto = false;
const velo = $('velo'), caja_ = $('panel'), barraAbajo = $('abajo'), hud = $('hud');

/* ---------- La yaya habla ---------- */
let tDice; function dice(t) { const b = $('dice'); b.querySelector('p').textContent = t; b.hidden = false; K.habla = Math.min(3, t.length * .045); Son.habla(t.length); clearTimeout(tDice); tDice = setTimeout(() => b.hidden = true, 2200 + t.length * 55); }
$('dice').prepend(mini('yaya', 'feliz', 62, 62));

/* ---------- Paneles ---------- */
function abrePanel(html, clase = '') {
  caja_.className = clase; caja_.innerHTML = html; velo.hidden = false; velo.className = clase; panelAbierto = true; caja_.scrollTop = 0;
  caja_.querySelectorAll('[data-mini]').forEach(e => { const [t, id, w, h] = e.dataset.mini.split(':'); e.replaceWith(mini(t, id, +w, +(h || w))); });
  (caja_.querySelector('.si') || caja_.querySelector('button'))?.focus({ preventScroll: true }); $('dice').hidden = true;
}
function cierraPanel() { velo.hidden = true; panelAbierto = false; caja_.innerHTML = ''; }
const estrellasHTML = n => `<span class="estrellas" role="img" aria-label="${n} de 3 estrellas">${[0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.6l-6.4 3.7 1.6-7.1L1.800 9.400 9 8.600z"/></svg>`).join('')}</span>`;

function portada() {
  abrePanel(`<h1>La cocina de la yaya</h1><p>Cuatro platos, catorce faenas y una cocina entera para tocarlo todo.</p><div class="fila"><button class="si" data-a="recetario">Elegir receta</button><button data-a="curiosear">Curiosear la cocina</button></div>`, 'portada');
}
function recetario() {
  abrePanel(`<header><h2>Recetario</h2><button class="x" data-a="cerrar" aria-label="Cerrar">${ICO.x}</button></header>
  <div class="recetas">${RECETAS.map(r => { const n = guardado.notas[r.id], m = n != null && medalla(n); return `<button class="receta" data-a="empezar:${r.id}"><span class="foto ${r.id}"><i data-mini="plato:${r.id}:190:132"></i>${m ? `<b style="background:${m[2]}" class="${m[1] === 'Chamuscado' ? 'osc' : ''}">${m[1]} · ${n}</b>` : ''}</span><strong>${r.n}</strong><span>${r.d}</span><small>${r.ing.length} ingredientes · ${r.pasos.length} pasos</small></button>`; }).join('')}</div>
  <h3>Inventos de la olla: ${guardado.inventos.length} de ${INVENTOS.length}</h3><p>Echa ingredientes en la olla azul y enciende el fuego. Las que faltan tienen pista.</p>
  <ul class="inventos">${INVENTOS.map(i => guardado.inventos.includes(i.n) ? `<li class="on"><i style="background:${i.color}"></i>${i.n}</li>` : `<li><i></i>${i.pista}</li>`).join('')}</ul>`, 'libro');
}
function panelPaso() {
  const [id] = partida.r.pasos[partida.i], d = MJ[id]; modo = 'paso';
  abrePanel(`<i data-mini="yaya:feliz:150:150"></i><div><small>Paso ${partida.i + 1} de ${partida.r.pasos.length} · ${partida.r.n}</small><h2>${d.t}</h2><p>${d.q}</p><div class="fila"><button class="si" data-a="jugar">¡Vamos!</button></div></div>`, 'paso');
  preparaMini(id, partida.r.pasos[partida.i][1]); barras();
}
const FRASES = { alta: ['¡De rechupete! Ni yo lo hago mejor.', '¡Qué manos tienes, criatura!', 'Esto es para enmarcarlo.'], media: ['Va bien. Un poco más de cariño y perfecto.', 'Muy apañado, sí señor.', 'Se nota que has salido a mí.'], baja: ['Bueno… con pan todo entra.', 'Se arregla con un poco de salsa.', 'Mi primera vez fue peor. Casi.'] };
const frase = n => pick(FRASES[n >= 85 ? 'alta' : n >= 50 ? 'media' : 'baja']);
function panelNota(n) {
  modo = 'nota'; const m = medalla(n), ult = partida.i === partida.r.pasos.length - 1;
  abrePanel(`<i data-mini="yaya:${n >= 85 ? 'guay' : n >= 50 ? 'feliz' : 'triste'}:150:150"></i><div><small>${MJ[partida.r.pasos[partida.i][0]].t}</small><h2>${n} puntos</h2><p>${mj.robo ? 'Michi te ha robado un trozo: 6 puntos menos. ' : ''}${frase(n)}</p><div class="fila"><button class="si" data-a="siguiente">${ult ? 'Ver el plato' : 'Siguiente paso'}</button><button data-a="repetir">Repetir</button></div></div><i data-mini="medalla:${m[2]}:80:84"></i>`, 'paso');
}
function panelFinal() {
  modo = 'final'; const p = partida, base = Math.round(media(p.notas)), ex = p.extras.filter(e => e[2]), tot = Math.min(100, base + ex.length * 2), m = medalla(tot), antes = guardado.notas[p.r.id], rec = antes == null || tot > antes;
  if (rec) { guardado.notas[p.r.id] = tot; guarda(); } Son.fanfarria(tot >= 50); if (tot >= 50) p.fiesta = 2.5;
  abrePanel(`<div class="plato ${p.r.id}"><i data-mini="plato:${p.r.id}:300:206"></i></div><div class="cuerpo"><h2>${p.r.n}</h2><p class="total"><b>${tot}</b><span><em style="background:${m[2]}" class="${m[1] === 'Chamuscado' ? 'osc' : ''}">${m[1]}</em>${antes != null ? (rec ? `Antes: ${antes}. ¡Récord!` : `Tu récord: ${antes}`) : 'Primera vez que lo haces'}</span></p>
  <ul class="notas">${p.notas.map((n, i) => `<li><span>${MJ[p.r.pasos[i][0]].t}</span><i><u style="width:${Math.max(4, n)}%"></u></i><b>${n}</b></li>`).join('')}<li class="extra"><span>Extras de la cocina</span><i>${p.extras.map(e => `<s class="${e[2] ? 'on' : ''}" title="${e[1]}"></s>`).join('')}</i><b>+${ex.length * 2}</b></li></ul>
  <p>${tot >= 88 && RECETAS.every(r => guardado.notas[r.id] >= 88) ? 'Cuatro oros. Te dejo el delantal en herencia.' : ex.length < 4 ? `${frase(tot)} Prepara más extras en la cocina y sumarás más.` : frase(tot)}</p><div class="fila"><button class="si" data-a="acabar">Volver a la cocina</button><button data-a="otra">Repetir plato</button></div></div>`, 'final');
}
function panelInvento(r) {
  abrePanel(`<div id="cuenco"></div><h2>${r.nombre}</h2>${estrellasHTML(r.estrellas)}<p>${r.frase}</p><div class="fila"><button class="si" data-a="cerrar">${r.estrellas ? 'Rebañar el plato' : 'Tirarlo con disimulo'}</button></div>`, 'invento'); $('cuenco').append(mini('cuenco', r, 260, 180));
}
function pausa() { if (modo !== 'mini' || panelAbierto) return; abrePanel(`<h2>En pausa</h2><p>${mj.def.q}</p><div class="fila"><button class="si" data-a="seguir">Seguir</button><button data-a="repetir">Reiniciar este paso</button><button data-a="dejar">Dejar la receta</button></div>`, 'chico'); Son.calla(); }

const ACC = {
  recetario, cerrar: cierraPanel, seguir: cierraPanel, pausa, pista: () => dice(pista()),
  curiosear() { cierraPanel(); K.etiquetas = 4; dice('Toca lo que quieras: la radio, el grifo, a Michi… Y si te animas, echa cosas en la olla.'); },
  nombres() { K.etiquetas = K.etiquetas > 0 ? 0 : 5; }, extras() { const b = $('listaExtras'); b.classList.toggle('ver'); },
  sonido() { guardado.mudo = !guardado.mudo; Son.silencia(guardado.mudo); guarda(); barras(); },
  empezar(id) { cierraPanel(); aCocina(); const receta = RECETAS.find(r => r.id === id); busca = { receta, falta: new Set(receta.ing) }; modo = 'busca'; barras(); dice(`¡${receta.n}! Busca los ingredientes por la cocina: abre la nevera, el armario, el horno…`); },
  cancelar() { busca = null; modo = 'cocina'; barras(); dice('Pues otro día.'); },
  jugar() { cierraPanel(); modo = 'mini'; mj.reloj = 0; aviso(320, 300, '¡Ya!', AMAR, 70); barras(); },
  repetir() { cierraPanel(); panelPaso(); ACC.jugar(); },
  siguiente() { partida.notas[partida.i] = mj.final; cierraPanel(); if (++partida.i < partida.r.pasos.length) panelPaso(); else panelFinal(); },
  acabar() { cierraPanel(); const q = partida.quemado; ensucia(); if (q) K.humo = .9; partida = null; aCocina(); dice(q ? '¡Se te ha quemado algo! Abre la ventana, que nos ahumamos.' : 'Y ahora toca recoger: frota las manchas y friega los platos.'); },
  otra() { const id = partida.r.id; ensucia(); partida = null; ACC.empezar(id); }, dejar() { cierraPanel(); partida = null; aCocina(); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; Son.inicia(); Son.toque(); const [a, x] = b.dataset.a.split(':'); ACC[a](x); });

function aCocina() { modo = busca ? 'busca' : 'cocina'; escena = escenaCocina; mj = null; arrastre = null; frota = false; chispas = []; Son.calla(); Son.bucle('motor', K.campana ? .5 : 0); Son.bucle('agua', K.grifo ? .22 : 0); vistaCocina(); barras(); }
function todoListo() { if (!busca) return; partida = { r: busca.receta, i: 0, notas: [], extras: extras(), quemado: false }; busca = null; K.grifo = false; Son.bucle('agua', 0); panelPaso(); }

/* ---------- Barras (arriba y abajo) ---------- */
const ICO = {
  x: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>', pausa: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  son: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 8.500c2 2 2 5 0 7M19.500 6c3.500 3.500 3.500 8.500 0 12"/></svg>', mudo: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5"/></svg>',
  ojo: '<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8zM7.500 8.500h.01"/></svg>',
};
let firma = '';
function pintaBusca() { firma = ''; barras(); } function pideExtras() { firma = ''; }
function barras() {
  const enMini = modo === 'mini' || modo === 'paso' || modo === 'nota' || modo === 'final';
  $('acciones').innerHTML = (enMini ? '' : `<button data-a="nombres" aria-label="Ver qué se puede tocar" title="Ver qué se puede tocar">${ICO.ojo}</button>`) + `<button data-a="sonido" aria-label="${guardado.mudo ? 'Activar' : 'Quitar'} sonido" title="Sonido">${guardado.mudo ? ICO.mudo : ICO.son}</button>` + (enMini ? `<button data-a="pausa" aria-label="Pausa" title="Pausa">${ICO.pausa}</button>` : modo === 'busca' ? '<button class="txt" data-a="cancelar">Dejarlo</button>' : '<button class="txt si" data-a="recetario">Recetario</button>');
  hud.hidden = !enMini; if (enMini && mj) $('titulo').textContent = mj.def.t; $('teclas').hidden = enMini;
  if (enMini) { barraAbajo.hidden = true; firma = ''; return; }
  const ex = extras(), f = modo + (busca ? [...busca.falta] : ex.map(e => +e[2]).join('')); if (f === firma) return; firma = f; barraAbajo.hidden = false;
  if (busca) { barraAbajo.innerHTML = `<div class="ings">${busca.receta.ing.map(n => `<span class="${busca.falta.has(n) ? '' : 'ok'}"><i data-mini="ing:${n}:46"></i>${NOMBRES[n]}</span>`).join('')}</div><button data-a="pista">Pista</button>`; barraAbajo.querySelectorAll('[data-mini]').forEach(e => { const [t, id, w] = e.dataset.mini.split(':'); e.replaceWith(mini(t, id, +w)); }); }
  else { const ver = $('listaExtras')?.classList.contains('ver') ? 'ver' : ''; barraAbajo.innerHTML = `<button class="abre" data-a="extras">Extras ${ex.filter(e => e[2]).length} de 7</button><ul id="listaExtras" class="${ver}">${ex.map(e => `<li class="${e[2] ? 'ok' : ''}" title="${e[3]}"><svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7"/></svg><span>${e[1]}<small>${e[3]}</small></span></li>`).join('')}</ul>`; }
}

new ResizeObserver(() => $('escena').style.setProperty('--ab', barraAbajo.offsetHeight + 'px')).observe(barraAbajo);

/* ---------- Minijuegos ---------- */
function preparaMini(id, p = {}) {
  $('dice').hidden = true; const def = MJ[id], s = id === 'cortar' ? def.s + (p.que.length - 2) * 7 : def.s; chispas = []; Son.calla();
  mj = { id, def, queda: s, total: s, reloj: 0, teclas: {}, robo: false, zarpa: K.gato.lleno || id === 'churrera' || Math.random() < .25 ? null : { en: rnd(4, 8), t: 0 } };
  escena = escenaMini; vistaMini(); mj.inst = def.crea(p); raton_.x = 320; raton_.y = 330; raton_.abajo = false;
}
function vistaMini() { const sup = 74, e = Math.min(V.w / 640, (V.h - sup - 8) / 640); fijaVista(e, (V.w - 640 * e) / 2, sup + (V.h - sup - 640 * e) / 2); }
const ZY = 430, zx = () => V.izq - 150 + Math.sin(clamp(mj.zarpa.t / 3.6, 0, 1) * Math.PI) ** .5 * 215;
function acabaMini() { const q = mj.inst.quemado; mj.final = Math.round(clamp(mj.inst.nota() - (mj.robo ? 6 : 0), 0, 100)); if (q) partida.quemado = true; raton_.abajo = false; Son.calla(); Son.fanfarria(mj.final >= 50); panelNota(mj.final); }
const escenaMini = {
  act(dt) {
    vistaMini(); if (modo !== 'mini' || panelAbierto) return; mj.reloj += dt; mj.queda -= dt; const z = mj.zarpa, k = mj.teclas;
    if (z && !z.fin) { if (mj.reloj > z.en) { if (!z.t) Son.miau(); z.t += dt; if (z.t > 3.6) { z.fin = 1; mj.robo = true; aviso(V.izq + 170, ZY - 50, 'Michi roba un trozo', ROJO, 26); Son.mal(); } } }
    const vx = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), vy = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0);
    if ((vx || vy) && mj.id !== 'voltear') { const dx = vx * dt * 380, dy = vy * dt * 380; raton_.x = clamp(raton_.x + dx, 0, 640); raton_.y = clamp(raton_.y + dy, 0, 640); raton_.fino = true; mj.inst.mueve(raton_.x, raton_.y, dx, dy); }
    mj.inst.act(dt); if (mj.queda <= 0 || mj.inst.fin) { mj.queda = Math.max(0, mj.queda); acabaMini(); }
    const t = $('tiempo'); t.style.width = `${clamp(mj.queda / mj.total, 0, 1) * 100}%`; t.className = mj.queda < 5 ? 'poco' : '';
  },
  dib() { mj.inst.dib(); const z = mj.zarpa; if (z && z.t && !z.fin) { const x = zx(); tubo(P(`M${V.izq - 260} ${ZY + 30}L${x} ${ZY}`), '#54406b', 58, 6); forma('#fff', el(x + 10, ZY, 40, 36), { l: 6 }); linea(P(`M${x + 34} ${ZY - 14}h14M${x + 38} ${ZY}h14M${x + 34} ${ZY + 14}h14`), TINTA, 4); etiqueta('¡Fuera, Michi!', Math.max(V.izq + 92, x), ZY - 62); } pintaChispas(); },
  echa() { mj.zarpa.fin = 1; Son.miau(); estalla(V.izq + 60, ZY, 8, { tipo: 'estrella', color: AMAR, r: 11 }); aviso(V.izq + 120, ZY, '¡Zape!', VERDE_OK); },
  baja(x, y) { if (modo !== 'mini') return; const z = mj.zarpa; if (z && z.t && !z.fin && dist(x, y, zx(), ZY) < 80) { this.echa(); return; } mj.inst.baja(x, y); },
  mueve(x, y, dx, dy) { if (modo === 'mini') mj.inst.mueve(x, y, dx, dy); }, sube(x, y) { if (modo === 'mini') mj.inst.sube(x, y); },
};

/* ---------- Entrada ---------- */
function punto(e) { const r = lienzo.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; raton_.px = px; return [(px - V.ox) / V.esc, (py - V.oy) / V.esc]; }
let dedo = null;
lienzo.addEventListener('pointerdown', e => { if (dedo != null || panelAbierto || e.button) return; e.preventDefault(); Son.inicia(); dedo = e.pointerId; try { lienzo.setPointerCapture(dedo); } catch { /* puntero sintético */ } raton_.fino = e.pointerType === 'mouse'; const [x, y] = punto(e); Object.assign(raton_, { x, y, abajo: true }); escena.baja(x, y); });
lienzo.addEventListener('pointermove', e => { if (panelAbierto || (dedo != null && e.pointerId !== dedo)) return; for (const c of (e.getCoalescedEvents?.() || []).length ? e.getCoalescedEvents() : [e]) { const [x, y] = punto(c), dx = x - raton_.x, dy = y - raton_.y; raton_.fino = e.pointerType === 'mouse'; raton_.x = x; raton_.y = y; escena.mueve(x, y, dx, dy); } });
const levanta = e => { if (e.pointerId !== dedo) return; dedo = null; const [x, y] = punto(e); raton_.abajo = false; if (!panelAbierto || mj) escena.sube(x, y); };
lienzo.addEventListener('pointerup', levanta); lienzo.addEventListener('pointercancel', levanta); lienzo.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (modo === 'mini') panelAbierto ? cierraPanel() : pausa(); else if (panelAbierto && velo.className === 'libro') cierraPanel(); return; }
  if (panelAbierto) return;
  if (modo === 'mini') { if (e.key === ' ') { e.preventDefault(); if (e.repeat) return; Son.inicia(); raton_.abajo = true; mj.inst.espacio ? mj.inst.espacio(true) : escenaMini.baja(raton_.x, raton_.y); } else if (/^Arrow/.test(e.key)) { e.preventDefault(); if (!e.repeat && mj.inst.tecla?.(e.key) && mj.id !== 'voltear') return; mj.teclas[e.key] = true; } else if (e.key === 'm' && mj.zarpa?.t && !mj.zarpa.fin) escenaMini.echa(); }
  else if (cam.pan && /Arrow(Left|Right)/.test(e.key)) { cam.a = (cam.a ?? cam.x) + (e.key === 'ArrowRight' ? 160 : -160); e.preventDefault(); }
});
addEventListener('keyup', e => { if (!mj) return; delete mj.teclas[e.key]; if (e.key === ' ' && modo === 'mini') { raton_.abajo = false; mj.inst.espacio ? mj.inst.espacio(false) : mj.inst.sube(raton_.x, raton_.y); } });
addEventListener('blur', () => { if (modo === 'mini' && !panelAbierto && mj.reloj > .3) pausa(); });

/* Botones invisibles para recorrer la cocina con el tabulador */
const teclas = $('teclas'); let firmaT = '';
function botonesTeclado() {
  const arts = articulos(), f = arts.map(a => a.n).join() + K.manchas.length + K.platos; if (f !== firmaT && !teclas.contains(document.activeElement) || !firmaT) { firmaT = f; teclas.innerHTML = COSAS.map((c, i) => `<button data-c="${i}">${c.n}</button>`).join('') + arts.map(a => `<button data-i="${a.n}">Coger ${NOMBRES[a.n]}</button>`).join('') + (K.manchas.length ? '<button data-m="1">Limpiar una mancha</button>' : '') + (K.platos ? '<button data-p="1">Fregar platos</button>' : ''); }
  const b = document.activeElement; if (!teclas.contains(b)) return; const z = zonaDe(b); if (z) Object.assign(b.style, { left: z[0] * V.esc + V.ox + 'px', top: z[1] * V.esc + V.oy + 'px', width: z[2] * V.esc + 'px', height: z[3] * V.esc + 'px' });
}
function zonaDe(b) { if (b.dataset.c) return COSAS[b.dataset.c].r(); if (b.dataset.i) { const a = articulos().find(a => a.n === b.dataset.i); return a && [a.x - 34, a.y - 34, 68, 68]; } if (b.dataset.m) { const m = K.manchas[0]; return m && [m.x - 40, m.y - 20, 80, 44]; } return [408, 384, 80, 52]; }
teclas.addEventListener('focusin', e => { const z = zonaDe(e.target); if (z && cam.pan) cam.a = z[0] + z[2] / 2 - (V.der - V.izq) / 2; });
teclas.addEventListener('click', e => { const b = e.target; Son.inicia(); if (b.dataset.c) COSAS[b.dataset.c].toca(); else if (b.dataset.i) { const a = articulos().find(a => a.n === b.dataset.i); if (a) suelta(a.n, a.x, a.y, true); } else { const z = zonaDe(b); if (z) escenaCocina.frotar(z[0] + z[2] / 2, z[1] + z[3] / 2, 100); } firma = ''; });

/* ---------- Bucle ---------- */
function mide() { const r = $('escena').getBoundingClientRect(); V.w = Math.max(1, r.width); V.h = Math.max(1, r.height); V.dpr = Math.min(2, devicePixelRatio || 1); lienzo.width = Math.round(V.w * V.dpr); lienzo.height = Math.round(V.h * V.dpr); claveFondo = ''; cacheSprites.clear(); mj ? vistaMini() : vistaCocina(); }
let nCuadro = 0;
function cuadro(ts) {
  requestAnimationFrame(cuadro); const dt = clamp((ts - ultimo) / 1000, .001, .05); ultimo = ts;
  escena.act(dt); mueveChispas(dt); aplicaVista(); escena.dib();
  if (partida?.fiesta > 0) { partida.fiesta -= dt; if (nCuadro % 3 === 0) chispa({ x: rnd(V.izq, V.der), y: V.arr, r: rnd(6, 11), color: pick(['#e5392f', '#ffe14a', '#fff', '#5b95ea', '#8be04e']), vy: rnd(120, 260), vx: rnd(-40, 40), g: 160, vida: 2.4 }); }
  if (++nCuadro % 12 === 0 && !mj) { barras(); botonesTeclado(); }
}
new ResizeObserver(mide).observe($('escena')); mide();
document.fonts?.load('800 20px Grandstander').then(() => { claveFondo = ''; cacheSprites.clear(); }).catch(() => {});

function arranca(d) {
  if (d?.k) { Object.assign(K, d.k); Object.assign(Kd, d.kd); if (d.run) { const r = RECETAS.find(x => x.id === d.run.id); if (r) { partida = { r, i: d.run.i, notas: d.run.notas, extras: d.run.extras, quemado: d.run.quemado }; panelPaso(); requestAnimationFrame(cuadro); return; } } if (d.busca) { const receta = RECETAS.find(x => x.id === d.busca.id); busca = { receta, falta: new Set(d.busca.falta) }; } aCocina(); }
  else { barras(); portada(); }
  requestAnimationFrame(cuadro);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ k: Object.fromEntries(['noche', 'hora', 'lampara', 'campana', 'albahaca', 'hojas', 'manos', 'humo', 'platos', 'manchas', 'olla', 'cuadro', 'galletas'].map(k => [k, K[k]])), kd: { ...Kd }, run: partida && partida.i < partida.r.pasos.length ? { id: partida.r.id, i: partida.i, notas: partida.notas, extras: partida.extras.map(e => e.slice(0, 4)), quemado: partida.quemado } : null, busca: busca && { id: busca.receta.id, falta: [...busca.falta] } }));
hot?.ready ? hot.ready(arranca) : arranca(hot?.data);
