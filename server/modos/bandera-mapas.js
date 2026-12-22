// ============================================================
//  server/modos/bandera-mapas.js — Mapas de "Captura la bandera"
// ------------------------------------------------------------
//  Todos miden 3200 x 1800 px (80 x 45 metros) y son SIMÉTRICOS:
//  se diseña la mitad izquierda (base roja) y se copia en espejo
//  para la derecha (base azul). Así nadie tiene ventaja.
//  Cada caja: {x, y, w, h, t} con t = tipo (pared, arbol, roca,
//  torre, muro, almena, ruina, ruinaB, coche, caja, seto…)
// ============================================================

const W = 3200, H = 1800;
const BASE = { rojo: { x: 260, y: H / 2 }, azul: { x: W - 260, y: H / 2 } };

function azarSemilla(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const espejo = (lista) => [...lista, ...lista.map((r) => ({ ...r, x: W - r.x }))];
const lejosDeBase = (x, y, d = 300) => Math.hypot(x - BASE.rojo.x, y - BASE.rojo.y) > d;

function bosque() {
  const az = azarSemilla(41), izq = [];
  for (let k = 0; k < 400 && izq.length < 52; k++) {
    const x = 480 + az() * 1060, y = 90 + az() * (H - 180);
    if (!lejosDeBase(x, y, 340)) continue;
    if (izq.some((r) => Math.hypot(r.x - x, r.y - y) < 150)) continue;
    izq.push({ x, y, w: 44, h: 44, t: 'arbol' });
  }
  for (let k = 0; k < 8; k++) {
    const x = 600 + az() * 900, y = 150 + az() * (H - 300);
    if (izq.some((r) => Math.hypot(r.x - x, r.y - y) < 160)) continue;
    izq.push({ x, y, w: 110 + az() * 90, h: 70 + az() * 60, t: 'roca' });
  }
  // setos delante de la base (cobertura)
  izq.push({ x: 640, y: 640, w: 40, h: 220, t: 'seto' }, { x: 640, y: 1160, w: 40, h: 220, t: 'seto' });
  return [...espejo(izq), { x: W / 2, y: H / 2, w: 220, h: 140, t: 'roca' }, { x: W / 2, y: 300, w: 120, h: 100, t: 'roca' }, { x: W / 2, y: H - 300, w: 120, h: 100, t: 'roca' }];
}

function laberinto() {
  const az = azarSemilla(7), C = 200, cols = 8, filas = 9, T = 30;
  // laberinto en la mitad izquierda (columnas 0..7)
  const P = Array.from({ length: cols }, () => Array.from({ length: filas }, () => ({ e: true, s: true })));
  const visto = Array.from({ length: cols }, () => Array(filas).fill(false));
  const pila = [[0, 4]]; visto[0][4] = true;
  while (pila.length) {
    const [c, f] = pila[pila.length - 1];
    const v = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, df]) => [c + dc, f + df, dc, df]).filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < filas && !visto[x][y]);
    if (!v.length) { pila.pop(); continue; }
    const [x, y, dc, df] = v[Math.floor(az() * v.length)];
    if (dc === 1) P[c][f].e = false; else if (dc === -1) P[x][y].e = false; else if (df === 1) P[c][f].s = false; else P[x][y].s = false;
    visto[x][y] = true; pila.push([x, y]);
  }
  const izq = [];
  for (let c = 0; c < cols; c++) for (let f = 0; f < filas; f++) {
    const base = c <= 1 && f >= 2 && f <= 6;   // la base, despejada
    if (base) continue;
    if (c < cols - 1 && P[c][f].e && az() > 0.25) izq.push({ x: (c + 1) * C, y: f * C + C / 2, w: T, h: C + T, t: 'pared' });
    if (f < filas - 1 && P[c][f].s && az() > 0.25) izq.push({ x: c * C + C / 2, y: (f + 1) * C, w: C + T, h: T, t: 'pared' });
  }
  // en el centro (x = 1600) unos bloques de cobertura
  return [...espejo(izq), { x: W / 2, y: 500, w: 80, h: 160, t: 'pared' }, { x: W / 2, y: 1300, w: 80, h: 160, t: 'pared' }, { x: W / 2, y: 900, w: 120, h: 120, t: 'caja' }];
}

function castillo() {
  const izq = [];
  // murallas del castillo rojo: x 60..820, y 380..1420, con puertas
  const x0 = 60, x1 = 820, y0 = 380, y1 = 1420, T = 50;
  izq.push({ x: (x0 + x1) / 2, y: y0, w: x1 - x0, h: T, t: 'almena' });
  izq.push({ x: (x0 + x1) / 2, y: y1, w: x1 - x0, h: T, t: 'almena' });
  // muro este con dos puertas
  izq.push({ x: x1, y: y0 + 140, w: T, h: 280, t: 'almena' });
  izq.push({ x: x1, y: H / 2, w: T, h: 260, t: 'almena' });
  izq.push({ x: x1, y: y1 - 140, w: T, h: 280, t: 'almena' });
  // torres en las esquinas
  for (const [x, y] of [[x1, y0], [x1, y1], [x0 + 60, y0], [x0 + 60, y1]]) izq.push({ x, y, w: 130, h: 130, t: 'torre' });
  // dentro: cajas
  izq.push({ x: 520, y: 640, w: 90, h: 90, t: 'caja' }, { x: 520, y: 1160, w: 90, h: 90, t: 'caja' });
  // campo de batalla: carros, rocas, muretes
  izq.push({ x: 1100, y: 300, w: 200, h: 60, t: 'muro' }, { x: 1100, y: 1500, w: 200, h: 60, t: 'muro' });
  izq.push({ x: 1150, y: 900, w: 70, h: 260, t: 'muro' });
  izq.push({ x: 1400, y: 620, w: 120, h: 90, t: 'caja' }, { x: 1400, y: 1180, w: 120, h: 90, t: 'caja' });
  izq.push({ x: 980, y: 700, w: 100, h: 80, t: 'roca' }, { x: 980, y: 1100, w: 100, h: 80, t: 'roca' });
  return [...espejo(izq), { x: W / 2, y: H / 2, w: 160, h: 160, t: 'torre', alto: 5 }];
}

function ruinas() {
  const izq = [];
  // edificios rotos (trozos de pared en L) y escombros
  const L = (x, y, a, b, t = 'ruina') => { izq.push({ x, y, w: a, h: 30, t }, { x: x - a / 2 + 15, y: y + b / 2, w: 30, h: b, t }); };
  L(700, 300, 320, 260); L(700, 1300, 320, 260);
  L(1100, 650, 260, 200); L(1050, 1150, 240, 220);
  L(1400, 380, 200, 180); L(1420, 1420, 200, 180);
  izq.push({ x: 560, y: 900, w: 60, h: 300, t: 'ruina' });
  izq.push({ x: 900, y: 900, w: 180, h: 60, t: 'ruinaB' }, { x: 1250, y: 900, w: 90, h: 90, t: 'ruinaB' });
  izq.push({ x: 1300, y: 260, w: 150, h: 70, t: 'coche' }, { x: 860, y: 1580, w: 150, h: 70, t: 'coche' }, { x: 1480, y: 1100, w: 70, h: 150, t: 'coche' });
  izq.push({ x: 420, y: 250, w: 120, h: 80, t: 'ruinaB' }, { x: 420, y: 1550, w: 120, h: 80, t: 'ruinaB' });
  return [...espejo(izq), { x: W / 2, y: H / 2, w: 200, h: 200, t: 'ruina' }, { x: W / 2, y: 250, w: 150, h: 70, t: 'coche' }, { x: W / 2, y: 1550, w: 150, h: 70, t: 'coche' }];
}

// Puntos de munición y de potenciadores (también simétricos)
const MUNICION = espejo([{ x: 560, y: 300 }, { x: 560, y: 1500 }, { x: 1250, y: 900 + 260 }, { x: 1250, y: 900 - 260 }]).concat([{ x: W / 2, y: 650 }]);
const POTENCIADORES = espejo([{ x: 900, y: 500 }, { x: 900, y: 1300 }, { x: 1350, y: 900 }]).concat([{ x: W / 2, y: 1150 }, { x: W / 2, y: 420 }]);

const MAPAS = {
  bosque: { nombre: 'Bosque', crear: bosque, tema: { cielo: '#bfe3f7', cieloArriba: '#3f86c9', montes: 0x557a5a, suelo: '#5a9e4b', suelo2: 'rgba(0,0,0,0.06)', copa: 0x2d6a4f, nieblaCerca: 22, nieblaLejos: 75 } },
  laberinto: { nombre: 'Laberinto', crear: laberinto, tema: { cielo: '#e2d4ff', cieloArriba: '#6a4fc9', montes: 0x7a6a9a, suelo: '#c4b49c', suelo2: 'rgba(0,0,0,0.07)', pared: 0x7f8fb3, nieblaCerca: 30, nieblaLejos: 95 } },
  castillo: { nombre: 'Castillo', crear: castillo, tema: { cielo: '#ffd9a8', cieloArriba: '#e07a5f', montes: 0x7d6b5d, suelo: '#8db36a', suelo2: 'rgba(0,0,0,0.06)', nieblaCerca: 40, nieblaLejos: 120 } },
  ruinas: { nombre: 'Ciudad en ruinas', crear: ruinas, tema: { cielo: '#c8ccd2', cieloArriba: '#6c7686', montes: 0x5c5f66, suelo: '#7d7a76', suelo2: 'rgba(0,0,0,0.08)', nieblaCerca: 25, nieblaLejos: 85 } },
};

// Quita los puntos que hayan caído dentro de una pared
function libres(puntos, cajas, margen = 60) {
  return puntos.filter((p) => !cajas.some((r) => Math.abs(p.x - r.x) < r.w / 2 + margen && Math.abs(p.y - r.y) < r.h / 2 + margen));
}

// El mapa se escala según los jugadores: con pocos, más pequeño (se encuentran antes)
function escalaPara(n) { return n <= 4 ? 0.8 : n <= 6 ? 0.9 : n <= 8 ? 1 : 1.12; }

function construirMapa(id, nJug = 8) {
  const def = MAPAS[id];
  const e = escalaPara(nJug);
  const cajas = def.crear().map((r) => ({ ...r, x: Math.round(r.x * e), y: Math.round(r.y * e), w: Math.round(r.w * e), h: Math.round(r.h * e) }));
  const esc = (p) => ({ ...p, x: Math.round(p.x * e), y: Math.round(p.y * e) });
  return {
    id, nombre: def.nombre, ancho: Math.round(W * e), alto: Math.round(H * e), cajas, tema: def.tema,
    bases: { rojo: esc(BASE.rojo), azul: esc(BASE.azul) },
    municion: libres(MUNICION.map(esc), cajas), potenciadores: libres(POTENCIADORES.map(esc), cajas),
  };
}

module.exports = { MAPAS, construirMapa, W, H, BASE };
