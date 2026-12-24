'use strict';
/* La cocina: escena de 1500x760 unidades. Casi todo se puede tocar, arrastrar o frotar. */

const K = {
  t: 0, noche: hoy.getHours() < 7 || hoy.getHours() >= 20, hora: hoy.getHours() + hoy.getMinutes() / 60, giro: 0,
  nevera: 0, armario: 0, fregadero: 0, horno: 0, ventana: 0,        // 0 cerrado · 1 abierto (objetivo en Kd)
  lampara: true, grifo: false, tGrifo: 0, campana: false, radio: 0, fuego: [false, false],
  albahaca: 1, hojas: 0, riego: 0, manos: false, humo: 0, platos: 0, manchas: [],
  cuco: 0, cuadro: .16, galletas: 0, tapa: 0, pajaro: 0, utiles: [0, 0, 0, 0], tortita: 0,
  gato: { x: 690, y: 716, a: 690, mimo: 0, lleno: 0, salto: 0 }, raton: 0,
  olla: [], coc: 0, brillo: null, etiquetas: 0, habla: 0,
};
const Kd = { nevera: 0, armario: 0, fregadero: 0, horno: 0, ventana: 0 };
const cam = { x: 190, a: null, ancho: 1500 };
let vuelos = [];
let busca = null;       // { receta, falta:Set } mientras se reúnen ingredientes

const DONDE = {
  nevera: ['huevo', 'gamba', 'pescado', 'leche', 'limon', 'caldo'], armario: ['aceite', 'arroz', 'harina', 'sal', 'azucar', 'azafran', 'chocolate'],
  verduras: ['tomate', 'pimiento', 'pepino', 'patata', 'cebolla'], ajos: ['ajo'], horno: ['pan'],
};
const SITIO = { nevera: 'en la nevera', armario: 'en el armario de arriba', verduras: 'en las cajas de verdura', ajos: 'en la ristra de la pared', horno: 'dentro del horno' };
const lugarDe = n => Object.keys(DONDE).find(k => DONDE[k].includes(n));

/* Qué ingredientes se ven ahora mismo y dónde */
function articulos() {
  const a = [];
  if (K.nevera > .6) DONDE.nevera.forEach((n, i) => a.push({ n, x: 96 + (i % 2) * 76, y: 357 + (i / 2 | 0) * 104, s: .74 }));
  if (K.armario > .6) DONDE.armario.forEach((n, i) => a.push({ n, x: i < 4 ? 1040 + i * 57 : 1056 + (i - 4) * 70, y: i < 4 ? 106 : 193, s: .62 }));
  if (K.horno > .6) a.push({ n: 'pan', x: 860, y: 552, s: .95 });
  DONDE.verduras.forEach((n, i) => a.push({ n, x: i < 3 ? 1326 + i * 54 : 1346 + (i - 3) * 68, y: i < 3 ? 416 : 540, s: i < 3 ? .66 : .78 }));
  a.push({ n: 'ajo', x: 1268, y: 262, s: .55 });
  return a;
}

/* Extras: lo que preparas en la cocina suma puntos al plato */
function extras() {
  return [
    ['manos', 'Manos limpias', K.manos, 'Abre el grifo y espera a la espuma.'],
    ['luz', 'Buena luz', !K.noche || K.lampara, 'De noche, enciende la lámpara.'],
    ['musica', 'Música puesta', K.radio > 0, 'Enciende la radio.'],
    ['aire', 'Aire fresco', (Kd.ventana > 0 || K.campana) && K.humo < .15, 'Abre la ventana o pon la campana.'],
    ['michi', 'Michi contento', K.gato.lleno > 0, 'Dale un pescado de la nevera.'],
    ['hoja', 'Toque de albahaca', K.hojas > 0, 'Riega la maceta y corta una hoja.'],
    ['limpio', 'Todo recogido', !K.manchas.length && !K.platos, 'Frota las manchas y friega los platos.'],
  ];
}

/* ---------- Objetos: zona, nombre y qué pasa al tocarlos ---------- */
const COSAS = [
  { id: 'gato', n: 'Michi · acariciar', r: () => [K.gato.x - 55, K.gato.y - 146, 110, 150], toca() {
    K.gato.mimo = 2.2; Math.random() < .35 ? Son.miau() : Son.ronroneo(); for (let i = 0; i < 6; i++) chispa({ x: K.gato.x + rnd(-40, 40), y: K.gato.y - 120, tipo: 'corazon', color: '#ff5c86', r: rnd(8, 14), vy: -70, vx: rnd(-20, 20), vida: 1.3 });
    dice(K.gato.lleno ? 'Michi está en la gloria. Ni se le ocurre robar comida.' : 'Mucho mimo, pero Michi quiere pescado. Arrástrale uno de la nevera.'); } },
  { id: 'yaya', n: 'La yaya · pedir consejo', r: () => [232, 300, 170, 400], toca() { dice(consejo()); K.saluda = 1.6; } },
  { id: 'olla', n: 'Olla libre · echa lo que quieras', r: () => [775, 345, 100, 86], toca() {
    if (!K.olla.length) dice('Esta olla es para inventar. Arrastra dentro lo que quieras y enciende el fuego.');
    else if (!K.fuego[0]) COSAS.find(c => c.id === 'mando1').toca(); else dice('Déjala, que está haciendo chup-chup.'); } },
  { id: 'sarten', n: 'Sartén · lanzar la tortita', r: () => [885, 385, 100, 46], toca() { if (K.tortita <= 0) { K.tortita = 1; Son.tono(300, .3, { a: 800, vol: .15 }); } } },
  { id: 'mando1', n: 'Fuego de la olla', r: () => [785, 452, 60, 34], toca() { fuego(0); } },
  { id: 'mando2', n: 'Fuego de la sartén', r: () => [878, 452, 60, 34], toca() { fuego(1); } },
  { id: 'horno', n: 'Horno', r: () => [772, 492, 176, 134], toca() { abre('horno'); } },
  { id: 'util0', n: 'Cazo · tocar', r: () => [778, 250, 42, 92], toca() { clang(0); } }, { id: 'util1', n: 'Espátula · tocar', r: () => [822, 250, 42, 92], toca() { clang(1); } },
  { id: 'util2', n: 'Espumadera · tocar', r: () => [866, 250, 42, 92], toca() { clang(2); } }, { id: 'util3', n: 'Batidor · tocar', r: () => [910, 250, 42, 92], toca() { clang(3); } },
  { id: 'campana', n: 'Campana extractora', r: () => [752, 90, 216, 158], toca() { K.campana = !K.campana; Son.puerta(K.campana); Son.inicia(); Son.bucle('motor', K.campana ? .5 : 0); dice(K.campana ? 'Eso, que se lleve los humos.' : 'Qué silencio, por fin.'); } },
  { id: 'radio', n: 'Radio · cambiar emisora', r: () => [1010, 344, 120, 88], toca() {
    Son.inicia(); K.radio = (K.radio + 1) % 4; Son.emisora = K.radio; Son.paso = 0; Son.prox = 0; Son.toque();
    dice(['Radio apagada.', '¡Esta es de las mías! Rumba para cortar con ritmo.', 'Bossa nova. Así se cocina sin prisas.', 'Noche de paz. Se me caen dos lágrimas en la sopa.'][K.radio]); } },
  { id: 'galletas', n: 'Tarro de galletas', r: () => [1160, 340, 80, 92], toca() {
    K.tapa = 1; if (K.galletas >= 4) { Son.mal(); dice('¡Se acabó! Que luego no cenas.'); return; }
    K.galletas++; vuela('galleta', 1200, 370, 318, 420, .8, () => { Son.ruido(.12, 1500, .4); estalla(318, 420, 8, { color: '#dfa253' }); }); Son.plop();
    dice(['', 'Una para la cocinera.', 'Bueno, otra.', 'Que las estoy contando, ¿eh?', 'La última de verdad.'][K.galletas]); } },
  { id: 'fregadero', n: 'Mueble del fregadero', r: () => [416, 468, 188, 160], toca() { abre('fregadero'); if (Kd.fregadero) { K.raton = 1; Son.tono(1700, .1, { a: 2300, vol: .08 }); dice('¡Un ratón! Y se lleva mi manchego.'); } } },
  { id: 'grifo', n: 'Grifo · lavarse las manos', r: () => [470, 330, 90, 102], toca() { K.grifo = !K.grifo; K.tGrifo = 0; Son.inicia(); Son.bucle('agua', K.grifo ? .22 : 0); Son.tono(400, .05, { vol: .1 }); if (K.grifo && K.platos) dice('Con el agua abierta, frota los platos sucios.'); } },
  { id: 'maceta', n: 'Albahaca · regar o cortar', r: () => [585, 176, 66, 92], toca() {
    if (K.albahaca >= 3) { K.albahaca = 1; K.hojas++; Son.corte(); vuela('albahaca', 618, 200, cam.x + V.der - V.izq - 60, V.arr + 110, .9); dice('¡Qué aroma! Esa hoja va de remate en tu próximo plato.'); pideExtras(); }
    else if (!K.riego) { K.riego = 1; } } },
  { id: 'ventana', n: 'Ventana', r: () => [380, 60, 250, 200], toca() {
    Kd.ventana = Kd.ventana ? 0 : 1; Son.puerta(Kd.ventana); if (Kd.ventana) { Son.ruido(1.2, 500, .12); if (!K.noche) K.pajaro = 1; dice(NAVIDAD ? '¡Cierra pronto, que entra la nieve!' : 'Así, que corra el aire.'); } pideExtras(); } },
  { id: 'lampara', n: 'Lámpara', r: () => [638, 0, 110, 150], toca() { K.lampara = !K.lampara; Son.tono(900, .04, { vol: .2, tipo: 'square' }); K.tiron = 1; if (!K.lampara && K.noche) dice('¡Que no veo ni el salero!'); } },
  { id: 'reloj', n: 'Reloj de cuco · día y noche', r: () => [262, 60, 90, 170], toca() { if (K.giro > 0) return; K.cuco = 1; K.giro = 1; Son.cuco(); } },
  { id: 'armario', n: 'Armario', r: () => [1010, 50, 234, 190], toca() { abre('armario'); } },
  { id: 'nevera', n: 'Nevera', r: () => [40, 190, 192, 446], toca() { abre('nevera'); } },
  { id: 'cuadro', n: 'Cuadro torcido', r: () => [1326, 70, 140, 130], toca() { K.cuadro = Math.abs(K.cuadro) > .03 ? 0 : rnd(.1, .22) * pick([-1, 1]); Son.toque(); dice(K.cuadro ? 'Ya lo has torcido otra vez.' : 'Derechito. Ese de la foto es tu abuelo.'); } },
];
const cosa = id => COSAS.find(c => c.id === id);

function abre(k) { Kd[k] = Kd[k] ? 0 : 1; Son.puerta(Kd[k]); if (k === 'horno' && Kd[k]) for (let i = 0; i < 5; i++) chispa({ x: rnd(800, 920), y: 500, tipo: 'humo', color: '#fff', r: 14, vy: -60, vida: 1.2 }); }
function clang(i) { K.utiles[i] = 1; Son.inicia(); Son.metal([523, 587, 659, 784][i]); chispa({ x: 799 + i * 44, y: 250, tipo: 'nota', color: '#ffe14a', r: 11, vy: -60, vx: rnd(-30, 30), vida: 1.1 }); }
function fuego(i) {
  K.fuego[i] = !K.fuego[i]; K.coc = 0; Son.ruido(.25, 900, .3); Son.inicia();
  if (i === 0 && K.fuego[0]) dice(K.olla.length > 1 ? 'A fuego lento, que es como sabe rico.' : K.olla.length ? 'Con un solo ingrediente no hacemos nada. Echa otro.' : 'La olla está vacía, criatura. Échale algo.');
}
function consejo() {
  if (busca) return pista();
  if (K.humo > .3) return '¡Qué humareda! Abre la ventana o pon la campana.';
  if (K.platos || K.manchas.length) return 'Una cocina limpia cocina mejor. Frota esas manchas y friega los platos.';
  const f = extras().filter(e => !e[2]);
  if (f.length && Math.random() < .55) { const e = pick(f); return `¿Quieres más puntos? «${e[1]}»: ${e[3]}`; }
  return pick(['Abre el recetario y elige plato. Yo te voy guiando.', 'En la olla puedes inventar. Hay doce recetas secretas.', 'Toca los utensilios que cuelgan: son un xilófono.', 'Si Michi tiene hambre, meterá la zarpa mientras cocinas.', 'El reloj de cuco cambia el día por la noche.', 'Hay algo viviendo debajo del fregadero. No digas que te lo he dicho.']);
}
function pista() {
  const n = [...busca.falta][0]; if (!n) return '¡Ya está todo!';
  const l = lugarDe(n); K.brillo = { l, t: 3 }; const o = { nevera: 136, armario: 1127, verduras: 1380, ajos: 1268, horno: 860 }[l]; cam.a = o - (V.der - V.izq) / 2;
  return `${NOMBRES[n]}: mira ${SITIO[l]}.`;
}
function vuela(n, x0, y0, x1, y1, dur = .6, fin) { vuelos.push({ n, x0, y0, x1, y1, dur, fin, t: 0 }); }

/* Soltar un ingrediente en algún sitio */
function suelta(n, x, y, toque) {
  if (busca) {
    if (busca.falta.has(n)) { busca.falta.delete(n); Son.bien(); vuela(n, x, y, (V.izq + V.der) / 2, V.aba - 40, .55, () => pintaBusca()); if (!busca.falta.size) setTimeout(todoListo, 900); }
    else { Son.regular(); dice(busca.receta.ing.includes(n) ? `${NOMBRES[n]} ya tenemos.` : `${NOMBRES[n]} no lleva esta receta.`); }
    return;
  }
  const g = K.gato;
  if (dist(x, y, g.x, g.y - 70) < 100 || (toque && n === 'pescado')) {
    if (['pescado', 'gamba', 'leche'].includes(n)) vuela(n, x, y, g.x, g.y - 60, .5, () => { g.lleno = 2; g.mimo = 3; Son.miau(); estalla(g.x, g.y - 80, 10, { tipo: 'corazon', color: '#ff5c86', r: 12, g: -40, v: 90, vida: 1.2 }); dice('Michi se lo ha zampado. Durante dos platos no robará nada.'); pideExtras(); });
    else { Son.miau(); g.a = clamp(g.x + pick([-160, 160]), 480, 1200); dice(`Michi huele ${NOMBRES[n].toLowerCase()} y se va muy digno.`); }
    return;
  }
  if (toque || (x > 750 && x < 900 && y > 270 && y < 450)) {
    if (K.olla.length >= 5) { Son.mal(); dice('Ya no cabe nada más en la olla. Enciende el fuego.'); return; }
    vuela(n, x, y, 825, 360, .5, () => { K.olla.push(n); K.coc = 0; Son.chof(); estalla(825, 350, 7, { color: '#cdeefc', v: 130, sube: 90 }); if (K.olla.length === 1) dice(`${NOMBRES[n]} a la olla. ¿Qué más le echamos?`); });
    return;
  }
  if (x > 232 && x < 402 && y > 300) { dice({ chocolate: '¿Para mí? Qué detalle.', ajo: 'Con esto no se me acerca ni un vampiro.', cebolla: 'No lloro, es la cebolla.', pescado: 'Fresco, fresco. Le brillan los ojos.' }[n] || `Buen ${NOMBRES[n].toLowerCase()}, sí señor. A la olla con ello.`); K.saluda = 1.5; }
  Son.toque(); const o = articulos().find(a => a.n === n); if (o) vuela(n, x, y, o.x, o.y, .35);
}

/* ---------- Recetas secretas de la olla ---------- */
const INVENTOS = [
  ['Arroz con leche', ['arroz', 'leche', 'azucar'], 'Un grano, algo blanco y algo dulce', '#fff3d6'], ['Chocolate a la taza', ['chocolate', 'leche'], 'Lo que pide un churro', '#6b3520'],
  ['Sopa de ajo', ['ajo', 'pan', 'huevo'], 'Pan duro y noche fría', '#e08a3a'], ['Huevos rotos', ['huevo', 'patata'], 'Dos cosas y ganas de mojar', '#ffcf4a'],
  ['Salmorejo', ['tomate', 'pan', 'aceite'], 'Rojo, espeso y cordobés', '#ff7043'], ['Pescado al limón', ['pescado', 'limon'], 'Mar y un chorrito ácido', '#fff09a'],
  ['Arroz a banda', ['arroz', 'pescado', 'caldo'], 'El otro arroz marinero', '#f3b13a'], ['Gambas al ajillo', ['gamba', 'ajo', 'aceite'], 'Cazuelita que chisporrotea', '#e8a02c'],
  ['Patatas a lo pobre', ['patata', 'cebolla', 'pimiento'], 'Tres de la huerta y poco dinero', '#e8c070'], ['Torrijas', ['pan', 'leche', 'huevo'], 'Pan mojado de Semana Santa', '#e0a04c'],
  ['Pisto', ['tomate', 'pimiento', 'cebolla'], 'La huerta entera, despacito', '#e0532f'], ['Crema de limón', ['limon', 'huevo', 'azucar'], 'Amarilla, ácida y golosa', '#ffe96b'],
].map(([n, req, pista, color]) => ({ n, req, pista, color }));
function resuelveOlla() {
  const o = [...new Set(K.olla)], r = INVENTOS.filter(i => i.req.every(q => o.includes(q)) && o.filter(x => !i.req.includes(x) && !['sal', 'aceite'].includes(x)).length <= 1).sort((a, b) => b.req.length - a.req.length)[0];
  if (r) { const nuevo = !guardado.inventos.includes(r.n); if (nuevo) { guardado.inventos.push(r.n); guarda(); } return { nombre: r.n, color: r.color, ings: o, estrellas: 3, nuevo, frase: nuevo ? '¡Has dado con una de mis recetas secretas!' : 'Esta ya te sale de memoria.' }; }
  const choca = o.includes('chocolate') && o.some(x => ['pescado', 'gamba', 'ajo', 'cebolla', 'caldo'].includes(x)) || o.includes('azucar') && o.some(x => ['pescado', 'ajo'].includes(x));
  const [a, b] = o.map(x => NOMBRES[x].toLowerCase()), doble = !b;
  return { nombre: doble ? `${pick(['Montaña', 'Homenaje', 'Exceso'])} de ${a}` : `${pick(choca ? ['Mejunje', 'Disgusto', 'Accidente'] : ['Potaje', 'Guiso', 'Revuelto', 'Caldereta'])} de ${a} con ${b}`, color: COLOR[o[0]], ings: o, estrellas: choca ? 0 : o.length > 2 ? 2 : 1, frase: choca ? pick(['Dame un vaso de agua. Y una silla.', 'Esto no se lo doy ni al ratón.', 'He visto cosas, pero esto…']) : pick(['Raro, pero me he rebañado el plato.', 'Le falta un hervor y le sobra valor.', 'Oye, pues entra bien.']) };
}

/* ---------- Actualización ---------- */
function actCocina(dt) {
  K.t += dt; const g = K.gato;
  for (const k in Kd) K[k] += (Kd[k] - K[k]) * Math.min(1, dt * 11);
  for (const k of ['cuco', 'riego', 'tapa', 'tiron', 'saluda', 'tortita', 'raton']) if (K[k] > 0) K[k] = Math.max(0, K[k] - dt * ({ cuco: .6, riego: .7, tapa: 2, tiron: 3, saluda: 1, tortita: .9, raton: .55 }[k]));
  K.utiles = K.utiles.map(u => Math.max(0, u - dt * .8)); K.habla = Math.max(0, K.habla - dt); K.etiquetas = Math.max(0, K.etiquetas - dt);
  if (K.brillo && (K.brillo.t -= dt) <= 0) K.brillo = null;
  if (K.riego > 0) { if (Math.random() < .6) chispa({ x: 600 + rnd(-6, 20), y: 150, r: 3.5, color: '#4fb3e8', g: 500, vida: .35 }); if (K.riego < .08) { K.riego = 0; K.albahaca++; Son.plop(); dice(K.albahaca >= 3 ? '¡Mira qué hermosa! Ya puedes cortar una hoja.' : 'Un poquito más de agua y estará lista.'); } }
  if (K.giro > 0) { const a = Math.min(K.giro, dt * .5); K.giro -= a; K.hora = (K.hora + a * 12) % 24; if (K.giro <= .5 && !K.girado) { K.girado = true; K.noche = !K.noche; K.pajaro = 0; dice(K.noche ? 'Ya es de noche. ¿Encendemos la lámpara?' : '¡Buenos días! A cocinar.'); } if (K.giro <= 0) K.girado = false; }
  /* grifo */
  if (K.grifo) {
    K.tGrifo += dt; if (Math.random() < .4) chispa({ x: rnd(495, 535), y: 428, r: rnd(3, 6), color: '#dff5ff', vy: -40, vx: rnd(-40, 40), g: 200, vida: .5 });
    if (K.tGrifo > 1.4 && !K.manos) { K.manos = true; Son.bien(); estalla(515, 400, 16, { color: '#fff', g: -30, v: 90, vida: 1.3 }); dice('Manos limpias. Así me gusta.'); pideExtras(); }
    if (K.tGrifo > 14) { K.grifo = false; Son.bucle('agua', 0); dice('¡El agua no es gratis! Ya la cierro yo.'); }
  }
  /* humo */
  if (K.humo > 0) { K.humo = Math.max(0, K.humo - dt * (Kd.ventana * .22 + (K.campana ? .22 : 0) + .004)); if (Math.random() < K.humo * .5) chispa({ x: rnd(700, 1000), y: rnd(150, 380), tipo: 'humo', color: '#6b5a70', r: rnd(20, 50), vy: -30, vx: Kd.ventana ? -120 : rnd(-20, 20), vida: 2 }); if (K.humo === 0) { dice('Por fin se respira.'); pideExtras(); } }
  /* olla */
  if (K.fuego[0] && K.olla.length > 1) { K.coc += dt / 4; if (Math.random() < .25) chispa({ x: rnd(800, 850), y: 340, tipo: 'humo', color: '#fff', r: rnd(8, 16), vy: -70, vida: 1.1 }); if (K.coc >= 1) { const r = resuelveOlla(); K.olla = []; K.coc = 0; K.fuego[0] = false; Son.fanfarria(r.estrellas > 0); panelInvento(r); } }
  Son.bucle('siseo', K.fuego[1] ? .03 : K.fuego[0] && K.olla.length ? .02 : 0);
  if (K.radio && Math.random() < dt * 2.2) chispa({ x: rnd(1030, 1110), y: 335, tipo: 'nota', color: pick(['#e5392f', '#1b4fa8', '#fff']), r: 10, vy: -55, vx: rnd(-25, 25), vida: 1.5 });
  /* michi */
  g.mimo = Math.max(0, g.mimo - dt); if (!g.mimo && Math.random() < dt * .09) g.a = rnd(480, 1180); if (K.raton > .3) g.a = 640;
  if (Math.abs(g.a - g.x) > 6) { g.x += Math.sign(g.a - g.x) * dt * 95; g.salto = Math.abs(Math.sin(K.t * 8)) * 16; } else g.salto *= .8;
  for (const v of vuelos) { v.t += dt / v.dur; if (v.t >= 1 && v.fin) { const f = v.fin; v.fin = null; f(); } } vuelos = vuelos.filter(v => v.t < 1);
  /* cámara */
  if (cam.a != null) { cam.x += (cam.a - cam.x) * Math.min(1, dt * 6); if (Math.abs(cam.a - cam.x) < 1) cam.a = null; }
  vistaCocina();
}
function vistaCocina() {
  const alto = clamp(1500 * V.h / V.w, 800, 900), e = V.h / alto, vw = V.w / e;
  if (vw >= 1500) cam.x = (1500 - vw) / 2; else { cam.x = clamp(cam.x, 0, 1500 - vw); if (cam.a != null) cam.a = clamp(cam.a, 0, 1500 - vw); }
  cam.pan = vw < 1490; fijaVista(e, -cam.x * e, 26 * e);
}

/* ---------- Dibujo ---------- */
const VERDE = '#17707a';
let fondoK = null, claveFondo = '';
function pintaFondoFijo() {
  mancha('#ffc83d', rr(-700, -200, 2900, 900, 0)); for (let x = -700; x < 2200; x += 60) mancha('#ffd158', rr(x, -200, 30, 500, 0));
  forma('#fff', rr(-700, 278, 2900, 14, 0), { s: 0 });
  for (let x = -14; x < 55; x++) for (let j = 0; j < 3; j++) {
    const X = x * 46, Y = 292 + j * 46; mancha('#fff', rr(X, Y, 46, 46, 0));
    ctx.save(); ctx.beginPath(); ctx.rect(X, Y, 46, 46); ctx.clip();
    for (const [a, b] of [[0, 0], [46, 0], [0, 46], [46, 46]]) { mancha('#1b4fa8', el(X + a, Y + b, 17)); mancha('#fff', el(X + a, Y + b, 10)); mancha('#e5392f', el(X + a, Y + b, 4.5)); }
    mancha((x + j) % 2 ? '#1b4fa8' : '#3f86dd', poli([X + 23, Y + 10], [X + 36, Y + 23], [X + 23, Y + 36], [X + 10, Y + 23])); mancha('#ffc83d', el(X + 23, Y + 23, 5)); ctx.restore();
    linea(rr(X, Y, 46, 46, 0), '#cfdcef', 1.5);
  }
  /* suelo */
  mancha('#d9653f', rr(-700, 640, 2900, 500, 0));
  let y = 640; for (let f = 0; f < 6; f++) { const h = 26 + f * 13, a = 1 + f * .16, b = 1 + (f + 1) * .16; for (let i = -16; i < 16; i++) if ((i + f) % 2 === 0) mancha('#ee8a5c', poli([750 + i * 74 * a, y], [750 + (i + 1) * 74 * a, y], [750 + (i + 1) * 74 * b, y + h], [750 + i * 74 * b, y + h])); y += h; }
  mancha('rgba(70,10,50,.18)', rr(-700, 640, 2900, 16, 0));
  /* muebles bajos y encimera */
  for (const [x, w] of [[240, 176], [604, 156], [960, 150], [1110, 150]]) { forma(VERDE, rr(x, 446, w, 186, 4)); forma('#1f8a94', rr(x + 14, 470, w - 28, 142, 8), { s: .1 }); forma('#ffc83d', el(x + w - 32, 500, 7), { l: 3, s: 0 }); }
  mancha('#0e4a52', rr(240, 630, 1020, 14, 0));
  forma('#fdebc8', rr(232, 430, 530, 22, 6)); forma('#fdebc8', rr(958, 430, 308, 22, 6));
  /* alfombra y cuenco */
  forma('#1b4fa8', el(700, 712, 190, 30)); linea(el(700, 712, 168, 24), '#ffc83d', 5);
  forma('#e5392f', P('M930 712L1010 712L1000 740L940 740Z')); forma('#8f0f22', el(970, 712, 40, 8), { s: 0 }); rotulo('MICHI', 970, 728, 14, '#fff', null);
  /* estantería de verduras */
  forma('#a9662f', rr(1286, 360, 14, 284, 3)); forma('#a9662f', rr(1464, 360, 14, 284, 3));
}
function caja(y, h) { forma('#d99a52', rr(1292, y, 180, h, 4)); linea(P(`M1296 ${y + h / 2}H1468`), '#8a4d1e', 3); for (const x of [1300, 1464]) mancha('#5a2f12', el(x, y + 10, 3)); }

function pintaVentana() {
  ctx.save(); ctx.beginPath(); ctx.rect(384, 60, 246, 200); ctx.clip();
  const n = K.noche, c = ctx.createLinearGradient(0, 60, 0, 260); c.addColorStop(0, n ? '#1b1f5e' : '#4db5f0'); c.addColorStop(1, n ? '#6a4f9e' : '#c9efff'); ctx.fillStyle = c; ctx.fillRect(384, 60, 246, 200);
  if (n) { mancha('#fff6c9', el(560, 100, 22)); mancha('#2a2a70', el(550, 94, 19)); for (let i = 0; i < 22; i++) { ctx.globalAlpha = .5 + .5 * Math.sin(K.t * 2 + i); mancha('#fff', el(390 + i * 53 % 236, 66 + i * 37 % 96, 1.8)); } ctx.globalAlpha = 1; }
  else { mancha('#ffe14a', el(560, 104, 26)); for (let i = 0; i < 3; i++) { const x = 360 + (i * 110 + K.t * 9) % 330; for (const [a, b, r] of [[0, 0, 16], [18, -7, 20], [40, 0, 15]]) mancha('#fff', el(x + a, 92 + i * 22 + b, r, r * .72)); } }
  mancha(n ? '#4a3f86' : '#8ccf9a', P('M384 200C430 150 500 160 540 186C580 160 610 170 640 180V270H384Z')); mancha(n ? '#33306b' : '#58a95e', P('M384 226C440 190 520 214 640 200V270H384Z'));
  for (const [x, y, w] of [[410, 196, 34], [450, 184, 40], [498, 198, 32], [536, 190, 38]]) { mancha(n ? '#8f8ac0' : '#fff', rr(x, y, w, 44, 0)); mancha(n ? '#7b3d63' : '#e5582f', poli([x - 5, y], [x + w / 2, y - 18], [x + w + 5, y])); mancha(n ? '#ffd24a' : '#4b86c9', rr(x + w / 2 - 5, y + 12, 10, 13, 2)); if (NAVIDAD) mancha('#fff', poli([x - 2, y - 3], [x + w / 2, y - 20], [x + w + 2, y - 3], [x + w / 2, y - 12])); }
  if (NAVIDAD) for (let i = 0; i < 34; i++) mancha('#fff', el(384 + (i * 71 + Math.sin(K.t + i) * 14 + K.t * 8) % 246, 60 + (i * 47 + K.t * (26 + i % 5 * 7)) % 200, 1.6 + i % 3));
  ctx.restore();
  const a = K.ventana;
  for (const l of [0, 1]) { const x0 = l ? 630 : 384, x1 = lerp(507, l ? 668 : 346, a), d = a * 16; const p = poli([x0, 60], [x1, 60 - d], [x1, 260 + d], [x0, 260]); ctx.globalAlpha = .22; mancha('#fff', p); ctx.globalAlpha = 1; linea(p, TINTA, 15); linea(p, '#fff', 8); if (a < .5) linea(P(`M${x0} 160L${x1} 160`), '#fff', 6); }
  linea(rr(382, 58, 250, 204, 4), TINTA, 18); linea(rr(382, 58, 250, 204, 4), '#fff', 10);
  const w = Math.sin(K.t * 3) * 7 * a;
  forma('#e5392f', P(`M362 40H452C446 90 ${418 + w} 120 ${392 + w} 134C${386 + w} 170 ${384 + w} 200 ${380 + w} 226L362 226Z`)); forma('#e5392f', P(`M652 40H562C568 90 ${596 + w} 120 ${622 + w} 134C${628 + w} 170 ${630 + w} 176 ${634 + w} 180L652 180Z`));
  tubo(P('M348 40H666'), '#c98644', 9); forma('#c98644', el(346, 40, 9)); forma('#c98644', el(668, 40, 9)); forma('#fff', rr(364, 260, 292, 14, 4));
  if (K.pajaro && a > .5) con(450, 246 + Math.abs(Math.sin(K.t * 5)) * -4, 1, 0, () => { forma('#c98a4a', P('M-18 10C-26-14 6-22 16-4L26-8L22 6C14 18-8 18-18 10Z')); mancha('#fff', el(2, 6, 9, 6)); mancha(TINTA, el(-8, -4, 2.5)); mancha('#ffb52e', poli([-20, -2], [-29, 1], [-19, 4])); });
  /* maceta */
  forma('#d9653f', P('M594 232H642L636 262H600Z')); forma('#ee8a5c', rr(590, 226, 56, 11, 4)); const m = K.albahaca;
  for (let i = 0; i < 2 + m * 2; i++) pon('albahaca', 618 + (i % 3 - 1) * 15, 222 - (i / 2 | 0) * 9 - m * 3, .3 + m * .07, (i % 3 - 1) * .7 + Math.sin(K.t * 1.6 + i) * .05);
  if (K.riego) con(574, 138, 1, .5 * Math.sin(K.riego * Math.PI), () => { tubo(P('M-34-6C-54-10-50 24-30 20'), '#1f9aa0', 6); forma('#1f9aa0', P('M-34-14H4L10 26H-36Z')); forma('#1f9aa0', P('M6 10L32-14L38-8L8 24Z')); });
}
function pintaNevera() {
  const a = K.nevera; sombraSuelo(140, 642, 116, 12);
  forma('#58c4b8', rr(40, 190, 192, 446, 22)); forma('#eafaf6', rr(56, 316, 160, 306, 10), { s: .12 });
  if (a > .05) for (const y of [398, 502, 606]) forma('#bfe3dd', rr(56, y, 160, 8, 2), { l: 3, s: 0 });
  forma('#6fd6ca', rr(40, 190, 192, 112, 20)); tubo(P('M206 226V272'), '#fff', 7); forma('#fff', rr(66, 216, 76, 44, 4), { l: 3, s: 0 }); mancha('#ff8f6b', el(88, 240, 10)); mancha('#1b4fa8', poli([104, 250], [118, 226], [132, 250])); forma('#e5392f', el(104, 216, 6), { l: 2.5, s: 0 });
}
function puertaNevera() {
  const a = K.nevera, x = lerp(40, 262, a), d = a * 14;
  if (a < .98 || true) { const p = P(`M232 308L${x + 8 * (1 - a)} ${308 - d}Q${x} ${308 - d} ${x} ${316 - d}L${x} ${626 + d}Q${x} ${634 + d} ${x + 8 * (1 - a)} ${634 + d}L232 636Z`); forma(a > .5 ? '#d9f3ee' : '#6fd6ca', p); }
  if (a < .4) { tubo(P('M206 340V440'), '#fff', 7); con(100, 390, 1, -.08, () => { forma('#ffe14a', rr(-28, -26, 56, 52, 2), { l: 3 }); linea(P('M-18-10H18M-18 2H14M-18 14H8'), '#a8861a', 3); }); }
}
function pintaFregadero() {
  forma('#c9d6e2', rr(418, 428, 184, 26, 8)); forma('#8fa3b5', rr(432, 434, 156, 13, 6), { l: 3, s: 0 });
  tubo(P('M515 430V372C515 340 556 340 556 366V374'), '#dbe6ef', 13); forma('#e5392f', el(515, 366 + (K.grifo ? -4 : 0), 15, 8)); forma('#dbe6ef', rr(500, 420, 30, 12, 3));
  if (K.grifo) { ctx.globalAlpha = .85; mancha('#8fd6f7', P(`M549 378H563L${566 + Math.sin(K.t * 20) * 2} 438H${546 + Math.sin(K.t * 17) * 2}Z`)); ctx.globalAlpha = 1; }
  for (let i = 0; i < Math.ceil(K.platos); i++) { forma('#fff', el(448, 424 - i * 12, 38, 9)); mancha('#b9702c', el(440 + i * 5, 422 - i * 12, 13, 3)); }
  const a = K.fregadero; forma(VERDE, rr(416, 452, 188, 180, 4)); forma('#0b3a41', rr(430, 470, 160, 146, 4), { s: 0 });
  if (a > .1) { tubo(P('M515 470V520C515 556 560 540 560 580V616'), '#c9d6e2', 12); if (K.raton > 0) raton(lerp(420, 545, clamp(K.raton * 1.4 - .2, 0, 1)), 598, .8); }
  for (const l of [0, 1]) { const x0 = l ? 590 : 430, x1 = lerp(510, l ? 620 : 400, a), d = a * 10; forma('#1f8a94', poli([x0, 470], [x1, 470 - d], [x1, 616 + d], [x0, 616])); if (a < .5) forma('#ffc83d', el(l ? 524 : 496, 540, 7), { l: 3, s: 0 }); }
}
function llama(x, y, h) { for (let i = -2; i <= 2; i++) { const a = h * (.7 + .3 * Math.sin(K.t * 14 + i * 2)); mancha('#3f86dd', P(`M${x + i * 13 - 6} ${y}Q${x + i * 13} ${y - a * 1.7} ${x + i * 13 + 6} ${y}Z`)); mancha('#ffc83d', P(`M${x + i * 13 - 3} ${y}Q${x + i * 13} ${y - a * .9} ${x + i * 13 + 3} ${y}Z`)); } }
function pintaCocinaGas() {
  forma('#d6dde6', rr(820, -60, 80, 170, 0)); forma('#eef2f7', P('M810 90H910L966 222V244H754V222Z')); forma('#e5392f', rr(750, 226, 220, 20, 6)); if (K.campana) mancha('#ffe98a', rr(800, 246, 120, 5, 2));
  tubo(P('M768 256H952'), '#8fa3b5', 5, 3);
  const pal = [() => { tubo(P('M0 2V48'), '#8fa3b5', 5, 3); forma('#c9d6e2', P('M-16 48H16C16 72-16 72-16 48Z')); }, () => { tubo(P('M0 2V40'), '#c98644', 7, 3); forma('#c9d6e2', rr(-14, 40, 28, 38, 4)); linea(P('M-5 48V68M5 48V68'), TINTA, 3); }, () => { tubo(P('M0 2V44'), '#8fa3b5', 5, 3); forma('#c9d6e2', el(0, 60, 18)); for (const [x, y] of [[-6, 56], [6, 56], [0, 66]]) mancha(TINTA, el(x, y, 2.5)); }, () => { tubo(P('M0 2V34'), '#e5392f', 8, 3); linea(P('M0 34C-20 50-14 78 0 78C14 78 20 50 0 34M0 34V78'), TINTA, 3); }];
  pal.forEach((f, i) => con(799 + i * 44, 256, 1, Math.sin(K.t * 9 + i) * K.utiles[i] * .4, f));
  /* cocina */
  sombraSuelo(860, 642, 116, 10); forma('#e5392f', rr(762, 434, 196, 202, 8)); forma('#3b3340', rr(756, 424, 208, 16, 5));
  if (K.fuego[0]) llama(825, 426, 13); if (K.fuego[1]) llama(928, 426, 13);
  for (const [i, x] of [[0, 815], [1, 908]]) con(x, 468, 1, K.fuego[i] ? 1.4 : 0, () => { forma('#fff', el(0, 0, 13)); linea(P('M0-2V-9'), '#e5392f', 5); });
  const a = K.horno; forma('#3b1a22', rr(782, 500, 156, 116, 6)); if (a > .05) { mancha('#ff8a2a', rr(790, 508, 140, 100, 4)); linea(P('M786 584H934'), '#5a2a2a', 5); }
  if (a < .5) { forma('#ff5a47', rr(778, 494, 164, 126, 8)); forma(K.noche ? '#ffb04a' : '#7a2a2e', rr(800, 530, 120, 70, 8)); pon('pan', 860, 572, .8); ctx.globalAlpha = .3; mancha('#fff', poli([812, 594], [848, 536], [866, 536], [830, 594])); ctx.globalAlpha = 1; tubo(P('M800 512H920'), '#fff', 7); }
  else forma('#ff5a47', poli([778, 614], [942, 614], [958, 646], [762, 646]));
  /* olla y sartén */
  const b = K.fuego[0] && K.olla.length ? Math.sin(K.t * 22) * 1.5 : 0; tubo(P(`M784 ${376 + b}C770 ${376 + b} 770 ${394 + b} 784 ${394 + b}M866 ${376 + b}C880 ${376 + b} 880 ${394 + b} 866 ${394 + b}`), '#1b4fa8', 6);
  K.olla.slice(-4).forEach((n, i) => pon(n, 802 + i * 16, 354 + b - (i % 2) * 5, .42, (i - 1.5) * .3)); forma('#2a6fd0', P(`M784 ${360 + b}H866V${408 + b}C866 ${420 + b} 856 ${422 + b} 850 ${422 + b}H800C794 ${422 + b} 784 ${420 + b} 784 ${408 + b}Z`)); forma('#5b95ea', rr(780, 354 + b, 90, 10, 4), { s: 0 });
  if (K.coc > 0) { mancha(TINTA, rr(780, 326, 90, 14, 7)); mancha('#ffc83d', rr(783, 329, 84 * clamp(K.coc, .06, 1), 8, 4)); }
  const s = K.tortita > 0 ? Math.sin(K.tortita * Math.PI) : 0; con(928, 408 - s * 120, 1, K.tortita * TAU, () => forma('#f3b34a', el(0, 0, 30, 7), { l: 3 }));
  tubo(P('M960 414L1000 406'), '#c98644', 7); forma('#4a4052', P('M888 408H968C966 422 958 424 950 424H906C898 424 890 422 888 408Z'));
}
function pintaArmario() {
  const a = K.armario; forma('#a9662f', rr(1010, 50, 234, 190, 6)); forma('#5f3415', rr(1022, 62, 210, 166, 3), { s: 0 }); forma('#c98644', rr(1022, 138, 210, 9, 0), { l: 3, s: 0 }); return a;
}
function puertasArmario() { const a = K.armario; for (const l of [0, 1]) { const x0 = l ? 1238 : 1016, x1 = lerp(1127, l ? 1284 : 970, a), d = a * 12; forma(VERDE, poli([x0, 56], [x1, 56 - d], [x1, 234 + d], [x0, 234])); if (a < .4) { const m = l ? 1127 : 1016; forma('#1f8a94', rr(m + 14, 74, 83, 142, 8), { s: .1 }); forma('#ffc83d', el(l ? 1141 : 1113, 152, 7), { l: 3, s: 0 }); } } }
function pintaResto() {
  /* reloj de cuco */
  con(306, 60, 1, 0, () => {
    const o = K.cuco > 0 ? Math.sin(clamp(K.cuco, 0, 1) * Math.PI) : 0;
    for (const [x, v] of [[-14, 0], [14, 1]]) { linea(P(`M${x} 96V${140 + Math.sin(K.t * .3 + v * 3) * 10}`), TINTA, 3); con(x, 150 + Math.sin(K.t * .3 + v * 3) * 10, 1, 0, () => forma('#7a4a20', P('M-6-12H6L4 12H-4Z'), { l: 3 })); }
    forma('#a9662f', rr(-34, 14, 68, 84, 5)); forma('#e5392f', P('M-46 24L0-20L46 24L36 32L0-4L-36 32Z')); forma('#3b1a22', el(0, 17, 11, 12), { l: 3, s: 0 });
    if (o > .05) con(0, 18 + o * 4, .5 + o * .8, 0, () => { forma('#ffe14a', el(0, 0, 13)); mancha(TINTA, el(-4, -3, 2)); mancha(TINTA, el(4, -3, 2)); mancha('#e5392f', poli([-4, 2], [4, 2], [0, 9])); });
    forma('#fff', el(0, 62, 26)); for (let i = 0; i < 12; i++) mancha(TINTA, el(Math.sin(i * TAU / 12) * 20, 62 - Math.cos(i * TAU / 12) * 20, i % 3 ? 1.3 : 2.4)); const h = K.hora * TAU / 12, m = K.hora * TAU;
    linea(P(`M0 62L${Math.sin(h) * 11} ${62 - Math.cos(h) * 11}`), TINTA, 5); linea(P(`M0 62L${Math.sin(m) * 18} ${62 - Math.cos(m) * 18}`), '#e5392f', 3);
  });
  /* radio */
  con(1070, 432, 1, K.radio ? Math.sin(K.t * 9) * .012 : 0, () => { linea(P('M34-74L62-112'), TINTA, 4); forma('#ff8f6b', rr(-58, -78, 116, 78, 14)); forma('#fff', el(-24, -36, 26), { s: .1 }); mancha('#8a4030', el(-24, -36, 17 + (K.radio ? Math.sin(K.t * 18) * 1.5 : 0))); forma(K.radio ? '#ffe98a' : '#d8c6a8', rr(10, -66, 38, 20, 3), { l: 3, s: 0 }); linea(P(`M${16 + K.radio * 8}-64V-48`), '#e5392f', 3); con(20, -24, 1, K.radio * 1.5, () => { forma('#fff', el(0, 0, 9), { l: 3 }); linea(P('M0 0V-6'), TINTA, 3); }); forma('#fff', el(42, -24, 7), { l: 3 }); });
  /* tarro */
  for (let i = 0; i < 4 - K.galletas; i++) pon('galleta', 1186 + i % 2 * 26, 414 - (i / 2 | 0) * 24, .5); ctx.globalAlpha = .45; mancha('#dff5ff', rr(1166, 366, 68, 64, 12)); ctx.globalAlpha = 1; linea(rr(1166, 366, 68, 64, 12), TINTA, 4); con(1200, 362 - K.tapa * 26, 1, K.tapa * .4, () => { forma('#e5392f', rr(-32, -8, 64, 14, 5)); forma('#e5392f', el(0, -13, 8)); });
  /* cuadro y ajos */
  con(1396, 76, 1, K.cuadro + Math.sin(K.t * 2) * .004, () => { linea(P('M0 0L-30 22M0 0L30 22'), TINTA, 3); forma('#ffc83d', rr(-60, 20, 120, 100, 4)); forma('#cfe9d6', rr(-46, 34, 92, 72, 2), { l: 3, s: 0 }); forma('#1b4fa8', P('M-28 106C-26 84 26 84 28 106Z'), { l: 3 }); forma('#f3c08c', el(0, 68, 19, 20), { l: 3 }); forma('#3a1c2e', P('M-24 56C-20 40 20 40 24 56L34 58H-34Z'), { l: 0, s: 0 }); linea(P('M-10 78C-4 72 4 72 10 78'), TINTA, 5); mancha(TINTA, el(-7, 66, 2.4)); mancha(TINTA, el(7, 66, 2.4)); });
  linea(P('M1268 92V270'), '#c98644', 6); for (let i = 0; i < 6; i++) pon('ajo', 1268 + (i % 2 ? 12 : -12), 116 + i * 24, .42, i % 2 ? .5 : -.5);
  if (NAVIDAD) { linea(P('M668 6Q840 60 1010 8Q1140 56 1262 8Q1380 54 1500 6M0 6Q130 60 262 10Q310 40 350 16'), '#2d7a3a', 5); for (const [x0, x1] of [[668, 1010], [1010, 1262], [1262, 1500], [0, 262]]) for (let i = 1; i < 8; i++) { const u = i / 8; mancha(['#e5392f', '#3f86dd', '#fff', '#ff8fb0'][(i + (K.t * 2 | 0)) % 4], el(lerp(x0, x1, u), 14 + Math.sin(u * Math.PI) * 25, 6, 8)); } }
}
function pintaCocina() {
  const e = V.esc * V.dpr, x0 = Math.min(0, V.izq), w = Math.max(1500, V.der - V.izq + 4), k = [e.toFixed(3), w | 0].join();
  if (k !== claveFondo) { claveFondo = k; fondoK = enLienzo(w * e, (V.aba - V.arr) * e, () => { ctx.scale(e, e); ctx.translate(-x0, -V.arr); pintaFondoFijo(); }); }
  ctx.drawImage(fondoK, x0, V.arr, w, V.aba - V.arr);
  pintaVentana(); pintaNevera(); pintaFregadero(); pintaCocinaGas(); pintaArmario();
  const a = articulos(), caras = n => arrastre?.n === n;
  forma('#8a4d1e', rr(1292, 446, 180, 8, 2), { s: 0 });
  for (const o of a) if (!caras(o.n) || lugarDe(o.n) === 'verduras') pon(o.n, o.x, o.y + (hover === o ? -5 : 0), o.s * (hover === o ? 1.12 : 1));
  caja(434, 34); caja(566, 46); puertaNevera(); puertasArmario(); pintaResto();
  for (const m of K.manchas) { ctx.globalAlpha = clamp(m.v, .25, 1); mancha(m.c, el(m.x, m.y, 30, 7)); mancha(m.c, el(m.x + 24, m.y + 3, 12, 4)); mancha(m.c, rr(m.x - 12, m.y, 7, 26 * m.v, 4)); ctx.globalAlpha = 1; }
  const mx = clamp((raton_.x - 318) / 500, -1, 1), my = clamp((raton_.y - 400) / 300, -1, 1);
  yaya(318, 704, .98, { t: K.t, animo: K.saluda > 0 ? 'guay' : K.humo > .4 ? 'triste' : 'feliz', mx, my, habla: K.habla > 0 });
  michi(K.gato.x, K.gato.y, 1, { t: K.t, mimo: K.gato.mimo > 0, mira: clamp((raton_.x - K.gato.x) / 300, -1, 1), salto: K.gato.salto });
  /* lámpara y luz */
  con(692, -30, 1, Math.sin(K.t * 6) * (K.tiron || 0) * .1, () => { linea(P('M0 0V100'), TINTA, 5); linea(P(`M30 138V${168 + (K.tiron || 0) * 14}`), TINTA, 3); forma('#fff', el(30, 172 + (K.tiron || 0) * 14, 5), { l: 3, s: 0 }); forma(K.lampara ? '#fff3b0' : '#e9dfc8', el(0, 136, 17)); forma('#e5392f', P('M-54 136C-50 104-22 96 0 96C22 96 50 104 54 136Z')); });
  if (K.noche) {
    const g = K.lampara ? ctx.createRadialGradient(692, 180, 60, 760, 330, 900) : ctx.createRadialGradient(507, 160, 40, 507, 240, 620);
    if (K.lampara) { g.addColorStop(0, 'rgba(255,200,90,.16)'); g.addColorStop(.45, 'rgba(60,20,90,.12)'); g.addColorStop(1, 'rgba(20,14,80,.52)'); } else { g.addColorStop(0, 'rgba(60,60,150,.25)'); g.addColorStop(1, 'rgba(12,10,60,.74)'); }
    ctx.fillStyle = g; ctx.fillRect(V.izq, V.arr, V.der - V.izq, V.aba - V.arr);
  }
  if (K.humo > 0) { ctx.fillStyle = `rgba(90,75,95,${K.humo * .4})`; ctx.fillRect(V.izq, V.arr, V.der - V.izq, V.aba - V.arr); }
  if (K.brillo) { const z = { nevera: cosa('nevera').r(), armario: cosa('armario').r(), horno: cosa('horno').r(), verduras: [1286, 356, 194, 290], ajos: [1236, 84, 66, 210] }[K.brillo.l]; linea(rr(z[0] - 8, z[1] - 8, z[2] + 16, z[3] + 16, 18), '#fff', 7 + Math.sin(K.t * 9) * 4); }
  for (const v of vuelos) { const u = suave(clamp(v.t, 0, 1)); pon(v.n, lerp(v.x0, v.x1, u), lerp(v.y0, v.y1, u) - Math.sin(u * Math.PI) * 120, .8, u * 5); }
  pintaChispas();
  if (arrastre?.n && arrastre.movio) { if (!busca) { linea(rr(768, 340, 114, 90, 16), '#fff', 5 + Math.sin(K.t * 9) * 2); } pon(arrastre.n, raton_.x, raton_.y, 1.05); }
  if (frota) con(raton_.x, raton_.y, 1, Math.sin(K.t * 20) * .1, () => { forma('#ffe14a', rr(-26, -16, 52, 32, 8)); mancha('#4caf50', rr(-26, 6, 52, 10, 4)); });
  if (K.etiquetas > 0) for (const c of COSAS) { if (/util[123]|mando2/.test(c.id)) continue; const r = c.r(); etiqueta(c.n.split(' · ')[0].replace('Cazo', 'Utensilios'), r[0] + r[2] / 2, r[1] + r[3] / 2); }
  else if (hover && !arrastre && !frota && raton_.fino) etiqueta(hover.s ? NOMBRES[hover.n] : hover.n, clamp(raton_.x, V.izq + 130, V.der - 130), raton_.y - 38);
}
function etiqueta(t, x, y) { ctx.font = LETRA(19, 700); const w = ctx.measureText(t).width + 24; forma('#fff', rr(x - w / 2, y - 17, w, 34, 17), { l: 3.5, s: 0 }); rotulo(t, x, y + 1, 19, TINTA, null); }

/* ---------- Entrada ---------- */
let hover = null, arrastre = null, frota = false;
const raton_ = { x: 500, y: 300, abajo: false, fino: false };
const enCaja = (x, y, [a, b, c, d]) => x >= a && x <= a + c && y >= b && y <= b + d;
const articuloEn = (x, y) => articulos().find(a => dist(x, y, a.x, a.y) < 44 * Math.max(a.s, .7));
const cosaEn = (x, y) => COSAS.find(c => enCaja(x, y, c.r()));
const suciedadEn = (x, y) => K.manchas.find(m => dist(x, y, m.x + 8, m.y) < 44) || (K.platos > 0 && enCaja(x, y, [408, 384, 80, 52]) ? 'platos' : null);
const escenaCocina = {
  act: actCocina, dib: pintaCocina,
  baja(x, y) {
    hover = null; if (suciedadEn(x, y)) { frota = true; this.frotar(x, y, 18); return; }
    const it = !(cosa('gato') === cosaEn(x, y)) && articuloEn(x, y); arrastre = it ? { n: it.n, x0: x, y0: y, movio: false } : { c: cosaEn(x, y), x0: x, y0: y, cam: cam.x, movio: false };
  },
  mueve(x, y, dx, dy) {
    if (frota) { this.frotar(x, y, Math.hypot(dx, dy)); return; }
    if (arrastre) {
      const lejos = arrastre.pant != null ? Math.abs(raton_.px - arrastre.pant) : 0; arrastre.pant ??= raton_.px;
      if (arrastre.n) { if (dist(x, y, arrastre.x0, arrastre.y0) > 12) arrastre.movio = true; if (arrastre.movio && cam.pan) { const f = (raton_.px / V.w); if (f > .88) cam.a = cam.x + 90; else if (f < .12) cam.a = cam.x - 90; } }
      else if (lejos > 9 || arrastre.movio) { arrastre.movio = true; if (cam.pan) { cam.a = null; cam.x = arrastre.cam - (raton_.px - arrastre.pant) / V.esc; vistaCocina(); } }
      return;
    }
    hover = suciedadEn(x, y) ? null : (cosaEn(x, y)?.id !== 'gato' && articuloEn(x, y)) || cosaEn(x, y) || null; lienzo.style.cursor = hover || suciedadEn(x, y) ? 'pointer' : cam.pan ? 'grab' : 'default';
  },
  sube(x, y) { frota = false; const a = arrastre; arrastre = null; if (!a) return; if (a.n) suelta(a.n, a.movio ? x : a.x0, a.movio ? y : a.y0, !a.movio); else if (a.c && !a.movio) { a.c.toca(); pideExtras(); } },
  frotar(x, y, d) {
    const s = suciedadEn(x, y); if (!s) return; if (Math.random() < .5) chispa({ x, y, r: rnd(4, 9), color: '#fff', vy: -50, vx: rnd(-60, 60), vida: .5 });
    if (s === 'platos') { if (!K.grifo) { if (!K.avisoGrifo) { K.avisoGrifo = true; setTimeout(() => K.avisoGrifo = false, 3000); dice('Primero abre el grifo.'); } return; } const antes = Math.ceil(K.platos); K.platos = Math.max(0, K.platos - d / 240); K.tGrifo = Math.min(K.tGrifo, 6); if (Math.ceil(K.platos) < antes) { Son.bien(); pideExtras(); } }
    else { s.v -= d / 260; if (s.v <= 0) { K.manchas.splice(K.manchas.indexOf(s), 1); Son.bien(); estalla(s.x, s.y, 6, { tipo: 'estrella', color: '#ffe14a', r: 9 }); if (!K.manchas.length && !K.platos) dice('¡Como los chorros del oro!'); pideExtras(); } }
  },
};
function ensucia() { K.manos = false; K.platos = 3; K.hojas = Math.max(0, K.hojas - 1); K.gato.lleno = Math.max(0, K.gato.lleno - 1); K.galletas = 0; const c = ['#e0532f', '#c98a2c', '#7a4a20']; K.manchas = [[690, 440], [1000, 440], [1140, 440]].map(([x, y], i) => ({ x, y, v: 1, c: c[i] })); }
