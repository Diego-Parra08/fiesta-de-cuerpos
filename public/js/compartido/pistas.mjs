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
  selva: {
    nombre: 'Selva', ancho: 2900, alto: 2000, fondo: '#4f8a45',
    puntos: [[420, 1000], [520, 420], [1150, 340], [1330, 800], [1800, 900], [2040, 380], [2560, 500], [2540, 1250], [2100, 1660], [1500, 1400], [1000, 1700], [470, 1580]],
  },
  desierto: {
    nombre: 'Desierto', ancho: 2900, alto: 2000, fondo: '#e8c078',
    puntos: [[400, 1500], [380, 900], [800, 440], [1480, 370], [1760, 760], [1330, 1040], [1540, 1340], [2130, 1260], [2310, 480], [2690, 800], [2600, 1580], [1900, 1800], [1000, 1770]],
  },
};

// ATAJOS: un camino estrecho entre dos puntos de la pista, con algo en medio que
// va de lado a lado (y en el volcán, lava a los dos lados). Se gana tiempo… o no.
export const ATAJOS = {
  ciudad: { de: [1975, 1130], por: [[1800, 1330], [1740, 1520]], a: [1760, 1702], tipo: 'demolicion' },
  playa: { de: [1190, 1262], por: [[880, 1175], [700, 1190]], a: [530, 1240], tipo: 'cangrejo' },
  volcan: { de: [1000, 400], por: [[1220, 520], [1450, 520]], a: [1665, 420], tipo: 'roca', lava: true },
  nieve: { de: [2200, 395], por: [[2150, 560], [2070, 710]], a: [1960, 872], tipo: 'nieve' },
  selva: { de: [1215, 420], por: [[1440, 560], [1760, 570]], a: [1965, 500], tipo: 'tronco' },
  desierto: { de: [2165, 1150], por: [[2320, 1060], [2470, 1010]], a: [2690, 960], tipo: 'escarabajo' },
};
export const R_ATAJO = 66;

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

// el atajo de un circuito: { A, B (muestras donde sale y entra), P (puntos cada ~24 px) }
const cacheA = new Map();
export function atajo(id) {
  if (cacheA.has(id)) return cacheA.get(id); const D = ATAJOS[id]; if (!D) return null; const L = muestras(id), cerca = ([x, y]) => { let m = 0, dm = Infinity; L.forEach((q, i) => { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < dm) { dm = d; m = i; } }); return m; };
  const A = cerca(D.de), B = cerca(D.a), C = [L[A], ...D.por.map(([x, y]) => ({ x, y })), L[B]].map((q) => [q.x, q.y]), finos = [], P = [];
  for (let i = 0; i < C.length - 1; i++) for (let k = 0; k < 40; k++) finos.push(catmull(C[Math.max(0, i - 1)], C[i], C[i + 1], C[Math.min(C.length - 1, i + 2)], k / 40)); finos.push(C[C.length - 1]);
  let ult = null; for (const [x, y] of finos) if (!ult || Math.hypot(x - ult.x, y - ult.y) >= 24) { ult = { x, y }; P.push(ult); } for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], ang = Math.atan2(b.y - a.y, b.x - a.x); Object.assign(P[i], { ang, nx: Math.sin(ang), ny: -Math.cos(ang) }); }
  const r = { A, B, P, tipo: D.tipo, lava: !!D.lava, r: D.lava ? 84 : R_ATAJO }; cacheA.set(id, r); return r;
}
export function enAtajo(at, x, y) { let dm = Infinity, k = 0, px = 0, py = 0; for (let i = 0; i < at.P.length - 1; i++) { const a = at.P[i], b = at.P[i + 1], dx = b.x - a.x, dy = b.y - a.y, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))), qx = a.x + dx * f, qy = a.y + dy * f, d = (qx - x) ** 2 + (qy - y) ** 2; if (d < dm) { dm = d; k = i + f; px = qx; py = qy; } } return { d: Math.sqrt(dm), f: k / (at.P.length - 1), k, x: px, y: py }; }
// lo que se mueve en medio del atajo
export function peligroAtajo(at, t) { const q = at.P[Math.floor(at.P.length * 0.52)], s = Math.sin(t * 1.9) * (at.r + 26); return { x: q.x + q.nx * s, y: q.y + q.ny * s, r: 42 }; }
// EL LOOPING: en el sitio más recto de la pista, lejos de la salida, del atajo y de las trampas
const cacheL = new Map();
export function looping(id) {
  if (cacheL.has(id)) return cacheL.get(id); const L = muestras(id), n = L.length, at = atajo(id); let m = null, mv = Infinity;
  for (let i = 26; i < n - 34; i++) { if (at && i > at.A - 20 && i < at.B + 16) continue; let v = 0; for (let k = -7; k <= 9; k++) { let g = L[(i + k + 1 + n) % n].ang - L[(i + k + n) % n].ang; while (g > Math.PI) g -= 6.2832; while (g < -Math.PI) g += 6.2832; v += Math.abs(g); } v += Math.abs(i / n - 0.5) * 0.05; if (v < mv) { mv = v; m = i; } }
  const q = L[m], r = { i: m, x: q.x, y: q.y, ang: q.ang, medio: 62, largo: 120 }; cacheL.set(id, r); return r;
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
    if (id === 'selva' || id === 'desierto') { const q = L[Math.floor((k / 8) * n + 9) % n], l = k % 2 ? 1 : -1; if (k % 2 || id === 'desierto') (id === 'selva' ? out.agua : out.hielo).push({ x: q.x + q.nx * l * 45, y: q.y + q.ny * l * 45, r: id === 'selva' ? 74 : 86 }); continue; }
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
  const lo = looping(id); for (const k of Object.keys(out)) out[k] = out[k].filter((q) => Math.hypot(q.x - lo.x, q.y - lo.y) > 300);      // nada delante del looping
  return out;
}
