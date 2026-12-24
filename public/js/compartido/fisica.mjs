// ============================================================
//  compartido/fisica.mjs — Reglas de movimiento COMPARTIDAS
// ------------------------------------------------------------
//  Este archivo lo usan los DOS lados:
//    - el servidor (para la física "de verdad")
//    - el móvil (para PREDECIR tu propio movimiento al instante)
//  Si los dos usan exactamente las mismas reglas, lo que el móvil
//  predice casi siempre coincide con lo que dice el servidor, y
//  tu personaje responde sin esperar a la red.
//
//  Unidades: velocidades en píxeles por "paso" (60 pasos/s).
// ============================================================

export const FIS = {
  RADIO_JUGADOR: 30,
  VEL_MAX: 6,          // andando: 6 px/paso = 360 px/s
  K_SUELO: 0.2,        // rapidez para alcanzar la velocidad del joystick (1 = instantáneo)
  K_AIRE: 0.04,        // en el aire cuesta cambiar de dirección
  K_HIELO: 0.025,      // en el hielo… casi nada: resbalas
  K_BARRO: 0.15,
  FACTOR_BARRO: 0.45,  // en el barro vas a menos de la mitad de velocidad
  VEL_ACELERADOR: 13,  // lo que te empuja una flecha aceleradora
  K_ACELERADOR: 0.25,
  VEL_EMPUJON: 16,
  T_EMPUJON: 0.25,     // segundos que dura el acelerón del empujón
  RECARGA_EMPUJON: 0.9,
  SALTO: 520,          // velocidad vertical del salto (px/s)
  SALTO_TRAMPOLIN: 950,
  GRAVEDAD: 1500,
  ALTURA_AIRE: 8,      // por encima de esto "está en el aire" (no choca con jugadores ni balón)
  FRENO_MAREO: 0.97,
  FRENO_MAREO_HIELO: 0.993,
  REBOTE_PARED: 0.5,   // cuánto rebotas contra paredes y cajas
  REBOTE_SETA: 1.4,    // las setas te devuelven MÁS fuerte de lo que llegas
};

// ---------- posición de un muro móvil en el instante t (segundos de partida) ----------
export function posMuro(m, t) {
  const s = Math.sin((t / m.periodo) * Math.PI * 2 + (m.fase || 0));
  return {
    x: m.x + (m.eje === 'x' ? s * m.amplitud : 0),
    y: m.y + (m.eje === 'y' ? s * m.amplitud : 0),
  };
}

// ¿Está el punto (x,y) dentro de una zona? (círculo si tiene r, rectángulo si tiene w,h)
export function dentro(z, x, y) {
  if (z.r) return Math.hypot(x - z.x, y - z.y) < z.r;
  return Math.abs(x - z.x) < z.w / 2 && Math.abs(y - z.y) < z.h / 2;
}

// Qué hay en el suelo en (x,y)
export function sueloEn(mapa, x, y) {
  let tipo = 'normal';
  let flecha = null;
  let trampolin = false;
  if (mapa.mojado) tipo = 'hielo';      // llueve: todo el campo resbala
  for (const z of mapa.zonas || []) if (dentro(z, x, y)) tipo = z.tipo;
  for (const a of mapa.aceleradores || []) if (dentro(a, x, y)) flecha = { x: Math.cos(a.ang), y: Math.sin(a.ang) };
  for (const t of mapa.trampolines || []) if (dentro(t, x, y)) trampolin = true;
  return { tipo, flecha, trampolin };
}

// Nueva velocidad a partir de la actual y del joystick
export function nuevaVelocidad(v, joy, est) {
  const s = est.suelo;
  if (est.mareo > 0) {
    const f = !est.enAire && s.tipo === 'hielo' ? FIS.FRENO_MAREO_HIELO : FIS.FRENO_MAREO;
    return { x: v.x * f, y: v.y * f };
  }
  if (est.empujon > 0) return { x: v.x, y: v.y };
  let max = FIS.VEL_MAX * (est.mult || 1);   // mult: sprint, cargar chute...
  let k = FIS.K_SUELO;
  let ex = 0, ey = 0; // empuje extra (flechas)
  if (est.enAire) {
    k = FIS.K_AIRE;
  } else {
    if (s.tipo === 'hielo') k = FIS.K_HIELO;
    if (s.tipo === 'barro') { max *= FIS.FACTOR_BARRO; k = FIS.K_BARRO; }
    if (s.flecha) { ex = s.flecha.x * FIS.VEL_ACELERADOR; ey = s.flecha.y * FIS.VEL_ACELERADOR; k = FIS.K_ACELERADOR; }
  }
  // Nos acercamos un "k" por ciento a la velocidad objetivo en cada paso
  return {
    x: v.x + (joy.x * max + ex - v.x) * k,
    y: v.y + (joy.y * max + ey - v.y) * k,
  };
}

/**
 * Un paso (1/60 s) de las reglas de UN jugador: salto, empujón, trampolines,
 * altura y velocidad. NO mueve la posición (eso lo hace Matter en el servidor
 * o moverYChocar() en el móvil).
 *  j = {x, y, vx, vy, z, vz, empujon, recarga, mareo, antA, antB, dir, cdTrampolin,
 *       mult (velocidad x), congelado (s), invertido (s)}
 *  e = {x, y, a, b, c}  (joystick y botones)
 *  reglas = qué botón salta y cuál empuja (null = ese modo no tiene esa acción)
 * Devuelve una lista de cosas que han pasado: 'salto', 'empujon', 'trampolin'
 */
export const REGLAS_NORMALES = { saltar: 'a', empujar: 'b' };

export function pasoJugador(j, e, mapa, dt, reglas = REGLAS_NORMALES) {
  const eventos = [];
  // Controles invertidos (objeto del fútbol): el joystick va al revés
  if (j.invertido > 0) e = { ...e, x: -e.x, y: -e.y };
  const fuerza = Math.hypot(e.x, e.y);
  if (fuerza > 0.2) j.dir = { x: e.x / fuerza, y: e.y / fuerza };
  const botonSalto = reglas.saltar ? !!e[reglas.saltar] : false;
  const botonEmpujon = reglas.empujar ? !!e[reglas.empujar] : false;

  j.empujon = Math.max(0, j.empujon - dt);
  j.recarga = Math.max(0, j.recarga - dt);
  j.mareo = Math.max(0, j.mareo - dt);
  j.cdTrampolin = Math.max(0, (j.cdTrampolin || 0) - dt);

  const enSuelo = j.z === 0 && j.vz === 0;
  const suelo = sueloEn(mapa, j.x, j.y);

  // Congelado: no se mueve nada
  if (j.congelado > 0) {
    j.vx = 0; j.vy = 0;
    j.antA = botonSalto; j.antB = botonEmpujon;
    return eventos;
  }

  if (botonSalto && !j.antA && enSuelo && j.mareo === 0) {
    j.vz = FIS.SALTO;
    eventos.push('salto');
  } else if (enSuelo && suelo.trampolin && j.cdTrampolin === 0) {
    j.vz = FIS.SALTO_TRAMPOLIN;
    j.cdTrampolin = 0.3;
    eventos.push('trampolin');
  }
  if (botonEmpujon && !j.antB && j.recarga === 0 && j.mareo === 0) {
    j.empujon = FIS.T_EMPUJON;
    j.recarga = FIS.RECARGA_EMPUJON;
    j.vx = j.dir.x * FIS.VEL_EMPUJON;
    j.vy = j.dir.y * FIS.VEL_EMPUJON;
    eventos.push('empujon');
  }
  j.antA = botonSalto;
  j.antB = botonEmpujon;

  // Altura (gravedad "de mentira" solo para la z: el campo es plano)
  if (j.z > 0 || j.vz > 0) {
    j.vz -= FIS.GRAVEDAD * dt;
    j.z += j.vz * dt;
    if (j.z <= 0) { j.z = 0; j.vz = 0; }
  }

  const v = nuevaVelocidad({ x: j.vx, y: j.vy }, e, {
    enAire: j.z > FIS.ALTURA_AIRE, mareo: j.mareo, empujon: j.empujon, suelo, mult: j.mult,
  });
  j.vx = v.x;
  j.vy = v.y;
  return eventos;
}

// ------------------------------------------------------------
//  Solo para el móvil: mover un círculo y chocar con lo que NO se mueve
//  (bordes, setas, cajas y muros móviles). Los choques con otros
//  jugadores y el balón no se predicen: los corrige el servidor.
// ------------------------------------------------------------
function rebotar(j, nx, ny, rest) {
  const vn = j.vx * nx + j.vy * ny;
  if (vn < 0) { j.vx -= (1 + rest) * vn * nx; j.vy -= (1 + rest) * vn * ny; }
}

function chocarRect(j, cx, cy, w, h, R) {
  const px = Math.max(cx - w / 2, Math.min(j.x, cx + w / 2));
  const py = Math.max(cy - h / 2, Math.min(j.y, cy + h / 2));
  let dx = j.x - px, dy = j.y - py;
  let d = Math.hypot(dx, dy);
  if (d >= R) return;
  if (d === 0) { // el centro está dentro: salimos por el lado más cercano
    const sx = j.x - cx, sy = j.y - cy;
    if (Math.abs(sx) / w > Math.abs(sy) / h) { dx = Math.sign(sx) || 1; dy = 0; } else { dx = 0; dy = Math.sign(sy) || 1; }
    d = 1;
    const nx = dx, ny = dy;
    j.x = nx ? cx + nx * (w / 2 + R) : j.x;
    j.y = ny ? cy + ny * (h / 2 + R) : j.y;
    rebotar(j, nx, ny, FIS.REBOTE_PARED);
    return;
  }
  const nx = dx / d, ny = dy / d;
  j.x += nx * (R - d);
  j.y += ny * (R - d);
  rebotar(j, nx, ny, FIS.REBOTE_PARED);
}

// extras = rectángulos temporales (p. ej. los muros del poder "Muro")
export function moverYChocar(j, mapa, t, extras = []) {
  const R = FIS.RADIO_JUGADOR;
  j.x += j.vx;
  j.y += j.vy;
  if (mapa.paredes) {
    // mapa con paredes propias (el fútbol: bordes con hueco para las porterías)
    for (const p of mapa.paredes) chocarRect(j, p.x, p.y, p.w, p.h, R);
  } else {
    // bordes del campo
    if (j.x < R) { j.x = R; rebotar(j, 1, 0, FIS.REBOTE_PARED); }
    if (j.x > mapa.ancho - R) { j.x = mapa.ancho - R; rebotar(j, -1, 0, FIS.REBOTE_PARED); }
    if (j.y < R) { j.y = R; rebotar(j, 0, 1, FIS.REBOTE_PARED); }
    if (j.y > mapa.alto - R) { j.y = mapa.alto - R; rebotar(j, 0, -1, FIS.REBOTE_PARED); }
  }
  for (const c of extras) chocarRect(j, c.x, c.y, c.w, c.h, R);
  // setas (círculos que rebotan mucho)
  for (const s of mapa.setas || []) {
    const dx = j.x - s.x, dy = j.y - s.y, d = Math.hypot(dx, dy);
    if (d < R + s.r && d > 0) {
      const nx = dx / d, ny = dy / d;
      j.x = s.x + nx * (R + s.r);
      j.y = s.y + ny * (R + s.r);
      rebotar(j, nx, ny, FIS.REBOTE_SETA);
    }
  }
  for (const c of mapa.cajas || []) chocarRect(j, c.x, c.y, c.w, c.h, R);
  for (const m of mapa.muros || []) {
    const p = posMuro(m, t);
    chocarRect(j, p.x, p.y, m.w, m.h, R);
  }
}

// ------------------------------------------------------------
//  Paredes de un campo de fútbol: bordes con un hueco en cada lado
//  para la portería, y la portería (fondo + postes) por detrás.
//    W, H        tamaño del campo (la zona de juego va de 0 a W)
//    gIzq, gDer  MEDIA altura de cada portería (cambia con el objeto "portería grande")
//    F           profundidad de la portería
// ------------------------------------------------------------
export function paredesFutbol(W, H, gIzq, gDer, F = 70) {
  const G = 200;       // grosor de los bordes (gordos para que nada los atraviese)
  const P = 30;        // grosor de los postes
  const cy = H / 2;
  const lado = (g, izquierda) => {
    const s = izquierda ? -1 : 1;
    const xLinea = izquierda ? 0 : W;              // línea de gol
    const arriba = cy - g, abajo = cy + g;
    return [
      // trozos de pared por encima y por debajo de la portería
      { x: xLinea + s * (G / 2), y: arriba / 2, w: G, h: arriba },
      { x: xLinea + s * (G / 2), y: (abajo + H) / 2, w: G, h: H - abajo },
      // fondo de la portería
      { x: xLinea + s * (F + G / 2), y: cy, w: G, h: 2 * g + 2 * P },
      // postes (lados de la portería)
      { x: xLinea + s * (F / 2), y: arriba - P / 2, w: F, h: P },
      { x: xLinea + s * (F / 2), y: abajo + P / 2, w: F, h: P },
    ];
  };
  return [
    { x: W / 2, y: -G / 2, w: W + 2 * (F + G), h: G },      // arriba
    { x: W / 2, y: H + G / 2, w: W + 2 * (F + G), h: G },   // abajo
    ...lado(gIzq, true),
    ...lado(gDer, false),
  ];
}
