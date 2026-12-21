// ============================================================
//  server/modos/marioneta.js  —  LA MARIONETA
// ------------------------------------------------------------
//  Cada equipo mueve UNA marioneta de trapo vista de lado.
//  Cada jugador lleva una parte del cuerpo:
//    4 jugadores: brazo izq. · brazo der. · pierna izq. · pierna der.
//    3 jugadores: brazo izq. · brazo der. · las dos piernas
//    2 jugadores: los dos brazos · las dos piernas
//    1 jugador:   todo (para probar)
//
//  ANDAR: cada pierna da un PASO con su botón. Las piernas tienen
//  que turnarse: si la misma pierna da dos pasos seguidos, la
//  marioneta tropieza y se cae de morros.
//  BRAZOS: el joystick mueve la mano; AGARRAR coge lo que toque
//  (llave, palanca, bandeja, peldaño de escalera...).
//
//  Todos los equipos corren a la vez por el MISMO circuito, pero
//  cada equipo en su propio "mundo": las marionetas de los demás
//  se ven como fantasmas y no chocan. (Si chocaran, el primero que
//  llega a la escalera la taparía y nadie podría hacer misiones.)
//
//  FÍSICA: la hacemos nosotros con "Verlet" (puntos unidos por
//  palitos), que es lo que mejor queda para un muñeco de trapo
//  blandito. Cada punto recuerda dónde estaba en el paso anterior:
//  la diferencia es su velocidad.
// ============================================================

const PASO = 1 / 60;
const G = 0.5;            // gravedad (px por paso²)
const AMORT = 0.99;       // rozamiento del aire
const ITER = 8;           // veces que se ajustan los palitos en cada paso
const SUELO = 600;        // altura del suelo normal
const FONDO = 1150;       // si la marioneta cae más abajo: ¡al vacío!
const VEL_MAX = 28;

// ---------- el cuerpo ----------
// 0 cabeza · 1 cuello · 2 cadera · 3 codo izq · 4 mano izq · 5 codo der · 6 mano der
// 7 rodilla izq · 8 pie izq · 9 rodilla der · 10 pie der
const CAB = 0, CUE = 1, CAD = 2, MANO = { I: 4, D: 6 }, CODO = { I: 3, D: 5 }, PIE = { I: 8, D: 10 }, RODI = { I: 7, D: 9 };
const RADIOS = [24, 10, 12, 6, 8, 6, 8, 6, 9, 6, 9];
const PALOS = [[0, 1, 30], [1, 2, 48], [0, 2, 76], [1, 3, 32], [3, 4, 30], [1, 5, 32], [5, 6, 30],
  [2, 7, 32], [7, 8, 32], [2, 9, 32], [9, 10, 32]];
// posición de pie (respecto a la cadera)
const POSE = [[2, -78], [0, -48], [0, 0], [4, -18], [8, 10], [-4, -18], [-2, 10], [6, 30], [4, 58], [-2, 30], [-6, 58]];
const ALTURA_CADERA = 66;  // de pie, la cadera está a esto del suelo
const ALCANCE = 60;        // lo que llega la mano desde el hombro

const PARTES = ['bi', 'bd', 'pi', 'pd'];
// Cuánto sube la barra de equilibrio de la bandeja/cuchara con cada cosa (y cuánto baja sola)
const K_EQ = { acel: Number(process.env.K_ACEL) || 0.012, acelV: 0.006, vel: 0.003, mano: 0.006, bajaQuieto: 0.6, bajaAndando: Number(process.env.K_BAJA) || 0.25 };
const NOMBRE_PARTE = { bi: 'BRAZO IZQ.', bd: 'BRAZO DER.', pi: 'PIERNA IZQ.', pd: 'PIERNA DER.' };

// ============================================================
//  Circuitos: se construyen juntando "tramos"
// ============================================================
const CIRCUITOS = {
  patio: { nombre: 'El patio', tramos: ['inicio', 'llave', 'escalones', 'huevo', 'campana', 'palanca', 'meta'] },
  cocina: { nombre: 'La cocina', tramos: ['inicio', 'bandeja', 'escalones', 'palanca', 'plataformas', 'campana', 'meta'] },
  castillo: { nombre: 'El castillo', tramos: ['inicio', 'escalera', 'llave', 'plataformas', 'bandeja', 'campana', 'meta'] },
};
const NOMBRE_MISION = {
  llave: 'Abrir la puerta con la llave', palanca: 'Palanca con las DOS manos', escalera: 'Subir la escalera',
  bandeja: 'Llevar el vaso en la bandeja', huevo: 'Llevar el huevo en la cuchara', campana: 'Tocar la campana (¡saltad!)', plataformas: 'Cruzar las plataformas',
};

function construirCircuito(id) {
  const def = CIRCUITOS[id];
  const c = {
    id, nombre: def.nombre, suelo: [], peldanos: [], llaves: [], puertas: [], palancas: [], campanas: [],
    bandejas: [], mesas: [], plataformas: [], misiones: [], controles: [], decor: [], meta: null,
  };
  let x = 0;
  const suelo = (w, h = 0, tipo = 'tierra') => { c.suelo.push({ x, y: SUELO - h, w, h: 450 + h, tipo }); x += w; };
  const bloque = (bx, w, h, tipo = 'madera') => c.suelo.push({ x: bx, y: SUELO - h, w, h, tipo });
  const mision = (tipo, mx) => { c.misiones.push({ id: c.misiones.length, tipo, x: mx, nombre: NOMBRE_MISION[tipo] }); };
  // pared del principio
  c.suelo.push({ x: -60, y: SUELO - 900, w: 60, h: 1350, tipo: 'piedra' });
  for (const t of def.tramos) {
    const x0 = x;
    switch (t) {
      case 'inicio':
        suelo(480); c.inicio = { x: 200 }; c.decor.push({ tipo: 'salida', x: 330 });
        break;
      case 'escalones':
        suelo(140); suelo(90, 30); suelo(90, 60); suelo(220, 90); suelo(90, 60); suelo(90, 30); suelo(140);
        break;
      case 'llave':
        suelo(720);
        // la llave está en una repisa a la altura de las manos
        c.suelo.push({ x: x0 + 160, y: SUELO - 92, w: 40, h: 10, tipo: 'repisa' });
        c.decor.push({ tipo: 'poste', x: x0 + 180, y: SUELO - 82 });
        c.llaves.push({ x: x0 + 180, y: SUELO - 102 });
        c.puertas.push({ x: x0 + 540, y: SUELO - 330, w: 36, h: 330, tipo: 'puerta', mision: c.misiones.length,
          cerradura: { x: x0 + 540, y: SUELO - 110 } });
        mision('llave', x0 + 540);
        c.controles.push(x0 + 600);
        break;
      case 'palanca':
        suelo(660);
        c.palancas.push({ x: x0 + 220, y: SUELO - 70, largo: 55 });
        c.puertas.push({ x: x0 + 470, y: SUELO - 330, w: 36, h: 330, tipo: 'reja', mision: c.misiones.length });
        mision('palanca', x0 + 470);
        c.controles.push(x0 + 530);
        break;
      case 'escalera': {
        suelo(240);
        const pared = x;
        suelo(460, 230, 'piedra');
        for (let y = SUELO - 40; y > SUELO - 230; y -= 42) c.peldanos.push({ x: pared - 14, y });
        c.peldanos.push({ x: pared + 8, y: SUELO - 240 });  // agarradero arriba del todo
        c.decor.push({ tipo: 'escalera', x: pared - 14, y1: SUELO, y2: SUELO - 236 });
        suelo(90, 150, 'piedra'); suelo(90, 75, 'piedra');
        mision('escalera', pared + 60);
        c.misiones[c.misiones.length - 1].alto = SUELO - 230;
        c.controles.push(pared + 120);
        suelo(120);
        break;
      }
      case 'bandeja':
        // repisas a la altura de las manos: la marioneta pasa por debajo
        suelo(950);
        c.suelo.push({ x: x0 + 130, y: SUELO - 92, w: 80, h: 10, tipo: 'repisa' });
        c.mesas.push({ x: x0 + 130, y: SUELO - 92, w: 80, tipo: 'recoger' });
        c.bandejas.push({ tipo: 'bandeja', x: x0 + 170, y: SUELO - 92 - 7, entrega: { x: x0 + 740, w: 90, y: SUELO - 92 }, mision: c.misiones.length });
        bloque(x0 + 430, 80, 16, 'madera');                                  // un bache
        // la entrega es una ventanilla: hay que mantener la bandeja (con el vaso) dentro del recuadro
        c.mesas.push({ x: x0 + 740, y: SUELO - 92, w: 90, tipo: 'entregar' });
        mision('bandeja', x0 + 785);
        c.controles.push(x0 + 330);
        break;
      case 'huevo':
        // el huevo en la cuchara: con UNA mano, y hay que ir con mucho cuidado
        suelo(820);
        c.suelo.push({ x: x0 + 110, y: SUELO - 92, w: 70, h: 10, tipo: 'repisa' });
        c.mesas.push({ x: x0 + 110, y: SUELO - 92, w: 70, tipo: 'recoger' });
        c.bandejas.push({ tipo: 'huevo', x: x0 + 145, y: SUELO - 92 - 7, entrega: { x: x0 + 620, w: 90, y: SUELO - 92 }, mision: c.misiones.length });
        bloque(x0 + 360, 70, 14, 'madera');                                  // un bache pequeño
        c.mesas.push({ x: x0 + 620, y: SUELO - 92, w: 90, tipo: 'nido' });
        mision('huevo', x0 + 665);
        c.controles.push(x0 + 260);
        break;
      case 'campana':
        suelo(520);
        c.campanas.push({ x: x0 + 260, y: SUELO - 300, cuerda: 58, mision: c.misiones.length });
        c.decor.push({ tipo: 'horca', x: x0 + 260, y: SUELO - 300 });
        mision('campana', x0 + 260);
        break;
      case 'plataformas': {
        suelo(160);
        c.controles.push(x - 60);
        const borde = x;
        c.plataformas.push({ cx: borde + 140, y: SUELO, w: 170, h: 26, amp: 70, per: 5, fase: 0 });
        c.plataformas.push({ cx: borde + 420, y: SUELO, w: 170, h: 26, amp: 70, per: 5, fase: Math.PI });
        x += 560;                                                            // el foso (sin suelo)
        c.decor.push({ tipo: 'foso', x: borde, w: 560 });
        suelo(160);
        mision('plataformas', borde + 600);
        c.controles.push(borde + 640);
        break;
      }
      case 'meta':
        suelo(560);
        c.puertas.push({ x: x0 + 220, y: SUELO - 330, w: 30, h: 330, tipo: 'meta', mision: -1 });
        c.meta = { x: x0 + 300 };
        c.suelo.push({ x: x, y: SUELO - 900, w: 60, h: 1350, tipo: 'piedra' });
        x += 60;
        break;
      default: break;
    }
  }
  c.ancho = x;
  c.controles.sort((a, b) => a - b);
  return c;
}

// ============================================================
//  Ajustes del modo
// ============================================================
const EQUIPOS = [
  { id: 'rojo', nombre: 'Rojos', color: '#ff4d6d' },
  { id: 'azul', nombre: 'Azules', color: '#4cc9f0' },
  { id: 'verde', nombre: 'Verdes', color: '#80ed99' },
];

const info = {
  id: 'marioneta',
  nombre: 'La Marioneta',
  minJugadores: 1,
  botones: [{ id: 'a', texto: 'A' }, { id: 'b', texto: 'B' }, { id: 'c', texto: 'C' }, { id: 'd', texto: 'D' }],
  ajustes: [
    { clave: 'circuito', nombre: 'Circuito', tipo: 'opciones', defecto: 'patio',
      opciones: [{ v: 'patio', t: 'El patio (fácil)' }, { v: 'cocina', t: 'La cocina' }, { v: 'castillo', t: 'El castillo (difícil)' }, { v: 'azar', t: 'Al azar' }] },
    { clave: 'numEquipos', nombre: 'Equipos', tipo: 'opciones', defecto: 2,
      opciones: [{ v: 1, t: '1 (contra el reloj)' }, { v: 2, t: '2' }, { v: 3, t: '3' }] },
    { clave: 'rotar', nombre: 'Cambiar de extremidad', tipo: 'opciones', defecto: 0,
      opciones: [{ v: 0, t: 'Nunca' }, { v: 30, t: 'Cada 30 s' }, { v: 60, t: 'Cada 60 s' }] },
    { clave: 'duracion', nombre: 'Tiempo máximo', tipo: 'opciones', defecto: 600,
      opciones: [{ v: 300, t: '5 min' }, { v: 600, t: '10 min' }, { v: 900, t: '15 min' }] },
  ],
  equipos(ajustes) { return EQUIPOS.slice(0, ajustes.numEquipos || 2); },
};

// ============================================================
//  Utilidades
// ============================================================
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r0 = (v) => Math.round(v);
const punto = (x, y, r, fr = 0.3) => ({ x, y, px: x, py: y, r, fr, fijo: false, suelo: false, toca: false });

// Empuja el punto fuera del rectángulo. Si "friccion": frena el deslizamiento y arrastra (plataformas)
function chocarRect(p, R, friccion) {
  const cx = clamp(p.x, R.x, R.x + R.w), cy = clamp(p.y, R.y, R.y + R.h);
  let dx = p.x - cx, dy = p.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 > p.r * p.r) return false;
  let nx, ny, pen;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; pen = p.r - d;
  } else {
    // el centro está dentro: salimos por el lado más cercano
    const iz = p.x - R.x, de = R.x + R.w - p.x, ar = p.y - R.y, ab = R.y + R.h - p.y;
    const m = Math.min(iz, de, ar, ab);
    if (m === ar) { nx = 0; ny = -1; pen = ar + p.r; } else if (m === ab) { nx = 0; ny = 1; pen = ab + p.r; }
    else if (m === iz) { nx = -1; ny = 0; pen = iz + p.r; } else { nx = 1; ny = 0; pen = de + p.r; }
  }
  p.x += nx * pen; p.y += ny * pen;
  if (ny < -0.5) { p.suelo = true; p.sueloY = R.y; }
  p.toca = true;
  if (friccion) {
    let vx = p.x - p.px, vy = p.y - p.py;
    if (R.dx && ny < -0.5) vx -= R.dx;           // velocidad respecto a la plataforma
    const vn = vx * nx + vy * ny;
    const tx = vx - vn * nx, ty = vy - vn * ny;
    const f = p.fr;
    let nvx = tx * (1 - f) + Math.max(vn, 0) * nx, nvy = ty * (1 - f) + Math.max(vn, 0) * ny;
    if (R.dx && ny < -0.5) { nvx += R.dx; p.x += R.dx; }   // la plataforma te lleva
    p.px = p.x - nvx; p.py = p.y - nvy;
  }
  return true;
}

function integrar(p) {
  if (p.fijo) { p.px = p.x; p.py = p.y; return; }
  let vx = (p.x - p.px) * AMORT, vy = (p.y - p.py) * AMORT;
  const v = Math.hypot(vx, vy);
  if (v > VEL_MAX) { vx *= VEL_MAX / v; vy *= VEL_MAX / v; }
  p.px = p.x; p.py = p.y;
  p.x += vx; p.y += vy + G;
  p.sueloAntes = p.suelo; p.suelo = false; p.toca = false;
}

function palo(a, b, largo, rigidez = 1) {
  const ia = a.fijo ? 0 : 1, ib = b.fijo ? 0 : 1;
  if (ia + ib === 0) return;
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const dif = ((d - largo) / d) * rigidez / (ia + ib);
  a.x += dx * dif * ia; a.y += dy * dif * ia;
  b.x -= dx * dif * ib; b.y -= dy * dif * ib;
}

// ============================================================
//  El juego
// ============================================================
class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    let cid = ajustes.circuito || 'patio';
    if (!CIRCUITOS[cid]) cid = Object.keys(CIRCUITOS)[Math.floor(Math.random() * 3)];
    this.c = construirCircuito(cid);
    this.tiempo = 0;
    this.fase = 'cuenta';
    this.tFase = 0;
    this.eventos = [];
    this.jugadores = new Map();
    this.equipos = [];
    this.rotacion = 0;
    this.tRotar = ajustes.rotar || 0;
    this.plataformasAhora();
    const defs = info.equipos(ajustes);
    for (const d of defs) this.equipos.push(this.crearEquipo(d));
    jugadores.forEach((j) => this.anadirJugador(j, true));
    this.equipos = this.equipos.filter((e) => e.miembros.length > 0);
    if (!this.equipos.length) this.equipos.push(this.crearEquipo(defs[0]));
    this.equipos.forEach((e, i) => { e.carril = i; this.repartir(e); });
  }

  // ---------- equipos ----------
  crearEquipo(def) {
    const e = {
      id: def.id, nombre: def.nombre, color: def.color, miembros: [], grupos: [],
      pts: [], facing: 1, caido: 0, levantar: 1, tumbado: 0,
      piernas: { I: { paso: null }, D: { paso: null } }, ultimoPie: null, ultimoPasoT: -9,
      salto: { I: -9, D: -9 }, tSalto: 0,
      agarre: { I: null, D: null },
      misiones: this.c.misiones.map(() => false),
      control: this.c.inicio.x, fin: null, puestoFinal: 0,
      llaves: this.c.llaves.map((l) => ({ ...punto(l.x, l.y, 9, 0.6), spawn: { x: l.x, y: l.y }, usada: false, mano: null })),
      puertas: this.c.puertas.map(() => ({ prog: 0, abriendo: false })),
      palancas: this.c.palancas.map(() => ({ a: -1.1, hecha: false, avisoT: 0 })),
      campanas: this.c.campanas.map((cb) => ({ ...punto(cb.x, cb.y + cb.cuerda, 16, 0.2), hecha: false, golpeT: 0 })),
      bandejas: this.c.bandejas.map((b) => this.crearBandeja(b)),
      sueloPies: SUELO,
      stats: { vacios: 0 },
    };
    // (para probar un tramo concreto: arrancar el servidor con MARIONETA_X=2000)
    this.crearMarioneta(e, Number(process.env.MARIONETA_X) || this.c.inicio.x);
    return e;
  }

  // Bandeja con vaso o cuchara con huevo: se lleva con una mano y tiene una barra de EQUILIBRIO.
  //   equilibrio 0 = tranquilo · 1 = ¡se cae! (sube al andar rápido, saltar, tropezar, mover la mano...)
  //   En la bandeja, la otra mano puede SUJETAR EL VASO: se tambalea mucho menos.
  crearBandeja(b) {
    return {
      tipo: b.tipo || 'bandeja', x: b.x, y: b.y, mano: null, sujeta: null,
      equilibrio: 0, rota: 0, hecha: false, quieta: 0, aparcada: true, pvx: 0, pvy: 0, osc: 0,
    };
  }

  crearMarioneta(e, x) {
    const g = this.sueloEn(e, x, -9999);
    const hy = g - ALTURA_CADERA;
    e.pts = POSE.map(([dx, dy], i) => punto(x + dx, hy + dy, RADIOS[i], i === PIE.I || i === PIE.D ? 0.85 : 0.35));
    e.caido = 0; e.levantar = 1; e.tumbado = 0; e.facing = 1;
    e.piernas.I.paso = null; e.piernas.D.paso = null; e.ultimoPie = null;
    this.soltar(e, 'I'); this.soltar(e, 'D');
  }

  anadirJugador(datos, alEmpezar = false) {
    if (this.jugadores.has(datos.id)) return;
    let eq = this.equipos.find((e) => e.id === datos.equipo);
    if (!eq || (!alEmpezar && !eq.miembros.length)) {
      const vivos = this.equipos.filter((e) => alEmpezar || e.miembros.length);
      eq = vivos.reduce((m, e) => (!m || e.miembros.length < m.miembros.length ? e : m), null);
    }
    if (!eq) return;
    eq.miembros.push(datos.id);
    this.jugadores.set(datos.id, {
      id: datos.id, nombre: datos.nombre, equipo: eq.id,
      entrada: { x: 0, y: 0, a: false, b: false, c: false, d: false }, ant: {},
      stats: { pasos: 0, tropiezos: 0, saltos: 0, agarres: 0, rotos: 0, campanadas: 0, misiones: 0, escalones: 0 },
    });
    if (!alEmpezar) { this.repartir(eq); this.eventos.push({ t: 'reparto', eq: eq.id }); }
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    const eq = this.equipos.find((e) => e.id === j.equipo);
    this.jugadores.delete(id);
    if (eq) { eq.miembros = eq.miembros.filter((m) => m !== id); this.repartir(eq); this.eventos.push({ t: 'reparto', eq: eq.id }); }
  }

  // Reparte las extremidades según cuántos son (y la rotación)
  repartir(e) {
    const n = e.miembros.length;
    let grupos;
    if (n <= 1) grupos = [['bi', 'bd', 'pi', 'pd']];
    else if (n === 2) grupos = [['bi', 'bd'], ['pi', 'pd']];
    else if (n === 3) grupos = [['bi'], ['bd'], ['pi', 'pd']];
    else grupos = [['bi'], ['bd'], ['pi'], ['pd']];
    e.grupos = grupos.map((l) => ({ l, ids: [] }));
    e.miembros.forEach((id, i) => {
      const k = (i + this.rotacion) % e.grupos.length;
      e.grupos[k].ids.push(id);   // con 5 o más, dos jugadores comparten extremidad
    });
    for (const id of e.miembros) { const j = this.jugadores.get(id); if (j) j.ant = { a: true, b: true, c: true, d: true }; }
  }

  grupoDe(e, id) { return e.grupos.find((g) => g.ids.includes(id)) || null; }

  entrada(id, d) {
    const j = this.jugadores.get(id);
    if (j) j.entrada = d;
  }

  // ---------- el mundo de cada equipo ----------
  plataformasAhora() {
    this.plats = this.c.plataformas.map((p, i) => {
      const cx = p.cx + p.amp * Math.sin((2 * Math.PI * this.tiempo) / p.per + p.fase);
      const ant = this.plats ? this.plats[i].x + p.w / 2 : cx;
      return { x: cx - p.w / 2, y: p.y, w: p.w, h: p.h, dx: cx - ant, tipo: 'plataforma' };
    });
  }

  rects(e) {
    const r = this.c.suelo.concat(this.plats);
    this.c.puertas.forEach((p, i) => {
      const s = e.puertas[i];
      if (s.prog >= 1) return;
      r.push({ x: p.x, y: p.y - p.h * s.prog, w: p.w, h: p.h, tipo: p.tipo });
    });
    return r;
  }

  // Lo más alto que hay debajo de (x, y)
  sueloEn(e, x, desdeY) {
    let mejor = Infinity;
    const lista = e && e.pts ? this.rectsCache || this.rects(e) : this.c.suelo;
    for (const R of lista) {
      if (x < R.x || x > R.x + R.w) continue;
      if (R.y >= desdeY - 6 && R.y < mejor) mejor = R.y;
    }
    return mejor;
  }

  // ============================================================
  //  Un paso (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.tiempo += dt;
    this.tFase += dt;
    this.plataformasAhora();
    if (this.fase === 'cuenta' && this.tFase >= 3) { this.fase = 'carrera'; this.tFase = 0; this.eventos.push({ t: 'ya' }); }
    if (this.fase === 'carrera' && this.tRotar > 0) {
      this.tRotar -= dt;
      if (this.tRotar <= 0) {
        this.tRotar = this.ajustes.rotar; this.rotacion++;
        this.equipos.forEach((e) => this.repartir(e));
        this.eventos.push({ t: 'rotar' });
      }
    }
    for (const e of this.equipos) this.pasoEquipo(e, dt);
    // fin de la carrera
    if (this.fase === 'carrera' && this.equipos.some((e) => e.fin !== null)) {
      if (this.equipos.length > 1 && this.equipos.some((e) => e.fin === null)) { this.fase = 'ultimos'; this.tFase = 0; }
    }
  }

  pasoEquipo(e, dt) {
    this.rectsCache = this.rects(e);
    const R = this.rectsCache;
    const P = e.pts;
    const juega = this.fase !== 'cuenta' && e.fin === null;

    if (e.caido > 0) { e.caido -= dt; if (e.caido <= 0) { e.levantar = 0; this.eventos.push({ t: 'levanta', eq: e.id }); } }
    else e.levantar = Math.min(1, e.levantar + dt * 1.6);
    e.tSalto = Math.max(0, e.tSalto - dt);

    for (const p of P) integrar(p);

    // ----- mandos de los jugadores -----
    const manos = { I: null, D: null };   // joystick de cada brazo
    if (juega) {
      for (const g of e.grupos) {
        const activos = g.ids.map((id) => this.jugadores.get(id)).filter(Boolean);
        // joystick del grupo = media de los que lo mueven
        let jx = 0, jy = 0, n = 0;
        for (const j of activos) { const m = Math.hypot(j.entrada.x, j.entrada.y); if (m > 0.15) { jx += j.entrada.x; jy += j.entrada.y; n++; } }
        const joy = n ? { x: jx / n, y: jy / n } : null;
        if (g.l.includes('bi')) manos.I = joy;
        if (g.l.includes('bd')) manos.D = joy;
        for (const j of activos) this.botones(e, g, j);
      }
    }
    for (const j of e.miembros.map((id) => this.jugadores.get(id)).filter(Boolean)) j.ant = { ...j.entrada };

    // ----- ayuda para estar de pie (los "hilos" de la marioneta) -----
    const cad = P[CAD], cue = P[CUE], cab = P[CAB];
    const gCad = this.sueloEn(e, cad.x, cad.y);
    const gPies = Math.min(P[PIE.I].suelo || P[PIE.I].sueloAntes ? P[PIE.I].sueloY ?? gCad : Infinity,
      P[PIE.D].suelo || P[PIE.D].sueloAntes ? P[PIE.D].sueloY ?? gCad : Infinity);
    const g = Math.min(gCad, gPies);
    const apoyado = g - cad.y < 100;
    e.apoyado = apoyado;
    const colgado = (e.agarre.I && e.agarre.I.ancla) || (e.agarre.D && e.agarre.D.ancla);
    const k = e.caido > 0 ? 0 : e.levantar;
    if (k > 0) {
      // erguido: cuello encima de la cadera y cabeza encima del cuello
      const andando = e.piernas.I.paso || e.piernas.D.paso;
      const inclina = andando ? e.facing * 6 : 0;
      cue.x += (cad.x + inclina - cue.x) * 0.3 * k;
      cue.y += (cad.y - 48 - cue.y) * 0.3 * k;
      cab.x += (cue.x + e.facing * 3 - cab.x) * 0.3 * k;
      cab.y += (cue.y - 30 - cab.y) * 0.3 * k;
      if (apoyado && !colgado && e.tSalto <= 0) {
        const objetivo = g - ALTURA_CADERA;
        if (cad.y > objetivo - 2) {
          const suave = e.bandejas.some((b) => b.mano) ? 0.1 : 0.25;   // con la bandeja, sin tirones
          const d = (objetivo - cad.y) * suave * k;
          cad.y += d; cue.y += d;
        }
        // quieto: la cadera se queda encima de los pies (los pies no resbalan)
        if (!e.piernas.I.paso && !e.piernas.D.paso && P[PIE.I].sueloAntes && P[PIE.D].sueloAntes) {
          const mx = (P[PIE.I].x + P[PIE.D].x) / 2 + e.facing * 3;
          cad.x += (mx - cad.x) * 0.15 * k;
        }
        // amortiguar el rebote vertical y frenar al estar de pie
        for (const p of [cad, cue, cab]) {
          p.py = p.y - (p.y - p.py) * 0.6;
          if (!e.piernas.I.paso && !e.piernas.D.paso) p.px = p.x - (p.x - p.px) * 0.7;
        }
      }
    }

    // ----- piernas -----
    for (const lado of ['I', 'D']) {
      const pie = P[PIE[lado]], rod = P[RODI[lado]];
      const L = e.piernas[lado];
      if (colgado || !apoyado || e.tSalto > 0 || k <= 0) L.planta = null;
      if (L.paso) {
        const s = L.paso;
        s.t += dt;
        const prog = Math.min(1, s.t / s.dur);
        const tx = s.x0 + (s.xf - s.x0) * prog;
        const gy = Math.min(this.sueloEn(e, s.xf, cad.y), this.sueloEn(e, tx, cad.y), this.sueloEn(e, s.x0, cad.y));
        const ty = Math.min(gy, SUELO + 200) - 9 - s.alto * Math.sin(Math.PI * prog);
        pie.x += (tx - pie.x) * 0.45; pie.y += (ty - pie.y) * 0.45;
        if (k > 0 && (apoyado || colgado)) {
          // la pierna empuja el cuerpo: lleva su velocidad hacia la del paso
          // velocidad suave: acelera y frena (con la bandeja, más despacio)
          const conBandeja = e.bandejas.some((b) => b.mano);
          const vObj = s.dir * 5.2 * k * Math.sin(Math.PI * Math.min(1, prog * 1.15)) * (conBandeja ? 0.6 : 1);
          for (const p of [cad, cue, cab]) {
            const vx = p.x - p.px;
            p.px = p.x - (vx + (vObj - vx) * 0.35);
          }
          if (colgado) for (const p of [cad, cue]) p.py = p.y + 3.2;   // trepando con los pies (velocidad hacia arriba)
        }
        L.planta = null;
        if (prog >= 1) L.paso = null;
      } else if (k > 0 && apoyado && !colgado && e.tSalto <= 0) {
        // pie de apoyo: debajo de la cadera
        const ox = lado === 'I' ? 8 : -8;
        const fx = cad.x + ox * e.facing;
        const gy = this.sueloEn(e, fx, cad.y);
        // el pie no se arrastra: se queda "plantado" donde pisó
        if (gy - cad.y < 110) {
          if (Math.abs(fx - pie.x) > 40) { pie.x += (fx - pie.x) * 0.12 * k; L.planta = null; }
          else if (pie.sueloAntes && k > 0.6 && !colgado) {
            if (!L.planta) L.planta = { x: pie.x, y: pie.y };
          } else L.planta = null;
          if (!L.planta) pie.y += (gy - 9 - pie.y) * 0.12 * k;
        } else L.planta = null;
      }
      if (k > 0) {
        // rodilla doblada hacia delante (donde tocaría con piernas de 32+32)
        const dx = pie.x - cad.x, dy = pie.y - cad.y, d = Math.hypot(dx, dy) || 1;
        const h = Math.sqrt(Math.max(0, 32 * 32 - (d / 2) * (d / 2)));
        let nx = -dy / d, ny = dx / d;
        if (nx * e.facing < 0) { nx = -nx; ny = -ny; }
        const mx = cad.x + dx / 2 + nx * h, my = cad.y + dy / 2 + ny * h;
        rod.x += (mx - rod.x) * 0.2 * k; rod.y += (my - rod.y) * 0.2 * k;
      }
    }

    // ----- brazos -----
    for (const lado of ['I', 'D']) {
      const mano = P[MANO[lado]], codo = P[CODO[lado]];
      const joy = manos[lado];
      const ag = e.agarre[lado];
      if (joy) {
        const sep = (manos.I && manos.D && this.mismoGrupo(e, 'bi', 'bd')) ? (lado === 'I' ? 16 : -16) * e.facing : 0;
        const m = Math.min(1, Math.hypot(joy.x, joy.y));
        const ang = Math.atan2(joy.y, joy.x);
        const tx = cue.x + Math.cos(ang) * m * ALCANCE + sep, ty = cue.y + Math.sin(ang) * m * ALCANCE;
        if (ag && (ag.ancla || ag.palanca !== undefined)) {
          // la mano está sujeta: tirar mueve EL CUERPO (así se trepa)
          let dx = tx - mano.x, dy = ty - mano.y;
          const d = Math.hypot(dx, dy);
          if (d > 40) { dx *= 40 / d; dy *= 40 / d; }
          if (ag.ancla && d > 3) {
            // fuerza casi constante (si no, cuesta subir el último tramo)
            const f = Math.min(5, 1.5 + d * 0.1) / Math.min(d, 40);
            cue.x -= dx * f; cue.y -= dy * f; cad.x -= dx * f * 0.55; cad.y -= dy * f * 0.55;
            for (const p of [cue, cad, cab]) { p.py = p.y - (p.y - p.py) * 0.8; p.px = p.x - (p.x - p.px) * 0.9; }
          }
        } else {
          // con la bandeja las manos se mueven más despacio (si no, el vaso sale volando)
          const conB = ag && (ag.bandeja !== undefined || ag.sujeta !== undefined);
          if (conB) {
            // la mano lleva la velocidad del cuerpo (sin balancearse por su cuenta)
            mano.x = mano.px + (cue.x - cue.px); mano.y = mano.py + (cue.y - cue.py);
          }
          const kM = conB ? 0.12 : 0.3;
          mano.x += (tx - mano.x) * kM; mano.y += (ty - mano.y) * kM;
          const ex = (cue.x + mano.x) / 2, ey = (cue.y + mano.y) / 2 + 8;
          codo.x += (ex - codo.x) * 0.15; codo.y += (ey - codo.y) * 0.15;
        }
      }
    }

    // ----- manos sujetas a algo fijo -----
    this.fijarManos(e);

    // ----- palitos y choques -----
    for (let it = 0; it < ITER; it++) {
      for (const [a, b, l] of PALOS) palo(P[a], P[b], l, a === 0 && b === 2 ? 0.25 : 1);
      this.fijarManos(e);
      const ult = it === ITER - 1;
      for (const p of P) if (!p.fijo) for (const r of R) chocarRect(p, r, ult);
    }
    for (const p of P) p.fijo = false;

    // caída: el cuerpo muy inclinado mucho rato
    const inc = Math.abs(Math.atan2(cue.x - cad.x, cad.y - cue.y));
    if (e.caido <= 0 && !colgado && inc > 1.1) { e.tumbado += dt; if (e.tumbado > 0.5) this.caer(e, 1.0, null); } else e.tumbado = 0;

    // ----- objetos -----
    this.pasoObjetos(e, dt, R, juega);

    // ----- al vacío -----
    if (cad.y > FONDO) {
      e.stats.vacios++;
      this.eventos.push({ t: 'vacio', eq: e.id, x: r0(cad.x) });
      const cp = this.c.controles.filter((x) => x <= cad.x + 100).pop() ?? this.c.inicio.x;
      this.crearMarioneta(e, Math.max(cp, e.control));
      this.reiniciarObjetosSueltos(e);
    }

    // ----- misiones que dependen de dónde estás -----
    this.c.misiones.forEach((m, i) => {
      if (e.misiones[i]) return;
      if (m.tipo === 'escalera' && cad.x > m.x && cad.y < m.alto - 20 && apoyado) this.completar(e, i);
      if (m.tipo === 'plataformas' && cad.x > m.x && apoyado && cad.y < SUELO) this.completar(e, i);
    });
    // la puerta de la meta se abre cuando están todas
    const iMeta = this.c.puertas.findIndex((p) => p.tipo === 'meta');
    if (iMeta >= 0 && !e.puertas[iMeta].abriendo && e.misiones.every(Boolean)) {
      e.puertas[iMeta].abriendo = true; this.eventos.push({ t: 'puerta', eq: e.id, x: this.c.puertas[iMeta].x, meta: true });
    }
    for (const pu of e.puertas) if (pu.abriendo) pu.prog = Math.min(1, pu.prog + dt * 0.9);
    if (e.fin === null && cad.x > this.c.meta.x && e.misiones.every(Boolean)) {
      e.fin = this.tiempo;
      e.puestoFinal = this.equipos.filter((o) => o.fin !== null).length;
      this.eventos.push({ t: 'meta', eq: e.id, puesto: e.puestoFinal, tiempo: Math.round(this.tiempo) });
    }
  }

  mismoGrupo(e, a, b) { return e.grupos.some((g) => g.l.includes(a) && g.l.includes(b)); }

  // ---------- botones ----------
  botones(e, g, j) {
    const en = j.entrada, ant = j.ant || {};
    const pulsa = (b) => en[b] && !ant[b];
    const l = g.l;
    const brazos = l.filter((x) => x[0] === 'b'), piernas = l.filter((x) => x[0] === 'p');
    const lado = (p) => (p[1] === 'i' ? 'I' : 'D');
    // En el móvil el botón A está a la DERECHA y el B a su izquierda:
    // por eso A = lado derecho y B = lado izquierdo (así cada botón está en su lado).
    if (l.length === 4) {
      if (pulsa('a')) this.paso(e, 'D', j);
      if (pulsa('b')) this.paso(e, 'I', j);
      if (pulsa('c')) { if (e.agarre.I || e.agarre.D) { this.soltar(e, 'I'); this.soltar(e, 'D'); } else { this.agarrar(e, 'I', j); this.agarrar(e, 'D', j); } }
      if (pulsa('d')) this.saltar(e, j);
    } else if (brazos.length === 2) {
      if (pulsa('a')) this.alternarAgarre(e, 'D', j);
      if (pulsa('b')) this.alternarAgarre(e, 'I', j);
    } else if (brazos.length === 1) {
      if (pulsa('a')) this.alternarAgarre(e, lado(brazos[0]), j);
    } else if (piernas.length === 2) {
      if (pulsa('a')) this.paso(e, 'D', j);
      if (pulsa('b')) this.paso(e, 'I', j);
      if (pulsa('c')) this.saltar(e, j);
    } else if (piernas.length === 1) {
      const ld = lado(piernas[0]);
      if (pulsa('a')) this.paso(e, ld, j);
      if (pulsa('b')) {
        // las dos piernas tienen que saltar a la vez
        e.salto[ld] = this.tiempo;
        const otro = ld === 'I' ? 'D' : 'I';
        if (this.tiempo - e.salto[otro] < 0.45) this.saltar(e, j);
        else this.eventos.push({ t: 'quiereSaltar', eq: e.id, lado: ld });
      }
    }
  }

  paso(e, lado, j) {
    if (e.caido > 0) return;
    const L = e.piernas[lado];
    if (L.paso) return;
    const jx = j.entrada.x, jy = j.entrada.y;
    const dir = Math.abs(jx) > 0.4 ? Math.sign(jx) : e.facing;
    // ¡la misma pierna dos veces seguidas = tropezón!
    if (e.ultimoPie === lado && this.tiempo - e.ultimoPasoT < 1.6 && e.apoyado) {
      j.stats.tropiezos++;
      this.caer(e, 1.5, dir);
      this.eventos.push({ t: 'tropiezo', eq: e.id, id: j.id, x: r0(e.pts[CAB].x), y: r0(e.pts[CAB].y) });
      e.ultimoPie = null;
      return;
    }
    e.facing = dir;
    const pie = e.pts[PIE[lado]];
    L.paso = { t: 0, dur: 0.26, dir, x0: pie.x, xf: e.pts[CAD].x + dir * 52, alto: jy < -0.45 ? 72 : 30 };
    e.ultimoPie = lado; e.ultimoPasoT = this.tiempo;
    j.stats.pasos++;
    if (jy < -0.45) j.stats.escalones++;
    this.eventos.push({ t: 'paso', eq: e.id, lado });
  }

  saltar(e, j) {
    if (e.caido > 0 || !e.apoyado || e.tSalto > 0) return;
    this.soltar(e, 'I', true); this.soltar(e, 'D', true);
    e.piernas.I.planta = null; e.piernas.D.planta = null;
    for (const p of e.pts) { p.py = p.y + 12; p.px = p.x - (p.x - p.px) - e.facing * 1.5; }
    e.tSalto = 0.5;
    e.salto.I = -9; e.salto.D = -9;
    for (const id of e.miembros) { const o = this.jugadores.get(id); if (o && this.grupoDe(e, id)?.l.some((x) => x[0] === 'p')) o.stats.saltos++; }
    if (!e.grupos.some((g) => g.l.some((x) => x[0] === 'p') && g.ids.includes(j.id))) j.stats.saltos++;
    this.eventos.push({ t: 'salto', eq: e.id });
  }

  caer(e, seg, dir) {
    e.caido = seg; e.levantar = 0;
    e.piernas.I.paso = null; e.piernas.D.paso = null; e.piernas.I.planta = null; e.piernas.D.planta = null;
    if (dir) { e.pts[CAB].px -= dir * 7; e.pts[CUE].px -= dir * 4; }
    this.soltar(e, 'I', true); this.soltar(e, 'D', true);
    this.eventos.push({ t: 'cae', eq: e.id });
  }

  // ---------- agarrar ----------
  alternarAgarre(e, lado, j) {
    if (e.agarre[lado]) this.soltar(e, lado);
    else this.agarrar(e, lado, j);
  }

  agarrar(e, lado, j) {
    const mano = e.pts[MANO[lado]];
    const cerca = (x, y, r = 34) => Math.hypot(mano.x - x, mano.y - y) < r;
    let ag = null;
    // llaves
    e.llaves.forEach((l, i) => { if (!ag && !l.usada && !l.mano && cerca(l.x, l.y)) { ag = { llave: i }; l.mano = lado; } });
    // bandeja / cuchara: la coge una mano; en la bandeja, la otra mano puede sujetar el vaso
    e.bandejas.forEach((b, i) => {
      if (ag || b.hecha || b.rota) return;
      if (!b.mano && cerca(b.x, b.y, 42)) {
        ag = { bandeja: i }; b.mano = lado;
        // la mano va a la bandeja (y no al revés: así no se da un tirón)
        mano.x = b.x; mano.y = b.y + 6; mano.px = mano.x; mano.py = mano.y;
      } else if (b.mano && b.mano !== lado && b.tipo === 'bandeja' && !b.sujeta && cerca(b.x, b.y - 22, 46)) {
        ag = { sujeta: i }; b.sujeta = lado;
      }
    });
    // palancas
    this.c.palancas.forEach((pc, i) => {
      if (ag) return;
      const s = e.palancas[i];
      const hx = pc.x + Math.sin(s.a) * pc.largo, hy = pc.y - Math.cos(s.a) * pc.largo;
      if (cerca(hx, hy, 38)) ag = { palanca: i };
    });
    // peldaños de escalera
    if (!ag) {
      let mejor = null, dm = 34;
      for (const p of this.c.peldanos) { const d = Math.hypot(mano.x - p.x, mano.y - p.y); if (d < dm) { dm = d; mejor = p; } }
      if (mejor) ag = { ancla: { x: mejor.x, y: mejor.y } };
    }
    if (ag) {
      e.agarre[lado] = ag;
      if (j) j.stats.agarres++;
      this.eventos.push({ t: 'agarra', eq: e.id, lado });
    } else this.eventos.push({ t: 'nada', eq: e.id, lado });
  }

  soltar(e, lado, sinSonido = false) {
    const ag = e.agarre[lado];
    if (!ag) return;
    if (ag.llave !== undefined) {
      const l = e.llaves[ag.llave]; l.mano = null;
      const m = e.pts[MANO[lado]]; l.px = l.x - (m.x - m.px); l.py = l.y - (m.y - m.py);
    }
    if (ag.bandeja !== undefined) {
      // soltar la bandeja: si está en su sitio cuenta como entregada; si no, ¡se cae!
      const b = e.bandejas[ag.bandeja];
      b.mano = null;
      if (b.sujeta) { e.agarre[b.sujeta] = null; b.sujeta = null; }
      if (!b.hecha && !b.aparcada) {
        if (this.enEntrega(b, this.c.bandejas[ag.bandeja])) this.entregar(e, b, ag.bandeja);
        else { e.agarre[lado] = null; this.romper(e, b); }
      }
    }
    if (ag.sujeta !== undefined) e.bandejas[ag.sujeta].sujeta = null;
    e.agarre[lado] = null;
    if (!sinSonido) this.eventos.push({ t: 'suelta', eq: e.id, lado });
  }

  // Las manos agarradas a algo que no se mueve quedan clavadas ahí (y los pies plantados)
  fijarManos(e) {
    if (e.caido <= 0) {
      for (const lado of ['I', 'D']) {
        const pl = e.piernas[lado].planta;
        if (pl) { const p = e.pts[PIE[lado]]; p.x = pl.x; p.y = pl.y; p.fijo = true; p.suelo = true; }
      }
    }
    for (const lado of ['I', 'D']) {
      const ag = e.agarre[lado];
      if (!ag) continue;
      const m = e.pts[MANO[lado]];
      if (ag.ancla) { m.x = ag.ancla.x; m.y = ag.ancla.y; m.fijo = true; }
      if (ag.sujeta !== undefined) {
        // la mano que sujeta el vaso va pegada a él
        const b = e.bandejas[ag.sujeta];
        m.x = b.x + 4; m.y = b.y - 22;
      }
      if (ag.palanca !== undefined) {
        const pc = this.c.palancas[ag.palanca], s = e.palancas[ag.palanca];
        m.x = pc.x + Math.sin(s.a) * pc.largo; m.y = pc.y - Math.cos(s.a) * pc.largo; m.fijo = true;
      }
    }
  }

  // ---------- objetos de las misiones ----------
  pasoObjetos(e, dt, R, juega) {
    const P = e.pts;
    // llaves
    e.llaves.forEach((l, i) => {
      if (l.usada) return;
      if (l.mano) { const m = P[MANO[l.mano]]; l.px = l.x; l.py = l.y; l.x = m.x; l.y = m.y + 8; }
      else { integrar(l); for (let it = 0; it < 3; it++) for (const r of R) chocarRect(l, r, it === 2); }
      if (l.y > FONDO) { Object.assign(l, punto(l.spawn.x, l.spawn.y, 9, 0.6), { spawn: l.spawn, usada: false, mano: null }); }
      // ¿la llave toca la cerradura?
      this.c.puertas.forEach((pu, k) => {
        if (pu.tipo !== 'puerta' || e.puertas[k].abriendo) return;
        if (Math.hypot(l.x - pu.cerradura.x, l.y - pu.cerradura.y) < 42) {
          l.usada = true;
          if (l.mano) { e.agarre[l.mano] = null; l.mano = null; }
          e.puertas[k].abriendo = true;
          this.eventos.push({ t: 'puerta', eq: e.id, x: pu.x });
          this.completar(e, pu.mision, ['bi', 'bd']);
        }
      });
    });
    // palancas: solo se mueven con DOS manos
    e.palancas.forEach((s, i) => {
      if (s.hecha) return;
      const lados = ['I', 'D'].filter((ld) => e.agarre[ld] && e.agarre[ld].palanca === i);
      if (!lados.length) { s.a = Math.max(-1.1, s.a - dt * 0.8); return; }   // vuelve sola hacia atrás
      let tiro = 0;
      for (const ld of lados) {
        const g = e.grupos.find((gr) => gr.l.includes(ld === 'I' ? 'bi' : 'bd'));
        const js = g ? g.ids.map((id) => this.jugadores.get(id)).filter(Boolean) : [];
        for (const j of js) tiro += j.entrada.x * e.facing / js.length;
      }
      if (lados.length === 2) s.a = clamp(s.a + tiro * dt * 0.9, -1.1, 1.1);
      else if (Math.abs(tiro) > 0.5 && this.tiempo - s.avisoT > 2.5) { s.avisoT = this.tiempo; this.eventos.push({ t: 'pesada', eq: e.id }); }
      if (s.a >= 1.0) {
        s.hecha = true;
        const k = this.c.puertas.findIndex((p) => p.tipo === 'reja' && p.mision === this.misionDe('palanca', i));
        if (k >= 0) { e.puertas[k].abriendo = true; this.eventos.push({ t: 'puerta', eq: e.id, x: this.c.puertas[k].x }); }
        this.soltar(e, 'I', true); this.soltar(e, 'D', true);
        this.completar(e, this.misionDe('palanca', i), ['bi', 'bd']);
      }
    });
    // campanas: péndulo; se tocan con la mano rápida
    e.campanas.forEach((cb, i) => {
      const def = this.c.campanas[i];
      integrar(cb);
      const ancla = { x: def.x, y: def.y, fijo: true };
      for (let it = 0; it < 3; it++) palo(ancla, cb, def.cuerda);
      cb.golpeT = Math.max(0, cb.golpeT - dt);
      for (const lado of ['I', 'D']) {
        const m = P[MANO[lado]];
        const vel = Math.hypot(m.x - m.px, m.y - m.py);
        if (Math.hypot(m.x - cb.x, m.y - cb.y) < 30 && vel > 2.5 && cb.golpeT <= 0) {
          cb.golpeT = 0.5;
          cb.px -= (m.x - m.px) * 0.8;
          const g = e.grupos.find((gr) => gr.l.includes(lado === 'I' ? 'bi' : 'bd'));
          for (const id of g ? g.ids : []) { const j = this.jugadores.get(id); if (j) j.stats.campanadas++; }
          this.eventos.push({ t: 'campana', eq: e.id, x: r0(cb.x), y: r0(cb.y) });
          if (!cb.hecha) { cb.hecha = true; this.completar(e, def.mision, ['bi', 'bd', 'pi', 'pd']); }
        }
      }
    });
    // bandejas con vaso
    e.bandejas.forEach((b, i) => this.pasoBandeja(e, b, i, dt));
  }

  misionDe(tipo, n) {
    let c = -1;
    for (const m of this.c.misiones) if (m.tipo === tipo && ++c === n) return m.id;
    return -1;
  }

  pasoBandeja(e, b, i, dt) {
    const def = this.c.bandejas[i];
    if (b.hecha) return;
    if (b.rota > 0) {
      b.rota -= dt;
      if (b.rota <= 0) Object.assign(b, this.crearBandeja(def));
      return;
    }
    if (!b.mano) return;                      // en su repisa, esperando
    const P = e.pts;
    const mano = P[MANO[b.mano]], cad = P[CAD];
    b.aparcada = false;
    b.x = mano.x; b.y = mano.y - 6;
    // ¿cuánto se zarandea? aceleraciones del cuerpo, velocidad, y la mano moviéndose
    const vx = cad.x - cad.px, vy = cad.y - cad.py;
    const ax = vx - b.pvx, ay = vy - b.pvy;
    b.pvx = vx; b.pvy = vy;
    const vMano = Math.hypot(mano.x - mano.px - vx, mano.y - mano.py - vy);
    const sens = b.tipo === 'huevo' ? 1.35 : 1;           // el huevo es más delicado
    const calma = b.sujeta ? 0.4 : 1;                    // sujetar el vaso ayuda mucho
    let sube = (Math.abs(ax) * K_EQ.acel + Math.abs(ay) * K_EQ.acelV + Math.max(0, Math.abs(vx) - 2.2) * K_EQ.vel + Math.max(0, vMano - 1.2) * K_EQ.mano) * sens * calma;
    if (e.tSalto > 0.45) sube += 0.25 * calma;            // al saltar, de golpe
    b.equilibrio += sube;
    const quieto = Math.abs(vx) < 0.6 && !e.piernas.I.paso && !e.piernas.D.paso;
    b.equilibrio = Math.max(0, b.equilibrio - dt * (quieto ? K_EQ.bajaQuieto : K_EQ.bajaAndando) * (b.sujeta ? 1.6 : 1));
    b.osc += dt * (4 + b.equilibrio * 10);                // el vaso se balancea más rápido cuanto peor va
    if (e.caido > 0 || b.equilibrio >= 1) { this.romper(e, b); return; }
    // ¿entregada? dentro del recuadro un segundo
    if (this.enEntrega(b, def)) b.quieta += dt; else b.quieta = 0;
    if (b.quieta > 1) this.entregar(e, b, i);
  }

  enEntrega(b, def) {
    const en = def.entrega;
    return b.x > en.x && b.x < en.x + en.w && b.y > en.y - 90 && b.y < en.y + 15;
  }

  entregar(e, b, i) {
    b.hecha = true;
    for (const l of [b.mano, b.sujeta]) if (l) e.agarre[l] = null;
    b.mano = null; b.sujeta = null;
    this.completar(e, this.c.bandejas[i].mision, ['bi', 'bd']);
  }

  romper(e, b) {
    for (const l of [b.mano, b.sujeta]) if (l && e.agarre[l]) e.agarre[l] = null;
    b.mano = null; b.sujeta = null;
    b.rota = 1.3;
    for (const id of e.grupos.filter((g) => g.l.some((x) => x[0] === 'b')).flatMap((g) => g.ids)) {
      const j = this.jugadores.get(id); if (j) j.stats.rotos++;
    }
    this.eventos.push({ t: b.tipo === 'huevo' ? 'huevoRoto' : 'vasoRoto', eq: e.id, x: r0(b.x), y: r0(b.y) });
  }

  reiniciarObjetosSueltos(e) {
    e.llaves.forEach((l) => { if (!l.usada) Object.assign(l, punto(l.spawn.x, l.spawn.y, 9, 0.6), { spawn: l.spawn, usada: false, mano: null }); });
    e.bandejas.forEach((b, i) => { if (!b.hecha) Object.assign(b, this.crearBandeja(this.c.bandejas[i])); });
  }

  completar(e, i, partes = PARTES) {
    if (i < 0 || e.misiones[i]) return;
    e.misiones[i] = true;
    e.control = Math.max(e.control, this.c.misiones[i].x + 40);
    for (const g of e.grupos) if (g.l.some((l) => partes.includes(l))) for (const id of g.ids) { const j = this.jugadores.get(id); if (j) j.stats.misiones++; }
    this.eventos.push({ t: 'mision', eq: e.id, i, nombre: this.c.misiones[i].nombre });
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    const c = this.c;
    return {
      modo: 'marioneta', botones: info.botones, reglas: {}, mapa: { ancho: c.ancho, alto: 1000 },
      circuito: {
        id: c.id, nombre: c.nombre, ancho: c.ancho, suelo: c.suelo, peldanos: c.peldanos, puertas: c.puertas, palancas: c.palancas,
        campanas: c.campanas, mesas: c.mesas, bandejas: c.bandejas.map((b) => ({ tipo: b.tipo, entrega: b.entrega })), plataformas: c.plataformas,
        misiones: c.misiones, decor: c.decor, meta: c.meta, inicio: c.inicio, sueloY: SUELO, llaves: c.llaves,
      },
      palos: PALOS, radios: RADIOS, nombrePartes: NOMBRE_PARTE,
    };
  }

  estado() {
    const restante = Math.max(0, this.ajustes.duracion - this.tiempo);
    const fl = (pts) => pts.flatMap((p) => [r0(p.x), r0(p.y)]);
    return {
      t: Date.now(), tj: Math.round(this.tiempo * 1000) / 1000,
      tiempo: this.fase === 'ultimos' ? Math.ceil(Math.max(0, 45 - this.tFase)) : Math.ceil(restante),
      j: [], f: this.fase, tf: Math.round(this.tFase * 10) / 10, rt: this.tRotar > 0 ? Math.ceil(this.tRotar) : null,
      eq: this.equipos.map((e) => ({
        id: e.id, p: fl(e.pts), cai: e.caido > 0 ? 1 : 0, fa: e.facing,
        ag: [e.agarre.I ? 1 : 0, e.agarre.D ? 1 : 0],
        gr: e.grupos.map((g) => ({ l: g.l, ids: g.ids })),
        mi: e.misiones.map((m) => (m ? 1 : 0)), fin: e.fin !== null ? Math.round(e.fin) : null, pu: e.puestoFinal,
        ll: e.llaves.map((l) => [r0(l.x), r0(l.y), l.usada ? 1 : 0]),
        po: e.puertas.map((p) => Math.round(p.prog * 100) / 100),
        pa: e.palancas.map((p) => Math.round(p.a * 100) / 100),
        ca: e.campanas.map((c) => [r0(c.x), r0(c.y), c.hecha ? 1 : 0]),
        // bandejas/cucharas: [x, y, equilibrio, balanceo, hecha, rota, llevada, sujeta]
        ba: e.bandejas.map((b) => [r0(b.x), r0(b.y), Math.round(b.equilibrio * 100) / 100, Math.round(b.osc * 100) / 100,
          b.hecha ? 1 : 0, b.rota > 0 ? 1 : 0, b.mano ? 1 : 0, b.sujeta ? 1 : 0]),
        ul: e.ultimoPie,
      })),
    };
  }

  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }

  terminado() {
    if (this.tiempo >= this.ajustes.duracion) return true;
    if (this.equipos.every((e) => e.fin !== null)) {
      // 3 segundos para celebrarlo antes de los resultados
      if (this.tTodos === undefined) this.tTodos = this.tiempo;
      return this.tiempo - this.tTodos > 3;
    }
    if (this.fase === 'ultimos' && this.tFase >= 45) return true;
    return false;
  }

  // ============================================================
  //  Resultados y premios
  // ============================================================
  resultados() {
    // clasificación: primero los que llegaron (por tiempo), luego por misiones y distancia
    const orden = [...this.equipos].sort((a, b) => {
      if (a.fin !== null || b.fin !== null) return (a.fin ?? Infinity) - (b.fin ?? Infinity);
      const ma = a.misiones.filter(Boolean).length, mb = b.misiones.filter(Boolean).length;
      if (ma !== mb) return mb - ma;
      return b.pts[CAD].x - a.pts[CAD].x;
    });
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const lineas = orden.map((e, i) => `${i + 1}º ${e.nombre} ${e.fin !== null ? `(${fmt(e.fin)})` : `(${e.misiones.filter(Boolean).length}/${e.misiones.length} misiones)`}`);
    const gan = orden[0];
    const titulo = this.equipos.length === 1
      ? (gan.fin !== null ? `¡Circuito completado en ${fmt(gan.fin)}!` : `${gan.misiones.filter(Boolean).length} de ${gan.misiones.length} misiones`)
      : (gan.fin !== null ? `¡Ganan los ${gan.nombre}!  ${lineas.join(' · ')}` : `Nadie llegó a la meta · ${lineas.join(' · ')}`);

    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo2, desc, valor, minimo = 1) => {
      const mejor = lista.reduce((m, j) => (!m || valor(j) > valor(m) ? j : m), null);
      if (mejor && valor(mejor) >= minimo) premios.push({ titulo: titulo2, desc: desc(valor(mejor)), id: mejor.id, nombre: mejor.nombre });
    };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('MVP', (n) => `${n} puntos de marioneta`, (j) => j.stats.misiones * 10 + Math.round(j.stats.pasos / 4) + j.stats.campanadas * 2 - j.stats.tropiezos * 3 - j.stats.rotos * 4);
    premio('Pies de plomo', (n) => `Tropezó ${pl(n, 'vez', 'veces')}`, (j) => j.stats.tropiezos);
    premio('Manos de mantequilla', (n) => pl(n, 'vaso roto', 'vasos rotos'), (j) => j.stats.rotos);
    premio('El bailarín', (n) => pl(n, 'paso', 'pasos'), (j) => j.stats.pasos, 10);
    premio('Campanero mayor', (n) => pl(n, 'campanada', 'campanadas'), (j) => j.stats.campanadas);
    premio('Canguro', (n) => pl(n, 'salto', 'saltos'), (j) => j.stats.saltos, 2);
    premio('Pulpo', (n) => `Agarró ${pl(n, 'cosa', 'cosas')}`, (j) => j.stats.agarres, 3);
    premio('Escalador', (n) => pl(n, 'paso alto', 'pasos altos'), (j) => j.stats.escalones, 3);
    if (lista.length >= 3) {
      const quieto = lista.reduce((m, j) => (!m || j.stats.pasos + j.stats.agarres < m.stats.pasos + m.stats.agarres ? j : m), null);
      premios.push({ anti: true, titulo: 'La estatua', desc: `Solo ${pl(quieto.stats.pasos + quieto.stats.agarres, 'movimiento', 'movimientos')} en toda la carrera`, id: quieto.id, nombre: quieto.nombre });
    }
    const ranking = orden.map((e) => e.miembros.filter((id) => this.jugadores.has(id))).filter((g) => g.length);
    return { titulo, premios, clasificacionMarioneta: lineas, ranking };
  }

  destruir() {}
}

module.exports = { info, Juego, construirCircuito, CIRCUITOS };
