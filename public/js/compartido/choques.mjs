// ============================================================
//  compartido/choques.mjs — Física de los COCHES DE CHOQUE
// ------------------------------------------------------------
//  La usan el servidor (manda) y el móvil (predice su coche).
//  Mando tipo "tanque": joystick arriba/abajo = acelerar/marcha
//  atrás, izquierda/derecha = girar. A = TURBO, B = SALTITO.
//  Los choques entre coches y el daño los resuelve solo el servidor
//  (p.golpe = a qué velocidad te has dado contra algo).
//  40 px = 1 metro.
// ============================================================

export const COCHE = {
  R: 44,            // radio del coche
  VMAX: 265,        // velocidad máxima (px/s): 40 px = 1 m, o sea, unos 24 km/h
  ACEL: 470,
  GIRO: 2.35,       // rad/s
  TURBO: 430, T_TURBO: 0.9, CD_TURBO: 5,
  SALTO: 400, G: 1500, CD_SALTO: 3,
};

// ---------- obstáculos que se mueven (dependen solo del tiempo t) ----------
// molino: dos brazos que giran alrededor de una torre
export function angMolino(mo, t) { return mo.fase + mo.vel * t; }
// barrera que se desliza de un lado a otro
export function posBarrera(b, t) { const k = Math.sin(t * Math.PI * 2 / b.per + b.fase); return { x: b.x + b.dx * k, y: b.y + b.dy * k }; }
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return { d: Math.hypot(px - (ax + dx * k), py - (ay + dy * k)), k };
}

// ¿Estoy encima de una mancha de aceite / una flecha de turbo?
function enCirculo(p, c) { return Math.hypot(p.x - c.x, p.y - c.y) < c.r; }
function enRect(p, r) { return Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.y - r.y) < r.h / 2; }

// Un paso del coche. p: { x, y, ang, vel, vx, vy, z, vz, turbo, cdTurbo, cdSalto, antA, antB, girando, vmax }
export function pasoCoche(p, e, mapa, dt, t = 0) {
  const C = COCHE, ev = [];
  const pulsaA = !!e.a && !p.antA; p.antA = !!e.a;
  const pulsaB = !!e.b && !p.antB; p.antB = !!e.b;
  p.turbo = Math.max(0, (p.turbo || 0) - dt);
  p.cdTurbo = Math.max(0, (p.cdTurbo || 0) - dt);
  p.cdSalto = Math.max(0, (p.cdSalto || 0) - dt);
  p.girando = Math.max(0, (p.girando || 0) - dt);
  const enAire = p.z > 0.5;
  // azotea: si te sales por el borde, te caes (y ya no hay vuelta atrás)
  if (mapa.sinBordes && (p.cayendo || (p.z < 20 && (p.x < 0 || p.y < 0 || p.x > mapa.ancho || p.y > mapa.alto)))) { if (!p.cayendo) { p.cayendo = true; p.vz = Math.min(p.vz, 0); ev.push('cae'); } p.vz -= C.G * dt; p.z += p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.ang += 2.5 * dt; return ev; }
  const aceite = !enAire && ((mapa.aceite || []).some((a) => enCirculo(p, a)) || (mapa.aceiteDin || []).some((a) => enCirculo(p, a)));
  // rampas: si pasas rápido por encima, ¡a volar!
  if (!enAire) for (const r of mapa.rampas || []) if (enRect(p, r) && p.vx * Math.cos(r.ang) + p.vy * Math.sin(r.ang) > 150 && p.vz <= 0) { p.vz = 500; ev.push('rampa'); }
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
    const vmax = (p.vmax || C.VMAX) * (p.lento > 0 ? 0.5 : 1);
    const objetivo = p.turbo > 0 ? C.TURBO : gas * (gas < 0 ? vmax * 0.55 : vmax);
    const dv = objetivo - p.vel;
    p.vel += Math.sign(dv) * Math.min(Math.abs(dv), (Math.abs(objetivo) < Math.abs(p.vel) ? 1.6 : 1) * C.ACEL * dt);
    const giro = vol * C.GIRO * Math.min(1, Math.abs(p.vel) / 110 + 0.25) * (enAire ? 0.35 : 1);
    p.ang += giro * dt * (p.vel < -20 ? -1 : 1);
  }
  // la velocidad real va hacia donde apunta el coche (con más o menos agarre)
  const agarre = enAire ? 0.6 : aceite ? 0.9 : mapa.agarre || 7;
  const dx = Math.cos(p.ang) * p.vel, dy = Math.sin(p.ang) * p.vel;
  p.vx += (dx - p.vx) * Math.min(1, agarre * dt);
  p.vy += (dy - p.vy) * Math.min(1, agarre * dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  // vertical (saltito)
  if (enAire || p.vz > 0) { p.vz -= C.G * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; ev.push('aterriza'); } }
  // bordes de la pista: rebote acolchado
  const R = C.R;
  const rebote = (n) => { p.golpe = Math.max(p.golpe || 0, Math.abs(n === 'x' ? p.vx : p.vy)); ev.push('pared'); p.vel *= -0.25; if (n === 'x') p.vx *= -0.7; else p.vy *= -0.7; };
  if (!mapa.sinBordes) {
  if (p.x < R) { p.x = R; if (p.vx < 0) rebote('x'); }
  if (p.x > mapa.ancho - R) { p.x = mapa.ancho - R; if (p.vx > 0) rebote('x'); }
  if (p.y < R) { p.y = R; if (p.vy < 0) rebote('y'); }
  if (p.y > mapa.alto - R) { p.y = mapa.alto - R; if (p.vy > 0) rebote('y'); }
  }
  if (p.z < 40) {
    // setas de pinball: rebote fortísimo
    for (const c of mapa.setas || []) {
      const ox = p.x - c.x, oy = p.y - c.y, d = Math.hypot(ox, oy);
      if (d < c.r + R && d > 0) {
        const nx = ox / d, ny = oy / d;
        p.x = c.x + nx * (c.r + R + 1); p.y = c.y + ny * (c.r + R + 1);
        const vn = p.vx * nx + p.vy * ny;
        p.vx += (-vn * 1.6 + 260) * nx; p.vy += (-vn * 1.6 + 260) * ny; p.vel *= 0.3;
        ev.push('seta');
      }
    }
    // molinos: los brazos te barren
    for (const mo of mapa.molinos || []) {
      const ox = p.x - mo.x, oy = p.y - mo.y, d = Math.hypot(ox, oy);
      if (d < mo.r + R) { const nx = ox / (d || 1), ny = oy / (d || 1); p.x = mo.x + nx * (mo.r + R); p.y = mo.y + ny * (mo.r + R); const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= 1.6 * vn * nx; p.vy -= 1.6 * vn * ny; p.vel *= 0.4; } }
      const a = angMolino(mo, t);
      for (const k of [1, -1]) {
        const bx = mo.x + Math.cos(a) * mo.largo * k, by = mo.y + Math.sin(a) * mo.largo * k;
        const { d: dd, k: kk } = distSeg(p.x, p.y, mo.x, mo.y, bx, by);
        if (dd < R + 14 && kk > 0) {
          const tx = -Math.sin(a) * k * Math.sign(mo.vel), ty = Math.cos(a) * k * Math.sign(mo.vel);
          const vBrazo = Math.abs(mo.vel) * mo.largo * kk;
          p.vx = tx * (vBrazo * 1.5 + 230) + Math.cos(a) * k * 80; p.vy = ty * (vBrazo * 1.5 + 230) + Math.sin(a) * k * 80;
          p.vel *= 0.3; p.x += tx * 6; p.y += ty * 6;
          ev.push('molino');
          break;
        }
      }
    }
    // barreras que se deslizan
    for (const b of mapa.barreras || []) {
      const q = posBarrera(b, t);
      const dx = p.x - q.x, dy = p.y - q.y;
      const ox = b.w / 2 + R - Math.abs(dx), oy = b.h / 2 + R - Math.abs(dy);
      if (ox > 0 && oy > 0) {
        p.golpe = Math.max(p.golpe || 0, Math.abs(ox < oy ? p.vx : p.vy));
        if (ox < oy) { p.x += Math.sign(dx || 1) * ox; p.vx = Math.sign(dx || 1) * Math.max(Math.abs(p.vx) * 0.6, 120); }
        else { p.y += Math.sign(dy || 1) * oy; p.vy = Math.sign(dy || 1) * Math.max(Math.abs(p.vy) * 0.6, 120); }
        p.vel *= 0.4; ev.push('pared');
      }
    }
  }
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
