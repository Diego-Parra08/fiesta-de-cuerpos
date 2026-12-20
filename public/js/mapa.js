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

const LINEA = '#1b1b2f';
const ALTURA_CAJA = 55;
const ALTURA_MURO = 45;

// ---------- suelo ----------
export function dibujarSuelo(ctx, mapa, t) {
  const W = mapa.ancho, H = mapa.alto;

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

function dibujarZona(ctx, z, t) {
  const x = z.x - z.w / 2, y = z.y - z.h / 2;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, z.w, z.h, 30);
  if (z.tipo === 'hielo') {
    ctx.fillStyle = '#bde8ff'; ctx.fill();
    ctx.clip();
    // brillos que se deslizan
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 8;
    for (let k = 0; k < 6; k++) {
      const off = ((t * 60 + k * 90) % (z.w + 200)) - 100;
      ctx.beginPath(); ctx.moveTo(x + off, y + z.h); ctx.lineTo(x + off + 60, y); ctx.stroke();
    }
    ctx.fillStyle = '#5aa9d6'; ctx.font = 'bold 34px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.globalAlpha = 0.5; ctx.fillText('HIELO', z.x, z.y + 12);
  } else if (z.tipo === 'barro') {
    ctx.fillStyle = '#8d6346'; ctx.fill();
    ctx.clip();
    // burbujas que aparecen y explotan
    for (let k = 0; k < 9; k++) {
      const fase = (t * 0.7 + k * 0.37) % 1;
      const bx = x + ((k * 137) % z.w), by = y + ((k * 71) % z.h);
      ctx.fillStyle = `rgba(70,45,30,${0.8 - fase * 0.8})`;
      ctx.beginPath(); ctx.arc(bx, by, 6 + fase * 16, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#5c3d28'; ctx.font = 'bold 34px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.globalAlpha = 0.6; ctx.fillText('BARRO', z.x, z.y + 12);
  }
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(x, y, z.w, z.h, 30);
  ctx.strokeStyle = 'rgba(27,27,47,0.5)'; ctx.lineWidth = 4; ctx.stroke();
}

function dibujarAcelerador(ctx, a, t) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.ang);
  // si está girado 90º, intercambiamos ancho y alto para que la flecha vaya a lo largo
  const largo = Math.abs(Math.cos(a.ang)) > 0.5 ? a.w : a.h;
  const ancho = Math.abs(Math.cos(a.ang)) > 0.5 ? a.h : a.w;
  ctx.beginPath(); ctx.roundRect(-largo / 2, -ancho / 2, largo, ancho, 14);
  ctx.fillStyle = '#3a3a5c'; ctx.fill();
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4; ctx.stroke();
  ctx.clip();
  // flechas que avanzan
  for (let k = -3; k < 5; k++) {
    const px = ((k * 45 + t * 160) % (largo + 90)) - largo / 2 - 20;
    ctx.strokeStyle = k % 2 ? '#ffd23f' : '#ff9f1c';
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - 12, -ancho * 0.28); ctx.lineTo(px + 8, 0); ctx.lineTo(px - 12, ancho * 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

function dibujarTrampolin(ctx, tr, t) {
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

export function dibujarMuro(ctx, cx, cy, m, colorTapa = '#adb5bd') {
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
