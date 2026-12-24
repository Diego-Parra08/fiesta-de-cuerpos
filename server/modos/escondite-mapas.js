// ============================================================
//  server/modos/escondite-mapas.js — La mansión y el jardín
// ------------------------------------------------------------
//  Las paredes y los muebles grandes son fijos; los objetos (los que
//  se pueden copiar) se reparten al azar en cada partida, en grupos
//  repetidos: así uno más no llama la atención.
// ============================================================
const { escondite } = require('../compartido');
const B = (x, y, w, h, t, z1, z0 = 0, mas = {}) => ({ x, y, w, h, t, z0, z1, ...mas });
// pared con huecos: de (a) a (b) en horizontal o vertical, quitando las puertas [centro, ancho]
function pared(l, hz, fijo, a, b, puertas = [], t = 'muroC', z = 150, g = 20, v = 0) { let p = a; for (const [c, w] of [...puertas].sort((m, n) => m[0] - n[0]).concat([[b, 0]])) { const f = w ? c - w / 2 : b; if (f - p > 6) l.push(hz ? B((p + f) / 2, fijo, f - p, g, t, z, 0, { v }) : B(fijo, (p + f) / 2, g, f - p, t, z, 0, { v })); p = c + w / 2; } }

function mansion() {
  const W = 1960, H = 1440, l = [];
  // fuera y dentro: 3 habitaciones arriba, pasillo y 3 abajo
  for (const [hz, f, a, b, pu] of [[true, 0, 0, W, []], [true, H, 0, W, []], [false, 0, 0, H, []], [false, W, 0, H, []]]) pared(l, hz, f, a, b, pu, 'muroC', 150, 24);
  pared(l, true, 560, 0, W, [[330, 130], [980, 220], [1640, 130]]); pared(l, true, 860, 0, W, [[420, 130], [980, 170], [1500, 130]]);
  pared(l, false, 640, 0, 560, [[300, 120]]); pared(l, false, 1320, 0, 560, [[240, 120]]); pared(l, false, 720, 860, H, [[1180, 120]]); pared(l, false, 1240, 860, H, [[1120, 120]]);
  l.push(
    // salón
    B(330, 150, 210, 90, 'sofa', 40, 0, { v: 0 }), B(330, 300, 130, 70, 'mesa', 36, 0, { v: 1 }), B(70, 320, 60, 200, 'estante', 130), B(560, 460, 90, 60, 'chimenea', 110),
    // biblioteca
    B(980, 60, 420, 60, 'estante', 130), B(760, 330, 60, 220, 'estante', 130), B(1200, 330, 60, 220, 'estante', 130), B(980, 300, 170, 100, 'mesa', 40, 0, { v: 2 }),
    // dormitorio
    B(1660, 150, 200, 170, 'cama', 36, 0, { v: 1 }), B(1900, 420, 70, 200, 'armario', 135), B(1420, 470, 130, 60, 'mostrador', 40),
    // pasillo
    B(200, 710, 180, 50, 'aparador', 44), B(1760, 710, 180, 50, 'aparador', 44), B(980, 710, 90, 90, 'estatuaC', 120),
    // cocina
    B(330, 1390, 420, 60, 'encimera', 42), B(60, 1130, 70, 160, 'nevera', 140), B(370, 1130, 210, 100, 'mesa', 42, 0, { v: 1 }),
    // comedor
    B(980, 1150, 300, 120, 'mesa', 40, 0, { v: 0 }), B(980, 1400, 260, 50, 'aparador', 44), B(800, 920, 60, 60, 'reloj', 140),
    // sala de juegos
    B(1600, 1150, 240, 130, 'billar', 42), B(1890, 980, 80, 150, 'pianoC', 60), B(1600, 1395, 220, 60, 'sofa', 38, 0, { v: 1 }), B(1310, 1370, 80, 80, 'arcade', 110));
  return { W, H, cajas: l, tipos: escondite.DENTRO, zonas: [[30, 30, 610, 530], [660, 30, 1300, 530], [1340, 30, 1930, 530], [30, 580, 1930, 840], [30, 880, 700, 1410], [740, 880, 1220, 1410], [1260, 880, 1930, 1410]], garita: { x: 980, y: 640 }, muelles: [] };
}
function jardin() {
  const W = 1960, H = 1500, l = [], S = (x, y, w, h) => l.push(B(x, y, w, h, 'setoJ', 104));
  // laberinto de setos
  S(300, 300, 380, 40); S(130, 520, 40, 300); S(490, 480, 40, 260); S(320, 660, 240, 40); S(760, 200, 40, 280); S(900, 420, 300, 40); S(1240, 260, 40, 300); S(1480, 380, 300, 40); S(1700, 200, 40, 200); S(1800, 640, 200, 40);
  S(240, 940, 300, 40); S(560, 1080, 40, 260); S(300, 1260, 300, 40); S(860, 1290, 40, 260); S(1100, 1100, 280, 40); S(1420, 1230, 40, 280); S(1680, 1010, 300, 40); S(1700, 1300, 40, 200);
  l.push(B(980, 760, 190, 190, 'fuenteJ', 46), B(660, 620, 130, 46, 'bancoJ', 26), B(1300, 620, 130, 46, 'bancoJ', 26), B(660, 900, 130, 46, 'bancoJ', 26), B(1300, 900, 130, 46, 'bancoJ', 26),
    B(1760, 480, 60, 60, 'tronco', 260), B(120, 1130, 60, 60, 'tronco', 260), B(1010, 130, 60, 60, 'tronco', 260), B(1120, 1390, 60, 60, 'tronco', 260), B(420, 120, 170, 120, 'caseta', 120), B(1570, 120, 150, 90, 'mesaP', 38), B(1880, 1180, 90, 170, 'carroJ', 52), B(90, 230, 90, 170, 'mesaP', 38));
  pared(l, false, 1560, 560, 940, [[750, 130]], 'cristal', 120, 16); pared(l, false, 1880, 700, 940, [], 'cristal', 120, 16); pared(l, true, 560, 1560, 1700, [], 'cristal', 120, 16);
  return { W, H, cajas: l, tipos: escondite.FUERA, zonas: [[40, 40, W - 40, H - 40]], garita: { x: 980, y: 560 }, muelles: [{ x: 760, y: 1060, r: 44, v: 760 }, { x: 1400, y: 760, r: 44, v: 760 }] };
}
function supermercado() {
  const W = 1980, H = 1460, l = []; for (const [hz, f, a, b] of [[true, 0, 0, W], [true, H, 0, W], [false, 0, 0, H], [false, W, 0, H]]) pared(l, hz, f, a, b, [], 'muroC', 150, 24);
  // pasillos de estanterías, congelados al fondo, frutería y las cajas a la salida
  for (let k = 0; k < 6; k++) { const x = 330 + k * 250; l.push(B(x, 370, 74, 330, 'gondolaS', 96), B(x, 830, 74, 330, 'gondolaS', 96)); }
  for (let k = 0; k < 5; k++) l.push(B(360 + k * 300, 66, 230, 84, 'congel', 44)); l.push(B(80, 420, 96, 300, 'frutaS', 40, 0, { v: 0 }), B(80, 830, 96, 300, 'frutaS', 40, 0, { v: 2 }), B(1900, 420, 96, 300, 'congel', 44), B(1900, 830, 96, 300, 'gondolaS', 96));
  for (let k = 0; k < 5; k++) l.push(B(420 + k * 280, 1220, 70, 190, 'cajaR', 42, 0, { v: k % 2 })); l.push(B(1800, 1390, 200, 70, 'gondolaS', 90), B(150, 1390, 200, 70, 'cajaR', 42));
  return { W, H, cajas: l, tipos: ['caja', 'cubo', 'papelera', 'saco', 'barril', 'maceta', 'planta', 'pelota', 'taburete', 'calabaza', 'maleta', 'jarron'], zonas: [[40, 130, W - 40, 1080], [40, 130, W - 40, 1080], [40, 1090, W - 40, H - 40]], garita: { x: 990, y: 600 }, muelles: [] };
}
function colegio() {
  const W = 1960, H = 1440, l = [], A = (x0, x1, y0, y1) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) l.push(B(x0 + (x1 - x0) * (0.24 + i * 0.26), y0 + (y1 - y0) * (0.45 + j * 0.3), 84, 60, 'pupi', 38)); l.push(B((x0 + x1) / 2, y0 + 40, 260, 16, 'pizarraP', 118, 34), B((x0 + x1) / 2 + 150, y0 + 110, 150, 66, 'mesaPr', 42)); };
  for (const [hz, f, a, b, pu] of [[true, 0, 0, W, []], [true, H, 0, W, []], [false, 0, 0, H, []], [false, W, 0, H, []]]) pared(l, hz, f, a, b, pu, 'muroC', 150, 24);
  pared(l, true, 560, 0, W, [[200, 130], [980, 180], [1760, 130]]); pared(l, true, 860, 0, W, [[300, 130], [900, 130], [1500, 200]]); pared(l, false, 640, 0, 560, [[470, 110]]); pared(l, false, 1320, 0, 560, [[470, 110]]); pared(l, false, 620, 860, H, [[1320, 120]]); pared(l, false, 1240, 860, H, [[960, 120]]);
  A(20, 630, 20, 540); A(660, 1300, 20, 540); A(1340, 1940, 20, 540); A(20, 600, 880, 1420);
  // pasillo con taquillas, biblioteca y gimnasio
  l.push(B(560, 600, 260, 50, 'taqui', 110), B(1360, 600, 260, 50, 'taqui', 110), B(600, 820, 260, 50, 'taqui', 110), B(1180, 820, 260, 50, 'taqui', 110), B(980, 710, 70, 70, 'taqui', 110));
  l.push(B(930, 1390, 420, 60, 'gondolaS', 100), B(760, 1080, 60, 240, 'gondolaS', 100), B(1090, 1120, 60, 200, 'gondolaS', 100), B(930, 1120, 150, 90, 'mesaPr', 42), B(1600, 1400, 420, 40, 'espald', 120), B(1480, 1060, 130, 60, 'potroG', 48), B(1760, 1240, 130, 60, 'potroG', 48), B(1910, 980, 50, 180, 'espald', 120));
  return { W, H, cajas: l, tipos: ['silla', 'silla', 'papelera', 'libros', 'libros', 'pelota', 'maleta', 'planta', 'taburete', 'cubo', 'caja', 'lampara'], zonas: [[30, 30, 610, 530], [660, 30, 1300, 530], [1340, 30, 1930, 530], [30, 580, 1930, 840], [30, 880, 600, 1410], [640, 880, 1220, 1410], [1260, 880, 1930, 1410], [1260, 880, 1930, 1410]], garita: { x: 760, y: 700 }, muelles: [{ x: 1600, y: 1150, r: 44, v: 720 }] };
}
const MAPAS = {
  mansion: { nombre: 'Mansión', crear: mansion, tema: { cielo: '#23305c', cieloArriba: '#0d1330', horizonte: '#3a4a7e', montes: 0x2a3358, suelo: '#c79a6a', nieblaCerca: 60, nieblaLejos: 190, luz: 0xffe9c8, sol: [0.35, 0.85, 0.3], noche: true } },
  jardin: { nombre: 'Jardín', crear: jardin, tema: { cielo: '#c8e8ff', cieloArriba: '#4a98de', horizonte: '#f4f2d8', montes: 0x8ab07a, suelo: '#8fc26a', nieblaCerca: 60, nieblaLejos: 190, luz: 0xfff2d2, sol: [0.5, 0.7, -0.35] } },
  super: { nombre: 'Supermercado', crear: supermercado, tema: { cielo: '#bfe3f7', cieloArriba: '#4a92d8', horizonte: '#f6f0dc', montes: 0x8a9ab0, suelo: '#8a8d96', nieblaCerca: 60, nieblaLejos: 190, luz: 0xfffaf0, sol: [0.35, 0.9, 0.3] } },
  cole: { nombre: 'Colegio', crear: colegio, tema: { cielo: '#c4e6fa', cieloArriba: '#4a92d8', horizonte: '#fff0d0', montes: 0x8ab07a, suelo: '#9ab06a', nieblaCerca: 60, nieblaLejos: 190, luz: 0xfff2d8, sol: [0.35, 0.9, 0.3] } },
};

function construirMapa(id, n, semilla = Math.random() * 1e6 | 0) {
  const def = MAPAS[id], d = def.crear(), e = n <= 4 ? 0.86 : n <= 7 ? 0.95 : 1.05, R = (v) => Math.round(v * e); let s = semilla + 7; const az = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const cajas = d.cajas.map((r) => ({ ...r, x: R(r.x), y: R(r.y), w: Math.max(16, R(r.w)), h: Math.max(16, R(r.h)) })), W = R(d.W), H = R(d.H), objetos = [], g = { x: R(d.garita.x), y: R(d.garita.y) };
  const choca = (x, y, w, h, m) => cajas.some((r) => (r.z0 || 0) < 90 && Math.abs(x - r.x) < (r.w + w) / 2 + m && Math.abs(y - r.y) < (r.h + h) / 2 + m) || Math.hypot(x - g.x, y - g.y) < 110 || d.muelles.some((q) => Math.hypot(R(q.x) - x, R(q.y) - y) < 90);
  // en grupitos de 2 a 4 iguales, con hueco para pasar
  const meta = Math.round(W * H / 34000); for (let k = 0; k < 900 && objetos.length < meta; k++) {
    const z = d.zonas[Math.floor(az() * d.zonas.length)], t = d.tipos[Math.floor(az() * d.tipos.length)], O = escondite.OBJETOS[t], cx = R(z[0]) + 50 + az() * (R(z[2] - z[0]) - 100), cy = R(z[1]) + 50 + az() * (R(z[3] - z[1]) - 100), q = 2 + Math.floor(az() * 3);
    for (let i = 0, f = 0; i < q && f < 14; f++) { const x = Math.round(cx + (az() - 0.5) * 230), y = Math.round(cy + (az() - 0.5) * 230), giro = Math.floor(az() * 4), w = giro % 2 ? O.h : O.w, h = giro % 2 ? O.w : O.h; if (x < R(z[0]) + 30 || x > R(z[2]) - 30 || y < R(z[1]) + 30 || y > R(z[3]) - 30 || choca(x, y, w, h, 34)) continue; const r = { x, y, w, h, t, z0: 0, z1: O.z, ob: 1, gi: giro }; cajas.push(r); objetos.push(r); i++; }
  }
  return { id, nombre: def.nombre, tema: def.tema, semilla: 11, ancho: W, alto: H, escala: e, cajas, escaleras: [], moviles: [], giros: [], cintas: [], barro: [], muelles: d.muelles.map((q) => ({ ...q, x: R(q.x), y: R(q.y) })), garita: g, tipos: d.tipos };
}
module.exports = { MAPAS, construirMapa };
