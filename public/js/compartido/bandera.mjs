// ============================================================
//  compartido/bandera.mjs — Física de «Captura la bandera»
// ------------------------------------------------------------
//  La usan el servidor (manda) y el móvil (predice su personaje).
//  El mapa son rectángulos con ALTURA: cada caja ocupa de z0 a z1
//  (en px; 40 px = 1 m). Con eso:
//    · puedes saltar encima de coches, cajas, rocas y murallas
//    · hay escaleras de mano (te agarras y subes o bajas)
//    · las balas van en 3D: pasan por encima de un muro bajo, por
//      una ventana rota, y pueden dar a quien está en una torre
// ============================================================

import { FIS, nuevaVelocidad } from './fisica.mjs';

export const BAN = {
  R: 30,            // radio del personaje
  ALTO: 72,         // altura del personaje (1,8 m)
  OJO: 62,          // altura de los ojos (de ahí sale el disparo)
  PASO: 18,         // escalón que se sube sin saltar
  G: 1500, SALTO: 540,
  VEL_ESC: 115,     // subir por la escalera (px/s)
  INCL: 1.25,       // cuánto se puede mirar arriba y abajo
};

// Altura de cada tipo de caja (px) si el mapa no dice otra cosa
export const ALTOS = {
  pared: 128, muro: 104, roca: 64, torre: 360, almena: 168, ruina: 136, ruinaB: 52, coche: 54, caja: 44, seto: 92, arbol: 260, borde: 160,
};
export const altoDe = (r) => (r.z1 !== undefined ? r.z1 : ALTOS[r.t] ?? 128);

const enCaja = (r, x, y, m) => Math.abs(x - r.x) <= r.w / 2 + m && Math.abs(y - r.y) <= r.h / 2 + m;

// ¿Sobre qué estoy? Altura de lo más alto que piso (0 = el suelo), sin pasar de zMax
export function sueloBan(mapa, x, y, zMax) {
  let mejor = 0;
  for (const r of mapa.cajas) {
    const z = altoDe(r);
    if (z > zMax || z <= mejor) continue;
    if (enCaja(r, x, y, 12)) mejor = z;
  }
  return mejor;
}

function rebotar(p, nx, ny) { const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; } }

function sacar(p, r, R) {
  const px = Math.max(r.x - r.w / 2, Math.min(p.x, r.x + r.w / 2)), py = Math.max(r.y - r.h / 2, Math.min(p.y, r.y + r.h / 2));
  let dx = p.x - px, dy = p.y - py; const d = Math.hypot(dx, dy);
  if (d >= R) return;
  if (d < 1e-6) {
    const ox = r.w / 2 - Math.abs(p.x - r.x), oy = r.h / 2 - Math.abs(p.y - r.y);
    if (ox < oy) { const s = Math.sign(p.x - r.x) || 1; p.x = r.x + s * (r.w / 2 + R); rebotar(p, s, 0); } else { const s = Math.sign(p.y - r.y) || 1; p.y = r.y + s * (r.h / 2 + R); rebotar(p, 0, s); }
    return;
  }
  dx /= d; dy /= d; p.x += dx * (R - d); p.y += dy * (R - d); rebotar(p, dx, dy);
}

// escalera de mano a la que estoy pegado: { x, y, dx, dy, z1 } — (dx, dy) = hacia la pared
export function escaleraEn(mapa, p) {
  for (const s of mapa.escaleras || []) {
    if (p.z > s.z1 + 4) continue;
    const ax = p.x - s.x, ay = p.y - s.y;
    const fuera = -(ax * s.dx + ay * s.dy), lado = Math.abs(ax * s.dy - ay * s.dx);
    if (fuera > -6 && fuera < BAN.R + 26 && lado < 38) return s;
  }
  return null;
}

/**
 * Un paso (dt s) de un jugador.
 *  p: { x, y, z, vx, vy (px por paso de 1/60), vz (px/s), suelo, antB, empujon, mult, esc, sinEsc }
 *  e: { x, y } dirección en el mundo (ya girada), b = saltar
 */
export function pasoBandera(p, e, mapa, dt) {
  const ev = [], B = BAN;
  const salta = !!e.b && !p.antB; p.antB = !!e.b;
  p.empujon = Math.max(0, (p.empujon || 0) - dt);
  p.sinEsc = Math.max(0, (p.sinEsc || 0) - dt);
  const ex = e.x || 0, ey = e.y || 0;

  // ----- escalera de mano -----
  const s = p.sinEsc > 0 ? null : escaleraEn(mapa, p);
  if (s) {
    const hacia = ex * s.dx + ey * s.dy;                     // + = hacia la pared (subir)
    if (!p.esc && (hacia > 0.25 || p.z > 6) && !(p.z >= s.z1 - 2 && hacia >= 0)) { p.esc = true; p.vz = 0; }
    if (p.esc) {
      if (salta) {                                           // se suelta de un salto hacia atrás
        p.esc = false; p.sinEsc = 0.45; p.vx = -s.dx * 5; p.vy = -s.dy * 5; p.vz = 300; p.suelo = null; ev.push('salto');
      } else {
        const vel = Math.abs(hacia) > 0.12 ? hacia * B.VEL_ESC : 0;
        p.z = Math.max(0, p.z + vel * dt); p.vz = 0; p.vx = 0; p.vy = 0; p.suelo = null;
        // pegadito a la escalera
        const tx = s.x - s.dx * (B.R + 2), ty = s.y - s.dy * (B.R + 2), k = Math.min(1, 10 * dt);
        p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
        if (vel > 0 && p.z >= s.z1 - 3) {                    // ¡arriba! un pasito hacia dentro
          p.z = s.z1; p.suelo = s.z1; p.esc = false; p.sinEsc = 0.5;
          p.x = s.x + s.dx * 16; p.y = s.y + s.dy * 16; p.vx = s.dx * 4; p.vy = s.dy * 4; ev.push('arriba');
        } else if (vel < 0 && p.z <= 0.5) { p.z = 0; p.suelo = 0; p.esc = false; p.sinEsc = 0.25; }
        return ev;
      }
    }
  } else p.esc = false;

  // ----- andar -----
  const enSuelo = p.suelo !== null && p.suelo !== undefined;
  if (salta && enSuelo) { p.vz = B.SALTO; p.suelo = null; ev.push('salto'); }
  let max = p.mult || 1;
  if (p.z < 5) for (const w of mapa.agua || []) if (enCaja(w, p.x, p.y, 0)) { max *= 0.55; break; }
  const v = nuevaVelocidad({ x: p.vx, y: p.vy }, { x: ex, y: ey }, { enAire: false, mareo: 0, empujon: p.empujon, suelo: { tipo: 'normal', flecha: null }, mult: max });
  if (enSuelo) { p.vx = v.x; p.vy = v.y; } else { p.vx += (v.x - p.vx) * 0.45; p.vy += (v.y - p.vy) * 0.45; }   // en el aire se controla menos
  p.x += p.vx; p.y += p.vy;

  // ----- chocar con lo que es más alto que mis pies (y no me pasa por encima de la cabeza) -----
  for (const r of mapa.cajas) {
    if (altoDe(r) <= p.z + (enSuelo ? B.PASO : 6)) continue;
    if ((r.z0 || 0) >= p.z + B.ALTO) continue;
    if (Math.abs(p.x - r.x) < r.w / 2 + B.R && Math.abs(p.y - r.y) < r.h / 2 + B.R) sacar(p, r, B.R);
  }
  if (p.x < B.R) { p.x = B.R; rebotar(p, 1, 0); }
  if (p.x > mapa.ancho - B.R) { p.x = mapa.ancho - B.R; rebotar(p, -1, 0); }
  if (p.y < B.R) { p.y = B.R; rebotar(p, 0, 1); }
  if (p.y > mapa.alto - B.R) { p.y = mapa.alto - B.R; rebotar(p, 0, -1); }

  // ----- altura -----
  if (p.suelo !== null && p.suelo !== undefined) {
    const q = sueloBan(mapa, p.x, p.y, p.z + B.PASO);
    if (q < p.z - B.PASO) { p.suelo = null; p.vz = 0; } else { p.z = q; p.suelo = q; p.vz = 0; }
  }
  if (p.suelo === null || p.suelo === undefined) {
    const antes = p.z;
    p.vz -= B.G * dt; p.z += p.vz * dt;
    // techo (el piso de arriba, un dintel…): me doy en la cabeza y caigo
    if (p.vz > 0) for (const r of mapa.cajas) if (r.z0 && antes + B.ALTO <= r.z0 + 1 && p.z + B.ALTO > r.z0 && enCaja(r, p.x, p.y, 10)) { p.z = r.z0 - B.ALTO; p.vz = 0; }
    if (p.vz <= 0) {
      const q = sueloBan(mapa, p.x, p.y, Math.max(antes, p.z) + 6);
      if (p.z <= q) { if (p.vz < -500) ev.push('aterriza'); p.z = q; p.vz = 0; p.suelo = q; }
    }
  }
  return ev;
}

// ============================================================
//  Disparos en 3D
// ============================================================
// dirección a partir de hacia dónde miras (giro) y la inclinación (+ = arriba)
export function direccion(giro, incl) { const c = Math.cos(incl); return { x: Math.cos(giro) * c, y: Math.sin(giro) * c, z: Math.sin(incl) }; }

// primera caja (o el suelo) que corta el rayo: distancia
export function primera3(cajas, ox, oy, oz, d, max) {
  let t = max;
  if (d.z < 0) t = Math.min(t, -oz / d.z);
  for (const r of cajas) {
    let a = 0, b = t;
    // x
    if (Math.abs(d.x) < 1e-9) { if (Math.abs(ox - r.x) > r.w / 2) continue; } else { let p = (r.x - r.w / 2 - ox) / d.x, q = (r.x + r.w / 2 - ox) / d.x; if (p > q) { const s = p; p = q; q = s; } if (p > a) a = p; if (q < b) b = q; if (a > b) continue; }
    if (Math.abs(d.y) < 1e-9) { if (Math.abs(oy - r.y) > r.h / 2) continue; } else { let p = (r.y - r.h / 2 - oy) / d.y, q = (r.y + r.h / 2 - oy) / d.y; if (p > q) { const s = p; p = q; q = s; } if (p > a) a = p; if (q < b) b = q; if (a > b) continue; }
    const z0 = r.z0 || 0, z1 = altoDe(r);
    if (Math.abs(d.z) < 1e-9) { if (oz < z0 || oz > z1) continue; } else { let p = (z0 - oz) / d.z, q = (z1 - oz) / d.z; if (p > q) { const s = p; p = q; q = s; } if (p > a) a = p; if (q < b) b = q; if (a > b) continue; }
    if (a < t) t = a;
  }
  return Math.max(0, t);
}

// rayo contra un jugador (cilindro de radio r, de z a z + alto): distancia o Infinity
export function rayoJugador(ox, oy, oz, d, x, y, z, r, alto) {
  const fx = ox - x, fy = oy - y, A = d.x * d.x + d.y * d.y;
  let a = 0, b = Infinity;
  if (A > 1e-9) {
    const B = fx * d.x + fy * d.y, C = fx * fx + fy * fy - r * r, D = B * B - A * C;
    if (D < 0) return Infinity;
    const s = Math.sqrt(D); a = Math.max(0, (-B - s) / A); b = (-B + s) / A;
  } else if (fx * fx + fy * fy > r * r) return Infinity;
  if (Math.abs(d.z) < 1e-9) { if (oz < z || oz > z + alto) return Infinity; } else { let p = (z - oz) / d.z, q = (z + alto - oz) / d.z; if (p > q) { const s = p; p = q; q = s; } a = Math.max(a, p); b = Math.min(b, q); }
  return a <= b ? a : Infinity;
}

// flechas del arco: vuelan con gravedad (igual en el servidor y en los móviles)
export const FLECHA = { G: 620, VMIN: 900, VMAX: 2300, T_TENSAR: 0.9 };
export function posFlecha(f, t) { return { x: f.x + f.vx * t, y: f.y + f.vy * t, z: f.z + f.vz * t - FLECHA.G * t * t / 2 }; }
