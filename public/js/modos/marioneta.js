// ============================================================
//  modos/marioneta.js — LA MARIONETA en el móvil
// ------------------------------------------------------------
//  Vista de lado que sigue a la marioneta de TU equipo.
//  Las de los otros equipos se ven como fantasmas.
//  Cada extremidad se pinta del color del jugador que la lleva,
//  y la tuya brilla. Así se sabe a quién gritarle.
//  Como es una vista tan distinta, este modo dibuja la pantalla
//  entera (dibujarEspecial) y tiene su propia interpolación.
// ============================================================

import { sonido, vibrar } from '../audio.js';
import { estrella, dibujarAccesorios } from '../personaje.js';
import { dibujarTitere, MIEMBROS } from '../titere.js';
import { dibujarBocadillo } from '../emotes.js';
import * as D3 from '../decorado3d.js';

const LINEA = '#1b1b2f';
const NOMBRE_PARTE = { bi: 'BRAZO IZQ.', bd: 'BRAZO DER.', pi: 'PIERNA IZQ.', pd: 'PIERNA DER.' };
const AYUDA_PARTE = {
  brazo: 'Joystick: mover la mano · AGARRAR: coger / soltar (llave, palanca, bandeja, cuchara, peldaños) · con la bandeja, la otra mano puede agarrar el vaso para sujetarlo',
  brazos: 'Joystick: mover las dos manos · un botón para agarrar con cada mano',
  pierna: 'PASO cuando te toque (¡turnaos con la otra pierna!) · Joystick ↑: paso alto · ←: hacia atrás · SALTAR: a la vez que la otra pierna',
  piernas: 'PASO IZQ. y PASO DER. alternando (¡si repites pierna, al suelo!) · Joystick ↑: paso alto',
  todo: 'Vas solo: joystick = manos · A/B = pasos (alternando) · C = agarrar · D = saltar',
};
// segmentos de cada extremidad: [desde, codo/rodilla, mano/pie]
const FONDOS = {
  patio: ['#7ec8ff', '#d8f1ff', '#7bc96f'],
  cocina: ['#ffd6a5', '#fff1d6', '#e9c46a'],
  castillo: ['#3a2d6b', '#a77cc9', '#5b4b8a'],
};

export function iniciar(vista) {
  vista.mr = {
    cam: null, particulas: [], anuncio: null, temblor: 0, partePrev: '', textos: [],
    nubes: Array.from({ length: 14 }, (_, i) => ({ x: i * 430 + Math.random() * 200, y: 40 + Math.random() * 140, s: 0.6 + Math.random() * 0.8 })),
    cartel: null, faseAnt: null,
  };
}

// ============================================================
//  Interpolación
// ============================================================
function interpolar(vista) {
  const f = vista.fotos;
  if (!f.length) return null;
  const t = vista.tiempoDibujo();
  let i = f.length - 1;
  while (i > 0 && f[i - 1].t > t) i--;
  const B = f[i], A = i > 0 ? f[i - 1] : B;
  const al = A === B ? 1 : Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t)));
  const mezcla = (a, b) => (a && b && a.length === b.length ? b.map((v, k) => a[k] + (v - a[k]) * al) : b);
  const eq = B.eq.map((e) => {
    const a = A.eq.find((x) => x.id === e.id) || e;
    return {
      ...e, p: mezcla(a.p, e.p),
      ll: e.ll.map((l, k) => (a.ll[k] ? [...mezcla(a.ll[k].slice(0, 2), l.slice(0, 2)), l[2]] : l)),
      ca: e.ca.map((c, k) => (a.ca[k] ? [...mezcla(a.ca[k].slice(0, 2), c.slice(0, 2)), c[2]] : c)),
      ba: e.ba.map((b, k) => (a.ba[k] ? [...mezcla(a.ba[k].slice(0, 2), b.slice(0, 2)), ...b.slice(2)] : b)),
    };
  });
  return { eq, foto: B, tj: A.tj + (B.tj - A.tj) * al };
}

function miEquipo(vista, e) {
  for (const q of e.eq) for (const g of q.gr) if (g.ids.includes(vista.miId)) return { eq: q, grupo: g };
  // espectador: sigue al que va primero
  const lider = e.eq.reduce((m, q) => (!m || q.p[4] > m.p[4] ? q : m), null);
  return { eq: lider, grupo: null };
}

const pt = (q, i) => ({ x: q.p[i * 2], y: q.p[i * 2 + 1] });

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, _estado, dt, W, H) {
  const mr = vista.mr;
  const e = interpolar(vista);
  const C = vista.init.circuito;
  ctx.fillStyle = '#1b1b2f'; ctx.fillRect(0, 0, W, H);
  if (!e || !C) return true;
  const { eq: yo, grupo } = miEquipo(vista, e);
  vista.mrYo = { eq: yo ? yo.id : null, grupo };
  if (!yo) return true;

  // --- cámara: sigue a la cadera, mirando un poco hacia delante ---
  const s = Math.min(H / 470, W / 760);   // la marioneta grande, que se vea bien en el móvil
  const cad = pt(yo, 2);
  const objX = cad.x + yo.fa * 140, objY = Math.min(cad.y - 40, C.sueloY - 120);
  if (!mr.cam) mr.cam = { x: objX, y: objY };
  mr.cam.x += (objX - mr.cam.x) * Math.min(1, dt * 4);
  mr.cam.y += (objY - mr.cam.y) * Math.min(1, dt * 3);
  const cx = mr.cam.x, cy = mr.cam.y;

  const yS = H * 0.55 + (C.sueloY - cy) * s; if (!D3.fondo(ctx, idFondo(C), cx, W, H, s, yS, vista.dpr, performance.now() / 1000)) { dibujarCielo(ctx, C, cx, W, H, s); dibujarTema(ctx, C, cx, W, H, s, yS); }

  ctx.save();
  ctx.translate(W / 2, H * 0.55);
  if (mr.temblor > 0) { ctx.translate((Math.random() - 0.5) * mr.temblor, (Math.random() - 0.5) * mr.temblor); mr.temblor = Math.max(0, mr.temblor - dt * 40); }
  ctx.scale(s, s);
  ctx.translate(-cx, -cy);
  const visible = { x0: cx - W / 2 / s - 100, x1: cx + W / 2 / s + 100 };

  dibujarTelon(ctx, C, visible, cy, H / s);
  dibujarDecorFondo(ctx, C, yo, visible);
  dibujarTerreno(ctx, C, visible);
  dibujarPlataformas(ctx, C, e.tj);
  dibujarPuertas(ctx, C, yo);
  dibujarObjetos(ctx, C, yo, e.tj);

  // fantasmas de los otros equipos
  for (const q of e.eq) {
    if (q === yo) continue;
    ctx.save(); ctx.globalAlpha = 0.3;
    dibujarMarioneta(ctx, vista, q, null, false);
    ctx.restore();
    const cab = pt(q, 0);
    ctx.fillStyle = vista.coloresEquipo.get(q.id) || '#fff'; ctx.globalAlpha = 0.7;
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(nombreEquipo(vista, q.id), cab.x, cab.y - 40);
    ctx.globalAlpha = 1;
  }
  dibujarMarioneta(ctx, vista, yo, grupo, true);

  // emotes: bocadillos encima de la marioneta de cada uno (con su nombre)
  for (const q of e.eq) {
    const ids = q.gr.flatMap((g) => g.ids);
    const cab = pt(q, 0);
    let k = 0;
    for (const id of ids) {
      const em = vista.emoteDe(id);
      if (!em) continue;
      const nombre = vista.jugadoresSala.get(id)?.nombre || '';
      dibujarBocadillo(ctx, cab.x + k * 72, cab.y - 40 - (sombrerosDe(vista, q) * 20), em.id, em.edad, nombre, q === yo ? 1.1 : 0.8);
      k++;
    }
  }

  // partículas
  mr.particulas = mr.particulas.filter((p) => (p.vida -= dt) > 0);
  for (const p of mr.particulas) {
    p.vy += (p.g ?? 900) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.min(1, p.vida * 2);
    if (p.tipo === 'estrella') estrella(ctx, p.x, p.y, p.r, p.color);
    else { ctx.fillStyle = p.color; ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
  }
  ctx.globalAlpha = 1;
  // textos que saltan
  mr.textos = mr.textos.filter((t) => (t.vida -= dt) > 0);
  for (const t of mr.textos) {
    t.y -= 40 * dt;
    ctx.globalAlpha = Math.min(1, t.vida * 2);
    ctx.font = `bold ${t.tam || 30}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = LINEA; ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  dibujarPantallaInfo(ctx, vista, e, yo, grupo, W, H);
  return true;
}

function sombrerosDe(vista, q) {
  return q.gr.flatMap((g) => g.ids).map((id) => vista.jugadoresSala.get(id)).filter((j) => j && j.sombrero && j.sombrero !== 'ninguno').length;
}

function nombreEquipo(vista, id) {
  return { rojo: 'Rojos', azul: 'Azules', verde: 'Verdes' }[id] || id;
}

// ---------- cielo y fondo lejano (se mueve más despacio: parallax) ----------
function dibujarCielo(ctx, C, cx, W, H, s) {
  const fondo = FONDOS[C.id] || FONDOS[Object.keys(FONDOS).find((k) => C.nombre.toLowerCase().includes(k))] || FONDOS.patio;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, fondo[0]); g.addColorStop(1, fondo[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // colinas lejanas
  ctx.fillStyle = fondo[2]; ctx.globalAlpha = 0.45;
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W + 20; x += 20) {
    const wx = x / s + cx * 0.3;
    ctx.lineTo(x, H * 0.62 - Math.sin(wx / 260) * 40 * s - Math.sin(wx / 97) * 14 * s);
  }
  ctx.lineTo(W, H); ctx.fill();
  ctx.globalAlpha = 1;
}

// decorado de fondo propio de cada circuito (parallax 0.5): patio, cocina o castillo
function idFondo(C) {
  return FONDOS[C.id] ? C.id : (Object.keys(FONDOS).find((k) => (C.nombre || '').toLowerCase().includes(k)) || 'patio');
}
function dibujarTema(ctx, C, cx, W, H, s, suelo) {
  const id = idFondo(C);
  const P = 0.5, base = Math.min(H, suelo + 4);   // el decorado se apoya en el suelo
  const paso = (id === 'cocina' ? 300 : 360) * s;
  const desp = ((cx * P * s) % paso + paso) % paso;
  ctx.save();
  if (id === 'cocina') {
    // azulejos en la pared
    ctx.strokeStyle = 'rgba(160,110,60,0.18)'; ctx.lineWidth = 1;
    const az = 34 * s, oy = ((cx * P * s) % az + az) % az;
    for (let x = -oy; x < W; x += az) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, base); ctx.stroke(); }
    for (let y = 0; y < base; y += az) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }
  for (let k = -1; k * paso - desp < W + paso; k++) {
    const x = k * paso - desp, n = Math.floor((cx * P * s + x) / paso + 1000) % 4;
    if (id === 'patio') dibujarPatio(ctx, x, base, s, n);
    else if (id === 'cocina') dibujarCocina(ctx, x, base, s, n);
    else dibujarCastillo(ctx, x, base, s, n);
  }
  ctx.restore();
}
function dibujarPatio(ctx, x, b, s, n) {
  if (n === 0 || n === 2) {                     // árbol
    ctx.fillStyle = '#7a5230'; ctx.fillRect(x + 60 * s, b - 120 * s, 16 * s, 120 * s);
    ctx.fillStyle = n ? '#4f9d4a' : '#5aad52';
    for (const [dx, dy, r] of [[68, -150, 52], [36, -128, 38], [102, -126, 40], [70, -190, 36]]) {
      ctx.beginPath(); ctx.arc(x + dx * s, b + dy * s, r * s, 0, 7); ctx.fill();
    }
  } else if (n === 1) {                         // columpio
    ctx.strokeStyle = '#d9534f'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 20 * s, b); ctx.lineTo(x + 60 * s, b - 150 * s); ctx.lineTo(x + 100 * s, b);
    ctx.moveTo(x + 160 * s, b); ctx.lineTo(x + 200 * s, b - 150 * s); ctx.lineTo(x + 240 * s, b);
    ctx.moveTo(x + 60 * s, b - 150 * s); ctx.lineTo(x + 200 * s, b - 150 * s); ctx.stroke();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 2 * s;
    for (const sx of [100, 160]) { ctx.beginPath(); ctx.moveTo(x + (sx - 12) * s, b - 150 * s); ctx.lineTo(x + (sx - 12) * s, b - 50 * s); ctx.moveTo(x + (sx + 12) * s, b - 150 * s); ctx.lineTo(x + (sx + 12) * s, b - 50 * s); ctx.stroke(); }
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + 82 * s, b - 52 * s, 36 * s, 7 * s); ctx.fillRect(x + 142 * s, b - 52 * s, 36 * s, 7 * s);
  } else {                                      // tobogán
    ctx.fillStyle = '#3a86ff'; ctx.fillRect(x + 40 * s, b - 120 * s, 12 * s, 120 * s); ctx.fillRect(x + 90 * s, b - 120 * s, 12 * s, 120 * s);
    ctx.fillStyle = '#ffbe0b'; ctx.fillRect(x + 36 * s, b - 126 * s, 70 * s, 10 * s);
    ctx.strokeStyle = '#fb5607'; ctx.lineWidth = 14 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 100 * s, b - 120 * s); ctx.quadraticCurveTo(x + 170 * s, b - 90 * s, x + 220 * s, b - 6 * s); ctx.stroke();
    ctx.strokeStyle = '#3a86ff'; ctx.lineWidth = 3 * s;
    for (let y = 0; y < 120; y += 22) { ctx.beginPath(); ctx.moveTo(x + 46 * s, b - y * s); ctx.lineTo(x + 96 * s, b - y * s); ctx.stroke(); }
  }
}
function dibujarCocina(ctx, x, b, s, n) {
  // encimera y armarios bajos
  ctx.fillStyle = '#b5835a'; ctx.fillRect(x, b - 70 * s, 300 * s, 70 * s);
  ctx.fillStyle = '#e8e2d6'; ctx.fillRect(x - 2 * s, b - 78 * s, 304 * s, 10 * s);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2 * s;
  for (let i = 0; i < 3; i++) { ctx.strokeRect(x + (10 + i * 98) * s, b - 62 * s, 86 * s, 56 * s); ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + (48 + i * 98) * s, b - 40 * s, 12 * s, 4 * s); }
  if (n === 0) {                                // nevera
    ctx.fillStyle = '#f4f6f8'; ctx.fillRect(x + 200 * s, b - 230 * s, 90 * s, 230 * s);
    ctx.strokeStyle = '#aab'; ctx.strokeRect(x + 200 * s, b - 230 * s, 90 * s, 230 * s);
    ctx.beginPath(); ctx.moveTo(x + 200 * s, b - 150 * s); ctx.lineTo(x + 290 * s, b - 150 * s); ctx.stroke();
    ctx.fillStyle = '#aab'; ctx.fillRect(x + 210 * s, b - 140 * s, 5 * s, 40 * s);
  } else if (n === 1) {                         // fogones con olla y sartén
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.ellipse(x + 80 * s, b - 80 * s, 30 * s, 5 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(x + 55 * s, b - 128 * s, 50 * s, 46 * s); ctx.fillRect(x + 48 * s, b - 132 * s, 64 * s, 6 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + (70 + i * 10) * s, b - (150 + i * 14) * s, 7 * s, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(x + 190 * s, b - 84 * s, 34 * s, 7 * s, 0, 0, 7); ctx.fill(); ctx.fillRect(x + 222 * s, b - 88 * s, 50 * s, 6 * s);
  } else if (n === 2) {                         // ventana con cortinas
    ctx.fillStyle = '#9fd8ff'; ctx.fillRect(x + 80 * s, b - 250 * s, 130 * s, 110 * s);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * s; ctx.strokeRect(x + 80 * s, b - 250 * s, 130 * s, 110 * s);
    ctx.beginPath(); ctx.moveTo(x + 145 * s, b - 250 * s); ctx.lineTo(x + 145 * s, b - 140 * s); ctx.stroke();
    ctx.fillStyle = '#e76f51'; ctx.fillRect(x + 66 * s, b - 262 * s, 30 * s, 130 * s); ctx.fillRect(x + 194 * s, b - 262 * s, 30 * s, 130 * s);
  } else {                                      // estante con tarros y utensilios colgados
    ctx.fillStyle = '#8d5524'; ctx.fillRect(x + 40 * s, b - 200 * s, 220 * s, 8 * s);
    const col = ['#f4a261', '#2a9d8f', '#e9c46a', '#e76f51'];
    for (let i = 0; i < 4; i++) { ctx.fillStyle = col[i]; ctx.fillRect(x + (55 + i * 50) * s, b - 240 * s, 32 * s, 40 * s); ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + (53 + i * 50) * s, b - 246 * s, 36 * s, 8 * s); }
    ctx.strokeStyle = '#777'; ctx.lineWidth = 4 * s;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + (90 + i * 60) * s, b - 180 * s); ctx.lineTo(x + (90 + i * 60) * s, b - 120 * s); ctx.stroke(); }
  }
}
function dibujarCastillo(ctx, x, b, s, n) {
  ctx.fillStyle = '#4a3f78';
  const muro = (x0, w, h) => {
    ctx.fillRect(x0, b - h, w, h);
    for (let i = 0; i < w; i += 28 * s) ctx.fillRect(x0 + i, b - h - 16 * s, 16 * s, 16 * s);
  };
  muro(x, 360 * s, 120 * s);
  if (n % 2 === 0) {                            // torre con tejado y bandera
    ctx.fillStyle = '#54488a'; muro(x + 120 * s, 100 * s, 270 * s);
    ctx.fillStyle = '#7a2e5a'; ctx.beginPath(); ctx.moveTo(x + 110 * s, b - 286 * s); ctx.lineTo(x + 170 * s, b - 370 * s); ctx.lineTo(x + 230 * s, b - 286 * s); ctx.fill();
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(x + 170 * s, b - 370 * s); ctx.lineTo(x + 170 * s, b - 420 * s); ctx.stroke();
    ctx.fillStyle = n ? '#ffd23f' : '#ef476f'; ctx.beginPath(); ctx.moveTo(x + 170 * s, b - 420 * s); ctx.lineTo(x + 210 * s, b - 408 * s); ctx.lineTo(x + 170 * s, b - 396 * s); ctx.fill();
    ctx.fillStyle = '#ffcf5c'; ctx.beginPath(); ctx.arc(x + 170 * s, b - 200 * s, 12 * s, Math.PI, 0); ctx.fillRect(x + 158 * s, b - 200 * s, 24 * s, 30 * s); ctx.fill();
  } else {                                      // estandartes y antorchas
    for (const dx of [70, 250]) {
      ctx.fillStyle = dx > 100 ? '#ef476f' : '#06d6a0';
      ctx.beginPath(); ctx.moveTo(x + dx * s, b - 120 * s); ctx.lineTo(x + (dx + 40) * s, b - 120 * s); ctx.lineTo(x + (dx + 40) * s, b - 50 * s); ctx.lineTo(x + (dx + 20) * s, b - 64 * s); ctx.lineTo(x + dx * s, b - 50 * s); ctx.fill();
    }
    for (const dx of [40, 180, 330]) {
      ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + dx * s, b - 90 * s, 6 * s, 24 * s);
      ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.ellipse(x + (dx + 3) * s, b - 98 * s, 7 * s, 11 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,183,3,0.18)'; ctx.beginPath(); ctx.arc(x + (dx + 3) * s, b - 98 * s, 30 * s, 0, 7); ctx.fill();
    }
  }
}

// madera redonda (postes, peldaños…): un degradado a lo ancho
const palo = (ctx, x, y, w, h, claro = '#e0a866', medio = '#b9793c', osc = '#6d3f1a') => { const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, medio); g.addColorStop(0.3, claro); g.addColorStop(1, osc); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.25); ctx.fill(); };
const metal = (ctx, x0, y0, x1, y1, c = ['#eef3fa', '#aab3c6', '#5d6680']) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c[1]); g.addColorStop(0.3, c[0]); g.addColorStop(1, c[2]); return g; };
const ORO = ['#fff3b8', '#ffc93a', '#a86a0c'];
// el telón del teatro tapa lo que hay antes del principio y después del final
function dibujarTelon(ctx, C, v, cy, alto) {
  const fin = Math.max(...C.suelo.map((r) => r.x + r.w)), y0 = cy - alto, h = alto * 2, pinta = (x0, x1, dir) => {
    const p = 46; for (let x = x0; x < x1; x += p) { const g = ctx.createLinearGradient(x, 0, x + p, 0); g.addColorStop(0, '#5a0a1c'); g.addColorStop(0.35, '#d1243f'); g.addColorStop(0.6, '#a5152f'); g.addColorStop(1, '#4a0716'); ctx.fillStyle = g; ctx.fillRect(x, y0, p + 0.6, h); }
    const b = dir > 0 ? x1 - 14 : x0; ctx.fillStyle = metal(ctx, b, 0, b + 14, 0, ORO); ctx.fillRect(b, y0, 14, h); for (let y = Math.floor(y0 / 18) * 18; y < y0 + h; y += 18) { ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(b + 7, y, 5, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(120,70,0,0.5)'; ctx.beginPath(); ctx.arc(b + 8, y + 2, 3, 0, 7); ctx.fill(); }
  };
  if (v.x0 < -60) pinta(-60 - 46 * Math.ceil((-60 - v.x0) / 46 + 1), -60, 1); if (v.x1 > fin) pinta(fin, v.x1 + 60, -1);
}
function letrero(ctx, txt, x, y, tam, fondo = '#c98a4b') { ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(txt).width + tam * 1.4, h = tam * 1.7; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 3, y - h / 2 + 4, w, h, 7); ctx.fill(); const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, '#f0bd7c'); g.addColorStop(0.15, fondo); g.addColorStop(1, '#8a5426'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 7); ctx.fill(); ctx.strokeStyle = LINEA; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#5a3416'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * (w / 2 - 7), y, 2.6, 0, 7); ctx.fill(); } ctx.lineJoin = 'round'; ctx.lineWidth = tam * 0.22; ctx.strokeStyle = '#4a2a10'; ctx.strokeText(txt, x, y + 1); ctx.fillStyle = '#fff3d0'; ctx.fillText(txt, x, y + 1); ctx.textBaseline = 'alphabetic'; }

function dibujarDecorFondo(ctx, C, yo, v) {
  const t = performance.now() / 1000;
  for (const d of C.decor) {
    if (d.x > v.x1 + 200 || d.x + (d.w || 0) < v.x0 - 200) continue;
    if (d.tipo === 'salida') { palo(ctx, d.x - 6, C.sueloY - 150, 12, 150); letrero(ctx, 'SALIDA', d.x, C.sueloY - 140, 21); }
    if (d.tipo === 'foso') {
      const g = ctx.createLinearGradient(0, C.sueloY, 0, C.sueloY + 300); g.addColorStop(0, '#2a1f3f'); g.addColorStop(0.5, '#120b20'); g.addColorStop(1, '#3a0a1c'); ctx.fillStyle = g; ctx.fillRect(d.x, C.sueloY, d.w, 600);
      for (let x = d.x + 4; x < d.x + d.w - 8; x += 28) { ctx.fillStyle = metal(ctx, x, 0, x + 28, 0); ctx.beginPath(); ctx.moveTo(x, C.sueloY + 262); ctx.lineTo(x + 14, C.sueloY + 196); ctx.lineTo(x + 28, C.sueloY + 262); ctx.fill(); }
      const s = ctx.createLinearGradient(d.x, 0, d.x + 34, 0); s.addColorStop(0, 'rgba(0,0,0,0.6)'); s.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = s; ctx.fillRect(d.x, C.sueloY, 34, 600);
    }
    if (d.tipo === 'escalera') for (const s of [-16, 9]) palo(ctx, d.x + s, Math.min(d.y1, d.y2), 8, Math.abs(d.y2 - d.y1));
    if (d.tipo === 'poste') { palo(ctx, d.x - 6, d.y, 12, C.sueloY - d.y); ctx.fillStyle = '#8a5426'; ctx.beginPath(); ctx.roundRect(d.x - 20, C.sueloY - 10, 40, 10, 4); ctx.fill(); }
    if (d.tipo === 'horca') { palo(ctx, d.x - 97, d.y - 16, 14, C.sueloY - d.y + 16); ctx.save(); ctx.translate(d.x - 97, d.y - 17); const g = ctx.createLinearGradient(0, 0, 0, 14); g.addColorStop(0, '#e0a866'); g.addColorStop(1, '#6d3f1a'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(0, 0, 116, 14, 4); ctx.fill(); ctx.strokeStyle = '#8a5426'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(10, 52); ctx.lineTo(46, 12); ctx.stroke(); ctx.restore(); }
  }
  // meta: arco con la pancarta de cuadros y banderines
  if (C.meta && C.meta.x < v.x1 + 200) {
    const x = C.meta.x, y = C.sueloY; for (const s of [-74, 62]) { ctx.fillStyle = metal(ctx, x + s, 0, x + s + 12, 0, ['#ffffff', '#ff7a8f', '#a31233']); ctx.fillRect(x + s, y - 218, 12, 218); ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 7; k++) ctx.fillRect(x + s, y - 206 + k * 30, 12, 12); }
    ctx.save(); ctx.translate(x, y - 218); for (let j = 0; j < 3; j++) for (let k = 0; k < 14; k++) { const o = Math.sin(t * 3 + k * 0.6) * 2.4; ctx.fillStyle = (j + k) % 2 ? '#1b1b2f' : '#ffffff'; ctx.fillRect(-77 + k * 11, j * 11 + o, 11.4, 11.4); } ctx.restore(); letrero(ctx, 'META', x, y - 240, 30, '#e2b13a');
    for (let k = 0; k < 9; k++) { ctx.fillStyle = ['#ff4d6d', '#ffd23f', '#4cc9f0', '#7ae582'][k % 4]; const bx = x - 66 + k * 16.5, o = Math.sin(t * 4 + k) * 2; ctx.beginPath(); ctx.moveTo(bx - 6, y - 182 + 0); ctx.lineTo(bx + 6, y - 182); ctx.lineTo(bx + o, y - 166); ctx.fill(); }
  }
  // ventanilla de entrega de la bandeja
  for (const m of C.mesas) {
    if (m.tipo === 'nido') {
      // el nido del huevo: una cesta de paja con un recuadro encima
      palo(ctx, m.x + m.w / 2 - 6, m.y + 16, 12, C.sueloY - m.y - 16);
      const nx = m.x + m.w / 2, ng = ctx.createLinearGradient(0, m.y, 0, m.y + 26); ng.addColorStop(0, '#e8c25a'); ng.addColorStop(1, '#8a6418'); ctx.fillStyle = ng; ctx.strokeStyle = LINEA; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(nx, m.y + 6, m.w / 2, 20, 0, 0, Math.PI); ctx.fill(); ctx.stroke(); for (let k = 0; k < 26; k++) { ctx.strokeStyle = k % 2 ? '#f6dc8a' : '#9a7220'; ctx.lineWidth = 1.6; const a = nx - m.w / 2 + 6 + (k * 37 % 100) / 100 * (m.w - 12), b = m.y + 3 + (k * 53 % 100) / 100 * 13; ctx.beginPath(); ctx.moveTo(a - 9, b + (k % 3) - 1); ctx.lineTo(a + 9, b - (k % 4) + 2); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,210,63,0.25)'; ctx.fillRect(m.x, m.y - 80, m.w, 90);
      ctx.setLineDash([8, 6]); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.strokeRect(m.x, m.y - 80, m.w, 90); ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
      letrero(ctx, '¡AQUÍ EL HUEVO!', m.x + m.w / 2, m.y - 100, 15);
      continue;
    }
    if (m.tipo !== 'entregar') continue;
    palo(ctx, m.x - 11, m.y - 100, 11, 100 + (C.sueloY - m.y)); palo(ctx, m.x + m.w, m.y - 100, 11, 100 + (C.sueloY - m.y));
    for (let k = 0, n = Math.ceil((m.w + 36) / 15); k < n; k++) { ctx.fillStyle = k % 2 ? '#ffffff' : '#e2483d'; ctx.beginPath(); ctx.moveTo(m.x - 12 + k * (m.w + 24) / n, m.y - 122); ctx.lineTo(m.x - 12 + (k + 1) * (m.w + 24) / n, m.y - 122); ctx.lineTo(m.x - 18 + (k + 1) * (m.w + 36) / n, m.y - 96); ctx.arc(m.x - 18 + (k + 0.5) * (m.w + 36) / n, m.y - 96, (m.w + 36) / n / 2, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,210,63,0.25)'; ctx.fillRect(m.x, m.y - 80, m.w, 90);
    ctx.setLineDash([8, 6]); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.strokeRect(m.x, m.y - 80, m.w, 90); ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    letrero(ctx, '¡AQUÍ EL VASO!', m.x + m.w / 2, m.y - 142, 15);
  }
}

// ---------- suelo, piedras, maderas, repisas ----------
function dibujarTerreno(ctx, C, v) {
  const id = idFondo(C);
  for (const r of C.suelo) {
    if (r.x > v.x1 || r.x + r.w < v.x0) continue;
    const h = Math.min(r.h, 1400);
    if (r.tipo === 'tierra') { D3.suelo(ctx, id, r, Math.min(h, 700), v); continue; }
    if (r.tipo === 'repisa') { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(r.x + 3, r.y + r.h, r.w - 2, 5); }
    D3.bloque(ctx, r.tipo === 'piedra' ? 'piedra' : 'madera', r, r.tipo === 'repisa' ? r.h : h, v);
    ctx.strokeStyle = LINEA; ctx.lineWidth = r.tipo === 'repisa' ? 2.5 : 4; ctx.strokeRect(r.x, r.y, r.w, r.tipo === 'repisa' ? r.h : h);
  }
  // peldaños
  for (const p of C.peldanos) { const g = ctx.createLinearGradient(0, p.y - 5, 0, p.y + 5); g.addColorStop(0, '#ffd99a'); g.addColorStop(0.4, '#d6964e'); g.addColorStop(1, '#7a4618'); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(p.x - 19, p.y - 2, 38, 10, 5); ctx.fill(); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(p.x - 19, p.y - 5, 38, 10, 5); ctx.fill(); ctx.strokeStyle = LINEA; ctx.lineWidth = 1.8; ctx.stroke(); }
}

function dibujarPlataformas(ctx, C, tj) {
  for (const p of C.plataformas) {
    const cx = p.cx + p.amp * Math.sin((2 * Math.PI * tj) / p.per + p.fase), x = cx - p.w / 2;
    // cuelga de dos cadenas
    for (const q of [x + 12, x + p.w - 12]) for (let y = p.y - 6, k = 0; y > p.y - 520; y -= 10, k++) { ctx.strokeStyle = k % 2 ? '#8b93a8' : '#c5ccda'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(q, y, k % 2 ? 1.4 : 3.6, 6, 0, 0, 7); ctx.stroke(); }
    const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h); g.addColorStop(0, '#fff0a8'); g.addColorStop(0.3, '#ffcb2e'); g.addColorStop(1, '#c98a10'); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 4, p.y + p.h, p.w - 4, 6); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, p.y, p.w, p.h, 5); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, p.y + p.h - 10, p.w, 10, [0, 0, 5, 5]); ctx.clip(); ctx.fillStyle = '#23233a'; for (let k = -12; k < p.w + 12; k += 24) { ctx.beginPath(); ctx.moveTo(x + k, p.y + p.h); ctx.lineTo(x + k + 12, p.y + p.h); ctx.lineTo(x + k + 20, p.y + p.h - 10); ctx.lineTo(x + k + 8, p.y + p.h - 10); ctx.fill(); } ctx.restore();
    ctx.strokeStyle = LINEA; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.roundRect(x, p.y, p.w, p.h, 5); ctx.stroke(); ctx.fillStyle = '#8a93a8'; for (const q of [x + 12, x + p.w - 12]) { ctx.beginPath(); ctx.arc(q, p.y, 5, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  }
}

function dibujarPuertas(ctx, C, yo) {
  C.puertas.forEach((p, i) => {
    const prog = yo.po[i] || 0;
    if (prog >= 1) return;
    const y = p.y - p.h * prog;
    ctx.save();
    ctx.beginPath(); ctx.rect(p.x - 4, C.sueloY - 400, p.w + 8, 400); ctx.clip();
    if (p.tipo === 'puerta') {
      D3.bloque(ctx, 'madera', { x: p.x, y, w: p.w, h: p.h }, p.h, null); ctx.fillStyle = 'rgba(70,30,8,0.4)'; ctx.fillRect(p.x, y, p.w, p.h);
      for (let k = 0; k < 3; k++) { const b = y + p.h * (0.1 + k * 0.36); ctx.fillStyle = metal(ctx, 0, b, 0, b + 13, ['#9aa3ba', '#6b7389', '#2e3345']); ctx.fillRect(p.x - 2, b, p.w + 4, 13); ctx.fillStyle = '#d5dbe8'; ctx.beginPath(); ctx.arc(p.x + p.w * 0.25, b + 6.5, 2.4, 0, 7); ctx.arc(p.x + p.w * 0.75, b + 6.5, 2.4, 0, 7); ctx.fill(); }
      // cerradura
      const cy = p.cerradura.y - p.h * prog;
      { const g = ctx.createRadialGradient(p.x - 5, cy - 6, 1, p.x, cy, 15); g.addColorStop(0, ORO[0]); g.addColorStop(0.5, ORO[1]); g.addColorStop(1, ORO[2]); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, cy, 14, 0, 7); ctx.fill(); }
      ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(p.x, cy - 3, 4, 0, 7); ctx.fill(); ctx.fillRect(p.x - 2, cy, 4, 8);
    } else if (p.tipo === 'reja') {
      for (let k = 0; k <= p.w; k += 12) { ctx.fillStyle = metal(ctx, p.x + k - 3.5, 0, p.x + k + 3.5, 0, ['#aeb6cc', '#737b92', '#33384a']); ctx.fillRect(p.x + k - 3.5, y, 7, p.h); }
      for (let q = 0.12; q < 1; q += 0.27) { ctx.fillStyle = metal(ctx, 0, y + p.h * q, 0, y + p.h * q + 8, ['#aeb6cc', '#737b92', '#33384a']); ctx.fillRect(p.x - 3, y + p.h * q, p.w + 6, 8); }
      ctx.fillStyle = '#4a5066'; ctx.fillRect(p.x - 4, y + p.h - 14, p.w + 8, 14);
    } else {
      // puerta de la meta: cuadros
      for (let k = 0; k < p.h / 15; k++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (k + j) % 2 ? '#1b1b2f' : '#ffffff'; ctx.fillRect(p.x + j * 15, y + k * 15, 15, 15); }
      ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
      if (prog === 0) ctx.fillText('¡Faltan misiones!', p.x + 15, C.sueloY - 180);
    }
    ctx.strokeStyle = LINEA; ctx.lineWidth = 4; ctx.strokeRect(p.x, y, p.w, p.h);
    ctx.restore();
  });
}

function dibujarObjetos(ctx, C, yo, tj) {
  // palancas
  C.palancas.forEach((pc, i) => {
    const a = yo.pa[i] ?? -1.1;
    ctx.fillStyle = metal(ctx, pc.x - 24, 0, pc.x + 24, 0, ['#b9c2d8', '#7d869e', '#3a4056']); ctx.beginPath(); ctx.roundRect(pc.x - 24, pc.y, 48, C.sueloY - pc.y, [9, 9, 0, 0]); ctx.fill(); ctx.strokeStyle = LINEA; ctx.lineWidth = 3.5; ctx.stroke(); ctx.fillStyle = '#23283a'; ctx.beginPath(); ctx.roundRect(pc.x - 17, pc.y + 14, 34, 22, 4); ctx.fill();
    for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#23233a' : '#ffcb2e'; ctx.fillRect(pc.x - 22 + k * 11, C.sueloY - 13, 11, 9); } const luzP = a >= 1 ? '#7ae582' : '#ff4d6d'; { const g = ctx.createRadialGradient(pc.x, pc.y + 48, 1, pc.x, pc.y + 48, 16); g.addColorStop(0, luzP); g.addColorStop(1, luzP + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pc.x, pc.y + 48, 16, 0, 7); ctx.fill(); ctx.fillStyle = luzP; ctx.beginPath(); ctx.arc(pc.x, pc.y + 48, 5, 0, 7); ctx.fill(); }
    const hx = pc.x + Math.sin(a) * pc.largo, hy = pc.y - Math.cos(a) * pc.largo;
    ctx.lineCap = 'round'; for (const [w, c, d] of [[12, LINEA, 0], [8, '#8a93a8', 0], [2.6, '#eef3fa', -1.8]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pc.x + d, pc.y); ctx.lineTo(hx + d, hy); ctx.stroke(); } ctx.lineCap = 'butt';
    { const g = ctx.createRadialGradient(hx - 4, hy - 5, 1, hx, hy, 14); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, a >= 1 ? '#7ae582' : '#ff5a78'); g.addColorStop(1, a >= 1 ? '#1f8f4a' : '#a01232'); ctx.fillStyle = g; ctx.strokeStyle = LINEA; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy, 13, 0, 7); ctx.fill(); ctx.stroke(); }
    // indicador
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    if (a < 1) { ctx.font = 'bold 11px "Trebuchet MS", sans-serif'; ctx.fillText('2 ✋ →', pc.x, pc.y + 29); }
  });
  // campanas
  C.campanas.forEach((cb, i) => {
    const c = yo.ca[i];
    if (!c) return;
    ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cb.x, cb.y); ctx.lineTo(c[0], c[1]); ctx.stroke();
    const ang = Math.atan2(c[0] - cb.x, c[1] - cb.y);
    ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(-ang);
    ctx.fillStyle = metal(ctx, -24, 0, 24, 0, c[2] ? ['#eaffd8', '#7ae582', '#1f8f4a'] : ORO); ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -21, 6, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-9, -17); ctx.bezierCurveTo(-17, -10, -13, 6, -25, 15); ctx.quadraticCurveTo(0, 22, 25, 15); ctx.bezierCurveTo(13, 6, 17, -10, 9, -17); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(110,60,0,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-17, 8); ctx.quadraticCurveTo(0, 13, 17, 8); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(-6, -3, 2.6, 9, 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(0, 17, 5, 0, 7); ctx.fill();
    ctx.restore();
  });
  // llaves
  C.llaves.forEach((_, i) => {
    const l = yo.ll[i];
    if (!l || l[2]) return;
    dibujarLlave(ctx, l[0], l[1]);
  });
  // bandeja con vaso / cuchara con huevo (siempre planas; lo que se tambalea es lo de encima)
  C.bandejas.forEach((def, i) => {
    const b = yo.ba[i];
    if (!b || b[4] || b[5]) return;          // entregada o rota
    const [x, y, eq, osc, , , llevada, sujeta] = b;
    const balanceo = Math.sin(osc) * eq * (def.tipo === 'huevo' ? 0.9 : 0.6);
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = LINEA; ctx.lineCap = 'round';
    if (def.tipo === 'huevo') {
      // cuchara: mango hacia la mano y el cuenco
      ctx.lineWidth = 6; ctx.strokeStyle = '#b0b7c3';
      ctx.beginPath(); ctx.moveTo(-34, 4); ctx.lineTo(-8, 0); ctx.stroke();
      ctx.fillStyle = '#d9dde8'; ctx.lineWidth = 3; ctx.strokeStyle = LINEA;
      ctx.beginPath(); ctx.ellipse(6, 0, 15, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // huevo que baila
      ctx.save(); ctx.translate(6 + balanceo * 10, -6); ctx.rotate(balanceo);
      ctx.fillStyle = '#fff8e7'; ctx.beginPath(); ctx.ellipse(0, -9, 10, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = '#b0b7c3'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-35, 0); ctx.lineTo(35, 0); ctx.stroke();
      // vaso que se balancea (apoyado en la base)
      ctx.save(); ctx.translate(balanceo * 8, -4); ctx.rotate(balanceo);
      ctx.fillStyle = 'rgba(200,240,255,0.7)'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-9, -36); ctx.lineTo(-7, 0); ctx.lineTo(7, 0); ctx.lineTo(9, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(76,201,240,0.8)'; ctx.fillRect(-7, -22 - balanceo * 6, 14, 21);
      ctx.restore();
      if (sujeta) { ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('¡sujeto!', 0, -48); }
    }
    ctx.lineCap = 'butt';
    // barra de equilibrio encima (solo mientras se lleva)
    if (llevada) {
      const w = 70, by = def.tipo === 'huevo' ? -40 : -62;
      ctx.fillStyle = '#1b1b2f'; ctx.fillRect(-w / 2 - 2, by - 2, w + 4, 12);
      ctx.fillStyle = eq < 0.5 ? '#7ae582' : eq < 0.8 ? '#ffd23f' : '#ff4d6d';
      ctx.fillRect(-w / 2, by, w * Math.min(1, eq), 8);
      if (eq > 0.8) { ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 14px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('¡CUIDADO!', 0, by - 8); }
    }
    ctx.restore();
  });
}

function dibujarLlave(ctx, x, y) {
  const t = performance.now() / 1000; ctx.save(); ctx.translate(x, y); const r = 30 + Math.sin(t * 4) * 5, h = ctx.createRadialGradient(0, 0, 2, 0, 0, r); h.addColorStop(0, 'rgba(255,230,120,0.75)'); h.addColorStop(1, 'rgba(255,210,63,0)'); ctx.fillStyle = h; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(0, -11, 0, 11); g.addColorStop(0, ORO[0]); g.addColorStop(0.45, ORO[1]); g.addColorStop(1, ORO[2]); ctx.fillStyle = g; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-1, -3.4); ctx.lineTo(21, -3.4); ctx.lineTo(21, 9); ctx.lineTo(16.5, 9); ctx.lineTo(16.5, 5); ctx.lineTo(13, 5); ctx.lineTo(13, 8); ctx.lineTo(9, 8); ctx.lineTo(9, 3.4); ctx.lineTo(-1, 3.4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); for (const [a, b] of [[-15, 0], [-8, -6.4], [-8, 6.4]]) { ctx.moveTo(a + 6.4, b); ctx.arc(a, b, 6.4, 0, 7); } ctx.stroke(); ctx.fill(); ctx.fillStyle = '#fff'; for (const [a, b] of [[-15, 0], [-8, -6.4], [-8, 6.4]]) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(a, b, 2.4, 0, 7); ctx.fill(); } ctx.restore();
}

// ============================================================
//  La marioneta de madera
// ============================================================
function colorDe(vista, id) { return (vista.jugadoresSala.get(id) || {}).color || '#cccccc'; }

// El títere de madera (public/js/titere.js) con los sombreros y complementos de los que lo llevan
const memos = new Map();
function dibujarMarioneta(ctx, vista, q, miGrupo, conHilos) {
  const P = (i) => pt(q, i), due = {}, t = performance.now() / 1000, cab = P(0);
  for (const g of q.gr) for (const l of g.l) due[l] = g.ids;          // color de cada extremidad = color de quien la lleva
  const miembros = q.gr.flatMap((g) => g.ids).map((id) => vista.jugadoresSala.get(id)).filter(Boolean);
  const sombreros = miembros.map((j) => j.sombrero).filter((x) => x && x !== 'ninguno'), cara = (miembros.find((j) => j.cara && j.cara !== 'ninguno') || {}).cara;
  if (!memos.has(q.id)) memos.set(q.id, {});
  dibujarTitere(ctx, { P, color: vista.coloresEquipo.get(q.id) || '#ff9f1c', colorParte: (l) => (due[l] && due[l].length ? colorDe(vista, due[l][0]) : '#c9c2b8'), mias: new Set(miGrupo ? miGrupo.l : []), fa: q.fa || 1, ag: q.ag, cai: q.cai, t, conHilos, conSombrero: sombreros.length > 0, memo: memos.get(q.id) }, () => {
    // ¡una torre con los sombreros de todo el equipo! (y la cara del primero que lleve algo)
    ctx.save(); ctx.translate(cab.x + q.fa * 4, cab.y); ctx.scale(0.78 * q.fa, 0.78);
    if (cara) dibujarAccesorios(ctx, null, cara, t);
    sombreros.forEach((so, k) => { ctx.save(); ctx.translate(Math.sin(t * 3 + k) * k * 2, -k * 24); ctx.rotate(Math.sin(t * 2 + k) * 0.05 * k); dibujarAccesorios(ctx, so, null, t, false); ctx.restore(); });
    ctx.restore();
  });
  if (q.cai) for (let k = 0; k < 3; k++) { const a = t * 3 + k * 2.1; estrella(ctx, cab.x + Math.cos(a) * 34, cab.y - 34 + Math.sin(a) * 8, 7, '#ffd23f'); }
  // "TÚ" junto a la parte que mueves
  if (miGrupo) { const l = miGrupo.l[0], c = P(MIEMBROS[l][2]), y = c.y + (l[0] === 'b' ? 34 : 34); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = LINEA; ctx.strokeText('TÚ', c.x, y); ctx.fillText('TÚ', c.x, y); }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}

// ============================================================
//  Información en pantalla (misiones, carrera, avisos)
// ============================================================
function dibujarPantallaInfo(ctx, vista, e, yo, grupo, W, H) {
  const mr = vista.mr;
  const C = vista.init.circuito;
  const f = e.foto;
  ctx.textBaseline = 'middle';
  // --- misiones (arriba a la izquierda) ---
  const x0 = 10, y0 = 40;
  ctx.fillStyle = 'rgba(27,27,47,0.75)';
  const alto = 22 + C.misiones.length * 18;
  ctx.beginPath(); ctx.roundRect(x0, y0, 210, alto, 10); ctx.fill();
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23f';
  ctx.fillText('MISIONES', x0 + 10, y0 + 12);
  C.misiones.forEach((m, i) => {
    const hecha = yo.mi[i];
    ctx.fillStyle = hecha ? '#7ae582' : '#ffffff';
    ctx.font = `${hecha ? 'bold ' : ''}12px "Trebuchet MS", sans-serif`;
    ctx.fillText(`${hecha ? '✔' : '○'} ${m.nombre}`, x0 + 10, y0 + 30 + i * 18);
  });
  // --- la carrera: línea con un punto por equipo ---
  const lx0 = W * 0.34, lx1 = W * 0.66, ly = 82;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(lx0, ly); ctx.lineTo(lx1, ly); ctx.stroke();
  for (const m of C.misiones) { const x = lx0 + (m.x / C.ancho) * (lx1 - lx0); ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 2, ly - 6, 4, 12); }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🏁', lx1 + 10, ly);
  for (const q of e.eq) {
    const x = lx0 + Math.max(0, Math.min(1, q.p[4] / C.ancho)) * (lx1 - lx0);
    ctx.fillStyle = vista.coloresEquipo.get(q.id) || '#fff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, ly, q === yo ? 8 : 6, 0, 7); ctx.fill(); ctx.stroke();
  }

  const grande = (txt, y, color, tam = 40) => {
    ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center';
    ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = LINEA;
    ctx.strokeText(txt, W / 2, y); ctx.fillStyle = color; ctx.fillText(txt, W / 2, y);
  };
  // --- cuenta atrás con tu parte ---
  if (f.f === 'cuenta') {
    grande(C.nombre.toUpperCase(), H * 0.28, '#ffd23f', 30);
    if (grupo) {
      grande(`ERES: ${nombreGrupo(grupo)}`, H * 0.42, '#ffffff', 28);
      ctx.font = '13px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = LINEA;
      const ay = AYUDA_PARTE[tipoGrupo(grupo)];
      ctx.strokeText(ay, W / 2, H * 0.52, W * 0.94); ctx.fillText(ay, W / 2, H * 0.52, W * 0.94);
    }
    grande(String(Math.max(1, Math.ceil(3 - f.tf))), H * 0.66, '#ff9f1c', 48);
  }
  if (yo.fin !== null && yo.fin !== undefined) {
    grande(`¡META! ${yo.pu}º puesto`, H * 0.38, '#7ae582', 40);
  } else if (f.f === 'ultimos') {
    const llegado = e.eq.find((q) => q.fin !== null);
    if (llegado) grande(`¡Los ${nombreEquipo(vista, llegado.id)} han llegado! Quedan ${f.tiempo} s`, 96, '#ff4d6d', 18);
  }
  if (f.rt !== null && f.rt !== undefined && f.rt <= 5 && f.f !== 'cuenta') grande(`Cambio de extremidad en ${f.rt}…`, H - 70, '#ffd23f', 20);
  // anuncio grande (misión cumplida, etc.)
  if (mr.anuncio) {
    const edad = (performance.now() - mr.anuncio.t0) / 1000;
    if (edad > 2) mr.anuncio = null;
    else {
      const esc = edad < 0.2 ? 0.5 + edad * 2.5 : 1;
      ctx.save(); ctx.translate(W / 2, H * 0.3); ctx.scale(esc, esc); ctx.translate(-W / 2, -H * 0.3);
      grande(mr.anuncio.txt, H * 0.3, mr.anuncio.color, mr.anuncio.tam || 34);
      ctx.restore();
    }
  }
}

function tipoGrupo(g) {
  if (!g) return 'todo';
  if (g.l.length === 4) return 'todo';
  const br = g.l.filter((l) => l[0] === 'b').length, pi = g.l.filter((l) => l[0] === 'p').length;
  if (br === 2) return 'brazos';
  if (pi === 2) return 'piernas';
  return br ? 'brazo' : 'pierna';
}

// ============================================================
//  Eventos del servidor
// ============================================================
function chispas(mr, x, y, n, colores, vel = 300, tipo = 'cuadro', r = 6) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, v = vel * (0.3 + Math.random() * 0.7);
    mr.particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - vel * 0.4, vida: 0.6 + Math.random() * 0.6, color: colores[k % colores.length], r, tipo });
  }
}

export function efecto(vista, e) {
  const mr = vista.mr;
  if (!mr) return;
  const yo = vista.mrYo || {};
  const mio = e.eq === yo.eq;
  const anuncio = (txt, color, tam) => { mr.anuncio = { txt, color, tam, t0: performance.now() }; };
  const texto = (txt, x, y, color, tam) => mr.textos.push({ txt, x, y, color, tam, vida: 1.2 });
  const foto = vista.ultimaFoto;
  const q = foto && foto.eq.find((x) => x.id === e.eq);
  const cab = q ? { x: q.p[0], y: q.p[1] } : { x: 0, y: 0 };
  switch (e.t) {
    case 'ya': anuncio('¡A ANDAR!', '#7ae582', 44); sonido.pitido(); break;
    case 'paso': if (mio) sonido.toc(0.35); break;
    case 'tropiezo':
      if (mio) { texto('¡PLAF!', cab.x, cab.y - 30, '#ff4d6d', 34); chispas(mr, cab.x, cab.y, 8, ['#ffd23f'], 200, 'estrella', 8); sonido.plof(1); mr.temblor = 14; vibrar(150);
        if (e.id === vista.miId) anuncio('¡Has repetido pierna!', '#ff4d6d', 24); }
      break;
    case 'cae': if (mio) sonido.plof(0.6); break;
    case 'levanta': break;
    case 'salto': if (mio) sonido.boing(1); break;
    case 'quiereSaltar': if (mio) texto('¡SALTAD A LA VEZ!', cab.x, cab.y - 50, '#ffd23f', 20); break;
    case 'agarra': if (mio) sonido.clic(); break;
    case 'nada': if (mio) texto('nada que agarrar', cab.x, cab.y - 40, '#ffffff', 14); break;
    case 'pesada': if (mio) { anuncio('¡Con las DOS manos!', '#ff9f1c', 28); sonido.pitido(); } break;
    case 'puerta': if (mio) { sonido.caja(1); mr.temblor = 8; } break;
    case 'campana': if (mio) { sonido.pitido(); sonido.caja(0.6); chispas(mr, e.x, e.y, 10, ['#ffd23f', '#ffffff'], 250); texto('¡DING!', e.x, e.y - 30, '#ffd23f', 28); } break;
    case 'huevoRoto': if (mio) { sonido.plof(1); sonido.crack(); chispas(mr, e.x, e.y, 18, ['#ffd23f', '#fff8e7', '#ffffff'], 260); anuncio('¡PLAF! Huevo al suelo…', '#ffd23f', 28); vibrar(200); } break;
    case 'vasoRoto': if (mio) { sonido.crack(); chispas(mr, e.x, e.y, 18, ['#c8f0ff', '#ffffff', '#4cc9f0'], 280); anuncio('¡CRASH! Otra vez…', '#4cc9f0', 28); vibrar(200); } break;
    case 'mision':
      if (mio) { anuncio(`✔ ${e.nombre}`, '#7ae582', 26); sonido.gol(); chispas(mr, cab.x, cab.y - 40, 30, ['#ff4d6d', '#ffd23f', '#4cc9f0', '#7ae582'], 380); vibrar([60, 40, 60]); }
      break;
    case 'vacio': if (mio) { anuncio('¡AL VACÍO!', '#ff4d6d', 36); sonido.fiu(1); sonido.trombon(); vibrar(250); } break;
    case 'meta':
      if (mio) { anuncio(`¡META! ${e.puesto}º`, '#7ae582', 44); sonido.gol(); chispas(mr, cab.x, cab.y, 50, ['#ff4d6d', '#ffd23f', '#4cc9f0', '#7ae582'], 500); }
      else { anuncio(`¡Los ${nombreEquipo(vista, e.eq)} llegan a la meta!`, '#ffd23f', 22); }
      break;
    case 'rotar': anuncio('¡CAMBIO DE EXTREMIDAD!', '#ffd23f', 30); sonido.alarma(); vibrar([100, 50, 100]); break;
    case 'reparto': if (mio) anuncio('Se ha repartido el cuerpo otra vez', '#ffffff', 20); break;
    default: break;
  }
}

// ============================================================
//  HUD y botones
// ============================================================
export function hud(vista) {
  const f = vista.ultimaFoto;
  if (!f || !vista.mrYo) return '';
  const q = f.eq.find((x) => x.id === vista.mrYo.eq);
  if (!q) return '';
  const hechas = q.mi.filter(Boolean).length;
  const g = vista.mrYo.grupo;
  return `<span style="color:${vista.coloresEquipo.get(q.id) || '#fff'}">${nombreEquipo(vista, q.id).toUpperCase()}</span><span class="guion">·</span>`
    + `<span style="color:#ffd23f">MISIONES ${hechas}/${q.mi.length}</span><span class="guion">·</span>`
    + `<span style="color:#7ae582">${g ? 'TÚ: ' + nombreGrupo(g) : 'MIRANDO'}</span>`;
}

function nombreGrupo(g) {
  const t = tipoGrupo(g);
  if (t === 'todo') return 'TODO EL CUERPO';
  if (t === 'brazos') return 'LOS 2 BRAZOS';
  if (t === 'piernas') return 'LAS 2 PIERNAS';
  return g.l.map((l) => NOMBRE_PARTE[l]).join(' + ');
}

export function estadoBotones(vista) {
  const oculto = { oculto: true };
  const b = { a: oculto, b: oculto, c: oculto, d: oculto };
  const f = vista.ultimaFoto;
  const yo = vista.mrYo;
  if (!f || !yo || !yo.grupo) return { ...b, pista: '' };
  const q = f.eq.find((x) => x.id === yo.eq);
  if (!q) return { ...b, pista: '' };
  const l = yo.grupo.l;
  const cai = !!q.cai;
  const turno = (lado) => q.ul !== lado;          // le toca a esa pierna si la última no fue ella
  const agarre = (i, nombre) => ({ texto: (q.ag[i] ? 'SOLTAR' : 'AGARRAR') + nombre, resaltado: !!q.ag[i] });
  const tipo = tipoGrupo(yo.grupo);
  // A es el botón de la DERECHA y B el de su izquierda: cada lado en su sitio
  if (tipo === 'todo') {
    b.a = { texto: 'PASO DER.', resaltado: turno('D') && !cai, apagado: cai };
    b.b = { texto: 'PASO IZQ.', resaltado: turno('I') && !cai && q.ul !== null, apagado: cai };
    b.c = { texto: q.ag[0] || q.ag[1] ? 'SOLTAR' : 'AGARRAR' };
    b.d = { texto: 'SALTAR', apagado: cai };
  } else if (tipo === 'brazos') {
    b.a = agarre(1, ' DER.'); b.b = agarre(0, ' IZQ.');
  } else if (tipo === 'brazo') {
    const i = l[0] === 'bi' ? 0 : 1;
    b.a = agarre(i, '');
  } else if (tipo === 'piernas') {
    b.a = { texto: 'PASO DER.', resaltado: turno('D') && !cai, apagado: cai };
    b.b = { texto: 'PASO IZQ.', resaltado: turno('I') && !cai && q.ul !== null, apagado: cai };
    b.c = { texto: 'SALTAR', apagado: cai };
  } else {
    const lado = l[0] === 'pi' ? 'I' : 'D';
    b.a = { texto: 'PASO', resaltado: turno(lado) && !cai, apagado: cai };
    b.b = { texto: 'SALTAR', apagado: cai };
  }
  const pistas = {
    todo: 'Joystick: manos (y dirección)', brazos: 'Joystick: mover las manos', brazo: 'Joystick: mover la mano',
    piernas: 'Joystick ↑: paso alto · ←: atrás', pierna: 'Joystick ↑: paso alto · ←: atrás',
  };
  const llevando = (q.ba || []).some((x) => x[6]);
  return { ...b, pista: cai ? '¡Al suelo! Espera a que se levante…' : llevando ? '¡Despacio! Mirad la barra de equilibrio' : pistas[tipo] };
}
