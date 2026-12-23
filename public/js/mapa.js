// ============================================================
//  mapa.js — Dibuja los elementos de un mapa (sirve para todos los modos)
// ------------------------------------------------------------
//  Lo que está "en el suelo" (zonas, flechas, trampolines, portales)
//  se dibuja primero. Lo que tiene altura (setas, cajas, muros) se
//  añade a la lista de "cosas" para que juego.js lo ordene por
//  profundidad junto con los personajes: así puedes pasar por
//  detrás de una caja y te tapa.
// ============================================================

import { posMuro } from './compartido/fisica.mjs';
import * as E3 from './estadio.js';

const LINEA = '#1b1b2f';
const ALTURA_CAJA = 55;
const ALTURA_MURO = 45;

// ---------- suelo ----------
let parque = null;
export function dibujarSuelo(ctx, mapa, t, vista = null) {
  const W = mapa.ancho, H = mapa.alto;
  if (vista && vista.escala) {
    const e = vista.escala, clave = [vista.ancho, vista.alto, vista.dpr, W, H].join();
    if (!parque || parque.clave !== clave) { const mx = vista.ancho / e / 2 + 14, my = vista.alto / e / 2 + 14, cx = W / 2, cy = H / 2 - 65; parque = E3.hornearEstadio({ tema: 'parque', W, H, F: 30, gI: 0, gD: 0, x0: cx - mx, x1: cx + mx, y0: cy - my, y1: cy + my, k: Math.min(e * vista.dpr, 2.2) }); parque.clave = clave; }
    ctx.drawImage(parque.cv, parque.x0, parque.y0, parque.an, parque.al); dibujarElementosSuelo(ctx, mapa, t); return;
  }

  // Valla exterior
  ctx.fillStyle = '#ffb703';
  ctx.strokeStyle = LINEA;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-34, -34, W + 68, H + 68, 40); ctx.fill(); ctx.stroke();

  ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 18); ctx.clip();

  // Césped a rayas
  const franjas = 10;
  for (let i = 0; i < franjas; i++) {
    ctx.fillStyle = i % 2 ? '#52b788' : '#5fc495';
    ctx.fillRect((W / franjas) * i, 0, W / franjas + 1, H);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 110, 0, Math.PI * 2); ctx.stroke();

  dibujarElementosSuelo(ctx, mapa, t);
  ctx.restore();

  ctx.lineWidth = 6; ctx.strokeStyle = LINEA;
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 18); ctx.stroke();
}

// Zonas, flechas, trampolines, portales y sombras (lo usan todos los modos)
export function dibujarElementosSuelo(ctx, mapa, t) {
  for (const z of mapa.zonas || []) dibujarZona(ctx, z, t);
  for (const a of mapa.aceleradores || []) dibujarAcelerador(ctx, a, t);
  for (const tr of mapa.trampolines || []) dibujarTrampolin(ctx, tr, t);
  (mapa.portales || []).forEach((p, i) => {
    const color = ['#b388ff', '#ff9f1c', '#2ee6c9'][i % 3];
    dibujarPortal(ctx, p.a, p.r, color, t);
    dibujarPortal(ctx, p.b, p.r, color, t + 0.5);
  });
  // Sombras de lo que tiene altura
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const s of mapa.setas || []) { ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 1.1, s.r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const c of mapa.cajas || []) ctx.fillRect(c.x - c.w / 2 + 8, c.y - c.h / 2 + 8, c.w, c.h);
  for (const m of mapa.muros || []) { const p = posMuro(m, t); ctx.fillRect(p.x - m.w / 2 + 6, p.y - m.h / 2 + 6, m.w, m.h); }
}

// contorno irregular (parece un charco, pero mide lo mismo que la zona de verdad)
function charco(ctx, z, m = 0, am = 9) {
  const hw = z.w / 2 + m, hh = z.h / 2 + m, r = Math.min(54, hw * 0.7, hh * 0.7), n = 64; ctx.beginPath();
  for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.32); const x = z.x + q(c) * (hw - r * 0.12), y = z.y + q(s) * (hh - r * 0.12), o = Math.sin(a * 7 + z.x) * am * 0.5 + Math.sin(a * 13 + z.y) * am * 0.35; ctx.lineTo(x + c * o, y + s * o); } ctx.closePath();
}
const zonas = new Map();
// lo fijo de cada zona se pinta una vez en su propio lienzo
function zonaFija(ctx, z) {
  const M = ctx.getTransform(), k = Math.min(3, Math.max(0.3, Math.round(Math.hypot(M.a, M.b) * 8) / 8)), id = [z.tipo, z.x, z.y, z.w, z.h, k].join(); let q = zonas.get(id); if (q) return q;
  const m = 26, cv = document.createElement('canvas'); cv.width = (z.w + 2 * m) * k; cv.height = (z.h + 2 * m) * k; const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, (-z.x + z.w / 2 + m) * k, (-z.y + z.h / 2 + m) * k); let sem = Math.round(z.x * 7 + z.y * 3) % 9973 + 1; const az = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
  if (z.tipo === 'hielo') {
    charco(c, z, 12, 14); c.fillStyle = 'rgba(248,252,255,0.9)'; c.fill();
    charco(c, z); const g = c.createLinearGradient(z.x - z.w / 2, z.y - z.h / 2, z.x + z.w / 2, z.y + z.h / 2); g.addColorStop(0, '#c9efff'); g.addColorStop(0.5, '#8fcfee'); g.addColorStop(1, '#bfe9fb'); c.fillStyle = g; c.fill(); c.save(); charco(c, z); c.clip();
    for (let i = 0; i < 26; i++) { const x = z.x + (az() - 0.5) * z.w, y = z.y + (az() - 0.5) * z.h, r = 20 + az() * 90, q2 = c.createRadialGradient(x, y, 0, x, y, r); q2.addColorStop(0, az() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(60,140,190,0.22)'); q2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q2; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 15; i++) { let x = z.x + (az() - 0.5) * z.w, y = z.y + (az() - 0.5) * z.h, a = az() * 6.28; c.strokeStyle = `rgba(255,255,255,${0.5 + az() * 0.4})`; c.lineWidth = 1 + az() * 2.4; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 6; j++) { a += (az() - 0.5) * 1.2; x += Math.cos(a) * 26; y += Math.sin(a) * 26; c.lineTo(x, y); if (az() < 0.3) { c.moveTo(x, y); c.lineTo(x + Math.cos(a + 0.9) * 22, y + Math.sin(a + 0.9) * 22); c.moveTo(x, y); } } c.stroke(); }
    for (let i = 0; i < 9; i++) { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; const x = z.x + (az() - 0.5) * z.w * 0.8, y = z.y + (az() - 0.5) * z.h * 0.8; c.beginPath(); c.arc(x, y, 40 + az() * 60, az() * 6, az() * 6 + 1.3); c.stroke(); } c.restore();
  } else {
    charco(c, z, 9, 16); c.fillStyle = 'rgba(96,66,40,0.55)'; c.fill(); charco(c, z); const g = c.createRadialGradient(z.x, z.y, 10, z.x, z.y, Math.max(z.w, z.h) * 0.6); g.addColorStop(0, '#6a4629'); g.addColorStop(1, '#8b6240'); c.fillStyle = g; c.fill(); c.save(); charco(c, z); c.clip();
    for (let i = 0; i < 70; i++) { c.fillStyle = az() > 0.5 ? 'rgba(50,30,15,0.22)' : 'rgba(180,140,100,0.18)'; c.beginPath(); c.ellipse(z.x + (az() - 0.5) * z.w, z.y + (az() - 0.5) * z.h, 6 + az() * 26, 4 + az() * 10, az() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < 5; i++) { const x = z.x + (az() - 0.5) * z.w * 0.6, y = z.y + (az() - 0.5) * z.h * 0.7, r = 16 + az() * 22; c.fillStyle = '#4a2f1b'; c.beginPath(); c.ellipse(x, y, r * 1.5, r * 0.7, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(190,215,235,0.35)'; c.beginPath(); c.ellipse(x - r * 0.2, y - r * 0.14, r * 0.95, r * 0.32, -0.1, 0, 7); c.fill(); } c.restore();
  }
  q = { cv, x: z.x - z.w / 2 - m, y: z.y - z.h / 2 - m, w: z.w + 2 * m, h: z.h + 2 * m }; if (zonas.size > 40) zonas.clear(); zonas.set(id, q); return q;
}
function dibujarZona(ctx, z, t) {
  const q = zonaFija(ctx, z); ctx.drawImage(q.cv, q.x, q.y, q.w, q.h);
  ctx.save(); charco(ctx, z); ctx.clip(); const x = z.x - z.w / 2, y = z.y - z.h / 2;
  if (z.tipo === 'hielo') {            // un brillo que cruza y destellos
    const o = ((t * 0.16) % 1.6 - 0.3) * (z.w + z.h), g = ctx.createLinearGradient(x + o - 90, y, x + o + 90, y + 60); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, z.w, z.h);
    for (let k = 0; k < 7; k++) { const f = (t * 0.5 + k * 0.29) % 1, r = Math.sin(f * Math.PI) * 10, px = x + ((k * 173 + Math.floor(t * 0.5 + k * 0.29) * 91) % z.w), py = y + ((k * 97 + Math.floor(t * 0.5 + k * 0.29) * 57) % z.h); ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, rr = j % 2 ? r * 0.25 : r; ctx.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } ctx.fill(); }
  } else for (let k = 0; k < 8; k++) { // burbujas de barro
    const f = (t * 0.6 + k * 0.37) % 1, bx = x + ((k * 137 + 40) % z.w), by = y + ((k * 71 + 30) % z.h), r = 4 + f * 12; ctx.globalAlpha = 1 - f * f; ctx.fillStyle = '#7a5434'; ctx.beginPath(); ctx.ellipse(bx, by, r, r * 0.75, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,235,210,0.5)'; ctx.beginPath(); ctx.ellipse(bx - r * 0.3, by - r * 0.3, r * 0.25, r * 0.16, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function dibujarAcelerador(ctx, a, t) {
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.ang);
  // si está girado 90º, intercambiamos ancho y alto para que la flecha vaya a lo largo
  const largo = Math.abs(Math.cos(a.ang)) > 0.5 ? a.w : a.h, ancho = Math.abs(Math.cos(a.ang)) > 0.5 ? a.h : a.w;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.roundRect(-largo / 2 - 5, -ancho / 2 - 5, largo + 10, ancho + 10, 16); ctx.fill();
  const g = ctx.createLinearGradient(-largo / 2, 0, largo / 2, 0); g.addColorStop(0, '#1c2036'); g.addColorStop(1, '#33385c'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-largo / 2, -ancho / 2, largo, ancho, 13); ctx.fill(); ctx.strokeStyle = '#8f98b8'; ctx.lineWidth = 4; ctx.stroke(); ctx.save(); ctx.clip();
  // galones de luz que corren hacia delante
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const paso = 46, d = (t * 150) % paso;
  for (let p = -largo / 2 - paso + d; p < largo / 2 + paso; p += paso) { const f = (p + largo / 2) / largo, luz = Math.max(0, Math.min(1, f * 1.2 + 0.15)); for (const [w, c2] of [[17, `rgba(255,150,30,${0.28 * luz})`], [8, `rgba(255,${190 + luz * 40},70,${0.35 + luz * 0.65})`]]) { ctx.strokeStyle = c2; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p - 12, -ancho * 0.28); ctx.lineTo(p + 8, 0); ctx.lineTo(p - 12, ancho * 0.28); ctx.stroke(); } }
  ctx.restore(); ctx.fillStyle = '#c9d0e6'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * (largo / 2 - 9), sy * (ancho / 2 - 9), 3, 0, 7); ctx.fill(); } ctx.restore();
}

function dibujarTrampolin(ctx, tr, t) {
  if (E3.trampolin(ctx, tr, t)) return;
  const bote = Math.abs(Math.sin(t * 4)) * 3;
  ctx.save();
  ctx.translate(tr.x, tr.y);
  ctx.fillStyle = '#1b1b2f';
  ctx.beginPath(); ctx.ellipse(0, 6, tr.r + 4, (tr.r + 4) * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5a8a';
  ctx.beginPath(); ctx.ellipse(0, 0, tr.r + 4, (tr.r + 4) * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath(); ctx.ellipse(0, bote, tr.r - 8, (tr.r - 8) * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  // muelles dibujados como rayas
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * (tr.r - 8), Math.sin(ang) * (tr.r - 8) * 0.55 + bote);
    ctx.lineTo(Math.cos(ang) * (tr.r + 2), Math.sin(ang) * (tr.r + 2) * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

function dibujarPortal(ctx, p, r, color, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.6);
  ctx.fillStyle = '#1b1b2f';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  // espiral que gira
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (let brazo = 0; brazo < 3; brazo++) {
    ctx.beginPath();
    for (let k = 0; k < 24; k++) {
      const ang = k * 0.25 + brazo * (Math.PI * 2 / 3) - t * 4;
      const rr = (k / 24) * (r - 4);
      const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.lineWidth = 6; ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// ---------- cosas con altura (se ordenan con los personajes) ----------
export function objetosMapa(ctx, mapa, t, cosas) {
  for (const s of mapa.setas || []) cosas.push({ y: s.y, dibujar: () => dibujarSeta(ctx, s, t) });
  for (const c of mapa.cajas || []) cosas.push({ y: c.y + c.h / 2, dibujar: () => dibujarCaja(ctx, c) });
  for (const m of mapa.muros || []) {
    const p = posMuro(m, t);
    cosas.push({ y: p.y + m.h / 2, dibujar: () => dibujarMuro(ctx, p.x, p.y, m) });
  }
}

function dibujarSeta(ctx, s, t) {
  if (E3.seta(ctx, s, t)) return;
  const bote = Math.sin(t * 3 + s.x) * 2;
  ctx.fillStyle = '#fff3d6'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(s.x - s.r * 0.45, s.y - s.r * 1.1, s.r * 0.9, s.r * 1.1, 10); ctx.fill(); ctx.stroke();
  const cy = s.y - s.r * 1.05 + bote;
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.ellipse(s.x, cy, s.r * 1.15, s.r * 0.75, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const [dx, dy, r] of [[-0.5, -0.25, 0.16], [0.15, -0.5, 0.13], [0.55, -0.2, 0.12]]) {
    ctx.beginPath(); ctx.arc(s.x + dx * s.r, cy + dy * s.r, r * s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = LINEA;
  ctx.beginPath(); ctx.arc(s.x - 7, s.y - s.r * 0.55, 3.5, 0, Math.PI * 2); ctx.arc(s.x + 7, s.y - s.r * 0.55, 3.5, 0, Math.PI * 2); ctx.fill();
}

function dibujarCaja(ctx, c) {
  if (E3.cajaMadera(ctx, c)) return;
  const x = c.x - c.w / 2, y = c.y - c.h / 2, A = ALTURA_CAJA;
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  // cara de delante
  ctx.fillStyle = '#b5713c';
  ctx.beginPath(); ctx.rect(x, y + c.h - A, c.w, A); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + c.h - A); ctx.lineTo(x + c.w, y + c.h); ctx.moveTo(x + c.w, y + c.h - A); ctx.lineTo(x, y + c.h); ctx.stroke();
  // tapa (arriba)
  ctx.fillStyle = '#d99a5b';
  ctx.beginPath(); ctx.rect(x, y - A, c.w, c.h); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(27,27,47,0.4)'; ctx.lineWidth = 3;
  for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + 6, y - A + (c.h / 3) * k); ctx.lineTo(x + c.w - 6, y - A + (c.h / 3) * k); ctx.stroke(); }
}

export function dibujarMuro(ctx, cx, cy, m, colorTapa = null) {
  if (E3.muro(ctx, cx, cy, m, colorTapa)) return;
  colorTapa = colorTapa || '#adb5bd';
  const x = cx - m.w / 2, y = cy - m.h / 2, A = ALTURA_MURO;
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.fillStyle = '#6c757d';
  ctx.beginPath(); ctx.rect(x, y + m.h - A, m.w, A); ctx.fill(); ctx.stroke();
  // rayas de peligro en la cara de delante
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y + m.h - A, m.w, A); ctx.clip();
  ctx.fillStyle = '#ffd23f';
  for (let k = -2; k < m.w / 20 + 2; k++) {
    ctx.beginPath();
    ctx.moveTo(x + k * 28, y + m.h); ctx.lineTo(x + k * 28 + 14, y + m.h); ctx.lineTo(x + k * 28 + 14 + A, y + m.h - A); ctx.lineTo(x + k * 28 + A, y + m.h - A);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeRect(x, y + m.h - A, m.w, A);
  ctx.fillStyle = colorTapa;
  ctx.beginPath(); ctx.rect(x, y - A, m.w, m.h); ctx.fill(); ctx.stroke();
}
