// ============================================================
//  compartido/prisionero.mjs — Los cañones del balón prisionero
// ------------------------------------------------------------
//  v: velocidad de la bola sin cargar y a tope (px/s, 40 px = 1 m)
//  carga: segundos para cargar a tope · g: cuánto cae la bola
//  mult: lo rápido que andas mientras cargas · zoom: grados
// ============================================================
export const CANONES = [
  { id: 'clasico', nombre: 'Cañonazo', icono: '💥', poder: 'Equilibrado', desc: 'Tiro recto y muy potente. Vale para todo.', v: [1200, 1650], carga: 0.5, g: 130, mult: 0.8, zoom: 16, retro: 1, barras: [4, 3, 4] },
  { id: 'largo', nombre: 'Tirador', icono: '🎯', poder: 'El más rápido', desc: 'Bola velocísima y mucho zoom, pero tarda en cargar y andas despacio.', v: [1150, 2150], carga: 0.95, g: 60, mult: 0.5, zoom: 32, retro: 1.4, barras: [5, 5, 1] },
  { id: 'trabuco', nombre: 'Trabuco', icono: '🌂', poder: 'Tres bolas', desc: 'Dispara tres bolas en abanico. Temible de cerca, flojo de lejos.', v: [1050, 1250], carga: 0.6, g: 220, mult: 0.7, zoom: 10, retro: 1.5, barras: [3, 2, 4] },
  { id: 'mortero', nombre: 'Mortero', icono: '☄️', poder: 'Por encima', desc: 'Tira en parábola: la bola pasa por encima de los obstáculos y revienta al caer.', v: [0, 0], carga: 0.55, g: 1500, mult: 0.75, zoom: 8, retro: 1.2, radio: 108, barras: [2, 4, 3] },
  { id: 'rebote', nombre: 'Rebotador', icono: '🪃', poder: 'Rebota', desc: 'La bola rebota hasta 4 veces y sigue contando: tira contra las paredes.', v: [1100, 1500], carga: 0.5, g: 110, mult: 0.8, zoom: 14, retro: 1, botes: 4, barras: [3, 3, 4] },
];
export const CANON = Object.fromEntries(CANONES.map((c) => [c.id, c]));
export const TIRO = { LADO: 0.6, ALTO: 1.95, BOCA: 44, ADELANTE: 46, ATRAPA: 0.75, CD_ATRAPA: 1.1, RECOGE: 0.8, IMAN: 0.05 };
export const velocidad = (c, f) => c.v[0] + (c.v[1] - c.v[0]) * Math.max(0, Math.min(1, f));

// cómo tiene que salir la bola de (ox, oy, oz) para pasar justo por (tx, ty, tz)
export function salida(c, f, ox, oy, oz, tx, ty, tz, extra = 1) {
  const dx = tx - ox, dy = ty - oy, l = Math.hypot(dx, dy) || 1; let v, t;
  if (c.id === 'mortero') { t = Math.max(0.7, Math.min(1.5, 0.95 - f * 0.26 + l / 2600)) / Math.sqrt(extra); v = l / t; } else { v = velocidad(c, f) * extra; t = Math.hypot(l, tz - oz) / v; v = l / t; }
  return { vx: dx / l * v, vy: dy / l * v, vz: (tz - oz) / t + c.g * t / 2, t };
}
