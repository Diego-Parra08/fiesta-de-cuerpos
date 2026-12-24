// ============================================================
//  modos/nave.js — LA NAVE A CIEGAS en el móvil
// ------------------------------------------------------------
//  CADA PUESTO VE UNA PANTALLA DISTINTA y tiene sus "deberes":
//    piloto     estrellas, cuadrícula y bordes (¡ningún peligro!)
//    radar      todo el mapa… si mantiene la aguja sintonizada y
//               contesta bien las preguntas (si no, ruido o apagón)
//    artillero  la nave en el centro y los peligros, sin fondo.
//               Al vaciar el cargador: secuencia de botones para recargar
//    escudos    la nave mirando hacia arriba, solo lo muy cercano.
//               Hay que cargar el condensador pulsando a tiempo
//    ingeniero  panel: energía, averías (flechas) y reactor (ventilar)
//    villano    sala de control roja: mirilla y cartas
//    todo       (jugando solo) se ve todo
//  Los modelos, el espacio y las cabinas de metal están en nave3d.js.
//  Como el dibujo es tan distinto, este modo dibuja la pantalla
//  entera (dibujarEspecial) y tiene su propia interpolación.
// ============================================================

import { sonido, vibrar } from '../audio.js';
import { estrella, dibujarAccesorios, fotoCara } from '../personaje.js';
import { dibujarBocadillo } from '../emotes.js';
import * as N3 from '../nave3d.js';

const LINEA = '#1b1b2f';
const NOMBRE_PUESTO = {
  piloto: 'PILOTO', radar: 'RADAR', artillero: 'ARTILLERO', artillero2: 'ARTILLERO TRASERO',
  escudos: 'ESCUDOS', ingeniero: 'INGENIERO', todo: 'TODO (vas solo)', espectador: 'ESPECTADOR', villano: 'VILLANO',
};
const AYUDA = {
  piloto: 'Mueves la nave, pero NO ves los peligros. ¡Haz caso al radar! Él ve las cápsulas.',
  radar: 'Lo ves todo: avisa a gritos. Mantén la aguja en verde (joystick) y contesta A/B/C.',
  artillero: 'Apunta y dispara. Sin balas: pulsa la secuencia de símbolos para recargar.',
  artillero2: 'Torreta trasera: solo cubre la parte de atrás. Recarga con la secuencia.',
  escudos: 'Joystick hacia el lado del golpe (arriba = delante). Pulsa CARGAR cuando el anillo esté en verde.',
  ingeniero: 'Reparte energía (A/B/C), arregla averías con flechas y mantén VENTILAR si el reactor se calienta.',
  todo: 'Joystick: mover. FUEGO: disparar (apunta sola). ESCUDO: burbuja.',
  espectador: 'Has llegado a mitad: en la próxima oleada tendrás puesto.',
  villano: '¡Eres el malo! Mueve la mirilla, elige carta (◀ ▶) y LANZAR. No puedes soltar nada pegado a la nave.',
};
const RADIO_CERCA = 230;   // lo que ven los escudos alrededor de la nave
const LADO_ANG = { delante: 0, der: Math.PI / 2, detras: Math.PI, izq: -Math.PI / 2 };
const NOMBRE_SISTEMA = { motor: 'MOTOR', armas: 'ARMAS', escudos: 'ESCUDOS', radar: 'RADAR' };
const FLECHA = { arriba: '▲', abajo: '▼', izquierda: '◀', derecha: '▶' };
const SIMBOLO = { b: '▲', c: '●', d: '■' };
const COLOR_SIMBOLO = { b: '#ff5a8a', c: '#4cc9f0', d: '#ff9f1c' };

const normAng = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function iniciar(vista) {
  vista.nv = {
    estrellas: Array.from({ length: 220 }, () => ({ x: Math.random() * 2000, y: Math.random() * 2000, p: 0.2 + Math.random() * 0.8, r: Math.random() * 1.8 + 0.4 })),
    particulas: [],
    anuncio: null,
    puestosPrevios: '',
    cartel: null,
    temblor: 0,
    alerta: 0,
    cursor: null,        // mirilla del villano (predicha en el móvil para que responda al momento)
  };
}

// ============================================================
//  Interpolación propia
// ============================================================
export function alEstado(vista, foto) { vista.tiempoRestante = null; pintarMejoras(vista, foto); }
// las mejoras entre oleadas: tres cartas para votar (el villano, las suyas)
function pintarMejoras(vista, f) {
  let d = document.getElementById('nave-mejoras'); const J = f && f.mj; if (!J) { if (d) d.remove(); return; } const I = vista.init, vil = f.vi && f.vi.id === vista.miId, lista = vil ? J.vi : J.op, C = vil ? I.mejorasV : I.mejoras, mio = vil ? J.vv : J.vo[vista.miId]; if (!C || !lista) return;
  if (!d) { d = document.createElement('div'); d.id = 'nave-mejoras'; document.getElementById('pantalla-juego').appendChild(d); d.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-i]'); e.stopPropagation(); if (!b) return; e.preventDefault(); vista.enviarAccion({ t: 'mejora', i: Number(b.dataset.i) }); sonido.clic(); vibrar(15); }); }
  const firma = JSON.stringify([lista, J.vo, J.vv, mio]); if (d.dataset.f !== firma) { d.dataset.f = firma; const caras = (i) => (vil ? '' : Object.entries(J.vo).filter(([, v]) => v === i).map(([id]) => `<i style="background:${(vista.jugadoresSala.get(id) || {}).color || '#ccc'}"></i>`).join('')); d.innerHTML = `<h3>${vil ? '😈 Tu mejora de villano' : '🔧 Votad una mejora para la nave'} <b></b></h3><div class="nm-l">${lista.map((k, i) => `<button data-i="${i}" class="${mio === i ? 'sel' : ''}"><span>${C[k].ic}</span><b>${C[k].nombre}</b><small>${C[k].desc}</small><em>${caras(i)}</em></button>`).join('')}</div>`; } d.querySelector('h3 b').textContent = J.t;
}   // el tiempo ya sale en la barra de la oleada

function interpolar(vista) {
  const f = vista.fotos;
  if (!f.length) return null;
  const t = vista.tiempoDibujo();
  let i = f.length - 1;
  while (i > 0 && f[i - 1].t > t) i--;
  const B = f[i], A = i > 0 ? f[i - 1] : B;
  const al = A === B ? 1 : Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t)));
  const lista = (la, lb, angulos = []) => {
    const m = new Map((la || []).map((o) => [o.id, o]));
    return (lb || []).map((o) => {
      const a = m.get(o.id) || o;
      const r = { ...o, x: a.x + (o.x - a.x) * al, y: a.y + (o.y - a.y) * al };
      for (const k of angulos) r[k] = a[k] + normAng(o[k] - a[k]) * al;
      return r;
    });
  };
  const naves = lista(A.naves, B.naves, ['ang']).map((n) => {
    const a = (A.naves || []).find((x) => x.id === n.id) || n;
    return { ...n, tor: n.tor.map((ang, k) => a.tor[k] + normAng(ang - a.tor[k]) * al) };
  });
  let jefe = B.jefe;
  if (jefe && A.jefe) jefe = { ...jefe, x: A.jefe.x + (jefe.x - A.jefe.x) * al, y: A.jefe.y + (jefe.y - A.jefe.y) * al, a: (A.jefe.a || 0) + normAng((jefe.a || 0) - (A.jefe.a || 0)) * al, giro: A.jefe.giro + (jefe.giro - A.jefe.giro) * al, co: jefe.co && A.jefe.co ? jefe.co.map((s, i) => [A.jefe.co[i][0] + (s[0] - A.jefe.co[i][0]) * al, A.jefe.co[i][1] + (s[1] - A.jefe.co[i][1]) * al]) : jefe.co };
  return { naves, as: lista(A.as, B.as, ['rot']), en: lista(A.en, B.en, ['ang']), ba: lista(A.ba, B.ba),
    ca: B.ca || [], zo: B.zo || [], jefe, foto: B };
}

function misPuestos(vista, e) {
  if (e.foto.vi && e.foto.vi.id === vista.miId) return { nave: null, puestos: ['villano'] };
  for (const n of e.naves) if (n.pu[vista.miId]) return { nave: n, puestos: n.pu[vista.miId] };
  return { nave: e.naves[0], puestos: ['espectador'] };
}

// La nave más reciente (sin interpolar) para los minijuegos: así responden al momento
function naveAhora(vista, nave) {
  const f = vista.ultimaFoto;
  return (f && nave && f.naves.find((n) => n.id === nave.id)) || nave;
}

// ============================================================
//  Dibujo principal
// ============================================================
export function dibujarEspecial(ctx, vista, _estado, dt, W, H) {
  const nv = vista.nv;
  const e = interpolar(vista);
  ctx.fillStyle = '#05050f'; ctx.fillRect(0, 0, W, H);
  N3.calentar();
  if (!e) return true;
  const { nave, puestos } = misPuestos(vista, e);
  const p = new Set(puestos);
  vista.nvPuestos = puestos;
  vista.nvNave = nave;

  const clave = puestos.join('+');
  if (clave !== nv.puestosPrevios) { nv.puestosPrevios = clave; nv.cartel = { t0: performance.now(), puestos }; }

  ctx.save();
  if (nv.temblor > 0) {
    ctx.translate((Math.random() - 0.5) * nv.temblor, (Math.random() - 0.5) * nv.temblor);
    nv.temblor = Math.max(0, nv.temblor - dt * 40);
  }

  if (p.has('villano')) vistaVillano(ctx, vista, e, W, H, dt);
  else if (p.has('todo')) {
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: true, bordes: true, peligros: true, propias: true, capsulas: true, zoom: escalaVista(W, H, 1) });
    cabinaPiloto(ctx, vista, nave, W, H);
  } else if (p.has('radar') || p.has('espectador')) {
    vistaRadar(ctx, vista, e, nave, W, H, dt, p.has('artillero'), puestos.length === 1 && p.has('radar'));
  } else if (p.has('piloto')) {
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: true, bordes: true, peligros: p.has('escudos') ? 'cerca' : false, propias: false, zoom: escalaVista(W, H, 1.1) });
    cabinaPiloto(ctx, vista, nave, W, H);
    if (nave && nave.hk) hackeado(ctx, W, H);
  } else if (p.has('artillero') || p.has('artillero2')) {
    const k = p.has('artillero2') ? 1 : 0;
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: false, bordes: false, peligros: true, propias: true, zoom: escalaVista(W, H, 0.85), torreta: k });
    panelArtillero(ctx, naveAhora(vista, nave), k, W, H);
  } else if (p.has('escudos')) {
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: false, bordes: false, peligros: 'cerca', propias: false, rotar: true, zoom: (Math.min(W, H) * 0.36) / RADIO_CERCA });
    panelEscudos(ctx, naveAhora(vista, nave), W, H);
  } else if (p.has('ingeniero')) {
    vistaIngeniero(ctx, vista, e, naveAhora(vista, nave), W, H);
  }
  ctx.restore();

  dibujarRotulos(ctx, vista, e, nave, puestos, W, H);
  dibujarEmotes(ctx, vista, W, H);
  return true;
}

// Emotes en la nave: cada uno ve una pantalla distinta, así que los bocadillos
// salen en fila abajo en el centro, con el nombre de quien lo hace.
function dibujarEmotes(ctx, vista, W, H) {
  const activos = [];
  for (const [id] of vista.jugadoresSala) {
    const em = vista.emoteDe(id);
    if (em) activos.push({ id, em });
  }
  activos.forEach((a, k) => {
    const x = W / 2 + (k - (activos.length - 1) / 2) * 78;
    const nombre = vista.jugadoresSala.get(a.id)?.nombre || '';
    dibujarBocadillo(ctx, x, H - 8, a.em.id, a.em.edad, nombre, 0.95);
  });
}

function escalaVista(W, H, zoom) { return (Math.min(W, H * 1.8) / 1100) * zoom; }

function hackeado(ctx, W, H) {
  const t = performance.now() / 1000;
  ctx.fillStyle = `rgba(180,0,255,${0.12 + Math.sin(t * 10) * 0.05})`; ctx.fillRect(0, 0, W, H);
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 7; ctx.strokeStyle = LINEA;
  ctx.strokeText('¡CONTROLES HACKEADOS! (van al revés)', W / 2, H * 0.3);
  ctx.fillStyle = '#e0aaff'; ctx.fillText('¡CONTROLES HACKEADOS! (van al revés)', W / 2, H * 0.3);
}

// ============================================================
//  Vista "en el espacio" (piloto, artillero, escudos, todo)
// ============================================================
function vistaMundo(ctx, vista, e, nave, W, H, dt, op) {
  const nv = vista.nv;
  const t = performance.now() / 1000;
  const centro = { x: nave.x, y: nave.y };
  const z = op.zoom;
  const ancho = vista.mapa.ancho, alto = vista.mapa.alto;
  const cx = W / 2, cy = H / 2 + (op.rotar ? 16 : 0);

  if (op.fondo) N3.espacio(ctx, centro, vista.mapa, W, H, z, t);
  else if (op.rotar) { // holograma azul
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(20, H * 0.55)); g.addColorStop(0, '#0f4a7a'); g.addColorStop(1, '#04101f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(110,220,255,0.22)'; ctx.lineWidth = 1.2; for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.arc(cx, cy, RADIO_CERCA * z * k / 4, 0, 7); ctx.stroke(); } for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W); ctx.stroke(); }
  } else miraArtillero(ctx, W, H, t);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(z, z);
  if (op.rotar) ctx.rotate(-nave.ang - Math.PI / 2);
  ctx.translate(-centro.x, -centro.y);

  if (op.bordes) barrera(ctx, ancho, alto, t);

  const visible = (o, r = 0) => op.peligros === true || (op.peligros === 'cerca' && Math.hypot(o.x - centro.x, o.y - centro.y) < RADIO_CERCA + r);
  if (op.peligros) {
    for (const zo of e.zo) if (zo.tp === 'agujero' && visible(zo, zo.r)) dibujarAgujero(ctx, zo, t);
    for (const a of e.as) if (visible(a, a.r)) dibujarAsteroide(ctx, a);
    if (e.jefe && visible(e.jefe, 120)) dibujarJefe(ctx, e.jefe, t);
    for (const en of e.en) if (visible(en, 30)) dibujarEnemigo(ctx, en, t);
    for (const b of e.ba) if (!b.de && visible(b)) dibujarBala(ctx, b, false);
  }
  if (op.capsulas) for (const c of e.ca) dibujarCapsula(ctx, c, t);
  if (op.propias) for (const b of e.ba) if (b.de) dibujarBala(ctx, b, true);
  for (const n of e.naves) dibujarNave(ctx, vista, n, t, { apunte: op.torreta !== undefined && n === nave ? op.torreta : null });
  dibujarParticulas(ctx, nv, dt);
  ctx.restore();

  if (op.peligros === 'cerca' && !op.rotar) { // piloto con escudos: solo ve de cerca (el resto, en penumbra)
    const r = RADIO_CERCA * z;
    ctx.strokeStyle = 'rgba(110,220,255,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([8, 10]); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    const g = ctx.createRadialGradient(cx, cy, Math.max(1, r * 0.95), cx, cy, Math.max(2, r * 1.5));
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(5,5,15,0.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}
// barrera de energía en los límites del sector
function barrera(ctx, ancho, alto, t) {
  ctx.strokeStyle = 'rgba(140,180,255,0.07)'; ctx.lineWidth = 2;
  for (let x = 400; x < ancho; x += 400) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, alto); ctx.stroke(); }
  for (let y = 400; y < alto; y += 400) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ancho, y); ctx.stroke(); }
  const lat = 0.75 + Math.sin(t * 3) * 0.2; for (const [w, c] of [[70, `rgba(255,190,60,${0.1 * lat})`], [34, `rgba(255,190,60,${0.22 * lat})`], [12, '#ffc940'], [4, '#fff6d8']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.strokeRect(0, 0, ancho, alto); }
  ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 12; ctx.setLineDash([26, 60]); ctx.lineDashOffset = -t * 40; ctx.strokeRect(0, 0, ancho, alto); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  for (let k = 0; k < 24; k++) { const f = k / 24 * 2 * (ancho + alto), [x, y] = f < ancho ? [f, 0] : f < ancho + alto ? [ancho, f - ancho] : f < 2 * ancho + alto ? [2 * ancho + alto - f, alto] : [0, 2 * (ancho + alto) - f]; N3.halo(ctx, x, y, 46, '#ffc940', 0.5 + 0.4 * Math.sin(t * 5 + k)); }
}
// fondo del artillero: casi a oscuras, con la retícula de tiro
function miraArtillero(ctx, W, H, t) {
  const cx = W / 2, cy = H / 2, g = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(30, W * 0.6)); g.addColorStop(0, '#2a1a3d'); g.addColorStop(0.6, '#140b22'); g.addColorStop(1, '#07040d'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let k = 0; k < 60; k++) { ctx.fillStyle = `rgba(255,255,255,${0.12 + 0.12 * Math.sin(t * 2 + k)})`; ctx.fillRect((k * 379.7) % W, (k * 211.3) % H, 1.3, 1.3); }
  ctx.strokeStyle = 'rgba(255,181,46,0.16)'; ctx.lineWidth = 1.2; for (const r of [0.2, 0.36, 0.52, 0.72]) { ctx.beginPath(); ctx.arc(cx, cy, H * r, 0, 7); ctx.stroke(); }
  for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2, r0 = H * 0.36, l = k % 6 ? 5 : 12; ctx.strokeStyle = k % 6 ? 'rgba(255,181,46,0.25)' : 'rgba(255,181,46,0.6)'; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * (r0 + l), cy + Math.sin(a) * (r0 + l)); ctx.stroke(); }
}
// ventana del piloto y su salpicadero
const ventana = (W, H) => ({ x: 12, y: 36, w: W - 24, h: H - 36 - 44, r: 34 });
function cabinaPiloto(ctx, vista, nave, W, H) {
  const v = ventana(W, H), t = performance.now() / 1000; N3.cristal(ctx, v); N3.cabina(ctx, 'piloto', W, H, vista.dpr, [v]); if (!nave) return;
  const y = H - 20, vel = Math.hypot(nave.vx, nave.vy), x0 = W * 0.37;
  ctx.font = 'bold 10px "Trebuchet MS", sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillStyle = '#9fc4ff'; ctx.fillText('VELOCIDAD', x0 - 8, y); N3.tubo(ctx, x0, y - 6, W * 0.13, 12, vel / 420, vel > 320 ? '#ff9f1c' : '#58d3ff');
  // brújula
  const bx = x0 + W * 0.13 + 34; ctx.fillStyle = '#07080e'; ctx.beginPath(); ctx.arc(bx, y, 16, 0, 7); ctx.fill(); ctx.strokeStyle = '#8fb4ff'; ctx.lineWidth = 2; ctx.stroke(); ctx.save(); ctx.translate(bx, y); ctx.rotate(nave.ang); ctx.fillStyle = '#ff5a8a'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-5, -5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5); ctx.fill(); ctx.restore();
  ['motor', 'armas', 'escudos', 'radar'].forEach((sis, k) => { const roto = nave.av.some((a) => a.s === sis); N3.piloto(ctx, bx + 40 + k * 22, y, 5, roto ? '#ff4d6d' : '#2ee68c', !roto || Math.sin(t * 12) > 0); });
}

// ---------- la nave ----------
function dibujarNave(ctx, vista, n, t, op = {}) {
  ctx.save();
  ctx.translate(n.x, n.y);
  const golpe = n.gh < 0.3, vel = Math.hypot(n.vx, n.vy), giro = n.ang + (n.viva ? 0 : t * 2);
  if (n.esc && n.viva) { ctx.save(); ctx.rotate(n.ang); if (n.esc === 'todo') N3.escudo(ctx, 100, 0, Math.PI * 2, t); else N3.escudo(ctx, 100, LADO_ANG[n.esc] - 0.85, LADO_ANG[n.esc] + 0.85, t); ctx.restore(); }
  // fuego de los motores
  if (n.viva) { ctx.save(); ctx.rotate(n.ang); ctx.globalCompositeOperation = 'lighter'; const largo = 14 + Math.min(80, vel / 4.5) + Math.random() * 10; for (const s of [-1, 1]) { N3.halo(ctx, -74, s * 23, 16 + largo * 0.25, '#4fd0ff', 0.8); const g = ctx.createLinearGradient(-70, 0, -70 - largo, 0); g.addColorStop(0, 'rgba(230,250,255,0.95)'); g.addColorStop(0.35, 'rgba(90,200,255,0.75)'); g.addColorStop(1, 'rgba(70,90,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-70, s * 23 - 8); ctx.quadraticCurveTo(-74 - largo * 0.5, s * 23 - 7, -70 - largo, s * 23); ctx.quadraticCurveTo(-74 - largo * 0.5, s * 23 + 7, -70, s * 23 + 8); ctx.fill(); } ctx.restore(); }
  if (n.hk && n.viva) N3.halo(ctx, 0, 0, 120, '#c04dff', 0.5 + Math.sin(t * 18) * 0.3);
  const con3d = N3.cosa(ctx, 'nave', giro);
  if (con3d && golpe) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; N3.cosa(ctx, 'nave', giro); ctx.restore(); }
  ctx.save();
  ctx.rotate(giro);
  if (!con3d) { ctx.fillStyle = '#ff5a8a'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-20, s * 30); ctx.lineTo(-62, s * 62); ctx.lineTo(-44, s * 22); ctx.closePath(); ctx.fill(); ctx.stroke(); } ctx.fillStyle = '#e0e1dd'; ctx.beginPath(); ctx.ellipse(0, 0, 62, 40, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  // ventanillas de cristal con la tripulación dentro (1 fila si sois pocos, 2 si sois más)
  const trip = Object.keys(n.pu || {}), huecos = Math.min(6, Math.max(3, trip.length)), dos = huecos > 3;
  for (let k = 0; k < huecos; k++) {
    const vx = -32 + (dos ? Math.floor(k / 2) : k) * 21, vy = dos ? (k % 2 ? 11.5 : -11.5) : 0, R = dos ? 9.5 : 10;
    ctx.fillStyle = '#5d6b8c'; ctx.beginPath(); ctx.arc(vx, vy, R + 2.4, 0, 7); ctx.fill(); ctx.fillStyle = '#dfe7f5'; ctx.beginPath(); ctx.arc(vx - 0.6, vy - 0.6, R + 1.2, 0, 7); ctx.fill(); ctx.fillStyle = '#12244a'; ctx.beginPath(); ctx.arc(vx, vy, R, 0, 7); ctx.fill();
    const id = trip[k];
    if (id) {
      const jug = vista.jugadoresSala.get(id), zar = (golpe ? 5 : 1.1) * Math.sin(t * (golpe ? 40 : 6) + k * 2);
      ctx.save(); ctx.beginPath(); ctx.arc(vx, vy, R - 0.5, 0, 7); ctx.clip(); ctx.translate(vx, vy); ctx.rotate(Math.PI / 2); ctx.translate(zar, 1);
      const foto = fotoCara(jug?.quien);
      if (foto) ctx.drawImage(foto, -R, -R, R * 2, R * 2);
      else { ctx.fillStyle = jug?.color || '#fff'; ctx.beginPath(); ctx.arc(0, 1, R * 0.75, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-3, 0, 2.2, 0, 7); ctx.arc(3, 0, 2.2, 0, 7); ctx.fill(); ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(-3, 0, 1, 0, 7); ctx.arc(3, 0, 1, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(vx + R * 0.35, vy - R * 0.4, R * 0.42, R * 0.2, 0.7, 0, 7); ctx.fill();
  }
  dibujarCaraNave(ctx, n, t);
  if (n.casco < 40 && n.viva) for (let k = 0; k < 5; k++) { const f = (t * 1.3 + k / 5) % 1; ctx.fillStyle = `rgba(60,60,70,${0.55 - f * 0.55})`; ctx.beginPath(); ctx.arc(-24 - f * 90, 12 + Math.sin(k + t) * 9, 7 + f * 20, 0, 7); ctx.fill(); if (f < 0.25) N3.halo(ctx, -22 - f * 40, 12, 20, '#ff9a2f', 0.8); }
  ctx.restore();
  if (n.viva) {
    n.tor.forEach((ang, k) => {
      if (k === 1 && !Object.values(n.pu || {}).some((p) => p.includes('artillero2'))) return;
      const a = Math.cos(n.ang), b = Math.sin(n.ang), d = k ? -50 : 14;        // la de atrás, en la cola
      ctx.save(); ctx.translate(a * d, b * d); ctx.rotate(ang);
      if (op.apunte === k) { const g = ctx.createLinearGradient(50, 0, 900, 0); g.addColorStop(0, 'rgba(255,90,60,0.9)'); g.addColorStop(1, 'rgba(255,90,60,0)'); ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -t * 90; ctx.beginPath(); ctx.moveTo(54, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
      const c = k ? ['#1f8f4a', '#7dffa8', '#38c46f'] : ['#b57a08', '#fff0a8', '#ffc62e'], g = ctx.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, c[2]); g.addColorStop(0.35, c[1]); g.addColorStop(1, c[0]); ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
      ctx.fillStyle = g; for (const s of [-4.5, 4.5]) { ctx.beginPath(); ctx.roundRect(4, s - 3, 42, 6, 2); ctx.fill(); ctx.stroke(); } ctx.fillStyle = '#23283d'; for (const s of [-4.5, 4.5]) ctx.fillRect(42, s - 3.6, 7, 7.2);
      const q = ctx.createRadialGradient(-4, -5, 1, 0, 0, 14); q.addColorStop(0, c[1]); q.addColorStop(0.5, c[2]); q.addColorStop(1, c[0]); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    });
  }
  N3.tubo(ctx, -46, -108, 92, 9, n.casco / 100, n.casco > 50 ? '#5fe08a' : n.casco > 25 ? '#ffd23f' : '#ff4d6d');
  ctx.restore();
}

function dibujarCaraNave(ctx, n, t) {
  ctx.save();
  ctx.translate(40, 0); ctx.scale(0.86, 0.86);
  ctx.rotate(Math.PI / 2);
  const cara = n.viva ? n.cara : 'muerta';
  for (const s of [-1, 1]) {
    const r = cara === 'susto' ? 10 : 8.5;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s * 11, -6, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = LINEA;
    if (cara === 'muerta') {
      ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(s * 11 - 5, -11); ctx.lineTo(s * 11 + 5, -1); ctx.moveTo(s * 11 + 5, -11); ctx.lineTo(s * 11 - 5, -1); ctx.stroke();
    } else if (cara === 'dolor') {
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s * 11 - 6, -6 + s * 3); ctx.lineTo(s * 11 + 6, -6 - s * 3); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(s * 11 + Math.sin(t * 2) * 2, -6, cara === 'susto' ? 3 : 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.lineWidth = 3; ctx.strokeStyle = LINEA;
  if (cara === 'susto') { ctx.fillStyle = '#5a1020'; ctx.beginPath(); ctx.ellipse(0, 12, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  else if (cara === 'dolor') { ctx.fillStyle = '#fff'; ctx.fillRect(-9, 8, 18, 8); ctx.strokeRect(-9, 8, 18, 8); }
  else if (cara === 'escudo') { ctx.fillStyle = '#5a1020'; ctx.beginPath(); ctx.moveTo(-11, 7); ctx.quadraticCurveTo(0, 24, 11, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (cara === 'muerta') { ctx.beginPath(); ctx.moveTo(-9, 14); ctx.quadraticCurveTo(0, 6, 9, 14); ctx.stroke(); }
  else { ctx.beginPath(); ctx.moveTo(-8, 9); ctx.quadraticCurveTo(0, 17, 8, 9); ctx.stroke(); }
  ctx.restore();
}

function dibujarAsteroide(ctx, a) {
  ctx.save(); ctx.translate(a.x, a.y); if (N3.asteroide(ctx, a)) { ctx.restore(); return; } ctx.rotate(a.rot);
  ctx.fillStyle = '#8d6e63'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath();
  a.fo.forEach((f, k) => { const ang = (k / a.fo.length) * Math.PI * 2; ctx.lineTo(Math.cos(ang) * a.r * f, Math.sin(ang) * a.r * f); });
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6d4c41';
  for (const [x, y, r] of [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.15], [0.1, -0.4, 0.1]]) { ctx.beginPath(); ctx.arc(x * a.r, y * a.r, r * a.r, 0, 7); ctx.fill(); }
  ctx.restore();
}

function dibujarEnemigo(ctx, e, t) {
  ctx.save(); ctx.translate(e.x, e.y); const veces = e.gh ? 3 : 1;
  if (e.tp === 'caza') { ctx.save(); ctx.rotate(e.ang); N3.halo(ctx, -32, 0, 20 + Math.random() * 8, '#ff9a2f', 0.9); ctx.restore(); } else if (e.tp === 'kamikaze') N3.halo(ctx, 0, 0, 46 + Math.sin(t * 14) * 8, '#ff8a1f', 0.55); else if (e.tp === 'torreta') N3.halo(ctx, 0, 0, 54, '#b05cff', 0.4);
  let bien = false;
  for (let k = 0; k < veces; k++) { if (k) ctx.globalCompositeOperation = 'lighter'; bien = N3.cosa(ctx, e.tp === 'mina' || e.tp === 'caza' || e.tp === 'kamikaze' ? e.tp : 'torreta', e.tp === 'kamikaze' ? t * 4 : e.ang); if (bien && e.tp !== 'mina' && e.tp !== 'caza' && e.tp !== 'kamikaze') N3.cosa(ctx, 'canon', e.ang); }
  if (bien && e.tp === 'mina') { const b = Math.max(0, Math.sin(t * 8)); N3.halo(ctx, 0, -8, 12 + b * 26, '#ff3b50', 0.5 + b * 0.5); ctx.fillStyle = b > 0.2 ? '#ffb0b8' : '#7a1020'; ctx.beginPath(); ctx.arc(0, -8, 5, 0, 7); ctx.fill(); }
  ctx.restore(); if (!bien) enemigoSimple(ctx, e, t);
}
function enemigoSimple(ctx, e, t) {
  ctx.save(); ctx.translate(e.x, e.y);
  if (e.gh) ctx.filter = 'brightness(2)';
  ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
  if (e.tp === 'caza') {
    ctx.save(); ctx.rotate(e.ang);
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-22, -24); ctx.lineTo(-12, 0); ctx.lineTo(-22, 24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    caraMala(ctx, 0, 0, 1);
  } else if (e.tp === 'kamikaze') {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    for (let k = 0; k < 16; k++) { const ang = (k / 16) * Math.PI * 2 + t * 4, r = k % 2 ? 18 : 27; ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    caraMala(ctx, 0, 0, 0.8, true);
  } else if (e.tp === 'mina') {
    ctx.fillStyle = '#495057';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); ctx.stroke();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.stroke(); }
    ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff4d6d' : '#550000';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#7b2cbf';
    ctx.beginPath(); ctx.roundRect(-26, -26, 52, 52, 10); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.rotate(e.ang); ctx.fillStyle = '#3c096c'; ctx.fillRect(10, -7, 30, 14); ctx.strokeRect(10, -7, 30, 14); ctx.restore();
    caraMala(ctx, 0, 0, 0.9);
  }
  ctx.restore();
}

function caraMala(ctx, x, y, s, loca = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
  for (const l of [-1, 1]) {
    ctx.beginPath(); ctx.arc(l * 7, -2, loca && l > 0 ? 7 : 5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(l * 7, -1, 2.2, 0, 7); ctx.fill(); ctx.fillStyle = '#fff';
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(l * 12, -10); ctx.lineTo(l * 3, -6); ctx.stroke(); ctx.lineWidth = 2;
  }
  ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(-2, 5); ctx.lineTo(2, 8); ctx.lineTo(6, 5); ctx.stroke();
  ctx.restore();
}

// los jefes nuevos: el ojo (con su rayo), la fortaleza (con escudos) y el gusano
function jefeNuevo(ctx, j, t) {
  const brilla = (id, ang = 0) => { N3.cosa(ctx, id, ang); if (j.gh) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; N3.cosa(ctx, id, ang); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } };
  if (j.tp === 'gusano') { for (let k = (j.co || []).length - 1; k >= 0; k--) { const s = j.co[k], p = k ? j.co[k - 1] : [j.x, j.y]; ctx.save(); ctx.translate(s[0], s[1]); const e = 1 - k * 0.055; ctx.scale(e, e); N3.cosa(ctx, 'gusanoS', Math.atan2(p[1] - s[1], p[0] - s[0])); ctx.restore(); } ctx.save(); ctx.translate(j.x, j.y); if (j.em) N3.halo(ctx, 0, 0, 170, '#ff5a3a', 0.6 + Math.sin(t * 20) * 0.2); brilla('gusanoC', j.a); N3.tubo(ctx, -90, -120, 180, 12, j.v / j.vm, '#ff3b5c'); ctx.restore(); return; }
  if (j.tp === 'ojo' && j.fa) { // el rayo: primero avisa con una línea, luego quema
    ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.a); if (j.fa === 1) { ctx.strokeStyle = `rgba(255,70,110,${0.35 + Math.sin(t * 26) * 0.3})`; ctx.lineWidth = 6 + j.k * 6; ctx.setLineDash([34, 22]); ctx.lineDashOffset = -t * 260; ctx.beginPath(); ctx.moveTo(90, 0); ctx.lineTo(3000, 0); ctx.stroke(); } else { ctx.globalCompositeOperation = 'lighter'; const a = 60 + Math.sin(t * 50) * 8; for (const [w, c] of [[a * 2, 'rgba(255,40,90,0.35)'], [a * 1.2, 'rgba(255,90,140,0.7)'], [a * 0.5, '#fff2f6']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(3000, 0); ctx.stroke(); } } ctx.restore();
  }
  ctx.save(); ctx.translate(j.x, j.y); N3.halo(ctx, 0, 0, 200, j.tp === 'ojo' ? '#ff4a7a' : '#ffb03a', 0.45); brilla(j.tp);
  if (j.tp === 'ojo') { // el globo del ojo mira hacia la nave; medio cerrado cuando no le duele
    const ab = j.fa ? 1 : 0.42, x = Math.cos(j.a) * 26, y = Math.sin(j.a) * 26; ctx.save(); ctx.beginPath(); ctx.ellipse(0, -6, 66, 62 * ab, 0, 0, 7); ctx.fillStyle = '#2a0614'; ctx.fill(); ctx.clip(); ctx.fillStyle = '#fff6f0'; ctx.beginPath(); ctx.arc(0, -6, 60, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(220,40,70,0.5)'; ctx.lineWidth = 2.5; for (let k = 0; k < 9; k++) { const q = k * 0.7; ctx.beginPath(); ctx.moveTo(Math.cos(q) * 58, -6 + Math.sin(q) * 58); ctx.quadraticCurveTo(Math.cos(q + 0.2) * 46, -6 + Math.sin(q + 0.2) * 46, Math.cos(q - 0.1) * 34, -6 + Math.sin(q - 0.1) * 34); ctx.stroke(); } ctx.fillStyle = j.fa ? '#ff3050' : '#ffb52e'; ctx.beginPath(); ctx.arc(x, y - 6, 30, 0, 7); ctx.fill(); ctx.fillStyle = '#12020a'; ctx.beginPath(); ctx.ellipse(x + Math.cos(j.a) * 5, y - 6 + Math.sin(j.a) * 5, 11, 19, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 9, y - 16, 6, 0, 7); ctx.fill(); ctx.restore();
    if (j.fa) { ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe27a'; ctx.strokeStyle = LINEA; ctx.lineWidth = 6; ctx.strokeText('¡AHORA!', 0, 128); ctx.fillText('¡AHORA!', 0, 128); }
  } else for (let k = 0; k < 3; k++) { const a = j.giro + k * Math.PI * 2 / 3; N3.escudo(ctx, 128, a - 0.62, a + 0.62, t + k); }
  N3.tubo(ctx, -100, -150, 200, 13, j.v / j.vm, '#ff3b5c'); ctx.restore();
}
function dibujarJefe(ctx, j, t) {
  if (j.tp && j.tp !== 'nodriza') return jefeNuevo(ctx, j, t);
  ctx.save(); ctx.translate(j.x, j.y + Math.sin(t * 2) * 5); N3.halo(ctx, 0, 40, 190, '#a04dff', 0.55); const bien = N3.cosa(ctx, 'jefe'); if (bien && j.gh) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; N3.cosa(ctx, 'jefe'); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  if (bien) { for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + j.giro; N3.halo(ctx, Math.cos(a) * 118, 22 + Math.sin(a) * 88, 13, k % 2 ? '#ffd23f' : '#ff4d6d', Math.sin(a) > -0.45 ? 1 : 0.35); } N3.tubo(ctx, -110, -140, 220, 13, j.v / j.vm, '#ff3b5c'); }
  ctx.restore(); if (!bien) jefeSimple(ctx, j, t);
}
function jefeSimple(ctx, j, t) {
  ctx.save(); ctx.translate(j.x, j.y);
  if (j.gh) ctx.filter = 'brightness(1.8)';
  ctx.strokeStyle = LINEA; ctx.lineWidth = 6;
  ctx.fillStyle = '#5a189a';
  ctx.beginPath(); ctx.ellipse(0, 10, 130, 55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9d4edd';
  ctx.beginPath(); ctx.ellipse(0, -15, 70, 60, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (let k = 0; k < 10; k++) {
    const ang = (k / 10) * Math.PI * 2 + j.giro;
    ctx.fillStyle = k % 2 ? '#ffd23f' : '#ff4d6d';
    ctx.beginPath(); ctx.arc(Math.cos(ang) * 105, 10 + Math.sin(ang) * 40, 9, 0, 7); ctx.fill();
  }
  caraMala(ctx, 0, -25, 3.2);
  ctx.filter = 'none';
  ctx.fillStyle = LINEA; ctx.fillRect(-120, -110, 240, 18);
  ctx.fillStyle = '#ff4d6d'; ctx.fillRect(-116, -106, 232 * (j.v / j.vm), 10);
  ctx.restore();
}

function dibujarAgujero(ctx, z, t) { N3.agujero(ctx, z, t); }

function dibujarCapsula(ctx, c, t) {
  const casco = c.tp === 'casco'; ctx.save(); ctx.translate(c.x, c.y); N3.halo(ctx, 0, 0, 52 + Math.sin(t * 5) * 8, casco ? '#46e07a' : '#3fc4ff', 0.7); ctx.rotate(Math.sin(t * 2) * 0.3);
  if (!N3.cosa(ctx, casco ? 'capCasco' : 'capEnergia', 0, 1.15)) { ctx.fillStyle = casco ? '#7ae582' : '#4cc9f0'; ctx.beginPath(); ctx.roundRect(-26, -16, 52, 32, 16); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(casco ? '+' : '⚡', 0, 1); }
  ctx.restore();
}

function dibujarBala(ctx, b, propia) { N3.bala(ctx, b, propia); }

function dibujarParticulas(ctx, nv, dt) {
  nv.particulas = nv.particulas.filter((q) => (q.vida -= dt) > 0); if (!nv.particulas.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const q of nv.particulas) {
    if (q.onda) { const f = 1 - q.vida / q.total; ctx.globalAlpha = 1 - f; ctx.strokeStyle = q.color; ctx.lineWidth = 10 * (1 - f) + 1; ctx.beginPath(); ctx.arc(q.x, q.y, q.tam * Math.sqrt(f), 0, 7); ctx.stroke(); if (f < 0.35) N3.halo(ctx, q.x, q.y, q.tam * 0.9, '#fff2c8', (0.35 - f) * 2.8); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96;
    ctx.globalAlpha = Math.min(1, q.vida * 1.5);
    N3.halo(ctx, q.x, q.y, q.tam * 3, q.color, 0.7);
    if (q.estrella) estrella(ctx, q.x, q.y, q.tam * 1.5, q.color);
    else { ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.tam * 0.6, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore(); ctx.globalAlpha = 1;
}

function explosionEn(nv, x, y, n, colores, vel, tam = 6) {
  nv.particulas.push({ onda: true, x, y, vida: 0.45, total: 0.45, tam: 30 + n * 4, color: colores[0] });
  for (let k = 0; k < n; k++) {
    const ang = Math.random() * Math.PI * 2, v = vel * (0.3 + Math.random() * 0.7);
    nv.particulas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, vida: 0.5 + Math.random() * 0.7,
      color: colores[k % colores.length], tam: tam * (0.5 + Math.random()), estrella: k % 5 === 0 });
  }
}

// ---------- minijuego del artillero: munición y recarga ----------
function panelArtillero(ctx, nave, k, W, H) {
  const m = nave.mun && nave.mun[k];
  if (!m) return;
  const t = performance.now() / 1000;
  // la ventana de la torreta y las balas que quedan
  const v = ventana(W, H); N3.cristal(ctx, v); N3.cabina(ctx, 'artillero', W, H, dprDe(ctx), [v]);
  for (let i = 0; i < 12; i++) {
    const x = 16 + i * 15, y = H - 34, on = i < m.m; ctx.globalAlpha = on ? 1 : 0.22; const g = ctx.createLinearGradient(x, 0, x + 10, 0); g.addColorStop(0, '#8a5a10'); g.addColorStop(0.35, '#ffe08a'); g.addColorStop(1, '#a8701a'); ctx.fillStyle = g; ctx.fillRect(x, y + 10, 10, 17); const q = ctx.createLinearGradient(x, 0, x + 10, 0); q.addColorStop(0, '#7a3a24'); q.addColorStop(0.35, '#ffb79a'); q.addColorStop(1, '#8a4028'); ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.quadraticCurveTo(x + 1, y + 2, x + 5, y); ctx.quadraticCurveTo(x + 9, y + 2, x + 10, y + 10); ctx.fill(); ctx.fillStyle = '#5a3a08'; ctx.fillRect(x - 0.5, y + 25, 11, 3); ctx.globalAlpha = 1;
  }
  if (!m.s) return;
  // ¡sin balas! secuencia para recargar
  const bw = Math.min(W * 0.52, 420), bx = W * 0.36 - bw / 2, by = H * 0.27, cx = bx + bw / 2;
  ctx.fillStyle = 'rgba(20,12,6,0.93)'; ctx.strokeStyle = Math.sin(t * 10) > 0 ? '#ff4d6d' : '#ffb52e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(bx, by, bw, 122, 16); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd79a'; ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.fillText('¡SIN BALAS! Pulsa en orden:', cx, by + 24);
  const n = m.s.length;
  m.s.forEach((s, i) => { const x = cx + (i - (n - 1) / 2) * 58, y = by + 78, hecho = i < m.p, z = i === m.p ? 1.12 + Math.sin(t * 10) * 0.05 : 1; tecla(ctx, x, y, 46 * z, hecho ? '#2ee68c' : COLOR_SIMBOLO[s], SIMBOLO[s], hecho ? 0.45 : 1); });
}
// tecla con volumen
function tecla(ctx, x, y, l, color, txt, alfa = 1) { ctx.save(); ctx.globalAlpha *= alfa; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.roundRect(x - l / 2 - 1, y - l / 2 + 3, l + 2, l + 3, l * 0.22); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x - l / 2, y - l / 2, l, l, l * 0.22); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.roundRect(x - l / 2, y + l * 0.3, l, l * 0.2, [0, 0, l * 0.22, l * 0.22]); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.beginPath(); ctx.roundRect(x - l * 0.42, y - l * 0.43, l * 0.84, l * 0.26, l * 0.13); ctx.fill(); ctx.fillStyle = LINEA; ctx.font = `bold ${Math.round(l * 0.5)}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y - 1); ctx.restore(); }
const dprDe = (ctx) => Math.min(3, Math.max(1, Math.round(ctx.getTransform().a * 10) / 10));

// ---------- minijuego de los escudos: el condensador ----------
function panelEscudos(ctx, nave, W, H) {
  const t = performance.now() / 1000, cx = W / 2, cy = H / 2 + 16, R = Math.min(W, H) * 0.375, dial = { cx: Math.max(66, (cx - R) * 0.42), cy: H * 0.5, R: 52 };
  N3.cristal(ctx, { cx, cy, R }, 0.1); ctx.fillStyle = '#06121f'; ctx.beginPath(); ctx.arc(dial.cx, dial.cy, dial.R, 0, 7); ctx.fill();
  // anillo que late: cuando el círculo coincide con el aro verde, ¡pulsa!
  const f = nave.cond, x = dial.cx, y = dial.cy, bien = Math.abs(f - 0.5) < 0.12, radio = 12 + f * 40;       // 0..1, punto perfecto en 0.5
  ctx.lineWidth = 11; ctx.strokeStyle = bien ? '#2ee68c' : 'rgba(46,230,140,0.45)'; ctx.beginPath(); ctx.arc(x, y, 32, 0, 7); ctx.stroke(); if (bien) N3.halo(ctx, x, y, 66, '#2ee68c', 0.7);
  ctx.lineWidth = 5; ctx.strokeStyle = nave.cb ? '#ff4d6d' : bien ? '#ffffff' : '#4cc9f0'; ctx.beginPath(); ctx.arc(x, y, radio, 0, 7); ctx.stroke(); N3.halo(ctx, x, y, 13 + Math.sin(t * 8) * 3, nave.cb ? '#ff4d6d' : '#7fe3ff', 1);
  N3.cabina(ctx, 'escudos', W, H, dprDe(ctx), [{ cx, cy, R }, dial]);
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#a8ecff';
  ctx.fillText('CARGAR', x, y - dial.R - 24); ctx.font = '11px "Trebuchet MS", sans-serif'; ctx.fillText('pulsa cuando coincida', x, y + dial.R + 24);
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; for (const [txt, a] of [['DELANTE', -Math.PI / 2], ['DER', 0], ['DETRÁS', Math.PI / 2], ['IZQ', Math.PI]]) { const act = nave.esc === 'todo' || nave.esc === { DELANTE: 'delante', DER: 'der', 'DETRÁS': 'detras', IZQ: 'izq' }[txt], vert = Math.abs(Math.sin(a)) > 0.5, d = R + (vert ? 9 : 36); ctx.fillStyle = act ? '#ffffff' : '#7fc4e0'; if (act) N3.halo(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 34, '#3fd0ff', 0.8); ctx.lineWidth = 4; ctx.strokeStyle = '#06121f'; ctx.strokeText(txt, cx + Math.cos(a) * d, cy + Math.sin(a) * d); ctx.fillText(txt, cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
  // energía
  const ex = cx + R + 78, eh = H * 0.42; N3.tubo(ctx, ex, H * 0.2, 22, eh, nave.ee / 100, nave.ee > 30 ? '#35c4ff' : Math.sin(t * 10) > 0 ? '#ff4d6d' : '#8a1a30', true); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; ctx.fillText(`${nave.ee}%`, ex + 11, H * 0.2 - 14); ctx.fillStyle = '#a8ecff'; ctx.font = 'bold 11px "Trebuchet MS", sans-serif'; ctx.fillText('ENERGÍA', ex + 11, H * 0.2 + eh + 15);
}

// ============================================================
//  RADAR (con sus deberes: aguja y preguntas)
// ============================================================
function vistaRadar(ctx, vista, e, nave, W, H, dt, conArtillero, conDeberes) {
  const t = performance.now() / 1000;
  const ancho = vista.mapa.ancho, alto = vista.mapa.alto;
  const s = Math.min((W * 0.94) / ancho, (H * 0.7) / alto);
  const ox = (W - ancho * s) / 2, oy = 44, pan = { x: ox, y: oy, w: ancho * s, h: alto * s, r: 10 };
  const ahora = naveAhora(vista, nave);
  const rd = ahora ? ahora.rd : null;
  const averiado = nave && nave.av.some((a) => a.s === 'radar');
  const calidad = conDeberes && rd ? rd.ca : 1;
  const apagado = conDeberes && rd && rd.ap > 0;
  ctx.save(); ctx.beginPath(); ctx.roundRect(pan.x, pan.y, pan.w, pan.h, pan.r); ctx.clip();
  const fg = ctx.createRadialGradient(ox + pan.w / 2, oy + pan.h / 2, 10, ox + pan.w / 2, oy + pan.h / 2, Math.max(20, pan.w * 0.62)); fg.addColorStop(0, '#0a4a2c'); fg.addColorStop(1, '#01150b'); ctx.fillStyle = fg; ctx.fillRect(ox, oy, pan.w, pan.h);
  ctx.translate(ox, oy); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(46,230,140,0.13)'; ctx.lineWidth = 1 / s;
  for (let x = 200; x < ancho; x += 200) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, alto); ctx.stroke(); }
  for (let y = 200; y < alto; y += 200) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ancho, y); ctx.stroke(); }
  if (!apagado) {
    const cx = nave ? nave.x : ancho / 2, cy = nave ? nave.y : alto / 2;
    const ang = t * 2;
    ctx.strokeStyle = 'rgba(46,230,140,0.3)'; ctx.lineWidth = 1.4 / s; for (let k = 1; k < 7; k++) { ctx.beginPath(); ctx.arc(cx, cy, k * 300, 0, 7); ctx.stroke(); }
    if (ctx.createConicGradient) {
      const g = ctx.createConicGradient(ang - 1.3, cx, cy);
      g.addColorStop(0, 'rgba(46,230,140,0)'); g.addColorStop(0.2, 'rgba(70,255,160,0.42)'); g.addColorStop(0.207, 'rgba(46,230,140,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, ancho, alto);
    }
    ctx.strokeStyle = 'rgba(160,255,205,0.8)'; ctx.lineWidth = 2 / s; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * 3000, cy + Math.sin(ang) * 3000); ctx.stroke();
    // con mala sintonía, los puntos tiemblan y se apagan · recién barridos, brillan más
    const ruido = 1 - calidad;
    const falla = () => (averiado && Math.random() < 0.7) || Math.random() < ruido * 0.8, tiembla = () => (Math.random() - 0.5) * ruido * 220;
    const barrido = (x, y) => { let d = (ang - Math.atan2(y - cy, x - cx)) % (Math.PI * 2); if (d < 0) d += Math.PI * 2; return 0.55 + 0.45 * (1 - d / (Math.PI * 2)); };
    const blip = (x, y, r, color) => { if (falla()) return; const px = x + tiembla(), py = y + tiembla(), b = barrido(x, y); N3.halo(ctx, px, py, r * 2.6, color, b * 0.8); ctx.globalAlpha = b; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; };
    for (const a of e.as) { if (falla()) continue; ctx.save(); ctx.translate(a.x + tiembla(), a.y + tiembla()); ctx.rotate(a.rot); ctx.globalAlpha = barrido(a.x, a.y); ctx.fillStyle = 'rgba(127,191,154,0.35)'; ctx.strokeStyle = '#a5f0c8'; ctx.lineWidth = 7; ctx.beginPath(); a.fo.forEach((f, k) => { const q = (k / a.fo.length) * Math.PI * 2; ctx.lineTo(Math.cos(q) * a.r * f, Math.sin(q) * a.r * f); }); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    for (const c of e.ca) { blip(c.x, c.y, 30, c.tp === 'casco' ? '#ffffff' : '#4cc9f0'); ctx.fillStyle = '#022012'; ctx.font = 'bold 52px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.tp === 'casco' ? '+' : '⚡', c.x, c.y + 3); }
    for (const en of e.en) {
      if (en.tp === 'mina') { blip(en.x, en.y, 22, '#ffd23f'); ctx.strokeStyle = 'rgba(255,210,63,0.7)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(en.x, en.y, 30 + (t * 60) % 50, 0, 7); ctx.stroke(); continue; }
      if (falla()) continue;
      const c = en.tp === 'kamikaze' ? '#ff9f1c' : en.tp === 'torreta' ? '#c77dff' : '#ff4d6d'; N3.halo(ctx, en.x, en.y, 80, c, 0.8);
      ctx.save(); ctx.translate(en.x, en.y); ctx.rotate(en.ang);
      ctx.fillStyle = c; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-26, -28); ctx.lineTo(-12, 0); ctx.lineTo(-26, 28); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    for (const b of e.ba) blip(b.x, b.y, 9, b.de ? '#c0ff3e' : '#ff4d6d');
    if (e.jefe) { blip(e.jefe.x, e.jefe.y, 100 + Math.sin(t * 8) * 8, '#ff4d6d'); ctx.fillStyle = '#2a0008'; ctx.font = 'bold 120px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☠', e.jefe.x, e.jefe.y); }
    for (const z of e.zo) if (z.tp === 'agujero') for (let k = 0; k < 3; k++) { ctx.strokeStyle = '#b36bff'; ctx.globalAlpha = 1 - ((t * 0.5 + k / 3) % 1); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(z.x, z.y, 260 - 220 * ((t * 0.5 + k / 3) % 1), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    // la niebla del villano tapa lo que hay debajo
    for (const z of e.zo) if (z.tp === 'niebla') { ctx.fillStyle = 'rgba(80,105,92,0.8)'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r * 0.92, 0, 7); ctx.fill(); N3.nube(ctx, z, t, 1, '#8fa79a'); N3.nube(ctx, z, t + 7, 1, '#8fa79a'); }
  }
  for (const n of e.naves) {
    ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.ang);
    ctx.fillStyle = n.viva ? '#ffffff' : '#666'; ctx.strokeStyle = '#2ee68c'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(-45, -45); ctx.lineTo(-25, 0); ctx.lineTo(-45, 45); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (n.esc) { ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 12; ctx.beginPath(); n.esc === 'todo' ? ctx.arc(0, 0, 90, 0, 7) : ctx.arc(0, 0, 90, LADO_ANG[n.esc] - 0.8, LADO_ANG[n.esc] + 0.8); ctx.stroke(); }
    if (conArtillero && n === nave) {
      ctx.rotate(-n.ang + n.tor[0]); ctx.strokeStyle = 'rgba(255,210,63,0.6)'; ctx.lineWidth = 6; ctx.setLineDash([20, 20]);
      ctx.beginPath(); ctx.moveTo(80, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    if (e.naves.length > 1) { ctx.fillStyle = '#fff'; ctx.font = 'bold 80px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`NAVE ${n.id + 1}`, n.x, n.y - 110); }
  }
  ctx.restore();
  const gw = Math.min(pan.w, W * 0.62), gy = oy + pan.h + 24, gx = ox; N3.cristal(ctx, pan, 0.14);
  N3.cabina(ctx, 'radar', W, H, vista.dpr, conDeberes && rd ? [pan, { x: gx, y: gy, w: gw, h: 18, r: 9 }] : [pan], (q, T, az) => { // mandos y rejillas a los lados
    if (ox < 90) return; for (const [bx, n] of [[ox / 2, 0], [W - ox / 2, 1]]) { if (n) continue; for (let k = 0; k < 2; k++) { const y = H - 74, x = bx + (k ? 34 : -34); q.fillStyle = '#05100a'; q.beginPath(); q.arc(x, y, 21, 0, 7); q.fill(); const g = q.createRadialGradient(x - 6, y - 7, 2, x, y, 18); g.addColorStop(0, '#a9c9b8'); g.addColorStop(1, '#23402f'); q.fillStyle = g; q.beginPath(); q.arc(x, y, 17, 0, 7); q.fill(); q.strokeStyle = '#eafff3'; q.lineWidth = 3; q.beginPath(); q.moveTo(x, y); const a = az() * 6; q.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); q.stroke(); } }
  });
  if (ox > 90) for (let k = 0; k < 6; k++) N3.piloto(ctx, ox / 2 - 45 + k * 18, H - 116, 4.5, k < Math.round(calidad * 6) ? (calidad > 0.6 ? '#2ee68c' : '#ff4d6d') : '#2ee68c', k < Math.round(calidad * 6));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (averiado) {
    for (let k = 0; k < 120; k++) { ctx.fillStyle = `rgba(200,255,220,${Math.random() * 0.25})`; ctx.fillRect(ox + Math.random() * pan.w * 0.9, oy + Math.random() * pan.h, Math.random() * pan.w * 0.1, 2); }
    ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('¡RADAR AVERIADO! Que lo arregle el ingeniero', W / 2, oy + alto * s / 2);
  }
  if (apagado) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.beginPath(); ctx.roundRect(ox, oy, pan.w, pan.h, 10); ctx.fill();
    ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText(`RADAR APAGADO… ${Math.ceil(rd.ap)}`, W / 2, oy + alto * s / 2);
  }
  if (!conDeberes || !rd) return;

  // ---- deberes: aguja de sintonía (abajo) ----
  const aX = (v) => gx + ((v + 1) / 2) * gw, x0 = Math.max(gx, aX(rd.ba - 0.18)), x1 = Math.min(gx + gw, aX(rd.ba + 0.18));
  ctx.save(); ctx.beginPath(); ctx.roundRect(gx, gy, gw, 18, 9); ctx.clip(); ctx.fillStyle = '#03170c'; ctx.fillRect(gx, gy, gw, 18); ctx.fillStyle = calidad > 0.6 ? '#2ee68c' : '#1c9a5c'; ctx.fillRect(x0, gy, x1 - x0, 18); ctx.fillStyle = 'rgba(255,255,255,0.3)'; for (let k = 1; k < 30; k++) ctx.fillRect(gx + gw * k / 30, gy + (k % 5 ? 12 : 8), 1.2, 10); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(gx, gy, gw, 6); ctx.restore();
  N3.halo(ctx, aX(rd.ag), gy + 9, 20, '#ffffff', 0.8); ctx.fillStyle = '#ff4d6d'; ctx.fillRect(aX(rd.ag) - 2, gy - 4, 4, 26); ctx.beginPath(); ctx.moveTo(aX(rd.ag) - 7, gy - 8); ctx.lineTo(aX(rd.ag) + 7, gy - 8); ctx.lineTo(aX(rd.ag), gy + 1); ctx.fill();
  ctx.fillStyle = calidad > 0.6 ? '#7dffb8' : '#ff8fa3'; ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`SINTONÍA ${Math.round(calidad * 100)}%`, gx, gy + 30); ctx.fillStyle = 'rgba(190,255,220,0.7)'; ctx.font = '11px "Trebuchet MS", sans-serif'; ctx.fillText('joystick ◀ ▶: mete la aguja en lo verde', gx + 110, gy + 30, gw - 110);
  // ---- deberes: la pregunta. Si cabe, a un lado: así no tapa el mapa ----
  if (rd.q) {
    const lado = ox >= 170, bw = lado ? ox - 30 : W * 0.6, bx = lado ? 10 : W * 0.1, by = lado ? 44 : H * 0.3, bh = lado ? H - 180 : 104, COL = ['#ffd23f', '#ff5a8a', '#4cc9f0'];
    ctx.fillStyle = 'rgba(2,24,13,0.96)'; ctx.strokeStyle = rd.q.qu <= 2 && Math.sin(t * 14) > 0 ? '#ff4d6d' : '#ffd23f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    if (lado) {
      const ren = renglones(ctx, rd.q.tx, bw - 22), y0 = by + 20; ren.forEach((l, i) => ctx.fillText(l, bx + bw / 2, y0 + i * 17)); const y1 = y0 + ren.length * 17 + 4, lh = Math.min(38, (by + bh - 26 - y1) / 3);
      rd.q.op.forEach((o, i) => { const y = y1 + i * lh; ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.roundRect(bx + 12, y, bw - 24, lh - 6, 9); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.roundRect(bx + 14, y + 2, bw - 28, (lh - 6) * 0.35, 7); ctx.fill(); ctx.fillStyle = LINEA; ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.fillText(`${'ABC'[i]}: ${o}`, bx + bw / 2, y + (lh - 6) / 2 + 1, bw - 32); });
      N3.tubo(ctx, bx + 14, by + bh - 17, bw - 28, 7, rd.q.qu / 7, rd.q.qu <= 2 ? '#ff4d6d' : '#ffd23f');
    } else {
      ctx.fillText(`${rd.q.tx} (${rd.q.qu} s)`, bx + bw / 2, by + 22, bw - 20);
      rd.q.op.forEach((o, i) => { const x = bx + bw * (0.2 + i * 0.3), y = by + 68; ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.roundRect(x - 52, y - 22, 104, 44, 10); ctx.fill(); ctx.fillStyle = LINEA; ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.fillText(`${'ABC'[i]}: ${o}`, x, y + 1, 98); });
    }
  }
}
function renglones(ctx, txt, ancho) { const L = []; let l = ''; for (const p of txt.split(' ')) { const n = l ? l + ' ' + p : p; if (l && ctx.measureText(n).width > ancho) { L.push(l); l = p; } else l = n; } if (l) L.push(l); return L; }

// ============================================================
//  VILLANO: sala de control
// ============================================================
function vistaVillano(ctx, vista, e, W, H, dt) {
  const nv = vista.nv;
  const t = performance.now() / 1000;
  const vi = vista.ultimaFoto.vi;
  const ancho = vista.mapa.ancho, alto = vista.mapa.alto;
  // el mapa a la izquierda (a la derecha están los botones) y las cartas abajo
  const s = Math.min((W * 0.66) / ancho, (H * 0.6) / alto);
  const ox = Math.max(16, (W * 0.72 - ancho * s) / 2), oy = 44, pan = { x: ox, y: oy, w: ancho * s, h: alto * s, r: 10 };
  // mirilla predicha: se mueve con mi joystick al momento y se va corrigiendo con la del servidor
  if (!nv.cursor) nv.cursor = { x: vi.x, y: vi.y };
  const ent = vista.entrada;
  nv.cursor.x = Math.max(30, Math.min(ancho - 30, nv.cursor.x + ent.x * 1500 * dt));
  nv.cursor.y = Math.max(30, Math.min(alto - 30, nv.cursor.y + ent.y * 1500 * dt));
  nv.cursor.x += (vi.x - nv.cursor.x) * 0.08; nv.cursor.y += (vi.y - nv.cursor.y) * 0.08;
  const cur = nv.cursor;

  // la mesa de guerra: el espacio en un holograma rojo
  ctx.save(); ctx.beginPath(); ctx.roundRect(pan.x, pan.y, pan.w, pan.h, 10); ctx.clip(); ctx.save(); ctx.translate(ox, oy); N3.espacio(ctx, { x: ancho / 2, y: alto / 2 }, vista.mapa, pan.w, pan.h, 0.25, t); ctx.restore();
  const fg = ctx.createRadialGradient(ox + pan.w / 2, oy + pan.h / 2, 10, ox + pan.w / 2, oy + pan.h / 2, Math.max(20, pan.w * 0.6)); fg.addColorStop(0, 'rgba(120,10,30,0.35)'); fg.addColorStop(1, 'rgba(40,0,8,0.75)'); ctx.fillStyle = fg; ctx.fillRect(ox, oy, pan.w, pan.h);
  ctx.translate(ox, oy); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(255,77,109,0.14)'; ctx.lineWidth = 1 / s;
  for (let x = 200; x < ancho; x += 200) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, alto); ctx.stroke(); }
  for (let y = 200; y < alto; y += 200) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ancho, y); ctx.stroke(); }
  for (const z of e.zo) if (z.tp === 'niebla') N3.nube(ctx, z, t, 0.8); else dibujarAgujero(ctx, z, t);
  for (const a of e.as) dibujarAsteroide(ctx, a);
  for (const c of e.ca) dibujarCapsula(ctx, c, t);
  for (const en of e.en) dibujarEnemigo(ctx, en, t);
  if (e.jefe) dibujarJefe(ctx, e.jefe, t);
  for (const b of e.ba) dibujarBala(ctx, b, !!b.de);
  for (const n of e.naves) {
    // zona prohibida alrededor de la nave
    ctx.fillStyle = 'rgba(110,200,255,0.1)'; ctx.strokeStyle = 'rgba(150,220,255,0.6)'; ctx.setLineDash([30, 25]); ctx.lineDashOffset = -t * 60; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(n.x, n.y, vista.init.distanciaMinima, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    dibujarNave(ctx, vista, n, t);
  }
  // mirilla
  N3.halo(ctx, cur.x, cur.y, 150, '#ff3b50', 0.6); ctx.save(); ctx.translate(cur.x, cur.y); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, 52 + Math.sin(t * 6) * 6, 0, 7); ctx.stroke(); ctx.rotate(t * 1.2); ctx.fillStyle = '#ffd23f'; for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(104, -16); ctx.lineTo(104, 16); ctx.fill(); } ctx.fillStyle = '#ff3b50'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill(); ctx.restore();
  dibujarParticulas(ctx, nv, dt);
  ctx.restore();
  N3.cristal(ctx, pan, 0.1); N3.cabina(ctx, 'villano', W, H, vista.dpr, [pan]);

  // cartas (la elegida, en el centro)
  const cartas = vista.init.cartas, sel = Math.min(vi.sel, cartas.length - 1), cy = oy + pan.h + 15, chh = H - cy - 5, cw = Math.min(chh * 0.98, W * 0.125), cx0 = ox + pan.w / 2;
  for (const d of [-3, 3, -2, 2, -1, 1, 0]) {
    const i = sel + d; if (i < 0 || i >= cartas.length) continue; const x = cx0 + d * (cw + 7); if (x < cw * 0.4 || x > W * 0.74) continue;
    dibujarCarta(ctx, cartas[i], x, cy + chh / 2, cw, chh, d === 0, vi, t);
  }
  // energía: diez rubíes en una columna a la derecha del mapa
  const gx = Math.min(W * 0.745, ox + pan.w + 34), gh = (pan.h - 30) / 10;
  for (let k = 0; k < 10; k++) { const y = oy + pan.h - 6 - (k + 0.5) * gh, f = Math.max(0, Math.min(1, vi.en - k)), rg = Math.min(9, gh * 0.42); if (f >= 1) N3.halo(ctx, gx, y, rg * 2.6, '#ff3b50', 0.7); ctx.beginPath(); for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2; ctx.lineTo(gx + Math.cos(a) * rg * 1.25, y + Math.sin(a) * rg); } ctx.closePath(); ctx.fillStyle = '#25060b'; ctx.fill(); if (f > 0) { ctx.save(); ctx.clip(); ctx.fillStyle = f >= 1 ? '#ff3b5c' : '#a01f38'; ctx.fillRect(gx - 14, y + rg - 2 * rg * f, 28, 2 * rg * f); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(gx - rg * 0.8, y - rg * 0.75, rg * 1.1, rg * 0.4); ctx.restore(); } ctx.strokeStyle = '#ff9aa8'; ctx.lineWidth = 1.4; ctx.stroke(); }
  ctx.fillStyle = '#ffd0d6'; ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${Math.floor(vi.en)}/10`, gx, oy + 9);
  // aviso de por qué no se puede
  if (vi.av) {
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = LINEA; ctx.strokeText(vi.av, ox + pan.w / 2, oy + alto * s * 0.5);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(vi.av, ox + pan.w / 2, oy + alto * s * 0.5);
  }
}

// Una carta: ilustración, nombre y lo que cuesta
function dibujarCarta(ctx, c, x, y, w, h, elegida, vi, t) {
  const rec = vi.rc[c.id] || 0, puede = vi.en >= c.coste && rec <= 0, e = elegida ? 1 : 0.86, W = w * e, H = h * e; ctx.save(); ctx.translate(x, y); if (elegida) N3.halo(ctx, 0, 0, w * 1.05, '#ffd23f', 0.5 + Math.sin(t * 5) * 0.15); ctx.globalAlpha = elegida ? 1 : 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.roundRect(-W / 2 + 2, -H / 2 + 4, W, H, 10); ctx.fill();
  const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2); g.addColorStop(0, '#7a1a2c'); g.addColorStop(1, '#2a060e'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-W / 2, -H / 2, W, H, 10); ctx.fill(); ctx.strokeStyle = elegida ? '#ffd23f' : '#c98a4b'; ctx.lineWidth = elegida ? 3.5 : 2; ctx.stroke();
  // ilustración
  const ah = H * 0.56, ay = -H / 2 + 5 + ah / 2, aw = W - 12; ctx.save(); ctx.beginPath(); ctx.roundRect(-aw / 2, ay - ah / 2, aw, ah, 6); ctx.clip(); const q = ctx.createRadialGradient(0, ay, 2, 0, ay, aw * 0.7); q.addColorStop(0, '#4a2a7a'); q.addColorStop(1, '#0b0618'); ctx.fillStyle = q; ctx.fillRect(-aw / 2, ay - ah / 2, aw, ah); ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 14; k++) ctx.fillRect(-aw / 2 + (k * 37.7) % aw, ay - ah / 2 + (k * 23.3) % ah, 1.2, 1.2); ctx.translate(0, ay); if (!puede) ctx.globalAlpha *= 0.55; ilustracion(ctx, c.id, ah * 0.5, elegida ? t : 0); ctx.restore();
  ctx.fillStyle = puede ? '#ffffff' : '#b98f96'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold ${Math.max(9, Math.round(H * 0.14))}px "Trebuchet MS", sans-serif`; ctx.fillText(c.nombre, 0, H * 0.21, W - 8);
  const rg = Math.min(3.6, W / c.coste / 3); for (let k = 0; k < c.coste; k++) { ctx.fillStyle = k < Math.floor(vi.en) ? '#ff4d6d' : '#4a2a30'; ctx.beginPath(); ctx.arc((k - (c.coste - 1) / 2) * rg * 2.5, H * 0.385, rg, 0, 7); ctx.fill(); }
  if (rec > 0) { ctx.fillStyle = 'rgba(0,0,0,0.66)'; ctx.beginPath(); ctx.roundRect(-W / 2, -H / 2, W, H, 10); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 19px "Trebuchet MS", sans-serif'; ctx.fillText(`${Math.ceil(rec)} s`, 0, -H * 0.1); }
  ctx.restore();
}
function ilustracion(ctx, id, r, t) {
  const roca = (x, y, e, v) => { ctx.save(); ctx.translate(x, y); N3.halo(ctx, r * 0.2, -r * 0.2, e * 1.9, '#ff7a2f', 0.7); N3.asteroide(ctx, { id: v, rot: t * 1.5 + v, r: e }); ctx.restore(); };
  if (id === 'meteorito') roca(0, 0, r * 0.68, 1); else if (id === 'lluvia') { roca(-r * 0.65, r * 0.2, r * 0.36, 0); roca(r * 0.1, -r * 0.35, r * 0.4, 1); roca(r * 0.7, r * 0.35, r * 0.34, 3); }
  else if (id === 'caza') { N3.halo(ctx, -r * 0.7, 0, r * 0.6, '#ff9a2f', 0.9); N3.cosa(ctx, 'caza', -0.35 + Math.sin(t * 3) * 0.15, r / 34); } else if (id === 'kamikaze') { N3.halo(ctx, 0, 0, r * 1.2, '#ff8a1f', 0.7); N3.cosa(ctx, 'kamikaze', t * 3 + 1.2, r / 34); }
  else if (id === 'mina') N3.cosa(ctx, 'mina', 0, r / 36); else if (id === 'torreta') { N3.cosa(ctx, 'torreta', 0, r / 38); N3.cosa(ctx, 'canon', 0.7 + Math.sin(t * 2) * 0.5, r / 38); } else if (id === 'jefe') { N3.halo(ctx, 0, 0, r * 1.5, '#a04dff', 0.7); N3.cosa(ctx, 'jefe', 0, r / 112); }
  else if (id === 'agujero') N3.agujero(ctx, { x: 0, y: 0, r: 0 }, t, r * 0.95); else if (id === 'niebla') { N3.nube(ctx, { x: -r * 0.25, y: 0, r: r * 0.8 }, t + 1, 1, '#c5d2cb'); N3.nube(ctx, { x: r * 0.4, y: r * 0.1, r: r * 0.75 }, t + 4, 1, '#c5d2cb'); }
  else if (id === 'emp') { for (let k = 0; k < 3; k++) { const f = (t * 0.8 + k / 3) % 1; ctx.strokeStyle = `rgba(110,220,255,${1 - f})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r * (0.25 + f * 0.9), 0, 7); ctx.stroke(); } N3.halo(ctx, 0, 0, r, '#4fd0ff', 0.9); ctx.fillStyle = '#fff4a8'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2; ctx.beginPath(); [[0.12, -0.8], [-0.42, 0.12], [-0.06, 0.12], [-0.16, 0.8], [0.42, -0.2], [0.06, -0.2]].forEach(([x, y]) => ctx.lineTo(x * r, y * r)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else { // hackeo: una pantalla con letras cayendo
    ctx.fillStyle = '#d7dbe8'; ctx.beginPath(); ctx.roundRect(-r * 0.85, -r * 0.65, r * 1.7, r * 1.15, 4); ctx.fill(); ctx.fillRect(-r * 0.2, r * 0.5, r * 0.4, r * 0.22); ctx.fillRect(-r * 0.5, r * 0.68, r, r * 0.12); ctx.fillStyle = '#06160c'; ctx.fillRect(-r * 0.74, -r * 0.55, r * 1.48, r * 0.92); ctx.fillStyle = '#4dff9a'; ctx.font = `bold ${r * 0.24}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let k = 0; k < 15; k++) ctx.fillText((k * 7 + Math.floor(t * 6)) % 2 ? '1' : '0', (-0.6 + (k % 5) * 0.3) * r, (-0.4 + Math.floor(k / 5) * 0.28) * r);
  }
}

// ============================================================
//  INGENIERO: panel de energía, reparaciones y reactor
// ============================================================
function vistaIngeniero(ctx, vista, e, nave, W, H) {
  const t = performance.now() / 1000, AN = W * 0.72, s = AN / 780, h = (H - 34) / s, U = [{ x: 14, w: 200 }, { x: 230, w: 220 }, { x: 466, w: 300 }], y0 = 26, bh = h - y0 - 14, cajas = U.map((c) => ({ x: c.x * s, y: 34 + y0 * s, w: c.w * s, h: bh * s, r: 12 * s }));
  // interior de los tres paneles
  for (const c of cajas) { const g = ctx.createLinearGradient(0, c.y, 0, c.y + c.h); g.addColorStop(0, '#141a26'); g.addColorStop(1, '#090c13'); ctx.fillStyle = g; ctx.fillRect(c.x - 2, c.y - 2, c.w + 4, c.h + 4); ctx.strokeStyle = 'rgba(120,170,255,0.07)'; ctx.lineWidth = 1; for (let x = c.x; x < c.x + c.w; x += 14) { ctx.beginPath(); ctx.moveTo(x, c.y); ctx.lineTo(x, c.y + c.h); ctx.stroke(); } for (let y = c.y; y < c.y + c.h; y += 14) { ctx.beginPath(); ctx.moveTo(c.x, y); ctx.lineTo(c.x + c.w, y); ctx.stroke(); } }
  N3.cabina(ctx, 'ingeniero', W, H, vista.dpr, cajas);
  ctx.save(); ctx.translate(0, 34); ctx.scale(s, s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const letra = (txt, x, y, tam, color, lin = 'center', max) => { ctx.textAlign = lin; ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.fillStyle = color; ctx.fillText(txt, x, y, max); };
  ['SISTEMAS', 'ENERGÍA', 'REPARACIÓN'].forEach((x, k) => { const c = U[k].x + U[k].w / 2; ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; const w = ctx.measureText(x).width + 26; ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.roundRect(c - w / 2, y0 - 13, w, 22, 6); ctx.fill(); ctx.strokeStyle = '#15161d'; ctx.lineWidth = 3; ctx.stroke(); letra(x, c, y0 - 1, 14, '#15161d'); });
  // --- sistemas ---
  ['motor', 'armas', 'escudos', 'radar'].forEach((sis, k) => { const roto = nave.av.some((a) => a.s === sis), y = y0 + 32 + k * 25; N3.piloto(ctx, 40, y, 8, roto ? '#ff4d6d' : '#2ee68c', !roto || Math.sin(t * 12) > 0); letra(NOMBRE_SISTEMA[sis], 58, y + 1, 15, '#ffffff', 'left'); letra(roto ? '¡ROTO!' : 'OK', 200, y + 1, 14, roto ? '#ff8fa3' : '#7dffb8', 'right'); });
  // --- reactor: núcleo de plasma con su aguja ---
  const p = nave.pr / 100, col = p > 0.8 ? (Math.sin(t * 14) > 0 ? '#ff3b50' : '#ffd23f') : p > 0.6 ? '#ff9f1c' : '#46e07a', yB = y0 + bh, rr = Math.max(34, Math.min(74, (bh - 32 - 100 - 82) / 2)), ry = y0 + 32 + 100 + rr - 2, rx = 114;
  ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 7); ctx.fill(); N3.halo(ctx, rx, ry, rr * (0.75 + p * 0.55 + Math.sin(t * (4 + p * 14)) * 0.06), col === '#ffd23f' ? '#ff3b50' : col, 0.95); ctx.save(); ctx.beginPath(); ctx.arc(rx, ry, rr * 0.7, 0, 7); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 9; k++) { const a = t * (1 + p * 4) * (k % 2 ? 1 : -1) + k * 0.7, d = rr * (0.18 + 0.4 * ((k * 0.37) % 1)); N3.halo(ctx, rx + Math.cos(a) * d, ry + Math.sin(a * 1.3) * d, rr * 0.32, '#fff2c8', 0.5); } ctx.restore();
  for (let k = 0; k <= 20; k++) { const a = Math.PI * (0.75 + 1.5 * k / 20), f = k / 20; ctx.strokeStyle = f <= p ? (f > 0.8 ? '#ff4d6d' : f > 0.6 ? '#ff9f1c' : '#46e07a') : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(rx + Math.cos(a) * rr * 0.8, ry + Math.sin(a) * rr * 0.8); ctx.lineTo(rx + Math.cos(a) * rr * 0.96, ry + Math.sin(a) * rr * 0.96); ctx.stroke(); }
  ctx.font = `bold ${rr * 0.42}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(5,6,10,0.85)'; ctx.strokeText(`${nave.pr}%`, rx, ry + rr * 0.05); letra(`${nave.pr}%`, rx, ry + rr * 0.05, rr * 0.42, '#ffffff'); if (nave.vent) for (let k = 0; k < 6; k++) { const f = (t * 1.6 + k / 6) % 1, a = k * 1.05; ctx.fillStyle = `rgba(230,240,255,${0.5 - f * 0.5})`; ctx.beginPath(); ctx.arc(rx + Math.cos(a) * rr * (0.8 + f * 0.7), ry + Math.sin(a) * rr * (0.8 + f * 0.7), 5 + f * 13, 0, 7); ctx.fill(); }
  letra(nave.vent ? 'VENTILANDO…' : p > 0.75 ? '¡VENTILA!' : 'REACTOR', rx, ry + rr * 0.78, 12, p > 0.75 && !nave.vent ? '#ff8fa3' : '#cfd8ea');
  for (const [k, txt, v, c] of [[0, 'CASCO', nave.casco, nave.casco > 40 ? '#46e07a' : '#ff4d6d'], [1, 'ESCUDO', nave.ee, '#35c4ff']]) { const y = yB - 52 + k * 25; N3.tubo(ctx, 28, y, 172, 17, v / 100, c); letra(`${txt} ${v}%`, 114, y + 9, 12, '#ffffff'); }
  // --- energía: tres columnas de baterías ---
  const ch = Math.min(88, (bh - 100) / 4);
  [['motor', 'A', '#ffd23f'], ['armas', 'B', '#ff5a8a'], ['escudos', 'C', '#4cc9f0']].forEach(([sis, l, color], k) => {
    const x = 268 + k * 72; ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.roundRect(x - 27, y0 + 20, 54, ch * 4 + 8, 10); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.stroke();
    for (let q = 0; q < 4; q++) { const y = y0 + 25 + (3 - q) * ch, on = nave.en[sis] > q; if (on) N3.halo(ctx, x, y + ch / 2, ch * 0.85, color, 0.5 + Math.sin(t * 4 + q) * 0.12); ctx.fillStyle = on ? color : 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.roundRect(x - 22, y + 2, 44, ch - 5, 7); ctx.fill(); if (on) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.roundRect(x - 18, y + 5, 36, ch * 0.2, 4); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x - 22, y + ch * 0.66, 44, ch * 0.18); } }
    letra(NOMBRE_SISTEMA[sis], x, yB - 48, 12, '#ffffff'); tecla(ctx, x, yB - 24, 28, color, l);
  });
  // --- reparación ---
  const cx = 616, a = nave.av.find((x) => !x.auto), cyR = y0 + bh * 0.46;
  if (!a) {   // esquema de la nave
    ctx.save(); ctx.translate(cx, cyR - 14); const e2 = Math.min(1.15, bh / 260); N3.halo(ctx, 0, 0, 130 * e2, '#2ee68c', 0.25); ctx.globalAlpha = 0.92; N3.cosa(ctx, 'nave', -Math.PI / 2, e2); ctx.globalAlpha = 1; [['motor', 0, 66], ['armas', 46, 0], ['escudos', -46, 0], ['radar', 0, -44]].forEach(([, x, y], k) => { N3.piloto(ctx, x * e2, y * e2, 6, '#2ee68c', true); ctx.strokeStyle = `rgba(46,230,140,${1 - ((t * 0.7 + k / 4) % 1)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x * e2, y * e2, 6 + ((t * 0.7 + k / 4) % 1) * 18, 0, 7); ctx.stroke(); }); ctx.restore();
    letra('TODO EN ORDEN', cx, yB - 56, 17, '#7dffb8'); ctx.font = '12px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#b8c2d6'; ctx.fillText('Si algo se rompe, aquí saldrán', cx, yB - 34); ctx.fillText('las flechas para arreglarlo', cx, yB - 18);
  } else {
    if (Math.sin(t * 8) > 0) { ctx.fillStyle = 'rgba(255,60,80,0.12)'; ctx.fillRect(466, y0 + 12, 300, bh - 14); }
    letra(`¡AVERÍA EN ${NOMBRE_SISTEMA[a.s]}!`, cx, y0 + 40, 20, Math.sin(t * 8) > 0 ? '#ff6b85' : '#ffd23f');
    a.sec.forEach((d, k) => { const x = cx + (k - (a.sec.length - 1) / 2) * 68, hecho = k < a.p, act = k === a.p; if (act) N3.halo(ctx, x, cyR, 54, '#ffd23f', 0.7); tecla(ctx, x, cyR, 54 * (act ? 1.08 + Math.sin(t * 10) * 0.05 : 0.95), hecho ? '#2ee68c' : act ? '#ffd23f' : '#6a7286', hecho ? '✓' : FLECHA[d]); });
    ctx.font = '13px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#cfd8ea'; ctx.fillText('Mueve el joystick en este orden', cx, cyR + 58); ctx.fillText('(suelta entre flecha y flecha)', cx, cyR + 76);
    const mas = nave.av.filter((x) => !x.auto).length - 1; if (mas > 0) letra(`…y ${mas} avería${mas > 1 ? 's' : ''} más`, cx, cyR + 102, 14, '#ff8fa3');
  }
  ctx.restore();
}

// ============================================================
//  Rótulos
// ============================================================
function dibujarRotulos(ctx, vista, e, nave, puestos, W, H) {
  const nv = vista.nv;
  const ahora = performance.now();
  const f = e.foto;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const grande = (txt, y, color, tam = 46) => {
    ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`;
    ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = LINEA;
    ctx.strokeText(txt, W / 2, y); ctx.fillStyle = color; ctx.fillText(txt, W / 2, y);
  };
  // (la vida de la nave ahora está siempre arriba, en el marcador: ver hud())
  const villano = f.vi ? vista.jugadoresSala.get(f.vi.id)?.nombre : null;
  if (f.f === 'cuenta') {
    grande(`OLEADA ${f.ol}${f.meta ? ` de ${f.meta}` : ''}`, H * 0.36, '#ffd23f');
    if (!f.vi && f.ol % 5 === 0) grande('¡¡JEFE!!', H * 0.5, '#ff4d6d', 34);
    if (f.vi) grande(`Villano: ${villano}`, H * 0.5, '#ff4d6d', 26);
    grande(String(Math.max(1, Math.ceil(3 - f.tf))), H * 0.64, '#ffffff', 40);
  } else if (f.f === 'entreRondas') {
    pantallaEntreRondas(ctx, vista, f, W, H);
    return;
  } else if (f.f === 'despejado') {
    grande('¡OLEADA SUPERADA!', H * 0.45, '#7ae582', 40);
  } else if (f.f === 'victoria') {
    grande('¡LA TRIPULACIÓN GANA!', H * 0.45, '#7ae582', 40);
  } else if (f.f === 'explosion' || f.f === 'fin') {
    grande(f.vi ? `¡GANA EL VILLANO (${villano})!` : '¡LA NAVE HA EXPLOTADO!', H * 0.45, '#ff4d6d', 34);
  }
  if (nv.cartel && ahora - nv.cartel.t0 < 5000) {
    const p = nv.cartel.puestos;
    ctx.globalAlpha = Math.min(1, (5000 - (ahora - nv.cartel.t0)) / 600);
    ctx.fillStyle = 'rgba(27,27,47,0.9)';
    ctx.beginPath(); ctx.roundRect(W * 0.06, H * 0.62, W * 0.62, 84, 16); ctx.fill();
    ctx.fillStyle = p.includes('villano') ? '#ff4d6d' : '#ffd23f'; ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
    ctx.fillText(`ERES: ${p.map((x) => NOMBRE_PUESTO[x]).join(' + ')}`, W * 0.37, H * 0.62 + 24);
    ctx.fillStyle = '#fff'; ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText(p.map((x) => AYUDA[x]).join(' '), W * 0.37, H * 0.62 + 56, W * 0.58);
    ctx.globalAlpha = 1;
  }
  if (nv.anuncio && ahora - nv.anuncio.t0 < 1800) {
    const edad = (ahora - nv.anuncio.t0) / 1000;
    ctx.save(); ctx.translate(W / 2, H * 0.22); const s = edad < 0.2 ? edad * 5 : 1; ctx.scale(s, s);
    ctx.font = 'bold 28px "Trebuchet MS", sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = LINEA;
    ctx.strokeText(nv.anuncio.txt, 0, 0); ctx.fillStyle = nv.anuncio.color; ctx.fillText(nv.anuncio.txt, 0, 0);
    ctx.restore();
  }
  if (nv.alerta > 0) {
    ctx.strokeStyle = `rgba(255,77,109,${nv.alerta})`; ctx.lineWidth = 18; ctx.strokeRect(0, 0, W, H);
    nv.alerta = Math.max(0, nv.alerta - 0.02);
  }
}

// Entre rondas: quién ganó, qué te toca ahora y cómo va la clasificación
function pantallaEntreRondas(ctx, vista, f, W, H) {
  const nombre = (id) => vista.jugadoresSala.get(id)?.nombre || '?';
  const te = performance.now() / 1000; N3.espacio(ctx, { x: 700 + te * 12, y: 800 }, vista.mapa, W, H, 0.5, te); ctx.fillStyle = 'rgba(8,8,24,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillStyle = f.gr === 'villano' ? '#ff4d6d' : '#7ae582';
  ctx.fillText(`RONDA ${f.ro} de ${f.tr}: ${f.gr === 'villano' ? `¡gana el villano (${nombre(f.vi && f.vi.id)})!` : '¡gana la tripulación!'}`, W / 2, H * 0.17);
  const prox = f.prox;
  if (prox) {
    const mio = prox.villano === vista.miId ? ['villano'] : (prox.puestos[vista.miId] || ['espectador']);
    ctx.fillStyle = '#ffffff'; ctx.font = '16px "Trebuchet MS", sans-serif';
    ctx.fillText(`Siguiente ronda (${f.ro + 1} de ${f.tr}) · villano: ${nombre(prox.villano)}`, W / 2, H * 0.3);
    ctx.fillStyle = mio.includes('villano') ? '#ff4d6d' : '#ffd23f'; ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText(`TÚ SERÁS: ${mio.map((x) => NOMBRE_PUESTO[x]).join(' + ')}`, W / 2, H * 0.43);
    ctx.fillStyle = '#b9b9e0'; ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText(mio.map((x) => AYUDA[x]).join(' '), W / 2, H * 0.53, W * 0.9);
  }
  // clasificación provisional
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText('Clasificación', W / 2, H * 0.64);
  (f.top || []).forEach((t, i) => {
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#ffffff'; ctx.font = `${i === 0 ? 'bold ' : ''}14px "Trebuchet MS", sans-serif`;
    ctx.fillText(`${i + 1}. ${t.nombre} — ${t.total} puntos`, W / 2, H * 0.71 + i * 19);
  });
  ctx.fillStyle = '#b9b9e0'; ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(`Empieza en ${Math.max(1, Math.ceil(9 - f.tf))} s`, W / 2, H - 16);
}

// ============================================================
//  Eventos del servidor
// ============================================================
export function efecto(vista, e) {
  const nv = vista.nv;
  const miNave = vista.nvNave && e.nave === vista.nvNave.id;
  const soyVillano = (vista.nvPuestos || []).includes('villano');
  const anuncio = (txt, color) => { nv.anuncio = { txt, color, t0: performance.now() }; };
  switch (e.t) {
    case 'golpe':
      explosionEn(nv, e.x, e.y, 14, ['#ff9f1c', '#ffd23f', '#ffffff'], 300);
      if (miNave) { nv.temblor = 18; vibrar(120); sonido.plof(1); }
      if (soyVillano) sonido.plof(0.5);
      break;
    case 'bloqueo':
      explosionEn(nv, e.x, e.y, 10, ['#4cc9f0', '#ffffff'], 260);
      if (miNave) sonido.zap();
      break;
    case 'parada':
      explosionEn(nv, e.x, e.y, 16, ['#4cc9f0', '#ffffff', '#c0ff3e'], 320);
      if (miNave) { anuncio('¡PARADA PERFECTA!', '#4cc9f0'); sonido.zap(); sonido.caja(0.8); }
      break;
    case 'explosion':
      explosionEn(nv, e.x, e.y, 12 * e.g, e.roca ? ['#8d6e63', '#a1887f', '#ffd23f'] : ['#ff4d6d', '#ff9f1c', '#ffd23f'], 220 + e.g * 80, 5 + e.g * 2);
      sonido.boom(Math.min(1, 0.3 + e.g * 0.2));
      break;
    case 'boom':
      explosionEn(nv, e.x, e.y, 60, ['#ff4d6d', '#ff9f1c', '#ffd23f', '#ffffff'], 600, 10);
      nv.temblor = 30; vibrar([200, 100, 300]); sonido.boom(1);
      break;
    case 'pium': if (miNave) sonido.laser(0.25); break;
    case 'piu': sonido.laser(0.08, true); break;
    case 'averia': if (miNave) { anuncio(`¡AVERÍA: ${NOMBRE_SISTEMA[e.sistema]}!`, '#ff4d6d'); sonido.alarma(); } break;
    case 'reparado': if (miNave) { anuncio(`${NOMBRE_SISTEMA[e.sistema]} REPARADO`, '#7ae582'); sonido.caja(0.8); } break;
    case 'reactor': if (miNave) { anuncio('¡EL REACTOR HA PETADO!', '#ff9f1c'); nv.temblor = 15; sonido.boom(0.7); } break;
    case 'flecha': if (miNave) sonido.clic(); break;
    case 'flechaMal': if (miNave && (!e.id || e.id === vista.miId)) { sonido.toc(1); vibrar(60); } break;
    case 'energia': if (miNave) sonido.clic(); break;
    case 'sinBalas': if (e.id === vista.miId) { sonido.toc(1); vibrar(80); } break;
    case 'recargado': if (e.id === vista.miId) sonido.caja(0.7); break;
    case 'cargaBien': if (e.id === vista.miId) sonido.zap(); break;
    case 'cargaMal': if (e.id === vista.miId) { sonido.toc(1); vibrar(60); } break;
    case 'radarBien': if (miNave) sonido.caja(0.6); break;
    case 'radarMal': if (miNave) { anuncio('¡EL RADAR SE HA APAGADO!', '#ff4d6d'); sonido.toc(1); } break;
    case 'capsula':
      explosionEn(nv, e.x, e.y, 16, ['#7ae582', '#4cc9f0', '#ffffff'], 250);
      if (miNave) { anuncio(e.tipo === 'casco' ? '+25 CASCO' : '+50 ESCUDO', '#7ae582'); sonido.caja(1); }
      break;
    case 'alerta':
      if (miNave) { nv.alerta = 1; anuncio(`¡ALERTA! (${e.de})`, '#ff4d6d'); sonido.sirena(); vibrar(200); }
      break;
    case 'carta':
      if (soyVillano) { sonido.clic(); explosionEn(nv, e.x, e.y, 10, ['#ff4d6d', '#ffd23f'], 200); }
      else if (['emp', 'hackeo', 'niebla', 'agujero', 'jefe'].includes(e.c)) { anuncio(`¡El villano usa ${e.nombre}!`, '#e0aaff'); sonido.alarma(); }
      break;
    case 'noPuedes': if (soyVillano) { sonido.toc(1); vibrar(40); } break;
    case 'oleada': sonido.pitido(); if (soyVillano && e.cartas && e.cartas.length) anuncio(`Nueva carta: ${e.cartas.join(', ')}`, '#ffd23f'); break;
    case 'jefe': sonido.alarma(); anuncio(`☠ ¡${e.n || 'EL JEFE'}!`, '#ff4d6d'); break;
    case 'jefeCarga': sonido.tension?.(1.4); break;
    case 'jefeRayo': sonido.laser(1); sonido.boom(0.5); vista.nv.temblor = Math.max(vista.nv.temblor || 0, 8); break;
    case 'rebote': sonido.toc(0.3); break;
    case 'mejora': { const q = vista.init.mejoras && vista.init.mejoras[e.id]; if (q) anuncio(`${q.ic} ¡${q.nombre}!`, '#7ae582'); sonido.poder?.(); break; }
    case 'jefeFuera': anuncio('¡JEFE DERROTADO!', '#7ae582'); sonido.gol(); break;
    case 'despejado': sonido.caja(1); break;
    case 'victoria': sonido.gol(); break;
    case 'rotacion': sonido.clic(); break;
    case 'gameover': soyVillano ? sonido.gol() : sonido.trombon(); break;
    case 'sinVillano': anuncio('El villano se ha ido', '#ffd23f'); break;
    case 'ronda': sonido.pitido(); break;
    case 'finRonda': e.gano === 'villano' && soyVillano ? sonido.gol() : sonido.caja(1); break;
    default: break;
  }
  return true;
}

// ============================================================
//  HUD y botones (cambian según tu puesto)
// ============================================================
export function hud(vista) {
  const f = vista.ultimaFoto;
  if (!f) return '';
  const puestos = vista.nvPuestos || [];
  const record = (vista.records && vista.records.nave) || 0;
  return (f.tr > 1 ? `<span style="color:#b388ff">RONDA ${f.ro}/${f.tr}</span><span class="guion">·</span>` : '')
    + barraOleada(f) + `<span class="guion">·</span>`
    + (f.vi ? '' : `<span class="meta">Récord: ${record}</span><span class="guion">·</span>`)
    + `<span style="color:${puestos.includes('villano') ? '#ff4d6d' : '#7ae582'}">${puestos.map((p) => (p === 'artillero2' ? 'ART. TRASERO' : NOMBRE_PUESTO[p])).join(' + ')}</span>`
    + `<span class="guion">·</span>` + vidaNaves(f);
}

// Barra de vida de cada nave, igual para todos (también el villano y el radar).
// Con dos naves salen las dos.
// Barra de lo que queda de oleada (igual que la de la vida): con villano es tiempo, sin villano enemigos
function barraOleada(f) {
  const q = Math.max(0, Math.min(1, f.qo ?? 0));
  const etiqueta = `OLEADA ${f.ol}${f.meta ? '/' + f.meta : ''}`;
  if (f.f !== 'combate') return `<span style="color:#ffd23f">${etiqueta}</span>`;
  const resto = f.tiempo != null ? `${f.tiempo}s` : `${Math.round(q * 100)}%`;
  return `<span class="vida-nave"><b style="color:#ffd23f">${etiqueta}</b>`
    + `<span class="vida-barra"><i style="width:${Math.round(q * 100)}%;background:#ffd23f"></i></span>`
    + `<b style="color:#ffd23f">${resto}</b></span>`;
}

function vidaNaves(f) {
  return (f.naves || []).map((n, i) => {
    const c = Math.max(0, Math.round(n.casco));
    const color = !n.viva ? '#6c757d' : c > 50 ? '#7ae582' : c > 25 ? '#ffd23f' : '#ff4d6d';
    const etiqueta = f.naves.length > 1 ? `NAVE ${i + 1}` : 'NAVE';
    return `<span class="vida-nave${c <= 25 && n.viva ? ' peligro' : ''}"><b>${etiqueta}</b>`
      + `<span class="vida-barra"><i style="width:${c}%;background:${color}"></i></span>`
      + `<b style="color:${color}">${n.viva ? c + '%' : '💥'}</b></span>`;
  }).join(' ');
}

export function estadoBotones(vista) {
  const p = new Set(vista.nvPuestos || []);
  const nave = naveAhora(vista, vista.nvNave);
  const oculto = { oculto: true };
  const b = { a: oculto, b: oculto, c: oculto, d: oculto };
  let pista = '';
  if (p.has('villano')) {
    b.a = { texto: 'LANZAR' }; b.b = { texto: '◀ CARTA' }; b.c = { texto: 'CARTA ▶' };
    pista = 'Joystick: mover la mirilla';
  } else if (p.has('todo')) { b.a = { texto: 'FUEGO' }; b.b = { texto: 'ESCUDO' }; pista = 'Joystick: mover la nave'; }
  else if (p.has('piloto') && p.has('escudos')) {
    b.a = { texto: '▲ DELANTE' }; b.b = { texto: '▼ DETRÁS' }; b.c = { texto: '◀ IZQ.' }; b.d = { texto: 'DER. ▶' };
    pista = 'Joystick: mover · botones: escudos';
  } else if (p.has('piloto')) pista = 'Joystick: mover la nave';
  else if (p.has('radar') && p.has('artillero')) { b.a = { texto: 'FUEGO' }; pista = 'Joystick: apuntar'; }
  else if (p.has('radar')) {
    const q = nave && nave.rd && nave.rd.q;
    if (q) { b.a = { texto: `A: ${q.op[0]}`, resaltado: true }; b.b = { texto: `B: ${q.op[1]}`, resaltado: true }; b.c = { texto: `C: ${q.op[2]}`, resaltado: true }; }
    b.d = { texto: '¡ALERTA!' };
    pista = 'Joystick ◀ ▶: sintonizar';
  } else if (p.has('artillero') || p.has('artillero2')) {
    const m = nave && nave.mun && nave.mun[p.has('artillero2') ? 1 : 0];
    b.a = { texto: 'FUEGO', apagado: !!(m && m.s) };
    if (m && m.s) { b.b = { texto: SIMBOLO.b, resaltado: m.s[m.p] === 'b' }; b.c = { texto: SIMBOLO.c, resaltado: m.s[m.p] === 'c' }; b.d = { texto: SIMBOLO.d, resaltado: m.s[m.p] === 'd' }; }
    pista = 'Joystick: apuntar';
  } else if (p.has('escudos')) { b.a = { texto: 'CARGAR' }; pista = 'Joystick: escudo hacia ese lado'; }
  else if (p.has('ingeniero')) {
    b.a = { texto: '+MOTOR' }; b.b = { texto: '+ARMAS' }; b.c = { texto: '+ESCUDOS' };
    b.d = { texto: 'VENTILAR', resaltado: !!(nave && nave.pr > 75) };
    pista = 'Joystick: flechas de reparación';
  }
  return { ...b, pista };
}

export const margenLado = 45;
