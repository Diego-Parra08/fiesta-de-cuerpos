// ============================================================
//  compartido/lava.mjs — Física de «El suelo es lava»
// ------------------------------------------------------------
//  La usan el servidor (manda) y el móvil (predice su personaje).
//  El mundo es un salón visto desde arriba (x, y en px) y cada
//  mueble es un rectángulo con una ALTURA (z de su parte de arriba).
//  Los personajes tienen además z (altura de los pies).
//    · 40 px = 1 metro (igual que los otros modos 3D)
//    · el suelo es lava: si tus pies tocan la lava, fuera
//    · doble salto: en el aire puedes saltar una vez más
//  Los obstáculos que se mueven dependen solo del tiempo de la
//  ronda (t), así el móvil los calcula igual que el servidor.
// ============================================================

export const LAVA = {
  R: 24,            // radio del personaje
  ALTO: 68,         // altura del personaje
  G: 2600,          // gravedad (px/s²)
  SALTO: 760,       // velocidad del salto
  VEL: 340,         // velocidad andando (px/s)
  PASO: 14,         // escalón que se sube sin saltar
  VEL_FANTASMA: 420,
  Z_FANTASMA: 190,
};

// ---------- la lava sube por escalones ----------
// (cada 25 s sube un poco, en 3 s, y tapa los muebles bajos)
// ---------- DIFICULTAD PROGRESIVA ----------
//   0–30 s  FÁCIL:     la lava no sube, obstáculos lentos
//   30–50 s NORMAL:    la lava sube dos escalones, obstáculos a velocidad normal
//   50 s →  MUY DIFÍCIL: la lava sube sin parar, todo va rapidísimo y caen bolas de fuego
export const T_NORMAL = 30, T_DIFICIL = 50;
export function fase(t) { return t < T_NORMAL ? 0 : t < T_DIFICIL ? 1 : 2; }
const VEL_FASE = [0.55, 1, 1.75];
// "tiempo de obstáculos": la integral de la velocidad (así no pegan saltos al cambiar de fase)
export function tObs(t) {
  if (t < T_NORMAL) return t * VEL_FASE[0];
  if (t < T_DIFICIL) return T_NORMAL * VEL_FASE[0] + (t - T_NORMAL) * VEL_FASE[1];
  return T_NORMAL * VEL_FASE[0] + (T_DIFICIL - T_NORMAL) * VEL_FASE[1] + (t - T_DIFICIL) * VEL_FASE[2];
}
export function velObs(t) { return VEL_FASE[fase(t)]; }

// nivel de la lava (px)
export function nivelLava(t) {
  const escalon = (t0, desde, hasta) => (t < t0 ? desde : desde + (hasta - desde) * Math.min(1, (t - t0) / 3));
  if (t < T_NORMAL) return 0;
  if (t < 42) return escalon(T_NORMAL, 0, 30);
  if (t < T_DIFICIL) return escalon(42, 30, 62);
  return Math.min(215, 62 + (t - T_DIFICIL) * 3.4);    // muy difícil: sube sin parar
}
// segundos que faltan para la siguiente subida (null si ya sube sin parar)
export function faltaSubida(t) { return t < T_NORMAL ? T_NORMAL - t : t < 42 ? 42 - t : t < T_DIFICIL ? T_DIFICIL - t : null; }

// bolas de fuego (fase muy difícil): las decide el servidor; aquí solo su tamaño
export const BOLA = { R: 70, AVISO: 1.3 };

// ---------- obstáculos que se mueven ----------
// saco de boxeo colgado: péndulo
export function posSaco(s, t) {
  const to = tObs(t), amp = s.amp * (0.75 + 0.25 * fase(t));
  const a = Math.sin(to * s.w + s.fase) * amp, v = Math.cos(to * s.w + s.fase) * amp * s.w * velObs(t);
  return { x: s.x + Math.cos(s.dir) * a, y: s.y + Math.sin(s.dir) * a, vx: Math.cos(s.dir) * v, vy: Math.sin(s.dir) * v };
}
// barra giratoria (como la aguja de un reloj): ángulo
export function angBarra(b, t) { return b.fase + b.vel * tObs(t); }

// distancia de un punto a un segmento
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
}

// ¿Sobre qué mueble estoy? Devuelve la altura de su parte de arriba (0 = suelo)
export function sueloEn(mapa, x, y, zMax) {
  let mejor = 0;
  const m = LAVA.R * 0.45;   // puedes quedarte en el borde
  for (const p of mapa.plats) {
    if (p.z > zMax) continue;
    if (Math.abs(x - p.x) <= p.w / 2 + m && Math.abs(y - p.y) <= p.h / 2 + m && p.z > mejor) mejor = p.z;
  }
  return mejor;
}

// ============================================================
//  Un paso del personaje
//   p: { x, y, z, vx, vy, vz, suelo, saltos, antA, antB, aturdido, cdEmpujon, dir, fantasma }
//   e: { x, y } dirección en el mundo (ya girada según la cámara), a = saltar, b = empujar
//   devuelve una lista de sucesos ('salto', 'doble', 'saco', 'barra', 'aterriza')
// ============================================================
export function pasoLava(p, e, mapa, t, dt) {
  const ev = [];
  const L = LAVA;
  const quiereA = !!e.a, pulsaA = quiereA && !p.antA;
  p.antA = quiereA;
  const pulsaB = !!e.b && !p.antB; p.antB = !!e.b;
  p.aturdido = Math.max(0, (p.aturdido || 0) - dt);
  p.cdEmpujon = Math.max(0, (p.cdEmpujon || 0) - dt);
  p.empujando = Math.max(0, (p.empujando || 0) - dt);
  const mag = Math.min(1, Math.hypot(e.x || 0, e.y || 0));
  if (mag > 0.1) p.dir = { x: e.x / Math.hypot(e.x, e.y), y: e.y / Math.hypot(e.x, e.y) };
  if (!p.dir) p.dir = { x: 1, y: 0 };

  // ----- fantasma: vuela por encima, sin chocar con nada -----
  if (p.fantasma) {
    const v = L.VEL_FANTASMA;
    p.vx += ((e.x || 0) * v - p.vx) * Math.min(1, 6 * dt);
    p.vy += ((e.y || 0) * v - p.vy) * Math.min(1, 6 * dt);
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.z += (L.Z_FANTASMA + Math.sin(t * 2.5 + p.x * 0.01) * 12 - p.z) * Math.min(1, 3 * dt);
    p.vz = 0;
    p.x = Math.max(L.R, Math.min(mapa.ancho - L.R, p.x)); p.y = Math.max(L.R, Math.min(mapa.alto - L.R, p.y));
    return ev;
  }

  // ----- andar (en el aire se controla menos) -----
  const enSuelo = p.suelo !== null && p.suelo !== undefined;
  const control = p.aturdido > 0 ? 1 : enSuelo ? 14 : 5;
  const v = L.VEL * (p.empujando > 0 ? 2.4 : 1);
  const tx = p.empujando > 0 ? p.dir.x * v : (e.x || 0) * v, ty = p.empujando > 0 ? p.dir.y * v : (e.y || 0) * v;
  p.vx += (tx - p.vx) * Math.min(1, control * dt);
  p.vy += (ty - p.vy) * Math.min(1, control * dt);
  // viento de los ventiladores
  for (const w of mapa.vientos || []) {
    if (Math.abs(p.x - w.x) < w.w / 2 && Math.abs(p.y - w.y) < w.h / 2) { p.vx += w.dx * w.f * velObs(t) * dt; p.vy += w.dy * w.f * velObs(t) * dt; }
  }
  // empujón (B): un pequeño acelerón hacia delante
  if (pulsaB && p.cdEmpujon === 0 && p.aturdido === 0) { p.empujando = 0.18; p.cdEmpujon = 1.4; ev.push('empujon'); }

  // ----- saltar (doble salto) -----
  if (pulsaA && p.aturdido < 0.25) {
    if (enSuelo) { p.vz = L.SALTO; p.suelo = null; p.saltos = 1; ev.push('salto'); }
    else if ((p.saltos || 0) < 2) { p.vz = L.SALTO * 0.92; p.saltos = 2; ev.push('doble'); }
  }

  // ----- moverse en horizontal y chocar con los lados de los muebles altos -----
  const zAntes = p.z;
  p.x += p.vx * dt; p.y += p.vy * dt;
  for (const q of mapa.plats) {
    if (q.z <= p.z + L.PASO) continue;           // lo puedo pisar
    if (q.base !== undefined && p.z + L.ALTO < q.base) continue;   // pasa por debajo (no se usa)
    const dx = p.x - q.x, dy = p.y - q.y;
    const ox = q.w / 2 + L.R - Math.abs(dx), oy = q.h / 2 + L.R - Math.abs(dy);
    if (ox > 0 && oy > 0) {
      if (ox < oy) { p.x += Math.sign(dx || 1) * ox; p.vx = 0; } else { p.y += Math.sign(dy || 1) * oy; p.vy = 0; }
    }
  }
  // paredes del salón
  if (p.x < L.R) { p.x = L.R; p.vx = Math.abs(p.vx) * 0.3; }
  if (p.x > mapa.ancho - L.R) { p.x = mapa.ancho - L.R; p.vx = -Math.abs(p.vx) * 0.3; }
  if (p.y < L.R) { p.y = L.R; p.vy = Math.abs(p.vy) * 0.3; }
  if (p.y > mapa.alto - L.R) { p.y = mapa.alto - L.R; p.vy = -Math.abs(p.vy) * 0.3; }

  // ----- vertical: gravedad, aterrizar, subir escalones, caerse por el borde -----
  if (enSuelo && p.suelo !== null) {
    const s = sueloEn(mapa, p.x, p.y, p.z + L.PASO);
    if (s < p.z - 2) { p.suelo = null; p.saltos = Math.max(p.saltos || 0, 1); p.vz = 0; }   // me he salido del mueble
    else { p.z = s; p.suelo = s; }
  }
  if (p.suelo === null || p.suelo === undefined) {
    p.vz -= L.G * dt;
    p.z += p.vz * dt;
    if (p.vz <= 0) {
      const s = sueloEn(mapa, p.x, p.y, Math.max(zAntes, p.z) + 0.01);
      if (p.z <= s) { p.z = s; p.vz = 0; p.suelo = s; p.saltos = 0; ev.push('aterriza'); }
    }
  }

  // ----- obstáculos -----
  if (p.aturdido < 0.2) {
    for (const s of mapa.sacos || []) {
      const q = posSaco(s, t);
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < L.R + s.r && p.z < s.zArriba && p.z + L.ALTO > s.zAbajo) {
        const nx = (p.x - q.x) / (d || 1), ny = (p.y - q.y) / (d || 1);
        p.vx = nx * 620 + q.vx * 0.6; p.vy = ny * 620 + q.vy * 0.6;
        p.vz = 420; p.suelo = null; p.saltos = 1; p.aturdido = 0.45;
        p.x = q.x + nx * (L.R + s.r + 1); p.y = q.y + ny * (L.R + s.r + 1);
        ev.push('saco');
      }
    }
    for (const b of mapa.barras || []) {
      if (p.z > b.z + 24 || p.z < b.z - 30) continue;     // saltándola por encima te libras
      const a = angBarra(b, t);
      for (const k of [1, -1]) {   // barra de dos brazos
        const bx = b.x + Math.cos(a) * b.largo * k, by = b.y + Math.sin(a) * b.largo * k;
        if (distSeg(p.x, p.y, b.x, b.y, bx, by) < L.R + 12) {
          // te empuja hacia donde gira
          const tx2 = -Math.sin(a) * k * Math.sign(b.vel), ty2 = Math.cos(a) * k * Math.sign(b.vel);
          p.vx = tx2 * 700; p.vy = ty2 * 700; p.vz = 460; p.suelo = null; p.saltos = 1; p.aturdido = 0.5;
          ev.push('barra');
          break;
        }
      }
    }
  }
  return ev;
}
