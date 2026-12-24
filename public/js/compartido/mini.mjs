// ============================================================
//  compartido/mini.mjs — Física de los minijuegos en 3D nuevos
//  (patata bomba, balón prisionero, escondite, el topo, asedio)
// ------------------------------------------------------------
//  La usan el servidor (manda) y el móvil (predice). Es la de la
//  bandera (andar, saltar, subirse a las cosas) y además:
//    · mapa.muelles  [{ x, y, z, r, v }]        trampolines
//    · mapa.cintas   [{ x, y, w, h, dx, dy, z }] suelos que te llevan (px/s)
//    · mapa.moviles  [{ i, x0, y0, ax, ay, w, f }] cajas que van y vienen
//    · mapa.barro    [{ x, y, r }]              te frena
//    · impulso (esquivar / placar): e.dash
// ============================================================
import { pasoBandera, BAN } from './bandera.mjs';

export const MINI = { VDASH: 15.5, TDASH: 0.19, CDDASH: 2.4 };

// dónde están las cajas móviles en el instante t (mueve las cajas de verdad: las dos partes hacen lo mismo)
export function moverCajas(mapa, t) {
  for (const q of mapa.moviles || []) { const r = mapa.cajas[q.i]; if (!r) continue; const s = Math.sin(t * q.w + q.f), x = q.x0 + q.ax * s, y = q.y0 + q.ay * s; r.vx = x - r.x; r.vy = y - r.y; r.x = x; r.y = y; }
}

export function pasoMini(p, e, mapa, dt, op = {}) {
  const ev = [], en = p.suelo !== null && p.suelo !== undefined;
  p.cdMuelle = Math.max(0, (p.cdMuelle || 0) - dt); p.cdDash = Math.max(0, (p.cdDash || 0) - dt);
  // impulso: un acelerón corto hacia donde vas
  const k = Math.hypot(e.x || 0, e.y || 0);
  if (e.dash && !p.antDash && p.cdDash === 0 && !p.esc && !p.quieto) { const a = k > 0.15 ? Math.atan2(e.y, e.x) : p.dir ?? 0, v = MINI.VDASH * (op.dash || 1); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.empujon = MINI.TDASH; p.cdDash = op.cdDash || MINI.CDDASH; if (!en) p.vz = Math.max(p.vz, 120); ev.push('dash'); }
  p.antDash = !!e.dash; if (k > 0.15) p.dir = Math.atan2(e.y, e.x);
  const q = p.quieto ? { x: 0, y: 0, b: false } : e;
  // cintas y barro
  if (en) {
    for (const c of mapa.cintas || []) if (Math.abs(p.x - c.x) < c.w / 2 && Math.abs(p.y - c.y) < c.h / 2 && Math.abs(p.z - (c.z || 0)) < 12) { p.x += c.dx * dt; p.y += c.dy * dt; break; }
    let m = p.mult || 1; for (const b of mapa.barro || []) if (p.z < 14 && Math.hypot(p.x - b.x, p.y - b.y) < b.r) { m *= 0.5; break; } p.mult = m;
    // platos que giran: te llevan con ellos (y te cambian de sitio aunque no andes)
    for (const c of mapa.giros || []) { const gx = p.x - c.x, gy = p.y - c.y; if (Math.abs(p.z - (c.z || 0)) < 14 && Math.hypot(gx, gy) < c.r) { const a = c.w * dt, k = Math.cos(a), q2 = Math.sin(a); p.x = c.x + gx * k - gy * q2; p.y = c.y + gx * q2 + gy * k; break; } }
    // subido a una caja que se mueve: va con ella
    for (const w of mapa.moviles || []) { const r = mapa.cajas[w.i]; if (r && Math.abs(p.z - r.z1) < 6 && Math.abs(p.x - r.x) < r.w / 2 + 10 && Math.abs(p.y - r.y) < r.h / 2 + 10) { p.x += r.vx || 0; p.y += r.vy || 0; break; } }
  }
  // un empujón fuerte (explosión, golpe) sin control hasta que se pasa
  if (p.empujon > 0 && p.lanzado) { p.lanzado = Math.max(0, p.lanzado - dt); }
  ev.push(...pasoBandera(p, q, mapa, dt));
  if (p.zona) { if (p.x < p.zona[0]) { p.x = p.zona[0]; if (p.vx < 0) p.vx = 0; } else if (p.x > p.zona[1]) { p.x = p.zona[1]; if (p.vx > 0) p.vx = 0; } }      // no puede salir de su campo
  if (p.suelo !== null && p.cdMuelle === 0) for (const t of mapa.muelles || []) if (Math.hypot(p.x - t.x, p.y - t.y) < t.r && Math.abs(p.z - (t.z || 0)) < 16) { p.vz = t.v || 860; p.suelo = null; p.cdMuelle = 0.35; if (t.dx || t.dy) { p.vx = t.dx; p.vy = t.dy; p.empujon = 0.3; } ev.push('muelle'); break; }
  return ev;
}
// los eliminados son fantasmas: vuelan y lo atraviesan todo
export function pasoFantasma(p, e, mapa, dt) {
  const k = Math.min(1, dt * 7), l = Math.hypot(e.x || 0, e.y || 0), q = l > 1 ? 1 / l : 1; p.vx += ((e.x || 0) * q * 7.4 - p.vx) * k; p.vy += ((e.y || 0) * q * 7.4 - p.vy) * k;
  p.x = Math.max(30, Math.min(mapa.ancho - 30, p.x + p.vx * 60 * dt)); p.y = Math.max(30, Math.min(mapa.alto - 30, p.y + p.vy * 60 * dt)); p.z += ((e.b ? 190 : 70) - p.z) * Math.min(1, dt * 3); p.vz = 0; p.suelo = null; p.empujon = 0; p.antB = !!e.b; return [];
}
export { BAN };
