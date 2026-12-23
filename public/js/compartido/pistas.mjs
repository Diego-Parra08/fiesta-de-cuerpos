// ============================================================
//  compartido/pistas.mjs — Circuitos de "Subasta y carrera"
// ------------------------------------------------------------
//  Lo usan el servidor (vueltas, fuera de pista, posiciones) y el
//  móvil (para dibujar la carretera). Cada circuito es una lista
//  de puntos de control; con ellos se hace una curva suave
//  (Catmull-Rom) y se "muestrea" en puntos cada ~24 px.
// ============================================================

export const ANCHO_PISTA = 250;
// el quitamiedos va a esta distancia del borde del asfalto (px): por dentro de él no se puede salir nadie
export const VALLA = 22;

export const PISTAS = {
  ciudad: {
    nombre: 'Ciudad', ancho: 2900, alto: 2000, fondo: '#5d6573',
    puntos: [[420, 520], [1300, 330], [2350, 380], [2570, 860], [2000, 1010], [1980, 1240], [2480, 1430], [2280, 1690], [1500, 1700], [640, 1560], [330, 1050]],
  },
  playa: {
    nombre: 'Playa', ancho: 2900, alto: 2000, fondo: '#f2d59b',
    puntos: [[480, 980], [640, 380], [1300, 560], [1950, 330], [2560, 640], [2450, 1250], [1850, 1450], [1250, 1250], [680, 1560]],
  },
  volcan: {
    nombre: 'Volcán', ancho: 2900, alto: 2000, fondo: '#3b2a2a',
    puntos: [[420, 1560], [400, 560], [950, 330], [1220, 900], [1430, 880], [1720, 330], [2450, 520], [2400, 1150], [1780, 1060], [1560, 1600], [920, 1380]],
  },
  nieve: {
    nombre: 'Nieve', ancho: 2900, alto: 2000, fondo: '#eef6ff',
    puntos: [[500, 460], [1450, 330], [2420, 440], [2480, 900], [1800, 860], [1120, 960], [1120, 1250], [1500, 1370], [2300, 1300], [2560, 1530], [2280, 1790], [1300, 1790], [400, 1420]],
  },
};

// Curva cerrada suave por los puntos de control
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}

const cache = new Map();
// Devuelve [{x, y, nx, ny, ang}] (nx,ny = normal hacia la izquierda; ang = dirección)
export function muestras(id) {
  if (cache.has(id)) return cache.get(id);
  const P = PISTAS[id].puntos, n = P.length;
  const finos = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let k = 0; k < 60; k++) finos.push(catmull(p0, p1, p2, p3, k / 60));
  }
  // remuestreo a distancia fija
  const PASO = 24, lista = [];
  let resto = 0;
  for (let i = 0; i < finos.length; i++) {
    const a = finos[i], b = finos[(i + 1) % finos.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let t = resto;
    while (t < d) { const f = t / d; lista.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f }); t += PASO; }
    resto = t - d;
  }
  for (let i = 0; i < lista.length; i++) {
    const a = lista[(i - 1 + lista.length) % lista.length], b = lista[(i + 1) % lista.length];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    lista[i].ang = ang; lista[i].nx = Math.sin(ang); lista[i].ny = -Math.cos(ang);
  }
  cache.set(id, lista);
  return lista;
}

// Distancia al centro de la pista midiendo por tramos, mirando solo cerca de la muestra "i":
// así el quitamiedos sigue la curva suave y nadie salta de un tramo a otro
export function alCentro(lista, x, y, i, ventana = 9) {
  const n = lista.length; let dm = Infinity, px = 0, py = 0, k0 = i;
  for (let k = -ventana; k <= ventana; k++) {
    const a = lista[(i + k + n) % n], b = lista[(i + k + 1 + n) % n], dx = b.x - a.x, dy = b.y - a.y;
    const f = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))), qx = a.x + dx * f, qy = a.y + dy * f, d = (qx - x) ** 2 + (qy - y) ** 2;
    if (d < dm) { dm = d; px = qx; py = qy; k0 = (i + k + (f > 0.5 ? 1 : 0) + n) % n; }
  }
  return { d: Math.sqrt(dm), x: px, y: py, i: k0 };
}

// Generador de números "al azar" repetible (para decorar igual en todos los móviles)
export function azarSemilla(semilla) {
  let s = semilla >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Peligros de cada circuito (calculados igual en el servidor y en el móvil)
export function peligros(id) {
  const L = muestras(id), n = L.length, az = azarSemilla(id.length * 977 + n);
  const out = { lava: [], hielo: [], agua: [], conos: [] };
  for (let k = 1; k <= 7; k++) {
    const i = Math.floor((k / 8) * n + az() * 20) % n, q = L[i];
    const lado = az() < 0.5 ? 1 : -1;
    if (id === 'volcan') out.lava.push({ x: q.x + q.nx * lado * (ANCHO_PISTA / 2 - 34), y: q.y + q.ny * lado * (ANCHO_PISTA / 2 - 34), r: 58 });
    if (id === 'nieve') out.hielo.push({ x: q.x + q.nx * lado * 30, y: q.y + q.ny * lado * 30, r: 110 });
    if (id === 'playa') out.agua.push({ x: q.x + q.nx * lado * 40, y: q.y + q.ny * lado * 40, r: 80 });
    if (id === 'ciudad') for (const s of [-1, 1]) out.conos.push({ x: q.x + q.nx * s * 70 + q.ny * 0, y: q.y + q.ny * s * 70, r: 16 });
  }
  if (id === 'volcan') { // un río de lava que hay que saltar... no: un charco en mitad de la recta (se esquiva)
    const q = L[Math.floor(n * 0.55)];
    out.lava.push({ x: q.x + q.nx * 55, y: q.y + q.ny * 55, r: 55 });
  }
  return out;
}
