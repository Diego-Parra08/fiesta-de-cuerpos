// ============================================================
//  server/modos/carrera.js — SUBASTA Y CARRERA
// ------------------------------------------------------------
//  Una partida son varias carreras. Antes de cada una:
//    TIENDA (30 s): todos tienen el MISMO dinero. Eliges vehículo
//    y compras poderes y trampas (máx. 3 huecos, el sofá 4).
//    Además salen 3 OBJETOS ESPECIALES muy bestias: cada uno elige
//    uno en secreto… y SOLO se lo lleva si nadie más lo ha pedido.
//  CARRERA: 3 vueltas, vista desde arriba. Joystick = hacia dónde
//  quieres ir (el vehículo gira hacia allí y acelera). Los botones
//  son tus objetos. Monedas en la pista.
//  PUNTOS: según la posición (10, 8, 6, 5…) + 1 por cada 5 monedas
//  (las monedas vuelven a salir a los 10 s de cogerlas).
//  Gana quien sume más puntos al final.
// ============================================================

const Matter = require('matter-js');
const { Engine, Bodies, Body, Composite, Events } = Matter;
const { pistas } = require('../compartido');
const { PISTAS, ANCHO_PISTA, VALLA, muestras, alCentro, peligros, atajo, enAtajo, peligroAtajo, looping } = pistas;

const VUELTAS = 3;
const DINERO = 100;
const T_TIENDA = 45;
const T_MONEDA = 10;            // s que tarda en volver a salir una moneda cogida
const MONEDAS_PUNTO = 5;        // cada 5 monedas, 1 punto (como ahora vuelven a salir, si no valdrían más que ganar)
const PUNTOS_POS = [10, 8, 6, 5, 4, 3, 2, 1, 1, 1];

// Vehículos: vmax (px/paso), acel, giro (rad/paso), agarre (0-1, cuánto se "pega"), masa, radio
const VEHICULOS = {
  kart:     { nombre: 'Kart', emoji: '🏎️', vmax: 9.4, acel: 0.30, giro: 0.075, agarre: 0.16, masa: 1, radio: 34, desc: 'Equilibrado en todo.' },
  moto:     { nombre: 'Moto', emoji: '🏍️', vmax: 9.7, acel: 0.29, giro: 0.085, agarre: 0.14, masa: 0.7, radio: 30, desc: 'Rápida, pero ligera: te empujan.' },
  camion:   { nombre: 'Camión', emoji: '🚚', vmax: 9.2, acel: 0.24, giro: 0.058, agarre: 0.17, masa: 1.3, radio: 41, desc: 'Rompe los muros y casi no patina con el aceite.', duroAceite: true },
  patinete: { nombre: 'Patinete', emoji: '🛴', vmax: 8.55, acel: 0.44, giro: 0.1, agarre: 0.2, masa: 0.5, radio: 28, desc: 'Acelera al instante y gira muy bien.' },
  monociclo:{ nombre: 'Monociclo', emoji: '🛞', vmax: 9.5, acel: 0.32, giro: 0.14, agarre: 0.12, masa: 0.7, radio: 28, desc: 'Gira muchísimo… y se tambalea.', tambalea: true },
  carrito:  { nombre: 'Carrito del súper', emoji: '🛒', vmax: 10.2, acel: 0.32, giro: 0.08, agarre: 0.07, masa: 0.8, radio: 32, desc: 'Corre mucho, pero derrapa un montón.' },
  sofa:     { nombre: 'Sofá con ruedas', emoji: '🛋️', vmax: 9.45, acel: 0.27, giro: 0.06, agarre: 0.18, masa: 1.6, radio: 40, desc: 'Cabe de todo: tiene 4 huecos de objetos.', huecos: 4 },
  inodoro:  { nombre: 'Inodoro a reacción', emoji: '🚽', vmax: 9.25, acel: 0.28, giro: 0.07, agarre: 0.15, masa: 1, radio: 32, desc: 'Empieza cada carrera con un turbo gratis.', turboGratis: true },
  cama:     { nombre: 'Cama', emoji: '🛏️', vmax: 9.4, acel: 0.29, giro: 0.065, agarre: 0.17, masa: 1.5, radio: 40, desc: 'Va dormido: no le pueden invertir los controles.', inmuneInvertir: true },
  pato:     { nombre: 'Pato hinchable', emoji: '🦆', vmax: 9.35, acel: 0.3, giro: 0.08, agarre: 0.14, masa: 1, radio: 32, desc: 'Rebota mucho y no le afecta el agua ni el hielo.', anfibio: true },
  cesped:   { nombre: 'Cortacésped', emoji: '🌱', vmax: 9.1, acel: 0.3, giro: 0.075, agarre: 0.18, masa: 1.2, radio: 36, desc: 'Rozar los quitamiedos no le frena, y el agua tampoco.', todoterreno: true },
};

const OBJETOS = {
  turbo:    { nombre: 'Turbo', emoji: '🚀', precio: 15, desc: 'Acelerón durante 2 s.' },
  aceite:   { nombre: 'Aceite', emoji: '🛢️', precio: 15, desc: 'Deja un charco detrás: el que lo pisa, trompo.' },
  iman:     { nombre: 'Imán de monedas', emoji: '🧲', precio: 20, desc: 'Atrae las monedas 8 s.' },
  muro:     { nombre: 'Muro', emoji: '🧱', precio: 20, desc: 'Pone un muro detrás de ti 10 s.' },
  escudo:   { nombre: 'Escudo', emoji: '🛡️', precio: 25, desc: 'Te protege de todo 6 s.' },
  invertir: { nombre: 'Al revés', emoji: '🔄', precio: 30, desc: 'Invierte los controles al que va justo delante (4 s).' },
  misil:    { nombre: 'Misil al primero', emoji: '🎯', precio: 40, desc: 'Persigue al que va primero y lo hace girar.' },
};

const ESPECIALES = {
  cohete:   { nombre: 'Cohete', emoji: '☄️', desc: 'Turbo doble durante 3,5 s, imparable.' },
  rayo:     { nombre: 'Rayo', emoji: '⚡', desc: 'Todos los demás van a mitad de velocidad 3 s.' },
  fantasma: { nombre: 'Fantasma', emoji: '👻', desc: 'Atraviesas todo y nada te afecta durante 6 s.' },
  tinta:    { nombre: 'Tinta de calamar', emoji: '🦑', desc: 'Mancha la pantalla de todos los demás 4 s.' },
  elefante: { nombre: 'Modo elefante', emoji: '🐘', desc: '7 s enorme e intocable: a quien roces, trompo.' },
  onda:     { nombre: 'Onda expansiva', emoji: '💥', desc: 'Todos los que tengas cerca salen despedidos.' },
  cambiazo: { nombre: 'Cambiazo', emoji: '🌀', desc: 'Te cambias de sitio con el que va justo delante.' },
  marea:    { nombre: 'Marea negra', emoji: '🛢️', desc: 'Llena de aceite el camino del que va primero.' },
  frio:     { nombre: 'Ola de frío', emoji: '❄️', desc: 'A todos los demás les patinan las ruedas 5 s.' },
  trimisil: { nombre: 'Tres misiles', emoji: '🎯', desc: 'Un misil para cada uno de los tres primeros.' },
  oro:      { nombre: 'Fiebre del oro', emoji: '💎', desc: '+6 monedas ya, y 12 s con imán y monedas dobles.' },
  muralla:  { nombre: 'Muralla', emoji: '🧱', desc: 'Levanta detrás de ti un muro con un solo hueco.' },
  freno:    { nombre: 'Freno de mano', emoji: '🔒', desc: 'El que va primero se queda clavado 2 s.' },
  maletin:  { nombre: 'Maletín', emoji: '🧰', desc: '3 objetos de la tienda al azar, gratis.' },
};

const info = {
  id: 'carrera',
  nombre: 'Subasta y carrera',
  fiesta: { min: 3, ajustes: { carreras: 1, circuito: 'azar' } },
  bots: true,
  minJugadores: 1,
  botones: [{ id: 'a', texto: '1' }, { id: 'b', texto: '2' }, { id: 'c', texto: '3' }, { id: 'd', texto: '4' }, { id: 'e', texto: '5' }],
  ajustes: [
    { clave: 'carreras', nombre: 'Carreras', tipo: 'opciones', defecto: 5,
      opciones: [{ v: 3, t: '3' }, { v: 5, t: '5' }, { v: 7, t: '7' }] },
    { clave: 'circuito', nombre: 'Circuitos', tipo: 'opciones', defecto: 'todos',
      opciones: [{ v: 'todos', t: 'Todos (en orden)' }, ...Object.entries(PISTAS).map(([id, p]) => ({ v: id, t: p.nombre }))] },
    { clave: 'locuras', nombre: 'Atajos y looping', tipo: 'interruptor', defecto: true },
  ],
  tipo: 'individual',
  equipos() { return []; },
};
// Cuántos especiales se ofrecen: como mínimo 4, y a partir de 3 jugadores, 3 más que jugadores
const cuantosEspeciales = (n) => Math.min(Object.keys(ESPECIALES).length, n < 3 ? 4 : n + 3);

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (l) => l[Math.floor(Math.random() * l.length)];
const envolver = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const CAT = { COCHE: 0x0002, MURO: 0x0001 };

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    // con más coches, pista más ancha (si no, en la salida es un atasco)
    this.anchoPista = jugadores.length <= 5 ? ANCHO_PISTA : jugadores.length <= 8 ? ANCHO_PISTA + 30 : ANCHO_PISTA + 60;
    this.eventos = [];
    this.pendientes = [];
    this.reloj = 0;
    this.numCarrera = 0;
    this.jugadores = new Map();
    this.motor = Engine.create();
    this.motor.gravity.x = 0; this.motor.gravity.y = 0;
    Events.on(this.motor, 'collisionStart', (e) => this.alChocar(e));
    jugadores.forEach((j) => this.anadirJugador(j));
    this.empezarTienda();
  }

  // ============================================================
  //  Jugadores
  // ============================================================
  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    this.jugadores.set(d.id, {
      id: d.id, nombre: d.nombre, cuerpo: null,
      entrada: { x: 0, y: 0 }, antes: {},
      veh: 'kart', dinero: DINERO, inv: [], especial: null, pide: null, listo: false,
      ang: 0, idx: 0, vuelta: 0, maxIdx: 0, acabado: null, puesto: 0,
      turbo: 0, escudo: 0, iman: 0, invertido: 0, trompo: 0, lento: 0, fantasma: 0, tinta: 0, caido: 0, monedas: 0,
      puntos: 0, stats: { victorias: 0, monedas: 0, misiles: 0, trompos: 0, gastado: 0, especiales: 0, fuera: 0, podios: 0 },
    });
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    if (j.cuerpo) Composite.remove(this.motor.world, j.cuerpo);
    this.jugadores.delete(id);
  }

  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = e; }

  // ============================================================
  //  TIENDA
  // ============================================================
  empezarTienda() {
    this.numCarrera++;
    const ids = Object.keys(PISTAS);
    this.pista = this.ajustes.circuito === 'todos' ? ids[(this.numCarrera - 1) % ids.length] : this.ajustes.circuito === 'azar' ? ids[Math.floor(Math.random() * ids.length)] : this.ajustes.circuito;
    this.fase = 'tienda';
    this.tFase = 0;
    this.ofertaEspecial = Object.keys(ESPECIALES).sort(() => Math.random() - 0.5).slice(0, cuantosEspeciales(this.jugadores.size));
    for (const j of this.jugadores.values()) {
      j.dinero = DINERO; j.inv = []; j.especial = null; j.pide = null; j.listo = false;
    }
    this.eventos.push({ t: 'tienda', n: this.numCarrera, pista: this.pista });
  }

  accion(id, d) {
    const j = this.jugadores.get(id);
    if (!j || !d || this.fase !== 'tienda') return;
    const huecos = VEHICULOS[j.veh].huecos || 3;
    if (d.t === 'vehiculo' && VEHICULOS[d.v]) {
      j.veh = d.v;
      // si cambia a uno con menos huecos, devolvemos lo que sobra
      const nuevos = VEHICULOS[d.v].huecos || 3;
      while (j.inv.length > nuevos) j.dinero += OBJETOS[j.inv.pop()].precio;
    } else if (d.t === 'comprar' && OBJETOS[d.o]) {
      if (j.inv.length < huecos && j.dinero >= OBJETOS[d.o].precio) { j.dinero -= OBJETOS[d.o].precio; j.inv.push(d.o); }
    } else if (d.t === 'vender' && Number.isInteger(d.i) && j.inv[d.i]) {
      j.dinero += OBJETOS[j.inv[d.i]].precio; j.inv.splice(d.i, 1);
    } else if (d.t === 'especial') {
      j.pide = this.ofertaEspecial.includes(d.e) ? d.e : null;
    } else if (d.t === 'listo') {
      j.listo = !j.listo;
    }
  }

  // Al acabar la tienda: ¿quién se lleva cada especial?
  repartirEspeciales() {
    const res = [];
    for (const e of this.ofertaEspecial) {
      const piden = [...this.jugadores.values()].filter((j) => j.pide === e);
      if (piden.length === 1) { piden[0].especial = e; piden[0].stats.especiales++; }
      res.push({ e, quien: piden.length === 1 ? piden[0].id : null, piden: piden.map((j) => j.id) });
    }
    for (const j of this.jugadores.values()) j.stats.gastado += DINERO - j.dinero;
    this.eventos.push({ t: 'especiales', res });
  }

  // ============================================================
  //  CARRERA
  // ============================================================
  empezarCarrera() {
    this.repartirEspeciales();
    // limpiamos el mundo
    Composite.clear(this.motor.world, false);
    this.L = muestras(this.pista);
    this.pel = peligros(this.pista);
    this.at = this.ajustes.locuras === false ? null : atajo(this.pista); this.lo = this.ajustes.locuras === false ? null : looping(this.pista);
    // conos de la ciudad: obstáculos fijos
    for (const c of this.pel.conos) {
      Composite.add(this.motor.world, Bodies.circle(c.x, c.y, c.r, { isStatic: true, label: 'cono', restitution: 0.6, collisionFilter: { category: CAT.MURO } }));
    }
    // monedas a lo largo de la pista
    const n = this.L.length;
    this.monedas = [];
    for (let k = 0; k < 34; k++) {
      const i = Math.floor(((k + 0.5) / 34) * n), q = this.L[i];
      const off = ((k % 3) - 1) * 70;
      const x = q.x + q.nx * off, y = q.y + q.ny * off;
      this.monedas.push({ x, y, x0: x, y0: y, viva: true, t: 1 });     // (x0, y0): donde vuelve a salir
    }
    if (this.at) for (const f of [0.28, 0.42, 0.68, 0.8]) { const q = this.at.P[Math.floor(this.at.P.length * f)]; this.monedas.push({ x: q.x, y: q.y, x0: q.x, y0: q.y, viva: true, t: 1 }); }
    this.aceites = []; this.muros = []; this.misiles = []; this.idCosa = 0;
    // parrilla de salida (detrás de la línea, de 2 en 2)
    const lista = [...this.jugadores.values()].sort(() => Math.random() - 0.5);
    lista.forEach((j, k) => {
      const i = (n - 3 - Math.floor(k / 2) * 4 + n) % n, q = this.L[i];
      const lado = k % 2 ? 1 : -1;
      const V = VEHICULOS[j.veh];
      const x = q.x + q.nx * lado * 55, y = q.y + q.ny * lado * 55;
      j.cuerpo = Bodies.circle(x, y, V.radio, {
        label: 'coche', restitution: V.anfibio ? 0.9 : 0.4, friction: 0, frictionAir: 0, density: 0.002 * V.masa,
        collisionFilter: { category: CAT.COCHE, mask: CAT.COCHE | CAT.MURO },
      });
      Body.setInertia(j.cuerpo, Infinity);
      j.cuerpo.plugin.jid = j.id;
      Composite.add(this.motor.world, j.cuerpo);
      Object.assign(j, {
        ang: q.ang, idx: i, vuelta: -1, cp: 0, efectivo: i - n, acabado: null, puesto: 0, monedas: 0,
        turbo: 0, escudo: 0, iman: 0, invertido: 0, trompo: 0, lento: 0, fantasma: 0, tinta: 0, caido: 0, elefante: 0, patina: 0, clavado: 0, oro: 0, antes: {},
        ultimoSeguro: i, en: false, loop: 0, cdLoop: 0, golpeAt: 0,
      });
      if (V.turboGratis) j.inv.push('turbo');
    });
    this.fase = 'salida';
    this.tFase = 0;
    this.tCarrera = 0;
    this.primeroEnLlegar = null;
    this.eventos.push({ t: 'carrera', pista: this.pista, monedas: this.monedas.map((m) => [r1(m.x), r1(m.y)]) });
  }

  progreso(j) { return j.acabado !== null ? 1e9 - j.acabado : Math.max(0, j.vuelta) * this.L.length + (j.efectivo ?? j.idx - this.L.length); }

  alChocar(ev) {
    for (const par of ev.pairs) {
      const A = par.bodyA, B = par.bodyB;
      // el camión revienta los muros
      const mu = A.label === 'muro' ? A : B.label === 'muro' ? B : null, co = A.label === 'coche' ? A : B.label === 'coche' ? B : null;
      if (mu && co && (this.jugadores.get(co.plugin.jid) || {}).veh === 'camion') { const q = this.muros.find((z) => z.cuerpo === mu); if (q && q.vida > 0.05) { q.vida = 0.01; this.eventos.push({ t: 'rompe', x: r1(q.x), y: r1(q.y) }); } }
      if (A.label === 'coche' && B.label === 'coche') {
        const v = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y);
        const ja = this.jugadores.get(A.plugin.jid), jb = this.jugadores.get(B.plugin.jid);      // el elefante hace rodar a quien toca
        if (ja && jb) for (const [x, y] of [[ja, jb], [jb, ja]]) if (x.elefante > 0 && !(y.elefante > 0) && y.trompo === 0) this.pendientes.push(() => this.hacerTrompo(y, x.id, 'elefante'));
        if (v > 4) this.eventos.push({ t: 'choque', x: r1((A.position.x + B.position.x) / 2), y: r1((A.position.y + B.position.y) / 2) });
      }
    }
  }

  inmune(j) { return j.escudo > 0 || j.fantasma > 0 || j.elefante > 0; }

  hacerTrompo(j, por = null, que = 'trompo') {
    if (this.inmune(j)) { if (this.reloj - (j.tEsc || -9) > 0.6) { j.tEsc = this.reloj; this.eventos.push({ t: 'escudo', id: j.id }); } return; }
    j.trompo = 1.3; j.stats.trompos++;
    this.eventos.push({ t: 'trompo', id: j.id, de: por, que, x: r1(j.cuerpo.position.x), y: r1(j.cuerpo.position.y) });
  }

  usar(j, k) {
    const o = j.inv[k];
    if (!o) return;
    j.inv.splice(k, 1);
    const { x, y } = j.cuerpo.position;
    const fx = Math.cos(j.ang), fy = Math.sin(j.ang);
    this.usarCosa(j, o, x, y, fx, fy);
  }

  usarEspecial(j) {
    const e = j.especial;
    if (!e) return;
    j.especial = null;
    const { x, y } = j.cuerpo.position;
    if (e === 'cohete') { j.turbo = 3.5; j.turboX = 2.0; j.escudo = Math.max(j.escudo, 3.5); }
    else if (e === 'fantasma') { j.fantasma = 6; }
    else if (e === 'rayo') { for (const o of this.jugadores.values()) if (o !== j && !this.inmune(o)) o.lento = 3; }
    else if (e === 'tinta') { for (const o of this.jugadores.values()) if (o !== j && !this.inmune(o)) o.tinta = 4; }
    else if (e === 'elefante') { j.elefante = 7; j.trompo = 0; }
    else if (e === 'onda') {
      for (const o of this.jugadores.values()) {
        if (o === j || !o.cuerpo || o.acabado !== null) continue; const dx = o.cuerpo.position.x - x, dy = o.cuerpo.position.y - y, d = Math.hypot(dx, dy) || 1; if (d > 430) continue;
        if (!this.inmune(o)) { const k = 15 * (1 - d / 620); Body.setVelocity(o.cuerpo, { x: dx / d * k, y: dy / d * k }); } this.hacerTrompo(o, j.id, 'onda');
      }
    } else if (e === 'cambiazo') {
      const orden = this.clasificacion().filter((q) => q.acabado === null), o = orden[orden.indexOf(j) - 1];
      if (!o) { j.turbo = 2.5; j.turboX = 1.7; }                          // si ya vas primero, te llevas un turbo
      else this.pendientes.push(() => {
        const a = { ...j.cuerpo.position }, b = { ...o.cuerpo.position }, va = { ...j.cuerpo.velocity }, vb = { ...o.cuerpo.velocity };
        Body.setPosition(j.cuerpo, b); Body.setPosition(o.cuerpo, a); Body.setVelocity(j.cuerpo, vb); Body.setVelocity(o.cuerpo, va);
        for (const k of ['ang', 'idx', 'vuelta', 'cp', 'efectivo', 'ultimoSeguro']) { const t = j[k]; j[k] = o[k]; o[k] = t; }
        this.eventos.push({ t: 'cambiazo', id: j.id, a: o.id, x: r1(a.x), y: r1(a.y), x2: r1(b.x), y2: r1(b.y) });
      });
    } else if (e === 'marea') {
      const o = this.clasificacion().find((q) => q !== j && q.acabado === null), n = this.L.length;
      if (o) for (let k = 0; k < 8; k++) { const q = this.L[(o.idx + 9 + k * 5) % n], w = (Math.random() - 0.5) * (this.anchoPista - 110); this.aceites.push({ id: ++this.idCosa, x: q.x + q.nx * w, y: q.y + q.ny * w, r: 55, vida: 14, de: j.id }); }
    } else if (e === 'frio') { for (const o of this.jugadores.values()) if (o !== j && !this.inmune(o)) o.patina = 5; }
    else if (e === 'trimisil') {
      const fx = Math.cos(j.ang), fy = Math.sin(j.ang);
      this.clasificacion().filter((q) => q !== j && q.acabado === null).slice(0, 3).forEach((o, k) => {
        j.stats.misiles++; const a = j.ang + (k - 1) * 0.45;
        this.misiles.push({ id: ++this.idCosa, x: x + fx * 50, y: y + fy * 50, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, obj: o.id, de: j.id, vida: 9 });
        this.eventos.push({ t: 'te', a: o.id, de: j.id, que: 'misil' });
      });
    } else if (e === 'oro') { j.monedas += 6; j.stats.monedas += 6; j.oro = 12; j.iman = 12; }
    else if (e === 'muralla') {
      const q = this.L[(j.idx - 4 + this.L.length) % this.L.length], n = Math.max(3, Math.floor((this.anchoPista + 2 * VALLA) / 88)), hueco = Math.floor(Math.random() * n), paso = (this.anchoPista + 2 * VALLA) / n;
      for (let k = 0; k < n; k++) {
        if (k === hueco) continue; const w = (k + 0.5) * paso - this.anchoPista / 2 - VALLA, mx = q.x + q.nx * w, my = q.y + q.ny * w, ang = q.ang + Math.PI / 2;
        const cuerpo = Bodies.rectangle(mx, my, paso, 36, { isStatic: true, angle: ang, label: 'muro', collisionFilter: { category: CAT.MURO } }); Composite.add(this.motor.world, cuerpo);
        this.muros.push({ id: ++this.idCosa, x: mx, y: my, ang, vida: 11, cuerpo, w: paso });
      }
    } else if (e === 'freno') { const o = this.clasificacion().find((q) => q !== j && q.acabado === null); if (o) { if (this.inmune(o)) this.eventos.push({ t: 'escudo', id: o.id }); else { o.clavado = 2; this.eventos.push({ t: 'te', a: o.id, de: j.id, que: 'freno' }); } } }
    else if (e === 'maletin') { const l = Object.keys(OBJETOS); for (let k = 0; k < 3 && j.inv.length < 5; k++) j.inv.push(azar(l)); }
    this.eventos.push({ t: 'especial', id: j.id, e, x: r1(x), y: r1(y) });
  }

  usarCosa(j, o, x, y, fx, fy) {
    if (o === 'turbo') { j.turbo = 2; j.turboX = 1.6; }
    else if (o === 'escudo') j.escudo = 6;
    else if (o === 'iman') j.iman = 8;
    else if (o === 'aceite') this.aceites.push({ id: ++this.idCosa, x: x - fx * 70, y: y - fy * 70, r: 55, vida: 25, de: j.id });
    else if (o === 'muro') {
      const mx = x - fx * 90, my = y - fy * 90;
      const cuerpo = Bodies.rectangle(mx, my, 120, 36, { isStatic: true, angle: j.ang + Math.PI / 2, label: 'muro', collisionFilter: { category: CAT.MURO } });
      Composite.add(this.motor.world, cuerpo);
      this.muros.push({ id: ++this.idCosa, x: mx, y: my, ang: j.ang + Math.PI / 2, vida: 10, cuerpo });
    } else if (o === 'invertir') {
      // al que va justo delante
      const orden = this.clasificacion();
      const pos = orden.indexOf(j);
      const victima = pos > 0 ? orden[pos - 1] : null;
      if (victima) {
        if (VEHICULOS[victima.veh].inmuneInvertir || this.inmune(victima)) this.eventos.push({ t: 'escudo', id: victima.id });
        else { victima.invertido = 4; this.eventos.push({ t: 'te', a: victima.id, de: j.id, que: 'invertir' }); }
      }
    } else if (o === 'misil') {
      const orden = this.clasificacion().filter((q) => q.acabado === null);
      let obj = orden[0];
      if (obj === j) obj = orden[1];
      if (obj) {
        j.stats.misiles++;
        this.misiles.push({ id: ++this.idCosa, x: x + fx * 50, y: y + fy * 50, vx: fx * 12, vy: fy * 12, obj: obj.id, de: j.id, vida: 9 });
        this.eventos.push({ t: 'te', a: obj.id, de: j.id, que: 'misil' });
      }
    }
    this.eventos.push({ t: 'usa', id: j.id, o, x: r1(x), y: r1(y) });
  }

  clasificacion() {
    return [...this.jugadores.values()].filter((j) => j.cuerpo).sort((a, b) => this.progreso(b) - this.progreso(a));
  }

  pasoCoche(j, dt) {
    const c = j.cuerpo, V = VEHICULOS[j.veh];
    for (const k of ['turbo', 'escudo', 'iman', 'invertido', 'trompo', 'lento', 'fantasma', 'tinta', 'caido', 'elefante', 'patina', 'clavado', 'oro']) j[k] = Math.max(0, (j[k] || 0) - dt);
    const { x, y } = c.position;
    // ¿dónde estoy en la pista?
    const n = this.L.length; if (j.loop > 0) return this.pasoLooping(j, dt);
    let { i, d: dPista } = alCentro(this.L, x, y, j.idx);
    // el atajo: mientras vas por él, tu sitio en la vuelta avanza a la vez que tú
    const at = this.at; j.golpeAt = Math.max(0, j.golpeAt - dt); j.cdLoop = Math.max(0, j.cdLoop - dt);
    if (at) {
      const s = j.en || Math.abs(j.idx - at.A) < 18 || Math.abs(j.idx - at.B) < 18 ? enAtajo(at, x, y) : null;
      if (j.en) { const k = s.f < 0.5 ? at.A : at.B, c2 = alCentro(this.L, x, y, k, 16); if (c2.d < this.anchoPista / 2 - 4 || s.d > at.r + 90) { j.en = false; i = c2.i; if (s.f > 0.5) { j.stats.atajos = (j.stats.atajos || 0) + 1; this.eventos.push({ t: 'atajo', id: j.id }); } } else i = Math.round(at.A + (at.B - at.A) * s.f); }
      else if (s && s.d < at.r && dPista > this.anchoPista / 2 - 2 && s.f > 0.03 && s.f < 0.97) { j.en = true; i = Math.round(at.A + (at.B - at.A) * s.f); }
      if (j.en && j.golpeAt === 0 && !this.inmune(j)) { const w = peligroAtajo(at, this.reloj); if (Math.hypot(w.x - x, w.y - y) < w.r + V.radio * 0.8) { j.golpeAt = 5; this.hacerTrompo(j, null, 'atajo'); Body.setVelocity(c, { x: c.velocity.x * 0.45, y: c.velocity.y * 0.45 }); } }
    }
    // EL LOOPING: si entras por el centro y con velocidad, das la vuelta y sales disparado; si vas lento, te caes
    const lo = this.lo; if (lo && j.cdLoop === 0 && this.fase === 'carrera' && j.acabado === null && !j.en && j.trompo === 0 && j.caido === 0) {
      const dx = x - lo.x, dy = y - lo.y, ade = dx * Math.cos(lo.ang) + dy * Math.sin(lo.ang), lat = -dx * Math.sin(lo.ang) + dy * Math.cos(lo.ang), vel = c.velocity.x * Math.cos(lo.ang) + c.velocity.y * Math.sin(lo.ang);
      if (ade > -10 && ade < 22 && Math.abs(lat) < lo.medio - 8 && vel > 1) { if (vel > V.vmax * 0.66) { j.loop = 0.001; j.loLat = lat; j.loV = Math.max(vel, V.vmax * 0.9); j.stats.loops = (j.stats.loops || 0) + 1; this.eventos.push({ t: 'loop', id: j.id, x: r1(x), y: r1(y) }); return; } j.cdLoop = 2; this.eventos.push({ t: 'loopNo', id: j.id }); } }
    // Vueltas con PUNTOS DE CONTROL (para que no se pueda hacer trampa):
    // la pista se divide en 4 cuartos y hay que pasar por los tres
    // puntos de control (25 %, 50 %, 75 %) en orden antes de cruzar
    // la meta. Ir y volver sobre la meta, o atajar, no cuenta.
    if (j.cp >= 1 && j.cp <= 3) {
      const ini = Math.floor(n * 0.25 * j.cp);
      if (i >= ini && i <= ini + Math.floor(n * 0.12)) j.cp++;
    }
    if (j.idx > n * 0.8 && i < n * 0.2) {   // cruza la meta hacia delante
      if (j.vuelta < 0) { j.vuelta = 0; j.cp = 1; }
      else if (j.cp >= 4) {
        j.vuelta++; j.cp = 1;
        if (j.vuelta >= VUELTAS && j.acabado === null) this.llegar(j);
        else this.eventos.push({ t: 'vuelta', id: j.id, v: j.vuelta + 1 });
      }
    }
    j.idx = i;
    // posición "real" en la vuelta (si estás donde no toca, cuenta como si no hubieras avanzado)
    if (j.vuelta < 0) j.efectivo = i > n * 0.5 ? i - n : 0;
    else {
      const lo = Math.floor(n * 0.25 * (j.cp - 1)) - Math.floor(n * 0.1), hi = Math.floor(n * 0.25 * j.cp) + Math.floor(n * 0.1);
      let ef = i;
      if (j.cp === 1 && i > n * 0.75) ef = i - n;   // marcha atrás por detrás de la meta
      j.efectivo = Math.max(lo, Math.min(hi, ef));
    }
    if (j.caido === 0 && !j.en) j.ultimoSeguro = i;

    // lava: te caes y vuelves a la pista
    if (j.caido === 0 && !this.inmune(j) && this.pel.lava.some((q) => Math.hypot(q.x - x, q.y - y) < q.r - 10)) {
      j.caido = 1.4; j.stats.fuera++;
      const q = this.L[j.ultimoSeguro];
      this.eventos.push({ t: 'lava', id: j.id, x: r1(x), y: r1(y) });
      this.pendientes.push(() => { Body.setPosition(c, { x: q.x, y: q.y }); Body.setVelocity(c, { x: 0, y: 0 }); j.ang = q.ang; });
    }
    // aceite
    if (j.trompo === 0) {
      const a = this.aceites.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + 10 && !(q.de === j.id && q.vida > 23));
      if (a) { this.hacerTrompo(j, a.de, 'aceite'); if (V.duroAceite && j.trompo > 0) j.trompo = 0.5; }
    }

    // ---- conducción ----
    let e = j.acabado !== null || this.fase !== 'carrera' || j.caido > 0 || j.clavado > 0 ? { x: 0, y: 0 } : j.entrada;
    if (j.invertido > 0) e = { ...e, x: -e.x, y: -e.y };
    const fuerza = Math.min(1, Math.hypot(e.x || 0, e.y || 0));
    if (j.trompo > 0) {
      j.ang += 0.32;
    } else if (fuerza > 0.25) {
      const objetivo = Math.atan2(e.y, e.x);
      let giro = V.giro * (V.tambalea ? 1 + Math.sin(this.reloj * 9) * 0.5 : 1);
      j.ang += Math.max(-giro, Math.min(giro, envolver(objetivo - j.ang)));
    }
    if (V.tambalea && fuerza > 0.25) j.ang += Math.sin(this.reloj * 5 + j.id.length) * 0.012;
    const fx = Math.cos(j.ang), fy = Math.sin(j.ang);
    let vx = c.velocity.x, vy = c.velocity.y;
    let vf = vx * fx + vy * fy;
    let lx = vx - fx * vf, ly = vy - fy * vf;
    const hielo = !V.anfibio && this.pel.hielo.some((q) => Math.hypot(q.x - x, q.y - y) < q.r);
    const agua = !V.anfibio && !V.todoterreno && this.pel.agua.some((q) => Math.hypot(q.x - x, q.y - y) < q.r);
    let vmax = V.vmax;
    if (agua) vmax *= 0.72;
    if (j.turbo > 0) vmax *= j.turboX || 1.6;
    if (j.lento > 0) vmax *= 0.5;
    if (j.clavado > 0) vf *= 0.86;
    const acel = V.acel * (j.turbo > 0 ? 2 : 1);
    if (j.trompo > 0 || j.caido > 0) vf *= 0.95;
    else if (fuerza > 0.25) vf += acel * fuerza * Math.max(-0.5, 1 - vf / vmax);
    else vf *= 0.985;
    if (vf > vmax) vf += (vmax - vf) * 0.08;   // si vas más rápido de lo que toca, frenas poco a poco
    const agarre = hielo || (j.patina > 0 && !V.anfibio) ? 0.015 : j.trompo > 0 ? 0.03 : V.agarre;
    lx *= 1 - agarre; ly *= 1 - agarre;
    Body.setVelocity(c, { x: fx * vf + lx, y: fy * vf + ly });
    c.collisionFilter.mask = j.fantasma > 0 ? CAT.MURO * 0 : CAT.COCHE | CAT.MURO;

    // botones: objetos (a..e)
    ['a', 'b', 'c', 'd', 'e'].forEach((b, k) => {
      const ahora = !!j.entrada[b];
      if (ahora && !j.antes[b] && this.fase === 'carrera' && j.acabado === null && j.caido === 0) {
        if (k < j.inv.length) this.usar(j, k);
        else if (k === j.inv.length && j.especial) this.usarEspecial(j);
      }
      j.antes[b] = ahora;
    });

    // monedas
    const radio = j.iman > 0 ? 260 : V.radio + 26;
    for (const m of this.monedas) {
      if (!m.viva) continue;
      const dm = Math.hypot(m.x - x, m.y - y);
      if (dm < radio) {
        if (dm < V.radio + 26) { const k = j.oro > 0 ? 2 : 1; m.viva = false; m.t = T_MONEDA; j.monedas += k; j.stats.monedas += k; this.eventos.push({ t: 'moneda', id: j.id, x: r1(m.x), y: r1(m.y) }); }
        else { m.x += ((x - m.x) / dm) * 14; m.y += ((y - m.y) / dm) * 14; }
      }
    }
  }

  // dando la vuelta: el coche va por un raíl; el móvil lo dibuja en lo alto del aro
  pasoLooping(j, dt) {
    const c = j.cuerpo, lo = this.lo, V = VEHICULOS[j.veh]; j.loop += dt / 1.05; const f = Math.min(1, j.loop), co = Math.cos(lo.ang), se = Math.sin(lo.ang), a = lo.largo * f; j.ang = lo.ang; c.collisionFilter.mask = 0;
    Body.setPosition(c, { x: lo.x + co * a - se * j.loLat, y: lo.y + se * a + co * j.loLat }); Body.setVelocity(c, { x: 0, y: 0 });
    if (j.loop >= 1) { j.loop = 0; j.cdLoop = 1.5; c.collisionFilter.mask = CAT.COCHE | CAT.MURO; const v = Math.min(V.vmax * 1.45, j.loV * 1.3); Body.setVelocity(c, { x: co * v, y: se * v }); j.turbo = Math.max(j.turbo, 1.0); j.turboX = Math.max(j.turboX || 1.35, 1.35); this.eventos.push({ t: 'loopFin', id: j.id }); }
    j.idx = alCentro(this.L, c.position.x, c.position.y, j.idx).i;
  }

  // QUITAMIEDOS: nadie sale de la pista. Si lo tocas, te devuelve: rebotas un poco y rozas (saltan chispas)
  quitamiedos(j, dt) {
    const c = j.cuerpo, V = VEHICULOS[j.veh], lim = this.anchoPista / 2 + VALLA - V.radio;
    j.tValla = Math.max(0, (j.tValla || 0) - dt);
    if (j.loop > 0) return; let q = alCentro(this.L, c.position.x, c.position.y, j.en ? (Math.abs(j.idx - this.at.A) < Math.abs(j.idx - this.at.B) ? this.at.A : this.at.B) : j.idx, j.en ? 16 : 9);
    if (q.d <= lim) return;
    let enA = false; if (this.at && (j.en || Math.abs(j.idx - this.at.A) < 18 || Math.abs(j.idx - this.at.B) < 18)) {
      const s = enAtajo(this.at, c.position.x, c.position.y), l2 = this.at.r - V.radio * 0.55; if (s.d <= l2) return;
      if (j.en || s.d - l2 < q.d - lim) { // contra el borde del atajo (en el volcán no hay borde: hay lava)
        if (this.at.lava && s.f > 0.14 && s.f < 0.86 && s.d > this.at.r - 4 && !this.inmune(j) && j.caido === 0) { j.caido = 1.4; j.stats.fuera++; const z = this.L[(this.at.A - 4 + this.L.length) % this.L.length]; this.eventos.push({ t: 'lava', id: j.id, x: r1(c.position.x), y: r1(c.position.y) }); this.pendientes.push(() => { Body.setPosition(c, { x: z.x, y: z.y }); Body.setVelocity(c, { x: 0, y: 0 }); j.ang = z.ang; j.en = false; j.idx = (this.at.A - 4 + this.L.length) % this.L.length; }); return; }
        q = s; enA = true; }
    }
    if (enA) { const l2 = this.at.r - V.radio * 0.55, nx = (c.position.x - q.x) / q.d, ny = (c.position.y - q.y) / q.d; Body.setPosition(c, { x: q.x + nx * l2, y: q.y + ny * l2 }); let { x: vx, y: vy } = c.velocity; const vn = vx * nx + vy * ny; if (vn > 0) { vx = (vx - nx * vn) * 0.97 - nx * vn * 0.35; vy = (vy - ny * vn) * 0.97 - ny * vn * 0.35; Body.setVelocity(c, { x: vx, y: vy }); if (j.tValla === 0 && vn > 1) { j.tValla = 0.12; this.eventos.push({ t: 'valla', id: j.id, x: r1(c.position.x), y: r1(c.position.y), f: r1(vn) }); } } return; }
    const nx = (c.position.x - q.x) / q.d, ny = (c.position.y - q.y) / q.d;
    Body.setPosition(c, { x: q.x + nx * lim, y: q.y + ny * lim });
    let { x: vx, y: vy } = c.velocity;
    const vn = vx * nx + vy * ny;
    if (vn <= 0) return;
    const roce = V.todoterreno ? 1 : 0.985;
    vx = (vx - nx * vn) * roce - nx * vn * 0.4; vy = (vy - ny * vn) * roce - ny * vn * 0.4;
    Body.setVelocity(c, { x: vx, y: vy });
    const v = Math.hypot(vx, vy);
    if (j.tValla === 0 && (vn > 1.2 || v > 6)) {
      j.tValla = 0.12;
      this.eventos.push({ t: 'valla', id: j.id, x: r1(q.x + nx * (lim + V.radio)), y: r1(q.y + ny * (lim + V.radio)), f: r1(vn) });
    }
  }

  llegar(j) {
    j.acabado = this.tCarrera;
    const llegados = [...this.jugadores.values()].filter((q) => q.acabado !== null).length;
    j.puesto = llegados;
    if (llegados === 1) { this.primeroEnLlegar = this.tCarrera; j.stats.victorias++; }
    if (llegados <= 3) j.stats.podios++;
    this.eventos.push({ t: 'meta', id: j.id, puesto: llegados });
  }

  terminarCarrera() {
    const orden = this.clasificacion();
    orden.forEach((j, k) => {
      const mon = Math.floor(j.monedas / MONEDAS_PUNTO), pts = (PUNTOS_POS[k] || 0) + mon;
      j.puntos += pts;
      j.ultima = { puesto: k + 1, pos: PUNTOS_POS[k] || 0, monedas: j.monedas, mon };
    });
    this.fase = 'podio';
    this.tFase = 0;
    this.eventos.push({ t: 'podio', orden: orden.map((j) => j.id) });
  }

  // ============================================================
  //  Un paso (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.reloj += dt;
    this.tFase += dt;
    if (this.fase === 'tienda') {
      const todos = [...this.jugadores.values()];
      if (this.tFase >= T_TIENDA || (todos.length && todos.every((j) => j.listo) && this.tFase > 2)) this.empezarCarrera();
      return;
    }
    if (this.fase === 'podio') {
      if (this.tFase > 6) {
        if (this.numCarrera >= this.ajustes.carreras) { this.fase = 'fin'; this.tFase = 0; }
        else this.empezarTienda();
      }
      return;
    }
    if (this.fase === 'fin') return;
    if (this.fase === 'salida' && this.tFase >= 3) { this.fase = 'carrera'; this.tFase = 0; this.eventos.push({ t: 'ya' }); }
    if (this.fase === 'carrera') this.tCarrera += dt;

    for (const j of this.jugadores.values()) if (j.cuerpo) this.pasoCoche(j, dt);

    // misiles: persiguen a su objetivo
    for (const m of this.misiles) {
      m.vida -= dt;
      const o = this.jugadores.get(m.obj);
      if (!o || !o.cuerpo) { m.vida = 0; continue; }
      const dx = o.cuerpo.position.x - m.x, dy = o.cuerpo.position.y - m.y, d = Math.hypot(dx, dy) || 1;
      m.vx += (dx / d) * 1.6; m.vy += (dy / d) * 1.6;
      const v = Math.hypot(m.vx, m.vy), vmax = 17;
      if (v > vmax) { m.vx *= vmax / v; m.vy *= vmax / v; }
      m.x += m.vx; m.y += m.vy;
      if (d < VEHICULOS[o.veh].radio + 20) {
        m.vida = 0;
        this.eventos.push({ t: 'boom', x: r1(m.x), y: r1(m.y) });
        this.hacerTrompo(o, m.de, 'misil');
      }
    }
    this.misiles = this.misiles.filter((m) => m.vida > 0);
    // las monedas cogidas vuelven a salir en su sitio a los 10 s
    for (const m of this.monedas) { if (m.viva) m.t = Math.min(1, m.t + dt * 3); else { m.t -= dt; if (m.t <= 0) { m.viva = true; m.x = m.x0; m.y = m.y0; m.t = 0; } } }
    for (const a of this.aceites) a.vida -= dt;
    this.aceites = this.aceites.filter((a) => a.vida > 0);
    for (const m of this.muros) { m.vida -= dt; if (m.vida <= 0) Composite.remove(this.motor.world, m.cuerpo); }
    this.muros = this.muros.filter((m) => m.vida > 0);

    Engine.update(this.motor, 1000 / 60);
    for (const j of this.jugadores.values()) if (j.cuerpo) this.quitamiedos(j, dt);
    for (const f of this.pendientes) f();
    this.pendientes = [];

    // puestos en directo
    this.clasificacion().forEach((j, k) => { if (j.acabado === null) j.puesto = k + 1; });
    // ¿Se acaba? Todos han llegado, o 20 s después del primero, o 3 minutos
    if (this.fase === 'carrera') {
      const todos = [...this.jugadores.values()].filter((j) => j.cuerpo);
      if (todos.every((j) => j.acabado !== null) || (this.primeroEnLlegar !== null && this.tCarrera - this.primeroEnLlegar > 20) || this.tCarrera > 180) this.terminarCarrera();
    }
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    return {
      modo: 'carrera',
      mapa: { ancho: 2900, alto: 2000 }, anchoPista: this.anchoPista,
      botones: info.botones,
      reglas: { saltar: null, empujar: null },
      vehiculos: VEHICULOS, objetos: OBJETOS, especiales: ESPECIALES,
      vueltas: VUELTAS, dinero: DINERO, monedasPunto: MONEDAS_PUNTO, tTienda: T_TIENDA, carreras: this.ajustes.carreras,
      puntosPos: PUNTOS_POS, locuras: this.ajustes.locuras !== false,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      const c = j.cuerpo;
      const base = {
        id: j.id, x: c ? r1(c.position.x) : 0, y: c ? r1(c.position.y) : 0, z: 0,
        vx: c ? r1(c.velocity.x) : 0, vy: c ? r1(c.velocity.y) : 0, vz: 0,
        c: j.trompo > 0 || j.caido > 0 ? 'mareo' : j.turbo > 0 ? 'celebra' : 'feliz',
        g: 1,   // aquí no predecimos: los coches los mueve el servidor
        v: j.veh, an: r2(j.ang), inv: j.inv, es: j.especial ? 1 : 0, din: j.dinero, li: j.listo ? 1 : 0,
        ep: j.pide ? 1 : 0, pts: j.puntos, mo: j.monedas, pu: j.puesto, vu: Math.max(0, j.vuelta), ac: j.acabado !== null ? 1 : 0,
      };
      // efectos activos (solo si hay alguno, para que el mensaje sea corto)
      const ef = {};
      for (const k of ['turbo', 'escudo', 'iman', 'invertido', 'trompo', 'lento', 'fantasma', 'tinta', 'caido', 'elefante', 'patina', 'clavado', 'oro']) if (j[k] > 0) ef[k] = r1(j[k]); if (j.loop > 0) ef.loop = r2(Math.min(1, j.loop));
      if (Object.keys(ef).length) base.ef = ef;
      if (j.ultima && this.fase === 'podio') base.ul = j.ultima;
      jug.push(base);
    }
    const st = {
      t: Date.now(), tj: r2(this.reloj), tiempo: null,
      f: this.fase === 'carrera' ? 'juego' : this.fase,
      tf: r1(this.tFase), j: jug, n: this.numCarrera, pista: this.pista,
    };
    if (this.fase === 'tienda') { st.oferta = this.ofertaEspecial; st.tt = Math.max(0, Math.ceil(T_TIENDA - this.tFase)); }
    else {
      st.mo = this.monedas ? this.monedas.map((m, i) => (m.viva ? i : -1)).filter((i) => i >= 0) : [];
      st.mm = this.monedas ? this.monedas.filter((m) => m.viva).map((m) => (m.t < 1 ? [r1(m.x), r1(m.y), r2(m.t)] : [r1(m.x), r1(m.y)])) : [];
      st.ac = this.aceites ? this.aceites.map((a) => [r1(a.x), r1(a.y)]) : [];
      st.mu = this.muros ? this.muros.map((m) => (m.w ? [r1(m.x), r1(m.y), r2(m.ang), r1(m.w)] : [r1(m.x), r1(m.y), r2(m.ang)])) : [];
      st.mi = this.misiles ? this.misiles.map((m) => [r1(m.x), r1(m.y), r2(Math.atan2(m.vy, m.vx))]) : [];
      st.tc = r1(this.tCarrera || 0); if (this.at) { const w = peligroAtajo(this.at, this.reloj); st.pe = [r1(w.x), r1(w.y)]; }
    }
    return st;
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
    premio('Piloto de oro', (n) => pl(n, 'carrera ganada', 'carreras ganadas'), 'victorias');
    premio('Tío Gilito', (n) => pl(n, 'moneda recogida', 'monedas recogidas'), 'monedas');
    premio('Lanzamisiles', (n) => pl(n, 'misil lanzado', 'misiles lanzados'), 'misiles');
    premio('Peonza', (n) => `${pl(n, 'trompo', 'trompos')}`, 'trompos');
    premio('Comprador compulsivo', (n) => `${n} monedas gastadas en la tienda`, 'gastado');
    premio('Jugador de póker', (n) => pl(n, 'especial conseguido', 'especiales conseguidos'), 'especiales');
    premio('Bañista de lava', (n) => `Se ha caído ${pl(n, 'vez', 'veces')}`, 'fuera');
    const niveles = [...new Set(lista.map((j) => j.puntos))].sort((a, b) => b - a);
    const ranking = niveles.map((n) => lista.filter((j) => j.puntos === n).map((j) => j.id));
    return { titulo: 'Subasta y carrera', premios, ranking };
  }

  destruir() {
    Events.off(this.motor);
    Composite.clear(this.motor.world, false);
    Engine.clear(this.motor);
  }
}

module.exports = { info, Juego };
