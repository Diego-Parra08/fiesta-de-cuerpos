// ============================================================
//  server/modos/bandera-mapas.js — Mapas de "Captura la bandera"
// ------------------------------------------------------------
//  Todos miden 3200 x 1800 px (80 x 45 metros) y son SIMÉTRICOS:
//  se diseña la mitad izquierda (base roja) y se copia en espejo
//  para la derecha (base azul). Así nadie tiene ventaja.
//  Cada caja: {x, y, w, h, t, z0, z1} — centro y tamaño en planta,
//  t = tipo (cómo se dibuja) y de qué altura a qué altura ocupa.
//  Lo que mide poco se puede saltar y usar de escalón.
//  Además: escaleras (de mano), agua (vas más lento) y puentes.
// ============================================================

const W = 3200, H = 1800;
const BASE = { rojo: { x: 260, y: H / 2 }, azul: { x: W - 260, y: H / 2 } };

function azarSemilla(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const espejo = (lista) => [...lista, ...lista.map((r) => ({ ...r, x: W - r.x, ...(r.dx ? { dx: -r.dx } : {}), ...(r.giro ? { giro: -r.giro } : {}) }))];
const lejosDeBase = (x, y, d = 300) => Math.hypot(x - BASE.rojo.x, y - BASE.rojo.y) > d;
const B = (x, y, w, h, t, z1, z0 = 0, mas = {}) => ({ x, y, w, h, t, z0, z1, ...mas });

// ------------------------------------------------------------
//  SALA DE BOMBAS: una caseta de mando al lado de cada base (igual en
//  todos los mapas). Dentro hay una consola desde la que se programa
//  dónde cae la bomba. Tiene puerta hacia la base y una ventana.
// ------------------------------------------------------------
const SALA = { x: 165, y: 555, w: 230, h: 210 };
function salaBombas() {
  const { x, y, w, h } = SALA, G = 20, T = 122, x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2;
  return [
    B(x, y0 + G / 2, w, G, 'bunker', T), B(x0 + G / 2, y, G, h, 'bunker', T),
    B(x1 - G / 2, y - 70, G, 70, 'bunker', T), B(x1 - G / 2, y + 70, G, 70, 'bunker', T), B(x1 - G / 2, y, G, 70, 'bunker', 46), B(x1 - G / 2, y, G, 70, 'bunker', T, 106),
    B(x0 + 32, y1 - G / 2, 64, G, 'bunker', T), B(x1 - 32, y1 - G / 2, 64, G, 'bunker', T), B(x, y1 - G / 2, w - 128, G, 'bunker', T, 106),
    B(x, y, w + 12, h + 12, 'bunkerT', T + 12, T),
    B(x, y0 + G + 18, 130, 34, 'consolaB', 40),
  ];
}

// ============================================================
//  BOSQUE: un río en medio con puentes, rocas para trepar, troncos
//  caídos y una cabaña con torre de vigilancia a cada lado
// ============================================================
function bosque() {
  const az = azarSemilla(41), izq = [];
  const fijas = [
    // cabaña de troncos (se entra por dos puertas) con un altillo
    B(900, 420, 240, 24, 'tronco', 120), B(780, 520, 24, 224, 'tronco', 120), B(1020, 470, 24, 124, 'tronco', 120), B(840, 620, 144, 24, 'tronco', 120),
    B(850, 480, 60, 60, 'caja', 44),
    B(900, 1380, 240, 24, 'tronco', 120), B(780, 1280, 24, 224, 'tronco', 120), B(1020, 1330, 24, 124, 'tronco', 120), B(840, 1180, 144, 24, 'tronco', 120),
    B(850, 1320, 60, 60, 'caja', 44),
    // troncos caídos (se saltan) y leña
    B(640, 660, 50, 230, 'tronco', 42), B(640, 1140, 50, 230, 'tronco', 42), B(1180, 760, 220, 46, 'tronco', 40), B(1180, 1040, 220, 46, 'tronco', 40),
    // rocas escalonadas: la grande se sube saltando por las pequeñas
    B(1290, 330, 170, 130, 'roca', 64), B(1290, 1470, 170, 130, 'roca', 64), B(1210, 250, 110, 110, 'roca', 132), B(1210, 1550, 110, 110, 'roca', 132),
    B(1000, 900, 150, 120, 'roca', 74),
  ];
  izq.push(...fijas);
  const ocup = (x, y, d) => izq.some((r) => Math.abs(r.x - x) < r.w / 2 + d && Math.abs(r.y - y) < r.h / 2 + d);
  let n = 0;
  for (let k = 0; k < 900 && n < 40; k++) {
    const x = 470 + az() * 980, y = 80 + az() * (H - 160);
    if (!lejosDeBase(x, y, 330) || ocup(x, y, 80) || (Math.abs(y - 900) < 70 && x > 1100)) continue;
    izq.push(B(x, y, 40, 40, 'arbol', 260)); n++;
  }
  const centro = [
    B(W / 2, H / 2, 200, 170, 'roca', 70), B(W / 2, H / 2, 110, 90, 'roca', 140),
    // puentes de madera
    B(W / 2, 360, 230, 130, 'puente', 14), B(W / 2, 1440, 230, 130, 'puente', 14),
  ];
  return {
    cajas: [...espejo(izq), ...centro],
    agua: [{ x: W / 2, y: H / 2, w: 180, h: H }],
    extras: [{ x: W / 2, y: H / 2, z: 140 }],
  };
}

// ============================================================
//  LABERINTO: setos altos, atajos por los que se puede saltar y
//  una plaza con una fuente en el centro
// ============================================================
function laberinto() {
  const az = azarSemilla(7), C = 200, cols = 8, filas = 9, T = 34;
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
  const pon = (x, y, w, h) => {
    const q = az();
    if (q < 0.2) return;                                              // hueco
    izq.push(B(x, y, w, h, 'setoL', q < 0.38 ? 56 : 132));            // bajo (se salta) o alto
  };
  for (let c = 0; c < cols; c++) for (let f = 0; f < filas; f++) {
    if (c <= 1 && f >= 2 && f <= 6) continue;                         // la base, despejada
    if (c >= 6 && f >= 3 && f <= 5) continue;                         // la plaza del centro
    if (c < cols - 1 && P[c][f].e) pon((c + 1) * C, f * C + C / 2, T, C + T);
    if (f < filas - 1 && P[c][f].s) pon(c * C + C / 2, (f + 1) * C, C + T, T);
  }
  izq.push(B(1330, 730, 50, 50, 'estatua', 150), B(1330, 1070, 50, 50, 'estatua', 150), B(1210, 900, 40, 150, 'banco', 28));
  return { cajas: [...espejo(izq), B(W / 2, H / 2, 210, 210, 'fuente', 40), B(W / 2, H / 2, 60, 60, 'fuenteC', 120), B(W / 2, 420, 60, 60, 'estatua', 150), B(W / 2, 1380, 60, 60, 'estatua', 150)], extras: [] };
}

// ============================================================
//  CASTILLO: dos castillos con foso y puentes, murallas a las que
//  se sube por cajas, y una TORRE central con escaleras de mano
//  (por fuera: mientras subes, te pueden disparar)
// ============================================================
function castillo() {
  const izq = [];
  const x0 = 60, x1 = 820, y0 = 380, y1 = 1420, T = 54, M = 164;
  izq.push(B((x0 + x1) / 2, y0, x1 - x0, T, 'almena', M), B((x0 + x1) / 2, y1, x1 - x0, T, 'almena', M));
  // muro este con dos puertas (y = 700 y 1100)
  izq.push(B(x1, (y0 + 630) / 2, T, 630 - y0, 'almena', M), B(x1, H / 2, T, 260, 'almena', M), B(x1, (1170 + y1) / 2, T, y1 - 1170, 'almena', M));
  // dintel encima de cada puerta (se puede andar por arriba)
  izq.push(B(x1, 700, T, 140, 'dintel', M, 112), B(x1, 1100, T, 140, 'dintel', M, 112));
  for (const [x, y] of [[x1, y0], [x1, y1], [x0 + 60, y0], [x0 + 60, y1]]) izq.push(B(x, y, 130, 130, 'torre', 360));
  // escalera de cajas para subir a la muralla
  izq.push(B(640, y0 + 70, 86, 86, 'caja', 44), B(550, y0 + 70, 86, 86, 'caja', 90), B(640, y1 - 70, 86, 86, 'caja', 44), B(550, y1 - 70, 86, 86, 'caja', 90));
  izq.push(B(560, 690, 70, 70, 'barril', 46), B(560, 1110, 70, 70, 'barril', 46), B(470, 560, 90, 90, 'heno', 50), B(470, 1240, 90, 90, 'heno', 50));
  // campo de batalla
  izq.push(B(1130, 300, 200, 56, 'muro', 104), B(1130, 1500, 200, 56, 'muro', 104), B(1180, 900, 60, 250, 'muro', 104));
  izq.push(B(1360, 560, 130, 80, 'carro', 54), B(1360, 1240, 130, 80, 'carro', 54), B(1070, 640, 110, 84, 'roca', 64), B(1070, 1160, 110, 84, 'roca', 64));
  izq.push(B(1290, 380, 86, 86, 'heno', 50), B(1290, 1420, 86, 86, 'heno', 50), B(1370, 900, 50, 120, 'muro', 50), B(1020, 200, 120, 100, 'catapulta', 60), B(1020, 1600, 120, 100, 'catapulta', 60));
  izq.push(B(1410, 180, 40, 40, 'arbol', 260), B(1410, 1620, 40, 40, 'arbol', 260), B(300, 180, 40, 40, 'arbol', 260), B(300, 1620, 40, 40, 'arbol', 260), B(620, 160, 40, 40, 'arbol', 260), B(620, 1640, 40, 40, 'arbol', 260));
  // puentes sobre el foso
  izq.push(B(912, 700, 130, 130, 'puente', 14), B(912, 1100, 130, 130, 'puente', 14));
  // LA TORRE del centro: 6 m, con almenas arriba y una escalera de mano a cada lado
  const L = 230, Z = 240, c = W / 2, m = H / 2, k = L / 2 - 17;
  const torre = [B(c, m, L, L, 'torreon', Z)];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) torre.push(B(c + sx * k, m + sy * k, 34, 34, 'merlon', Z + 46, Z), B(c + sx * k, m + sy * 34, 34, 34, 'merlon', Z + 46, Z), B(c + sx * 64, m + sy * k, 30, 34, 'merlon', Z + 46, Z));
  return {
    cajas: [...espejo(izq), ...torre],
    escaleras: [{ x: c, y: m - L / 2, dx: 0, dy: 1, z1: Z }, { x: c, y: m + L / 2, dx: 0, dy: -1, z1: Z }],
    agua: espejo([{ x: 912, y: H / 2, w: 90, h: y1 - y0 + 200 }]),
    extras: [{ x: c, y: m, z: Z }],
  };
}

// ============================================================
//  CIUDAD EN RUINAS: una avenida con coches calcinados y un autobús
//  volcado, edificios bombardeados por los que se entra (ventanas
//  de verdad: se dispara por ellas), escombros para subir al primer
//  piso y barricadas
// ============================================================
function ruinas() {
  const az = azarSemilla(2027), izq = [];
  // edificio en ruinas: 4 fachadas a trozos (muro, ventana, puerta o hueco)
  const G = 28;
  const fachada = (x0, y0, x1, y1, plan, alto) => {
    const horiz = y0 === y1, largo = horiz ? x1 - x0 : y1 - y0, n = plan.length, paso = largo / n;
    [...plan].forEach((c, k) => {
      const f = (k + 0.5) * paso, x = horiz ? x0 + f : x0, y = horiz ? y0 : y0 + f, w = horiz ? paso : G, h = horiz ? G : paso;
      const roto = alto * (0.62 + az() * 0.38);
      if (c === 'M') izq.push(B(x, y, w, h, 'edif', Math.round(roto)));
      if (c === 'm') izq.push(B(x, y, w, h, 'edif', Math.round(alto * (0.28 + az() * 0.16))));                 // muro caído
      if (c === 'V') { izq.push(B(x, y, w, h, 'edif', 46), B(x, y, w, h, 'edif', Math.round(Math.max(150, roto)), 112)); }     // ventana
      if (c === 'P') izq.push(B(x, y, w, h, 'edif', Math.round(Math.max(150, roto)), 112));                       // puerta con dintel
      if (c === 'r') izq.push(B(x, y, w, h + 6, 'escombro', 20 + Math.round(az() * 10)));                         // hueco con cascotes
    });
  };
  const casa = (x0, y0, x1, y1, p, alto) => { fachada(x0, y0, x1, y0, p.n, alto); fachada(x0, y1, x1, y1, p.s, alto); fachada(x0, y0, x0, y1, p.o, alto); fachada(x1, y0, x1, y1, p.e, alto); };
  // bloque de arriba y de abajo (cerca de la base)
  casa(500, 110, 920, 560, { n: 'MVMMV', s: 'VPMrV', o: 'MVPm', e: 'VMPM' }, 300);
  casa(500, 1240, 920, 1690, { n: 'VrMPV', s: 'MMVMV', o: 'mPVM', e: 'MPMV' }, 270);
  // bloque central
  casa(1130, 150, 1430, 500, { n: 'MVM', s: 'PVm', o: 'MPV', e: 'VrM' }, 340);
  casa(1130, 1300, 1430, 1650, { n: 'mVP', s: 'VMM', o: 'VPM', e: 'MrV' }, 320);
  // primer piso (la mitad que no se ha caído) y montaña de escombros para subir
  izq.push(B(620, 335, 212, 422, 'losa', 142, 128), B(800, 260, 90, 90, 'escombro', 44), B(755, 190, 70, 80, 'escombro', 92));
  izq.push(B(620, 1465, 212, 422, 'losa', 142, 128), B(800, 1540, 90, 90, 'escombro', 44), B(755, 1610, 70, 80, 'escombro', 92));
  izq.push(B(1344, 325, 144, 322, 'losa', 142, 128), B(1200, 260, 80, 80, 'escombro', 44), B(1245, 210, 60, 70, 'escombro', 92));
  izq.push(B(1344, 1475, 144, 322, 'losa', 142, 128), B(1200, 1540, 80, 80, 'escombro', 44), B(1245, 1590, 60, 70, 'escombro', 92));
  // calle: coches calcinados, barricadas, bidones ardiendo y escombros
  izq.push(B(700, 740, 170, 76, 'coche', 54, 0, { v: 0 }), B(1010, 990, 170, 76, 'coche', 54, 0, { v: 1 }), B(1040, 330, 76, 170, 'coche', 54, 0, { v: 2 }), B(1300, 700, 170, 76, 'coche', 54, 0, { v: 3 }), B(1030, 1480, 76, 170, 'coche', 54, 0, { v: 1 }));
  izq.push(B(560, 900, 40, 250, 'barrera', 44), B(820, 1080, 150, 34, 'barrera', 44), B(1240, 1100, 150, 34, 'barrera', 44), B(1160, 840, 34, 130, 'barrera', 44));
  izq.push(B(880, 880, 44, 44, 'bidon', 46), B(1420, 960, 44, 44, 'bidon', 46), B(980, 640, 44, 44, 'bidon', 46), B(1500, 330, 44, 44, 'bidon', 46), B(1480, 1500, 44, 44, 'bidon', 46));
  izq.push(B(1010, 760, 120, 90, 'escombro', 40), B(1460, 1160, 130, 100, 'escombro', 46), B(1340, 840, 90, 70, 'escombro', 30), B(400, 420, 110, 90, 'escombro', 42), B(400, 1380, 110, 90, 'escombro', 42));
  const centro = [B(W / 2, H / 2, 110, 340, 'bus', 104), B(W / 2, 620, 180, 80, 'coche', 54, 0, { v: 2 }), B(W / 2, 1200, 180, 80, 'coche', 54, 0, { v: 0 }), B(W / 2, 220, 130, 130, 'escombro', 60), B(W / 2, 1580, 130, 130, 'escombro', 60)];
  // el autobús se sube por un montón de escombros a cada lado
  centro.push(B(W / 2 - 90, H / 2 + 60, 70, 80, 'escombro', 48), B(W / 2 + 90, H / 2 - 60, 70, 80, 'escombro', 48));
  return { cajas: [...espejo(izq), ...centro], extras: [{ x: W / 2, y: H / 2, z: 104 }] };
}

// ============================================================
//  BASE POLAR: un barco rompehielos atrapado en una grieta con agua
//  helada, iglús, bloques de hielo para trepar y módulos de la base
// ============================================================
function polar() {
  const izq = [
    // iglús (se sube por los bloques) y muros de nieve
    B(640, 420, 190, 190, 'iglu', 92), B(520, 400, 70, 80, 'cuboH', 46), B(640, 1380, 190, 190, 'iglu', 92), B(520, 1400, 70, 80, 'cuboH', 46), B(1120, 900, 200, 200, 'iglu', 92), B(1120, 1030, 80, 70, 'cuboH', 46), B(1120, 770, 80, 70, 'cuboH', 46),
    B(620, 720, 40, 230, 'muroN', 52), B(620, 1080, 40, 230, 'muroN', 52), B(900, 640, 240, 40, 'muroN', 52), B(900, 1160, 240, 40, 'muroN', 52), B(1330, 640, 40, 200, 'muroN', 116), B(1330, 1160, 40, 200, 'muroN', 116),
    // módulos de la base con pasarela: se sube por la rampa
    B(900, 260, 330, 130, 'modulo', 124, 0, { v: 0 }), B(1155, 260, 180, 100, 'rampaN', 124, 0, { f: 'x-' }), B(900, 1540, 330, 130, 'modulo', 124, 0, { v: 1 }), B(1155, 1540, 180, 100, 'rampaN', 124, 0, { f: 'x-' }), B(860, 900, 130, 90, 'modulo', 118, 0, { v: 2 }),
    B(1370, 900, 90, 90, 'cuboH', 46), B(1430, 850, 80, 80, 'cuboH', 92), B(760, 860, 70, 70, 'bidonP', 46), B(760, 950, 70, 70, 'bidonP', 46), B(1240, 440, 150, 76, 'trineo', 56), B(1240, 1360, 150, 76, 'trineo', 56),
    B(1000, 480, 60, 60, 'muneco', 90, 0, { v: 0 }), B(1000, 1320, 60, 60, 'muneco', 90, 0, { v: 2 }), B(440, 200, 44, 44, 'abetoN', 240), B(440, 1600, 44, 44, 'abetoN', 240), B(1400, 180, 44, 44, 'abetoN', 240), B(1400, 1620, 44, 44, 'abetoN', 240), B(760, 160, 44, 44, 'abetoN', 240), B(760, 1640, 44, 44, 'abetoN', 240), B(330, 1330, 44, 44, 'abetoN', 240), B(1440, 420, 90, 80, 'cuboH', 46), B(1440, 1380, 90, 80, 'cuboH', 46) ];
  const c = W / 2, centro = [B(c, H / 2, 170, 460, 'barcoH', 132), B(c, 780, 120, 110, 'puenteB', 230, 132), B(c - 115, 1040, 60, 100, 'cuboH', 46), B(c - 115, 960, 60, 70, 'cuboH', 92), B(c + 115, 760, 60, 100, 'cuboH', 46), B(c + 115, 840, 60, 70, 'cuboH', 92), B(c, 330, 240, 140, 'puenteH', 14), B(c, 1470, 240, 140, 'puenteH', 14)];
  return { cajas: [...espejo(izq), ...centro], agua: [{ x: c, y: H / 2, w: 190, h: H }], extras: [{ x: c, y: 1010, z: 132 }] };
}

// ============================================================
//  EL PUERTO: un laberinto de contenedores apilados, grúas y un canal
//  con dos puentes. Se puede ir por arriba saltando de uno a otro
// ============================================================
function puerto() {
  const izq = [
    B(620, 330, 340, 124, 'contenedorG', 118, 0, { v: 0 }), B(860, 420, 124, 300, 'contenedorG', 118, 0, { v: 1 }), B(700, 460, 80, 70, 'caja', 46), B(700, 400, 80, 60, 'caja', 88),
    B(620, 1470, 340, 124, 'contenedorG', 118, 0, { v: 2 }), B(860, 1380, 124, 300, 'contenedorG', 118, 0, { v: 0 }), B(700, 1340, 80, 70, 'caja', 46), B(700, 1400, 80, 60, 'caja', 88),
    B(640, 760, 124, 260, 'contenedorG', 118, 0, { v: 1 }), B(640, 1090, 124, 200, 'contenedorG', 118, 0, { v: 2 }), B(900, 900, 280, 124, 'contenedorG', 118, 0, { v: 0 }), B(900, 900, 200, 124, 'contenedorG', 236, 118, { v: 1 }), B(790, 990, 80, 70, 'caja', 46), B(860, 995, 70, 70, 'caja', 88),
    B(1170, 620, 124, 320, 'contenedorG', 118, 0, { v: 2 }), B(1170, 1180, 124, 320, 'contenedorG', 118, 0, { v: 1 }), B(1160, 250, 300, 124, 'contenedorG', 118, 0, { v: 0 }), B(1160, 1550, 300, 124, 'contenedorG', 118, 0, { v: 2 }), B(1060, 740, 80, 80, 'barril', 46), B(1060, 1060, 80, 80, 'barril', 46),
    B(1340, 900, 90, 200, 'cajonP', 60), B(1380, 520, 100, 90, 'cajonP', 60), B(1380, 1280, 100, 90, 'cajonP', 60), B(1290, 420, 80, 70, 'caja', 46), B(1290, 1380, 80, 70, 'caja', 46), B(400, 300, 130, 64, 'carretilla', 60), B(400, 1500, 130, 64, 'carretilla', 60), B(1010, 190, 60, 60, 'grua', 620), B(470, 1240, 70, 70, 'barril', 46), B(1420, 760, 44, 44, 'noray', 30), B(1420, 1040, 44, 44, 'noray', 30) ];
  const c = W / 2, centro = [B(c, H / 2, 160, 420, 'barcaza', 40), B(c, 850, 124, 240, 'contenedorG', 158, 40, { v: 1 }), B(c, 1050, 80, 80, 'caja', 96, 40), B(c, 420, 240, 150, 'puente', 14), B(c, 1380, 240, 150, 'puente', 14)];
  return { cajas: [...espejo(izq), ...centro], agua: [{ x: c, y: H / 2, w: 190, h: H }], extras: [{ x: c, y: 850, z: 158 }] };
}

// Puntos de munición y de potenciadores (también simétricos)
const MUNICION = espejo([{ x: 560, y: 260 }, { x: 560, y: 1540 }, { x: 1270, y: 900 + 260 }, { x: 1270, y: 900 - 260 }]).concat([{ x: W / 2, y: 700 }]);
const POTENCIADORES = espejo([{ x: 960, y: 560 }, { x: 960, y: 1240 }, { x: 1300, y: 900 }]).concat([{ x: W / 2, y: 1130 }, { x: W / 2, y: 460 }]);

const MAPAS = {
  bosque: { nombre: 'Bosque', crear: bosque, tema: { cielo: '#cfe6f2', cieloArriba: '#3f86c9', horizonte: '#dff0f5', montes: 0x5f8a66, suelo: '#5a9e4b', borde: 'bosque', nieblaCerca: 40, nieblaLejos: 230, sol: [0.6, 0.75, 0.35], luz: 0xfff3d6 } },
  laberinto: { nombre: 'Laberinto', crear: laberinto, tema: { cielo: '#e8dcff', cieloArriba: '#6a4fc9', horizonte: '#ffe3ee', montes: 0x8a7aae, suelo: '#c4b49c', borde: 'seto', nieblaCerca: 45, nieblaLejos: 240, sol: [0.45, 0.6, -0.5], luz: 0xffe7d0 } },
  castillo: { nombre: 'Castillo', crear: castillo, tema: { cielo: '#bcd9ef', cieloArriba: '#3f7cc4', horizonte: '#ffe6c0', montes: 0x7d7562, suelo: '#8db36a', borde: 'colina', nieblaCerca: 60, nieblaLejos: 280, sol: [0.75, 0.5, 0.3], luz: 0xffe0b0 } },
  polar: { nombre: 'Base polar', crear: polar, tema: { cielo: '#bcd2ee', cieloArriba: '#3a5fa8', horizonte: '#ffd9c4', montes: 0xb8c6dc, suelo: '#eaf2fc', nieblaCerca: 55, nieblaLejos: 240, sol: [0.6, 0.42, 0.35], luz: 0xffe2c8 } },
  puerto: { nombre: 'El puerto', crear: puerto, tema: { cielo: '#ffd0a8', cieloArriba: '#4a6ab8', horizonte: '#ffe2b8', montes: 0x7a7f94, suelo: '#8a8f98', nieblaCerca: 60, nieblaLejos: 260, sol: [-0.6, 0.5, 0.35], luz: 0xffdcb0 } },
  ruinas: { nombre: 'Ciudad en ruinas', crear: ruinas, tema: { cielo: '#c9b79f', cieloArriba: '#6f6a6a', horizonte: '#d8b48a', montes: 0x6a625c, suelo: '#7d7a76', borde: 'ciudad', nieblaCerca: 25, nieblaLejos: 150, sol: [0.7, 0.42, -0.35], luz: 0xffd6a0 } },
};

// Si un punto ha caído dentro de una pared, se mueve al hueco más cercano
function libres(puntos, cajas, ancho, alto, margen = 42) {
  const choca = (x, y) => x < 60 || y < 60 || x > ancho - 60 || y > alto - 60 || cajas.some((r) => r.t !== 'puente' && (r.z0 || 0) < 60 && Math.abs(x - r.x) < r.w / 2 + margen && Math.abs(y - r.y) < r.h / 2 + margen);
  return puntos.map((p) => {
    if (p.z || !choca(p.x, p.y)) return p;
    for (let d = 20; d < 320; d += 20) for (let k = 0; k < 16; k++) {
      // en espejo: los de la derecha buscan al revés, así los dos lados quedan iguales
      const s = p.x > ancho / 2 ? -1 : 1, x = p.x + Math.cos(k * Math.PI / 8) * d * s, y = p.y + Math.sin(k * Math.PI / 8) * d;
      if (!choca(x, y)) return { ...p, x: Math.round(x), y: Math.round(y) };
    }
    return null;
  }).filter(Boolean);
}

// El mapa se escala según los jugadores: con pocos, más pequeño (se encuentran antes)
function escalaPara(n) { return n <= 4 ? 0.85 : n <= 6 ? 0.92 : n <= 8 ? 1 : 1.12; }

function construirMapa(id, nJug = 8) {
  const def = MAPAS[id], e = escalaPara(nJug), d = def.crear();
  const rect = (r) => ({ ...r, x: Math.round(r.x * e), y: Math.round(r.y * e), w: Math.round(r.w * e), h: Math.round(r.h * e) });
  const esc = (p) => ({ ...p, x: Math.round(p.x * e), y: Math.round(p.y * e) });
  const cajas = [...d.cajas, ...espejo(salaBombas())].map(rect), sala = rect(SALA);
  return {
    id, semilla: id.length, suelos: [], nombre: def.nombre, ancho: Math.round(W * e), alto: Math.round(H * e), cajas, tema: def.tema, escala: e,
    escaleras: (d.escaleras || []).map(esc), agua: (d.agua || []).map(rect),
    bases: { rojo: esc(BASE.rojo), azul: esc(BASE.azul) },
    salas: { rojo: sala, azul: { ...sala, x: Math.round(W * e) - sala.x } },
    municion: libres(MUNICION.map(esc), cajas, W * e, H * e), potenciadores: libres([...POTENCIADORES, ...(d.extras || [])].map(esc), cajas, W * e, H * e),
  };
}

module.exports = { MAPAS, construirMapa, W, H, BASE };
