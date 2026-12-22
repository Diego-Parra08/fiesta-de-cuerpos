// ============================================================
//  server/modos/choques.js — COCHES DE CHOQUE (3D, tercera persona)
// ------------------------------------------------------------
//  Una pista de coches de choque. En cada ronda unos pocos son
//  POLICÍAS (coches blancos y azules con sirena) y el resto son
//  LADRONES. La policía tiene que chocar contra los ladrones;
//  los ladrones, escapar todo lo que puedan.
//    · Policía: +25 puntos por cada ladrón que pilla.
//    · Ladrón: +1 punto por cada segundo libre.
//  Al ladrón pillado se le pone el coche a dar vueltas y luego
//  tiene unos segundos de escudo para escapar.
//  En cada ronda cambian los papeles: todos sois policía una vez.
//  Botones: A = TURBO, B = SALTITO (para pasar por encima del aceite).
// ============================================================

const { choques } = require('../compartido');
const { COCHE, pasoCoche } = choques;

const info = {
  id: 'choques',
  nombre: 'Coches de choque',
  minJugadores: 2,
  botones: [{ id: 'a', texto: 'TURBO' }, { id: 'b', texto: 'SALTO' }],
  ajustes: [
    { clave: 'duracion', nombre: 'Duración de cada ronda', tipo: 'opciones', defecto: 90,
      opciones: [{ v: 60, t: '1 min' }, { v: 90, t: '1 min 30' }, { v: 120, t: '2 min' }] },
    { clave: 'policias', nombre: 'Policías por ronda', tipo: 'opciones', defecto: 'auto',
      opciones: [{ v: 'auto', t: 'Automático' }, { v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }] },
  ],
  equipos() { return []; },
};

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (a, b) => a + Math.random() * (b - a);
const PUNTOS_PILLADO = 25;
const T_GIRANDO = 2.2, T_ESCUDO = 2.6;

function tamPista(n) { return n <= 4 ? [2000, 1400] : n <= 6 ? [2400, 1600] : n <= 8 ? [2800, 1800] : [3200, 2000]; }

function construirPista(n) {
  const [W, H] = tamPista(n);
  // columnas en una rejilla (con un hueco grande en el centro)
  const columnas = [];
  for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.3, 0.7]) {
    if (fx === 0.5) continue;
    columnas.push({ x: Math.round(W * fx), y: Math.round(H * fy), r: 55 });
  }
  columnas.push({ x: Math.round(W * 0.5), y: Math.round(H * 0.5), r: 85 });   // la del centro, más gorda
  const flechas = [
    { x: W * 0.5, y: H * 0.14, w: 220, h: 90, ang: 0 }, { x: W * 0.5, y: H * 0.86, w: 220, h: 90, ang: Math.PI },
    { x: W * 0.1, y: H * 0.5, w: 90, h: 220, ang: Math.PI / 2 }, { x: W * 0.9, y: H * 0.5, w: 90, h: 220, ang: -Math.PI / 2 },
  ].map((f) => ({ ...f, x: Math.round(f.x), y: Math.round(f.y) }));
  const aceite = [
    { x: W * 0.33, y: H * 0.5, r: 100 }, { x: W * 0.67, y: H * 0.5, r: 100 }, { x: W * 0.5, y: H * 0.32, r: 85 },
  ].map((a) => ({ ...a, x: Math.round(a.x), y: Math.round(a.y) }));
  return { ancho: W, alto: H, columnas, flechas, aceite };
}

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.eventos = [];
    this.datos = jugadores;
    this.mapa = construirPista(jugadores.length);
    this.puntos = new Map(jugadores.map((d) => [d.id, 0]));
    this.stats = new Map(jugadores.map((d) => [d.id, { pillados: 0, pillado: 0, libre: 0, mejorHuida: 0, turbos: 0, saltos: 0, choques: 0 }]));
    this.orden = [...jugadores].sort(() => Math.random() - 0.5).map((d) => d.id);
    const n = jugadores.length;
    this.policiasPorRonda = this.ajustes.policias === 'auto' ? Math.max(1, Math.round(n / 4)) : Math.min(n - 1, Number(this.ajustes.policias) || 1);
    this.totalRondas = Math.min(6, Math.max(2, Math.ceil(n / this.policiasPorRonda)));
    this.ronda = 0;
    this.jugadores = new Map();
    this.nuevaRonda();
  }

  nuevaRonda() {
    this.ronda++;
    this.t = 0; this.fase = 'cuenta'; this.tFase = 0;
    const k = this.ronda - 1, p = this.policiasPorRonda;
    const polis = new Set();
    for (let i = 0; i < p; i++) polis.add(this.orden[(k * p + i) % this.orden.length]);
    const W = this.mapa.ancho, H = this.mapa.alto;
    this.jugadores = new Map();
    const ladrones = this.datos.filter((d) => !polis.has(d.id));
    let iP = 0, iL = 0;
    for (const d of this.datos) {
      const poli = polis.has(d.id);
      let x, y, ang;
      if (poli) { x = W / 2 + (iP - (p - 1) / 2) * 130; y = H / 2 + 240; ang = Math.PI / 2; iP++; }
      else {   // los ladrones, repartidos alrededor de la pista mirando hacia fuera
        const a = (iL / Math.max(1, ladrones.length)) * Math.PI * 2; iL++;
        x = W / 2 + Math.cos(a) * W * 0.36; y = H / 2 + Math.sin(a) * H * 0.34; ang = a;
      }
      this.jugadores.set(d.id, {
        id: d.id, nombre: d.nombre, rol: poli ? 'policia' : 'ladron',
        x, y, z: 0, vx: 0, vy: 0, vz: 0, ang, vel: 0, turbo: 0, cdTurbo: 0, cdSalto: 0, antA: false, antB: false,
        girando: 0, escudo: poli ? 0 : 1.5, vmax: poli ? COCHE.VMAX * 1.06 : COCHE.VMAX, huida: 0,
        entrada: { x: 0, y: 0, a: false, b: false }, stats: this.stats.get(d.id),
      });
    }
    this.eventos.push({ t: 'ronda', n: this.ronda, total: this.totalRondas, polis: [...polis] });
  }

  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    this.datos.push(d); this.orden.push(d.id);
    this.puntos.set(d.id, this.puntos.get(d.id) || 0);
    if (!this.stats.has(d.id)) this.stats.set(d.id, { pillados: 0, pillado: 0, libre: 0, mejorHuida: 0, turbos: 0, saltos: 0, choques: 0 });
    this.jugadores.set(d.id, { id: d.id, nombre: d.nombre, rol: 'ladron', x: 120, y: 120, z: 0, vx: 0, vy: 0, vz: 0, ang: 0, vel: 0, turbo: 0, cdTurbo: 0, cdSalto: 0,
      antA: false, antB: false, girando: 0, escudo: 3, vmax: COCHE.VMAX, huida: 0, entrada: { x: 0, y: 0, a: false, b: false }, stats: this.stats.get(d.id) });
  }

  quitarJugador(id) {
    this.jugadores.delete(id);
    this.datos = this.datos.filter((d) => d.id !== id);
    this.orden = this.orden.filter((x) => x !== id);
  }

  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = e; }

  actualizar(dt) {
    this.tFase += dt;
    if (this.fase === 'cuenta') { if (this.tFase > 3.5) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } }
    if (this.fase === 'finRonda') {
      if (this.tFase > 5) { if (this.ronda >= this.totalRondas) { this.fase = 'fin'; this.tFase = 0; } else this.nuevaRonda(); }
      return;
    }
    if (this.fase === 'fin') return;
    const jugando = this.fase === 'juego';
    if (jugando) this.t += dt;
    for (const j of this.jugadores.values()) {
      j.escudo = Math.max(0, j.escudo - dt);
      const e = jugando ? j.entrada : { x: 0, y: 0, a: false, b: false };
      const ev = pasoCoche(j, e, this.mapa, dt);
      for (const s of ev) {
        if (s === 'turbo') { j.stats.turbos++; this.eventos.push({ t: 'turbo', id: j.id }); }
        if (s === 'salto') j.stats.saltos++;
      }
      // los ladrones libres suman puntos
      if (jugando && j.rol === 'ladron' && j.girando === 0) {
        this.puntos.set(j.id, (this.puntos.get(j.id) || 0) + dt);
        j.stats.libre += dt; j.huida += dt; j.stats.mejorHuida = Math.max(j.stats.mejorHuida, j.huida);
      }
    }
    this.choques();
    if (jugando && this.t >= this.ajustes.duracion) {
      this.fase = 'finRonda'; this.tFase = 0;
      this.eventos.push({ t: 'finRonda', n: this.ronda });
    }
  }

  // Choques entre coches (rebote) y ¡pillado! si un policía toca a un ladrón
  choques() {
    const lista = [...this.jugadores.values()];
    const R = COCHE.R;
    for (let i = 0; i < lista.length; i++) for (let k = i + 1; k < lista.length; k++) {
      const a = lista[i], b = lista[k];
      if (Math.abs(a.z - b.z) > 45) continue;      // uno ha saltado por encima
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= 2 * R || d === 0) continue;
      const nx = dx / d, ny = dy / d, solape = 2 * R - d;
      a.x -= nx * solape / 2; a.y -= ny * solape / 2; b.x += nx * solape / 2; b.y += ny * solape / 2;
      const va = a.vx * nx + a.vy * ny, vb = b.vx * nx + b.vy * ny;
      const rel = va - vb;
      if (rel > 0) {
        const imp = rel * 0.95;
        a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
        for (const c of [a, b]) c.vel = (c.vx * Math.cos(c.ang) + c.vy * Math.sin(c.ang));
        if (rel > 120) { a.stats.choques++; b.stats.choques++; this.eventos.push({ t: 'choque', x: r1((a.x + b.x) / 2), y: r1((a.y + b.y) / 2), f: Math.min(1, rel / 600) }); }
      }
      if (this.fase !== 'juego') continue;
      const poli = a.rol === 'policia' && b.rol === 'ladron' ? a : b.rol === 'policia' && a.rol === 'ladron' ? b : null;
      if (!poli) continue;
      const lad = poli === a ? b : a;
      if (lad.escudo > 0 || lad.girando > 0) continue;
      // ¡pillado!
      lad.girando = T_GIRANDO; lad.escudo = T_GIRANDO + T_ESCUDO; lad.huida = 0;
      lad.stats.pillado++; poli.stats.pillados++;
      this.puntos.set(poli.id, (this.puntos.get(poli.id) || 0) + PUNTOS_PILLADO);
      this.eventos.push({ t: 'pillado', id: lad.id, de: poli.id, x: r1(lad.x), y: r1(lad.y) });
    }
  }

  datosIniciales() {
    return {
      modo: 'choques', mapa: this.mapa, botones: info.botones, reglas: { saltar: null, empujar: null },
      ronda: this.ronda, totalRondas: this.totalRondas, duracion: this.ajustes.duracion,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      jug.push({
        id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), vx: r2(j.vx / 60), vy: r2(j.vy / 60), vz: r1(j.vz), c: j.girando > 0 ? 'mareo' : j.turbo > 0 ? 'celebra' : 'feliz',
        m: j.girando > 0 ? 1 : 0, g: this.fase !== 'juego' ? 1 : 0,
        an: r2(j.ang), ve: r1(j.vel), rol: j.rol === 'policia' ? 'p' : 'l',
        gi: j.girando > 0 ? 1 : 0, es: j.escudo > 0 ? 1 : 0, tu: j.turbo > 0 ? 1 : 0,
        ct: r2(j.cdTurbo / COCHE.CD_TURBO), cs: r2(j.cdSalto / COCHE.CD_SALTO),
      });
    }
    return {
      t: Date.now(), tj: r2(this.t), f: this.fase, tf: r1(this.tFase), rn: this.ronda,
      tiempo: this.fase === 'juego' ? Math.max(0, Math.ceil(this.ajustes.duracion - this.t)) : null,
      j: jug, pts: Object.fromEntries([...this.puntos].map(([k, v]) => [k, Math.floor(v)])),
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
    premio('Sheriff', (n) => `Ha pillado a ${pl(n, 'ladrón', 'ladrones')}`, 'pillados');
    premio('Escurridizo', (n) => `${Math.floor(n)} s seguidos sin que le pillen`, 'mejorHuida');
    premio('Chapa y pintura', (n) => pl(n, 'choque', 'choques'), 'choques');
    premio('Nitro', (n) => pl(n, 'turbo', 'turbos'), 'turbos');
    premio('Imán de polis', (n) => `Le han pillado ${pl(n, 'vez', 'veces')}`, 'pillado');
    const punt = (j) => Math.floor(this.puntos.get(j.id) || 0);
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    return { titulo: 'Coches de choque', premios, ranking: niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id)) };
  }

  destruir() {}
}

module.exports = { info, Juego };
