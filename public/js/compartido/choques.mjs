// ============================================================
//  compartido/choques.mjs — Física de los COCHES DE CHOQUE
// ------------------------------------------------------------
//  La usan el servidor (manda) y el móvil (predice su coche).
//  Mando tipo "tanque": joystick arriba/abajo = acelerar/marcha
//  atrás, izquierda/derecha = girar. A = TURBO, B = SALTITO.
//  Los choques entre coches los resuelve solo el servidor.
//  40 px = 1 metro.
// ============================================================

export const COCHE = {
  R: 44,            // radio del coche
  VMAX: 430,        // velocidad máxima (px/s)
  ACEL: 950,
  GIRO: 2.9,        // rad/s
  TURBO: 760, T_TURBO: 1.1, CD_TURBO: 5,
  SALTO: 430, G: 1500, CD_SALTO: 2.5,
};

// ¿Estoy encima de una mancha de aceite / una flecha de turbo?
function enCirculo(p, c) { return Math.hypot(p.x - c.x, p.y - c.y) < c.r; }
function enRect(p, r) { return Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.y - r.y) < r.h / 2; }

// Un paso del coche. p: { x, y, ang, vel, vx, vy, z, vz, turbo, cdTurbo, cdSalto, antA, antB, girando, vmax }
export function pasoCoche(p, e, mapa, dt) {
  const C = COCHE, ev = [];
  const pulsaA = !!e.a && !p.antA; p.antA = !!e.a;
  const pulsaB = !!e.b && !p.antB; p.antB = !!e.b;
  p.turbo = Math.max(0, (p.turbo || 0) - dt);
  p.cdTurbo = Math.max(0, (p.cdTurbo || 0) - dt);
  p.cdSalto = Math.max(0, (p.cdSalto || 0) - dt);
  p.girando = Math.max(0, (p.girando || 0) - dt);
  const enAire = p.z > 0.5;
  const aceite = !enAire && (mapa.aceite || []).some((a) => enCirculo(p, a));
  if (!enAire) for (const f of mapa.flechas || []) if (enRect(p, f)) { if (p.turbo < 0.5) ev.push('flecha'); p.turbo = Math.max(p.turbo, 0.6); }

  if (p.girando > 0) {
    // ¡pillado! da vueltas como una peonza
    p.ang += 11 * dt;
    p.vel *= Math.max(0, 1 - 2.5 * dt);
  } else {
    const gas = Math.max(-1, Math.min(1, -(e.y || 0)));
    const vol = Math.max(-1, Math.min(1, e.x || 0));
    if (pulsaA && p.cdTurbo === 0) { p.turbo = C.T_TURBO; p.cdTurbo = C.CD_TURBO; ev.push('turbo'); }
    if (pulsaB && p.cdSalto === 0 && !enAire) { p.vz = C.SALTO; p.cdSalto = C.CD_SALTO; ev.push('salto'); }
    const vmax = p.vmax || C.VMAX;
    const objetivo = p.turbo > 0 ? C.TURBO : gas * (gas < 0 ? vmax * 0.55 : vmax);
    const dv = objetivo - p.vel;
    p.vel += Math.sign(dv) * Math.min(Math.abs(dv), (Math.abs(objetivo) < Math.abs(p.vel) ? 1.6 : 1) * C.ACEL * dt);
    const giro = vol * C.GIRO * Math.min(1, Math.abs(p.vel) / 160 + 0.25) * (enAire ? 0.35 : 1);
    p.ang += giro * dt * (p.vel < -20 ? -1 : 1);
  }
  // la velocidad real va hacia donde apunta el coche (con más o menos agarre)
  const agarre = enAire ? 0.6 : aceite ? 0.9 : 7;
  const dx = Math.cos(p.ang) * p.vel, dy = Math.sin(p.ang) * p.vel;
  p.vx += (dx - p.vx) * Math.min(1, agarre * dt);
  p.vy += (dy - p.vy) * Math.min(1, agarre * dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  // vertical (saltito)
  if (enAire || p.vz > 0) { p.vz -= C.G * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; ev.push('aterriza'); } }
  // bordes de la pista: rebote acolchado
  const R = C.R;
  const rebote = (n) => { ev.push('pared'); p.vel *= -0.25; if (n === 'x') p.vx *= -0.7; else p.vy *= -0.7; };
  if (p.x < R) { p.x = R; if (p.vx < 0) rebote('x'); }
  if (p.x > mapa.ancho - R) { p.x = mapa.ancho - R; if (p.vx > 0) rebote('x'); }
  if (p.y < R) { p.y = R; if (p.vy < 0) rebote('y'); }
  if (p.y > mapa.alto - R) { p.y = mapa.alto - R; if (p.vy > 0) rebote('y'); }
  // columnas (círculos): rebote
  for (const c of mapa.columnas || []) {
    const ox = p.x - c.x, oy = p.y - c.y, d = Math.hypot(ox, oy);
    if (d < c.r + R && d > 0) {
      const nx = ox / d, ny = oy / d;
      p.x = c.x + nx * (c.r + R); p.y = c.y + ny * (c.r + R);
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) { p.vx -= 1.7 * vn * nx; p.vy -= 1.7 * vn * ny; p.vel *= 0.5; ev.push('pared'); }
    }
  }
  return ev;
}
