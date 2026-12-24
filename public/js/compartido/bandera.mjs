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

// Cajas con la parte de arriba inclinada (rampas, escaleras de casa y tejados):
//   f: 'x+', 'x-', 'y+', 'y-' -> rampa que sube hacia ese lado, desde zb (o z0) hasta z1
//   f: 'gx', 'gy'             -> tejado a dos aguas con la cumbrera a lo largo de x o de y
export function altoEn(r, x, y) {
  if (!r.f) return altoDe(r);
  const b = r.zb ?? (r.z0 || 0), H = r.z1 - b, u = Math.max(0, Math.min(1, (x - r.x) / r.w + 0.5)), v = Math.max(0, Math.min(1, (y - r.y) / r.h + 0.5));
  switch (r.f) {
    case 'x+': return b + H * u; case 'x-': return b + H * (1 - u); case 'y+': return b + H * v; case 'y-': return b + H * (1 - v);
    case 'gx': return b + H * (1 - Math.abs(v * 2 - 1)); default: return b + H * (1 - Math.abs(u * 2 - 1));
  }
}

const enCaja = (r, x, y, m) => Math.abs(x - r.x) <= r.w / 2 + m && Math.abs(y - r.y) <= r.h / 2 + m;

// ------------------------------------------------------------
//  Mapas grandes: el terreno puede tener relieve (montañas) y las
//  cajas se reparten en una rejilla para mirar solo las de cerca
// ------------------------------------------------------------
//  mapa.terreno = { paso, nx, ny, h: [alturas en px] } — cada cuadro son dos triángulos (igual que se dibuja)
export function alturaTerreno(mapa, x, y) {
  const T = mapa.terreno; if (!T) return 0;
  const gx = Math.max(0, Math.min(T.nx - 1.001, x / T.paso)), gy = Math.max(0, Math.min(T.ny - 1.001, y / T.paso)), i = Math.floor(gx), k = Math.floor(gy), fx = gx - i, fy = gy - k, n = T.nx;
  const a = T.h[k * n + i], b = T.h[k * n + i + 1], c = T.h[(k + 1) * n + i], d = T.h[(k + 1) * n + i + 1];
  return fx + fy <= 1 ? a + (b - a) * fx + (c - a) * fy : d + (c - d) * (1 - fx) + (b - d) * (1 - fy);
}
const CELDA = 260;
// las cajas que hay cerca de (x, y): la misma lista sirve para toda la casilla
export function cercanas(mapa, x, y) {
  if (mapa.cajas.length < 150) return mapa.cajas;
  let G = mapa._rejilla;
  if (!G) {
    const nx = Math.ceil(mapa.ancho / CELDA), ny = Math.ceil(mapa.alto / CELDA), l = Array.from({ length: nx * ny }, () => []), M = 90;
    for (const r of mapa.cajas) for (let i = Math.max(0, Math.floor((r.x - r.w / 2 - M) / CELDA)); i <= Math.min(nx - 1, Math.floor((r.x + r.w / 2 + M) / CELDA)); i++) for (let k = Math.max(0, Math.floor((r.y - r.h / 2 - M) / CELDA)); k <= Math.min(ny - 1, Math.floor((r.y + r.h / 2 + M) / CELDA)); k++) l[k * nx + i].push(r);
    G = { nx, ny, l }; Object.defineProperty(mapa, '_rejilla', { value: G, enumerable: false, writable: true, configurable: true });
  }
  return G.l[Math.max(0, Math.min(G.ny - 1, Math.floor(y / CELDA))) * G.nx + Math.max(0, Math.min(G.nx - 1, Math.floor(x / CELDA)))];
}

// ¿Sobre qué estoy? Altura de lo más alto que piso (el terreno o una caja), sin pasar de zMax
export function sueloBan(mapa, x, y, zMax) {
  let mejor = mapa.terreno ? alturaTerreno(mapa, x, y) : 0;
  for (const r of cercanas(mapa, x, y)) {
    if (!enCaja(r, x, y, 12)) continue;
    const z = altoEn(r, x, y);
    if (z <= zMax && z > mejor) mejor = z;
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
    if (p.z > s.z1 + 4 || p.z < (s.z0 || 0) - 12) continue;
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
    const s0 = s.z0 || 0;
    const hacia = ex * s.dx + ey * s.dy;                     // + = hacia la pared (subir)
    if (!p.esc && (hacia > 0.25 || p.z > s0 + 6) && !(p.z >= s.z1 - 2 && hacia >= 0)) { p.esc = true; p.vz = 0; }
    if (p.esc) {
      if (salta) {                                           // se suelta de un salto hacia atrás
        p.esc = false; p.sinEsc = 0.45; p.vx = -s.dx * 5; p.vy = -s.dy * 5; p.vz = 300; p.suelo = null; ev.push('salto');
      } else {
        const vel = Math.abs(hacia) > 0.12 ? hacia * B.VEL_ESC : 0;
        p.z = Math.max(s0, p.z + vel * dt); p.vz = 0; p.vx = 0; p.vy = 0; p.suelo = null;
        // pegadito a la escalera
        const tx = s.x - s.dx * (B.R + 2), ty = s.y - s.dy * (B.R + 2), k = Math.min(1, 10 * dt);
        p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
        if (vel > 0 && p.z >= s.z1 - 3) {                    // ¡arriba! un pasito hacia dentro
          p.z = s.z1; p.suelo = s.z1; p.esc = false; p.sinEsc = 0.5;
          p.x = s.x + s.dx * 16; p.y = s.y + s.dy * 16; p.vx = s.dx * 4; p.vy = s.dy * 4; ev.push('arriba');
        } else if (vel < 0 && p.z <= s0 + 0.5) { p.z = s0; p.suelo = s0; p.esc = false; p.sinEsc = 0.25; }
        return ev;
      }
    }
  } else p.esc = false;

  // ----- andar -----
  const enSuelo = p.suelo !== null && p.suelo !== undefined;
  if (salta && enSuelo) { p.vz = B.SALTO * (p.brinco || 1); p.suelo = null; ev.push('salto'); }
  // propulsor (battle royale): manteniendo SALTAR en el aire se vuela mientras quede combustible
  p.tSalto = e.b ? (p.tSalto || 0) + dt : 0; p.vuela = false;
  if (p.jet > 0 && e.b && !enSuelo && p.tSalto > 0.2) { p.vuela = true; p.jet = Math.max(0, p.jet - dt); p.vz = Math.min(330, p.vz + (B.G + 1500) * dt); }
  // gancho: tira de ti hasta el punto donde se ha clavado
  if (p.gan) {
    const gx = p.gan.x - p.x, gy = p.gan.y - p.y, gz = p.gan.z - p.z - 40, d = Math.hypot(gx, gy, gz); p.gan.t -= dt;
    if (d < 62 || p.gan.t <= 0 || (salta && !enSuelo)) { p.vz = Math.max(p.vz, d < 90 ? 430 : 200); p.vx = Math.max(-7, Math.min(7, gx / (d || 1) * 7)); p.vy = Math.max(-7, Math.min(7, gy / (d || 1) * 7)); p.gan = null; ev.push('gancho'); } else {
      const V = 1000, q = Math.min(1, dt * 9); p.suelo = null; p.vx += (gx / d * V / 60 - p.vx) * q; p.vy += (gy / d * V / 60 - p.vy) * q; p.vz += (gz / d * V - p.vz) * q + B.G * dt;
    }
  }
  let max = p.mult || 1;
  for (const w of mapa.agua || []) if (p.z < (w.z || 0) + 5 && enCaja(w, p.x, p.y, 0)) { max *= 0.55; break; }
  const v = nuevaVelocidad({ x: p.vx, y: p.vy }, { x: ex, y: ey }, { enAire: false, mareo: 0, empujon: p.empujon, suelo: { tipo: 'normal', flecha: null }, mult: max });
  if (p.gan) { /* manda el gancho */ } else if (enSuelo && p.suelo !== null) { p.vx = v.x; p.vy = v.y; } else { p.vx += (v.x - p.vx) * 0.45; p.vy += (v.y - p.vy) * 0.45; }   // en el aire se controla menos
  const x0 = p.x, y0 = p.y; p.x += p.vx; p.y += p.vy;
  // cuestas: las muy empinadas (más de unos 50 grados) no se suben
  if (mapa.terreno) {
    const d = Math.hypot(p.vx, p.vy), sube = (x, y) => alturaTerreno(mapa, x, y) - Math.max(p.z, alturaTerreno(mapa, x0, y0));
    if (d > 0.3 && sube(p.x, p.y) > d * 1.15 + 0.6) { if (sube(p.x, y0) <= Math.abs(p.vx) * 1.15 + 0.6) { p.y = y0; p.vy = 0; } else if (sube(x0, p.y) <= Math.abs(p.vy) * 1.15 + 0.6) { p.x = x0; p.vx = 0; } else { p.x = x0; p.y = y0; p.vx *= 0.3; p.vy *= 0.3; } }
  }

  // ----- chocar con lo que es más alto que mis pies (y no me pasa por encima de la cabeza) -----
  const cerca = cercanas(mapa, p.x, p.y);
  for (const r of cerca) {
    if (altoDe(r) <= p.z + (enSuelo ? B.PASO : 6)) continue;
    if ((r.z0 || 0) >= p.z + B.ALTO) continue;
    if (Math.abs(p.x - r.x) < r.w / 2 + B.R && Math.abs(p.y - r.y) < r.h / 2 + B.R && !(r.f && altoEn(r, p.x, p.y) <= p.z + (enSuelo ? B.PASO : 6))) sacar(p, r, B.R);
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
    if (p.vz > 0) for (const r of cerca) if (r.z0 && antes + B.ALTO <= r.z0 + 1 && p.z + B.ALTO > r.z0 && enCaja(r, p.x, p.y, 10)) { p.z = r.z0 - B.ALTO; p.vz = 0; }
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

// el plano inclinado de una rampa o de un lado del tejado: v = cuánto se sale el punto, n = cómo cambia a lo largo del rayo
function plano(r, lado, ox, oy, oz, d) {
  const b = r.zb ?? (r.z0 || 0), H = r.z1 - b;
  if (r.f[0] === 'g') { const s = (lado === 'a' ? 1 : -1) * H / ((r.f === 'gx' ? r.h : r.w) / 2), q = r.f === 'gx' ? oy - r.y : ox - r.x; return { v: oz + s * q - r.z1, n: d.z + s * (r.f === 'gx' ? d.y : d.x) }; }
  const enX = r.f[0] === 'x', L = enX ? r.w : r.h, s = (r.f[1] === '+' ? 1 : -1) * H / L, q = enX ? ox - r.x : oy - r.y; return { v: oz - (b + H / 2) - s * q, n: d.z - s * (enX ? d.x : d.y) };
}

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
    if (r.f && (r.f[0] === 'g' ? 'ab' : 'a').split('').some((k) => { const h = plano(r, k, ox, oy, oz, d); if (h.n > 1e-9) b = Math.min(b, -h.v / h.n); else if (h.n < -1e-9) a = Math.max(a, -h.v / h.n); else if (h.v > 0) return true; return a > b; })) continue;
    if (a < t) t = a;
  }
  return Math.max(0, t);
}

function porCasillas(mapa, ox, oy, oz, d, max) {
  const l = Math.hypot(d.x, d.y); let ant = null;
  if (l < 1e-6) return primera3(cercanas(mapa, ox, oy), ox, oy, oz, d, max);
  const paso = CELDA * 0.3 / l;      // las listas llevan 90 px de margen, así que no se salta ninguna
  for (let a = 0; a < max + paso; a += paso) {
    const lista = cercanas(mapa, ox + d.x * a, oy + d.y * a); if (lista === ant) continue; ant = lista;
    const t = primera3(lista, ox, oy, oz, d, max); if (t < max && t <= a + paso * 2) return t;
    if (t < max) max = Math.min(max, t);
  }
  return max;
}

// lo mismo, pero teniendo en cuenta el relieve del terreno
export function rayoMapa(mapa, ox, oy, oz, d, max) {
  let t = mapa.cajas.length < 150 ? primera3(mapa.cajas, ox, oy, oz, d, max) : porCasillas(mapa, ox, oy, oz, d, max);
  if (!mapa.terreno) return t;
  const PASO = 24; let a = 0;
  for (let b = PASO; a < t; b += PASO) {
    const q = Math.min(b, t); if (oz + d.z * q < alturaTerreno(mapa, ox + d.x * q, oy + d.y * q)) { let lo = a, hi = q; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (oz + d.z * m < alturaTerreno(mapa, ox + d.x * m, oy + d.y * m)) hi = m; else lo = m; } return Math.max(0, lo); }
    a = q; if (oz + d.z * q > (mapa.terreno.max || 1e9) && d.z >= 0) break;
  }
  return t;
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
