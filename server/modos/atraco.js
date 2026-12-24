// ============================================================
//  server/modos/atraco.js — ATRACO AL MUSEO (primera persona)
// ------------------------------------------------------------
//  Unos son LADRONES y otros POLICÍAS (1 policía por cada 2
//  ladrones). En cada ronda los papeles rotan, así todos son
//  policía una vez. Gana quien robe más dinero en total.
//
//  LADRONES (salen de la furgoneta, fuera del museo):
//    A = COGER / ABRIR: coge la obra que tengas delante (máx. 3),
//        o fuerza una puerta cerrada con la ganzúa (mantener 2 s).
//        Al volver a la furgoneta se vende lo que llevas.
//    B = HUMO (2 por ronda): nube que tapa la vista y frena el taser.
//    C = DISFRAZ (8 s): los policías te ven como policía.
//  POLICÍAS (salen de la sala de seguridad):
//    A = TASER: si alcanza a un ladrón, suelta lo que lleva y
//        vuelve a la furgoneta. Recarga de 3 s.
//    B = ALARMA: durante 4 s todos los ladrones salen en el mapa.
//    C = CÁMARAS: ver en la tablet lo que ven las cámaras.
//    Los policías tienen llave: atraviesan las puertas cerradas.
//  Obras: fotos del grupo enmarcadas (poco valor), estatuas hechas con
//  fotos (mucho, pero te frenan) y
//  joyas (muchísimo, pero hacen saltar la alarma al cogerlas).
// ============================================================

const { fisica, fps } = require('../compartido');
const { FIS, pasoJugador, moverYChocar } = fisica;
const { girarEntrada, rayoCirculo, primeraPared, hayVision, envolver } = fps;

const R = FIS.RADIO_JUGADOR;
// el museo está rodeado por un jardín: se puede dar la vuelta por fuera
const H = 2400, FUERA = 300;
const T_RONDA_DEF = 240;
const FURGO = { x: 230, y: H / 2 };
const MAX_OBRAS = 3;
// zona segura de la furgoneta: la policía no puede entrar y el taser no funciona dentro
const ZONA = { x: 200, y: H / 2, w: 400, h: 600 };
const enZona = (j) => Math.abs(j.x - ZONA.x) < ZONA.w / 2 && Math.abs(j.y - ZONA.y) < ZONA.h / 2;

// Obras: las fotos del grupo (public/museo/catalogo.json, lo genera
// tools/preparar_museo.py) más unas cuantas joyas dibujadas con código.
const CATALOGO = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../../public/museo/catalogo.json'), 'utf8'));
const JOYAS = [
  { id: 'diamante', nombre: 'El diamante «Pepito»', tipo: 'joya', valor: 5000 },
  { id: 'corona', nombre: 'Corona del rey del karaoke', tipo: 'joya', valor: 4000 },
  { id: 'huevo', nombre: 'Huevo de dinosaurio de oro', tipo: 'joya', valor: 3500 },
  { id: 'calavera', nombre: 'Calavera de cristal con piercing', tipo: 'joya', valor: 3000 },
];
// Lo que se roba en cada golpe. Se comporta igual que en el museo:
// «cuadro» = ligero, «estatua» = pesa y te frena, «joya» = hace saltar la alarma
const ent = (a, b) => Math.round((a + Math.random() * (b - a)) / 50) * 50;
const GOLPES = {
  banco: {
    suelto: () => { const [nombre, modelo, a, b] = [['Fajos de billetes', 'fajos', 500, 900], ['Maletín lleno', 'maletin', 800, 1300], ['Saca de monedas', 'saca', 450, 800]][Math.random() * 3 | 0]; return { nombre, modelo, valor: ent(a, b) }; },
    pared: () => ({ nombre: `Caja de seguridad n.º ${100 + (Math.random() * 800 | 0)}`, modelo: 'cajaseg', valor: ent(600, 1500) }),
    pesado: [['Lingotes de oro', 'lingotes', 3000], ['Palé de billetes', 'pale', 2600], ['Busto del banquero', 'busto', 2200], ['Hucha gigante', 'hucha', 2400], ['Más lingotes', 'lingotes', 2800]],
    joya: [['Diamante rosa', 'gema', 5200, 0xff7ac0], ['Collar de la marquesa', 'collar', 4200, 0x7df9ff], ['Bono al portador', 'bono', 3600, 0xffe27a], ['Huevo imperial', 'huevo', 4600, 0x5fd08a]],
  },
  casino: {
    suelto: () => { const [nombre, modelo, a, b] = [['Torre de fichas', 'fichas', 500, 950], ['Baraja de oro', 'baraja', 700, 1200], ['Maletín del crupier', 'maletin', 800, 1300]][Math.random() * 3 | 0]; return { nombre, modelo, valor: ent(a, b) }; },
    pared: () => ({ nombre: 'Bote de la tragaperras', modelo: 'tragaperras', valor: ent(600, 1400) }),
    pesado: [['Ruleta de oro', 'ruleta', 3200], ['Gato de la suerte', 'gato', 2600], ['Dado gigante', 'dado', 2200], ['Trofeo de póker', 'trofeo', 2500], ['Lingotes del jefe', 'lingotes', 2900]],
    joya: [['Anillo del jefe', 'anillo', 5000, 0x7df9ff], ['Dado de rubí', 'gema', 4300, 0xff3b5c], ['Collar de la cantante', 'collar', 4000, 0xffffff], ['Ficha de un millón', 'fichaM', 4700, 0xffd23f]],
  },
  tren: {
    suelto: () => { const [nombre, modelo, a, b] = [['Saca de correo', 'saca', 500, 900], ['Caja de relojes', 'relojes', 750, 1250], ['Fajos de la nómina', 'fajos', 600, 1000]][Math.random() * 3 | 0]; return { nombre, modelo, valor: ent(a, b) }; },
    pared: () => ({ nombre: 'Maleta de un pasajero', modelo: 'maleta', valor: ent(500, 1300) }),
    pesado: [['Caja fuerte pequeña', 'cajaf', 3000], ['Lingotes del banco', 'lingotes', 3200], ['Estatua embalada', 'busto', 2300], ['Barril de monedas', 'barril', 2500], ['Trofeo del maquinista', 'trofeo', 2200]],
    joya: [['Diamante del maharajá', 'gema', 5400, 0x7df9ff], ['Huevo imperial', 'huevo', 4400, 0xff7ac0], ['Collar de la condesa', 'collar', 4000, 0x5fd08a], ['Plano secreto', 'bono', 3700, 0xffe27a]],
  },
};
const mezclar = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; };

const info = {
  id: 'atraco',
  nombre: 'El gran atraco', bots: true,
  fiesta: { min: 4, ajustes: { duracion: 180, rondas: 1 } },
  minJugadores: 2,
  botones: [{ id: 'a', texto: 'ACCIÓN' }, { id: 'b', texto: 'B' }, { id: 'c', texto: 'C' }],
  ajustes: [
    { clave: 'duracion', nombre: 'Duración de cada ronda', tipo: 'opciones', defecto: 240,
      opciones: [{ v: 180, t: '3 min' }, { v: 240, t: '4 min' }, { v: 300, t: '5 min' }] },
    { clave: 'mapa', nombre: 'Golpe', tipo: 'opciones', defecto: 'azar',
      opciones: [{ v: 'azar', t: 'Uno distinto cada ronda' }, { v: 'museo', t: 'El museo' }, { v: 'banco', t: 'El banco' }, { v: 'casino', t: 'El casino' }, { v: 'tren', t: 'El tren del dinero' }] },
    { clave: 'plan', nombre: 'Planear la ruta antes', tipo: 'interruptor', defecto: true },
  ],
  // el admin elige en el vestíbulo quién empieza de policía; en las demás rondas van rotando
  tipo: 'roles',
  equipos() { return [{ id: 'policia', nombre: '👮 Policías', color: '#5b8dff' }, { id: 'ladron', nombre: '🦹 Ladrones', color: '#ffb84d' }]; },
  cupos: { policia: (n) => Math.max(1, Math.round(n / 3)) },
  pistaGrupos: 'Mantén pulsado a un jugador y arrástralo: policías a un lado, ladrones al otro (en las siguientes rondas se rota)',
};

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

// ------------------------------------------------------------
//  El museo: salas en cuadrícula con puertas entre ellas
// ------------------------------------------------------------
// Columnas de salas según los jugadores (2 filas; la sala de arriba a
// la derecha es la de seguridad): 6 jugadores → 5 galerías, 10 → 7.
function columnasPara(n) { return n <= 4 ? 2 : n <= 6 ? 3 : n <= 10 ? 4 : 5; }

function construirMuseo(nJug, golpe = 'museo') {
  const G = GOLPES[golpe], tren = golpe === 'tren';
  const cajas = [], puertas = [];
  const cols = columnasPara(nJug) + (tren ? 1 : 0);
  const X = Array.from({ length: cols + 1 }, (_, i) => 520 + 820 * i), Y = tren ? [H / 2 - 520, H / 2, H / 2 + 520] : [FUERA + 100, FUERA + 900, FUERA + 1700], T = 40, HUECO = 190;
  const W = X[cols] + 340;
  const pared = (x, y, w, h) => cajas.push({ x, y, w, h, t: 'museo' });
  // pared vertical en x de y0 a y1 con hueco centrado (o sin hueco)
  const vertical = (x, y0, y1, conHueco, puerta) => {
    if (!conHueco) { pared(x, (y0 + y1) / 2, T, y1 - y0 + T); return; }
    const c = (y0 + y1) / 2;
    pared(x, (y0 + c - HUECO / 2) / 2, T, c - HUECO / 2 - y0);
    pared(x, (c + HUECO / 2 + y1) / 2, T, y1 - c - HUECO / 2);
    if (puerta) puertas.push({ x, y: c, w: T - 10, h: HUECO, cerrada: puerta === 'cerrada' });
  };
  const horizontal = (y, x0, x1, conHueco, puerta) => {
    if (!conHueco) { pared((x0 + x1) / 2, y, x1 - x0 + T, T); return; }
    const c = (x0 + x1) / 2;
    pared((x0 + c - HUECO / 2) / 2, y, c - HUECO / 2 - x0, T);
    pared((c + HUECO / 2 + x1) / 2, y, x1 - c - HUECO / 2, T);
    if (puerta) puertas.push({ x: c, y, w: HUECO, h: T - 10, cerrada: puerta === 'cerrada' });
  };
  // contorno: dos entradas a la izquierda, salidas de emergencia arriba y abajo y una puerta trasera
  vertical(X[0], Y[0], Y[1], true, null); vertical(X[0], Y[1], Y[2], true, null);
  const salidaArriba = cols >= 3 ? 1 : 0, salidaAbajo = Math.max(1, cols - 2);
  for (let c = 0; c < cols; c++) {
    if (c === cols - 1) horizontal(Y[0], X[c], X[c + 1], false);                       // sala de seguridad: sin salida
    else horizontal(Y[0], X[c], X[c + 1], c === salidaArriba, c === salidaArriba ? 'abierta' : null);
    horizontal(Y[2], X[c], X[c + 1], c === salidaAbajo, c === salidaAbajo ? 'cerrada' : null);
  }
  vertical(X[cols], Y[0], Y[1], false);
  vertical(X[cols], Y[1], Y[2], true, 'cerrada');                                     // puerta trasera
  const entradas = [{ x: X[0], y: (Y[0] + Y[1]) / 2 }, { x: X[0], y: (Y[1] + Y[2]) / 2 }];
  // tabiques interiores: puertas abiertas y cerradas alternadas
  for (let i = 1; i < cols; i++) {
    vertical(X[i], Y[0], Y[1], true, i % 2 ? 'abierta' : 'cerrada');
    vertical(X[i], Y[1], Y[2], true, i % 2 ? 'cerrada' : 'abierta');
  }
  for (let c = 0; c < cols; c++) horizontal(Y[1], X[c], X[c + 1], true, c === 0 ? null : c === cols - 1 ? 'abierta' : c % 2 ? 'cerrada' : 'abierta');
  // salas
  const salas = [];
  for (let c = 0; c < cols; c++) for (let f = 0; f < 2; f++) salas.push({ c, f, x: (X[c] + X[c + 1]) / 2, y: (Y[f] + Y[f + 1]) / 2, w: X[c + 1] - X[c], h: Y[f + 1] - Y[f] });
  const galerias = salas.filter((s) => !(s.c === cols - 1 && s.f === 0));
  const seg = salas.find((s) => s.c === cols - 1 && s.f === 0);
  // huecos: 4 peanas/caballetes en el centro de cada galería y cuadros colgados en las paredes
  const peanas = [], paredes = [];
  for (const s of galerias) {
    for (const [dx, dy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) peanas.push({ x: s.x + dx * s.w, y: s.y + dy * s.h, lejos: s.c });
    const muro = [];
    const dentro = 26;   // a ras de pared (la pared mide 40 de grosor)
    for (const k of [-0.25, 0.25]) {
      muro.push({ x: s.x - s.w / 2 + dentro, y: s.y + k * s.h, nx: 1, ny: 0 });
      muro.push({ x: s.x + s.w / 2 - dentro, y: s.y + k * s.h, nx: -1, ny: 0 });
      muro.push({ x: s.x + k * s.w, y: s.y - s.h / 2 + dentro, nx: 0, ny: 1 });
      muro.push({ x: s.x + k * s.w, y: s.y + s.h / 2 - dentro, nx: 0, ny: -1 });
    }
    paredes.push(...mezclar(muro).slice(0, 4).map((m) => ({ ...m, lejos: s.c, pared: true })));
  }
  // qué se expone hoy: unas joyas, unas estatuas y todos los cuadros que quepan
  const nJoyas = cols <= 3 ? 2 : 3, nEst = Math.min(galerias.length, 5);
  const est = mezclar(CATALOGO.filter((o) => o.tipo === 'estatua')).slice(0, nEst);
  const joyas = mezclar(JOYAS).slice(0, nJoyas);
  const mona = CATALOGO.find((o) => o.id === 'mona');
  const huecosCuadro = peanas.length + paredes.length - est.length - joyas.length;
  let cuadros = [mona, ...mezclar(CATALOGO.filter((o) => o.tipo === 'cuadro' && o !== mona))].filter(Boolean).slice(0, huecosCuadro);
  if (G) { // otros golpes: su propio botín
    est.splice(0, est.length, ...mezclar(G.pesado).slice(0, nEst).map(([nombre, modelo, valor], i) => ({ id: `p${i}`, nombre, modelo, valor, tipo: 'estatua' })));
    joyas.splice(0, joyas.length, ...mezclar(G.joya).slice(0, nJoyas).map(([nombre, modelo, valor, color], i) => ({ id: `j${i}`, nombre, modelo, valor, color, tipo: 'joya' })));
    cuadros = Array.from({ length: Math.max(0, peanas.length + paredes.length - est.length - joyas.length) }, (_, i) => ({ id: `c${i}`, tipo: 'cuadro', ...G.suelto() }));
  }
  // la OBRA ESTRELLA: un cuadro o estatua al azar vale el triple
  const candidatas = [...est, ...cuadros];
  const estrella = candidatas[Math.floor(Math.random() * candidatas.length)];
  const valorDe = (o) => (o === estrella ? o.valor * 3 : o.valor);
  const obras = [];
  const poner = (o, h) => {
    const ob = { ...o, valor: valorDe(o), x: Math.round(h.x), y: Math.round(h.y), bx: Math.round(h.x), by: Math.round(h.y) };
    if (o === estrella) ob.estrella = true;
    if (G && h.pared) { const q = G.pared(); Object.assign(ob, q, { valor: o === estrella ? q.valor * 3 : q.valor }); }
    if (h.pared) ob.pared = Math.round(Math.atan2(h.ny, h.nx) * 100) / 100;
    else cajas.push({ x: Math.round(h.x), y: Math.round(h.y), w: 60, h: 60, t: o.tipo === 'joya' ? 'vitrina' : 'peana', obra: o.id });
    obras.push(ob);
  };
  // estatuas y joyas en las peanas (las más valiosas, al fondo)
  const pOrden = [...peanas].sort((a, b) => b.lejos - a.lejos || Math.random() - 0.5);
  [...joyas, ...est].sort((a, b) => valorDe(b) - valorDe(a)).forEach((o) => poner(o, pOrden.shift()));
  // cuadros: el resto de peanas (caballetes) y las paredes; los caros, más adentro
  const resto = [...pOrden, ...paredes].sort((a, b) => b.lejos - a.lejos || Math.random() - 0.5);
  cuadros.sort((a, b) => valorDe(b) - valorDe(a)).forEach((o) => { const h = resto.shift(); if (h) poner(o, h); });
  // el dinosaurio, en el centro de la galería del medio (decoración: se choca con él)
  const gDino = galerias.filter((s) => s.f === 1)[Math.floor((cols - 1) / 2)] || galerias[0];
  const dino = { x: Math.round(gDino.x), y: Math.round(gDino.y) };
  cajas.push(golpe === 'museo' ? { x: dino.x, y: dino.y, w: 200, h: 80, t: 'peana', dino: true } : golpe === 'banco' ? { x: dino.x, y: dino.y, w: 210, h: 90, t: 'centro' } : golpe === 'casino' ? { x: dino.x, y: dino.y, w: 200, h: 130, t: 'centro' } : { x: dino.x, y: dino.y, w: 170, h: 90, t: 'centro' });
  // la furgoneta de los ladrones (fuera)
  cajas.push({ x: FURGO.x - 90, y: FURGO.y, w: 90, h: 200, t: 'coche', alto: 2.2 });
  // muebles en la sala de seguridad
  cajas.push({ x: X[cols] - 220, y: Y[0] + 150, w: 200, h: 60, t: 'caja' });
  // jardín de fuera: setos para esconderse (lejos de las puertas)
  for (let i = 1; i < cols; i++) {
    cajas.push({ x: X[i], y: Y[0] - 150, w: 200, h: 50, t: 'seto' });
    cajas.push({ x: X[i], y: Y[2] + 150, w: 200, h: 50, t: 'seto' });
  }
  cajas.push({ x: X[cols] + 170, y: Y[1], w: 50, h: 220, t: 'seto' });
  cajas.push({ x: 300, y: Y[0] - 60, w: 160, h: 50, t: 'seto' }, { x: 300, y: Y[2] + 60, w: 160, h: 50, t: 'seto' });
  // cámaras: una por galería, en una esquina, mirando al centro
  const camaras = galerias.map((s, i) => {
    const cx = s.x - s.w / 2 + 60, cy = s.y + (i % 2 ? s.h / 2 - 60 : -s.h / 2 + 60);
    return { x: cx, y: cy, a: Math.atan2(s.y - cy, s.x - cx), rango: 950, abre: 0.75, sala: i };
  });
  // dos cámaras fuera, en las esquinas de atrás, vigilando los caminos
  camaras.push({ x: X[cols] + 60, y: Y[0] - 60, a: Math.PI, rango: 1400, abre: 0.35, sala: camaras.length, fuera: true });
  camaras.push({ x: X[cols] + 60, y: Y[2] + 60, a: Math.PI, rango: 1400, abre: 0.35, sala: camaras.length, fuera: true });
  for (const c of camaras) { c.rota = false; c.prog = 0; c.rep = 0; }
  return { golpe, ancho: W, alto: H, cajas, puertas, obras, camaras, dino, entradas, limites: { x0: X[0], x1: X[cols], y0: Y[0], y1: Y[2] }, seguridad: { x: seg.x + 60, y: seg.y - 50 }, salas: galerias.map(({ x, y, w, h }) => ({ x, y, w, h })) };
}

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.eventos = [];
    this.ronda = 0;
    this.dinero = new Map();
    this.orden = [...jugadores].sort(() => Math.random() - 0.5).map((d) => d.id);
    this.jugadores = new Map();
    this.datos = jugadores;
    for (const d of jugadores) this.dinero.set(d.id, 0);
    const n = jugadores.length;
    // los policías de la primera ronda son los elegidos en el vestíbulo; después, el mismo número y van rotando
    const polis = jugadores.filter((d) => d.equipo === 'policia').map((d) => d.id), hay = polis.length && polis.length < n;
    if (hay) this.orden = [...this.orden.filter((id) => polis.includes(id)), ...this.orden.filter((id) => !polis.includes(id))];
    this.policiasPorRonda = hay ? polis.length : Math.max(1, Math.round(n / 3));
    this.totalRondas = this.ajustes.rondas === 1 ? 1 : Math.max(2, Math.ceil(n / this.policiasPorRonda));      // (1 ronda: solo en el Modo fiesta)
    this.nuevaRonda();
  }

  // ============================================================
  //  Rondas: quién es policía en cada una
  // ============================================================
  nuevaRonda() {
    this.ronda++;
    if (!this.golpes) this.golpes = mezclar(['museo', 'banco', 'casino', 'tren']); const qg = this.ajustes.mapa && this.ajustes.mapa !== 'azar' ? this.ajustes.mapa : this.golpes[(this.ronda - 1) % 4];
    this.museo = construirMuseo(this.datos.length, qg); this.rutas = new Map(); this.sensores = []; this.planListos = new Set();
    this.mapa = { ancho: this.museo.ancho, alto: H, cajas: this.museo.cajas };
    this.puertas = this.museo.puertas.map((p) => ({ ...p, forzando: 0 }));
    this.obras = this.museo.obras.map((o) => ({ ...o, estado: 'sitio', por: null }));   // sitio | llevada | suelo | vendida
    this.humos = [];
    this.tiempo = 0;
    this.fase = this.ajustes.plan === false ? 'cuenta' : 'plan';
    this.tFase = 0; this.tPlan = this.ajustes.rondas === 1 ? 9 : 16;
    const k = this.ronda - 1, p = this.policiasPorRonda;
    const polis = new Set(this.orden.slice((k * p) % this.orden.length, (k * p) % this.orden.length + p));
    if (polis.size < p) for (const id of this.orden.slice(0, p - polis.size)) polis.add(id);
    const vistos = new Map(this.jugadores);
    this.jugadores = new Map();
    for (const d of this.datos) {
      const viejo = vistos.get(d.id);
      this.jugadores.set(d.id, this.crearJugador(d, polis.has(d.id) ? 'policia' : 'ladron', viejo));
    }
    this.eventos.push({ t: 'ronda', n: this.ronda, total: this.totalRondas, polis: [...polis], museo: this.datosMuseo() });
  }

  crearJugador(d, rol, viejo) {
    const j = {
      id: d.id, nombre: d.nombre, rol,
      entrada: { x: 0, y: 0, a: false, b: false, c: false, r: 0, p: 0 },
      x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, empujon: 0, recarga: 0, mareo: 0, cdTrampolin: 0,
      antA: false, antB: false, dir: { x: 1, y: 0 }, mult: 1, giro: 0, incl: 0,
      ant: {}, lleva: [], humos: 2, disfraz: 0, cdDisfraz: 0, cdTaser: 0, cdAlarma: 0, revelado: 0, aturdido: 0,
      camaras: false, forzando: null, rompiendo: null, reparando: null,
      stats: (viejo && viejo.stats) || { robado: 0, obras: 0, taseados: 0, aciertos: 0, puertas: 0, humos: 0, disfraces: 0, caidas: 0, camaras: 0, reparadas: 0 },
    };
    this.colocar(j);
    return j;
  }

  colocar(j) {
    const b = j.rol === 'policia' ? this.museo.seguridad : FURGO;
    j.x = b.x + (Math.random() - 0.5) * 120; j.y = b.y + (Math.random() - 0.5) * 300;
    if (j.rol === 'ladron') j.x = FURGO.x + 30 + Math.random() * 100;
    j.vx = j.vy = 0;
    // los ladrones, mirando a la entrada del museo que tienen más cerca
    const ent = this.museo.entradas[j.y < H / 2 ? 0 : 1];
    j.giro = j.rol === 'policia' ? Math.PI * 0.75 : Math.atan2(ent.y - j.y, ent.x - j.x);
  }

  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    this.datos.push(d); this.orden.push(d.id); this.dinero.set(d.id, this.dinero.get(d.id) || 0);
    this.jugadores.set(d.id, this.crearJugador(d, 'ladron'));
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (j) this.soltarTodo(j);
    this.jugadores.delete(id);
    this.datos = this.datos.filter((d) => d.id !== id);
    this.orden = this.orden.filter((x) => x !== id);
  }

  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = e; }

  // ============================================================
  //  El PLAN: antes de empezar, cada ladrón marca su ruta en el plano y
  //  cada policía esconde un sensor láser (el que lo cruza, sale en el mapa)
  // ============================================================
  accion(id, d) {
    const j = this.jugadores.get(id); if (!j || this.fase !== 'plan' || !d) return;
    if (d.listo) { this.planListos.add(id); return; }
    if (d.borrar) { this.rutas.delete(id); this.sensores = this.sensores.filter((q) => q.de !== id); return; }
    if (!Array.isArray(d.p) || !d.p.every((v) => typeof v === 'number' && isFinite(v))) return;
    const x = Math.max(0, Math.min(this.museo.ancho, d.p[0])), y = Math.max(0, Math.min(H, d.p[1]));
    if (j.rol === 'policia') { if (Math.hypot(x - FURGO.x, y - FURGO.y) < 520) return; this.sensores = this.sensores.filter((q) => q.de !== id); this.sensores.push({ de: id, x: Math.round(x), y: Math.round(y), cd: 0 }); }
    else { const l = this.rutas.get(id) || []; if (l.length < 6) l.push([Math.round(x), Math.round(y)]); this.rutas.set(id, l); }
  }
  pasoSensores(dt) {
    for (const s of this.sensores) { s.cd = Math.max(0, s.cd - dt); if (s.cd > 0) continue; for (const j of this.jugadores.values()) if (j.rol === 'ladron' && j.aturdido <= 0 && Math.hypot(j.x - s.x, j.y - s.y) < 95) { s.cd = 18; j.revelado = Math.max(j.revelado, 5); this.eventos.push({ t: 'sensor', id: j.id, x: s.x, y: s.y }); break; } }
  }

  // ============================================================
  //  Ladrones
  // ============================================================
  soltarTodo(j) {
    for (const id of j.lleva) {
      const o = this.obras.find((q) => q.id === id);
      if (o) { o.estado = 'suelo'; o.por = null; o.x = j.x + (Math.random() - 0.5) * 60; o.y = j.y + (Math.random() - 0.5) * 60; }
    }
    j.lleva = [];
  }

  obraCerca(j) {
    let mejor = null, dm = 110;
    for (const o of this.obras) {
      if (o.estado !== 'sitio' && o.estado !== 'suelo') continue;
      // los cuadros colgados solo se cogen desde su lado de la pared
      if (o.estado === 'sitio' && o.pared !== undefined && (j.x - o.x) * Math.cos(o.pared) + (j.y - o.y) * Math.sin(o.pared) < 0) continue;
      const d = Math.hypot(o.x - j.x, o.y - j.y);
      if (d < dm) { dm = d; mejor = o; }
    }
    return mejor;
  }

  camaraCerca(j, rotas) {
    let mejor = null, dm = 140;
    for (const c of this.museo.camaras) {
      if (c.rota !== rotas) continue;
      const d = Math.hypot(c.x - j.x, c.y - j.y);
      if (d < dm) { dm = d; mejor = c; }
    }
    return mejor;
  }

  puertaCerca(j) {
    let mejor = null, dm = 130;
    for (const p of this.puertas) {
      if (!p.cerrada) continue;
      const d = Math.hypot(p.x - j.x, p.y - j.y);
      if (d < dm) { dm = d; mejor = p; }
    }
    return mejor;
  }

  coger(j) {
    const o = this.obraCerca(j);
    if (!o || j.lleva.length >= MAX_OBRAS) return false;
    o.estado = 'llevada'; o.por = j.id;
    j.lleva.push(o.id);
    this.eventos.push({ t: 'coge', id: j.id, obra: o.id, x: r1(o.x), y: r1(o.y) });
    if (o.estrella) {   // ¡la obra estrella! salta una alarma especial en todo el museo
      j.revelado = 8;
      this.eventos.push({ t: 'alarmaEstrella', id: j.id, obra: o.id, x: r1(o.x), y: r1(o.y) });
    } else if (o.tipo === 'joya') {   // ¡la alarma de la vitrina!
      j.revelado = 6;
      this.eventos.push({ t: 'alarmaJoya', id: j.id, obra: o.id, x: r1(o.x), y: r1(o.y) });
    }
    return true;
  }

  vender(j) {
    if (!j.lleva.length || Math.hypot(j.x - FURGO.x, j.y - FURGO.y) > 230) return;
    let total = 0;
    for (const id of j.lleva) {
      const o = this.obras.find((q) => q.id === id);
      if (!o) continue;
      o.estado = 'vendida'; o.por = j.id; total += o.valor;
      j.stats.obras++;
    }
    j.lleva = [];
    j.stats.robado += total;
    this.dinero.set(j.id, (this.dinero.get(j.id) || 0) + total);
    this.eventos.push({ t: 'vende', id: j.id, total });
  }

  // ============================================================
  //  Policías
  // ============================================================
  taser(j) {
    j.cdTaser = 3;
    const dx = Math.cos(j.giro), dy = Math.sin(j.giro);
    const ALC = 750;
    let fin = primeraPared(this.mapa.cajas, j.x, j.y, dx, dy, ALC);
    for (const p of this.puertas) if (p.cerrada) { const t = rayoRectSimple(j.x, j.y, dx, dy, p); if (t < fin) fin = t; }
    for (const h of this.humos) { const t = rayoCirculo(j.x, j.y, dx, dy, h.x, h.y, h.r); if (t < fin) fin = t; }
    let mejor = null, tm = fin;
    for (const o of this.jugadores.values()) {
      if (o.rol !== 'ladron' || o.aturdido > 0 || enZona(o)) continue;
      const t = rayoCirculo(j.x, j.y, dx, dy, o.x, o.y, R + 14);
      if (t < tm) { tm = t; mejor = o; }
    }
    this.eventos.push({ t: 'taser', id: j.id, x: r1(j.x), y: r1(j.y), a: r2(j.giro), d: Math.round(mejor ? tm : fin), toca: mejor ? mejor.id : null });
    if (!mejor) return;
    j.stats.taseados++;
    mejor.stats.caidas++;
    mejor.aturdido = 1.3;
    this.soltarTodo(mejor);
    this.eventos.push({ t: 'taseado', id: mejor.id, de: j.id, x: r1(mejor.x), y: r1(mejor.y) });
  }

  // ============================================================
  //  Un paso (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.tFase += dt;
    if (this.fase === 'plan') { const hum = this.datos.filter((d) => !d.bot).map((d) => d.id); if (this.tFase >= this.tPlan || hum.every((id) => this.planListos.has(id))) { this.fase = 'cuenta'; this.tFase = 0; } }
    if (this.fase === 'cuenta') { if (this.tFase > 4) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } }
    if (this.fase === 'finRonda') {
      if (this.tFase > 6) { if (this.ronda >= this.totalRondas) { this.fase = 'fin'; this.tFase = 0; } else this.nuevaRonda(); }
      return;
    }
    if (this.fase === 'fin') return;
    if (this.fase === 'juego') this.tiempo += dt;
    for (const h of this.humos) h.vida -= dt;
    this.humos = this.humos.filter((h) => h.vida > 0);
    const cerradas = this.puertas.filter((p) => p.cerrada);

    for (const j of this.jugadores.values()) {
      for (const k of ['disfraz', 'cdDisfraz', 'cdTaser', 'cdAlarma', 'revelado']) j[k] = Math.max(0, j[k] - dt);
      const e = this.fase === 'juego' ? j.entrada : { x: 0, y: 0, r: j.entrada.r, p: j.entrada.p };
      j.giro = e.r || 0; j.incl = e.p || 0;
      if (j.aturdido > 0) {
        j.aturdido -= dt;
        if (j.aturdido <= 0) { this.colocar(j); this.eventos.push({ t: 'aFurgo', id: j.id }); }
        continue;
      }
      const pulsa = (b) => e[b] && !j.ant[b];
      if (this.fase === 'juego') {
        if (j.rol === 'ladron') {
          // A: coger obra / forzar puerta (mantener)
          const p = this.puertaCerca(j);
          if (e.a && p && !this.obraCerca(j)) {
            p.forzando += dt;
            j.forzando = p;
            if (p.forzando >= 2) { p.cerrada = false; p.forzando = 0; j.stats.puertas++; this.eventos.push({ t: 'puertaForzada', id: j.id, x: r1(p.x), y: r1(p.y) }); }
          } else { if (j.forzando) j.forzando.forzando = 0; j.forzando = null; }
          // A (mantener) junto a una cámara: la rompe 30 s… hasta que un policía la arregle
          const cam = !p && !this.obraCerca(j) ? this.camaraCerca(j, false) : null;
          if (e.a && cam) {
            cam.prog += dt; j.rompiendo = cam;
            if (cam.prog >= 1.5) { cam.rota = true; cam.prog = 0; j.stats.camaras++; this.eventos.push({ t: 'camaraRota', id: j.id, cam: cam.sala, x: r1(cam.x), y: r1(cam.y) }); }
          } else { if (j.rompiendo) j.rompiendo.prog = 0; j.rompiendo = null; }
          if (pulsa('a')) this.coger(j);
          if (pulsa('b') && j.humos > 0) { j.humos--; j.stats.humos++; this.humos.push({ x: j.x, y: j.y, r: 170, vida: 8 }); this.eventos.push({ t: 'humo', id: j.id, x: r1(j.x), y: r1(j.y) }); }
          if (pulsa('c') && j.cdDisfraz === 0) { j.disfraz = 8; j.cdDisfraz = 40; j.stats.disfraces++; this.eventos.push({ t: 'disfraz', id: j.id }); }
          this.vender(j);
        } else {
          if (pulsa('a') && j.cdTaser === 0) this.taser(j);
          if (pulsa('b') && j.cdAlarma === 0) {
            j.cdAlarma = 35;
            for (const o of this.jugadores.values()) if (o.rol === 'ladron') o.revelado = Math.max(o.revelado, 4);
            this.eventos.push({ t: 'alarma', id: j.id });
          }
          if (pulsa('c')) j.camaras = !j.camaras;
          // un policía al lado de una cámara rota la arregla (2 s quieto cerca)
          const rota = this.camaraCerca(j, true);
          if (rota) {
            rota.rep += dt; j.reparando = rota;
            if (rota.rep >= 2) { rota.rota = false; rota.rep = 0; j.stats.reparadas++; this.eventos.push({ t: 'camaraArreglada', id: j.id, cam: rota.sala }); }
          } else { if (j.reparando) j.reparando.rep = 0; j.reparando = null; }
        }
      }
      for (const b of ['a', 'b', 'c']) j.ant[b] = !!e[b];
      // movimiento (los policías tienen llave: no chocan con puertas cerradas)
      const ent = girarEntrada({ x: e.x, y: e.y }, j.giro);
      let mult = 1;
      if (j.rol === 'ladron') for (const id of j.lleva) if (this.obras.find((o) => o.id === id)?.tipo === 'estatua') mult *= 0.8;
      if (j.rol === 'policia' && j.camaras) mult = 0.35;   // mirando la tablet vas despacito
      j.mult = mult;
      pasoJugador(j, ent, this.mapa, dt, { saltar: null, empujar: null });
      moverYChocar(j, this.mapa, 0, j.rol === 'ladron' ? cerradas : [ZONA]);
    }
    // las obras que lleva alguien van con él
    for (const o of this.obras) if (o.estado === 'llevada') { const j = this.jugadores.get(o.por); if (j) { o.x = j.x; o.y = j.y; } }
    // cámaras: ¿qué ladrones se ven? (avisan a la policía al entrar en plano)
    if (this.fase === 'juego') this.pasoSensores(dt);
    this.vistosCam = new Set();
    for (const c of this.museo.camaras) {
      if (c.rota) continue;
      for (const j of this.jugadores.values()) {
        if (j.rol !== 'ladron' || j.aturdido > 0) continue;
        const dx = j.x - c.x, dy = j.y - c.y, d = Math.hypot(dx, dy);
        if (d > c.rango || Math.abs(envolver(Math.atan2(dy, dx) - c.a)) > c.abre) continue;
        if (!hayVision(this.mapa.cajas, c.x, c.y, j.x, j.y)) continue;
        if (this.humos.some((h) => rayoCirculo(c.x, c.y, dx / d, dy / d, h.x, h.y, h.r) < d)) continue;
        this.vistosCam.add(j.id);
        if (!j.enCamara) this.eventos.push({ t: 'camara', id: j.id, cam: c.sala });
      }
    }
    for (const j of this.jugadores.values()) j.enCamara = this.vistosCam.has(j.id);
    // ¿se acaba la ronda? (tiempo, o no queda nada por robar)
    const quedan = this.obras.some((o) => o.estado !== 'vendida');
    if (this.fase === 'juego' && (this.tiempo >= this.ajustes.duracion || !quedan)) {
      for (const j of this.jugadores.values()) this.soltarTodo(j);
      this.fase = 'finRonda'; this.tFase = 0;
      this.eventos.push({ t: 'finRonda', n: this.ronda });
    }
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosMuseo() {
    const m = this.museo;
    return {
      mapa: { ancho: m.ancho, alto: H, cajas: m.cajas, golpe: m.golpe, tema: { cielo: '#141a2e', suelo: '#2f5a33', suelo2: 'rgba(0,0,0,0.07)', nieblaCerca: 30, nieblaLejos: 95 } },
      puertas: m.puertas.map(({ x, y, w, h }) => ({ x, y, w, h })),
      golpe: m.golpe, obras: m.obras.map(({ id, nombre, tipo, valor, bx, by, img, ar, mat, estrella, pared, modelo, color }) => ({ modelo, color, id, nombre, tipo, valor, x: bx, y: by, img, ar, mat, estrella, pared })),
      camaras: m.camaras.map(({ x, y, a, rango, abre, sala, fuera }) => ({ x, y, a, rango, abre, sala, fuera })), salas: m.salas, dino: m.dino, entradas: m.entradas, limites: m.limites, furgo: FURGO, zona: ZONA, seguridad: m.seguridad,
    };
  }

  datosIniciales() {
    return {
      modo: 'atraco', ...this.datosMuseo(),
      botones: info.botones, reglas: { saltar: null, empujar: null }, raton: true, teclas: { Space: 'a', KeyE: 'a', KeyQ: 'b', KeyF: 'c', KeyR: 'c', ArrowLeft: 'giraIzq', ArrowRight: 'giraDer' },
      ronda: this.ronda, totalRondas: this.totalRondas, maxObras: MAX_OBRAS,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      jug.push({
        id: j.id, x: r1(j.x), y: r1(j.y), z: 0, vx: r1(j.vx), vy: r1(j.vy), vz: 0, c: 'feliz',
        m: j.aturdido > 0 ? 1 : 0, g: this.fase !== 'juego' ? 1 : 0,
        r: r2(j.giro), p: r2(j.incl), rol: j.rol === 'policia' ? 'p' : 'l',
        ll: j.lleva, hu: j.humos, di: j.disfraz > 0 ? 1 : 0, cd: r2(j.cdDisfraz / 40),
        ct: r2(j.cdTaser / 3), ca: r2(j.cdAlarma / 35), rv: j.revelado > 0 ? 1 : 0, tb: j.camaras ? 1 : 0,
        fz: j.forzando ? r2(j.forzando.forzando / 2) : j.rompiendo ? r2(j.rompiendo.prog / 1.5) : 0, rp: j.reparando ? r2(j.reparando.rep / 2) : 0, mul: r2(j.mult), en: j.enCamara ? 1 : 0,
      });
    }
    return {
      t: Date.now(), tj: r2(this.tiempo), tp: this.fase === 'plan' ? Math.max(0, Math.ceil(this.tPlan - this.tFase)) : undefined, ru: [...this.rutas], se: this.sensores.map((q) => [q.x, q.y, q.cd > 0 ? 0 : 1, q.de]),
      tiempo: this.fase === 'juego' ? Math.max(0, Math.ceil(this.ajustes.duracion - this.tiempo)) : null,
      f: this.fase === 'juego' ? 'juego' : this.fase, tf: r1(this.tFase),
      j: jug, rn: this.ronda,
      pu: this.puertas.map((p) => (p.cerrada ? 1 : 0)),
      cr: this.museo.camaras.map((c) => (c.rota ? 1 : 0)),
      ob: this.obras.map((o) => [o.estado === 'sitio' ? 0 : o.estado === 'llevada' ? 1 : o.estado === 'suelo' ? 2 : 3, r1(o.x), r1(o.y)]),
      hm: this.humos.map((h) => [r1(h.x), r1(h.y), r1(h.vida)]),
      vc: [...(this.vistosCam || [])],
      din: Object.fromEntries(this.dinero),
    };
  }

  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }

  terminado() { return this.fase === 'fin'; }

  resultados() {
    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo, desc, campo) => {
      const mejor = lista.reduce((m, j) => (!m || j.stats[campo] > m.stats[campo] ? j : m), null);
      if (mejor && mejor.stats[campo] > 0) premios.push({ titulo, desc: desc(mejor.stats[campo]), id: mejor.id, nombre: mejor.nombre });
    };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('Lupin', (n) => `Ha robado ${n.toLocaleString('es-ES')} €`, 'robado');
    premio('Coleccionista', (n) => pl(n, 'obra robada', 'obras robadas'), 'obras');
    premio('Sheriff', (n) => `Ha cazado ${pl(n, 'ladrón', 'ladrones')} con el taser`, 'taseados');
    premio('Saboteador', (n) => `Ha roto ${pl(n, 'cámara', 'cámaras')}`, 'camaras');
    premio('Electricista', (n) => `Ha arreglado ${pl(n, 'cámara', 'cámaras')}`, 'reparadas');
    premio('Cerrajero', (n) => `Ha forzado ${pl(n, 'puerta', 'puertas')}`, 'puertas');
    premio('Maestro del disfraz', (n) => pl(n, 'disfraz', 'disfraces'), 'disfraces');
    premio('Pararrayos', (n) => `Le han dado con el taser ${pl(n, 'vez', 'veces')}`, 'caidas');
    const punt = (j) => this.dinero.get(j.id) || 0;
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    const ranking = niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id));
    return { titulo: 'El gran atraco', premios, ranking };
  }

  destruir() {}
}

function rayoRectSimple(ox, oy, dx, dy, r) { return fps.rayoRect(ox, oy, dx, dy, r); }

module.exports = { info, Juego };
