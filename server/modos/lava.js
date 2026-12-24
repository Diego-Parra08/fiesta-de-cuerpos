// ============================================================
//  server/modos/lava.js — EL SUELO ES LAVA (3D, tercera persona)
// ------------------------------------------------------------
//  Una casa a la que el volcán le ha volado el tejado. El suelo es
//  lava y va SUBIENDO. Hay que saltar de mueble en mueble (con DOBLE
//  SALTO) y no quedarse quieto: si te paras mucho rato en un mueble,
//  se hunde (tiembla antes; luego vuelve a salir).
//   · Si tocas la lava, eliminado: te hundes y eres un fantasma.
//   · Muebles especiales: alfombras voladoras, mesas con globos que
//     suben y bajan, camas elásticas y cosas frágiles.
//   · Obstáculos: sacos de boxeo, barras que giran, ventiladores,
//     géiseres (te lanzan muy alto) y, al final, bolas de fuego.
//   · Monedas (+1 punto) y premios: triple salto, velocidad y pluma
//     (caes despacio).
//   · Eliminado eres un FANTASMA: vuelas y puedes SOPLAR.
//  Botones: A = SALTAR (doble salto en el aire), B = EMPUJAR.
// ============================================================

const { lava: compLava, fps } = require('../compartido');

const info = {
  id: 'lava',
  nombre: 'El suelo es lava',
  fiesta: { min: 2, ajustes: { rondas: 1 } },
  bots: true,
  minJugadores: 1,
  botones: [{ id: 'a', texto: 'SALTAR' }, { id: 'b', texto: 'EMPUJAR' }],
  ajustes: [
    { clave: 'rondas', nombre: 'Rondas', tipo: 'opciones', defecto: 3,
      opciones: [{ v: 3, t: '3' }, { v: 5, t: '5' }] },
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar',
      opciones: [{ v: 'azar', t: 'Uno distinto cada ronda' }, { v: 'casa', t: 'La casa' }, { v: 'super', t: 'Supermercado' }, { v: 'cole', t: 'El colegio' }, { v: 'barco', t: 'Barco que se hunde' }] },
  ],
  tipo: 'individual',
  equipos() { return []; },
};

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = (l) => l[Math.floor(Math.random() * l.length)];
const T_MAX = 150;          // una ronda dura como mucho esto
const CD_SOPLIDO = 2.5;

// Muebles: tamaño en planta (px) y altura de la parte de arriba (px). 40 px = 1 m.
const MUEBLES = {
  sofa: { w: 220, h: 92, z: 40 }, sillon: { w: 104, h: 98, z: 44 }, mesa: { w: 170, h: 112, z: 76 },
  mesita: { w: 94, h: 94, z: 44 }, cama: { w: 210, h: 150, z: 56 }, estanteria: { w: 74, h: 210, z: 175 },
  armario: { w: 150, h: 78, z: 205 }, nevera: { w: 90, h: 90, z: 165 }, lavadora: { w: 90, h: 90, z: 88 },
  muebleTv: { w: 170, h: 68, z: 62 }, cajas: { w: 92, h: 92, z: 112 },
  piano: { w: 170, h: 90, z: 100 }, libros: { w: 72, h: 72, z: 140 }, banera: { w: 180, h: 92, z: 70 }, reloj: { w: 76, h: 76, z: 190 },
};
// Más muebles medianos que altísimos (si no, todo es un escalón imposible)
const TEMAS_LAVA = {
  super: {
    m: { estante: { w: 230, h: 76, z: 150 }, cajera: { w: 180, h: 92, z: 72 }, carro: { w: 120, h: 84, z: 82 }, congelador: { w: 210, h: 104, z: 66 }, palet: { w: 124, h: 124, z: 46 }, latas: { w: 88, h: 88, z: 128 }, fruta: { w: 176, h: 116, z: 60 }, maquina: { w: 96, h: 86, z: 188 }, carne: { w: 200, h: 90, z: 94 }, cestas: { w: 80, h: 80, z: 104 } },
    bajos: ['palet', 'palet', 'congelador', 'congelador', 'fruta', 'cajera', 'cajera', 'carro'], medios: ['carro', 'carne', 'carne', 'latas', 'latas', 'cestas', 'cestas'], altos: ['estante', 'estante', 'estante', 'maquina'],
  },
  cole: {
    m: { pupitre: { w: 116, h: 88, z: 64 }, taquillas: { w: 170, h: 66, z: 176 }, mesaProfe: { w: 176, h: 96, z: 74 }, mochilas: { w: 96, h: 96, z: 44 }, potro: { w: 160, h: 78, z: 100 }, colchoneta: { w: 210, h: 126, z: 38 }, libros: { w: 76, h: 76, z: 140 }, banco: { w: 200, h: 66, z: 46 }, pizarra: { w: 170, h: 60, z: 160 }, plinto: { w: 120, h: 74, z: 116 }, esqueleto: { w: 78, h: 78, z: 180 } },
    bajos: ['pupitre', 'pupitre', 'pupitre', 'colchoneta', 'colchoneta', 'banco', 'mochilas', 'mesaProfe'], medios: ['potro', 'potro', 'plinto', 'plinto', 'libros', 'mesaProfe'], altos: ['taquillas', 'taquillas', 'pizarra', 'esqueleto'],
  },
  barco: {
    m: { barril: { w: 84, h: 84, z: 90 }, cajon: { w: 108, h: 108, z: 100 }, canon: { w: 164, h: 92, z: 62 }, bote: { w: 216, h: 112, z: 58 }, cofre: { w: 132, h: 86, z: 64 }, cofa: { w: 104, h: 104, z: 185 }, timon: { w: 110, h: 96, z: 140 }, cuerdas: { w: 96, h: 96, z: 42 }, jaula: { w: 96, h: 96, z: 122 }, hamaca: { w: 200, h: 90, z: 74 }, escotilla: { w: 150, h: 150, z: 44 } },
    bajos: ['cofre', 'cofre', 'canon', 'bote', 'bote', 'cuerdas', 'escotilla', 'escotilla', 'hamaca'], medios: ['barril', 'barril', 'barril', 'cajon', 'cajon', 'jaula'], altos: ['cofa', 'cofa', 'timon'],
  },
};
const BAJOS = ['sofa', 'sofa', 'sillon', 'mesita', 'cama', 'muebleTv', 'banera', 'mesa'], MEDIOS = ['mesa', 'lavadora', 'lavadora', 'cajas', 'cajas', 'piano', 'piano', 'libros'], ALTOS = ['estanteria', 'armario', 'nevera', 'reloj', 'libros'];

// Tamaño de la casa según los jugadores
function tamSalon(n) { return n <= 4 ? [1740, 1160] : n <= 6 ? [2030, 1450] : n <= 8 ? [2320, 1450] : [2610, 1740]; }
const mezcla = (l) => { for (let k = l.length - 1; k > 0; k--) { const q = Math.floor(Math.random() * (k + 1)); [l[k], l[q]] = [l[q], l[k]]; } return l; };

function construirSalon(n, tema = 'casa') {
  const [W, H] = tamSalon(n), TL = TEMAS_LAVA[tema], MU = TL ? TL.m : MUEBLES, LB = TL ? TL.bajos : BAJOS, LM = TL ? TL.medios : MEDIOS, LA = TL ? TL.altos : ALTOS;
  const C = 290, cols = Math.floor(W / C), filas = Math.floor(H / C);
  const ocupado = new Set(), plats = [], barras = [], usa = (c, f) => ocupado.add(`${c},${f}`), libre = (c, f) => c >= 0 && f >= 0 && c < cols && f < filas && !ocupado.has(`${c},${f}`);
  // mesas grandes redondas con su barra giratoria (en el centro; 2 si la casa es grande)
  const grandes = cols >= 7 ? [[Math.floor(cols / 3) - 1, Math.floor(filas / 2) - 1], [Math.floor(2 * cols / 3), Math.floor(filas / 2) - 1]] : [[Math.floor(cols / 2) - 1, Math.floor(filas / 2) - 1]];
  for (const [c, f] of grandes) {
    for (const [dc, df] of [[0, 0], [1, 0], [0, 1], [1, 1]]) usa(c + dc, f + df);
    const x = (c + 1) * C, y = (f + 1) * C;
    plats.push({ x, y, w: 450, h: 450, z: 70, tipo: 'mesaGrande' });
    barras.push({ x, y, largo: 215, z: 70, vel: elegir([-1, 1]) * azar(1.2, 1.6), fase: azar(0, 6.28) });
  }
  const celdas = () => { const l = []; for (let c = 0; c < cols; c++) for (let f = 0; f < filas; f++) if (libre(c, f)) l.push([c, f]); return mezcla(l); };
  const total = cols * filas;
  // alfombras voladoras: van y vienen por dos casillas seguidas
  let q = Math.max(1, Math.round(total / 14));
  for (const [c, f] of celdas()) {
    if (!q) break;
    const v = elegir([[1, 0], [0, 1]]); if (!libre(c, f) || !libre(c + v[0], f + v[1])) continue;
    usa(c, f); usa(c + v[0], f + v[1]); q--;
    const x = (c + 0.5 + v[0] * 0.5) * C, y = (f + 0.5 + v[1] * 0.5) * C, w = 170, h = 130;
    plats.push({ x, y, w, h, z: Math.round(azar(100, 150)), tipo: 'alfombra', fina: 1, mov: { ax: v[0] * (C - w / 2 - 12), ay: v[1] * (C - h / 2 - 12), w: azar(0.75, 1.05), f: azar(0, 6.28) } });
  }
  const pon = (cuantos, fn) => { for (const [c, f] of celdas().slice(0, cuantos)) { usa(c, f); fn((c + 0.5) * C, (f + 0.5) * C); } };
  // mesas sujetas con globos: suben y bajan
  pon(Math.max(1, Math.round(total / 13)), (x, y) => plats.push({ x, y, w: 150, h: 150, z: 145, tipo: 'globos', fina: 1, sube: { a: 48, w: azar(0.8, 1.2), f: azar(0, 6.28) } }));
  // camas elásticas
  pon(Math.max(1, Math.round(total / 13)), (x, y) => plats.push({ x: x + azar(-30, 30), y: y + azar(-30, 30), w: 170, h: 170, z: 62, tipo: 'elastica', muelle: 1 }));
  // cosas frágiles: mesa de cristal o torre de platos (se hunden al pisarlas)
  pon(Math.max(2, Math.round(total / 9)), (x, y) => { const alto = Math.random() < 0.5; plats.push({ x: x + azar(-40, 40), y: y + azar(-40, 40), w: alto ? 100 : 170, h: alto ? 100 : 120, z: alto ? 124 : 80, tipo: alto ? 'platos' : 'cristal', fragil: 1 }); });
  // y en las demás casillas, un mueble normal: mitad bajos, luego medianos y algunos altísimos
  const resto = celdas(), nAltos = Math.max(3, Math.round(resto.length * 0.27)), nMedios = Math.round(resto.length * 0.36);
  resto.forEach(([c, f], k) => {
    const tipo = elegir(k < nAltos ? LA : k < nAltos + nMedios ? LM : LB), m = MU[tipo], girado = Math.random() < 0.5;
    const w = Math.min(girado ? m.h : m.w, C - 34), h = Math.min(girado ? m.w : m.h, C - 34);
    plats.push({ x: Math.round((c + 0.5) * C + azar(-1, 1) * (C - w - 34) / 2), y: Math.round((f + 0.5) * C + azar(-1, 1) * (C - h - 34) / 2), w, h, z: m.z, tipo });
  });
  // en los cruces entre casillas: sacos de boxeo colgando y géiseres de lava
  const cruces = []; for (let c = 1; c < cols; c++) for (let f = 1; f < filas; f++) if (!grandes.some(([a, b]) => c === a + 1 && f === b + 1)) cruces.push([c * C, f * C]);
  mezcla(cruces);
  const choca = (x, y, r) => plats.some((p) => !p.fina && Math.abs(p.x - x) < p.w / 2 + r && Math.abs(p.y - y) < p.h / 2 + r);
  const nS = Math.max(2, Math.round(total / 9)), nG = Math.max(2, Math.round(total / 9));
  const sacos = cruces.slice(0, nS).map(([x, y]) => ({ x, y, r: 30, zAbajo: 40, zArriba: 200, amp: azar(80, 115), w: azar(1.4, 1.9), fase: azar(0, 6.28), dir: elegir([0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) }));
  const geiseres = cruces.slice(nS).filter(([x, y]) => !choca(x, y, 20)).slice(0, nG).map(([x, y]) => ({ x, y, r: 40, alto: 250, per: azar(6, 8.5), f: azar(0, 8) }));
  // ventiladores en dos paredes que empujan hacia dentro
  const vientos = [
    { x: 150, y: H / 2, w: 300, h: 500, dx: 1, dy: 0, f: 560, pared: 'izq' },
    { x: W - 150, y: H / 2, w: 300, h: 500, dx: -1, dy: 0, f: 560, pared: 'der' },
  ];
  return { tema, ancho: W, alto: H, plats, sacos, barras, vientos, geiseres, caidas: {} };
}

const PREMIOS = ['triple', 'rapido', 'pluma'];

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.eventos = [];
    this.datos = jugadores;
    this.puntos = new Map(jugadores.map((d) => [d.id, 0]));
    this.jugadores = new Map();
    this.ronda = 0;
    this.stats = new Map(jugadores.map((d) => [d.id, { ganadas: 0, saltos: 0, dobles: 0, sacos: 0, barras: 0, empujones: 0, soplidos: 0, venganzas: 0, primero: 0, tiempo: 0, monedas: 0, muelles: 0 }]));
    this.nuevaRonda();
  }

  nuevaRonda() {
    this.ronda++;
    if (!this.ordenTemas) this.ordenTemas = mezcla(['casa', 'super', 'cole', 'barco']);
    this.mapa = construirSalon(this.datos.length, this.ajustes.mapa && this.ajustes.mapa !== 'azar' ? this.ajustes.mapa : this.ordenTemas[(this.ronda - 1) % 4]);
    this.t = 0;
    this.fase = 'cuenta';
    this.tFase = 0;
    this.muertos = [];
    this.faseDif = 0; this.aviso42 = false; this.bolas = []; this.tBola = 0;
    this.monedas = []; this.idMon = 0; this.tMon = 2; this.premios = []; this.tPre = 9; this.tHunde = 6; this.dado = new Map();
    // cada uno empieza encima de un mueble distinto (de los que no son muy altos)
    const enViento = (p) => this.mapa.vientos.some((w) => Math.abs(p.x - w.x) < w.w / 2 + 40 && Math.abs(p.y - w.y) < w.h / 2 + 40);
    const normal = (p) => p.tipo !== 'mesaGrande' && !p.fina && !p.fragil && !p.muelle;
    let sitios = mezcla(this.mapa.plats.filter((p) => normal(p) && p.z >= 40 && p.z <= 145 && !enViento(p)));
    if (sitios.length < 2) sitios = this.mapa.plats.filter(normal);
    const viejos = this.jugadores;
    this.jugadores = new Map();
    this.datos.forEach((d, i) => {
      const s = sitios[i % sitios.length];
      this.jugadores.set(d.id, {
        id: d.id, nombre: d.nombre, x: s.x + (i >= sitios.length ? 20 : 0), y: s.y, z: s.z, vx: 0, vy: 0, vz: 0,
        suelo: s.z, sobre: this.mapa.plats.indexOf(s), tSobre: 0, saltos: 0, maxSaltos: 2, mortal: 0, hunde: 0, pluma: 0, rapido: 0, triple: 0, coyote: 0, guarda: 0, antA: false, antB: false, aturdido: 0, cdEmpujon: 0, empujando: 0, dir: { x: 1, y: 0 },
        fantasma: false, cdSoplido: 0, giro: 0, entrada: { x: 0, y: 0, a: false, b: false, r: 0 },
        sopladoPor: null, tSoplido: -9, golpeados: new Set(), c: 'feliz',
        stats: this.stats.get(d.id) || viejos.get(d.id)?.stats,
      });
    });
    this.eventos.push({ t: 'ronda', n: this.ronda, total: this.ajustes.rondas, datos: this.datosMapa() });
  }

  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    this.datos.push(d);
    this.puntos.set(d.id, this.puntos.get(d.id) || 0);
    if (!this.stats.has(d.id)) this.stats.set(d.id, { ganadas: 0, saltos: 0, dobles: 0, sacos: 0, barras: 0, empujones: 0, soplidos: 0, venganzas: 0, primero: 0, tiempo: 0, monedas: 0, muelles: 0 });
    // quien llega a mitad de ronda empieza de fantasma
    this.jugadores.set(d.id, { id: d.id, nombre: d.nombre, x: this.mapa.ancho / 2, y: this.mapa.alto / 2, z: 190, vx: 0, vy: 0, vz: 0, suelo: null, sobre: -1, tSobre: 0, saltos: 2, maxSaltos: 2, mortal: 0, hunde: 0, pluma: 0, rapido: 0, triple: 0, coyote: 0, guarda: 0,
      antA: false, antB: false, aturdido: 0, cdEmpujon: 0, empujando: 0, dir: { x: 1, y: 0 }, fantasma: true, cdSoplido: 0, giro: 0,
      entrada: { x: 0, y: 0, a: false, b: false, r: 0 }, sopladoPor: null, tSoplido: -9, golpeados: new Set(), c: 'feliz', stats: this.stats.get(d.id) });
  }

  quitarJugador(id) {
    this.jugadores.delete(id);
    this.datos = this.datos.filter((d) => d.id !== id);
  }

  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = e; }

  vivos() { return [...this.jugadores.values()].filter((j) => !j.fantasma); }

  morir(j) {
    j.fantasma = true; j.suelo = null; j.sobre = -1; j.vz = 0; j.saltos = 2;
    this.muertos.push(j.id);
    const vivosAntes = this.datos.length;
    // puntos: tantos como los que ya habían caído antes que tú
    this.puntos.set(j.id, (this.puntos.get(j.id) || 0) + (this.muertos.length - 1));
    if (this.muertos.length === 1 && vivosAntes > 1) j.stats.primero++;
    // ¿lo tiró un fantasma soplando? venganza
    let por = null;
    if (j.sopladoPor && this.t - j.tSoplido < 2.5) {
      por = j.sopladoPor;
      const f = this.jugadores.get(por);
      if (f) { f.stats.venganzas++; this.puntos.set(por, (this.puntos.get(por) || 0) + 1); }
    }
    this.eventos.push({ t: 'cae', id: j.id, por, x: r1(j.x), y: r1(j.y), quedan: this.vivos().length });
  }

  actualizar(dt) {
    this.tFase += dt;
    if (this.fase === 'cuenta') { if (this.tFase > 3.5) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } }
    if (this.fase === 'finRonda') {
      for (const j of this.jugadores.values()) if (j.hunde > 0) j.hunde = Math.max(0, j.hunde - dt);
      if (this.tFase > 5) { if (this.ronda >= this.ajustes.rondas) { this.fase = 'fin'; this.tFase = 0; } else this.nuevaRonda(); }
      return;
    }
    if (this.fase === 'fin') return;
    const jugando = this.fase === 'juego';
    if (jugando) this.t += dt;
    // dificultad progresiva: avisos al cambiar de fase y cuando sube la lava
    const fz = compLava.fase(this.t);
    if (jugando && fz > (this.faseDif || 0)) { this.faseDif = fz; this.eventos.push({ t: 'dificultad', n: fz }); }
    if (jugando && this.t >= 43 && !this.aviso42) { this.aviso42 = true; this.eventos.push({ t: 'subeLava' }); }
    // fase MUY DIFÍCIL: caen bolas de fuego (avisan con un círculo rojo antes de caer)
    if (jugando && fz === 2) this.bolasDeFuego(dt);
    if (jugando) this.muebles(dt, fz);
    if (jugando) this.cosas(dt);

    for (const j of this.jugadores.values()) {
      const e = jugando ? j.entrada : { x: 0, y: 0, a: false, b: false, r: j.entrada.r };
      j.giro = e.r || 0;
      const mov = fps.girarEntrada({ x: e.x, y: e.y }, j.giro);
      j.cdSoplido = Math.max(0, j.cdSoplido - dt);
      // fantasma: A = soplar
      if (j.fantasma && !(j.hunde > 0) && e.a && !j.antA && j.cdSoplido === 0 && jugando) this.soplar(j);
      j.pluma = Math.max(0, j.pluma - dt); j.rapido = Math.max(0, j.rapido - dt); j.triple = Math.max(0, j.triple - dt); j.maxSaltos = j.triple > 0 ? 3 : 2;
      j.mortal = jugando && !j.fantasma ? 1 : 0;          // en la cuenta atrás no pasa nada
      const ev = compLava.pasoLava(j, { x: mov.x, y: mov.y, a: j.fantasma ? false : e.a, b: j.fantasma ? false : e.b }, this.mapa, this.t, dt);
      if (j.fantasma) j.antA = !!e.a;
      for (const s of ev) {
        if (s === 'salto') j.stats.saltos++;
        if (s === 'doble') j.stats.dobles++;
        if (s === 'saco') { j.stats.sacos++; this.eventos.push({ t: 'saco', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
        if (s === 'barra') { j.stats.barras++; this.eventos.push({ t: 'barra', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
        if (s === 'muelle') { j.stats.muelles++; this.eventos.push({ t: 'muelle', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), i: this.mapa.plats.findIndex((p) => p.muelle && Math.abs(p.x - j.x) < p.w && Math.abs(p.y - j.y) < p.h) }); }
        if (s === 'geiser') this.eventos.push({ t: 'geiser', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) });
        if (s === 'muere') { j.cayendo = true; j.fantasma = false; }
        if (s === 'empujon') { j.golpeados = new Set(); this.eventos.push({ t: 'empujon', id: j.id }); }
      }
      j.c = j.fantasma ? 'feliz' : j.aturdido > 0 ? 'mareo' : j.vz > 200 ? 'celebra' : j.suelo === null && j.vz < -500 ? 'susto' : 'feliz';
    }
    // empujones entre vivos
    for (const a of this.jugadores.values()) {
      if (a.fantasma || a.empujando <= 0) continue;
      for (const b of this.jugadores.values()) {
        if (b === a || b.fantasma || a.golpeados.has(b.id)) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < compLava.LAVA.R * 2 + 18 && Math.abs(a.z - b.z) < 60) {
          a.golpeados.add(b.id);
          b.vx = a.dir.x * 580; b.vy = a.dir.y * 580; b.vz = 340; b.suelo = null; b.sobre = -1; b.saltos = 1; b.aturdido = 0.34;
          a.stats.empujones++;
          b.sopladoPor = a.id; b.tSoplido = this.t;   // si cae, cuenta como suyo (sin venganza: está vivo)
          this.eventos.push({ t: 'golpe', id: b.id, de: a.id, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
        }
      }
    }
    // ¿alguien ha tocado la lava?
    if (jugando) {
      for (const j of this.jugadores.values()) {
        if (j.fantasma) continue;
        j.stats.tiempo += dt;
        if (j.cayendo) { j.cayendo = false; if (j.sopladoPor && !this.jugadores.get(j.sopladoPor)?.fantasma) j.sopladoPor = null; this.morir(j); }
      }
      // fin de ronda: queda uno (o ninguno), o se acaba el tiempo
      const vivos = this.vivos();
      const total = this.jugadores.size;
      if ((total > 1 && vivos.length <= 1) || vivos.length === 0 || this.t >= T_MAX) {
        for (const g of vivos) { this.puntos.set(g.id, (this.puntos.get(g.id) || 0) + total - 1 + 2); g.stats.ganadas++; }
        this.fase = 'finRonda'; this.tFase = 0;
        this.eventos.push({ t: 'finRonda', n: this.ronda, ganadores: vivos.map((g) => g.id) });
      }
    }
  }

  // ---------- muebles que se hunden ----------
  hundir(i, siempre = 0) {
    const c = this.mapa.caidas[i]; if (c && (!siempre || c[1])) return;
    this.mapa.caidas[i] = [Math.round(this.t * 100) / 100, siempre];
    this.eventos.push({ t: 'tiembla', i, s: siempre });
  }
  muebles(dt, fz) {
    const M = this.mapa, H = compLava.HUNDE;
    // los que ya han vuelto a salir
    for (const i of Object.keys(M.caidas)) { const c = M.caidas[i]; if (!c[1] && this.t > c[0] + H.AVISO + H.VUELVE + 0.9) delete M.caidas[i]; }
    const limite = [8, 6.5, 5][fz];                      // segundos quieto en el mismo mueble
    for (const j of this.jugadores.values()) {
      if (j.fantasma || j.sobre < 0 || j.suelo === null) { if (j.suelo === null) j.tAire = (j.tAire || 0) + dt; continue; }
      if (j.sobre !== j.antSobre) { j.antSobre = j.sobre; j.tSobre = 0; }
      j.tSobre += dt;
      const p = M.plats[j.sobre];
      if (p.fragil && j.tSobre > 0.12) this.hundir(j.sobre);
      // la mesa grande del centro aguanta más (ya tiene la barra)
      else if (!p.mov && !p.sube && j.tSobre > limite * (p.tipo === 'mesaGrande' ? 1.8 : 1)) { this.hundir(j.sobre); j.tSobre = 0; }
    }
    // fase difícil: cada pocos segundos se hunde un mueble para siempre (siempre quedan unos cuantos)
    if (fz === 2 && this.t > compLava.T_DIFICIL + 8) {
      this.tHunde -= dt;
      if (this.tHunde <= 0) {
        this.tHunde = Math.max(2.6, 5.5 - (this.t - 68) * 0.05);
        const quedan = M.plats.map((p, i) => i).filter((i) => !(M.caidas[i] && M.caidas[i][1])), min = this.t > 120 ? 0 : 4;
        if (quedan.length > min) this.hundir(elegir(quedan), 1);
      }
    }
  }

  // ---------- monedas y premios encima de los muebles ----------
  cosas(dt) {
    const nivel = compLava.nivelLava(this.t), M = this.mapa;
    const sitio = () => { const l = M.plats.map((p, i) => i).filter((i) => !M.caidas[i] && M.plats[i].z > nivel + 15 && !this.monedas.some((m) => m.i === i) && !this.premios.some((m) => m.i === i)); return l.length ? elegir(l) : null; };
    this.tMon -= dt; this.tPre -= dt;
    if (this.tMon <= 0 && this.monedas.length < 3 + this.jugadores.size) { this.tMon = 1.6; const i = sitio(); if (i !== null) { const p = M.plats[i]; this.monedas.push({ id: ++this.idMon, i, dx: Math.round(azar(-0.3, 0.3) * p.w), dy: Math.round(azar(-0.3, 0.3) * p.h) }); } }
    if (this.tPre <= 0 && this.premios.length < 2) { this.tPre = 9; const i = sitio(); if (i !== null) this.premios.push({ id: ++this.idMon, i, dx: 0, dy: 0, k: elegir(PREMIOS) }); }
    const coge = (m) => {
      if (M.caidas[m.i] && compLava.hundido(M, m.i, this.t) > 30) return null;
      const q = compLava.posPlat(M, m.i, this.t); if (q.z < nivel) return null;
      for (const j of this.jugadores.values()) if (!j.fantasma && Math.hypot(j.x - q.x - m.dx, j.y - q.y - m.dy) < 46 && Math.abs(j.z - q.z) < 55) return j;
      return undefined;
    };
    this.monedas = this.monedas.filter((m) => { const j = coge(m); if (j === undefined) return true; if (j) { this.puntos.set(j.id, (this.puntos.get(j.id) || 0) + 1); j.stats.monedas++; this.eventos.push({ t: 'moneda', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); } return false; });
    this.premios = this.premios.filter((m) => {
      const j = coge(m); if (j === undefined) return true;
      if (j) { if (m.k === 'triple') j.triple = 12; if (m.k === 'rapido') j.rapido = 10; if (m.k === 'pluma') j.pluma = 12; this.eventos.push({ t: 'premio', id: j.id, k: m.k, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
      return false;
    });
  }

  bolasDeFuego(dt) {
    const B = compLava.BOLA;
    this.tBola -= dt;
    if (this.tBola <= 0) {
      const vivos = this.vivos();
      this.tBola = Math.max(0.6, 1.9 - vivos.length * 0.1 - (this.t - 60) * 0.006);
      // la mayoría van a por alguien (un poco desviadas); otras, a cualquier sitio
      let x, y;
      if (vivos.length && Math.random() < 0.6) { const o = vivos[Math.floor(Math.random() * vivos.length)]; x = o.x + (Math.random() - 0.5) * 120 + o.vx * 0.6; y = o.y + (Math.random() - 0.5) * 120 + o.vy * 0.6; }
      else { x = Math.random() * this.mapa.ancho; y = Math.random() * this.mapa.alto; }
      x = Math.max(40, Math.min(this.mapa.ancho - 40, x)); y = Math.max(40, Math.min(this.mapa.alto - 40, y));
      this.bolas.push({ x, y, cae: this.t + B.AVISO });
    }
    this.bolas = this.bolas.filter((b) => {
      if (this.t < b.cae) return true;
      for (const j of this.jugadores.values()) {
        if (j.fantasma) continue;
        const d = Math.hypot(j.x - b.x, j.y - b.y);
        if (d > B.R + compLava.LAVA.R) continue;
        const nx = (j.x - b.x) / (d || 1), ny = (j.y - b.y) / (d || 1);
        j.vx = nx * 560; j.vy = ny * 560; j.vz = 540; j.suelo = null; j.sobre = -1; j.saltos = 1; j.aturdido = 0.35;
        j.sopladoPor = null;
      }
      this.eventos.push({ t: 'impacto', x: r1(b.x), y: r1(b.y) });
      return false;
    });
  }

  // El fantasma sopla: empuja a los vivos que tiene delante
  soplar(j) {
    j.cdSoplido = CD_SOPLIDO;
    j.stats.soplidos++;
    const dx = Math.cos(j.giro), dy = Math.sin(j.giro);
    for (const o of this.jugadores.values()) {
      if (o.fantasma) continue;
      const ox = o.x - j.x, oy = o.y - j.y, d = Math.hypot(ox, oy);
      if (d > 300 || d < 1) continue;
      if ((ox * dx + oy * dy) / d < Math.cos(0.6)) continue;
      const k = 1 - d / 300 * 0.5;
      o.vx += (ox / d) * 520 * k; o.vy += (oy / d) * 520 * k;
      if (o.suelo !== null) { o.vz = 220; o.suelo = null; o.sobre = -1; o.saltos = 1; }
      o.aturdido = Math.max(o.aturdido, 0.3);
      o.sopladoPor = j.id; o.tSoplido = this.t;
    }
    this.eventos.push({ t: 'soplido', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), a: r2(j.giro) });
  }

  datosMapa() { return { mapa: this.mapa }; }

  datosIniciales() {
    return {
      modo: 'lava', ...this.datosMapa(), botones: info.botones, reglas: { saltar: null, empujar: null },
      ronda: this.ronda, rondas: this.ajustes.rondas,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      jug.push({
        id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), vx: r2(j.vx / 60), vy: r2(j.vy / 60), vz: r1(j.vz), c: j.c,
        m: 0, g: this.fase !== 'juego' ? 1 : 0, r: r2(j.giro),
        fa: j.fantasma ? 1 : 0, mu: r2(j.hunde || 0), pl: j.pluma > 0 ? 1 : 0, ra: j.rapido > 0 ? 1 : 0, tr: j.triple > 0 ? 1 : 0, so: j.sobre, ts: r1(j.tSobre || 0), su: j.suelo === null ? -1 : r1(j.suelo), sa: j.saltos, at: r2(j.aturdido),
        ce: r2(j.cdEmpujon / 1.4), cs: r2(j.cdSoplido / CD_SOPLIDO), em: j.empujando > 0 ? 1 : 0,
      });
    }
    return {
      t: Date.now(), tj: r2(this.t), f: this.fase, tf: r1(this.tFase), rn: this.ronda,
      tiempo: this.fase === 'juego' ? Math.max(0, Math.ceil(T_MAX - this.t)) : null,
      j: jug, pts: Object.fromEntries(this.puntos),
      bo: (this.bolas || []).map((b) => [r1(b.x), r1(b.y), r2(b.cae - this.t)]),
      ca: this.mapa.caidas, mo: this.monedas.map((m) => [m.id, m.i, m.dx, m.dy]), re: this.premios.map((m) => [m.id, m.i, m.dx, m.dy, m.k]),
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
    premio('Rey del sofá', (n) => `Ha ganado ${pl(n, 'ronda', 'rondas')}`, 'ganadas');
    premio('Canguro', (n) => pl(n, 'doble salto', 'dobles saltos'), 'dobles');
    premio('Coleccionista', (n) => pl(n, 'moneda', 'monedas'), 'monedas');
    premio('Muelle humano', (n) => pl(n, 'rebote', 'rebotes') + ' en la cama elástica', 'muelles');
    premio('Saco de boxeo', (n) => `Ha rebotado en ${pl(n, 'saco', 'sacos')}`, 'sacos');
    premio('Barrido', (n) => `La barra le ha tirado ${pl(n, 'vez', 'veces')}`, 'barras');
    premio('Matón', (n) => pl(n, 'empujón', 'empujones'), 'empujones');
    premio('Fantasma vengativo', (n) => `Ha tirado soplando a ${pl(n, 'vivo', 'vivos')}`, 'venganzas');
    premio('Primero en caer', (n) => `Primero en la lava ${pl(n, 'vez', 'veces')}`, 'primero');
    const punt = (j) => this.puntos.get(j.id) || 0;
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    return { titulo: 'El suelo es lava', premios, ranking: niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id)) };
  }

  destruir() {}
}

module.exports = { info, Juego };
