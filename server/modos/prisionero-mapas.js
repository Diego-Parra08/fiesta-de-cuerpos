// ============================================================
//  server/modos/prisionero-mapas.js — Pistas del balón prisionero
// ------------------------------------------------------------
//  De izquierda a derecha:
//    cárcel de los ROJOS | campo AZUL | campo ROJO | cárcel de los AZULES
//  Se diseña la mitad azul y la roja sale en espejo: nadie tiene ventaja.
// ============================================================
const C = 250, Z = 870, W = 2 * (C + Z), H = 1120;
const B = (x, y, w, h, t, z1, z0 = 0, mas = {}) => ({ x, y, w, h, t, z0, z1, ...mas });

function playa() {
  return { cajas: [
    B(400, 290, 70, 170, 'tubo', 98, 0, { v: 0 }), B(400, 830, 70, 170, 'tubo', 98, 0, { v: 1 }), B(640, 560, 76, 230, 'tubo', 100, 0, { v: 2 }),
    B(800, 250, 190, 64, 'salchicha', 46, 0, { v: 3 }), B(800, 870, 190, 64, 'salchicha', 46, 0, { v: 4 }), B(1010, 400, 84, 84, 'cono', 112, 0, { v: 0 }), B(1010, 720, 84, 84, 'cono', 112, 0, { v: 1 }), B(560, 120, 80, 80, 'cubo', 50, 0, { v: 1 }), B(560, 1000, 80, 80, 'cubo', 50, 0, { v: 0 }),
    B(880, 560, 60, 170, 'flamenco', 92, 0, { mov: 1 }), B(60, 330, 60, 60, 'sombrilla', 200), B(60, 790, 60, 60, 'sombrilla', 200) ],
    moviles: [{ x0: 880, y0: 560, ax: 0, ay: 270, w: 0.8, f: 0 }], muelles: [{ x: 520, y: 420, r: 46, v: 760 }, { x: 520, y: 700, r: 46, v: 760 }], cintas: [], giros: [], barro: [] };
}
function fabrica() {
  return { cajas: [
    B(420, 180, 260, 170, 'pasarela', 74, 62), B(420, 325, 110, 120, 'rampaF', 74, 0, { f: 'y-' }), B(420, 940, 150, 90, 'cajon', 96), B(330, 860, 80, 80, 'cajon', 48), B(600, 800, 90, 90, 'bidones', 60),
    B(620, 520, 60, 200, 'panelF', 104), B(980, 200, 90, 160, 'cajon', 96), B(980, 920, 90, 160, 'cajon', 96), B(1000, 560, 150, 60, 'cajon', 48), B(560, 1010, 70, 70, 'cajon', 48),
    B(860, 400, 90, 70, 'carretilla', 80, 0, { mov: 1 }), B(60, 300, 80, 80, 'bidones', 60), B(60, 820, 80, 80, 'bidones', 60) ],
    moviles: [{ x0: 850, y0: 560, ax: 0, ay: 300, w: 0.95, f: 0.6 }], muelles: [{ x: 700, y: 240, r: 44, v: 780 }], cintas: [{ x: 760, y: 560, w: 90, h: 800, dx: 0, dy: 200 }], giros: [{ x: 440, y: 600, r: 112, w: 1.6 }], barro: [] };
}

function nieve() {
  return { cajas: [ B(430, 250, 200, 44, 'muroN', 100), B(430, 870, 200, 44, 'muroN', 100), B(680, 560, 44, 210, 'muroN', 104), B(860, 180, 90, 90, 'cuboH', 100), B(860, 940, 90, 90, 'cuboH', 100), B(560, 440, 80, 80, 'cuboH', 50), B(560, 680, 80, 80, 'cuboH', 50), B(1010, 360, 150, 40, 'muroN', 50), B(1010, 760, 150, 40, 'muroN', 50), B(900, 560, 130, 74, 'trineo', 78, 0, { mov: 1 }), B(330, 560, 60, 60, 'muneco', 90, 0, { v: 1 }), B(60, 330, 60, 60, 'muneco', 90, 0, { v: 2 }), B(60, 790, 60, 60, 'abetoN', 200) ],
    moviles: [{ x0: 900, y0: 560, ax: 0, ay: 250, w: 0.85, f: 0 }], muelles: [{ x: 700, y: 330, r: 46, v: 770 }, { x: 700, y: 790, r: 46, v: 770 }], cintas: [], giros: [{ x: 430, y: 560, r: 100, w: 1.3 }], barro: [] };
}
function templo() {
  return { cajas: [ B(390, 330, 60, 200, 'ruina', 104), B(390, 790, 60, 200, 'ruina', 104), B(620, 200, 190, 56, 'ruina', 58), B(620, 920, 190, 56, 'ruina', 58), B(620, 560, 100, 100, 'idolo', 130), B(850, 380, 90, 90, 'idolo', 110), B(850, 740, 90, 90, 'idolo', 110), B(1020, 180, 170, 50, 'troncoT', 54), B(1020, 940, 170, 50, 'troncoT', 54), B(1010, 560, 80, 80, 'bolaP', 80, 0, { mov: 1 }), B(300, 120, 50, 50, 'antorcha', 70), B(300, 1000, 50, 50, 'antorcha', 70), B(60, 300, 60, 60, 'antorcha', 70), B(60, 820, 60, 60, 'antorcha', 70) ],
    moviles: [{ x0: 1010, y0: 560, ax: 0, ay: 230, w: 1.1, f: 0 }], muelles: [{ x: 500, y: 470, r: 46, v: 780 }, { x: 500, y: 650, r: 46, v: 780 }], cintas: [{ x: 740, y: 560, w: 90, h: 700, dx: 0, dy: -190 }], giros: [], barro: [] };
}

const MAPAS = {
  playa: { nombre: 'Playa hinchable', crear: playa, tema: { cielo: '#a9dcf7', cieloArriba: '#2f86dc', horizonte: '#fff0d0', montes: 0x7fb8a8, suelo: '#f0dcae', nieblaCerca: 70, nieblaLejos: 230, luz: 0xfff2d6, sol: [0.5, 0.72, 0.3] } },
  fabrica: { nombre: 'Fábrica', crear: fabrica, tema: { cielo: '#e6b98c', cieloArriba: '#54507a', horizonte: '#ffd9a8', montes: 0x6a6470, suelo: '#9a958e', nieblaCerca: 60, nieblaLejos: 190, luz: 0xffdcb0, sol: [-0.5, 0.6, 0.5] } },
  nieve: { nombre: 'Estadio de nieve', crear: nieve, tema: { cielo: '#cfe0f6', cieloArriba: '#5f86cc', horizonte: '#ffe9dc', montes: 0xb8c4d8, suelo: '#e8f0fa', nieblaCerca: 65, nieblaLejos: 210, luz: 0xffeedd, sol: [-0.45, 0.6, 0.4] } },
  templo: { nombre: 'Templo de la selva', crear: templo, tema: { cielo: '#f3dca4', cieloArriba: '#5a9ab8', horizonte: '#ffe9b0', montes: 0x5f8a4a, suelo: '#b8b070', nieblaCerca: 55, nieblaLejos: 190, luz: 0xffe2ac, sol: [0.55, 0.55, 0.4] } },
};
function construirMapa(id, n) {
  const def = MAPAS[id], e = n <= 4 ? 0.8 : n <= 6 ? 0.88 : n <= 8 ? 0.96 : 1.04, d = def.crear(), R = (v) => Math.round(v * e), rect = (r) => ({ ...r, x: R(r.x), y: R(r.y), w: R(r.w), h: R(r.h) }), W2 = R(W);
  const cajas = d.cajas.map(rect), n0 = cajas.length, ESP = { 'x+': 'x-', 'x-': 'x+' }, i0 = cajas.findIndex((r) => r.mov); for (let k = 0; k < n0; k++) { const r = cajas[k]; cajas.push({ ...r, x: W2 - r.x, ...(ESP[r.f] ? { f: ESP[r.f] } : {}), esp: 1 }); }
  const mov = d.moviles.map((q) => ({ ...q, i: i0, x0: R(q.x0), y0: R(q.y0), ax: R(q.ax), ay: R(q.ay) })), par = (l, f) => [...l, ...l.map(f)];
  return { id, nombre: def.nombre, tema: def.tema, semilla: 9, ancho: W2, alto: R(H), escala: e, carcel: R(C), medio: W2 / 2, cajas, escaleras: [], barro: [],
    moviles: [...mov, ...mov.map((q) => ({ ...q, i: q.i + n0, x0: W2 - q.x0, f: q.f + Math.PI }))], muelles: par(d.muelles.map((q) => ({ ...q, x: R(q.x), y: R(q.y) })), (q) => ({ ...q, x: W2 - q.x })),
    cintas: par(d.cintas.map((q) => rect(q)), (q) => ({ ...q, x: W2 - q.x, dy: -q.dy })), giros: par(d.giros.map((q) => ({ ...q, x: R(q.x), y: R(q.y), r: R(q.r) })), (q) => ({ ...q, x: W2 - q.x, w: -q.w })) };
}
module.exports = { MAPAS, construirMapa };
