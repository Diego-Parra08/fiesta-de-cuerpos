// ============================================================
//  modos/pruebas.js — Dibujo de la "Zona de pruebas"
// ------------------------------------------------------------
//  El mapa lo dibuja mapa.js (común a todos los modos).
//  Aquí solo añadimos lo propio de este modo: el balón.
// ============================================================

import { dibujarSuelo, objetosMapa } from '../mapa.js';

const LINEA = '#1b1b2f';

export function iniciar(vista) {
  vista.giroBalon = 0;
}

export function dibujarFondo(ctx, vista, t) {
  dibujarSuelo(ctx, vista.init.mapa, t, vista);
}

// Añade a la lista "cosas" lo que debe ordenarse por profundidad (y)
export function objetos(ctx, vista, estado, dt, cosas, t) {
  objetosMapa(ctx, vista.init.mapa, t, cosas);
  if (estado.balon) {
    const b = estado.balon;
    vista.giroBalon += (b.vx * dt) / 22;
    cosas.push({ y: b.y, dibujar: () => dibujarBalon(ctx, b, vista.init.radioBalon, vista.giroBalon) });
  }
}

export function dibujarBalon(ctx, b, r, giro) {
  // sombra
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  const cy = b.y - r;
  ctx.save();
  ctx.translate(b.x, cy);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.rotate(giro);
  ctx.fillStyle = LINEA;
  for (let k = 0; k < 5; k++) {
    const ang = (k / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(ang) * r * 0.85, Math.sin(ang) * r * 0.85, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
