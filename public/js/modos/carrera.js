// ============================================================
//  modos/carrera.js — Dibujo de SUBASTA Y CARRERA
// ------------------------------------------------------------
//  · TIENDA: una capa encima del juego (HTML) para elegir
//    vehículo, comprar objetos y pedir en secreto un especial.
//  · CARRERA: cámara que te sigue, carretera, peligros, monedas,
//    vehículos dibujados con código y tu personaje encima.
//  · PODIO: tabla con los puntos de la carrera.
// ============================================================

import { PISTAS, ANCHO_PISTA as ANCHO_BASE, muestras, peligros, azarSemilla } from '../compartido/pistas.mjs';

// el ancho de la pista lo decide el servidor según los jugadores
let ANCHO_PISTA = ANCHO_BASE;
import { dibujarPersonaje } from '../personaje.js';
import { sonido, vibrar } from '../audio.js';

const LINEA = '#1b1b2f';
const TEMA = {
  ciudad: { fondo: '#5d6573', borde: '#d9d9d9', asfalto: '#3b3f48', linea: '#ffd23f' },
  playa: { fondo: '#f2d59b', borde: '#ffffff', asfalto: '#7a7064', linea: '#ffffff' },
  volcan: { fondo: '#3b2a2a', borde: '#ff7b2e', asfalto: '#2a2526', linea: '#ffb36b' },
  nieve: { fondo: '#eef6ff', borde: '#d0463c', asfalto: '#6d7886', linea: '#ffffff' },
};

export function iniciar(vista) {
  ANCHO_PISTA = vista.init.anchoPista || ANCHO_BASE;
  vista.car = { foto: null, angulos: new Map(), cartel: null, avisos: [], miEspecial: null, decor: new Map(), tienda: null, firma: '' };
  crearTienda(vista);
}

export function ocultarMandos(vista) {
  const f = vista.car.foto;
  return !f || f.f === 'tienda' || f.f === 'podio' || f.f === 'fin';
}

export function alEstado(vista, foto) {
  vista.car.foto = foto;
  if (foto.f === 'tienda') pintarTienda(vista, foto);
  else if (vista.car.tienda) vista.car.tienda.classList.add('oculto');
}

// ============================================================
//  TIENDA (HTML)
// ============================================================
function crearTienda(vista) {
  const viejo = document.getElementById('tienda-carrera');
  if (viejo) viejo.remove();
  const d = document.createElement('div');
  d.id = 'tienda-carrera';
  d.className = 'oculto';
  (document.getElementById('pantalla-juego') || document.body).appendChild(d);
  vista.car.tienda = d;
  vista.car.firma = '';
  d.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-acc]');
    if (!b || b.disabled) return;
    const acc = b.dataset.acc;
    sonido.clic?.();
    if (acc === 'vehiculo') vista.enviarAccion({ t: 'vehiculo', v: b.dataset.v });
    else if (acc === 'comprar') vista.enviarAccion({ t: 'comprar', o: b.dataset.o });
    else if (acc === 'vender') vista.enviarAccion({ t: 'vender', i: Number(b.dataset.i) });
    else if (acc === 'especial') {
      const e = vista.car.miEspecial === b.dataset.e ? null : b.dataset.e;
      vista.car.miEspecial = e;
      vista.enviarAccion({ t: 'especial', e });
      vista.car.firma = '';
    } else if (acc === 'listo') vista.enviarAccion({ t: 'listo' });
    else if (acc === 'info') { vista.car.info = b.dataset.txt; vista.car.firma = ''; pintarTienda(vista, vista.car.foto); }
  });
}

function pintarTienda(vista, f) {
  const d = vista.car.tienda, I = vista.init;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!d || !yo) return;
  d.classList.remove('oculto');
  if (f.tf < 0.2) vista.car.miEspecial = null;
  const firma = JSON.stringify([yo.v, yo.inv, yo.din, yo.li, f.tt, f.oferta, vista.car.miEspecial, f.j.map((q) => q.li), vista.car.info]);
  if (firma === vista.car.firma) return;
  vista.car.firma = firma;
  const huecos = I.vehiculos[yo.v].huecos || 3;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const listos = f.j.filter((q) => q.li).map((q) => nombre(q.id));
  const vehs = Object.entries(I.vehiculos).map(([id, v]) =>
    `<button class="tc-veh ${yo.v === id ? 'sel' : ''}" data-acc="vehiculo" data-v="${id}"><span>${v.emoji}</span>${v.nombre}</button>`).join('');
  const objs = Object.entries(I.objetos).map(([id, o]) => {
    const puede = yo.din >= o.precio && yo.inv.length < huecos;
    return `<button class="tc-obj" data-acc="comprar" data-o="${id}" ${puede ? '' : 'disabled'}><span>${o.emoji}</span>${o.nombre}<b>${o.precio}</b></button>`;
  }).join('');
  const slots = Array.from({ length: huecos }, (_, k) => yo.inv[k]
    ? `<button class="tc-slot lleno" data-acc="vender" data-i="${k}" title="Tocar para devolver">${I.objetos[yo.inv[k]].emoji}</button>`
    : '<span class="tc-slot"></span>').join('');
  const esp = (f.oferta || []).map((id) => {
    const e = I.especiales[id];
    return `<button class="tc-esp ${vista.car.miEspecial === id ? 'sel' : ''}" data-acc="especial" data-e="${id}"><span>${e.emoji}</span><b>${e.nombre}</b><small>${e.desc}</small></button>`;
  }).join('');
  const v = I.vehiculos[yo.v];
  d.innerHTML = `
    <div class="tc-cab">
      <span>Carrera ${f.n}/${I.carreras} · ${PISTAS[f.pista].nombre}</span>
      <span class="tc-dinero">💰 ${yo.din}</span>
      <span class="tc-tiempo">⏱ ${f.tt}s</span>
    </div>
    <div class="tc-cuerpo">
      <div class="tc-col">
        <h4>Vehículo</h4>
        <div class="tc-vehs">${vehs}</div>
        <p class="tc-desc">${v.emoji} <b>${v.nombre}:</b> ${v.desc}</p>
      </div>
      <div class="tc-col">
        <h4>Tienda <small>(todos tenéis ${I.dinero})</small></h4>
        <div class="tc-objs">${objs}</div>
        <div class="tc-slots">${slots}</div>
        <p class="tc-desc">${vista.car.info || 'Toca un hueco para devolver el objeto.'}</p>
        <div class="tc-ayuda">${Object.values(I.objetos).map((o) => `<button data-acc="info" data-txt="${o.emoji} ${o.nombre}: ${o.desc}">${o.emoji}?</button>`).join('')}</div>
      </div>
      <div class="tc-col">
        <h4>Especial secreto</h4>
        <div class="tc-esps">${esp}</div>
        <p class="tc-desc">Solo te lo llevas si <b>nadie más</b> lo elige.</p>
      </div>
    </div>
    <div class="tc-pie">
      <button class="btn ${yo.li ? 'gris' : ''}" data-acc="listo">${yo.li ? 'Esperando… (tocar para cambiar)' : '¡LISTO!'}</button>
      <span>${listos.length ? '✓ ' + listos.join(', ') : ''}</span>
    </div>`;
}

// ============================================================
//  CARRERA (dibujo con cámara propia)
// ============================================================
function decorado(id) {
  const def = PISTAS[id], az = azarSemilla(id.length * 131 + 7), L = muestras(id), cosas = [];
  for (let k = 0; k < 140; k++) {
    const x = az() * def.ancho, y = az() * def.alto;
    let lejos = true;
    for (let i = 0; i < L.length; i += 3) if (Math.hypot(L[i].x - x, L[i].y - y) < ANCHO_PISTA / 2 + 80) { lejos = false; break; }
    if (lejos) cosas.push({ x, y, t: az(), s: 0.7 + az() * 0.6 });
  }
  return cosas;
}

function dibujarDecor(ctx, id, q, t) {
  ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.s, q.s);
  if (id === 'ciudad') {
    const w = 80 + q.t * 70, h = 70 + q.t * 60;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-w / 2 + 12, -h / 2 + 12, w, h);
    ctx.fillStyle = ['#8d99ae', '#b5838d', '#6d6875', '#e5989b'][Math.floor(q.t * 4)]; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,240,180,0.8)';
    for (let i = -w / 2 + 10; i < w / 2 - 10; i += 22) for (let j = -h / 2 + 10; j < h / 2 - 10; j += 22) ctx.fillRect(i, j, 10, 10);
  } else if (id === 'playa') {
    if (q.t < 0.5) { // sombrilla
      ctx.fillStyle = q.t < 0.25 ? '#ff5a5f' : '#3ec1ff';
      ctx.beginPath(); ctx.arc(0, 0, 45, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; for (let a = 0; a < 6; a++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 45, Math.sin(a) * 45); ctx.stroke(); }
    } else { // palmera
      ctx.fillStyle = '#2d6a4f';
      for (let a = 0; a < 6; a++) { ctx.save(); ctx.rotate(a + t * 0.3 * (q.t - 0.5)); ctx.beginPath(); ctx.ellipse(32, 0, 34, 12, 0, 0, 7); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill();
    }
  } else if (id === 'volcan') {
    ctx.fillStyle = '#5a4040'; ctx.beginPath(); ctx.moveTo(-40, 20); ctx.lineTo(-10, -30); ctx.lineTo(35, -10); ctx.lineTo(40, 25); ctx.closePath(); ctx.fill();
    if (q.t > 0.6) { ctx.fillStyle = `rgba(255,${120 + Math.sin(t * 3 + q.x) * 40},40,0.8)`; ctx.beginPath(); ctx.ellipse(0, 40, 30, 12, 0, 0, 7); ctx.fill(); }
  } else { // nieve: pinos y muñecos
    if (q.t < 0.75) {
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(40, 30); ctx.lineTo(-40, 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(16, -24); ctx.lineTo(-16, -24); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#9aa'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 10, 26, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -26, 18, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(16, -22); ctx.lineTo(0, -20); ctx.fill();
    }
  }
  ctx.restore();
}

function trazarPista(ctx, L) {
  ctx.beginPath(); ctx.moveTo(L[0].x, L[0].y);
  for (const q of L) ctx.lineTo(q.x, q.y);
  ctx.closePath();
}

export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const C = vista.car, f = C.foto;
  if (!f || f.f === 'tienda') {
    ctx.fillStyle = '#1b1b2f'; ctx.fillRect(0, 0, W, H);
    return true;
  }
  const id = f.pista, def = PISTAS[id], tema = TEMA[id], L = muestras(id), pel = peligros(id);
  if (!C.decor.has(id)) C.decor.set(id, decorado(id));
  const t = performance.now() / 1000;
  const jugadores = estado ? estado.jugadores : [];
  const yo = jugadores.find((q) => q.id === vista.miId) || { x: L[0].x, y: L[0].y };

  // cámara: te sigue, un poco por delante de hacia donde vas
  const verAlto = 1050;
  const escala = Math.min(H / verAlto, W / (verAlto * 1.5));
  if (!C.cam) C.cam = { x: yo.x, y: yo.y };
  const angYo = C.angulos.get(vista.miId) ?? 0;
  const ox = yo.x + Math.cos(angYo) * 140, oy = yo.y + Math.sin(angYo) * 140;
  C.cam.x += (ox - C.cam.x) * Math.min(1, dt * 4); C.cam.y += (oy - C.cam.y) * Math.min(1, dt * 4);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  if (vista.temblor > 0) { ctx.translate((Math.random() - 0.5) * vista.temblor, (Math.random() - 0.5) * vista.temblor); vista.temblor = Math.max(0, vista.temblor - dt * 40); }
  ctx.scale(escala, escala);
  ctx.translate(-C.cam.x, -C.cam.y);

  // fondo
  ctx.fillStyle = tema.fondo; ctx.fillRect(-1500, -1500, def.ancho + 3000, def.alto + 3000);
  if (id === 'playa') { // mar al borde
    ctx.fillStyle = '#3ec1ff'; ctx.fillRect(-1500, def.alto - 60, def.ancho + 3000, 1600);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let x = -1500; x < def.ancho + 1500; x += 60) ctx.fillRect(x, def.alto - 66 + Math.sin(x / 50 + t * 2) * 6, 40, 6);
  }
  for (const q of C.decor.get(id)) dibujarDecor(ctx, id, q, t);
  // carretera
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = tema.borde; ctx.lineWidth = ANCHO_PISTA + 26; trazarPista(ctx, L); ctx.stroke();
  ctx.strokeStyle = tema.asfalto; ctx.lineWidth = ANCHO_PISTA; trazarPista(ctx, L); ctx.stroke();
  ctx.strokeStyle = tema.linea; ctx.lineWidth = 6; ctx.setLineDash([40, 40]); trazarPista(ctx, L); ctx.stroke(); ctx.setLineDash([]);
  // meta (cuadros)
  const q0 = L[0];
  ctx.save(); ctx.translate(q0.x, q0.y); ctx.rotate(q0.ang);
  for (let i = -5; i < 5; i++) for (let k = 0; k < 2; k++) { ctx.fillStyle = (i + k) % 2 ? '#ffffff' : '#111111'; ctx.fillRect(k * 14 - 14, i * (ANCHO_PISTA / 10), 14, ANCHO_PISTA / 10); }
  ctx.restore();
  // peligros
  for (const q of pel.lava) {
    const g = ctx.createRadialGradient(q.x, q.y, 5, q.x, q.y, q.r);
    g.addColorStop(0, '#ffe066'); g.addColorStop(0.5, '#ff7b2e'); g.addColorStop(1, '#a3221a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, q.r + Math.sin(t * 3 + q.x) * 3, 0, 7); ctx.fill();
  }
  for (const q of pel.hielo) { ctx.fillStyle = 'rgba(190,235,255,0.75)'; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * 0.75, 0.4, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(q.x - 40, q.y - 20); ctx.lineTo(q.x + 30, q.y + 25); ctx.stroke(); }
  for (const q of pel.agua) { ctx.fillStyle = 'rgba(62,193,255,0.8)'; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * 0.7, 0, 0, 7); ctx.fill(); }
  for (const q of pel.conos) { ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.moveTo(q.x, q.y - 24); ctx.lineTo(q.x + 15, q.y + 10); ctx.lineTo(q.x - 15, q.y + 10); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(q.x - 9, q.y - 6, 18, 5); }
  // monedas, aceite, muros, misiles
  for (const [x, y] of f.mm || []) moneda(ctx, x, y, t);
  for (const [x, y] of f.ac || []) { ctx.fillStyle = 'rgba(20,20,25,0.85)'; ctx.beginPath(); ctx.ellipse(x, y, 58, 40, 0.3, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(160,120,255,0.35)'; ctx.beginPath(); ctx.ellipse(x - 10, y - 8, 20, 9, 0.3, 0, 7); ctx.fill(); }
  for (const [x, y, a] of f.mu || []) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#b5523b'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4; ctx.fillRect(-75, -18, 150, 36); ctx.strokeRect(-75, -18, 150, 36); ctx.strokeStyle = '#7a3324'; ctx.lineWidth = 2; for (let i = -75; i < 75; i += 25) { ctx.beginPath(); ctx.moveTo(i, -18); ctx.lineTo(i, 18); ctx.stroke(); } ctx.restore(); }
  for (const [x, y, a] of f.mi || []) misil(ctx, x, y, a, t);

  // vehículos
  const datos = new Map(f.j.map((q) => [q.id, q]));
  const lista = jugadores.map((p) => ({ p, d: datos.get(p.id) })).filter((o) => o.d).sort((a, b) => a.p.y - b.p.y);
  for (const { p, d } of lista) {
    // ángulo suavizado (llega a 30 fotos/s)
    let a = C.angulos.get(p.id);
    if (a === undefined) a = d.an;
    let dif = d.an - a; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
    a += dif * Math.min(1, dt * 14);
    C.angulos.set(p.id, a);
    vehiculo(ctx, vista, p, d, a, dt, t);
  }
  for (const { p } of lista) vista.dibujarNombre(ctx, { ...p, z: -60 });
  vista.dibujarParticulas(ctx, dt);
  vista.dibujarTextos(ctx, dt);
  ctx.restore();

  pantalla(ctx, vista, f, W, H, dt, L);
  return true;
}

function moneda(ctx, x, y, t) {
  const k = Math.abs(Math.cos(t * 4 + x * 0.01));
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + 18, 16, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, 18 * k + 3, 18, 0, 0, 7); ctx.fill(); ctx.stroke();
  if (k > 0.5) { ctx.fillStyle = '#b8860b'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('€', x, y + 1); }
}

function misil(ctx, x, y, a, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = `rgba(255,${150 + Math.random() * 80},40,0.9)`; ctx.beginPath(); ctx.moveTo(-22, -7); ctx.lineTo(-48 - Math.random() * 15, 0); ctx.lineTo(-22, 7); ctx.fill();
  ctx.fillStyle = '#e63946'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-24, -9); ctx.lineTo(16, -9); ctx.lineTo(30, 0); ctx.lineTo(16, 9); ctx.lineTo(-24, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------
//  Vehículos (vista de arriba) con el personaje encima
// ------------------------------------------------------------
function vehiculo(ctx, vista, p, d, a, dt, t) {
  const info = vista.jugadoresSala.get(p.id) || { color: '#ccc' };
  const V = vista.init.vehiculos[d.v] || { radio: 34 };
  const ef = d.ef || {};
  const col = info.color;
  ctx.save(); ctx.translate(p.x, p.y);
  if (ef.fantasma) ctx.globalAlpha = 0.45;
  if (ef.caido) ctx.globalAlpha = Math.max(0.1, 1 - ef.caido);
  // sombra
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(6, 10, V.radio * 1.15, V.radio * 0.8, 0, 0, 7); ctx.fill();
  if (ef.escudo) { ctx.strokeStyle = `rgba(120,220,255,${0.6 + Math.sin(t * 10) * 0.3})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, V.radio + 22, 0, 7); ctx.stroke(); }
  ctx.save(); ctx.rotate(a);
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  const rueda = (x, y, w = 16, h = 9) => { ctx.fillStyle = '#222'; ctx.fillRect(x - w / 2, y - h / 2, w, h); };
  switch (d.v) {
    case 'moto':
      rueda(-30, 0, 18, 10); rueda(30, 0, 18, 10);
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-26, -10, 52, 20, 8); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(24, -18); ctx.lineTo(24, 18); ctx.stroke(); break;
    case 'camion':
      for (const [x, y] of [[-36, -30], [-36, 30], [10, -30], [10, 30], [38, -30], [38, 30]]) rueda(x, y);
      ctx.fillStyle = '#e9ecef'; ctx.fillRect(-56, -28, 70, 56); ctx.strokeRect(-56, -28, 70, 56);
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(16, -26, 36, 52, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8dadc'; ctx.fillRect(40, -20, 8, 40); break;
    case 'patinete':
      rueda(-26, 0, 12, 8); rueda(26, 0, 12, 8);
      ctx.fillStyle = col; ctx.fillRect(-28, -8, 56, 16); ctx.strokeRect(-28, -8, 56, 16);
      ctx.strokeStyle = '#555'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(26, -20); ctx.lineTo(26, 20); ctx.stroke(); break;
    case 'monociclo':
      ctx.fillStyle = '#222'; ctx.fillRect(-20, -6, 40, 12);
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 14, 18, 0, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'carrito':
      for (const [x, y] of [[-26, -24], [-26, 24], [26, -24], [26, 24]]) rueda(x, y, 10, 7);
      ctx.fillStyle = 'rgba(200,210,220,0.5)'; ctx.strokeStyle = '#9aa5b1'; ctx.lineWidth = 3;
      ctx.fillRect(-32, -26, 60, 52); ctx.strokeRect(-32, -26, 60, 52);
      for (let i = -32; i < 28; i += 10) { ctx.beginPath(); ctx.moveTo(i, -26); ctx.lineTo(i, 26); ctx.stroke(); }
      ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-40, -26); ctx.lineTo(-40, 26); ctx.stroke(); break;
    case 'sofa':
      ctx.fillStyle = '#8d5524'; ctx.beginPath(); ctx.roundRect(-40, -38, 80, 76, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-20, -26, 46, 52, 10); ctx.fill(); ctx.stroke(); break;
    case 'inodoro':
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(-38, -20, 20, 40, 6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(6, 0, 30, 24, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8dadc'; ctx.beginPath(); ctx.ellipse(8, 0, 18, 14, 0, 0, 7); ctx.fill();
      if (ef.turbo) { ctx.fillStyle = `rgba(255,${120 + Math.random() * 100},40,0.9)`; ctx.beginPath(); ctx.moveTo(-38, -12); ctx.lineTo(-80 - Math.random() * 20, 0); ctx.lineTo(-38, 12); ctx.fill(); } break;
    case 'cama':
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(-50, -34, 100, 68, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(-50, -34, 64, 68); ctx.strokeRect(-50, -34, 64, 68);
      ctx.fillStyle = '#f1faee'; ctx.beginPath(); ctx.roundRect(22, -24, 22, 48, 8); ctx.fill(); ctx.stroke(); break;
    case 'pato':
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(-4, 0, 38, 30, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(30, 0, 16, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.moveTo(42, -6); ctx.lineTo(58, 0); ctx.lineTo(42, 6); ctx.fill(); break;
    case 'cesped':
      for (const [x, y] of [[-24, -28], [-24, 28], [24, -28], [24, 28]]) rueda(x, y, 14, 9);
      ctx.fillStyle = '#2d6a4f'; ctx.beginPath(); ctx.roundRect(-32, -26, 64, 52, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-6, 0, 16, 0, 7); ctx.fill(); ctx.stroke();
      if (Math.random() < 0.5) vista.particulasEn(p.x - Math.cos(a) * 40, p.y - Math.sin(a) * 40, 1, ['#52b788', '#95d5b2'], 80); break;
    default: // kart
      for (const [x, y] of [[-24, -28], [-24, 28], [24, -28], [24, 28]]) rueda(x, y);
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-34, -22, 68, 44, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(20, -16, 8, 32);
  }
  // fuego del turbo
  if (ef.turbo && d.v !== 'inodoro') { ctx.fillStyle = `rgba(255,${140 + Math.random() * 90},50,0.85)`; ctx.beginPath(); ctx.moveTo(-V.radio, -9); ctx.lineTo(-V.radio - 30 - Math.random() * 20, 0); ctx.lineTo(-V.radio, 9); ctx.fill(); }
  ctx.restore();
  // el personaje, de pie y mirando hacia donde va
  const anim = vista.animDe(p.id);
  anim.actualizar(dt, { vx: Math.cos(a) * 100, vy: 0, z: 0, mirar: { x: Math.cos(a), y: Math.sin(a) }, expr: p.c });
  dibujarPersonaje(ctx, { color: col, sombrero: info.sombrero, cara: info.cara, quien: info.quien, expr: p.c, anim, z: 0, escala: 0.62 });
  if (ef.invertido) { ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🔄', 0, -130); }
  if (ef.lento) { ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚡', 0, -130); }
  ctx.restore();
}

// ------------------------------------------------------------
//  En pantalla: posición, vuelta, minimapa, cuenta atrás, avisos
// ------------------------------------------------------------
function rotulo(ctx, txt, x, y, tam, color = '#ffffff', alfa = 1) {
  ctx.save(); ctx.globalAlpha = alfa;
  ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = tam / 6; ctx.strokeStyle = LINEA; ctx.strokeText(txt, x, y);
  ctx.fillStyle = color; ctx.fillText(txt, x, y); ctx.restore();
}

function pantalla(ctx, vista, f, W, H, dt, L) {
  const C = vista.car, I = vista.init, base = Math.min(W, H);
  const yo = f.j.find((q) => q.id === vista.miId);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  // minimapa
  const def = PISTAS[f.pista];
  const mw = Math.min(200, W * 0.22), k = mw / def.ancho, mh = def.alto * k, x0 = 10, y0 = 34;
  ctx.save(); ctx.globalAlpha = 0.85;
  ctx.fillStyle = 'rgba(20,20,35,0.8)'; ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, mw + 8, mh + 8, 8); ctx.fill();
  ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 60; ctx.lineJoin = 'round'; trazarPista(ctx, L); ctx.stroke();
  for (const q of f.j) {
    const c = (vista.jugadoresSala.get(q.id) || {}).color || '#ccc';
    ctx.fillStyle = c; ctx.strokeStyle = LINEA; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.id === vista.miId ? 75 : 55, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  if (yo && f.f !== 'podio' && f.f !== 'fin') {
    // posición y vuelta (abajo a la izquierda, encima del joystick)
    const n = f.j.length;
    rotulo(ctx, `${yo.pu}º`, W - base * 0.12, H * 0.2, base * 0.12, yo.pu === 1 ? '#ffd23f' : '#ffffff');
    rotulo(ctx, `/${n}`, W - base * 0.03, H * 0.23, base * 0.05);
    rotulo(ctx, yo.ac ? '¡META!' : `Vuelta ${Math.min(I.vueltas, yo.vu + 1)}/${I.vueltas}`, W - base * 0.1, H * 0.31, base * 0.04);
    rotulo(ctx, `🪙 ${yo.mo}`, x0 + 60, y0 + mh + 26, base * 0.045, '#ffd23f');
  }
  if (f.f === 'salida') {
    const n = Math.max(1, 3 - Math.floor(f.tf));
    rotulo(ctx, String(n), W / 2, H * 0.4, base * 0.2, '#ffffff', 1 - (f.tf % 1) * 0.5);
    rotulo(ctx, PISTAS[f.pista].nombre, W / 2, H * 0.2, base * 0.06, '#ffd23f');
  }
  // tinta de calamar
  if (yo && yo.ef && yo.ef.tinta) {
    const az = (s) => { const x = Math.sin(s * 999) * 10000; return x - Math.floor(x); };
    ctx.fillStyle = `rgba(15,10,25,${Math.min(0.92, yo.ef.tinta)})`;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(az(i + 1) * W, az(i + 7) * H, base * (0.15 + az(i + 3) * 0.15), 0, 7); ctx.fill(); }
  }
  if (yo && yo.ef && yo.ef.invertido) rotulo(ctx, '🔄 ¡CONTROLES AL REVÉS!', W / 2, H * 0.84, base * 0.045, '#ff8080');
  // avisos ("Andrés te ha invertido los controles")
  C.avisos = C.avisos.filter((q) => (q.t += dt) < 3);
  C.avisos.forEach((q, i) => rotulo(ctx, q.txt, W / 2, H * 0.16 + i * base * 0.07, base * 0.045, q.color, Math.min(1, (3 - q.t) * 2)));
  if (C.cartel) {
    C.cartel.t += dt;
    if (C.cartel.t > C.cartel.dur) C.cartel = null;
    else rotulo(ctx, C.cartel.txt, W / 2, H * 0.3, base * 0.08, C.cartel.color, Math.min(1, (C.cartel.dur - C.cartel.t) * 2));
  }
  // podio: tabla de la carrera
  if (f.f === 'podio' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,10,30,0.85)'; ctx.fillRect(W * 0.15, H * 0.08, W * 0.7, H * 0.84);
    rotulo(ctx, `Carrera ${f.n}/${I.carreras} · Resultados`, W / 2, H * 0.15, base * 0.055, '#ffd23f');
    const orden = [...f.j].sort((a, b) => (a.ul?.puesto || 99) - (b.ul?.puesto || 99));
    orden.forEach((q, i) => {
      const y = H * 0.27 + i * Math.min(base * 0.075, (H * 0.6) / orden.length);
      const u = q.ul || { puesto: i + 1, pos: 0, monedas: 0 };
      ctx.save(); ctx.font = `bold ${base * 0.042}px "Trebuchet MS", sans-serif`; ctx.textBaseline = 'middle';
      ctx.fillStyle = q.id === vista.miId ? '#ffd23f' : '#ffffff';
      ctx.textAlign = 'left'; ctx.fillText(`${u.puesto}º  ${nombre(q.id)}`, W * 0.2, y);
      ctx.textAlign = 'right'; ctx.fillText(`+${u.pos} +${u.monedas}🪙   = ${q.pts}`, W * 0.8, y);
      ctx.restore();
    });
  }
}

function cartel(vista, txt, color = '#ffffff', dur = 1.6) { vista.car.cartel = { txt, color, t: 0, dur }; }
function aviso(vista, txt, color = '#ffffff') { vista.car.avisos.push({ txt, color, t: 0 }); if (vista.car.avisos.length > 3) vista.car.avisos.shift(); }

// ============================================================
//  Efectos
// ============================================================
export function efecto(vista, e) {
  const I = vista.init, soyYo = e.id === vista.miId;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  switch (e.t) {
    case 'tienda': vista.car.miEspecial = null; vista.car.info = null; vista.car.firma = ''; return true;
    case 'especiales': {
      const mio = e.res.find((r) => r.piden.includes(vista.miId));
      if (mio) {
        const es = I.especiales[mio.e];
        if (mio.quien === vista.miId) aviso(vista, `${es.emoji} ¡Te llevas el ${es.nombre}!`, '#80ed99');
        else aviso(vista, `${es.emoji} Sin ${es.nombre}: también lo pidió ${mio.piden.filter((x) => x !== vista.miId).map(nombre).join(', ')}`, '#ff8080');
      }
      return true;
    }
    case 'carrera': vista.car.cam = null; vista.car.angulos.clear(); return true;
    case 'ya': cartel(vista, '¡YA!', '#80ed99', 1.2); sonido.pitido?.(); vibrar(80); return true;
    case 'moneda': if (soyYo) sonido.caja?.(); return true;
    case 'vuelta': if (soyYo) cartel(vista, e.v === I.vueltas ? '¡ÚLTIMA VUELTA!' : `Vuelta ${e.v}`, '#ffd23f'); return true;
    case 'meta':
      if (soyYo) { cartel(vista, e.puesto === 1 ? '🏆 ¡HAS GANADO!' : `¡META! ${e.puesto}º`, '#ffd23f', 2.5); sonido.gol?.(); vibrar(200); }
      else aviso(vista, `🏁 ${nombre(e.id)} llega ${e.puesto}º`);
      return true;
    case 'usa':
      if (e.o === 'turbo') sonido.fiu(soyYo ? 1 : 0.4);
      else if (e.o === 'muro' || e.o === 'aceite') sonido.toc(0.6);
      else if (e.o === 'escudo') sonido.poder?.();
      return true;
    case 'especial': {
      const es = I.especiales[e.e];
      aviso(vista, soyYo ? `${es.emoji} ¡${es.nombre}!` : `${es.emoji} ${nombre(e.id)} usa ${es.nombre}`, '#b388ff');
      sonido.poder?.();
      return true;
    }
    case 'te': {
      if (e.a !== vista.miId) return true;
      const txt = e.que === 'misil' ? `🎯 ¡${nombre(e.de)} te ha lanzado un misil!` : `🔄 ${nombre(e.de)} te ha invertido los controles`;
      aviso(vista, txt, '#ff8080'); vibrar(150); sonido.alarma?.();
      return true;
    }
    case 'trompo':
      vista.texto(e.que === 'aceite' ? '¡RESBALÓN!' : e.que === 'misil' ? '¡BOOM!' : '¡TROMPO!', e.x, e.y - 100, '#ffd23f');
      if (soyYo) { vibrar(200); if (e.de && e.de !== vista.miId && e.que === 'aceite') aviso(vista, `🛢️ Has pisado el aceite de ${nombre(e.de)}`, '#ff8080'); }
      sonido.plof(0.7);
      return true;
    case 'boom': vista.particulasEn(e.x, e.y, 18, ['#ff7b2e', '#ffd23f', '#555'], 360, true); vista.temblor = Math.max(vista.temblor, 10); sonido.boom?.(); return true;
    case 'lava': vista.particulasEn(e.x, e.y, 16, ['#ff7b2e', '#ffd23f'], 300); vista.texto('¡LAVA!', e.x, e.y - 100, '#ff7b2e'); sonido.plof(0.8); return true;
    case 'escudo': sonido.toc(0.5); return true;
    case 'choque': sonido.toc(0.4); return true;
    case 'podio': cartel(vista, 'Fin de la carrera', '#ffd23f', 1.2); return true;
    default: return false;
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.car.foto;
  if (!f) return '';
  const yo = f.j.find((q) => q.id === vista.miId);
  return `<span>🏁 Carrera ${f.n}/${vista.init.carreras}</span>` + (yo ? `<span class="meta">⭐ ${yo.pts} puntos</span>` : '');
}

export function estadoBotones(vista) {
  const f = vista.car.foto, I = vista.init;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  const res = {};
  ['a', 'b', 'c', 'd', 'e'].forEach((b, k) => {
    if (k < yo.inv.length) { const o = I.objetos[yo.inv[k]]; res[b] = { texto: `${o.emoji} ${o.nombre.toUpperCase()}` }; }
    else if (k === yo.inv.length && yo.es) res[b] = { texto: '⭐ ESPECIAL', resaltado: true };
    else res[b] = { oculto: true };
  });
  return res;
}
