// ============================================================
//  compartido/fps.mjs — Cosas comunes de los modos en PRIMERA
//  PERSONA (Captura la bandera y Atraco al museo)
// ------------------------------------------------------------
//  El mundo es PLANO por dentro: igual que los otros modos, el
//  servidor mueve círculos por un suelo con paredes (rectángulos).
//  El 3D es solo la forma de DIBUJARLO. Así podemos reutilizar la
//  física y la predicción de siempre.
//    · 40 px del mundo = 1 metro en 3D
//    · "giro" (yaw) = hacia dónde miras: 0 = hacia +x, crece hacia +y
// ============================================================

export const ESCALA = 40;          // px por metro
export const ALTO_PARED = 3.2;     // metros
export const OJOS = 1.55;          // altura de la cámara (metros)

// El joystick va "relativo a donde miras": arriba = hacia delante.
export function girarEntrada(e, giro) {
  const f = -(e.y || 0), s = e.x || 0;          // delante / lado
  const c = Math.cos(giro), n = Math.sin(giro);
  return { ...e, x: c * f - n * s, y: n * f + c * s };
}

// Rayo (ox,oy)+(dx,dy)*t contra un rectángulo {x,y,w,h} (centro y tamaño).
// Devuelve la distancia a la que entra (o Infinity).
export function rayoRect(ox, oy, dx, dy, r) {
  const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, y0 = r.y - r.h / 2, y1 = r.y + r.h / 2;
  let tmin = -Infinity, tmax = Infinity;
  if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return Infinity; } else {
    let a = (x0 - ox) / dx, b = (x1 - ox) / dx; if (a > b) [a, b] = [b, a];
    tmin = Math.max(tmin, a); tmax = Math.min(tmax, b);
  }
  if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return Infinity; } else {
    let a = (y0 - oy) / dy, b = (y1 - oy) / dy; if (a > b) [a, b] = [b, a];
    tmin = Math.max(tmin, a); tmax = Math.min(tmax, b);
  }
  if (tmax < Math.max(0, tmin)) return Infinity;
  return Math.max(0, tmin);
}

// Rayo contra un círculo: distancia al punto de entrada (o Infinity)
export function rayoCirculo(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx, fy = oy - cy;
  const b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : (c < 0 ? 0 : Infinity);
}

// Primera pared que corta el rayo (distancia), mirando solo hasta "max"
export function primeraPared(paredes, ox, oy, dx, dy, max) {
  let t = max;
  for (const r of paredes) {
    // descartamos rápido las que están muy lejos
    if (Math.abs(r.x - ox) > max + r.w && Math.abs(r.y - oy) > max + r.h) continue;
    const q = rayoRect(ox, oy, dx, dy, r);
    if (q < t) t = q;
  }
  return t;
}

// ¿Se ve B desde A? (sin paredes en medio)
export function hayVision(paredes, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  if (d < 1) return true;
  return primeraPared(paredes, ax, ay, (bx - ax) / d, (by - ay) / d, d) >= d - 5;
}

export function envolver(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
