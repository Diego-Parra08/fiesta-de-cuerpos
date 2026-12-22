// ============================================================
//  server/modos/lava.js — EL SUELO ES LAVA (3D, tercera persona)
// ------------------------------------------------------------
//  Un salón enorme lleno de muebles. El suelo es lava y además va
//  SUBIENDO: cada 25 s tapa los muebles más bajos. Hay que saltar
//  de mueble en mueble (con DOBLE SALTO) y no caerse.
//  Obstáculos: sacos de boxeo que se balancean (rebotas), barras
//  que giran como la aguja de un reloj encima de las mesas grandes
//  (hay que saltarlas) y ventiladores que te empujan.
//  Si te caes, eres un FANTASMA: vuelas por encima y puedes SOPLAR
//  para empujar a los vivos. El último en pie gana la ronda.
//  Botones: A = SALTAR (doble salto en el aire), B = EMPUJAR.
//  Fantasma: A = SOPLAR.
// ============================================================

const { lava: compLava, fps } = require('../compartido');

const info = {
  id: 'lava',
  nombre: 'El suelo es lava',
  minJugadores: 1,
  botones: [{ id: 'a', texto: 'SALTAR' }, { id: 'b', texto: 'EMPUJAR' }],
  ajustes: [
    { clave: 'rondas', nombre: 'Rondas', tipo: 'opciones', defecto: 3,
      opciones: [{ v: 3, t: '3' }, { v: 5, t: '5' }] },
  ],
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
  sofa: { w: 220, h: 90, z: 40 }, sillon: { w: 100, h: 95, z: 44 }, mesa: { w: 170, h: 110, z: 76 },
  mesita: { w: 90, h: 90, z: 44 }, cama: { w: 210, h: 150, z: 56 }, estanteria: { w: 70, h: 210, z: 175 },
  armario: { w: 150, h: 70, z: 205 }, nevera: { w: 85, h: 85, z: 165 }, lavadora: { w: 85, h: 85, z: 88 },
  muebleTv: { w: 170, h: 60, z: 62 }, cojin: { w: 75, h: 75, z: 20 }, cajas: { w: 85, h: 85, z: 112 },
  piano: { w: 170, h: 85, z: 100 }, libros: { w: 60, h: 60, z: 135 },
};
// Más muebles medianos que altísimos (si no, todo es un escalón imposible)
const BOLSA = ['sofa', 'sofa', 'sillon', 'mesa', 'mesa', 'mesita', 'cama', 'estanteria', 'armario', 'nevera', 'lavadora', 'lavadora', 'muebleTv', 'cojin', 'cajas', 'cajas', 'piano', 'libros'];

// Tamaño del salón según los jugadores
function tamSalon(n) { return n <= 4 ? [1800, 1200] : n <= 6 ? [2100, 1500] : n <= 8 ? [2400, 1500] : [2700, 1800]; }

function construirSalon(n) {
  const [W, H] = tamSalon(n);
  const C = 300, cols = Math.floor(W / C), filas = Math.floor(H / C);
  const ocupado = new Set();
  const plats = [], barras = [];
  // mesas grandes redondas con su barra giratoria (en el centro; 2 si el salón es grande)
  const grandes = cols >= 7 ? [[Math.floor(cols / 3) - 1, Math.floor(filas / 2) - 1], [Math.floor(2 * cols / 3), Math.floor(filas / 2) - 1]] : [[Math.floor(cols / 2) - 1, Math.floor(filas / 2) - 1]];
  for (const [c, f] of grandes) {
    for (const [dc, df] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ocupado.add(`${c + dc},${f + df}`);
    const x = (c + 1) * C, y = (f + 1) * C;
    plats.push({ x, y, w: 470, h: 470, z: 70, tipo: 'mesaGrande' });
    barras.push({ x, y, largo: 225, z: 70, vel: elegir([-1, 1]) * azar(1.3, 1.8), fase: azar(0, 6.28) });
  }
  // un mueble por casilla (con un poco de desorden)
  for (let c = 0; c < cols; c++) for (let f = 0; f < filas; f++) {
    if (ocupado.has(`${c},${f}`)) continue;
    const tipo = elegir(BOLSA), m = MUEBLES[tipo];
    const girado = Math.random() < 0.5 && tipo !== 'estanteria' && tipo !== 'armario' ? false : Math.random() < 0.5;
    let w = girado ? m.h : m.w, h = girado ? m.w : m.h;
    w = Math.min(w, C - 30); h = Math.min(h, C - 30);
    const x = (c + 0.5) * C + azar(-1, 1) * (C - w - 30) / 2 + (W - cols * C) / 2;
    const y = (f + 0.5) * C + azar(-1, 1) * (C - h - 30) / 2 + (H - filas * C) / 2;
    plats.push({ x: Math.round(x), y: Math.round(y), w, h, z: m.z, tipo });
  }
  // sacos de boxeo colgando entre muebles
  const sacos = [];
  const nSacos = Math.max(3, Math.round(cols * filas / 7));
  for (let k = 0; k < nSacos; k++) {
    const c = 1 + Math.floor(Math.random() * (cols - 1)), f = 1 + Math.floor(Math.random() * (filas - 1));
    sacos.push({ x: c * C + (W - cols * C) / 2, y: f * C + (H - filas * C) / 2, r: 30, zAbajo: 25, zArriba: 240, amp: azar(90, 130), w: azar(1.5, 2.2), fase: azar(0, 6.28), dir: elegir([0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) });
  }
  // ventiladores en dos paredes que empujan hacia dentro
  const vientos = [
    { x: 160, y: H / 2, w: 320, h: 520, dx: 1, dy: 0, f: 650, pared: 'izq' },
    { x: W - 160, y: H / 2, w: 320, h: 520, dx: -1, dy: 0, f: 650, pared: 'der' },
  ];
  return { ancho: W, alto: H, plats, sacos, barras, vientos };
}

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.eventos = [];
    this.datos = jugadores;
    this.puntos = new Map(jugadores.map((d) => [d.id, 0]));
    this.jugadores = new Map();
    this.ronda = 0;
    this.stats = new Map(jugadores.map((d) => [d.id, { ganadas: 0, saltos: 0, dobles: 0, sacos: 0, barras: 0, empujones: 0, soplidos: 0, venganzas: 0, primero: 0, tiempo: 0 }]));
    this.nuevaRonda();
  }

  nuevaRonda() {
    this.ronda++;
    this.mapa = construirSalon(this.datos.length);
    this.t = 0;
    this.fase = 'cuenta';
    this.tFase = 0;
    this.muertos = [];
    this.faseDif = 0; this.aviso42 = false; this.bolas = []; this.tBola = 0;
    // cada uno empieza encima de un mueble distinto (de los que no son muy altos)
    const enViento = (p) => this.mapa.vientos.some((w) => Math.abs(p.x - w.x) < w.w / 2 + 40 && Math.abs(p.y - w.y) < w.h / 2 + 40);
    let sitios = this.mapa.plats.filter((p) => p.z >= 40 && p.z <= 120 && p.tipo !== 'mesaGrande' && !enViento(p)).sort(() => Math.random() - 0.5);
    if (sitios.length < 2) sitios = this.mapa.plats.filter((p) => p.tipo !== 'mesaGrande');
    const viejos = this.jugadores;
    this.jugadores = new Map();
    this.datos.forEach((d, i) => {
      const s = sitios[i % sitios.length];
      this.jugadores.set(d.id, {
        id: d.id, nombre: d.nombre, x: s.x + (i >= sitios.length ? 20 : 0), y: s.y, z: s.z, vx: 0, vy: 0, vz: 0,
        suelo: s.z, saltos: 0, antA: false, antB: false, aturdido: 0, cdEmpujon: 0, empujando: 0, dir: { x: 1, y: 0 },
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
    if (!this.stats.has(d.id)) this.stats.set(d.id, { ganadas: 0, saltos: 0, dobles: 0, sacos: 0, barras: 0, empujones: 0, soplidos: 0, venganzas: 0, primero: 0, tiempo: 0 });
    // quien llega a mitad de ronda empieza de fantasma
    this.jugadores.set(d.id, { id: d.id, nombre: d.nombre, x: this.mapa.ancho / 2, y: this.mapa.alto / 2, z: 190, vx: 0, vy: 0, vz: 0, suelo: null, saltos: 2,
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
    j.fantasma = true; j.suelo = null; j.vz = 0; j.saltos = 2;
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
      if (this.tFase > 5) { if (this.ronda >= this.ajustes.rondas) { this.fase = 'fin'; this.tFase = 0; } else this.nuevaRonda(); }
      return;
    }
    if (this.fase === 'fin') return;
    const jugando = this.fase === 'juego';
    if (jugando) this.t += dt;
    // dificultad progresiva: avisos al cambiar de fase y cuando sube la lava
    const fz = compLava.fase(this.t);
    if (jugando && fz > (this.faseDif || 0)) { this.faseDif = fz; this.eventos.push({ t: 'dificultad', n: fz }); }
    if (jugando && this.t >= 42 && !this.aviso42) { this.aviso42 = true; this.eventos.push({ t: 'subeLava' }); }
    // fase MUY DIFÍCIL: caen bolas de fuego (avisan con un círculo rojo antes de caer)
    if (jugando && fz === 2) this.bolasDeFuego(dt);

    for (const j of this.jugadores.values()) {
      const e = jugando ? j.entrada : { x: 0, y: 0, a: false, b: false, r: j.entrada.r };
      j.giro = e.r || 0;
      const mov = fps.girarEntrada({ x: e.x, y: e.y }, j.giro);
      j.cdSoplido = Math.max(0, j.cdSoplido - dt);
      // fantasma: A = soplar
      if (j.fantasma && e.a && !j.antA && j.cdSoplido === 0 && jugando) this.soplar(j);
      const ev = compLava.pasoLava(j, { x: mov.x, y: mov.y, a: j.fantasma ? false : e.a, b: j.fantasma ? false : e.b }, this.mapa, this.t, dt);
      if (j.fantasma) j.antA = !!e.a;
      for (const s of ev) {
        if (s === 'salto') j.stats.saltos++;
        if (s === 'doble') j.stats.dobles++;
        if (s === 'saco') { j.stats.sacos++; this.eventos.push({ t: 'saco', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
        if (s === 'barra') { j.stats.barras++; this.eventos.push({ t: 'barra', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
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
          b.vx = a.dir.x * 640; b.vy = a.dir.y * 640; b.vz = 300; b.suelo = null; b.saltos = 1; b.aturdido = 0.4;
          a.stats.empujones++;
          b.sopladoPor = a.id; b.tSoplido = this.t;   // si cae, cuenta como suyo (sin venganza: está vivo)
          this.eventos.push({ t: 'golpe', id: b.id, de: a.id, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
        }
      }
    }
    // ¿alguien ha tocado la lava?
    if (jugando) {
      const nivel = compLava.nivelLava(this.t);
      for (const j of this.jugadores.values()) {
        if (j.fantasma) continue;
        j.stats.tiempo += dt;
        if (j.z <= nivel + 0.5) { if (j.sopladoPor && !this.jugadores.get(j.sopladoPor)?.fantasma) j.sopladoPor = null; this.morir(j); }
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

  bolasDeFuego(dt) {
    const B = compLava.BOLA;
    this.tBola -= dt;
    if (this.tBola <= 0) {
      const vivos = this.vivos();
      this.tBola = Math.max(0.45, 1.3 - vivos.length * 0.08);
      // la mayoría van a por alguien (un poco desviadas); otras, a cualquier sitio
      let x, y;
      if (vivos.length && Math.random() < 0.75) { const o = vivos[Math.floor(Math.random() * vivos.length)]; x = o.x + (Math.random() - 0.5) * 120 + o.vx * 0.6; y = o.y + (Math.random() - 0.5) * 120 + o.vy * 0.6; }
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
        j.vx = nx * 640; j.vy = ny * 640; j.vz = 480; j.suelo = null; j.saltos = 1; j.aturdido = 0.5;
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
      if (o.suelo !== null) { o.vz = 220; o.suelo = null; o.saltos = 1; }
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
        fa: j.fantasma ? 1 : 0, su: j.suelo === null ? -1 : r1(j.suelo), sa: j.saltos, at: r2(j.aturdido),
        ce: r2(j.cdEmpujon / 1.4), cs: r2(j.cdSoplido / CD_SOPLIDO), em: j.empujando > 0 ? 1 : 0,
      });
    }
    return {
      t: Date.now(), tj: r2(this.t), f: this.fase, tf: r1(this.tFase), rn: this.ronda,
      tiempo: this.fase === 'juego' ? Math.max(0, Math.ceil(T_MAX - this.t)) : null,
      j: jug, pts: Object.fromEntries(this.puntos),
      bo: (this.bolas || []).map((b) => [r1(b.x), r1(b.y), r2(b.cae - this.t)]),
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
