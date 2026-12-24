// ============================================================
//  server/modos/patata-mapas.js — Las arenas de la patata bomba
// ------------------------------------------------------------
//  Cajas { x, y, w, h, t, z0, z1 } en px (40 px = 1 m). Mucho sitio
//  por donde escapar: escalones, altillos, camas elásticas, cintas
//  que te llevan, platos que giran y cosas que van y vienen.
// ============================================================
const W = 1800, H = 1500;
const B = (x, y, w, h, t, z1, z0 = 0, mas = {}) => ({ x, y, w, h, t, z0, z1, ...mas });

function granja() {
  const cajas = [
    // el granero: tres puertas y un altillo al que se sube por la paja
    B(900, 250, 560, 22, 'granero', 170), B(705, 590, 170, 22, 'granero', 170), B(1095, 590, 170, 22, 'granero', 170),
    B(631, 300, 22, 122, 'granero', 170), B(631, 540, 22, 122, 'granero', 170), B(1169, 300, 22, 122, 'granero', 170), B(1169, 540, 22, 122, 'granero', 170),
    B(900, 320, 420, 118, 'altillo', 96, 82), B(735, 430, 80, 70, 'paca', 48), B(1065, 430, 80, 70, 'paca', 48), B(900, 500, 70, 70, 'barril', 40),
    // corral
    B(230, 330, 22, 260, 'valla', 38), B(410, 200, 340, 22, 'valla', 38), B(300, 460, 160, 22, 'valla', 38), B(570, 290, 22, 160, 'valla', 38), B(420, 300, 120, 44, 'abrevadero', 30),
    // pacas para trepar
    B(1420, 930, 250, 100, 'paca', 46), B(1450, 930, 110, 100, 'paca', 92, 46), B(1330, 1060, 90, 90, 'rollo', 62), B(1240, 860, 90, 90, 'rollo', 62),
    // tractor, silo, carros, abrevaderos
    B(350, 900, 190, 96, 'tractor', 74), B(500, 940, 70, 70, 'paca', 40), B(1590, 230, 180, 180, 'silo', 420), B(1420, 330, 90, 60, 'caja', 42),
    B(1330, 1300, 60, 60, 'barril', 42), B(660, 1330, 200, 44, 'tronco', 38), B(760, 800, 60, 60, 'barril', 42), B(1040, 800, 60, 60, 'barril', 42),
    // mirador de madera: cama elástica por un lado, rampa por el otro
    B(260, 1240, 230, 190, 'altillo', 150, 136), B(470, 1240, 190, 90, 'rampaM', 150, 0, { f: 'x-' }),
    B(1610, 700, 60, 200, 'paca', 46), B(1080, 1130, 160, 22, 'valla', 38), B(700, 1130, 160, 22, 'valla', 38),
    // árboles
    B(1700, 1420, 44, 44, 'arbol', 260), B(110, 110, 44, 44, 'arbol', 260),
    // el carro de heno que va y viene
    B(900, 990, 150, 84, 'carroH', 58, 0, { mov: 1 }), B(1650, 1040, 84, 84, 'rolloR', 78, 0, { mov: 1 }),
  ];
  const iv = cajas.findIndex((r) => r.t === 'carroH'), ir = cajas.findIndex((r) => r.t === 'rolloR');
  return { cajas,
    moviles: [{ i: iv, x0: 900, y0: 990, ax: 330, ay: 0, w: 0.75, f: 0 }, { i: ir, x0: 1650, y0: 1040, ax: 0, ay: 230, w: 0.9, f: 1 }],
    muelles: [{ x: 260, y: 1070, r: 46, v: 800 }, { x: 900, y: 700, r: 46, v: 820 }, { x: 1560, y: 1300, r: 46, v: 880 }], barro: [{ x: 420, y: 370, r: 78 }, { x: 1180, y: 1330, r: 84 }, { x: 560, y: 720, r: 70 }],
    cintas: [], giros: [] };
}

function feria() {
  const cajas = [
    // el tiovivo del centro (el suelo gira de verdad)
    B(900, 750, 84, 84, 'ejeT', 230),
    // puestos
    B(420, 190, 250, 70, 'puesto', 44, 0, { v: 0 }), B(760, 190, 250, 70, 'puesto', 44, 0, { v: 3 }), B(1040, 190, 250, 70, 'puesto', 44, 0, { v: 1 }), B(1680, 760, 70, 250, 'puesto', 44, 0, { v: 5 }),
    // castillo hinchable: por dentro es una cama elástica entera
    B(1470, 1200, 380, 330, 'hinchaB', 16), B(1470, 1050, 380, 34, 'hincha', 104, 16), B(1643, 1200, 34, 330, 'hincha', 104, 16), B(1297, 1290, 34, 150, 'hincha', 104, 16), B(1560, 1348, 200, 34, 'hincha', 104, 16),
    B(1300, 1052, 64, 64, 'hinchaT', 170), B(1640, 1052, 64, 64, 'hinchaT', 170), B(1640, 1346, 64, 64, 'hinchaT', 170), B(1300, 1346, 64, 64, 'hinchaT', 170),
    // laberinto de espejos
    B(330, 640, 260, 24, 'espejo', 118), B(210, 740, 24, 180, 'espejo', 118), B(420, 760, 24, 150, 'espejo', 118), B(320, 850, 180, 24, 'espejo', 118), B(560, 690, 24, 190, 'espejo', 118),
    // torre de regalos y cajones
    B(1330, 560, 130, 130, 'regalo', 48), B(1360, 530, 70, 70, 'regalo', 96, 48), B(1240, 600, 60, 60, 'regalo', 34), B(620, 1130, 120, 120, 'regalo', 48), B(560, 1080, 70, 70, 'regalo', 34),
    // tarima del mago con su rampa
    B(320, 1290, 300, 200, 'tarima', 70), B(535, 1290, 130, 110, 'rampaM', 70, 0, { f: 'x-' }), B(230, 1240, 70, 70, 'chistera', 130, 70),
    B(900, 1130, 240, 40, 'banco', 28), B(1130, 420, 40, 40, 'farola', 190), B(670, 420, 40, 40, 'farola', 190), B(1130, 1080, 40, 40, 'farola', 190), B(760, 1330, 90, 60, 'algodon', 60), B(1560, 330, 110, 110, 'taquilla', 150),
    // los patitos del tiro al blanco, de lado a lado
    B(900, 340, 110, 62, 'pato', 60, 0, { mov: 1 }), B(960, 1370, 110, 62, 'pato', 60, 0, { mov: 1, v: 1 }),
  ];
  const a = cajas.findIndex((r) => r.t === 'pato'), b = cajas.length - 1;
  return { cajas,
    moviles: [{ i: a, x0: 900, y0: 340, ax: 420, ay: 0, w: 0.85, f: 0 }, { i: b, x0: 1020, y0: 1410, ax: 180, ay: 0, w: 1.2, f: 2 }],
    muelles: [{ x: 1420, y: 1200, r: 50, z: 16, v: 700 }, { x: 1540, y: 1160, r: 50, z: 16, v: 700 }, { x: 1520, y: 1270, r: 50, z: 16, v: 700 }, { x: 150, y: 420, r: 46, v: 860 }, { x: 760, y: 1210, r: 46, v: 820 }],
    barro: [], cintas: [{ x: 100, y: 850, w: 100, h: 620, dx: 0, dy: -210 }, { x: 1545, y: 730, w: 100, h: 480, dx: 0, dy: 210 }],
    giros: [{ x: 900, y: 750, r: 235, w: 0.95 }, { x: 420, y: 1010, r: 105, w: -1.7 }, { x: 1350, y: 330, r: 105, w: 1.7 }] };
}

function nieve() {
  const cajas = [
    // el árbol gigante en medio de la pista de hielo (que gira) y las casas
    B(900, 750, 90, 90, 'arbolG', 330), B(330, 300, 230, 170, 'casaN', 170, 0, { v: 0 }), B(1450, 260, 240, 180, 'casaN', 170, 0, { v: 1 }), B(1500, 1240, 230, 180, 'casaN', 170, 0, { v: 3 }),
    // fuertes de nieve
    B(420, 640, 240, 34, 'muroN', 46), B(300, 730, 34, 150, 'muroN', 46), B(540, 560, 34, 120, 'muroN', 46), B(1340, 860, 240, 34, 'muroN', 46), B(1460, 770, 34, 150, 'muroN', 46), B(1220, 940, 34, 120, 'muroN', 46),
    B(860, 250, 220, 34, 'muroN', 46), B(960, 330, 34, 130, 'muroN', 46), B(820, 1300, 220, 34, 'muroN', 46), B(720, 1220, 34, 130, 'muroN', 46),
    // mirador con rampa de nieve y bloques de hielo para trepar
    B(300, 1210, 240, 200, 'tarimaN', 140, 126), B(505, 1210, 180, 100, 'rampaN', 140, 0, { f: 'x-' }), B(1140, 560, 90, 90, 'cuboH', 46), B(1190, 510, 80, 80, 'cuboH', 92), B(660, 980, 90, 90, 'cuboH', 46), B(610, 1040, 80, 80, 'cuboH', 92),
    B(690, 420, 60, 60, 'muneco', 90, 0, { v: 0 }), B(1130, 1120, 60, 60, 'muneco', 90, 0, { v: 1 }), B(1690, 560, 60, 60, 'muneco', 90, 0, { v: 2 }), B(130, 960, 44, 44, 'abetoN', 240), B(1700, 960, 44, 44, 'abetoN', 240), B(1130, 130, 44, 44, 'abetoN', 240), B(620, 150, 44, 44, 'abetoN', 240),
    B(620, 760, 30, 30, 'farolN', 130), B(1190, 740, 30, 30, 'farolN', 130), B(900, 460, 30, 30, 'farolN', 130), B(900, 1060, 30, 30, 'farolN', 130),
    B(900, 1160, 170, 80, 'trineo', 58, 0, { mov: 1 }), B(1640, 760, 170, 80, 'trineo', 58, 0, { mov: 1 }) ];
  const a = cajas.length - 2, b = cajas.length - 1;
  return { cajas, moviles: [{ i: a, x0: 900, y0: 1170, ax: 330, ay: 0, w: 0.8, f: 0 }, { i: b, x0: 1650, y0: 780, ax: 0, ay: 210, w: 1, f: 1 }], muelles: [{ x: 1080, y: 420, r: 46, v: 840 }, { x: 300, y: 1020, r: 46, v: 820 }, { x: 1260, y: 1320, r: 46, v: 840 }], barro: [], cintas: [], giros: [{ x: 900, y: 750, r: 255, w: 0.7 }] };
}
function acuatico() {
  const cajas = [
    B(300, 280, 210, 210, 'torreA', 140, 126, { v: 0 }), B(505, 280, 200, 110, 'rampaA', 140, 0, { f: 'x-' }), B(1500, 1220, 210, 210, 'torreA', 140, 126, { v: 1 }), B(1295, 1220, 200, 110, 'rampaA', 140, 0, { f: 'x+' }),
    B(900, 750, 130, 130, 'flota', 40, 0, { v: 2 }), B(760, 640, 90, 90, 'flota', 30, 0, { v: 0 }), B(1040, 860, 90, 90, 'flota', 30, 0, { v: 1 }), B(1030, 640, 80, 80, 'flota', 52, 0, { v: 4 }), B(770, 860, 80, 80, 'flota', 52, 0, { v: 3 }),
    B(1240, 330, 300, 60, 'tubo', 58, 0, { v: 0 }), B(560, 1230, 300, 60, 'tubo', 58, 0, { v: 1 }), B(380, 720, 60, 260, 'tubo', 58, 0, { v: 3 }), B(1420, 780, 60, 260, 'tubo', 58, 0, { v: 4 }),
    B(900, 160, 110, 90, 'socor', 110), B(900, 1350, 110, 90, 'socor', 110), B(170, 1060, 60, 130, 'tumbona', 22, 0, { v: 0 }), B(270, 1060, 60, 130, 'tumbona', 22, 0, { v: 2 }), B(1530, 420, 60, 130, 'tumbona', 22, 0, { v: 1 }), B(1630, 420, 60, 130, 'tumbona', 22, 0, { v: 3 }), B(220, 1180, 30, 30, 'sombri', 110, 0, { v: 0 }), B(1580, 530, 30, 30, 'sombri', 110, 0, { v: 1 }),
    B(900, 440, 120, 90, 'patoG', 80, 0, { mov: 1 }), B(900, 1080, 120, 90, 'patoG', 80, 0, { mov: 1 }) ];
  const a = cajas.length - 2, b = cajas.length - 1;
  return { cajas, moviles: [{ i: a, x0: 860, y0: 420, ax: 260, ay: 0, w: 0.8, f: 0 }, { i: b, x0: 940, y0: 1090, ax: 260, ay: 0, w: 0.8, f: 3.1 }], muelles: [{ x: 620, y: 560, r: 46, v: 840 }, { x: 1190, y: 960, r: 46, v: 840 }, { x: 1660, y: 180, r: 46, v: 900 }, { x: 140, y: 1340, r: 46, v: 900 }],
    barro: [{ x: 900, y: 750, r: 235 }, { x: 560, y: 1000, r: 105 }, { x: 1240, y: 520, r: 105 }], cintas: [{ x: 110, y: 640, w: 100, h: 560, dx: 0, dy: 240 }, { x: 1690, y: 860, w: 100, h: 560, dx: 0, dy: -240 }], giros: [{ x: 640, y: 190, r: 95, w: 1.7 }, { x: 1160, y: 1330, r: 95, w: -1.7 }] };
}

const MAPAS = {
  granja: { nombre: 'Granja', crear: granja, tema: { cielo: '#bfe3f5', cieloArriba: '#3f93d9', horizonte: '#fbe9c4', montes: 0x7f9a56, suelo: '#8fb85a', nieblaCerca: 60, nieblaLejos: 190, luz: 0xffefcc, sol: [0.55, 0.62, 0.35] } },
  feria: { nombre: 'Feria', crear: feria, tema: { cielo: '#ffc7a3', cieloArriba: '#5c57b0', horizonte: '#ffdca8', montes: 0x8a6f8e, suelo: '#d8b98a', nieblaCerca: 60, nieblaLejos: 190, luz: 0xffd9a0, sol: [-0.6, 0.5, 0.45] } },
  nieve: { nombre: 'Pueblo nevado', crear: nieve, tema: { cielo: '#c9d8f0', cieloArriba: '#5a78b8', horizonte: '#ffe0d0', montes: 0xb8c4d8, suelo: '#eaf2fc', nieblaCerca: 55, nieblaLejos: 180, luz: 0xffe6cc, sol: [-0.5, 0.5, 0.45] } },
  acuatico: { nombre: 'Parque acuático', crear: acuatico, tema: { cielo: '#a9e0f7', cieloArriba: '#2f8fe0', horizonte: '#fff3d6', montes: 0x7fb8a0, suelo: '#fff0d0', nieblaCerca: 70, nieblaLejos: 220, luz: 0xfff4dc, sol: [0.45, 0.8, 0.35] } },
};

function construirMapa(id, n) {
  const def = MAPAS[id], e = n <= 4 ? 0.82 : n <= 6 ? 0.9 : n <= 8 ? 1 : 1.08, d = def.crear(), R = (v) => Math.round(v * e), rect = (r) => ({ ...r, x: R(r.x), y: R(r.y), w: R(r.w), h: R(r.h) });
  return { id, nombre: def.nombre, tema: def.tema, semilla: 5, ancho: R(W), alto: R(H), escala: e, cajas: d.cajas.map(rect), cintas: d.cintas.map(rect), escaleras: [],
    moviles: d.moviles.map((q) => ({ ...q, x0: R(q.x0), y0: R(q.y0), ax: R(q.ax), ay: R(q.ay) })), muelles: d.muelles.map((q) => ({ ...q, x: R(q.x), y: R(q.y) })), barro: d.barro.map((q) => ({ x: R(q.x), y: R(q.y), r: R(q.r) })), giros: d.giros.map((q) => ({ ...q, x: R(q.x), y: R(q.y), r: R(q.r) })) };
}
module.exports = { MAPAS, construirMapa };
