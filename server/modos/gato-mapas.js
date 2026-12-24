// ============================================================
//  server/modos/gato-mapas.js — La cocina y el salón de Navidad, vistos
//  por un ratón: una mesa mide 5 metros y un libro es un escalón.
// ------------------------------------------------------------
//  Cajas { x, y, w, h, t, z0, z1 } en px (40 px = 1 m).
//  mapaDelGato(): el mismo sitio, pero para alguien enorme: las cosas
//  bajitas las pisa y por debajo de los muebles no cabe.
// ============================================================
const W = 2400, H = 1800;
const B = (x, y, w, h, t, z1, z0 = 0, mas = {}) => ({ x, y, w, h, t, z0, z1, ...mas });
// mueble con tablero y cuatro patas (por debajo caben los ratones)
const conPatas = (x, y, w, h, t, z, p = 36, g = 18, mas = {}) => [B(x, y, w, h, t, z, z - g, mas), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => B(x + a * (w / 2 - p / 2 - 6), y + b * (h / 2 - p / 2 - 6), p, p, t + 'Pata', z - g, 0, mas))];
const pila = (x, y, n, dx, dy, w = 110, h = 90) => Array.from({ length: n }, (_, k) => B(x + dx * k, y + dy * k, w, h, 'libros', 46 * (k + 1), 0, { v: k }));

function cocina() {
  const cajas = [
    ...conPatas(1200, 900, 640, 420, 'mesaG', 200), B(1705, 900, 380, 84, 'rampaR', 200, 0, { f: 'x-' }), ...pila(760, 700, 4, 46, 26),
    // la encimera, con el horno y la nevera
    B(1000, 78, 1500, 156, 'encimera', 232), B(2230, 120, 260, 240, 'neveraG', 460), ...pila(1890, 330, 1, 0, 0), B(1840, 250, 110, 90, 'libros', 92, 0, { v: 1 }), B(1835, 160, 110, 90, 'libros', 138, 0, { v: 2 }), B(1835, 60, 110, 100, 'libros', 184, 0, { v: 3 }),
    // taburetes
    ...conPatas(900, 1290, 130, 130, 'taburete', 128, 20, 14), ...conPatas(1500, 1290, 130, 130, 'taburete', 128, 20, 14), ...conPatas(1200, 520, 130, 130, 'taburete', 128, 20, 14),
    // cosas por el suelo
    B(420, 520, 150, 70, 'cereales', 190, 0, { v: 0 }), B(500, 1130, 70, 150, 'cereales', 190, 0, { v: 1 }), B(1980, 780, 90, 90, 'leche', 180), B(330, 860, 80, 80, 'taza', 62, 0, { v: 0 }), B(1930, 1230, 80, 80, 'taza', 62, 0, { v: 1 }), B(1700, 560, 80, 80, 'taza', 62, 0, { v: 2 }),
    B(640, 420, 66, 66, 'manzana', 58), B(2130, 1010, 66, 66, 'manzana', 58), B(690, 1530, 66, 66, 'naranja', 58), B(1700, 1560, 180, 180, 'cubo', 240), B(230, 1580, 190, 190, 'cestaG', 120), B(2180, 1560, 60, 220, 'barra', 60), B(640, 960, 60, 60, 'huevo', 66), B(1450, 1560, 60, 60, 'huevo', 66),
    B(1100, 300, 70, 70, 'ovillo', 64), B(300, 330, 200, 44, 'cuchara', 26),
    B(1200, 1150, 130, 130, 'robot', 24, 0, { mov: 1 }), B(2050, 480, 60, 230, 'rodillo', 48, 0, { mov: 1 }) ];
  const a = cajas.length - 2, b = cajas.length - 1;
  return { cajas, casas: [{ x: 60, y: 1080, a: 0 }, { x: 2340, y: 700, a: Math.PI }], jaula: { x: 1200, y: 1640, r: 95 }, camaG: { x: 1960, y: 1420, r: 120 },
    moviles: [{ i: a, x0: 1200, y0: 1155, ax: 620, ay: 0, w: 0.5, f: 0 }, { i: b, x0: 2050, y0: 480, ax: 170, ay: 0, w: 0.9, f: 1 }], muelles: [{ x: 480, y: 760, r: 50, v: 960 }, { x: 1640, y: 1130, r: 50, v: 960 }, { x: 1420, y: 330, r: 50, v: 1040 }, { x: 420, y: 1370, r: 50, v: 900 }],
    barro: [{ x: 1500, y: 470, r: 90 }, { x: 1010, y: 1470, r: 85 }, { x: 330, y: 1250, r: 80 }], cintas: [], giros: [],
    quesos: [[1200, 900, 200], [1020, 800, 200], [1390, 1010, 200], [500, 80, 232], [900, 80, 232], [1380, 80, 232], [900, 1290, 128], [1500, 1290, 128], [1200, 520, 128], [330, 640, 0], [700, 1300, 0], [1890, 960, 0], [2210, 1290, 0], [820, 330, 0], [1700, 330, 0], [1960, 1420, 0, 1], [560, 1640, 0], [1950, 1660, 0], [2230, 880, 0], [1200, 1330, 0], [180, 420, 0]] };
}

function salon() {
  const cajas = [
    // el árbol, con regalos alrededor que sirven de escalera
    B(1200, 260, 90, 90, 'troncoN', 420), B(1050, 330, 130, 110, 'regalo', 60, 0, { v: 0 }), B(1340, 340, 150, 120, 'regalo', 92, 0, { v: 1 }), B(1180, 420, 110, 90, 'regalo', 46, 0, { v: 2 }), B(1470, 300, 90, 90, 'regalo', 46, 0, { v: 4 }), B(930, 260, 100, 100, 'regalo', 100, 0, { v: 3 }), B(930, 360, 90, 80, 'regalo', 50, 0, { v: 5 }),
    // la mesa baja con la merienda, el sofá, el sillón y la chimenea
    ...conPatas(1200, 960, 620, 320, 'mesaB', 138), B(750, 960, 270, 80, 'rampaR', 138, 0, { f: 'x+' }), B(1200, 1390, 760, 200, 'sofaG', 130, 46), B(1200, 1480, 760, 60, 'respaldo', 250, 46), B(840, 1390, 60, 200, 'brazo', 180, 46), B(1560, 1390, 60, 200, 'brazo', 180, 46),
    ...[[860, 1330], [1540, 1330], [860, 1470], [1540, 1470], [1200, 1400]].map(([x, y]) => B(x, y, 40, 40, 'sofaPata', 46)), B(1200, 1260, 120, 80, 'cojin', 46, 0, { v: 0 }), B(1290, 1250, 110, 80, 'cojin', 92, 0, { v: 1 }),
    B(2300, 900, 200, 520, 'chimenea', 460), B(2110, 640, 110, 90, 'lena', 60), B(2110, 1170, 110, 90, 'lena', 60),
    ...conPatas(420, 420, 260, 260, 'mesaB', 184, 30), ...pila(700, 420, 3, -52, 0, 100, 100), B(420, 420, 90, 90, 'lampara', 330, 184),
    // juguetes nuevos por el suelo
    B(1750, 520, 90, 90, 'cubos', 62, 0, { v: 0 }), B(1830, 470, 90, 90, 'cubos', 124, 0, { v: 1 }), B(420, 900, 90, 90, 'cubos', 62, 0, { v: 2 }), B(500, 1450, 150, 70, 'cereales', 190, 0, { v: 1 }), B(1700, 1150, 80, 80, 'taza', 62, 0, { v: 0 }), B(640, 1200, 66, 66, 'ovillo', 62), B(1900, 1560, 110, 90, 'regalo', 70, 0, { v: 2 }), B(330, 1250, 110, 90, 'regalo', 70, 0, { v: 4 }), B(1760, 860, 60, 60, 'canica', 56),
    B(1200, 700, 170, 80, 'trenJ', 56, 0, { mov: 1 }), B(1900, 1300, 130, 130, 'robot', 24, 0, { mov: 1 }) ];
  const a = cajas.length - 2, b = cajas.length - 1;
  return { cajas, casas: [{ x: 60, y: 720, a: 0 }, { x: 1700, y: 1740, a: -Math.PI / 2 }], jaula: { x: 250, y: 1620, r: 95 }, camaG: { x: 1960, y: 900, r: 120 },
    moviles: [{ i: a, x0: 1200, y0: 660, ax: 640, ay: 0, w: 0.55, f: 0 }, { i: b, x0: 1900, y0: 1350, ax: 0, ay: 150, w: 0.7, f: 1 }], muelles: [{ x: 700, y: 760, r: 50, v: 960 }, { x: 1700, y: 1330, r: 50, v: 960 }, { x: 650, y: 1500, r: 50, v: 960 }], barro: [{ x: 1560, y: 980, r: 85 }, { x: 760, y: 1160, r: 80 }], cintas: [], giros: [],
    quesos: [[1200, 960, 138], [1030, 900, 138], [1400, 1020, 138], [1000, 1370, 130], [1400, 1370, 130], [420, 330, 184], [340, 480, 184], [1340, 340, 92], [1050, 330, 60], [930, 260, 100], [1830, 470, 124], [600, 260, 0], [1660, 260, 0], [2080, 380, 0], [380, 1080, 0], [2100, 1450, 0], [800, 1640, 0], [1960, 900, 0, 1], [1200, 1640, 0], [250, 660, 0], [1420, 780, 0]] };
}

const MAPAS = {
  cocina: { nombre: 'La cocina', crear: cocina, tema: { cielo: '#bfe0f5', cieloArriba: '#5a9ad8', horizonte: '#fff0d6', montes: 0x9aa8b8, suelo: '#e8dcc4', nieblaCerca: 70, nieblaLejos: 230, luz: 0xfff1d8, sol: [0.45, 0.8, 0.4] } },
  salon: { nombre: 'El salón en Navidad', crear: salon, tema: { cielo: '#31406e', cieloArriba: '#121a38', horizonte: '#6a5a7a', montes: 0x4a5272, suelo: '#a8713f', nieblaCerca: 70, nieblaLejos: 230, luz: 0xffdca8, sol: [0.5, 0.85, 0.3] } },
};

function construirMapa(id) { const M = MAPAS[id], q = M.crear(); return { id, ancho: W, alto: H, tema: M.tema, semilla: id === 'cocina' ? 5 : 9, suelos: [], ...q }; }
// el gato mide 4 metros de largo: pisa lo bajito, no cabe debajo de nada y no puede subirse a los muebles
function mapaDelGato(mapa) {
  const E = 46, cajas = []; for (const r of mapa.cajas) { if (r.mov || r.z1 <= 72 || /Pata$/.test(r.t)) continue; cajas.push({ x: r.x, y: r.y, w: r.w + E * 2, h: r.h + E * 2, t: r.t, z0: 0, z1: Math.max(r.z1, 300) }); }
  for (const c of mapa.casas) cajas.push({ x: c.x, y: c.y, w: 150, h: 150, t: 'casa', z0: 0, z1: 300 }); const J = mapa.jaula; cajas.push({ x: J.x, y: J.y, w: J.r * 2 + 50, h: J.r * 2 + 50, t: 'jaula', z0: 0, z1: 300 });
  for (const [x, y, w, h] of [[W / 2, 25, W, 50], [W / 2, H - 25, W, 50], [25, H / 2, 50, H], [W - 25, H / 2, 50, H]]) cajas.push({ x, y, w, h, t: 'muro', z0: 0, z1: 400 });
  return { id: mapa.id + 'G', ancho: W, alto: H, cajas, muelles: [], cintas: [], moviles: [], barro: [], giros: [], suelos: [] };
}
module.exports = { MAPAS, construirMapa, mapaDelGato };
