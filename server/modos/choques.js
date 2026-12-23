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
//  Pista muy movida: molino central que barre, setas de pinball, barreras
//  que se deslizan, rampas para volar, flechas de turbo, aceite y cajas sorpresa.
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
  tipo: 'individual',
  pistaGrupos: 'Cada uno suma sus puntos. En cada ronda les toca a unos ser policías y a otros ladrones, y se va rotando',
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
  const R = (v) => Math.round(v);
  const brazo = Math.min(W, H) * 0.22;
  // el molino del centro: una torre con dos brazos que barren
  const molinos = [{ x: R(W / 2), y: R(H / 2), r: 80, largo: R(brazo), vel: 0.85, fase: 0 }];
  // setas de pinball en las cuatro esquinas del centro
  const setas = [[0.22, 0.27], [0.78, 0.27], [0.22, 0.73], [0.78, 0.73]].map(([fx, fy]) => ({ x: R(W * fx), y: R(H * fy), r: 58 }));
  // barreras acolchadas que se deslizan arriba y abajo por los lados
  const barreras = [
    { x: R(W * 0.08), y: R(H / 2), w: 50, h: 260, dx: 0, dy: R(H * 0.26), per: 6, fase: 0 },
    { x: R(W * 0.92), y: R(H / 2), w: 50, h: 260, dx: 0, dy: R(H * 0.26), per: 6, fase: Math.PI },
  ];
  // carriles rápidos arriba y abajo: flecha de turbo → rampa → flecha
  const flechas = [
    { x: W * 0.3, y: H * 0.1, w: 220, h: 90, ang: 0 }, { x: W * 0.7, y: H * 0.1, w: 220, h: 90, ang: 0 },
    { x: W * 0.7, y: H * 0.9, w: 220, h: 90, ang: Math.PI }, { x: W * 0.3, y: H * 0.9, w: 220, h: 90, ang: Math.PI },
  ].map((f) => ({ ...f, x: R(f.x), y: R(f.y) }));
  const rampas = [
    { x: R(W * 0.5), y: R(H * 0.1), w: 150, h: 120, ang: 0 }, { x: R(W * 0.5), y: R(H * 0.9), w: 150, h: 120, ang: Math.PI },
    { x: R(W * 0.5), y: R(H * 0.1), w: 150, h: 120, ang: Math.PI }, { x: R(W * 0.5), y: R(H * 0.9), w: 150, h: 120, ang: 0 },
  ];
  const aceite = [{ x: R(W * 0.36), y: R(H * 0.5), r: 95 }, { x: R(W * 0.64), y: R(H * 0.5), r: 95 }];
  // cajas sorpresa (vuelven a salir a los 8 s)
  const cajas = [[0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]].map(([fx, fy]) => ({ x: R(W * fx), y: R(H * fy) }));
  return { ancho: W, alto: H, columnas: [], setas, molinos, barreras, flechas, rampas, aceite, cajas };
}

// ¿Este sitio está lejos de todos los obstáculos? (para colocar coches)
function sitioLibre(mapa, x, y) {
  if (x < 120 || y < 120 || x > mapa.ancho - 120 || y > mapa.alto - 120) return false;
  for (const s of mapa.setas) if (Math.hypot(x - s.x, y - s.y) < s.r + 130) return false;
  for (const mo of mapa.molinos) if (Math.hypot(x - mo.x, y - mo.y) < mo.largo + 90) return false;
  for (const b of mapa.barreras) if (Math.abs(x - b.x) < 160) return false;
  return true;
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
    this.cajas = this.mapa.cajas.map(() => 0);   // 0 = está; >0 = segundos para volver
    this.mapa.aceiteDin = [];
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
      if (poli) { x = W * 0.2; y = H / 2 + (iP - (p - 1) / 2) * 140; ang = 0; iP++; }
      else {   // los ladrones, repartidos por la pista (lejos de los obstáculos)
        let intento = 0;
        do { const a = ((iL + intento * 0.13) / Math.max(1, ladrones.length)) * Math.PI * 2; x = W / 2 + Math.cos(a) * W * 0.36; y = H / 2 + Math.sin(a) * H * 0.38; ang = a; intento++; } while (!sitioLibre(this.mapa, x, y) && intento < 40);
        iL++;
      }
      this.jugadores.set(d.id, {
        id: d.id, nombre: d.nombre, rol: poli ? 'policia' : 'ladron',
        x, y, z: 0, vx: 0, vy: 0, vz: 0, ang, vel: 0, turbo: 0, cdTurbo: 0, cdSalto: 0, antA: false, antB: false,
        girando: 0, lento: 0, escudo: poli ? 0 : 1.5, vmax: poli ? COCHE.VMAX * 1.06 : COCHE.VMAX, huida: 0,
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
      j.lento = Math.max(0, (j.lento || 0) - dt);
      const e = jugando ? j.entrada : { x: 0, y: 0, a: false, b: false };
      const ev = pasoCoche(j, e, this.mapa, dt, this.t);
      if (ev.includes('seta')) this.eventos.push({ t: 'seta', id: j.id, x: r1(j.x), y: r1(j.y) });
      if (ev.includes('molino')) this.eventos.push({ t: 'molino', id: j.id, x: r1(j.x), y: r1(j.y) });
      if (ev.includes('rampa')) this.eventos.push({ t: 'rampa', id: j.id });
      if (jugando) this.cogerCaja(j);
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
    // cajas que vuelven a salir y aceite que se seca
    this.cajas = this.cajas.map((c) => Math.max(0, c - dt));
    this.mapa.aceiteDin = this.mapa.aceiteDin.filter((a) => (a.vida -= dt) > 0);
    if (jugando && this.t >= this.ajustes.duracion) {
      this.fase = 'finRonda'; this.tFase = 0;
      this.eventos.push({ t: 'finRonda', n: this.ronda });
    }
  }

  // Caja sorpresa: el ladrón puede sacar escudo, mancha de aceite o turbo; la policía, super turbo o un "pulso" que frena a los ladrones cercanos
  cogerCaja(j) {
    this.mapa.cajas.forEach((c, i) => {
      if (this.cajas[i] > 0 || j.girando > 0 || j.z > 60) return;
      if (Math.hypot(j.x - c.x, j.y - c.y) > COCHE.R + 34) return;
      this.cajas[i] = 8;
      const premios = j.rol === 'policia' ? ['superturbo', 'pulso'] : ['escudo', 'aceite', 'turbo'];
      const p = premios[Math.floor(Math.random() * premios.length)];
      if (p === 'escudo') j.escudo = Math.max(j.escudo, 4);
      if (p === 'turbo') { j.turbo = COCHE.T_TURBO; j.cdTurbo = 0; }
      if (p === 'superturbo') { j.turbo = 2.2; j.cdTurbo = 0; }
      if (p === 'aceite') this.mapa.aceiteDin.push({ x: r1(j.x - Math.cos(j.ang) * 110), y: r1(j.y - Math.sin(j.ang) * 110), r: 90, vida: 10 });
      if (p === 'pulso') for (const o of this.jugadores.values()) if (o.rol === 'ladron' && Math.hypot(o.x - j.x, o.y - j.y) < 450) o.lento = 2.5;
      this.eventos.push({ t: 'caja', id: j.id, premio: p, x: r1(c.x), y: r1(c.y) });
    });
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
      modo: 'choques', mapa: this.mapa, botones: info.botones, volante: true, reglas: { saltar: null, empujar: null },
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
        gi: j.girando > 0 ? 1 : 0, es: j.escudo > 0 ? 1 : 0, tu: j.turbo > 0 ? 1 : 0, le: j.lento > 0 ? 1 : 0,
        ct: r2(j.cdTurbo / COCHE.CD_TURBO), cs: r2(j.cdSalto / COCHE.CD_SALTO),
      });
    }
    return {
      t: Date.now(), tj: r2(this.t), f: this.fase, tf: r1(this.tFase), rn: this.ronda,
      tiempo: this.fase === 'juego' ? Math.max(0, Math.ceil(this.ajustes.duracion - this.t)) : null,
      j: jug, pts: Object.fromEntries([...this.puntos].map(([k, v]) => [k, Math.floor(v)])),
      cj: this.cajas.map((c) => (c > 0 ? 0 : 1)), ad: this.mapa.aceiteDin.map((a) => [a.x, a.y, a.r]),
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
