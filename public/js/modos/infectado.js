// ============================================================
//  modos/infectado.js — Dibujo de EL INFECTADO
// ------------------------------------------------------------
//  Este modo tiene su propia cámara (te sigue a ti) y NIEBLA:
//    · Humano: solo ves lo que alcanza tu "linterna" y no tapan
//      las paredes (se calcula lanzando rayos desde tu personaje).
//      En el minimapa solo sale lo que has explorado.
//    · Infectado: ves el laberinto entero, pero a los humanos solo
//      de cerca o cuando hacen ruido (sale una onda roja).
// ============================================================

import { sonido, vibrar } from '../audio.js';

const LINEA = '#1b1b2f';
const COLOR_INF = '#7cc576';
const VISION_HUMANO = 330, VISION_APAGON = 115, VISION_INF = 360;

export function iniciar(vista) {
  vista.inf = { foto: null, cartel: null, pings: [], explorado: null, anuncio: 0 };
  prepararMapa(vista);
}

function prepararMapa(vista) {
  const m = vista.init.mapa;
  vista.mapa = m;
  vista.inf.explorado = new Uint8Array(m.cols * m.filas);
  vista.inf.anuncio = 4;   // "¡Eres el infectado!" / "¡Huye!"
}

// Paredes que tapan ahora mismo: las fijas + puertas cerradas + muros móviles cerrados
function paredesAhora(vista) {
  const f = vista.inf.foto, I = vista.init;
  const extra = [];
  if (f) {
    I.puertas.forEach((p, i) => { if (Math.floor(f.pu[i] / 10) === 1) extra.push(p); });
    I.muros.forEach((m, i) => { if (f.mu[i]) extra.push(m); });
  }
  return extra;
}

export function alEstado(vista, foto) {
  vista.inf.foto = foto;
  vista.extrasChoque = paredesAhora(vista);   // la predicción choca con ellas
}

export function antesDePredecir(vista, p, entrada) {
  const f = vista.inf.foto;
  if (!f) return;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return;
  p.mult = yo.mu;
  if (yo.i && f.sal > 0) { entrada.x = 0; entrada.y = 0; }
}

// ------------------------------------------------------------
//  Rayos contra rectángulos (método de las "losas")
//  Devuelve la distancia a la que el rayo entra en el rectángulo (o Infinity)
// ------------------------------------------------------------
function rayoRect(ox, oy, dx, dy, r) {
  const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, y0 = r.y - r.h / 2, y1 = r.y + r.h / 2;
  let tmin = -Infinity, tmax = Infinity;
  if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return Infinity; } else {
    let a = (x0 - ox) / dx, b = (x1 - ox) / dx; if (a > b) [a, b] = [b, a];
    tmin = Math.max(tmin, a); tmax = Math.min(tmax, b);
  }
  if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return Infinity; } else {
    let a = (y0 - oy) / dy, b = (y1 - oy) / dy; if (a > b) [a, b] = [b, a];
    tmin = Math.max(tmin, a); tmax = Math.min(tmax, b);
  }
  if (tmax < Math.max(0, tmin)) return Infinity;
  return Math.max(0, tmin);
}

function cercanos(lista, x, y, radio) {
  return lista.filter((r) => Math.abs(r.x - x) < radio + r.w / 2 && Math.abs(r.y - y) < radio + r.h / 2);
}

// Polígono de lo que se ve desde (x,y) hasta "radio"
function poligonoVision(rects, x, y, radio, n = 180) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    let t = radio;
    for (const r of rects) { const q = rayoRect(x, y, dx, dy, r); if (q < t) t = q; }
    pts.push([x + dx * t, y + dy * t]);
  }
  return pts;
}

function seVe(rects, ox, oy, tx, ty, radio) {
  const d = Math.hypot(tx - ox, ty - oy);
  if (d > radio) return false;
  if (d < 1) return true;
  const dx = (tx - ox) / d, dy = (ty - oy) / d;
  for (const r of rects) if (rayoRect(ox, oy, dx, dy, r) < d - 20) return false;
  return true;
}

// ============================================================
//  Dibujo completo (cámara propia)
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const I = vista.inf, f = I.foto, m = vista.mapa;
  if (!f || !estado) return true;
  const yoF = f.j.find((q) => q.id === vista.miId);
  const yo = estado.jugadores.find((q) => q.id === vista.miId) || yoF || { x: m.ancho / 2, y: m.alto / 2 };
  const soyInf = !!(yoF && yoF.i);
  const t = performance.now() / 1000;

  // ---------- cámara ----------
  const verAlto = soyInf ? 1150 : 900;
  const escala = Math.min(H / verAlto, W / (verAlto * 1.9));
  const cx = yo.x, cy = yo.y - 40;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  if (vista.temblor > 0) { ctx.translate((Math.random() - 0.5) * vista.temblor, (Math.random() - 0.5) * vista.temblor); vista.temblor = Math.max(0, vista.temblor - dt * 40); }
  ctx.scale(escala, escala);
  ctx.translate(-cx, -cy);
  const vx0 = cx - W / 2 / escala - 200, vx1 = cx + W / 2 / escala + 200;
  const vy0 = cy - H / 2 / escala - 300, vy1 = cy + H / 2 / escala + 200;

  // ---------- suelo ----------
  ctx.fillStyle = '#0d0d18'; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  const S = m.celda;
  for (let c = Math.max(0, Math.floor(vx0 / S)); c < Math.min(m.cols, Math.ceil(vx1 / S)); c++) {
    for (let r = Math.max(0, Math.floor(vy0 / S)); r < Math.min(m.filas, Math.ceil(vy1 / S)); r++) {
      ctx.fillStyle = (c + r) % 2 ? '#3a3f4f' : '#353a49';
      ctx.fillRect(c * S, r * S, S, S);
    }
  }
  // trampillas y teletransportes
  for (const q of m.trampillas || []) {
    ctx.fillStyle = '#5a4630'; ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(q.x, q.y - q.r); ctx.lineTo(q.x, q.y + q.r); ctx.stroke();
    ctx.fillStyle = '#c9a66b'; ctx.beginPath(); ctx.arc(q.x - 10, q.y, 4, 0, 7); ctx.arc(q.x + 10, q.y, 4, 0, 7); ctx.fill();
  }
  for (const p of m.portales || []) {
    for (const q of [p.a, p.b]) {
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(t * 2);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, p.r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#b388ff'); g.addColorStop(1, 'rgba(110,60,220,0.2)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e0d0ff'; ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, p.r * (0.4 + k * 0.2), k * 2, k * 2 + 3); ctx.stroke(); }
      ctx.restore();
    }
  }

  // ---------- paredes ----------
  const fijas = cercanos(m.cajas, cx, cy, Math.max(vx1 - vx0, vy1 - vy0));
  for (const r of fijas) pared(ctx, r, '#565c70', '#2b2f3d');
  // muros móviles (parpadean antes de cambiar)
  vista.init.muros.forEach((r, i) => {
    if (f.mu[i]) pared(ctx, r, f.am && Math.floor(t * 6) % 2 ? '#c75a5a' : '#6c5a8f', '#3a2f55');
    else if (f.am) { ctx.strokeStyle = 'rgba(255,90,95,0.6)'; ctx.setLineDash([12, 10]); ctx.lineWidth = 4; ctx.strokeRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); ctx.setLineDash([]); }
  });
  // puertas
  vista.init.puertas.forEach((p, i) => puerta(ctx, p, Math.floor(f.pu[i] / 10), f.pu[i] % 10));

  // ---------- jugadores (los que ves) ----------
  const tapan = [...fijas, ...cercanos(paredesAhora(vista), cx, cy, 1400)];
  const radioVer = soyInf ? VISION_INF : f.ap ? VISION_APAGON : VISION_HUMANO;
  const visibles = [];
  for (const p of estado.jugadores) {
    const datos = f.j.find((q) => q.id === p.id) || {};
    let ve = p.id === vista.miId;
    if (!ve && soyInf && datos.i) ve = true;                       // los infectados se ven entre ellos
    if (!ve) ve = seVe(tapan, yo.x, yo.y, p.x, p.y, radioVer + 20);
    if (ve) visibles.push({ ...p, i: datos.i });
    else if (soyInf && datos.ru && !datos.i) ping(I, p.id, p.x, p.y);   // ¡ruido!
  }
  const cosas = visibles.map((p) => ({ y: p.y, dibujar: () => vista.dibujarJugador(ctx, p, estado, dt) }));
  cosas.sort((a, b) => a.y - b.y);
  for (const c of cosas) c.dibujar();
  for (const p of visibles) vista.dibujarNombre(ctx, p);
  vista.dibujarParticulas(ctx, dt);
  vista.dibujarTextos(ctx, dt);

  // ondas de ruido (solo el infectado)
  I.pings = I.pings.filter((q) => (q.t += dt) < 1.4);
  for (const q of I.pings) {
    const k = q.t / 1.4;
    ctx.strokeStyle = `rgba(255,60,60,${0.9 * (1 - k)})`; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(q.x, q.y, 30 + k * 160, 0, Math.PI * 2); ctx.stroke();
  }

  // ---------- NIEBLA ----------
  if (!soyInf) {
    const poli = poligonoVision(cercanos(tapan, yo.x, yo.y, radioVer + 160), yo.x, yo.y - 10, radioVer);
    ctx.save();
    ctx.beginPath();
    ctx.rect(vx0 - 2000, vy0 - 2000, vx1 - vx0 + 4000, vy1 - vy0 + 4000);
    ctx.moveTo(poli[0][0], poli[0][1]);
    for (const q of poli) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    ctx.fillStyle = 'rgba(4,4,10,0.96)';
    ctx.fill('evenodd');
    // borde suave de la linterna
    ctx.beginPath(); ctx.moveTo(poli[0][0], poli[0][1]); for (const q of poli) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.clip();
    const g = ctx.createRadialGradient(yo.x, yo.y, radioVer * 0.35, yo.x, yo.y, radioVer);
    g.addColorStop(0, 'rgba(4,4,10,0)'); g.addColorStop(1, 'rgba(4,4,10,0.85)');
    ctx.fillStyle = g; ctx.fillRect(yo.x - radioVer, yo.y - radioVer, radioVer * 2, radioVer * 2);
    ctx.restore();
    // exploración (para el minimapa)
    const c0 = Math.floor(yo.x / S), r0 = Math.floor(yo.y / S);
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      const c = c0 + dc, r = r0 + dr;
      if (c >= 0 && r >= 0 && c < m.cols && r < m.filas && seVe(tapan, yo.x, yo.y, c * S + S / 2, r * S + S / 2, radioVer + 60)) I.explorado[r * m.cols + c] = 1;
    }
  } else {
    // el infectado: viñeta verdosa
    const g = ctx.createRadialGradient(cx, cy, 200, cx, cy, 900);
    g.addColorStop(0, 'rgba(10,30,10,0)'); g.addColorStop(1, 'rgba(10,30,10,0.55)');
    ctx.fillStyle = g; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  }
  ctx.restore();

  // ---------- en pantalla ----------
  minimapa(ctx, vista, f, soyInf, W, H, t);
  carteles(ctx, vista, f, soyInf, W, H, dt);
  return true;
}

function ping(I, id, x, y) {
  const ultimo = I.pings.find((q) => q.id === id);
  if (ultimo && ultimo.t < 0.7) return;
  I.pings.push({ id, x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 60, t: 0 });
}

function pared(ctx, r, cara, sombra) {
  ctx.fillStyle = sombra; ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2 + 10, r.w, r.h);
  ctx.fillStyle = cara; ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2 - 8, r.w, r.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(r.x - r.w / 2, r.y - r.h / 2 - 8, r.w, r.h);
}

function puerta(ctx, p, estado, vida) {
  const vertical = p.eje === 'e';
  ctx.save(); ctx.translate(p.x, p.y);
  if (estado === 2) { // rota: astillas en el suelo
    ctx.fillStyle = '#8a5a34';
    for (let k = -2; k <= 2; k++) { ctx.save(); ctx.translate(vertical ? k * 8 : k * 26, vertical ? k * 26 : k * 6); ctx.rotate(k * 0.7); ctx.fillRect(-14, -4, 28, 8); ctx.restore(); }
    ctx.restore(); return;
  }
  if (estado === 0) { // abierta: la hoja girada contra la pared
    ctx.fillStyle = '#a0703f'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
    if (vertical) { ctx.fillRect(-4, -p.h / 2, 60, 12); ctx.strokeRect(-4, -p.h / 2, 60, 12); }
    else { ctx.fillRect(-p.w / 2, -4, 12, 60); ctx.strokeRect(-p.w / 2, -4, 12, 60); }
    ctx.restore(); return;
  }
  // cerrada
  ctx.fillStyle = '#5c3a1e'; ctx.fillRect(-p.w / 2, -p.h / 2 + 8, p.w, p.h);
  ctx.fillStyle = '#b07a43'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.fillRect(-p.w / 2, -p.h / 2 - 8, p.w, p.h); ctx.strokeRect(-p.w / 2, -p.h / 2 - 8, p.w, p.h);
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(vertical ? 0 : p.w * 0.3, vertical ? p.h * 0.3 - 8 : -8, 5, 0, 7); ctx.fill();
  if (vida < 3) { // grietas
    ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 3; ctx.beginPath();
    for (let k = 0; k < 3 - vida; k++) { const o = (k - 0.5) * 30; ctx.moveTo(vertical ? -6 : o - 12, vertical ? o - 12 : -14); ctx.lineTo(vertical ? 6 : o + 8, vertical ? o + 10 : 0); ctx.lineTo(vertical ? -4 : o - 4, vertical ? o + 22 : 6); }
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------
//  Minimapa (arriba a la izquierda)
// ------------------------------------------------------------
function minimapa(ctx, vista, f, soyInf, W, H) {
  const m = vista.mapa, I = vista.inf;
  const ancho = Math.min(230, W * 0.26), k = ancho / m.ancho, alto = m.alto * k;
  const x0 = 10, y0 = 34;
  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = '#20232e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, ancho + 8, alto + 8, 8); ctx.fill(); ctx.stroke();
  ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.fillStyle = '#7a8099';
  for (const r of m.cajas) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  vista.init.muros.forEach((r, i) => { if (f.mu[i]) { ctx.fillStyle = '#9a7ad0'; ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); } });
  vista.init.puertas.forEach((p, i) => { const e = Math.floor(f.pu[i] / 10); if (e === 1) { ctx.fillStyle = '#d0904f'; ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); } });
  // lo no explorado, tapado (solo humanos)
  if (!soyInf) {
    ctx.fillStyle = '#0b0c12';
    for (let r = 0; r < m.filas; r++) for (let c = 0; c < m.cols; c++) if (!I.explorado[r * m.cols + c]) ctx.fillRect(c * m.celda - 2, r * m.celda - 2, m.celda + 4, m.celda + 4);
  }
  const punto = (x, y, color, r = 55) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  for (const q of f.j) {
    if (q.id === vista.miId) continue;
    if (soyInf && q.i) punto(q.x, q.y, COLOR_INF);
    else if (!soyInf && !q.i) punto(q.x, q.y, '#4cc9f0');
  }
  if (soyInf) for (const q of I.pings) punto(q.x, q.y, `rgba(255,60,60,${1 - q.t / 1.4})`, 70);
  const yo = f.j.find((q) => q.id === vista.miId);
  if (yo) { punto(yo.x, yo.y, '#ffffff', 75); punto(yo.x, yo.y, yo.i ? COLOR_INF : '#ffd23f', 50); }
  ctx.restore();
}

// ------------------------------------------------------------
//  Carteles
// ------------------------------------------------------------
function rotulo(ctx, txt, x, y, tam, color = '#ffffff', alfa = 1) {
  ctx.save(); ctx.globalAlpha = alfa;
  ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = tam / 6; ctx.strokeStyle = LINEA; ctx.strokeText(txt, x, y);
  ctx.fillStyle = color; ctx.fillText(txt, x, y); ctx.restore();
}

function carteles(ctx, vista, f, soyInf, W, H, dt) {
  const I = vista.inf, base = Math.min(W, H);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  if (I.anuncio > 0 && f.f === 'juego') {
    I.anuncio -= dt;
    rotulo(ctx, soyInf ? '🧟 ¡ERES EL INFECTADO!' : '🏃 ¡HUYE DEL INFECTADO!', W / 2, H * 0.3, base * 0.075, soyInf ? COLOR_INF : '#ffd23f', Math.min(1, I.anuncio));
    rotulo(ctx, soyInf ? 'Contagia a todos. Los oyes cuando corren o abren puertas.' : 'Anda despacio para no hacer ruido. Cierra puertas.', W / 2, H * 0.4, base * 0.04, '#ffffff', Math.min(1, I.anuncio));
  }
  if (f.sal > 0 && f.f === 'juego') rotulo(ctx, soyInf ? `Sales en ${Math.ceil(f.sal)}…` : `El infectado sale en ${Math.ceil(f.sal)}…`, W / 2, H * 0.55, base * 0.06, '#ff5a5f');
  if (f.ap && !soyInf) rotulo(ctx, '¡APAGÓN!', W / 2, H * 0.17, base * 0.05, '#ffd23f', 0.7 + Math.sin(performance.now() / 120) * 0.3);
  if (I.cartel) {
    I.cartel.t += dt;
    if (I.cartel.t > I.cartel.dur) I.cartel = null;
    else rotulo(ctx, I.cartel.txt, W / 2, H * 0.24, base * 0.065, I.cartel.color, Math.min(1, (I.cartel.dur - I.cartel.t) * 2));
  }
  if (f.f !== 'juego' && f.gana) {
    ctx.fillStyle = 'rgba(5,5,15,0.6)'; ctx.fillRect(0, H * 0.3, W, H * 0.3);
    rotulo(ctx, f.gana === 'humanos' ? '🧍 ¡GANAN LOS HUMANOS!' : '🧟 ¡GANAN LOS INFECTADOS!', W / 2, H * 0.4, base * 0.08, f.gana === 'humanos' ? '#4cc9f0' : COLOR_INF);
    const quedan = f.j.filter((q) => !q.i).map((q) => nombre(q.id));
    if (quedan.length) rotulo(ctx, `Sobreviven: ${quedan.join(', ')}`, W / 2, H * 0.51, base * 0.04);
  }
  if (soyInf || f.f !== 'juego') return;
  // humano: aviso si hace ruido
  const yo = f.j.find((q) => q.id === vista.miId);
  if (yo && yo.ru) rotulo(ctx, '🔊 ¡Haces ruido!', W / 2, H - base * 0.08, base * 0.04, '#ff8080');
}

function cartel(vista, txt, color = '#ffffff', dur = 2) { vista.inf.cartel = { txt, color, t: 0, dur }; }

// ============================================================
//  Aspecto: los infectados, verdes
// ============================================================
export function opcionesJugador(vista, p) {
  const d = vista.inf.foto && vista.inf.foto.j.find((q) => q.id === p.id);
  return d && d.i ? { color: COLOR_INF } : null;
}

export function decorarJugador(ctx, vista, p, cuando) {
  if (cuando !== 'delante') return;
  const d = vista.inf.foto && vista.inf.foto.j.find((q) => q.id === p.id);
  if (!d || !d.i) return;
  // brazos de zombi estirados y babas
  ctx.strokeStyle = '#4f8f45'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  const s = Math.sin(performance.now() / 200) * 4;
  ctx.beginPath(); ctx.moveTo(-18, -62); ctx.lineTo(-40, -86 + s); ctx.moveTo(18, -62); ctx.lineTo(40, -86 - s); ctx.stroke();
  ctx.fillStyle = '#b6f09c'; ctx.beginPath(); ctx.ellipse(6, -78 + s * 0.5, 4, 7, 0, 0, 7); ctx.fill();
}

// ============================================================
//  Efectos
// ============================================================
export function efecto(vista, e) {
  const soyYo = e.id === vista.miId;
  switch (e.t) {
    case 'ronda':
      vista.init = { ...vista.init, ...e.datos };
      prepararMapa(vista);
      vista.pred = null;
      cartel(vista, `Ronda ${e.n}: ¡laberinto nuevo!`, '#ffd23f', 2.5);
      return true;
    case 'contagio':
      vista.particulasEn(e.x, e.y, 22, [COLOR_INF, '#d4ffb0', '#3f7a35'], 340, true);
      vista.texto(soyYo ? '¡TE HAN PILLADO!' : '¡CONTAGIADO!', e.x, e.y - 140, COLOR_INF);
      sonido.zap?.(); sonido.plof(0.8);
      if (soyYo) { vibrar(300); vista.inf.anuncio = 3; }
      if (e.por === vista.miId) vibrar(80);
      return true;
    case 'puerta': sonido.toc(e.cerrada ? 1 : 0.6); return true;
    case 'golpePuerta': vista.particulasEn(e.x, e.y, 8, ['#b07a43', '#5c3a1e'], 200); vista.temblor = Math.max(vista.temblor, 6); sonido.pum(0.8); return true;
    case 'puertaRota': vista.particulasEn(e.x, e.y, 20, ['#b07a43', '#5c3a1e', '#ffd23f'], 320, true); vista.texto('¡CRAC!', e.x, e.y - 80, '#ffd23f'); sonido.crack?.(); vista.temblor = 12; return true;
    case 'trampilla': vista.texto('¡TOBOGÁN!', e.x, e.y - 100, '#c9a66b', 0.8); sonido.fiu(1); if (soyYo) vibrar(150); return true;
    case 'apagon': cartel(vista, '💡 ¡APAGÓN!', '#ffd23f', 2); sonido.alarma?.(); return true;
    case 'avisoMuros': cartel(vista, '¡Las paredes se van a mover!', '#ff8080', 2); return true;
    case 'muros': sonido.boom?.(); vista.temblor = Math.max(vista.temblor, 8); return true;
    case 'finRonda': sonido.gol?.(); return true;
    default: return false;
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.inf.foto;
  if (!f) return '';
  const inf = f.j.filter((q) => q.i).length, hum = f.j.length - inf;
  return `<span style="color:#4cc9f0">🧍 ${hum}</span><span class="guion">·</span><span style="color:${COLOR_INF}">🧟 ${inf}</span>`
    + `<span class="meta">Ronda ${f.rn}</span>`;
}

export function estadoBotones(vista) {
  const f = vista.inf.foto;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  if (yo.i) return { a: { texto: 'GOLPE', recarga: yo.cd, apagado: f.sal > 0 || yo.cd > 0 } };
  // ¿Hay una puerta cerca? (lo mismo que mira el servidor)
  let cerca = false;
  vista.init.puertas.forEach((p, i) => { if (Math.floor(f.pu[i] / 10) !== 2 && Math.hypot(p.x - yo.x, p.y - yo.y) < 115) cerca = true; });
  return { a: { texto: 'PUERTA', apagado: !cerca, resaltado: cerca } };
}
