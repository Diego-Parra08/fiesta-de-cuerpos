// ============================================================
//  compartido/lava.mjs — Física de «El suelo es lava»
// ------------------------------------------------------------
//  La usan el servidor (manda) y el móvil (predice su personaje).
//  El mundo es una casa sin tejado vista desde arriba (x, y en px) y
//  cada mueble es un rectángulo con una ALTURA (z de arriba).
//    · 40 px = 1 metro (igual que los otros modos 3D)
//    · el suelo es lava: si la tocas, estás eliminado
//    · doble salto: en el aire puedes saltar una vez más
//    · hay muebles que se mueven (alfombras voladoras, mesas con
//      globos), camas elásticas y cosas frágiles que se hunden
//  Lo que se mueve depende solo del tiempo de la ronda (t), así el
//  móvil lo calcula igual que el servidor.
// ============================================================

export const LAVA = {
  R: 24,            // radio del personaje
  ALTO: 68,         // altura del personaje
  G: 2600,          // gravedad (px/s²)
  SALTO: 770,       // velocidad del salto
  VEL: 350,         // velocidad andando (px/s)
  PASO: 14,         // escalón que se sube sin saltar
  BORDE: 42,        // si llegas casi arriba, te agarras al borde y subes
  COYOTE: 0.11,     // s para saltar después de salirte del borde
  ANTES: 0.13,      // s: si pulsas saltar un pelín antes de caer, también vale
  MUELLE: 1240,     // la cama elástica
  PLUMA: 270,       // con la pluma, velocidad máxima al caer
  T_MUERTE: 1.7,    // s que tardas en hundirte en la lava antes de ser fantasma
  VEL_FANTASMA: 420,
  Z_FANTASMA: 230,
};

// ---------- DIFICULTAD PROGRESIVA ----------
//   0–25 s  FÁCIL:    la lava no sube, obstáculos lentos
//   25–60 s NORMAL:   la lava sube dos escalones, obstáculos a velocidad normal
//   60 s →  DIFÍCIL:  sube despacito sin parar (hasta un tope), llueven
//                     bolas de fuego y se van hundiendo muebles
export const T_NORMAL = 25, T_DIFICIL = 60, TOPE = 128;
export function fase(t) { return t < T_NORMAL ? 0 : t < T_DIFICIL ? 1 : 2; }
const VEL_FASE = [0.62, 1, 1.4];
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
  if (t < 43) return escalon(T_NORMAL, 0, 28);
  if (t < T_DIFICIL) return escalon(43, 28, 54);
  return Math.min(TOPE, 54 + (t - T_DIFICIL) * 1.7);
}
// segundos que faltan para la siguiente subida (null si ya sube sin parar)
export function faltaSubida(t) { return t < T_NORMAL ? T_NORMAL - t : t < 43 ? 43 - t : t < T_DIFICIL ? T_DIFICIL - t : null; }

// bolas de fuego (fase difícil): las decide el servidor; aquí solo su tamaño
export const BOLA = { R: 66, AVISO: 1.5 };

// ---------- muebles ----------
// lo que tarda en hundirse uno frágil (o uno en el que llevas demasiado rato quieto)
export const HUNDE = { AVISO: 1.3, VUELVE: 7.5 };
// cuánto ha bajado un mueble que se está hundiendo. caidas[i] = [cuándo empezó, 1 si es para siempre]
export function hundido(mapa, i, t) {
  const c = mapa.caidas && mapa.caidas[i]; if (!c) return 0;
  const d = t - c[0] - HUNDE.AVISO; if (d <= 0) return 0;
  if (!c[1] && d > HUNDE.VUELVE) return Math.max(0, 260 - (d - HUNDE.VUELVE) * 320);     // vuelve a salir
  return Math.min(320, d * d * 420);
}
// dónde está un mueble en el instante t
export function posPlat(mapa, i, t) {
  const p = mapa.plats[i]; let x = p.x, y = p.y, z = p.z;
  if (p.mov) { const s = Math.sin(tObs(t) * p.mov.w + p.mov.f); x += p.mov.ax * s; y += p.mov.ay * s; }
  if (p.sube) z += p.sube.a * Math.sin(tObs(t) * p.sube.w + p.sube.f);
  if (mapa.caidas && mapa.caidas[i]) z -= hundido(mapa, i, t);
  return { x, y, z };
}

// ---------- obstáculos que se mueven ----------
// saco de boxeo colgado: péndulo
export function posSaco(s, t) {
  const to = tObs(t), amp = s.amp * (0.75 + 0.2 * fase(t));
  const a = Math.sin(to * s.w + s.fase) * amp, v = Math.cos(to * s.w + s.fase) * amp * s.w * velObs(t);
  return { x: s.x + Math.cos(s.dir) * a, y: s.y + Math.sin(s.dir) * a, vx: Math.cos(s.dir) * v, vy: Math.sin(s.dir) * v };
}
// barra giratoria (como la aguja de un reloj): ángulo
export function angBarra(b, t) { return b.fase + b.vel * tObs(t); }
// géiser de lava: primero burbujea (aviso) y luego sale el chorro, que te lanza por los aires
export function geiser(g, t) {
  const c = ((t + g.f) % g.per + g.per) % g.per, a = g.per - 2.3;
  if (c < a) return { aviso: 0, chorro: 0 };
  if (c < a + 1.1) return { aviso: (c - a) / 1.1, chorro: 0 };
  return { aviso: 1, chorro: Math.sin(Math.min(1, (c - a - 1.1) / 1.2) * Math.PI) };
}

// distancia de un punto a un segmento
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
}

// ¿Sobre qué mueble estoy? { z, i } (z = 0 e i = -1: el suelo, o sea, lava)
export function pisando(mapa, x, y, zMax, t) {
  let z = 0, i = -1;
  const m = LAVA.R * 0.5;   // puedes quedarte en el borde
  for (let k = 0; k < mapa.plats.length; k++) {
    const p = mapa.plats[k], q = p.mov || p.sube || (mapa.caidas && mapa.caidas[k]) ? posPlat(mapa, k, t) : p;
    if (q.z > zMax || q.z <= z) continue;
    if (Math.abs(x - q.x) <= p.w / 2 + m && Math.abs(y - q.y) <= p.h / 2 + m) { z = q.z; i = k; }
  }
  return { z, i };
}
export function sueloEn(mapa, x, y, zMax, t = 0) { return pisando(mapa, x, y, zMax, t).z; }

// ============================================================
//  Un paso del personaje
//   p: { x, y, z, vx, vy, vz, suelo, sobre, saltos, maxSaltos, mortal, hunde, pluma, antA, antB, aturdido, cdEmpujon, dir, fantasma, rapido }
//   e: { x, y } dirección en el mundo (ya girada según la cámara), a = saltar, b = empujar
//   devuelve una lista de sucesos ('salto', 'doble', 'saco', 'barra', 'aterriza', 'muelle', 'trepa', 'geiser', 'muere')
// ============================================================
export function pasoLava(p, e, mapa, t, dt) {
  const ev = [];
  const L = LAVA;
  // hundiéndose en la lava: ya no se mueve
  if (p.hunde > 0) { p.hunde = Math.max(0, p.hunde - dt); p.vx = p.vy = p.vz = 0; p.antA = !!e.a; p.antB = !!e.b; return ev; }
  const quiereA = !!e.a, pulsaA = quiereA && !p.antA;
  p.antA = quiereA;
  const pulsaB = !!e.b && !p.antB; p.antB = !!e.b;
  p.aturdido = Math.max(0, (p.aturdido || 0) - dt);
  p.cdEmpujon = Math.max(0, (p.cdEmpujon || 0) - dt);
  p.empujando = Math.max(0, (p.empujando || 0) - dt);
  p.guarda = pulsaA ? L.ANTES : Math.max(0, (p.guarda || 0) - dt);
  p.coyote = Math.max(0, (p.coyote || 0) - dt);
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
    p.vz = 0; p.sobre = -1;
    p.x = Math.max(L.R, Math.min(mapa.ancho - L.R, p.x)); p.y = Math.max(L.R, Math.min(mapa.alto - L.R, p.y));
    return ev;
  }

  const maxS = p.maxSaltos || 2;
  let enSuelo = p.suelo !== null && p.suelo !== undefined;
  // ----- el mueble se mueve: me lleva con él -----
  if (enSuelo && p.sobre >= 0 && mapa.plats[p.sobre] && (mapa.plats[p.sobre].mov || mapa.plats[p.sobre].sube)) {
    const a = posPlat(mapa, p.sobre, t - dt), b = posPlat(mapa, p.sobre, t);
    p.x += b.x - a.x; p.y += b.y - a.y; p.z += b.z - a.z; p.suelo = p.z;
  }

  // ----- andar (en el aire se controla menos) -----
  const control = p.aturdido > 0 ? 1 : enSuelo ? 14 : 6;
  const v = L.VEL * (p.rapido > 0 ? 1.3 : 1) * (p.empujando > 0 ? 2.4 : 1);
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
  if (p.guarda > 0 && p.aturdido < 0.25) {
    if (enSuelo || p.coyote > 0) { p.vz = L.SALTO; p.suelo = null; p.sobre = -1; p.saltos = 1; p.guarda = 0; p.coyote = 0; enSuelo = false; ev.push('salto'); }
    else if (pulsaA && (p.saltos || 0) < maxS) { p.vz = L.SALTO * 0.93; p.saltos = (p.saltos || 0) + 1; p.guarda = 0; ev.push('doble'); }
  }

  // ----- moverse en horizontal y chocar con los lados de los muebles altos -----
  const zAntes = p.z;
  p.x += p.vx * dt; p.y += p.vy * dt;
  for (let k = 0; k < mapa.plats.length; k++) {
    const f = mapa.plats[k];
    if (f.fina) continue;                          // alfombras y mesas voladoras: solo se pisan
    const q = f.sube || f.mov || (mapa.caidas && mapa.caidas[k]) ? posPlat(mapa, k, t) : f;
    if (q.z <= p.z + L.PASO) continue;           // lo puedo pisar
    const dx = p.x - q.x, dy = p.y - q.y;
    const ox = f.w / 2 + L.R - Math.abs(dx), oy = f.h / 2 + L.R - Math.abs(dy);
    if (ox > 0 && oy > 0) {
      // casi llego arriba: me agarro al borde y subo
      const hacia = ox < oy ? -Math.sign(dx) * (e.x || 0) : -Math.sign(dy) * (e.y || 0);
      if (!enSuelo && q.z - p.z < L.BORDE && p.vz < 260 && hacia > 0.2 && p.aturdido === 0) { p.vz = 420; p.trepa = 0.25; ev.push('trepa'); }
      if (ox < oy) { p.x += Math.sign(dx || 1) * ox; p.vx = 0; } else { p.y += Math.sign(dy || 1) * oy; p.vy = 0; }
    }
  }
  // paredes de la casa
  if (p.x < L.R) { p.x = L.R; p.vx = Math.abs(p.vx) * 0.3; }
  if (p.x > mapa.ancho - L.R) { p.x = mapa.ancho - L.R; p.vx = -Math.abs(p.vx) * 0.3; }
  if (p.y < L.R) { p.y = L.R; p.vy = Math.abs(p.vy) * 0.3; }
  if (p.y > mapa.alto - L.R) { p.y = mapa.alto - L.R; p.vy = -Math.abs(p.vy) * 0.3; }

  // ----- vertical: gravedad, aterrizar, subir escalones, caerse por el borde -----
  // (la casa no tiene tejado: puedes saltar todo lo alto que quieras)
  if (enSuelo) {
    const s = pisando(mapa, p.x, p.y, p.z + L.PASO, t);
    if (s.z < p.z - 9) { p.suelo = null; p.sobre = -1; p.saltos = Math.max(p.saltos || 0, 1); p.vz = 0; p.coyote = L.COYOTE; }   // me he salido del mueble
    else { p.z = s.z; p.suelo = s.z; p.sobre = s.i; }
  }
  if (p.suelo === null || p.suelo === undefined) {
    p.vz -= L.G * dt;
    if (p.pluma > 0 && p.vz < -L.PLUMA) p.vz = -L.PLUMA;
    p.z += p.vz * dt;
    if (p.vz <= 0) {
      const s = pisando(mapa, p.x, p.y, Math.max(zAntes, p.z) + 6, t);
      if (p.z <= s.z && s.i >= 0) {
        p.z = s.z; p.saltos = 0; ev.push('aterriza');
        if (mapa.plats[s.i].muelle) { p.vz = L.MUELLE; p.suelo = null; p.sobre = -1; p.saltos = 1; ev.push('muelle'); }
        else { p.vz = 0; p.suelo = s.z; p.sobre = s.i; }
      }
    }
  }

  // ----- obstáculos -----
  if (p.aturdido < 0.2) {
    for (const s of mapa.sacos || []) {
      const q = posSaco(s, t);
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < L.R + s.r && p.z < s.zArriba && p.z + L.ALTO > s.zAbajo) {
        const nx = (p.x - q.x) / (d || 1), ny = (p.y - q.y) / (d || 1);
        p.vx = nx * 560 + q.vx * 0.5; p.vy = ny * 560 + q.vy * 0.5;
        p.vz = 470; p.suelo = null; p.sobre = -1; p.saltos = 1; p.aturdido = 0.35;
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
          p.vx = tx2 * 620; p.vy = ty2 * 620; p.vz = 520; p.suelo = null; p.sobre = -1; p.saltos = 1; p.aturdido = 0.38;
          ev.push('barra');
          break;
        }
      }
    }
  }
  for (const g of mapa.geiseres || []) {
    if (Math.hypot(p.x - g.x, p.y - g.y) > g.r + L.R * 0.6) continue;
    const c = geiser(g, t).chorro;
    if (c > 0.15 && p.z < nivelLava(t) + c * g.alto && p.vz < 700) { p.vz = 980; p.suelo = null; p.sobre = -1; p.saltos = 1; ev.push('geiser'); }
  }

  // ----- ¡la lava! -----
  // (tocarla es estar fuera: te quedas ahí mismo, hundiéndote, y luego eres un fantasma)
  if (p.mortal && p.z <= nivelLava(t) + 0.5) { p.z = nivelLava(t); p.vx = p.vy = p.vz = 0; p.suelo = null; p.sobre = -1; p.hunde = L.T_MUERTE; p.fantasma = true; ev.push('muere'); }
  return ev;
}
