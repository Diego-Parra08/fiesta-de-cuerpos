// ============================================================
//  titere.js — La marioneta: un títere de madera con hilos
// ------------------------------------------------------------
//  Miembros torneados con sus bolas y pasadores de latón, chaleco
//  con botones y gorguera, cara pintada con mandíbula que se abre y,
//  arriba, la cruceta que mueven unas manos con guantes blancos.
//  La física (server/modos/marioneta.js) da 11 puntos:
//    0 cabeza · 1 cuello · 2 cadera · 3-4 brazo izq. · 5-6 brazo der.
//    7-8 pierna izq. · 9-10 pierna der.   (codo/rodilla y mano/pie)
//  Cada extremidad lleva el color de quien la mueve.
// ============================================================
const LINEA = '#2a1b12', PI = Math.PI;
export const MIEMBROS = { bi: [1, 3, 4], bd: [1, 5, 6], pi: [2, 7, 8], pd: [2, 9, 10] };

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
// tono(color, k): k > 0 hacia blanco, k < 0 hacia negro
export function tono(hex, k) { const c = hex[0] === '#' ? rgb(hex) : [200, 200, 200], m = k > 0 ? 255 : 0, q = Math.abs(k); return `rgb(${c.map((v) => cl(v + (m - v) * q)).join(',')})`; }
const MADERA = '#d9a066', MADERA_O = '#a8713c';

// degradado a lo ancho de una pieza (da volumen de torno)
function torno(ctx, w, color) { const g = ctx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, tono(color, -0.42)); g.addColorStop(0.28, tono(color, 0.06)); g.addColorStop(0.42, tono(color, 0.42)); g.addColorStop(0.6, color); g.addColorStop(1, tono(color, -0.5)); return g; }

// pieza torneada de A a B: perfil [[k 0..1, media anchura]…]
function pieza(ctx, a, b, perfil, color, dibuja = null, borde = 2.6) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 0.001;
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(dy, dx) - PI / 2);       // la pieza cuelga hacia abajo
  const w = Math.max(...perfil.map((p) => p[1])), P = perfil.map(([k, r]) => [k * L, r]);
  const traza = () => { ctx.beginPath(); ctx.moveTo(-P[0][1], P[0][0]); for (let i = 1; i < P.length; i++) { const [y0, r0] = P[i - 1], [y1, r1] = P[i], m = (y0 + y1) / 2; ctx.bezierCurveTo(-r0, m, -r1, m, -r1, y1); } ctx.lineTo(P[P.length - 1][1], P[P.length - 1][0]); for (let i = P.length - 1; i > 0; i--) { const [y0, r0] = P[i], [y1, r1] = P[i - 1], m = (y0 + y1) / 2; ctx.bezierCurveTo(r0, m, r1, m, r1, y1); } ctx.closePath(); };
  traza(); ctx.fillStyle = torno(ctx, w, color); ctx.fill();
  if (dibuja) { ctx.save(); traza(); ctx.clip(); dibuja(ctx, L, w); ctx.restore(); }
  traza(); ctx.lineWidth = borde; ctx.strokeStyle = LINEA; ctx.stroke();
  ctx.restore();
}
function bola(ctx, x, y, r, color, borde = 2.4) { const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r); g.addColorStop(0, tono(color, 0.65)); g.addColorStop(0.45, color); g.addColorStop(1, tono(color, -0.45)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = borde; ctx.strokeStyle = LINEA; ctx.stroke(); }
// articulación: bola de madera con su pasador de latón
function junta(ctx, p, r, color) { bola(ctx, p.x, p.y, r, color); ctx.fillStyle = '#f6cf5a'; ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.36, 0, 7); ctx.fill(); ctx.stroke(); }
const vetas = (ctx, L, w, sem = 1) => { ctx.strokeStyle = 'rgba(110,62,24,0.32)'; ctx.lineWidth = 0.9; for (let k = 0; k < 3; k++) { const x = -w * 0.6 + k * w * 0.55 + Math.sin(sem + k) * 1.2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 2, L * 0.3, x - 2, L * 0.6, x + 1, L); ctx.stroke(); } };

function miembro(ctx, o, l) {
  const [a, b, c] = MIEMBROS[l].map(o.P), col = o.colorParte(l), pier = l[0] === 'p', gr = pier ? 1.12 : 1;
  if (o.mias.has(l)) { // la que mueves tú: aura que late
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const [an, al] of [[34, 0.16], [26, 0.32], [20, 0.55]]) { ctx.strokeStyle = `rgba(255,255,255,${al * (0.75 + 0.25 * Math.sin(o.t * 8))})`; ctx.lineWidth = an; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke(); } ctx.restore();
  }
  const rayas = (cx, L, w) => { cx.fillStyle = 'rgba(255,255,255,0.45)'; for (const k of [0.3, 0.62]) cx.fillRect(-w - 2, L * k, w * 2 + 4, 3); cx.fillStyle = 'rgba(0,0,0,0.14)'; cx.fillRect(-w - 2, L * 0.86, w * 2 + 4, 4); };
  // de arriba (manga o pernera, del color del que la lleva) y de abajo (madera, con un puño del mismo color)
  pieza(ctx, a, b, [[0, 5.2 * gr], [0.25, 8.6 * gr], [0.7, 7 * gr], [0.94, 7.6 * gr], [1, 5 * gr]], col, rayas);
  pieza(ctx, b, c, pier ? [[0, 4.6], [0.3, 7.4], [0.72, 5.4], [0.92, 5.8], [1, 4.6]] : [[0, 4.2], [0.3, 6.6], [0.75, 4.4], [0.9, 5], [1, 4]], MADERA, (cx, L, w) => { vetas(cx, L, w, a.x * 0.01); cx.fillStyle = col; cx.fillRect(-w - 2, L * (pier ? 0.55 : 0.72), w * 2 + 4, L * (pier ? 0.45 : 0.2)); cx.fillStyle = 'rgba(255,255,255,0.35)'; cx.fillRect(-w - 2, L * (pier ? 0.55 : 0.72), w * 0.9, L); cx.strokeStyle = LINEA; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(-w - 2, L * (pier ? 0.55 : 0.72)); cx.lineTo(w + 2, L * (pier ? 0.55 : 0.72)); cx.stroke(); });
  junta(ctx, b, 5.6 * gr, MADERA_O);
  const an = Math.atan2(c.y - b.y, c.x - b.x);
  if (pier) { // zapato de punta redonda, con suela y hebilla
    ctx.save(); ctx.translate(c.x, c.y); const incl = Math.max(-0.7, Math.min(0.7, (an - PI / 2) * 0.55)); ctx.rotate(incl); ctx.scale(o.fa, 1);
    ctx.beginPath(); ctx.moveTo(-9, -5); ctx.quadraticCurveTo(-2, -8.5, 4, -5); ctx.quadraticCurveTo(12, -5.5, 18, -1.5); ctx.quadraticCurveTo(24, 3.5, 18.5, 7.5); ctx.lineTo(-9, 7.5); ctx.quadraticCurveTo(-13, 1.5, -9, -5); ctx.closePath(); const g = ctx.createLinearGradient(0, -8, 0, 8); g.addColorStop(0, tono(col, 0.25)); g.addColorStop(0.5, tono(col, -0.25)); g.addColorStop(1, tono(col, -0.6)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = LINEA; ctx.stroke();
    ctx.fillStyle = '#3b2618'; ctx.beginPath(); ctx.roundRect(-10.5, 6, 31, 4, 2); ctx.fill(); ctx.fillStyle = '#f6cf5a'; ctx.fillRect(1, -5, 5, 5); ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 1; ctx.strokeRect(1, -5, 5, 5); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(14, -0.5, 4, 1.8, 0.3, 0, 7); ctx.fill(); ctx.restore();
  } else { // mano de madera: abierta con dedos o cerrada agarrando
    const cerrada = o.ag[l === 'bi' ? 0 : 1]; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(an - PI / 2);
    ctx.fillStyle = MADERA; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    if (cerrada) { bola(ctx, 0, 4, 7.6, MADERA, 2.2); ctx.lineWidth = 1.6; ctx.strokeStyle = LINEA; for (const y of [1.2, 4.2, 7.2]) { ctx.beginPath(); ctx.moveTo(1, y); ctx.lineTo(7, y); ctx.stroke(); } }
    else { for (const [x, L, r] of [[-5, 10, -0.28], [-1.7, 13, -0.08], [1.9, 12.4, 0.1], [5.2, 9.6, 0.3]]) { ctx.save(); ctx.translate(x * 0.75, 5); ctx.rotate(-r); ctx.beginPath(); ctx.roundRect(-1.9, 0, 3.8, L, 1.9); ctx.fill(); ctx.stroke(); ctx.restore(); } ctx.save(); ctx.translate(-5 * o.fa, 2); ctx.rotate(0.95 * o.fa); ctx.beginPath(); ctx.roundRect(-2, 0, 4, 9, 2); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.beginPath(); ctx.ellipse(0, 3, 6.4, 6.2, 0, 0, 7); const g = ctx.createRadialGradient(-2, 1, 1, 0, 3, 7); g.addColorStop(0, tono(MADERA, 0.45)); g.addColorStop(1, tono(MADERA, -0.18)); ctx.fillStyle = g; ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
}

// chaleco con solapas, camisa, botones, pajarita y faldones; calzón con cinturón
function cuerpo(ctx, o) {
  const a = o.P(1), b = o.P(2), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, C = o.color, f = o.fa;
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(dy, dx) - PI / 2); const s = Math.max(0.7, Math.min(1.25, L / 48)); ctx.scale(1, s);
  // calzón abombado
  ctx.beginPath(); ctx.moveTo(-15, 36); ctx.quadraticCurveTo(-21, 50, -13, 60); ctx.quadraticCurveTo(-4, 62, 0, 55); ctx.quadraticCurveTo(4, 62, 13, 60); ctx.quadraticCurveTo(21, 50, 15, 36); ctx.closePath(); let g = ctx.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, tono(C, -0.7)); g.addColorStop(0.4, tono(C, -0.35)); g.addColorStop(1, tono(C, -0.75)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = LINEA; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.13)'; for (const x of [-10, -3, 4, 11]) ctx.fillRect(x, 38, 2, 22);
  // torso
  const torso = () => { ctx.beginPath(); ctx.moveTo(-13, -4); ctx.quadraticCurveTo(-23, 0, -21.5, 13); ctx.quadraticCurveTo(-20.5, 27, -16, 42); ctx.quadraticCurveTo(0, 46, 16, 42); ctx.quadraticCurveTo(20.5, 27, 21.5, 13); ctx.quadraticCurveTo(23, 0, 13, -4); ctx.closePath(); };
  torso(); g = ctx.createLinearGradient(-22, 0, 22, 0); g.addColorStop(0, tono(C, -0.45)); g.addColorStop(0.3, tono(C, 0.08)); g.addColorStop(0.45, tono(C, 0.3)); g.addColorStop(0.7, C); g.addColorStop(1, tono(C, -0.5)); ctx.fillStyle = g; ctx.fill();
  ctx.save(); torso(); ctx.clip();
  // rombos de arlequín en el costado, y la camisa blanca con botones
  ctx.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 2; y < 46; y += 11) for (const x of [-17, 17]) { ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 5, y); ctx.fill(); }
  const cx = f * 5; ctx.beginPath(); ctx.moveTo(cx - 9, -6); ctx.lineTo(cx + 9, -6); ctx.lineTo(cx + 2.5, 38); ctx.lineTo(cx - 2.5, 38); ctx.closePath(); ctx.fillStyle = '#fbf5e6'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = LINEA; ctx.stroke();
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + d * 9, -6); ctx.lineTo(cx + d * 15, 5); ctx.lineTo(cx + d * 9.5, 8); ctx.lineTo(cx + d * 5, 22); ctx.closePath(); ctx.fillStyle = tono(C, d * f > 0 ? 0.28 : -0.2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-24, 38, 48, 10); ctx.restore();
  for (const y of [12, 21, 30]) { ctx.fillStyle = '#f6cf5a'; ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, y, 2.5, 0, 7); ctx.fill(); ctx.stroke(); }
  torso(); ctx.lineWidth = 2.8; ctx.strokeStyle = LINEA; ctx.stroke();
  // cinturón
  ctx.beginPath(); ctx.roundRect(-17.5, 38, 35, 7, 3); ctx.fillStyle = '#4a2d18'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#f6cf5a'; ctx.beginPath(); ctx.roundRect(cx - 5, 36.8, 10, 9.4, 2); ctx.fill(); ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 1.6; ctx.stroke();
  // gorguera de tela plisada
  const pl = 9; for (let k = 0; k < pl; k++) { const u = (k / (pl - 1)) * 2 - 1, x = u * 17, y = -5 + Math.abs(u) * 3.2 + Math.sin(o.t * 3 + k) * 0.4; ctx.beginPath(); ctx.ellipse(x, y, 4.6, 6.2, u * 0.7, 0, 7); ctx.fillStyle = k % 2 ? '#ffffff' : '#e6ddcf'; ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = LINEA; ctx.stroke(); }
  // pajarita del color del equipo
  ctx.fillStyle = tono(C, 0.15); ctx.lineWidth = 1.8; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx, 1); ctx.quadraticCurveTo(cx + d * 6, -6, cx + d * 10, -4); ctx.quadraticCurveTo(cx + d * 8.4, 1, cx + d * 10, 6); ctx.quadraticCurveTo(cx + d * 6, 7.6, cx, 1); ctx.fill(); ctx.stroke(); } ctx.beginPath(); ctx.arc(cx, 1, 2.6, 0, 7); ctx.fillStyle = tono(C, -0.25); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function cabeza(ctx, o) {
  const c = o.P(0), n = o.P(1), f = o.fa, C = o.color, an = Math.atan2(n.y - c.y, n.x - c.x) - PI / 2, vy = o.boca;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.max(-1.6, Math.min(1.6, an)) * (o.cai ? 1 : 0.8)); ctx.lineJoin = 'round';
  // cuello
  ctx.fillStyle = MADERA_O; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.roundRect(-5.5, 16, 11, 14, 3); ctx.fill(); ctx.stroke();
  // pelo de lana por detrás
  const pelo = tono(C, -0.3); for (let k = 0; k < 9; k++) { const a = PI * (0.86 + k * 0.16), x = Math.cos(a) * 23 - f * 4, y = Math.sin(a) * 22 - 2; ctx.beginPath(); ctx.arc(x, y, 8.5, 0, 7); ctx.fillStyle = k % 2 ? pelo : tono(C, -0.15); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  // oreja
  bola(ctx, -f * 15, 2, 6.2, MADERA, 2.2);
  // mandíbula (se abre) y cara de madera pintada
  const piel = ctx.createRadialGradient(-7, -10, 3, 0, 0, 27); piel.addColorStop(0, '#ffe6c2'); piel.addColorStop(0.55, '#f0bf87'); piel.addColorStop(1, '#bd7f45');
  ctx.fillStyle = '#5a1420'; ctx.beginPath(); ctx.roundRect(f * 6 - 9.5, 8, 19, 9 + vy, 4); ctx.fill();
  if (vy > 2) { ctx.fillStyle = '#e8697c'; ctx.beginPath(); ctx.ellipse(f * 6, 16 + vy * 0.7, 6, 3, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = piel; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(f * 6 - 10, 12 + vy); ctx.lineTo(f * 6 + 10, 12 + vy); ctx.lineTo(f * 6 + 8.4, 23 + vy); ctx.quadraticCurveTo(f * 6, 28 + vy, f * 6 - 8.4, 23 + vy); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-21, -5); ctx.bezierCurveTo(-22, -27, 22, -27, 21, -5); ctx.bezierCurveTo(21, 6, 18, 13, f * 6 + 12, 13); ctx.lineTo(f * 6 - 12, 13); ctx.bezierCurveTo(-18, 13, -21, 6, -21, -5); ctx.closePath(); ctx.fillStyle = piel; ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = LINEA; ctx.stroke();
  // vetas suaves y coloretes
  ctx.strokeStyle = 'rgba(140,84,36,0.25)'; ctx.lineWidth = 1; for (const r of [13, 17]) { ctx.beginPath(); ctx.arc(-f * 6, -10, r, -2.4, -1.2); ctx.stroke(); }
  for (const x of [f * 6 - 11, f * 6 + 10]) { const g = ctx.createRadialGradient(x, 6, 0.5, x, 6, 6); g.addColorStop(0, 'rgba(235,70,70,0.75)'); g.addColorStop(1, 'rgba(235,70,70,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, 6, 6, 0, 7); ctx.fill(); }
  // labio de arriba y las dos rayas de la mandíbula
  ctx.strokeStyle = '#b3202e'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(f * 6 - 7, 11.4); ctx.quadraticCurveTo(f * 6, o.cai ? 9 : 13.6, f * 6 + 7, 11.4); ctx.stroke();
  // ojos grandes pintados con pestañas; en espiral si se ha caído
  for (const k of [-1, 1]) {
    const x = f * 6 + k * 8, y = -4;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 6, 7.4, 0, 0, 7); ctx.fill(); ctx.stroke();
    if (o.cai) { ctx.lineWidth = 1.6; ctx.beginPath(); for (let q = 0; q < 26; q++) { const a = q * 0.55 + o.t * 6, r = q * 0.2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.stroke(); }
    else { const mx = x + f * 2, my = y + 0.8 + Math.sin(o.t * 0.9) * 0.6; ctx.fillStyle = tono(C, -0.1); ctx.beginPath(); ctx.arc(mx, my, 3.7, 0, 7); ctx.fill(); ctx.fillStyle = '#14101a'; ctx.beginPath(); ctx.arc(mx, my, 2.1, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx - 1.2, my - 1.5, 1.2, 0, 7); ctx.fill(); if (o.parpadeo) { ctx.fillStyle = '#eebc85'; ctx.beginPath(); ctx.ellipse(x, y, 6, 7.4, 0, 0, 7); ctx.fill(); ctx.stroke(); } }
    ctx.lineWidth = 1.7; ctx.strokeStyle = LINEA; for (const q of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.moveTo(x + Math.sin(q) * 6, y - Math.cos(q) * 7.4); ctx.lineTo(x + Math.sin(q) * 9, y - Math.cos(q) * 11); ctx.stroke(); }
    ctx.lineWidth = 3; ctx.strokeStyle = tono(C, -0.5); ctx.beginPath(); ctx.moveTo(x - 5, y - 13 + (o.cai ? k * 2.5 : -k * f * -1)); ctx.quadraticCurveTo(x, y - 17, x + 5, y - 13 + (o.cai ? -k * 2.5 : 0)); ctx.stroke();
  }
  // nariz de palo
  ctx.save(); ctx.translate(f * 8, 3); ctx.scale(f, 1); ctx.beginPath(); ctx.moveTo(-2, -4); ctx.quadraticCurveTo(9, -5, 13, -2.6); ctx.quadraticCurveTo(16.4, 0.4, 13, 3); ctx.quadraticCurveTo(8, 4.6, -2, 3.4); ctx.closePath(); const g = ctx.createLinearGradient(0, -5, 0, 4); g.addColorStop(0, '#ffd9ab'); g.addColorStop(1, '#c98a4e'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = LINEA; ctx.stroke(); ctx.fillStyle = 'rgba(230,60,60,0.55)'; ctx.beginPath(); ctx.arc(12.4, 0.2, 2.6, 0, 7); ctx.fill(); ctx.restore();
  // sombrerito de copa ladeado (si nadie lleva otro)
  if (!o.conSombrero) { ctx.save(); ctx.translate(-f * 5, -21); ctx.rotate(-f * 0.24); ctx.fillStyle = '#2b2435'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-11.5, -17); ctx.quadraticCurveTo(0, -21, 11.5, -17); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C; ctx.fillRect(-10.4, -6.5, 20.8, 5); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(-7.5, -17, 3.4, 16); ctx.fillStyle = '#2b2435'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 4.4, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
  // tornillo del que cuelga el hilo
  ctx.fillStyle = '#f6cf5a'; ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(o.conSombrero ? f * 14 : f * 15, -17, 2.3, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// cruceta de madera, hilos y las manos que la llevan
function hilos(ctx, o, delante) {
  const cab = o.P(0), M = o.M, f = o.fa; if (!M) return;
  const punta = (l) => { const c = Math.cos(M.a), s = Math.sin(M.a); return { x: M.x + c * l, y: M.y + s * l }; };
  if (!delante) {
    ctx.lineCap = 'round'; const flojo = o.cai ? 46 : 0;
    for (const [i, l] of [[4, 58], [6, 74], [8, -46], [10, -66], [0, f * 8]]) {
      const p = o.P(i), q = punta(i === 0 ? l : l * f), h = i === 0 ? { x: cab.x + f * 13, y: cab.y - 17 } : i > 6 ? { x: (o.P(i - 1).x), y: o.P(i - 1).y - 4 } : p;
      for (const [w, col] of [[3, 'rgba(30,20,20,0.28)'], [1.5, 'rgba(255,250,235,0.92)']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(q.x, q.y); const mx = (q.x + h.x) / 2, my = (q.y + h.y) / 2; if (flojo) ctx.bezierCurveTo(q.x + flojo * Math.sin(i + o.t), my, h.x + flojo, my + 34, h.x, h.y); else ctx.quadraticCurveTo(mx + Math.sin(o.t * 2.2 + i) * 2.5, my, h.x, h.y); ctx.stroke(); }
    }
    return;
  }
  ctx.save(); ctx.translate(M.x, M.y); ctx.rotate(M.a);
  // palo largo y travesaño
  const palo = (x, y, w, h) => { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#e8b77a'); g.addColorStop(0.5, '#bb7f43'); g.addColorStop(1, '#7c4c22'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = LINEA; ctx.stroke(); };
  palo(-78, -5, 158, 10); for (const x of [58, 74, -46, -66]) { ctx.fillStyle = '#f6cf5a'; ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x * f, 0, 2.4, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.save(); ctx.translate(f * 14, 0); ctx.rotate(PI / 2 - 0.12); palo(-24, -4, 48, 8); ctx.restore();
  // guante blanco con puño del color del equipo
  ctx.translate(-f * 12, -3); ctx.scale(f, 1); ctx.beginPath(); ctx.moveTo(-13, -17); ctx.lineTo(-19, -74); ctx.lineTo(17, -74); ctx.lineTo(12, -17); ctx.closePath(); const g = ctx.createLinearGradient(-18, 0, 18, 0); g.addColorStop(0, tono(o.color, -0.5)); g.addColorStop(0.45, tono(o.color, 0.1)); g.addColorStop(1, tono(o.color, -0.5)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = LINEA; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(-16, -24, 31, 10, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f6cf5a'; ctx.beginPath(); ctx.arc(9, -19, 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#fbfaf6'; ctx.beginPath(); ctx.roundRect(-14, -17, 28, 18, 8); ctx.fill(); ctx.stroke(); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.roundRect(-13.5 + k * 6.7, -8, 7, 17, 3.5); ctx.fillStyle = k % 2 ? '#f1eee6' : '#ffffff'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); } ctx.strokeStyle = 'rgba(42,27,18,0.35)'; ctx.lineWidth = 1.4; for (const x of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(x, -15); ctx.lineTo(x, -9); ctx.stroke(); }
  ctx.restore();
}

/**
 * o = { P(i) -> {x, y}, color (del equipo), colorParte(l), mias: Set, fa: 1|-1, ag: [izq, der], cai, t, conHilos, conSombrero, memo: {} }
 * "memo" guarda lo que se mueve con suavidad entre fotogramas (la cruceta y la boca).
 * entre(): se llama después de la cabeza y antes del brazo de delante (accesorios).
 */
export function dibujarTitere(ctx, o, entre = null) {
  const m = o.memo || {}, cab = o.P(0), man = o.P(4), man2 = o.P(6); ctx.save(); ctx.lineJoin = 'round';
  // la cruceta sigue a la marioneta por arriba, con retraso, y se ladea según sus manos
  const qx = (cab.x * 2 + man.x + man2.x) / 4, qy = cab.y - 168, qa = Math.max(-0.4, Math.min(0.4, ((man2.y + man.y) / 2 - cab.y - 90) * 0.003 * o.fa + (qx - (m.x ?? qx)) * 0.004));
  if (m.x === undefined || Math.abs(qx - m.x) > 260) { m.x = qx; m.y = qy; m.a = 0; m.ay = cab.y; m.boca = 0; }
  m.x += (qx - m.x) * 0.12; m.y += (qy + (o.cai ? 14 : 0) + Math.sin(o.t * 2.4) * 3 - m.y) * 0.1; m.a += (qa - m.a) * 0.1;
  const cae = cab.y - (m.ay ?? cab.y); m.ay = cab.y; m.boca += ((o.cai ? 7 : Math.min(8, Math.abs(cae) * 1.6)) - m.boca) * 0.2; o.boca = m.boca; o.M = o.conHilos ? m : null; o.parpadeo = (o.t % 3.7) < 0.13;
  hilos(ctx, o, false);
  miembro(ctx, o, 'pd'); miembro(ctx, o, 'bd');
  miembro(ctx, o, 'pi'); cuerpo(ctx, o); cabeza(ctx, o);
  if (entre) entre();
  miembro(ctx, o, 'bi'); junta(ctx, { x: o.P(1).x, y: o.P(1).y + 3 }, 6.2, MADERA_O);
  hilos(ctx, o, true);
  ctx.restore();
}
