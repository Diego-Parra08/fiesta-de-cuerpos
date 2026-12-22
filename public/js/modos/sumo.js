// ============================================================
//  modos/sumo.js — Dibujo del SUMO con cosas raras
// ------------------------------------------------------------
//  Una plataforma (tipo dohyo de sumo) flotando sobre el agua.
//  Aquí se dibuja: el agua, la plataforma de cada ronda, las
//  cajas "?", plátanos, bolas, las nubes de los eliminados y los
//  carteles (3, 2, 1… ¡VIENTO!… ¡Ana gana la ronda!).
//  También predice tu embestida con carga (compartido/sumo.mjs)
//  para que responda al instante.
// ============================================================

import { SUMO, pasoCarga, losetas } from '../compartido/sumo.mjs';
import { estrella } from '../personaje.js';
import { sonido, vibrar } from '../audio.js';

const LINEA = '#1b1b2f';
const LADO = 46;   // grosor de la plataforma (lo que se ve por debajo)

export const margenLado = 20;

export function iniciar(vista) {
  vista.sumo = {
    foto: null, cartel: null, salpicones: [], ondas: [], verBolas: new Map(),
    olas: 0, giroBolas: new Map(),
  };
}

export function alEstado(vista, foto) {
  vista.sumo.foto = foto;
  // El suelo de hielo afecta a tu movimiento: lo copiamos al mapa de la predicción
  vista.mapa.zonas = foto.hielo ? [{ tipo: 'hielo', x: 600, y: 450, w: 6000, h: 6000 }] : [];
}

// Predicción: embestida con carga + viento/balancín (lo mismo que hace el servidor)
export function antesDePredecir(vista, p, entrada) {
  if (pasoCarga(p, entrada, 1 / 60) === 'embestida') {
    sonido.fiu(0.6 + p.fuerza * 0.6);
    vista.anims.get(vista.miId)?.estirar(0.8 + p.fuerza);
  }
  const f = vista.sumo.foto;
  if (f && p.z === 0) { p.vx += f.fz[0]; p.vy += f.fz[1]; }
}

// ============================================================
//  Fondo: agua + plataforma
// ============================================================
export function dibujarFondo(ctx, vista, t) {
  const S = vista.sumo, f = S.foto;
  const W = vista.mapa.ancho, H = vista.mapa.alto;
  // agua (más grande que el mapa para que llene la pantalla)
  const g = ctx.createLinearGradient(0, -300, 0, H + 300);
  g.addColorStop(0, '#0b3d66'); g.addColorStop(1, '#06213d');
  ctx.fillStyle = g;
  ctx.fillRect(-800, -600, W + 1600, H + 1200);
  // olas
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 4;
  for (let k = 0; k < 16; k++) {
    const y = -200 + k * 90 + ((t * 18) % 90);
    ctx.beginPath();
    for (let x = -700; x <= W + 700; x += 40) {
      const yy = y + Math.sin(x / 90 + t * 1.6 + k) * 9;
      if (x === -700) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // salpicones de los que caen
  S.salpicones = S.salpicones.filter((s) => (s.t += 1 / 60) < 1.2);
  for (const s of S.salpicones) {
    if (s.t < 0) continue;
    const k = s.t / 1.2;
    ctx.strokeStyle = `rgba(200,235,255,${1 - k})`; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 60, 30 + k * 110, (30 + k * 110) * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (!f) return;
  dibujarPlataforma(ctx, vista, f.pl, f, t);
}

function trazar(ctx, pl, dy) {
  ctx.beginPath();
  if (pl.tipo === 'cuadrada') {
    const h = pl.r * 0.86;
    const c = Math.cos(pl.ang), s = Math.sin(pl.ang);
    const pts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => [pl.x + x * c - y * s, pl.y + dy + x * s + y * c]);
    ctx.moveTo(...pts[0]); for (const q of pts.slice(1)) ctx.lineTo(...q); ctx.closePath();
  } else {
    ctx.arc(pl.x, pl.y + dy, pl.r, 0, Math.PI * 2);
    if (pl.tipo === 'donut') { ctx.moveTo(pl.x + pl.r * 0.34, pl.y + dy); ctx.arc(pl.x, pl.y + dy, pl.r * 0.34, 0, Math.PI * 2, true); }
    if (pl.tipo === 'agujeros') for (const [hx, hy, hr] of pl.ag) { ctx.moveTo(hx + hr, hy + dy); ctx.arc(hx, hy + dy, hr, 0, Math.PI * 2, true); }
  }
}

function dibujarPlataforma(ctx, vista, pl, f, t) {
  ctx.save();
  // Balancín: la plataforma se desplaza un poco hacia el lado que baja
  const ix = (f.inc?.[0] || 0) * 12, iy = (f.inc?.[1] || 0) * 12;
  ctx.translate(ix, iy);
  const hielo = !!f.hielo;
  const colTop = hielo ? '#d8f3ff' : '#ecd9a8';
  const colLado = hielo ? '#7fb8d6' : '#8a5a34';

  if (pl.tipo === 'trozos') {
    const lista = losetas(pl.x, pl.y, pl.r0);
    const rotas = new Set(pl.rotas), tiemb = new Set(pl.tb);
    const L = SUMO.LOSETA - 4;
    // escala: las losetas también se "encogen" hacia el centro cuando la plataforma se hace pequeña
    for (const pase of [0, 1]) {
      lista.forEach((q, i) => {
        if (rotas.has(i)) return;
        if (Math.hypot(q.x - pl.x, q.y - pl.y) > pl.r + 10) return;
        const sx = tiemb.has(i) ? (Math.random() - 0.5) * 6 : 0;
        ctx.fillStyle = pase === 0 ? colLado : (tiemb.has(i) ? '#e8b48a' : colTop);
        ctx.beginPath(); ctx.roundRect(q.x - L / 2 + sx, q.y - L / 2 + (pase === 0 ? LADO * 0.6 : 0), L, L, 10); ctx.fill();
        if (pase === 1) {
          ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3; ctx.stroke();
          if (tiemb.has(i)) { // grietas
            ctx.strokeStyle = '#6b3b1f'; ctx.lineWidth = 3; ctx.beginPath();
            ctx.moveTo(q.x - 30, q.y - 20); ctx.lineTo(q.x, q.y + 5); ctx.lineTo(q.x + 25, q.y - 10); ctx.moveTo(q.x, q.y + 5); ctx.lineTo(q.x + 5, q.y + 35); ctx.stroke();
          }
        }
      });
    }
  } else {
    // lado (lo que se ve por debajo)
    ctx.fillStyle = colLado; trazar(ctx, pl, LADO); ctx.fill('evenodd');
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    trazar(ctx, pl, LADO); ctx.fill('evenodd');
    ctx.fillStyle = colLado;
    for (let d = 2; d < LADO; d += 4) { trazar(ctx, pl, d); ctx.fill('evenodd'); }
    // parte de arriba
    ctx.fillStyle = colTop; trazar(ctx, pl, 0); ctx.fill('evenodd');
    ctx.strokeStyle = LINEA; ctx.lineWidth = 5; trazar(ctx, pl, 0); ctx.stroke();
    // círculo de paja y líneas de salida (como un dohyo)
    ctx.save(); trazar(ctx, pl, 0); ctx.clip('evenodd');
    ctx.strokeStyle = hielo ? '#9fd8f0' : '#b08a4e'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r * 0.82, 0, Math.PI * 2); ctx.stroke();
    if (pl.tipo !== 'donut') {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(pl.x - 70, pl.y - 20); ctx.lineTo(pl.x - 25, pl.y - 20); ctx.moveTo(pl.x + 25, pl.y + 20); ctx.lineTo(pl.x + 70, pl.y + 20); ctx.stroke();
    }
    if (hielo) { // brillos del hielo
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 10;
      for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(pl.x + k * 120 - 60, pl.y - pl.r); ctx.lineTo(pl.x + k * 120 + 60, pl.y + pl.r); ctx.stroke(); }
    }
    ctx.restore();
  }
  // flecha del balancín
  if (f.ev && f.ev.tipo === 'balancin') {
    const m = Math.hypot(f.inc[0], f.inc[1]);
    if (m > 0.08) {
      ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(Math.atan2(f.inc[1], f.inc[0]));
      ctx.globalAlpha = 0.65; ctx.fillStyle = '#ff5a5f';
      const L = 60 + m * 140;
      ctx.beginPath(); ctx.moveTo(-20, -16); ctx.lineTo(L, -16); ctx.lineTo(L, -36); ctx.lineTo(L + 50, 0); ctx.lineTo(L, 36); ctx.lineTo(L, 16); ctx.lineTo(-20, 16); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// ============================================================
//  Objetos con altura (se ordenan con los jugadores)
// ============================================================
export function objetos(ctx, vista, estado, dt, cosas, t) {
  const f = vista.sumo.foto;
  if (!f) return;
  for (const [x, y] of f.cajas) cosas.push({ y, dibujar: () => caja(ctx, x, y, t) });
  for (const [x, y, cae] of f.pt) cosas.push({ y, dibujar: () => platano(ctx, x, y, cae * 320) });
  const ahora = performance.now();
  for (const [id, x, y, r, esPelota] of f.bolas) {
    if (!vista.sumo.verBolas.has(id)) vista.sumo.verBolas.set(id, ahora);
    const edad = (ahora - vista.sumo.verBolas.get(id)) / 1000;
    const z = esPelota ? Math.max(0, (0.5 - edad) / 0.5) * 380 : 0;   // las pelotas caen del cielo
    const g = (vista.sumo.giroBolas.get(id) || 0) + dt * 6;
    vista.sumo.giroBolas.set(id, g);
    cosas.push({ y, dibujar: () => (esPelota ? pelota(ctx, x, y, r, z, g) : bolaBolos(ctx, x, y, r, g)) });
  }
  if (vista.sumo.verBolas.size > 200) { vista.sumo.verBolas.clear(); vista.sumo.giroBolas.clear(); }
}

function sombra(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
}

function caja(ctx, x, y, t) {
  const z = 18 + Math.sin(t * 3 + x) * 8;
  sombra(ctx, x, y, 30);
  ctx.save(); ctx.translate(x, y - z - 28); ctx.rotate(Math.sin(t * 2 + y) * 0.12);
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = LINEA; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(-30, -30, 60, 60, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = LINEA; ctx.font = 'bold 44px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 3);
  ctx.restore();
}

export function platano(ctx, x, y, z = 0, escala = 1) {
  if (z < 5) sombra(ctx, x, y, 20 * escala);
  ctx.save(); ctx.translate(x, y - 8 - z); ctx.scale(escala, escala);
  ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-26, -6); ctx.quadraticCurveTo(0, 22, 26, -8); ctx.quadraticCurveTo(0, 6, -26, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  // pieles abiertas
  ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(-24, 14); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(24, 16); ctx.lineTo(10, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.arc(26, -8, 4, 0, 7); ctx.fill();
  ctx.restore();
}

function bolaBolos(ctx, x, y, r, giro) {
  sombra(ctx, x, y, r);
  ctx.save(); ctx.translate(x, y - r);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#9b7bff'); g.addColorStop(1, '#3a1d7a');
  ctx.fillStyle = g; ctx.strokeStyle = LINEA; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.rotate(giro); ctx.fillStyle = '#1a0b3a';
  for (const [a, d] of [[0, 0.45], [0.5, 0.5], [-0.45, 0.52]]) { ctx.beginPath(); ctx.arc(Math.cos(a) * r * d, Math.sin(a) * r * d - r * 0.15, r * 0.12, 0, 7); ctx.fill(); }
  ctx.restore();
}

function pelota(ctx, x, y, r, z, giro) {
  sombra(ctx, x, y, r * (1 - Math.min(0.6, z / 600)));
  ctx.save(); ctx.translate(x, y - r - z); ctx.rotate(giro * 0.4);
  const cols = ['#ff5a5f', '#ffffff', '#3ec1ff', '#ffd23f', '#ffffff', '#80ed99'];
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = cols[k]; ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, (k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, 7); ctx.fill();
  ctx.restore();
}

// ============================================================
//  Jugadores: más pequeños cuando caen; anillo de carga, guante, imán
// ============================================================
export function opcionesJugador(vista, p) {
  if (p.z < 0) return { escala: 1.1 * Math.max(0.25, 1 + p.z / 520), transparencia: Math.max(0.3, 1 + p.z / 700) };
  return null;
}

export function decorarJugador(ctx, vista, p, cuando) {
  if (cuando === 'detras') {
    if (p.im) { // imán: ondas que tiran hacia él
      const t = performance.now() / 1000;
      for (let k = 0; k < 3; k++) {
        const r = 260 * (1 - ((t * 1.4 + k / 3) % 1));
        ctx.strokeStyle = `rgba(255,90,95,${0.5 * (1 - r / 260)})`; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    const ca = p.id === vista.miId && vista.pred && !vista.pred.siguiendoServidor ? (vista.pred.carga || 0) : p.ca;
    if (ca > 0) { // anillo de carga en el suelo
      const k = Math.min(1, ca / SUMO.CARGA_MAX);
      ctx.strokeStyle = k >= 1 ? '#ff5a5f' : '#ffd23f'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(0, 0, 48, 20, 0, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
    }
    return;
  }
  if (p.gu) { // guante de boxeo gigante
    ctx.save(); ctx.translate(46, -70 - (p.z || 0)); ctx.rotate(Math.sin(performance.now() / 150) * 0.15);
    ctx.fillStyle = '#ff3b3b'; ctx.strokeStyle = LINEA; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 28, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-22, 10, 12, 10, 0.4, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-14, 24, 28, 12); ctx.strokeRect(-14, 24, 28, 12);
    ctx.restore();
  }
}

// ============================================================
//  Por encima de todo: nubes de los eliminados, viento, ondas
// ============================================================
export function encima(ctx, vista, estado, dt, t) {
  const S = vista.sumo, f = S.foto;
  if (!f) return;
  // viento: rayas que cruzan
  if (f.ev && f.ev.tipo === 'viento') {
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    const a = Math.atan2(f.ev.dy, f.ev.dx);
    for (let k = 0; k < 26; k++) {
      const semilla = k * 97.3;
      const avance = ((t * 900 + semilla * 13) % 2600) - 1300;
      const lateral = ((semilla * 37) % 1800) - 900;
      const x = vista.init.centro.x + Math.cos(a) * avance - Math.sin(a) * lateral;
      const y = vista.init.centro.y + Math.sin(a) * avance + Math.cos(a) * lateral;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * 90, y - Math.sin(a) * 90); ctx.stroke();
    }
    ctx.restore();
  }
  // ondas del muelle
  S.ondas = S.ondas.filter((o) => (o.t += dt) < 0.6);
  for (const o of S.ondas) {
    const k = o.t / 0.6;
    ctx.strokeStyle = `rgba(255,210,63,${1 - k})`; ctx.lineWidth = 12 * (1 - k) + 2;
    ctx.beginPath(); ctx.ellipse(o.x, o.y, 40 + k * 240, (40 + k * 240) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // nubes
  for (const [id, x, y, rec] of f.nubes) nube(ctx, vista, id, x, y, rec, t);
}

function nube(ctx, vista, id, x, y, rec, t) {
  const info = vista.jugadoresSala.get(id) || { color: '#ccc', nombre: '' };
  const yo = id === vista.miId;
  const bot = Math.sin(t * 2 + x) * 6;
  ctx.save(); ctx.translate(x, y + bot);
  ctx.globalAlpha = yo ? 0.95 : 0.75;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath();
  for (const [dx, dy, r] of [[-40, 6, 28], [-12, -14, 34], [22, -8, 30], [44, 8, 24], [0, 14, 30]]) { ctx.moveTo(dx + r, dy); ctx.arc(dx, dy, r, 0, 7); }
  ctx.fill();
  // cara con el color del jugador
  ctx.fillStyle = info.color; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(-7, -3, 3.5, 0, 7); ctx.arc(7, -3, 3.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 8, 6, Math.PI, 0); ctx.stroke();   // cara de pillo
  if (rec > 0) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + (1 - rec / 6) * Math.PI * 2); ctx.stroke();
  } else {
    platano(ctx, 0, 52, 0, 0.6);
  }
  ctx.globalAlpha = 1;
  ctx.font = `bold ${yo ? 26 : 22}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = 6; ctx.strokeStyle = LINEA; ctx.strokeText(info.nombre || '', 0, -52);
  ctx.fillStyle = yo ? '#ffd23f' : '#ffffff'; ctx.fillText(info.nombre || '', 0, -52);
  ctx.restore();
}

// ============================================================
//  Carteles en pantalla
// ============================================================
function rotulo(ctx, txt, x, y, tam, color = '#ffffff', alfa = 1, escala = 1) {
  ctx.save(); ctx.globalAlpha = alfa; ctx.translate(x, y); ctx.scale(escala, escala);
  ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = tam / 6; ctx.strokeStyle = LINEA; ctx.strokeText(txt, 0, 0);
  ctx.fillStyle = color; ctx.fillText(txt, 0, 0);
  ctx.restore();
}

export function dibujarPantalla(ctx, vista, estado, W, H) {
  const S = vista.sumo, f = S.foto;
  if (!f) return;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const base = Math.min(W, H);
  if (f.f === 'cuenta') {
    const n = Math.max(1, 3 - Math.floor(f.tf));
    const frac = f.tf % 1;
    rotulo(ctx, `Ronda ${f.rn}`, W / 2, H * 0.2, base * 0.07, '#ffd23f');
    rotulo(ctx, String(n), W / 2, H * 0.42, base * 0.17, '#ffffff', 0.9 - frac * 0.5, 1.3 - frac * 0.4);
  } else if (f.f === 'ronda' || f.f === 'fin') {
    const g = f.gr;
    ctx.fillStyle = 'rgba(10,10,30,0.45)'; ctx.fillRect(0, H * 0.18, W, H * 0.4);
    rotulo(ctx, g ? `¡${nombre(g)} gana la ronda!` : '¡Nadie gana esta ronda!', W / 2, H * 0.3, base * 0.075, '#ffd23f');
    const lista = Object.entries(f.vic).sort((a, b) => b[1] - a[1]).slice(0, 6);
    rotulo(ctx, lista.map(([id, v]) => `${nombre(id)} ${'●'.repeat(v)}${'○'.repeat(Math.max(0, vista.init.objetivo - v))}`).join('    '),
      W / 2, H * 0.46, base * 0.035);
  }
  // cartel del evento o del "¡SUMO!"
  if (S.cartel) {
    S.cartel.t += 1 / 60;
    const k = S.cartel.t / S.cartel.dur;
    if (k >= 1) S.cartel = null;
    else {
      const esc = k < 0.15 ? 0.5 + k / 0.15 * 0.7 : k < 0.25 ? 1.2 - (k - 0.15) : 1.1;
      rotulo(ctx, S.cartel.txt, W / 2, H * 0.22, base * 0.09, S.cartel.color, k > 0.8 ? (1 - k) * 5 : 1, esc);
    }
  }
  // Soy una nube: explicación
  if (f.nubes.some((n) => n[0] === vista.miId) && f.f === 'juego') {
    rotulo(ctx, '☁️ Eres una nube: muévete y tira plátanos con PLÁTANO', W / 2, H - base * 0.06, base * 0.038, '#ffffff', 0.9);
  }
}

function cartel(vista, txt, color = '#ffffff', dur = 1.6) { vista.sumo.cartel = { txt, color, t: 0, dur }; }

// ============================================================
//  Efectos
// ============================================================
export function efecto(vista, e) {
  const soyYo = e.id === vista.miId;
  switch (e.t) {
    case 'ronda': sonido.clic(); return true;
    case 'ya': cartel(vista, '¡SUMO!', '#ff5a5f', 1.2); sonido.pitido(); vibrar(60); return true;
    case 'evento': cartel(vista, e.txt, '#3ec1ff', 2); sonido.alarma?.(); return true;
    case 'ganaRonda': sonido.gol?.(); if (soyYo) vibrar(200); return true;
    case 'cae':
      vista.texto(soyYo ? '¡AL AGUA!' : '¡FUERA!', e.x, e.y - 120, '#3ec1ff');
      vista.sumo.salpicones.push({ x: e.x, y: e.y, t: -0.85 });
      setTimeout(() => sonido.plof(0.8), 850);
      sonido.trombon?.();
      if (soyYo) vibrar(250);
      return true;
    case 'coge':
      vista.texto(vista.init.objetos[e.o], e.x, e.y - 100, '#ffd23f', 0.7);
      vista.particulasEn(e.x, e.y, 10, ['#ffd23f', '#ffffff'], 220, true);
      sonido.caja?.(); return true;
    case 'usa':
      if (e.o === 'muelle') { sonido.boing(1.2); vista.anims.get(e.id)?.estirar(2); }
      else if (e.o === 'iman') sonido.zap?.();
      else if (e.o === 'guante') { vista.texto('¡GUANTE!', e.x, e.y - 150, '#ff3b3b', 0.8); sonido.poder?.(); }
      else if (e.o === 'bolos') sonido.pum(1);
      else sonido.toc(0.6);
      return true;
    case 'resbalon':
      vista.texto('¡RESBALÓN!', e.x, e.y - 130, '#ffe14d', 0.8);
      sonido.fiu(1); if (soyYo) vibrar(120); return true;
    case 'onda':
      vista.sumo.ondas.push({ x: e.x, y: e.y, t: 0 });
      vista.temblor = Math.max(vista.temblor, 12); sonido.boom?.(); return true;
    case 'loseta':
      vista.particulasEn(e.x, e.y, 8, ['#8a5a34', '#ecd9a8'], 200); sonido.crack?.(); return true;
    case 'pelotazo': sonido.boing(0.35); return true;
    case 'nubePlatano': sonido.fiu(0.4); return true;
    case 'golpe':
      if (e.guante) vista.texto('¡GUANTAZO!', e.x, e.y - 160, '#ff3b3b', 1);
      return false;   // el resto lo hace el efecto normal (¡PLOF!, estrellas…)
    default: return false;
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.sumo.foto;
  if (!f) return '';
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const lista = Object.entries(f.vic).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return `<span>Ronda ${f.rn}</span>` + (lista.length ? `<span class="meta">${lista.map(([id, v]) => `🏆${v} ${nombre(id)}`).join(' · ')}</span>` : '');
}

export function estadoBotones(vista) {
  const f = vista.sumo.foto;
  if (!f) return null;
  const nube = f.nubes.find((n) => n[0] === vista.miId);
  if (nube) {
    return {
      a: { oculto: true }, b: { oculto: true },
      c: { texto: 'PLÁTANO', recarga: nube[3] / 6, apagado: nube[3] > 0, resaltado: nube[3] === 0 },
    };
  }
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  const p = vista.pred;
  const cargando = p && !p.siguiendoServidor ? (p.carga || 0) > 0 : yo.ca > 0;
  const recarga = p && !p.siguiendoServidor ? (p.recargaEmb || 0) / SUMO.RECARGA : yo.re;
  return {
    a: { texto: cargando ? '¡SUELTA!' : 'EMPUJAR', recarga, resaltado: cargando },
    b: { texto: 'SALTAR' },
    c: yo.o ? { texto: vista.init.objetos[yo.o], resaltado: true } : { oculto: true },
  };
}
