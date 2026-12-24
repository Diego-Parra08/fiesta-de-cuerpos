// ============================================================
//  server/modos/sumo.js — SUMO con cosas raras
// ------------------------------------------------------------
//  Todos contra todos encima de una plataforma flotando sobre el
//  agua. Si pisas fuera… ¡al agua! El último que queda gana la
//  ronda; gana la partida el primero que gana X rondas.
//
//  Botones:
//    A = EMPUJAR  (mantén pulsado para cargar, suelta para embestir)
//    B = SALTAR
//    C = OBJETO   (el que hayas cogido de una caja "?")
//    D = HABILIDAD (la de tu luchador: hay cinco para elegir, ver
//        LUCHADORES en compartido/sumo.mjs)
//
//  Cada ronda tiene una plataforma distinta (redonda, cuadrada que
//  gira, donut, con agujeros que se mueven, que se rompe a trozos)
//  y, a partir de ~35 s, la plataforma se va haciendo pequeña.
//
//  Objetos: plátano, muelle (supersalto con onda al caer), imán,
//  guante gigante (siguiente embestida brutal) y bola de bolos.
//  Eventos que le pasan a todos: viento, suelo de hielo, balancín
//  (se inclina hacia donde hay más gente), lluvia de pelotas de
//  playa y bola de bolos gigante.
//
//  Los eliminados no se aburren: se convierten en una NUBE que
//  vuela por encima y puede tirar plátanos cada pocos segundos.
//
//  Fases de cada ronda: 'cuenta' (3,2,1) -> 'juego' -> 'ronda'
//  (quién ha ganado) -> siguiente ronda ... -> 'fin'
// ============================================================

const Matter = require('matter-js');
const { Engine, Bodies, Body, Composite, Events } = Matter;
const { fisica, sumo, fps } = require('../compartido');   // (los .mjs ya están cargados cuando llega aquí)
const { MundoMapa, CAT } = require('../mapa');
const { FIS, pasoJugador } = fisica;
const { SUMO, pasoCarga, sobrePlataforma, losetas, LUCHADORES, HAB, andarHab } = sumo;
const LUCHADOR = Object.fromEntries(LUCHADORES.map((l) => [l.id, l]));

const R = FIS.RADIO_JUGADOR;
const REGLAS = { saltar: 'b', empujar: null };   // el empujón con carga lo lleva compartido/sumo.mjs

const PLATAFORMAS = ['redonda', 'cuadrada', 'agujeros', 'donut', 'trozos'];
const NOMBRE_PLAT = {
  redonda: 'Plataforma redonda', cuadrada: 'Plataforma cuadrada que gira', agujeros: 'Plataforma con agujeros',
  donut: 'Plataforma donut', trozos: 'Plataforma que se rompe',
};
const OBJETOS = { platano: 'PLÁTANO', muelle: 'MUELLE', iman: 'IMÁN', guante: 'GUANTE', bolos: 'BOLA' };
const EVENTOS = ['viento', 'hielo', 'balancin', 'pelotas', 'bolera'];
const NOMBRE_EV = {
  viento: '¡VIENTO!', hielo: '¡SUELO DE HIELO!', balancin: '¡BALANCÍN!',
  pelotas: '¡LLUVIA DE PELOTAS!', bolera: '¡BOLA GIGANTE!',
};

const info = {
  id: 'sumo',
  nombre: 'Sumo con cosas raras',
  fiesta: { min: 3, ajustes: { rondas: 2 } },
  bots: true,
  minJugadores: 1,
  botones: [
    { id: 'a', texto: 'EMPUJAR' },
    { id: 'b', texto: 'SALTAR' },
    { id: 'c', texto: 'OBJETO' },
    { id: 'd', texto: 'HABILIDAD' },
  ],
  get personajes() { return LUCHADORES; }, tituloPersonajes: 'Tu luchador',
  ajustes: [
    { clave: 'rondas', nombre: 'Partida', tipo: 'opciones', defecto: 3,
      opciones: [{ v: 2, t: 'Al mejor de 3' }, { v: 3, t: 'Al mejor de 5' }, { v: 4, t: 'Al mejor de 7' }] },
    { clave: 'mapa', nombre: 'Lugar', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, { v: 'japon', t: 'Mar de Japón' }, { v: 'volcan', t: 'Volcán' }, { v: 'cielo', t: 'Entre las nubes' }, { v: 'polar', t: 'Mar helado' }] },
    { clave: 'objetos', nombre: 'Cajas con objetos', tipo: 'interruptor', defecto: true },
    { clave: 'eventos', nombre: 'Cosas raras (viento, hielo…)', tipo: 'interruptor', defecto: true },
    { clave: 'nubes', nombre: 'Los eliminados tiran plátanos', tipo: 'interruptor', defecto: true },
  ],
  tipo: 'individual',
  equipos() { return []; },   // todos contra todos
};

// Solo para pruebas: SUMO_EVENTO=viento / SUMO_PLAT=trozos fuerzan el evento o la plataforma
const FORZAR_EV = process.env.SUMO_EVENTO || null;
const FORZAR_PLAT = process.env.SUMO_PLAT || null;

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (l) => l[Math.floor(Math.random() * l.length)];
const entre = (a, b) => a + Math.random() * (b - a);

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    // La plataforma (y el agua de alrededor) crece con el número de jugadores
    const n = Math.max(1, jugadores.length);
    this.RP = Math.max(300, Math.min(470, 250 + 24 * n));
    this.W = Math.round(2 * this.RP + 480);
    this.H = Math.round(2 * this.RP + 140);
    this.CX = this.W / 2; this.CY = this.H / 2 + 30;
    this.mapa = { nombre: 'Sumo', ancho: this.W, alto: this.H, paredes: [], zonas: [] };
    this.motor = Engine.create();
    this.motor.gravity.x = 0; this.motor.gravity.y = 0;
    this.mundo = new MundoMapa(this.motor, this.mapa);   // sin paredes: ¡el borde es el agua!
    this.eventos = [];
    this.pendientes = [];
    this.reloj = 0;
    this.victorias = new Map();
    this.ronda = 0;
    this.ordenPlataformas = [...PLATAFORMAS].sort(() => Math.random() - 0.5);
    this.jugadores = new Map();
    this.bolas = [];          // bolas de bolos y pelotas de playa (cuerpos de Matter)
    this.idBola = 0;
    jugadores.forEach((j) => this.anadirJugador(j));
    Events.on(this.motor, 'collisionStart', (e) => this.alChocar(e));
    this.nuevaRonda();
  }

  // ============================================================
  //  Jugadores
  // ============================================================
  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    const cuerpo = Bodies.circle(this.CX, this.CY, R, {
      label: 'jugador', restitution: 0.6, friction: 0, frictionAir: 0, density: 0.002,
      collisionFilter: { category: CAT.JUGADOR, mask: CAT.TODO },
    });
    Body.setInertia(cuerpo, Infinity);
    cuerpo.plugin.jid = d.id;
    this.jugadores.set(d.id, {
      id: d.id, nombre: d.nombre, cuerpo, enMundo: false,
      entrada: { x: 0, y: 0, a: false, b: false, c: false, d: false }, bot: !!d.bot,
      luch: LUCHADOR[d.personaje] ? d.personaje : azar(LUCHADORES).id, elegido: !!d.bot || !!LUCHADOR[d.personaje], sig: null, hab: null, tHab: 0, cdHab: 0, antD: false, habOtro: null,
      x: this.CX, y: this.CY, vx: 0, vy: 0, z: 0, vz: 0,
      empujon: 0, recarga: 0, mareo: 0, cdTrampolin: 0, antA: false, antB: false, dir: { x: 1, y: 0 },
      carga: 0, antCarga: false, recargaEmb: 0, fuerza: 0, mult: 1,
      antC: false, objeto: null, guante: 0, iman: 0, muelle: false, inmuneResbalon: 0,
      fuera: true, cayendo: 0, nube: { x: this.CX, y: 120, recarga: 0 },
      ultimoGolpe: null, cara: 'feliz',
      stats: { rondas: 0, tirados: 0, caidas: 0, solo: 0, resbalones: 0, platanosNube: 0, objetos: 0, embestidas: 0, habil: 0 },
    });
    this.victorias.set(d.id, this.victorias.get(d.id) || 0);
    // Si llega a mitad de ronda, empieza como nube
    if (this.fase === 'cuenta') this.colocar([...this.jugadores.values()]);
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    if (j.enMundo) Composite.remove(this.motor.world, j.cuerpo);
    this.jugadores.delete(id);
  }

  // el joystick va según la cámara de cada uno (r = hacia dónde mira): lo pasamos a direcciones del mapa
  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = { ...e, ...fps.girarEntrada(e, e.r || 0) }; }

  meterEnMundo(j, si) {
    if (si && !j.enMundo) Composite.add(this.motor.world, j.cuerpo);
    if (!si && j.enMundo) Composite.remove(this.motor.world, j.cuerpo);
    j.enMundo = si;
  }

  // Todos en círculo encima de la plataforma, mirando al centro
  colocar(lista) {
    const n = lista.length;
    // (con agujeros se empieza cerca del borde, por donde los agujeros no pasan nunca)
    const rad = this.pl.tipo === 'agujeros' ? this.pl.r * 0.83 : Math.min(this.pl.r * 0.62, 90 + n * 22);
    lista.forEach((j, i) => {
      const a = (i / n) * Math.PI * 2 + 0.4;
      let x = this.CX + Math.cos(a) * rad, y = this.CY + Math.sin(a) * rad * (this.pl.tipo === 'agujeros' ? 1 : 0.9);
      // en el donut, en el anillo
      if (this.pl.tipo === 'donut') { x = this.CX + Math.cos(a) * this.pl.r * 0.67; y = this.CY + Math.sin(a) * this.pl.r * 0.67; }
      Body.setPosition(j.cuerpo, { x, y });
      Body.setVelocity(j.cuerpo, { x: 0, y: 0 });
      Object.assign(j, {
        x, y, vx: 0, vy: 0, z: 0, vz: 0, empujon: 0, mareo: 0, carga: 0, recargaEmb: 0, fuerza: 0,
        objeto: null, guante: 0, iman: 0, muelle: false, fuera: false, cayendo: 0, ultimoGolpe: null,
        dir: { x: -Math.cos(a), y: -Math.sin(a) }, hab: null, tHab: 0, cdHab: { roca: 4, tifon: 4, rafaga: 2, culazo: 1.5, zarpas: 1 }[j.sig || j.luch] || 2, habOtro: null, antD: true,
      });
      if (j.sig) { j.luch = j.sig; j.sig = null; }
      this.meterEnMundo(j, true);
    });
  }

  // ============================================================
  //  Rondas
  // ============================================================
  nuevaRonda() {
    this.ronda++;
    const tipo = FORZAR_PLAT || this.ordenPlataformas[(this.ronda - 1) % this.ordenPlataformas.length];
    this.pl = { tipo, x: this.CX, y: this.CY, r: this.RP, r0: this.RP, ang: 0, ag: [], rotas: new Set(), tiemblan: new Map() };
    if (tipo === 'cuadrada') this.pl.r = this.RP * 1.02;
    if (tipo === 'trozos') this.pl.r = this.pl.r0 = this.RP * 1.05;
    this.actualizarPlataforma(0);
    // antes de la primera ronda, un momento para elegir luchador (si queda alguien por elegir)
    this.fase = this.ronda === 1 && [...this.jugadores.values()].some((j) => !j.elegido) ? 'elige' : 'cuenta';
    this.tFase = 0;
    this.tRonda = 0;
    this.ganadorRonda = null;
    this.ev = null; this.siguienteEv = FORZAR_EV ? 1.5 : 9; this.fuerza = { x: 0, y: 0 }; this.inclinacion = { x: 0, y: 0 };
    this.mapa.zonas = [];
    this.cajas = []; this.siguienteCaja = 4;
    this.platanos = [];
    for (const b of this.bolas) Composite.remove(this.motor.world, b.cuerpo);
    this.bolas = [];
    this.colocar([...this.jugadores.values()]);
    this.eventos.push({ t: 'ronda', n: this.ronda, pl: NOMBRE_PLAT[tipo] });
  }

  actualizarPlataforma(dt) {
    const pl = this.pl, t = this.tRonda || 0;
    // A partir de los 35 s se encoge hasta el 40 % en 35 s más
    const k = 1 - Math.min(1, Math.max(0, (t - 35) / 35)) * 0.6;
    pl.r = (pl.tipo === 'trozos' ? pl.r0 : this.RP * (pl.tipo === 'cuadrada' ? 1.02 : 1)) * k;
    if (pl.tipo === 'cuadrada') pl.ang += dt * 0.25;
    if (pl.tipo === 'agujeros') {
      pl.ag = [0, 1, 2].map((i) => {
        const a = t * 0.3 + (i * Math.PI * 2) / 3;
        const d = pl.r * 0.52;
        return [this.CX + Math.cos(a) * d, this.CY + Math.sin(a) * d, 62 + 8 * Math.sin(t * 0.8 + i)];
      });
    }
    if (pl.tipo === 'trozos' && this.fase === 'juego') {
      // Cada poco empieza a temblar una loseta (las de fuera primero) y a los 1,6 s se cae
      pl.cuenta = (pl.cuenta || 0) - dt;
      const lista = losetas(pl.x, pl.y, pl.r0);
      if (pl.cuenta <= 0 && t > 4) {
        pl.cuenta = Math.max(0.35, 1.6 - t * 0.02);
        const vivas = lista.map((q, i) => i).filter((i) => !pl.rotas.has(i) && !pl.tiemblan.has(i));
        if (vivas.length > 3) {
          // preferimos las más alejadas del centro (pero con algo de azar)
          vivas.sort((a, b) => (Math.hypot(lista[b].x - this.CX, lista[b].y - this.CY) + Math.random() * 160)
            - (Math.hypot(lista[a].x - this.CX, lista[a].y - this.CY) + Math.random() * 160));
          pl.tiemblan.set(vivas[0], 1.6);
        }
      }
      for (const [i, q] of pl.tiemblan) {
        const resto = q - dt;
        if (resto <= 0) { pl.tiemblan.delete(i); pl.rotas.add(i); this.eventos.push({ t: 'loseta', x: r1(lista[i].x), y: r1(lista[i].y) }); }
        else pl.tiemblan.set(i, resto);
      }
    }
  }

  vivos() { return [...this.jugadores.values()].filter((j) => !j.fuera && j.cayendo <= 0); }

  // ============================================================
  //  Choques
  // ============================================================
  alChocar(evento) {
    for (const par of evento.pairs) {
      const A = par.bodyA, B = par.bodyB;
      const et = [A.label, B.label].sort().join('-');
      const x = r1((A.position.x + B.position.x) / 2), y = r1((A.position.y + B.position.y) / 2);
      if (et === 'jugador-jugador') {
        const ja = this.jugadores.get(A.plugin.jid), jb = this.jugadores.get(B.plugin.jid);
        if (!ja || !jb) continue;
        const ra = Math.hypot(A.velocity.x, A.velocity.y), rb = Math.hypot(B.velocity.x, B.velocity.y);
        const [ata, vic] = ra >= rb ? [ja, jb] : [jb, ja];
        const vrel = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y);
        if (ata.empujon > 0 && vrel > 7) this.golpear(ata, vic, x, y);
        else if (vrel > 4) this.eventos.push({ t: 'choque', x, y });
      } else if (et === 'bola-jugador') {
        const cb = A.label === 'bola' ? A : B, cj = A.label === 'bola' ? B : A;
        const j = this.jugadores.get(cj.plugin.jid);
        const bola = this.bolas.find((b) => b.cuerpo === cb);
        if (!j || !bola) continue;
        const v = Math.hypot(cb.velocity.x, cb.velocity.y);
        if (bola.tipo === 'bolos' && v > 4) {
          const dueno = this.jugadores.get(bola.dueno);
          this.pendientes.push(() => this.lanzar(j, cb.velocity.x, cb.velocity.y, 15 + v * 0.6, 0.8, 420));
          if (dueno && dueno !== j) j.ultimoGolpe = { id: dueno.id, t: this.reloj };
          this.eventos.push({ t: 'golpe', x, y, id: j.id, fuerte: true });
        } else if (bola.tipo === 'pelota' && v > 3) {
          this.eventos.push({ t: 'pelotazo', x, y });
        }
      }
    }
  }

  // ============================================================
  //  Elegir luchador y usar su habilidad
  // ============================================================
  accion(id, d) {
    const j = this.jugadores.get(id); if (!j || d.t !== 'luchador' || !LUCHADOR[d.v]) return; j.elegido = true;
    if (this.fase === 'elige') { j.luch = d.v; this.eventos.push({ t: 'elige', id, v: d.v }); } else if (this.fase !== 'juego' || j.fuera) j.sig = d.v;
  }
  // el rival más cercano que tengo delante (dentro de «alc» y del cono «cono»)
  delante(j, alc, cono) { let o = null, md = alc; for (const q of this.vivos()) { if (q === j || q.z > 60) continue; const dx = q.cuerpo.position.x - j.x, dy = q.cuerpo.position.y - j.y, d = Math.hypot(dx, dy) || 1; if (d < md && (dx * j.dir.x + dy * j.dir.y) / d > cono) { md = d; o = q; } } return o; }
  usarHabilidad(j) {
    const L = LUCHADOR[j.luch], p = { x: r1(j.x), y: r1(j.y) }; j.cdHab = L.recarga; j.carga = 0; j.stats.habil++; let ok = 1;
    if (j.luch === 'culazo') { j.hab = 'culazo'; j.tHab = 1.6; j.vz = 700; j.z = Math.max(j.z, 0.1); }
    else if (j.luch === 'roca') { j.hab = 'roca'; j.tHab = HAB.ROCA; }
    else if (j.luch === 'tifon') { j.hab = 'tifon'; j.tHab = HAB.TIFON; j.tocados = new Map(); }
    else {
      const raf = j.luch === 'rafaga', o = this.delante(j, raf ? HAB.ALC_RAFAGA : HAB.ALC_ZARPAS, raf ? 0.25 : 0.72);
      if (!o) { ok = 0; j.cdHab = 3; j.hab = j.luch; j.tHab = 0.3; j.habOtro = null; } else { j.hab = j.luch; j.habOtro = o.id; j.nGolpes = 0; j.tHab = raf ? HAB.RAFAGA : HAB.ZARPAS; o.ultimoGolpe = { id: j.id, t: this.reloj }; if (!raf) j.firme = this.reloj + 0.9; }
    }
    this.eventos.push({ t: 'hab', id: j.id, h: j.luch, ok, de: j.habOtro, ...p });
  }
  // mientras dura. Devuelve cómo puede andar: { mult, quieto }
  pasoHabilidad(j, dt) {
    if (!j.hab) return andarHab(null); const c = j.cuerpo, o = j.habOtro ? this.jugadores.get(j.habOtro) : null; j.tHab -= dt;
    if (j.mareo > 0 && j.hab !== 'roca') { j.hab = null; j.habOtro = null; return andarHab(null); }      // le han dado: se corta
    if (j.hab === 'culazo') { if (j.z > 0 && j.vz < 60) j.vz -= 2600 * dt; if (j.z === 0 && j.tHab < 1.5) this.culetazo(j); return andarHab(null); }
    if (j.hab === 'rafaga' || j.hab === 'zarpas') {
      if (o && (o.fuera || o.cayendo > 0)) { j.hab = null; j.habOtro = null; return andarHab(null); }
      if (o) {
        const dx = o.cuerpo.position.x - j.x, dy = o.cuerpo.position.y - j.y, d = Math.hypot(dx, dy) || 1; j.dir = { x: dx / d, y: dy / d }; o.mareo = Math.max(o.mareo, 0.25); o.carga = 0; o.empujon = 0; o.hab = o.hab === 'roca' ? o.hab : null;
        if (o.hab === 'roca') { j.hab = null; j.habOtro = null; this.pendientes.push(() => this.lanzar(j, -dx, -dy, 11, 0.7, 260)); this.eventos.push({ t: 'rebota', id: o.id, de: j.id, x: r1(o.x), y: r1(o.y) }); return andarHab(null); }
        const hacia = j.hab === 'rafaga' ? 66 : 62, v = (d - hacia) * (j.hab === 'rafaga' ? 0.18 : 0.22); this.pendientes.push(() => Body.setVelocity(o.cuerpo, { x: -dx / d * v, y: -dy / d * v }));
        if (j.hab === 'rafaga') { const n = Math.floor((HAB.RAFAGA - j.tHab) / (HAB.RAFAGA / 8)); if (n > j.nGolpes) { j.nGolpes = n; this.eventos.push({ t: 'punio', id: o.id, de: j.id, n, x: r1(o.x), y: r1(o.y) }); } }
      }
      if (j.tHab <= 0) {
        if (o && j.hab === 'rafaga') { const dx = o.cuerpo.position.x - j.x, dy = o.cuerpo.position.y - j.y; o.ultimoGolpe = { id: j.id, t: this.reloj }; this.pendientes.push(() => this.lanzar(o, dx, dy, 10, 1.9, 240)); this.eventos.push({ t: 'golpe', id: o.id, x: r1(o.x), y: r1(o.y), fuerte: true }); }
        else if (o) { const ap = Math.hypot(j.entrada.x, j.entrada.y) > 0.3, dx = ap ? j.entrada.x : -j.dir.x, dy = ap ? j.entrada.y : -j.dir.y; o.ultimoGolpe = { id: j.id, t: this.reloj }; this.pendientes.push(() => { this.lanzar(o, dx, dy, 18, 1.1, 480); if (o.hab !== 'roca') { o.z = 80; o.cuerpo.collisionFilter.mask = CAT.PARED; } Body.setVelocity(j.cuerpo, { x: 0, y: 0 }); }); this.eventos.push({ t: 'suplex', id: o.id, de: j.id, x: r1(j.x), y: r1(j.y) }); }
        j.hab = null; j.habOtro = null;
      }
      return andarHab(j.hab);
    }
    if (j.hab === 'tifon') for (const q of this.vivos()) {
      if (q === j || q.z > 70 || (j.tocados.get(q.id) || 0) > this.reloj) continue; const dx = q.cuerpo.position.x - j.x, dy = q.cuerpo.position.y - j.y, d = Math.hypot(dx, dy) || 1; if (d > 82) continue; j.tocados.set(q.id, this.reloj + 0.7);
      if (q.hab === 'roca') { j.hab = null; this.pendientes.push(() => this.lanzar(j, -dx, -dy, 11, 0.7, 260)); this.eventos.push({ t: 'rebota', id: q.id, de: j.id, x: r1(q.x), y: r1(q.y) }); return andarHab(null); }
      q.ultimoGolpe = { id: j.id, t: this.reloj }; this.pendientes.push(() => this.lanzar(q, dx - dy * 0.55, dy + dx * 0.55, 12, 0.55, 290)); this.eventos.push({ t: 'golpe', id: q.id, x: r1(q.x), y: r1(q.y), fuerte: true });
    }
    if (j.hab === 'roca') { j.mareo = 0; void c; }
    if (j.tHab <= 0) j.hab = null; return andarHab(j.hab);
  }
  culetazo(j) {
    j.hab = 'sentado'; j.tHab = 0.4; this.eventos.push({ t: 'onda', id: j.id, x: r1(j.x), y: r1(j.y), h: 1 });
    for (const o of this.vivos()) { if (o === j || o.z > 45) continue; const dx = o.cuerpo.position.x - j.x, dy = o.cuerpo.position.y - j.y, d = Math.hypot(dx, dy); if (d < 235) { o.ultimoGolpe = { id: j.id, t: this.reloj }; if (o.hab === 'roca') continue; this.pendientes.push(() => this.lanzar(o, dx, dy, 19.5 * (1 - d / 420), 0.7, 330)); } }
  }

  // Lanzar a un jugador en la dirección (dx,dy) con velocidad "vel"
  lanzar(j, dx, dy, vel, mareo, vz) {
    if (j.hab === 'roca' || j.firme > this.reloj) return;     // ¡a la Roca no la mueve nadie! (ni a quien está agarrando a otro)
    const d = Math.hypot(dx, dy) || 1;
    j.mareo = Math.max(j.mareo, mareo);
    j.empujon = 0; j.carga = 0;
    j.vz = Math.max(j.vz, vz); if (j.z === 0) j.z = 0.1;
    Body.setVelocity(j.cuerpo, { x: (dx / d) * vel, y: (dy / d) * vel });
  }

  golpear(ata, vic, x, y) {
    const conGuante = ata.guante > 0;
    const f = ata.fuerza || 0;
    // contra la Roca, el que rebota es el que embiste
    if (vic.hab === 'roca') { ata.empujon = 0; ata.ultimoGolpe = { id: vic.id, t: this.reloj }; if (conGuante) ata.guante = 0; this.pendientes.push(() => { const dx = ata.cuerpo.position.x - vic.cuerpo.position.x, dy = ata.cuerpo.position.y - vic.cuerpo.position.y; this.lanzar(ata, dx, dy, 7 + 5 * f, 0.6, 260 + 160 * f); }); this.eventos.push({ t: 'rebota', id: vic.id, de: ata.id, x, y }); return; }
    const vel = (7.5 + 9 * f) * (conGuante ? 1.8 : 1);
    ata.stats.embestidas++;
    vic.ultimoGolpe = { id: ata.id, t: this.reloj };
    if (conGuante) ata.guante = 0;
    ata.empujon = 0;
    this.pendientes.push(() => {
      const dx = vic.cuerpo.position.x - ata.cuerpo.position.x;
      const dy = vic.cuerpo.position.y - ata.cuerpo.position.y;
      this.lanzar(vic, dx, dy, vel, 0.45 + 0.6 * f + (conGuante ? 0.6 : 0), 260 + 340 * f + (conGuante ? 300 : 0));
      // el que empuja rebota un poco hacia atrás
      Body.setVelocity(ata.cuerpo, { x: ata.cuerpo.velocity.x * 0.25, y: ata.cuerpo.velocity.y * 0.25 });
    });
    this.eventos.push({ t: 'golpe', x, y, id: vic.id, fuerte: f > 0.5 || conGuante, guante: conGuante ? 1 : 0 });
  }

  // ============================================================
  //  Objetos
  // ============================================================
  usarObjeto(j) {
    const o = j.objeto;
    if (!o) return;
    j.objeto = null;
    j.stats.objetos++;
    const { x, y } = j.cuerpo.position;
    if (o === 'platano') {
      this.platanos.push({ x: x - j.dir.x * 55, y: y - j.dir.y * 55, vida: 18, dueno: j.id, gracia: 0.8 });
    } else if (o === 'muelle') {
      j.vz = 1150; j.z = Math.max(j.z, 0.1); j.muelle = true;
    } else if (o === 'iman') {
      j.iman = 3.2;
    } else if (o === 'guante') {
      j.guante = 12;
    } else if (o === 'bolos') {
      this.crearBola('bolos', x + j.dir.x * 70, y + j.dir.y * 70, j.dir.x * 15, j.dir.y * 15, j.id);
    }
    this.eventos.push({ t: 'usa', id: j.id, o, x: r1(x), y: r1(y) });
  }

  crearBola(tipo, x, y, vx, vy, dueno = null) {
    const r = tipo === 'bolos' ? 32 : tipo === 'gigante' ? 62 : 30;
    const cuerpo = Bodies.circle(x, y, r, {
      label: 'bola', restitution: tipo === 'pelota' ? 0.95 : 0.3, friction: 0, frictionAir: tipo === 'pelota' ? 0.01 : 0.004,
      density: tipo === 'pelota' ? 0.0015 : 0.02,
      collisionFilter: { category: CAT.BALON, mask: CAT.TODO },
    });
    Body.setVelocity(cuerpo, { x: vx, y: vy });
    Composite.add(this.motor.world, cuerpo);
    this.bolas.push({ id: ++this.idBola, tipo: tipo === 'gigante' ? 'bolos' : tipo, r, cuerpo, vida: tipo === 'pelota' ? 7 : 7, dueno, t0: this.reloj });
  }

  ponerCaja() {
    for (let intento = 0; intento < 20; intento++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * this.pl.r * 0.8;
      const x = this.CX + Math.cos(a) * d, y = this.CY + Math.sin(a) * d;
      if (sobrePlataforma(this.pl, x, y, -40)) {
        this.cajas.push({ x, y, tipo: azar(Object.keys(OBJETOS)) });
        return;
      }
    }
  }

  // ============================================================
  //  Eventos raros (para todos)
  // ============================================================
  empezarEvento() {
    const tipo = FORZAR_EV || azar(EVENTOS.filter((e) => !(this.pl.tipo === 'trozos' && e === 'hielo' && Math.random() < 0.5)));
    const dur = { viento: 7, hielo: 8, balancin: 10, pelotas: 7, bolera: 6 }[tipo];
    const a = Math.random() * Math.PI * 2;
    this.ev = { tipo, t: 0, dur, dx: Math.cos(a), dy: Math.sin(a), sig: 0 };
    if (tipo === 'hielo') this.mapa.zonas = [{ tipo: 'hielo', x: this.W / 2, y: this.H / 2, w: this.W * 3, h: this.H * 3 }];
    if (tipo === 'bolera') {
      // una bola gigante cruza la plataforma de lado a lado (apuntando cerca del centro)
      const desde = { x: this.CX - Math.cos(a) * 760, y: this.CY - Math.sin(a) * 560 };
      const hacia = { x: this.CX + entre(-120, 120), y: this.CY + entre(-90, 90) };
      const d = Math.hypot(hacia.x - desde.x, hacia.y - desde.y);
      this.crearBola('gigante', desde.x, desde.y, ((hacia.x - desde.x) / d) * 11, ((hacia.y - desde.y) / d) * 11);
    }
    this.eventos.push({ t: 'evento', e: tipo, txt: NOMBRE_EV[tipo] });
  }

  actualizarEvento(dt) {
    const ev = this.ev;
    this.fuerza = { x: 0, y: 0 };
    if (!ev) {
      if (this.ajustes.eventos && this.fase === 'juego') {
        this.siguienteEv -= dt;
        if (this.siguienteEv <= 0) this.empezarEvento();
      }
      // el balancín vuelve a su sitio poco a poco
      this.inclinacion.x *= 0.95; this.inclinacion.y *= 0.95;
      return;
    }
    ev.t += dt;
    const sube = Math.min(1, ev.t / 1.2) * Math.min(1, (ev.dur - ev.t) / 1);   // entra y sale suave
    if (ev.tipo === 'viento') {
      this.fuerza = { x: ev.dx * 0.34 * sube, y: ev.dy * 0.34 * sube };
    } else if (ev.tipo === 'balancin') {
      // se inclina hacia donde hay más gente (el centro de masas de los vivos)
      const v = this.vivos();
      let mx = 0, my = 0;
      for (const j of v) { mx += j.cuerpo.position.x - this.CX; my += j.cuerpo.position.y - this.CY; }
      if (v.length) { mx /= v.length * this.pl.r; my /= v.length * this.pl.r; }
      const objetivo = { x: Math.max(-1, Math.min(1, mx * 2.2)), y: Math.max(-1, Math.min(1, my * 2.2)) };
      this.inclinacion.x += (objetivo.x - this.inclinacion.x) * 0.03;
      this.inclinacion.y += (objetivo.y - this.inclinacion.y) * 0.03;
      this.fuerza = { x: this.inclinacion.x * 0.42 * sube, y: this.inclinacion.y * 0.42 * sube };
    } else if (ev.tipo === 'pelotas') {
      ev.sig -= dt;
      if (ev.sig <= 0 && ev.t < ev.dur - 1.5) {
        ev.sig = 0.32;
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * this.pl.r;
        this.crearBola('pelota', this.CX + Math.cos(a) * d, this.CY + Math.sin(a) * d, entre(-6, 6), entre(-6, 6));
      }
    }
    if (ev.tipo !== 'balancin') { this.inclinacion.x *= 0.95; this.inclinacion.y *= 0.95; }
    if (ev.t >= ev.dur) {
      if (ev.tipo === 'hielo') this.mapa.zonas = [];
      this.ev = null;
      this.siguienteEv = entre(7, 11);
    }
  }

  // ============================================================
  //  Un paso de simulación (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.reloj += dt;
    this.tFase += dt;
    const quieto = { x: 0, y: 0, a: false, b: false, c: false, d: false };
    if (this.fase === 'elige' && (this.tFase > 12 || (this.tFase > 1.2 && ![...this.jugadores.values()].some((j) => !j.elegido)))) { this.fase = 'cuenta'; this.tFase = 0; }

    if (this.fase === 'cuenta' && this.tFase >= 3) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); }
    if (this.fase === 'juego') this.tRonda += dt;
    this.actualizarPlataforma(dt);
    this.actualizarEvento(dt);

    // cajas nuevas
    if (this.fase === 'juego' && this.ajustes.objetos) {
      this.siguienteCaja -= dt;
      if (this.siguienteCaja <= 0) { this.siguienteCaja = entre(4, 7); if (this.cajas.length < 3) this.ponerCaja(); }
    }
    // las cajas que se quedan fuera de la plataforma (se encoge) se caen
    this.cajas = this.cajas.filter((c) => sobrePlataforma(this.pl, c.x, c.y, -10));

    const imanes = [...this.jugadores.values()].filter((j) => j.iman > 0 && !j.fuera);

    for (const j of this.jugadores.values()) {
      // ---------- los eliminados son NUBES ----------
      if (j.fuera) {
        const n = j.nube, e = j.entrada;
        n.x = Math.max(40, Math.min(this.W - 40, n.x + e.x * 9));
        n.y = Math.max(60, Math.min(this.H - 40, n.y + e.y * 9));
        n.recarga = Math.max(0, n.recarga - dt);
        if (e.c && !j.antC && n.recarga === 0 && this.ajustes.nubes && this.fase === 'juego') {
          n.recarga = 6;
          j.stats.platanosNube++;
          this.platanos.push({ x: n.x, y: n.y, vida: 12, dueno: j.id, gracia: 0, cae: 0.6 });
          this.eventos.push({ t: 'nubePlatano', id: j.id, x: r1(n.x), y: r1(n.y) });
        }
        j.antC = !!e.c;
        continue;
      }
      const c = j.cuerpo;
      j.x = c.position.x; j.y = c.position.y; j.vx = c.velocity.x; j.vy = c.velocity.y;

      // ---------- cayéndose al agua ----------
      if (j.cayendo > 0) {
        j.cayendo -= dt;
        j.z -= 520 * dt;
        Body.setVelocity(c, { x: j.vx * 0.94, y: j.vy * 0.94 });
        if (j.cayendo <= 0) this.eliminar(j);
        continue;
      }

      for (const k of ['guante', 'iman', 'inmuneResbalon']) j[k] = Math.max(0, j[k] - dt);
      let e = this.fase === 'juego' ? j.entrada : quieto;
      // habilidad del luchador
      j.cdHab = Math.max(0, j.cdHab - dt); if (e.d && !j.antD && !j.cdHab && !j.hab && j.mareo === 0 && j.empujon <= 0 && j.z === 0) this.usarHabilidad(j); j.antD = !!e.d;
      const an = this.pasoHabilidad(j, dt); if (an.quieto) e = { ...e, a: false, b: false, ...(an.mult === 0 ? { x: 0, y: 0 } : {}) };

      // objeto
      if (e.c && !j.antC && j.objeto && j.mareo === 0) this.usarObjeto(j);
      j.antC = !!e.c;

      if (pasoCarga(j, e, dt, an.mult || 1) === 'embestida') this.eventos.push({ t: 'empujon', id: j.id, f: r2(j.fuerza) });
      const zAntes = j.z;
      for (const ev of pasoJugador(j, e, this.mapa, dt, REGLAS)) if (ev === 'salto') this.eventos.push({ t: 'salto', id: j.id });

      // Fuerzas de todos: viento / balancín (solo en el suelo)
      if (j.z === 0 && j.hab !== 'roca') { j.vx += this.fuerza.x; j.vy += this.fuerza.y; }
      // Imanes de otros jugadores: te arrastran hacia ellos
      for (const m of imanes) {
        if (m === j || j.hab === 'roca') continue;
        const dx = m.cuerpo.position.x - j.x, dy = m.cuerpo.position.y - j.y, d = Math.hypot(dx, dy) || 1;
        if (d > 70) { j.vx += (dx / d) * 0.6; j.vy += (dy / d) * 0.6; }
      }
      Body.setVelocity(c, { x: j.vx, y: j.vy });
      c.collisionFilter.mask = j.z > FIS.ALTURA_AIRE ? CAT.PARED : CAT.TODO;

      // Al aterrizar del muelle: ¡onda expansiva!
      if (j.muelle && zAntes > 0 && j.z === 0) {
        j.muelle = false;
        this.eventos.push({ t: 'onda', id: j.id, x: r1(j.x), y: r1(j.y) });
        for (const o of this.jugadores.values()) {
          if (o === j || o.fuera || o.cayendo > 0 || o.z > 40) continue;
          const dx = o.cuerpo.position.x - j.x, dy = o.cuerpo.position.y - j.y, d = Math.hypot(dx, dy);
          if (d < 260) {
            o.ultimoGolpe = { id: j.id, t: this.reloj };
            this.pendientes.push(() => this.lanzar(o, dx, dy, 22 * (1 - d / 330), 0.8, 380));
          }
        }
      }

      if (j.z === 0) {
        // ¿coge una caja?
        const k = this.cajas.findIndex((q) => Math.hypot(q.x - j.x, q.y - j.y) < R + 30);
        if (k >= 0 && !j.objeto) {
          j.objeto = this.cajas[k].tipo;
          this.eventos.push({ t: 'coge', id: j.id, o: j.objeto, x: r1(this.cajas[k].x), y: r1(this.cajas[k].y) });
          this.cajas.splice(k, 1);
        }
        // ¿pisa un plátano?
        if (j.inmuneResbalon === 0) {
          const p = this.platanos.findIndex((q) => !q.cae && Math.hypot(q.x - j.x, q.y - j.y) < R + 14 && !(q.dueno === j.id && q.gracia > 0));
          if (p >= 0) {
            const q = this.platanos[p];
            this.platanos.splice(p, 1);
            j.stats.resbalones++;
            j.inmuneResbalon = 1.5;
            const v = Math.hypot(j.vx, j.vy);
            const dx = v > 1 ? j.vx : Math.cos(this.reloj * 7), dy = v > 1 ? j.vy : Math.sin(this.reloj * 7);
            if (q.dueno !== j.id) j.ultimoGolpe = { id: q.dueno, t: this.reloj };
            this.pendientes.push(() => this.lanzar(j, dx, dy, 13 + v, 1.1, 300));
            this.eventos.push({ t: 'resbalon', id: j.id, x: r1(j.x), y: r1(j.y) });
          }
        }
        // ¿Está fuera de la plataforma? ¡Al agua!
        if (this.fase !== 'cuenta' && !sobrePlataforma(this.pl, j.x, j.y)) this.empezarCaida(j);
      }
      j.cara = j.cayendo > 0 ? 'susto' : j.mareo > 0 ? 'mareo' : j.carga > 0.2 || j.empujon > 0 ? 'esfuerzo' : j.z > 150 ? 'susto' : 'feliz';
    }

    // plátanos y bolas
    for (const p of this.platanos) { p.vida -= dt; p.gracia -= dt; if (p.cae) p.cae = Math.max(0, p.cae - dt); }
    this.platanos = this.platanos.filter((p) => p.vida > 0 && sobrePlataforma(this.pl, p.x, p.y, -5));
    for (const b of this.bolas) b.vida -= dt;
    this.bolas = this.bolas.filter((b) => {
      const { x, y } = b.cuerpo.position;
      const lejos = Math.abs(x - this.CX) > 1100 || Math.abs(y - this.CY) > 900;
      const sinSuelo = b.tipo === 'pelota' && !sobrePlataforma(this.pl, x, y, b.r);
      if (b.vida <= 0 || lejos || sinSuelo) { Composite.remove(this.motor.world, b.cuerpo); return false; }
      return true;
    });

    Engine.update(this.motor, 1000 / 60);
    for (const f of this.pendientes) f();
    this.pendientes = [];

    this.revisarRonda();
  }

  empezarCaida(j) {
    j.cayendo = 0.9;
    j.carga = 0; j.empujon = 0; j.mareo = Math.max(j.mareo, 1);
    j.stats.caidas++;
    c_quitarChoques(j);
    // ¿Quién le ha tirado? (el último que le dio en los últimos 4 s)
    let por = null;
    if (j.ultimoGolpe && this.reloj - j.ultimoGolpe.t < 4) por = this.jugadores.get(j.ultimoGolpe.id);
    if (por && por !== j) por.stats.tirados++; else j.stats.solo++;
    this.eventos.push({ t: 'cae', id: j.id, x: r1(j.x), y: r1(j.y), por: por && por !== j ? por.id : null });
  }

  eliminar(j) {
    j.fuera = true;
    j.cayendo = 0;
    this.meterEnMundo(j, false);
    j.nube = { x: Math.max(60, Math.min(this.W - 60, j.x)), y: 110, recarga: 2 };
  }

  revisarRonda() {
    if (this.fase === 'juego') {
      const enJuego = [...this.jugadores.values()].filter((j) => !j.fuera);
      const vivos = this.vivos();
      const quedanCayendo = enJuego.some((j) => j.cayendo > 0);
      const total = this.jugadores.size;
      // Fin de ronda: queda 1 (o 0) de pie y nadie se está cayendo; o un tiempo máximo
      if ((total > 1 && vivos.length <= 1 && !quedanCayendo) || (total <= 1 && vivos.length === 0 && !quedanCayendo) || this.tRonda > 110) {
        const g = vivos.length === 1 && total > 1 ? vivos[0] : null;
        this.ganadorRonda = g ? g.id : null;
        if (g) { this.victorias.set(g.id, (this.victorias.get(g.id) || 0) + 1); g.stats.rondas++; }
        this.fase = 'ronda';
        this.tFase = 0;
        this.ev = null; this.mapa.zonas = [];
        this.eventos.push({ t: 'ganaRonda', id: this.ganadorRonda });
      }
    } else if (this.fase === 'ronda' && this.tFase >= 3.6) {
      const objetivo = this.ajustes.rondas;
      const campeon = [...this.victorias.entries()].find(([id, v]) => v >= objetivo && this.jugadores.has(id));
      if (campeon || this.ronda >= objetivo * 2 - 1 + 4) { this.fase = 'fin'; this.tFase = 0; }
      else this.nuevaRonda();
    }
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    return {
      modo: 'sumo', lugar: (this.lugar = this.lugar || (['japon', 'volcan', 'cielo', 'polar'].includes(this.ajustes.mapa) ? this.ajustes.mapa : ['japon', 'volcan', 'cielo', 'polar'][Math.floor(Math.random() * 4)])), luchadores: LUCHADORES,
      mapa: this.mapa,
      botones: info.botones,
      reglas: REGLAS,
      objetos: OBJETOS,
      objetivo: this.ajustes.rondas,
      centro: { x: this.CX, y: this.CY },
    };
  }

  estado() {
    const jug = [], nubes = [];
    for (const j of this.jugadores.values()) {
      if (j.fuera) { nubes.push([j.id, r1(j.nube.x), r1(j.nube.y), r1(j.nube.recarga), j.sig || j.luch]); continue; }
      const c = j.cuerpo;
      jug.push({
        id: j.id, x: r1(c.position.x), y: r1(c.position.y), z: r1(j.z),
        vx: r1(c.velocity.x), vy: r1(c.velocity.y), vz: Math.round(j.vz),
        c: j.cara, m: j.mareo > 0 || j.cayendo > 0 ? 1 : 0,
        ca: j.carga > 0 ? r2(j.carga) : 0, re: j.recargaEmb > 0 ? r2(j.recargaEmb / SUMO.RECARGA) : 0,
        o: j.objeto, l: j.luch, s: j.sig, h: j.hab, th: j.hab ? r2(j.tHab) : 0, hc: r1(j.cdHab), ho: j.habOtro, el: j.elegido ? 1 : 0, gu: j.guante > 0 ? 1 : 0, im: j.iman > 0 ? 1 : 0, cae: j.cayendo > 0 ? 1 : 0,
      });
    }
    const pl = this.pl;
    return {
      t: Date.now(),
      tj: Math.round(this.reloj * 1000) / 1000,
      tiempo: null,
      f: this.fase === 'juego' ? 'juego' : this.fase,
      tf: r1(this.tFase),
      j: jug,
      nubes,
      pl: {
        tipo: pl.tipo, x: pl.x, y: pl.y, r: r1(pl.r), r0: pl.r0, ang: r2(pl.ang),
        ag: pl.ag.map((a) => a.map(r1)), rotas: [...pl.rotas], tb: [...pl.tiemblan.keys()],
      },
      ev: this.ev ? { tipo: this.ev.tipo, dx: r2(this.ev.dx), dy: r2(this.ev.dy), t: r1(this.ev.t), dur: this.ev.dur } : null,
      fz: [r2(this.fuerza.x), r2(this.fuerza.y)],
      inc: [r2(this.inclinacion.x), r2(this.inclinacion.y)],
      hielo: this.mapa.zonas.length > 0 ? 1 : 0,
      cajas: this.cajas.map((q) => [r1(q.x), r1(q.y)]),
      pt: this.platanos.map((p) => [r1(p.x), r1(p.y), p.cae ? r2(p.cae) : 0]),
      bolas: this.bolas.map((b) => [b.id, r1(b.cuerpo.position.x), r1(b.cuerpo.position.y), b.r, b.tipo === 'pelota' ? 1 : 0]),
      vic: Object.fromEntries(this.victorias),
      rn: this.ronda,
      gr: this.ganadorRonda,
    };
  }

  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }

  terminado() { return this.fase === 'fin' && this.tFase > 0.2; }

  resultados() {
    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo, desc, campo) => {
      const mejor = lista.reduce((m, j) => (!m || j.stats[campo] > m.stats[campo] ? j : m), null);
      if (mejor && mejor.stats[campo] > 0) premios.push({ titulo, desc: desc(mejor.stats[campo]), id: mejor.id, nombre: mejor.nombre });
    };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('Yokozuna', (n) => pl(n, 'ronda ganada', 'rondas ganadas'), 'rondas');
    premio('El abusón', (n) => `Ha tirado al agua a ${pl(n, 'rival', 'rivales')}`, 'tirados');
    premio('Kamikaze', (n) => `Se ha tirado solito ${pl(n, 'vez', 'veces')}`, 'solo');
    premio('Pies de mantequilla', (n) => pl(n, 'resbalón', 'resbalones'), 'resbalones');
    premio('Nube rencorosa', (n) => `${pl(n, 'plátano', 'plátanos')} desde el cielo`, 'platanosNube');
    premio('Coleccionista', (n) => pl(n, 'objeto usado', 'objetos usados'), 'objetos');
    // ranking: rondas ganadas y, si empatan, a cuántos han tirado
    const punt = (j) => (this.victorias.get(j.id) || 0) * 100 + j.stats.tirados;
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    const ranking = niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id));
    return { titulo: 'Sumo con cosas raras', premios, ranking };
  }

  destruir() {
    Events.off(this.motor);
    Composite.clear(this.motor.world, false);
    Engine.clear(this.motor);
  }
}

// Mientras se cae, ya no choca con nadie (para que no "salve" a otros)
function c_quitarChoques(j) { j.cuerpo.collisionFilter.mask = 0; }

module.exports = { info, Juego };
