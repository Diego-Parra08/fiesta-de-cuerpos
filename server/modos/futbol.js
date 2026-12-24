// ============================================================
//  server/modos/futbol.js — Fútbol con superpoderes
// ------------------------------------------------------------
//  Cada jugador lleva a su futbolista. Botones:
//    A = CHUTAR  (mantén pulsado para cargar, suelta para chutar)
//    B = PODER   (el de tu personaje; luego hay que esperar la recarga)
//    C = OBJETO  (el que hayas cogido de una caja sorpresa)
//    D = SEGADA  (una por partido, solo defendiendo y con el balón en tu campo)
//
//  En los partidos de más de 1 contra 1, cada equipo tiene PORTERO:
//  no puede pasar del medio campo, lleva guantes y dentro de su área
//  atrapa el balón con las manos (nadie se lo puede quitar).
//
//  Esquema de una partida:
//    'intro' (presentación anime de los dos equipos) -> 'juego'
//    'juego' -> (gol) -> 'gol' (cámara lenta + celebración) -> saque -> 'juego'
//    'juego' -> (segada) -> 'segada' (cine) -> 'penalti' -> gol o parada -> ...
//    se acaba el tiempo: si hay empate -> GOL DE ORO (el siguiente gol gana)
//    -> 'fin'
//  El equipo ROJO defiende la portería de la IZQUIERDA y ataca a la derecha.
// ============================================================

const Matter = require('matter-js');
const { Engine, Bodies, Body, Composite, Events } = Matter;
const { fisica } = require('../compartido');
const { MundoMapa, CAT } = require('../mapa');
const { MAPAS, TAMANOS, construirMapa } = require('./futbol-mapas');
const { FIS, pasoJugador, paredesFutbol } = fisica;

const R = FIS.RADIO_JUGADOR;
const RADIO_BALON = 22;
const VEL_MAX_BALON = 24;
const REGLAS = { saltar: 'c', empujar: null }; // en el fútbol se salta con el botón C (para esquivar)
const RECARGA_SEGADA = 45;   // segundos entre segadas de cada jugador
const RECARGA_PUNCH = 45;    // segundos entre punches
const T_ATURDIDO = 5;        // segundos que se queda KO el que recibe un punch
const PROFUNDIDAD_PORTERIA = 70;
const INTRO = { equipo: 4.1, vs: 1.7 };   // presentación: segundos por equipo y del cara a cara final

// ---------- personajes ----------
const PERSONAJES = [
  { id: 'rayo', nombre: 'Rayo', poder: 'Sprint', desc: 'Corre muchísimo durante 2,5 segundos.', recarga: 7 },
  { id: 'muro', nombre: 'Muro', poder: 'Pared', desc: 'Levanta una pared delante de ti durante 4 segundos.', recarga: 10 },
  { id: 'iman', nombre: 'Imán', poder: 'Atracción', desc: 'Atrae el balón hacia ti durante 2,5 segundos.', recarga: 9 },
  { id: 'canon', nombre: 'Cañón', poder: 'Supertiro', desc: 'Tu siguiente chut sale a velocidad brutal.', recarga: 8 },
  { id: 'fantasma', nombre: 'Fantasma', poder: 'Atravesar', desc: 'Atraviesas a los jugadores durante 3 segundos.', recarga: 8 },
  { id: 'hielo', nombre: 'Hielo', poder: 'Congelar', desc: 'Congela 2 segundos al rival más cercano.', recarga: 11 },
];
const PERSONAJE = Object.fromEntries(PERSONAJES.map((p) => [p.id, p]));

// ---------- objetos de las cajas sorpresa ----------
const OBJETOS = {
  gigante: 'Balón gigante',
  porteria: 'Portería gigante',
  loco: 'Balón loco',
  invertir: 'Controles al revés',
  dosbalones: 'Dos balones',
};

const info = {
  id: 'futbol',
  nombre: 'Fútbol con superpoderes',
  fiesta: { min: 2, ajustes: { duracion: 120, intro: false } },
  bots: true,
  minJugadores: 1,
  botones: [
    { id: 'a', texto: 'CHUTAR' },
    { id: 'b', texto: 'PODER' },
    { id: 'c', texto: 'SALTAR' },
    { id: 'd', texto: 'SEGADA' },
    { id: 'e', texto: 'PUNCH' },
    { id: 'f', texto: 'OBJETO' },
  ],
  personajes: PERSONAJES,
  ajustes: [
    { clave: 'duracion', nombre: 'Duración', tipo: 'opciones', defecto: 180,
      opciones: [{ v: 120, t: '2 min' }, { v: 180, t: '3 min' }, { v: 300, t: '5 min' }, { v: 0, t: 'Sin límite' }] },
    { clave: 'goles', nombre: 'Se gana…', tipo: 'opciones', defecto: 0,
      opciones: [{ v: 0, t: 'Por tiempo' }, { v: 3, t: 'A 3 goles' }, { v: 5, t: 'A 5 goles' }, { v: 10, t: 'A 10 goles' }] },
    { clave: 'diferencia', nombre: 'Ganar por 2 goles de diferencia', tipo: 'interruptor', defecto: false },
    { clave: 'campeonato', nombre: 'Campeonato (liga + final)', tipo: 'interruptor', defecto: false },
    { clave: 'tamano', nombre: 'Campo', tipo: 'opciones', defecto: 'auto',
      opciones: [{ v: 'auto', t: 'Automático' }, { v: 'pequeno', t: 'Pequeño (1c1)' },
                 { v: 'mediano', t: 'Mediano (3c3)' }, { v: 'grande', t: 'Grande (5c5)' }] },
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar',
      opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'poderes', nombre: 'Superpoderes', tipo: 'interruptor', defecto: true },
    { clave: 'cajas', nombre: 'Cajas sorpresa', tipo: 'interruptor', defecto: true },
    { clave: 'tiempoLoco', nombre: 'Tiempo loco (viento, lluvia…)', tipo: 'interruptor', defecto: true },
    { clave: 'intro', nombre: 'Presentación de los equipos', tipo: 'interruptor', defecto: true },
  ],
  equipos() {
    return [
      { id: 'rojo', nombre: 'Rojos', color: '#ff4d6d' },
      { id: 'azul', nombre: 'Azules', color: '#4cc9f0' },
    ];
  },
};

// Posiciones de saque (fracciones del campo) para el equipo rojo; el azul es el espejo
const FORMACION = [[0.3, 0.5], [0.17, 0.3], [0.17, 0.7], [0.38, 0.22], [0.38, 0.78]];

// Lados del penalti vistos DESDE EL QUE CHUTA (la cámara del penalti está detrás de él)
const LADOS = ['izquierda', 'centro', 'derecha'];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const suave = (v) => v * v * (3 - 2 * v);            // aceleración suave (empieza y acaba despacio)
const mezclar = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];

const EMPUJA = 2.4;      // cuánto más notan el viento los jugadores que el balón (también en modos/futbol.js del móvil)

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    // --- tamaño del campo ---
    let tam = ajustes.tamano;
    if (tam === 'auto') {
      const porEquipo = (e) => jugadores.filter((j) => j.equipo === e).length;
      const maximo = Math.max(porEquipo('rojo'), porEquipo('azul'));
      tam = maximo <= 1 ? 'pequeno' : maximo <= 3 ? 'mediano' : 'grande';
    }
    this.tam = TAMANOS[tam];
    const idMapa = ajustes.mapa === 'azar' ? azar(Object.keys(MAPAS)) : ajustes.mapa;
    this.mapa = construirMapa(idMapa, this.tam);
    this.porterias = { izq: this.tam.porteria, der: this.tam.porteria }; // media altura actual
    this.mapa.paredes = paredesFutbol(this.mapa.ancho, this.mapa.alto, this.porterias.izq, this.porterias.der, PROFUNDIDAD_PORTERIA);

    this.motor = Engine.create();
    this.motor.gravity.x = 0;
    this.motor.gravity.y = 0;
    this.mundo = new MundoMapa(this.motor, this.mapa);

    this.tiempo = 0;           // reloj del partido (se para durante las celebraciones)
    this.tiempoMapa = 0;       // reloj de los muros móviles
    this.reloj = 0;            // reloj real
    this.fase = 'juego';
    this.tGol = 0;
    this.oro = false;
    this.marcador = { rojo: 0, azul: 0 };
    this.eventos = [];
    this.cajas = [];
    this.siguienteCaja = 5;
    this.numCaja = 0;
    this.murosTemp = [];
    this.efectos = { gigante: 0, loco: 0, porteriaIzq: 0, porteriaDer: 0, dosbalones: 0 };

    this.balones = [];
    this.crearBalon(this.mapa.ancho / 2, this.mapa.alto / 2, false);

    this.clima = { t: 'sol', dura: 14 + Math.random() * 8, a: 0, f: 0 }; this.fuerza = { x: 0, y: 0 }; this.incli = 0;   // tiempo loco
    this.sujeto = null;   // {j, b}: el portero tiene el balón en las manos
    this.cine = null;     // animaciones especiales (segada, penalti)

    this.jugadores = new Map();
    jugadores.forEach((j) => this.anadirJugador(j));
    this.asignarPorteros();
    this.saque();
    // antes de empezar: primeros planos de un equipo, del otro, y cara a cara
    if (ajustes.intro) {
      const orden = ['rojo', 'azul'].filter((e) => jugadores.some((j) => (j.equipo === 'azul' ? 'azul' : 'rojo') === e));
      if (Math.random() < 0.5) orden.reverse();
      this.intro = { t: 0, orden, s: 1 + Math.floor(Math.random() * 9000), dur: orden.length * INTRO.equipo + (orden.length > 1 ? INTRO.vs : 0) };
      this.fase = 'intro'; this.eventos = [];
    }

    Events.on(this.motor, 'collisionStart', (e) => this.alChocar(e));
  }

  // ============================================================
  //  Balones
  // ============================================================
  crearBalon(x, y, extra) {
    const cuerpo = Bodies.circle(x, y, RADIO_BALON, {
      label: 'balon', restitution: 0.8, friction: 0, frictionAir: 0.012, density: 0.0006,
      collisionFilter: { category: CAT.BALON, mask: CAT.TODO },
    });
    Composite.add(this.motor.world, cuerpo);
    const b = { id: this.balones.length ? Math.max(...this.balones.map((x) => x.id)) + 1 : 0,
      cuerpo, radio: RADIO_BALON, extra, ultimo: null, capHasta: 0, cap: VEL_MAX_BALON };
    this.balones.push(b);
    return b;
  }

  quitarBalon(b) {
    Composite.remove(this.motor.world, b.cuerpo);
    this.balones = this.balones.filter((x) => x !== b);
  }

  escalarBalon(b, factor) {
    Body.scale(b.cuerpo, factor, factor);
    b.radio *= factor;
  }

  // ============================================================
  //  Jugadores
  // ============================================================
  anadirJugador(datos) {
    if (this.jugadores.has(datos.id)) return;
    const cuerpo = Bodies.circle(this.mapa.ancho / 2, this.mapa.alto / 2, R, {
      label: 'jugador', restitution: 0.4, friction: 0, frictionAir: 0, density: 0.002,
      collisionFilter: { category: CAT.JUGADOR, mask: CAT.TODO },
    });
    Body.setInertia(cuerpo, Infinity);
    cuerpo.plugin.jid = datos.id;
    Composite.add(this.motor.world, cuerpo);
    const personaje = PERSONAJE[datos.personaje] ? datos.personaje : azar(PERSONAJES).id;
    const j = {
      id: datos.id, nombre: datos.nombre, equipo: datos.equipo === 'azul' ? 'azul' : 'rojo',
      personaje, cuerpo, quierePortero: !!datos.portero,
      entrada: { x: 0, y: 0, a: false, b: false, c: false },
      x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0,
      empujon: 0, recarga: 0, mareo: 0, cdTrampolin: 0, antA: false, antB: false,
      dir: { x: datos.equipo === 'azul' ? -1 : 1, y: 0 }, mult: 1, congelado: 0, invertido: 0,
      // fútbol
      carga: 0, cargando: false, antChute: false, antPoder: false, antObjeto: false,
      recargaPoder: 0, sprint: 0, fantasma: 0, iman: 0, canonListo: false,
      objeto: null, cara: 'feliz',
      esPortero: false, recargaSegada: 0, recargaPunch: 0, aturdido: 0, inmune: 0, yeso: 0, roto: false, deslizando: false, estirada: 0, soltadoHace: 9,
      stats: { goles: 0, autogoles: 0, tiros: 0, fallos: 0, poderes: 0, objetos: 0, toques: 0, estorbos: 0,
        segadas: 0, punches: 0, paradas: 0, asistencias: 0 },
    };
    this.jugadores.set(datos.id, j);
    this.colocar(j);
  }

  // Un portero por equipo si el equipo tiene 2 o más jugadores.
  // Se elige entre los que se ofrecieron; si nadie se ofreció, al azar.
  asignarPorteros() {
    for (const eq of ['rojo', 'azul']) {
      const miembros = [...this.jugadores.values()].filter((j) => j.equipo === eq);
      if (miembros.length < 2) continue;
      const voluntarios = miembros.filter((j) => j.quierePortero);
      const p = azar(voluntarios.length ? voluntarios : miembros);
      p.esPortero = true;
    }
  }

  portero(equipo) { return [...this.jugadores.values()].find((j) => j.equipo === equipo && j.esPortero) || null; }

  // ¿Está (x,y) dentro del área del equipo?
  enArea(x, y, equipo) {
    const W = this.mapa.ancho, cy = this.mapa.alto / 2;
    const area = Math.min(W * 0.13, 220);
    const g = equipo === 'rojo' ? this.porterias.izq : this.porterias.der;
    const dentroX = equipo === 'rojo' ? x < area : x > W - area;
    return dentroX && Math.abs(y - cy) < g + 90;
  }

  soltarBalon(fuerza = 0) {
    if (!this.sujeto) return;
    const { j, b } = this.sujeto;
    b.cuerpo.collisionFilter.mask = CAT.TODO;
    Body.setVelocity(b.cuerpo, { x: j.dir.x * fuerza, y: j.dir.y * fuerza });
    j.soltadoHace = 0;
    this.sujeto = null;
  }

  // Equipo que tiene el balón: el del portero que lo sujeta o el del último que lo tocó
  equipoConBalon() {
    if (this.sujeto) return this.sujeto.j.equipo;
    const u = this.jugadores.get(this.balones[0].ultimo);
    return u ? u.equipo : null;
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    if (this.sujeto && this.sujeto.j === j) this.soltarBalon();
    if (this.cine && [this.cine.de, this.cine.a, this.cine.tirador, this.cine.portero].includes(id)) {
      this.cine = null; this.fase = 'juego';
    }
    Composite.remove(this.motor.world, j.cuerpo);
    this.jugadores.delete(id);
  }

  entrada(id, e) {
    const j = this.jugadores.get(id);
    if (j) j.entrada = e;
  }

  // Coloca a un jugador en su sitio de saque
  colocar(j) {
    const compis = [...this.jugadores.values()].filter((x) => x.equipo === j.equipo);
    const i = compis.indexOf(j);
    let [fx, fy] = FORMACION[i % FORMACION.length];
    if (i >= FORMACION.length) { fx += 0.05; fy += 0.05; }
    const W = this.mapa.ancho, H = this.mapa.alto;
    const x = j.equipo === 'rojo' ? fx * W : W - fx * W;
    const y = j.equipo === 'rojo' ? fy * H : H - fy * H;
    Body.setPosition(j.cuerpo, { x, y });
    Body.setVelocity(j.cuerpo, { x: 0, y: 0 });
    j.z = 0; j.vz = 0;
    j.dir = { x: j.equipo === 'rojo' ? 1 : -1, y: 0 };
  }

  saque() {
    this.soltarBalon();
    this.cine = null;
    for (const j of this.jugadores.values()) { j.estirada = 0; j.deslizando = false; j.roto = false; }
    for (const b of [...this.balones]) if (b.extra) this.quitarBalon(b);
    const b = this.balones[0];
    Body.setPosition(b.cuerpo, { x: this.mapa.ancho / 2, y: this.mapa.alto / 2 });
    Body.setVelocity(b.cuerpo, { x: 0, y: 0 });
    b.ultimo = null;
    for (const j of this.jugadores.values()) {
      this.colocar(j);
      j.carga = 0; j.cargando = false; j.congelado = 0; j.invertido = 0;
    }
    for (const m of this.murosTemp) Composite.remove(this.motor.world, m.cuerpo);
    this.murosTemp = [];
    this.fase = 'juego';
    this.eventos.push({ t: 'saque' });
  }

  // ============================================================
  //  Choques
  // ============================================================
  alChocar(evento) {
    for (const par of evento.pairs) {
      const A = par.bodyA, B = par.bodyB;
      const et = [A.label, B.label].sort().join('-');
      const vrel = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y);
      const x = r1((A.position.x + B.position.x) / 2), y = r1((A.position.y + B.position.y) / 2);
      if (et === 'balon-jugador') {
        const cj = A.label === 'jugador' ? A : B;
        const cb = A.label === 'balon' ? A : B;
        const j = this.jugadores.get(cj.plugin.jid);
        const b = this.balones.find((q) => q.cuerpo === cb);
        if (j && b) { this.tocar(b, j); j.stats.toques++; }
        if (vrel > 2) this.eventos.push({ t: 'toque', x, y, f: r1(vrel) });
      } else if (et === 'jugador-jugador') {
        const ja = this.jugadores.get(A.plugin.jid), jb = this.jugadores.get(B.plugin.jid);
        if (ja && jb && ja.equipo === jb.equipo && vrel > 3) { ja.stats.estorbos++; jb.stats.estorbos++; }
        if (vrel > 4) this.eventos.push({ t: 'choque', x, y });
      } else if ((et === 'balon-seta' || et === 'jugador-seta') && vrel > 3) {
        this.eventos.push({ t: 'boing', x, y });
      }
    }
  }

  // ============================================================
  //  Acciones: chutar, poder, objeto
  // ============================================================
  chutar(j) {
    if (this.sujeto && this.sujeto.j === j) this.soltarBalon();   // el portero saca con la mano
    const c = j.cuerpo.position;
    // el balón más cercano que esté a tiro
    let mejor = null, dMejor = Infinity;
    for (const b of this.balones) {
      const d = Math.hypot(b.cuerpo.position.x - c.x, b.cuerpo.position.y - c.y);
      if (d < R + b.radio + 32 && d < dMejor) { mejor = b; dMejor = d; }
    }
    if (!mejor) {
      j.stats.fallos++;
      this.eventos.push({ t: 'fallo', id: j.id, x: r1(c.x), y: r1(c.y) });
      return;
    }
    let potencia = 9 + 17 * j.carga;
    let canon = false;
    if (j.canonListo) { potencia *= 1.75; j.canonListo = false; canon = true; }
    if (mejor.radio > RADIO_BALON * 1.5) potencia *= 0.75; // el balón gigante pesa
    // Dirección: hacia donde mira el jugador, mezclada un poco con la línea jugador-balón
    const bx = mejor.cuerpo.position.x - c.x, by = mejor.cuerpo.position.y - c.y;
    const bd = Math.hypot(bx, by) || 1;
    let dx = j.dir.x * 0.8 + (bx / bd) * 0.2, dy = j.dir.y * 0.8 + (by / bd) * 0.2;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    Body.setVelocity(mejor.cuerpo, { x: dx * potencia, y: dy * potencia });
    mejor.cap = potencia + 1;
    mejor.capHasta = this.reloj + 0.7;
    this.tocar(mejor, j);
    j.stats.tiros++;
    this.eventos.push({ t: 'chute', id: j.id, x: r1(mejor.cuerpo.position.x), y: r1(mejor.cuerpo.position.y), f: r1(potencia), canon });
  }

  rivalMasCercano(j, distanciaMax = Infinity) {
    let mejor = null, dMejor = distanciaMax;
    for (const o of this.jugadores.values()) {
      if (o.equipo === j.equipo) continue;
      const d = Math.hypot(o.cuerpo.position.x - j.cuerpo.position.x, o.cuerpo.position.y - j.cuerpo.position.y);
      if (d < dMejor) { mejor = o; dMejor = d; }
    }
    return mejor;
  }

  usarPoder(j) {
    const p = PERSONAJE[j.personaje];
    const pos = j.cuerpo.position;
    switch (j.personaje) {
      case 'rayo': j.sprint = 2.5; break;
      case 'iman': j.iman = 2.5; break;
      case 'canon': j.canonListo = true; break;
      case 'fantasma': j.fantasma = 3; break;
      case 'muro': {
        const horizontal = Math.abs(j.dir.x) >= Math.abs(j.dir.y); // mira a los lados -> pared vertical
        const w = horizontal ? 26 : 170, h = horizontal ? 170 : 26;
        const x = pos.x + (horizontal ? Math.sign(j.dir.x || 1) * (R + 40) : 0);
        const y = pos.y + (horizontal ? 0 : Math.sign(j.dir.y || 1) * (R + 40));
        const cuerpo = Bodies.rectangle(x, y, w, h, {
          isStatic: true, label: 'pared', restitution: 0.6, collisionFilter: { category: CAT.PARED },
        });
        Composite.add(this.motor.world, cuerpo);
        this.murosTemp.push({ x, y, w, h, hasta: this.reloj + 4, cuerpo, equipo: j.equipo });
        break;
      }
      case 'hielo': {
        const v = this.rivalMasCercano(j, 380);
        if (!v) { this.eventos.push({ t: 'nada', id: j.id, x: r1(pos.x), y: r1(pos.y) }); return; }
        v.congelado = 2;
        this.eventos.push({ t: 'congelar', id: v.id, de: j.id, x: r1(v.cuerpo.position.x), y: r1(v.cuerpo.position.y) });
        break;
      }
      default: return;
    }
    j.recargaPoder = p.recarga;
    j.stats.poderes++;
    this.eventos.push({ t: 'poder', id: j.id, p: j.personaje, x: r1(pos.x), y: r1(pos.y) });
  }

  usarObjeto(j) {
    const o = j.objeto;
    j.objeto = null;
    j.stats.objetos++;
    const pos = j.cuerpo.position;
    const ev = { t: 'objeto', id: j.id, o, x: r1(pos.x), y: r1(pos.y) };
    if (o === 'gigante') {
      const b = this.balones[0];
      if (this.efectos.gigante <= 0) this.escalarBalon(b, 2.2);
      this.efectos.gigante = 10;
    } else if (o === 'porteria') {
      // la portería del RIVAL se hace enorme
      if (j.equipo === 'rojo') this.efectos.porteriaDer = 12; else this.efectos.porteriaIzq = 12;
      this.actualizarPorterias();
    } else if (o === 'loco') {
      this.efectos.loco = 8;
    } else if (o === 'invertir') {
      const v = this.rivalMasCercano(j);
      if (v) { v.invertido = 6; ev.a = v.id; }
    } else if (o === 'dosbalones') {
      if (!this.balones.some((b) => b.extra)) this.crearBalon(this.mapa.ancho / 2, this.mapa.alto * 0.2, true);
      this.efectos.dosbalones = 10;
    }
    this.eventos.push(ev);
  }

  actualizarPorterias() {
    const base = this.tam.porteria;
    const izq = this.efectos.porteriaIzq > 0 ? base * 1.7 : base;
    const der = this.efectos.porteriaDer > 0 ? base * 1.7 : base;
    if (izq === this.porterias.izq && der === this.porterias.der) return;
    this.porterias = { izq, der };
    this.mapa.paredes = paredesFutbol(this.mapa.ancho, this.mapa.alto, izq, der, PROFUNDIDAD_PORTERIA);
    this.mundo.ponerParedes(this.mapa.paredes);
  }

  ponerCaja() {
    const W = this.mapa.ancho, H = this.mapa.alto;
    for (let intento = 0; intento < 30; intento++) {
      const x = W * (0.15 + Math.random() * 0.7), y = H * (0.12 + Math.random() * 0.76);
      const libre = (cx, cy, dist) => Math.hypot(cx - x, cy - y) > dist;
      const ok = this.mapa.setas.every((s) => libre(s.x, s.y, s.r + 60))
        && this.mapa.cajas.every((c) => libre(c.x, c.y, 100))
        && this.mapa.muros.every((m) => Math.abs(m.x - x) > 80)
        && this.mapa.trampolines.every((t) => libre(t.x, t.y, 90))
        && this.mapa.portales.every((p) => libre(p.a.x, p.a.y, 90) && libre(p.b.x, p.b.y, 90))
        && this.cajas.every((c) => libre(c.x, c.y, 150));
      if (ok) {
        this.cajas.push({ id: ++this.numCaja, x, y });
        this.eventos.push({ t: 'cajaNueva', x: r1(x), y: r1(y) });
        return;
      }
    }
  }

  // ============================================================
  //  Un paso de simulación (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.reloj += dt;
    // Cámara lenta tras un gol: los primeros 1,5 s van a un 30 % de velocidad
    let escala = 1;
    if (this.fase === 'gol') {
      this.tGol += dt;
      escala = this.tGol < 1.5 ? 0.3 : 0;
      if (this.tGol >= 4) {
        if (this.oro || this.objetivoCumplido()
          || (this.tiempoAcabado() && this.marcador.rojo !== this.marcador.azul)) {
          this.fase = 'fin';
          return;
        }
        this.saque();
      }
    }
    if (this.fase === 'fin') return;
    if (this.fase === 'intro') { this.intro.t += dt; if (this.intro.t >= this.intro.dur) { this.intro = null; this.fase = 'juego'; this.eventos.push({ t: 'saque' }); } return; }
    if (this.fase === 'segada') { this.actualizarSegada(dt); return; }
    // PUNCH: un momento a cámara lenta mientras el golpeado sale volando
    if (this.fase === 'punch') {
      this.tPunch += dt;
      escala = 0.3;
      if (this.tPunch >= 0.9) this.fase = 'juego';
    }
    if (this.fase === 'penalti') { this.actualizarPenalti(dt); return; }
    const dts = dt * escala;
    if (this.fase === 'juego') this.tiempo += dt;
    this.tiempoMapa += dts;

    // ¿Se acabó el tiempo?
    if (this.fase === 'juego' && this.tiempoAcabado()) {
      if (this.marcador.rojo !== this.marcador.azul) { this.fase = 'fin'; this.eventos.push({ t: 'final' }); return; }
      if (!this.oro) { this.oro = true; this.eventos.push({ t: 'oro' }); }
    }

    this.actualizarEfectos(dts);
    if (escala > 0) this.mundo.actualizar(this.tiempoMapa, dts);

    // --- jugadores ---
    for (const j of this.jugadores.values()) {
      const c = j.cuerpo;
      const quieto = { x: 0, y: 0, a: false, b: false, c: false, d: false, e: false, f: false };
      // aturdido por un punch: no puede hacer nada
      const e = this.fase === 'juego' && j.aturdido <= 0 ? j.entrada : quieto;
      for (const k of ['sprint', 'fantasma', 'iman', 'congelado', 'invertido', 'recargaPoder', 'yeso', 'aturdido', 'inmune']) j[k] = Math.max(0, j[k] - dts);
      if (this.fase === 'juego') {
        j.recargaSegada = Math.max(0, j.recargaSegada - dts);
        j.recargaPunch = Math.max(0, j.recargaPunch - dts);
      }
      j.soltadoHace += dts;

      // CHUTAR: mientras está pulsado se carga; al soltar, chuta
      const congelado = j.congelado > 0;
      if (e.a && !congelado) { j.cargando = true; j.carga = Math.min(1, j.carga + dts / 0.9); }
      if (!e.a && j.antChute && j.cargando) { this.chutar(j); j.carga = 0; j.cargando = false; }
      if (congelado) { j.cargando = false; j.carga = 0; }
      // PODER y OBJETO (solo al pulsar, no al mantener)
      if (e.b && !j.antPoder && j.recargaPoder === 0 && this.ajustes.poderes && !congelado) this.usarPoder(j);
      if (e.f && !j.antObjeto && j.objeto && !congelado) this.usarObjeto(j);
      // PUNCH: hay que tener a alguien al lado
      if (e.e && !j.antPunch && !congelado && j.recargaPunch === 0) {
        const v = this.puedePunch(j);
        if (v) { j.antPunch = e.e; this.iniciarPunch(j, v); }
        else this.eventos.push({ t: 'punchNadie', id: j.id });
      }
      // SEGADA
      if (e.d && !j.antSegada && !congelado) {
        const victima = this.puedeSegar(j);
        if (victima) { j.antSegada = e.d; this.iniciarSegada(j, victima); return; }
      }
      j.antChute = e.a; j.antPoder = e.b; j.antObjeto = e.f; j.antSegada = e.d; j.antPunch = e.e;

      // Movimiento con las reglas compartidas (las mismas que predice el móvil)
      j.mult = (j.sprint > 0 ? 1.8 : 1) * (j.cargando ? 0.6 : 1);
      j.x = c.position.x; j.y = c.position.y; j.vx = c.velocity.x; j.vy = c.velocity.y;
      j.vx += this.fuerza.x * EMPUJA; j.vy += this.fuerza.y * EMPUJA;      // (lo mismo que predice el móvil)
      pasoJugador(j, e, this.mapa, dts, REGLAS);
      if (escala > 0) Body.setVelocity(c, { x: j.vx, y: j.vy });
      let mascara = CAT.TODO;
      if (j.fantasma > 0) mascara = CAT.PARED | CAT.BALON;
      if (j.z > FIS.ALTURA_AIRE) mascara = CAT.PARED;
      c.collisionFilter.mask = mascara;

      // Coger caja sorpresa
      if (!j.objeto && this.fase === 'juego') {
        const caja = this.cajas.find((k) => Math.hypot(k.x - c.position.x, k.y - c.position.y) < R + 28);
        if (caja) {
          j.objeto = azar(Object.keys(OBJETOS));
          this.cajas = this.cajas.filter((k) => k !== caja);
          this.eventos.push({ t: 'caja', id: j.id, o: j.objeto, x: r1(caja.x), y: r1(caja.y) });
        }
      }
      j.cara = this.elegirCara(j);
    }

    this.pasoClima(dts);
    // --- porteros: atrapan el balón con las manos dentro de su área ---
    if (this.fase === 'juego' && !this.sujeto) {
      for (const j of this.jugadores.values()) {
        if (!j.esPortero || j.soltadoHace < 0.8 || j.congelado > 0) continue;
        const b = this.balones.find((q) => !q.extra && this.enArea(q.cuerpo.position.x, q.cuerpo.position.y, j.equipo)
          && Math.hypot(q.cuerpo.position.x - j.cuerpo.position.x, q.cuerpo.position.y - j.cuerpo.position.y) < R + q.radio + 22);
        if (b) {
          this.sujeto = { j, b, t: 0 };
          b.cuerpo.collisionFilter.mask = CAT.PARED;   // nadie se lo puede quitar
          this.tocar(b, j);
          j.stats.paradas++;
          this.eventos.push({ t: 'atrapa', id: j.id, x: r1(b.cuerpo.position.x), y: r1(b.cuerpo.position.y) });
          break;
        }
      }
    }
    if (this.sujeto) {
      const { j, b } = this.sujeto;
      this.sujeto.t += dts;
      const p = j.cuerpo.position;
      const d = R + b.radio + 4;
      Body.setPosition(b.cuerpo, { x: p.x + j.dir.x * d, y: p.y + j.dir.y * d });
      Body.setVelocity(b.cuerpo, { x: 0, y: 0 });
      if (this.sujeto.t > 5) this.soltarBalon(6);   // si lo tiene mucho rato, se le cae
    }

    // --- balones: imán, suelo, flechas, portales, balón loco ---
    for (const b of this.balones) {
      if (this.sujeto && this.sujeto.b === b) continue;
      const cb = b.cuerpo;
      for (const j of this.jugadores.values()) {
        if (j.iman <= 0) continue;
        const dx = j.cuerpo.position.x - cb.position.x, dy = j.cuerpo.position.y - cb.position.y;
        const d = Math.hypot(dx, dy);
        if (d < 520 && d > R + b.radio) {
          Body.setVelocity(cb, { x: cb.velocity.x * 0.96 + (dx / d) * 0.9, y: cb.velocity.y * 0.96 + (dy / d) * 0.9 });
        }
      }
      cb.frictionAir = this.mundo.rozamientoBalon(cb.position.x, cb.position.y);
      if (this.mapa.mojado) cb.frictionAir *= 0.62; if (this.clima.t === 'nieve') cb.frictionAir *= 1.9; if (this.fuerza.x || this.fuerza.y) Body.setVelocity(cb, { x: cb.velocity.x + this.fuerza.x, y: cb.velocity.y + this.fuerza.y });
      const emp = this.mundo.empujeBalon(cb.position.x, cb.position.y);
      if (emp) Body.setVelocity(cb, { x: cb.velocity.x + emp.x, y: cb.velocity.y + emp.y });
      const p = this.mundo.portal(cb, b.radio);
      if (p) this.eventos.push({ t: 'portal', x: p.desde.x, y: p.desde.y, x2: p.hasta.x, y2: p.hasta.y });
      if (this.efectos.loco > 0 && Math.random() < 0.06) {
        // de vez en cuando, un empujón en una dirección al azar
        const ang = Math.random() * Math.PI * 2;
        Body.setVelocity(cb, { x: cb.velocity.x + Math.cos(ang) * 7, y: cb.velocity.y + Math.sin(ang) * 7 });
      }
    }

    // --- cajas sorpresa ---
    if (this.ajustes.cajas && this.fase === 'juego') {
      this.siguienteCaja -= dt;
      if (this.siguienteCaja <= 0) {
        if (this.cajas.length < 2) this.ponerCaja();
        this.siguienteCaja = 7 + Math.random() * 5;
      }
    }

    // --- física ---
    if (escala > 0) {
      this.motor.timing.timeScale = escala;
      Engine.update(this.motor, 1000 / 60);
    }

    // El portero no puede pasar del medio campo
    const W2 = this.mapa.ancho / 2;
    for (const j of this.jugadores.values()) {
      if (!j.esPortero) continue;
      const c = j.cuerpo;
      if (j.equipo === 'rojo' && c.position.x > W2 - R) { Body.setPosition(c, { x: W2 - R, y: c.position.y }); Body.setVelocity(c, { x: Math.min(0, c.velocity.x), y: c.velocity.y }); }
      if (j.equipo === 'azul' && c.position.x < W2 + R) { Body.setPosition(c, { x: W2 + R, y: c.position.y }); Body.setVelocity(c, { x: Math.max(0, c.velocity.x), y: c.velocity.y }); }
    }

    // Límite de velocidad de los balones (más alto justo después de un chut)
    for (const b of this.balones) {
      const v = b.cuerpo.velocity, rap = Math.hypot(v.x, v.y);
      const cap = this.reloj < b.capHasta ? Math.max(b.cap, VEL_MAX_BALON) : VEL_MAX_BALON;
      if (rap > cap) Body.setVelocity(b.cuerpo, { x: (v.x / rap) * cap, y: (v.y / rap) * cap });
    }

    if (this.fase === 'juego') this.comprobarGoles();
  }

  tiempoAcabado() { return this.ajustes.duracion > 0 && this.tiempo >= this.ajustes.duracion; }

  // "A X goles" (y, si está activado, con 2 de diferencia)
  objetivoCumplido() {
    const N = this.ajustes.goles;
    if (!N) return false;
    const { rojo, azul } = this.marcador;
    return Math.max(rojo, azul) >= N && (!this.ajustes.diferencia || Math.abs(rojo - azul) >= 2);
  }

  // Apunta quién ha tocado el balón (y el anterior, para las asistencias)
  tocar(b, j) {
    if (b.ultimo !== j.id) { b.penultimo = b.ultimo; b.tPen = this.reloj; }
    b.ultimo = j.id;
  }

  // ============================================================
  //  SEGADA: cine en cámara lenta -> ¡crac! -> médicos en cámara rápida -> penalti
  // ============================================================
  puedeSegar(j) {
    if (this.fase !== 'juego' || j.recargaSegada > 0) return null;
    const eq = this.equipoConBalon();
    if (!eq || eq === j.equipo) return null;                 // hay que estar defendiendo
    const bx = this.balones[0].cuerpo.position.x;
    const W2 = this.mapa.ancho / 2;
    const enMiCampo = j.equipo === 'rojo' ? bx < W2 : bx > W2;
    if (!enMiCampo) return null;                              // el balón tiene que estar en tu campo
    const v = this.sujeto ? this.sujeto.j : this.jugadores.get(this.balones[0].ultimo);
    return v && v.equipo !== j.equipo ? v : null;
  }

  iniciarSegada(j, v) {
    this.soltarBalon();
    for (const o of this.jugadores.values()) { Body.setVelocity(o.cuerpo, { x: 0, y: 0 }); o.carga = 0; o.cargando = false; }
    for (const b of this.balones) Body.setVelocity(b.cuerpo, { x: 0, y: 0 });
    j.recargaSegada = RECARGA_SEGADA;
    j.stats.segadas++;
    this.fase = 'segada';
    this.cine = { tipo: 'segada', t: 0, de: j.id, a: v.id, desde: { ...j.cuerpo.position }, crack: false, medicos: false };
    this.eventos.push({ t: 'segada', de: j.id, a: v.id, x: r1(v.cuerpo.position.x), y: r1(v.cuerpo.position.y) });
  }

  // ============================================================
  //  PUNCH: ¡POW! cámara lenta, sale volando y se queda KO 5 s
  // ============================================================
  puedePunch(j) {
    if (this.fase !== 'juego' || j.z > FIS.ALTURA_AIRE) return null;
    let mejor = null, dMin = R * 2 + 34;
    for (const o of this.jugadores.values()) {
      if (o === j || o.inmune > 0 || o.z > FIS.ALTURA_AIRE) continue;   // el que salta, lo esquiva
      const d = Math.hypot(o.cuerpo.position.x - j.cuerpo.position.x, o.cuerpo.position.y - j.cuerpo.position.y);
      if (d < dMin) { dMin = d; mejor = o; }
    }
    return mejor;
  }

  iniciarPunch(j, v) {
    if (this.sujeto && this.sujeto.j === v) this.soltarBalon(4);
    j.recargaPunch = RECARGA_PUNCH;
    j.stats.punches++;
    v.aturdido = T_ATURDIDO;
    v.inmune = T_ATURDIDO + 1.5;           // no se le puede volver a pegar hasta que se recupere
    v.cargando = false; v.carga = 0;
    v.vz = 820;                             // sale volando hacia arriba
    const dx = v.cuerpo.position.x - j.cuerpo.position.x, dy = v.cuerpo.position.y - j.cuerpo.position.y;
    const d = Math.hypot(dx, dy) || 1;
    Body.setVelocity(v.cuerpo, { x: (dx / d) * 260, y: (dy / d) * 260 });
    this.fase = 'punch'; this.tPunch = 0;
    this.eventos.push({ t: 'punch', de: j.id, a: v.id, x: r1(v.cuerpo.position.x), y: r1(v.cuerpo.position.y) });
  }

  actualizarSegada(dt) {
    const c = this.cine;
    c.t += dt;
    const J = this.jugadores.get(c.de), V = this.jugadores.get(c.a);
    if (!J || !V) { this.cine = null; this.fase = 'juego'; return; }
    const pv = V.cuerpo.position;
    // 0 - 1,4 s: el que hace la segada se desliza hasta la víctima (se ve a cámara lenta)
    const dx = pv.x - c.desde.x, dy = pv.y - c.desde.y, d = Math.hypot(dx, dy) || 1;
    const destino = { x: pv.x - (dx / d) * 40, y: pv.y - (dy / d) * 40 };
    const k = clamp01(c.t / 1.4);
    Body.setPosition(J.cuerpo, mezclar(c.desde, destino, k * k));
    J.dir = { x: dx / d, y: dy / d };
    J.deslizando = c.t < 2.0;
    J.cara = c.t < 1.4 ? 'esfuerzo' : 'feliz';
    // 1,4 s: ¡CRAC!
    if (c.t >= 1.4 && !c.crack) {
      c.crack = true;
      V.roto = true;
      V.vz = 560;
      this.eventos.push({ t: 'crack', id: V.id, de: J.id, x: r1(pv.x), y: r1(pv.y) });
    }
    // la víctima sale volando y cae
    if (V.z > 0 || V.vz > 0) {
      V.vz -= FIS.GRAVEDAD * dt; V.z += V.vz * dt;
      if (V.z <= 0) { V.z = 0; V.vz = 0; }
    }
    V.cara = c.crack ? 'mareo' : 'susto';
    for (const o of this.jugadores.values()) if (o !== J && o !== V) o.cara = 'susto';
    // 2 s: llegan los médicos (en el móvil se ve en cámara rápida)
    if (c.t >= 2.0 && !c.medicos) { c.medicos = true; this.eventos.push({ t: 'medicos', id: V.id, x: r1(pv.x), y: r1(pv.y) }); }
    // 3,5 s: le ponen la escayola
    if (c.t >= 3.5 && V.roto) { V.roto = false; V.yeso = 15; }
    // 4,3 s: ¡penalti!
    if (c.t >= 4.3) { J.deslizando = false; this.iniciarPenalti(V, J); }
  }

  // ============================================================
  //  PENALTI: los dos eligen lado (arriba, medio o abajo) y luego se ve el tiro
  // ============================================================
  iniciarPenalti(tirador, culpable) {
    const W = this.mapa.ancho, H = this.mapa.alto, cy = H / 2;
    const defiende = culpable.equipo;
    const x0 = defiende === 'rojo' ? 0 : W;        // línea de gol
    const dir = defiende === 'rojo' ? 1 : -1;      // hacia dentro del campo
    const portero = this.portero(defiende) || culpable;
    const punto = { x: x0 + dir * Math.min(W * 0.16, 260), y: cy };
    // el que chuta empieza un poco a su izquierda: carrerilla en diagonal (y en la cámara no tapa al portero)
    const inicioTirador = { x: punto.x + dir * 150, y: cy + 55 * dir };
    const posPortero = { x: x0 + dir * 22, y: cy };

    for (const b of [...this.balones]) if (b.extra) this.quitarBalon(b);
    const b = this.balones[0];
    Body.setPosition(b.cuerpo, punto);
    Body.setVelocity(b.cuerpo, { x: 0, y: 0 });
    // los demás, detrás del balón formando una fila
    const otros = [...this.jugadores.values()].filter((j) => j !== tirador && j !== portero);
    otros.forEach((j, i) => {
      const y = H * (0.15 + (0.7 * (i + 0.5)) / Math.max(1, otros.length));
      Body.setPosition(j.cuerpo, { x: punto.x + dir * 360, y });
      j.dir = { x: -dir, y: 0 };
    });
    for (const j of this.jugadores.values()) { Body.setVelocity(j.cuerpo, { x: 0, y: 0 }); j.z = 0; j.vz = 0; j.carga = 0; j.cargando = false; }
    Body.setPosition(tirador.cuerpo, inicioTirador);
    Body.setPosition(portero.cuerpo, posPortero);
    tirador.dir = { x: -dir, y: 0 };
    portero.dir = { x: dir, y: 0 };

    this.fase = 'penalti';
    this.cine = {
      tipo: 'penalti', etapa: 'elegir', t: 0, tirador: tirador.id, portero: portero.id,
      x0, dir, punto, inicioTirador, posPortero, lt: null, lp: null, chutado: false, resuelto: false,
    };
    this.eventos.push({ t: 'penalti', tirador: tirador.id, portero: portero.id, x: r1(punto.x), y: r1(punto.y) });
  }

  accion(id, datos) {
    const c = this.cine;
    if (!c || c.tipo !== 'penalti' || c.etapa !== 'elegir' || datos.tipo !== 'penalti' || !LADOS.includes(datos.lado)) return;
    if (id === c.tirador && !c.lt) c.lt = datos.lado;
    if (id === c.portero && !c.lp) c.lp = datos.lado;
  }

  actualizarPenalti(dt) {
    const c = this.cine;
    c.t += dt;
    const T = this.jugadores.get(c.tirador), P = this.jugadores.get(c.portero);
    if (!T || !P) { this.cine = null; this.fase = 'juego'; return; }
    T.cara = 'esfuerzo';
    P.cara = c.etapa === 'elegir' ? 'susto' : P.cara;

    if (c.etapa === 'elegir') {
      // 8 segundos para elegir; si no, se elige al azar
      if ((c.lt && c.lp) || c.t > 8) {
        c.lt = c.lt || azar(LADOS);
        c.lp = c.lp || azar(LADOS);
        c.etapa = 'tiro';
        c.t = 0;
        this.eventos.push({ t: 'penaltiTiro' });
      }
      return;
    }

    const g = c.x0 === 0 ? this.porterias.izq : this.porterias.der;
    const cy = this.mapa.alto / 2;
    // izquierda/derecha según mira el que chuta: hacia -x si dir=1, hacia +x si dir=-1
    const desplaz = { izquierda: c.dir * 0.65 * g, centro: 0, derecha: -c.dir * 0.65 * g };
    const gol = c.lt !== c.lp;
    const b = this.balones[0];

    // Carrerilla (0 - 0,8 s)
    const pie = { x: c.punto.x + c.dir * 42, y: c.punto.y };
    Body.setPosition(T.cuerpo, mezclar(c.inicioTirador, pie, suave(clamp01(c.t / 0.8))));
    // Estirada del portero (desde 0,75 s)
    const kP = suave(clamp01((c.t - 0.75) / 0.35));
    const destinoP = { x: c.posPortero.x + c.dir * 6, y: cy + desplaz[c.lp] };
    Body.setPosition(P.cuerpo, mezclar(c.posPortero, destinoP, kP));
    P.estirada = c.t > 0.75 ? Math.sign(desplaz[c.lp]) : 0;
    P.z = c.t > 0.75 && c.t < 1.4 ? Math.sin(clamp01((c.t - 0.75) / 0.65) * Math.PI) * 35 : 0;
    if (c.t > 0.75) P.cara = 'esfuerzo';

    if (c.t >= 0.8 && !c.chutado) {
      c.chutado = true;
      T.stats.tiros++;
      this.eventos.push({ t: 'chute', id: T.id, x: r1(c.punto.x), y: r1(c.punto.y), f: 22, canon: false });
    }
    // Vuelo del balón
    const destinoB = { x: c.x0 - c.dir * 40, y: cy + desplaz[c.lt] };
    if (gol) {
      Body.setPosition(b.cuerpo, mezclar(c.punto, destinoB, clamp01((c.t - 0.8) / 0.4)));
      if (c.t >= 1.2 && !c.resuelto) {
        c.resuelto = true;
        b.ultimo = T.id;
        this.cine = null;
        this.registrarGol(T.equipo, T, false, true);
      }
    } else {
      // ¡Parada! El balón llega a las manos del portero y sale rebotado
      const manos = { x: destinoP.x + c.dir * 30, y: destinoP.y };
      if (c.t < 1.1) Body.setPosition(b.cuerpo, mezclar(c.punto, manos, clamp01((c.t - 0.8) / 0.3)));
      else {
        const fuera = { x: manos.x + c.dir * 260, y: manos.y + (Math.sign(desplaz[c.lt]) || 1) * 160 };
        Body.setPosition(b.cuerpo, mezclar(manos, fuera, suave(clamp01((c.t - 1.1) / 0.6))));
      }
      if (c.t >= 1.1 && !c.resuelto) {
        c.resuelto = true;
        P.stats.paradas++;
        this.eventos.push({ t: 'parada', id: P.id, x: r1(manos.x), y: r1(manos.y) });
      }
      if (c.t > 1.1) { P.cara = 'celebra'; T.cara = 'susto'; }
      if (c.t >= 3) {
        // sigue el partido
        P.estirada = 0; P.z = 0;
        b.ultimo = P.id;
        Body.setVelocity(b.cuerpo, { x: 0, y: 0 });
        this.cine = null;
        this.fase = 'juego';
        this.eventos.push({ t: 'saque' });
      }
    }
  }

  registrarGol(marca, autor, autogol, penalti = false, b = this.balones[0]) {
    this.marcador[marca]++;
    if (autor) { if (autogol) autor.stats.autogoles++; else autor.stats.goles++; }
    // Asistencia: el compañero que tocó el balón justo antes (en los últimos 8 s)
    let asistente = null;
    if (autor && !autogol && !penalti) {
      const p = this.jugadores.get(b.penultimo);
      if (p && p !== autor && p.equipo === autor.equipo && this.reloj - b.tPen < 8) { p.stats.asistencias++; asistente = p.nombre; }
    }
    this.fase = 'gol';
    this.tGol = 0;
    this.equipoGol = marca;
    const pb = b.cuerpo.position;
    this.eventos.push({ t: 'gol', equipo: marca, por: autor ? autor.nombre : null, id: autor ? autor.id : null,
      autogol, penalti, asistente, x: r1(pb.x), y: r1(pb.y), oro: this.oro });
  }

  actualizarEfectos(dt) {
    const ef = this.efectos;
    const antes = { ...ef };
    for (const k of Object.keys(ef)) ef[k] = Math.max(0, ef[k] - dt);
    if (antes.gigante > 0 && ef.gigante === 0) this.escalarBalon(this.balones[0], 1 / 2.2);
    if ((antes.porteriaIzq > 0 && ef.porteriaIzq === 0) || (antes.porteriaDer > 0 && ef.porteriaDer === 0)) this.actualizarPorterias();
    if (antes.dosbalones > 0 && ef.dosbalones === 0) for (const b of [...this.balones]) if (b.extra) this.quitarBalon(b);
    // muros temporales del poder "Muro"
    for (const m of [...this.murosTemp]) {
      if (this.reloj >= m.hasta) {
        Composite.remove(this.motor.world, m.cuerpo);
        this.murosTemp = this.murosTemp.filter((x) => x !== m);
      }
    }
  }

  comprobarGoles() {
    const W = this.mapa.ancho, cy = this.mapa.alto / 2;
    for (const b of this.balones) {
      const { x, y } = b.cuerpo.position;
      let marca = null;
      // El balón entero tiene que pasar la línea
      if (x < -b.radio && Math.abs(y - cy) < this.porterias.izq) marca = 'azul';
      if (x > W + b.radio && Math.abs(y - cy) < this.porterias.der) marca = 'rojo';
      if (!marca) continue;
      const autor = this.jugadores.get(b.ultimo);
      this.registrarGol(marca, autor, !!autor && autor.equipo !== marca, false, b);
      return;
    }
  }

  elegirCara(j) {
    if (this.fase === 'gol' && this.tGol > 0.3) return j.equipo === this.equipoGol ? 'celebra' : 'susto';
    if (j.aturdido > 0) return 'mareo';
    if (j.congelado > 0) return 'susto';
    if (j.invertido > 0) return 'mareo';
    if (j.cargando) return 'esfuerzo';
    for (const b of this.balones) {
      const dx = j.cuerpo.position.x - b.cuerpo.position.x, dy = j.cuerpo.position.y - b.cuerpo.position.y;
      const d = Math.hypot(dx, dy) || 1;
      const haciaMi = (b.cuerpo.velocity.x * dx + b.cuerpo.velocity.y * dy) / d;
      if (d < 260 && haciaMi > 10) return 'susto';
    }
    return 'feliz';
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  // ============================================================
  //  TIEMPO LOCO: cada rato cambia el tiempo. Y la cubierta del barco, que se inclina
  //  (fuerza = lo que empuja por paso al balón y, un poco más, a los jugadores)
  // ============================================================
  pasoClima(dt) {
    const c = this.clima, M = this.mapa; let x = 0, y = 0;
    if (this.ajustes.tiempoLoco && this.fase === 'juego') {
      c.dura -= dt;
      if (c.dura <= 0) {
        const antes = c.t; c.t = antes !== 'sol' ? 'sol' : azar(['viento', 'viento', 'lluvia', 'lluvia', 'nieve', 'niebla', 'tormenta', 'calor']); c.dura = c.t === 'sol' ? 9 + Math.random() * 9 : 13 + Math.random() * 8; c.a = Math.random() * Math.PI * 2; c.rayo = 3 + Math.random() * 3;
        M.mojado = c.t === 'lluvia' || c.t === 'tormenta'; this.eventos.push({ t: 'clima', c: c.t });
      }
      if (c.t === 'viento') { c.f = 0.045 * (0.55 + 0.45 * Math.sin(this.reloj * 1.3)); x += Math.cos(c.a) * c.f; y += Math.sin(c.a) * c.f * 0.7; }
      if (c.t === 'tormenta' && (c.rayo -= dt) <= 0) {
        // un rayo: avisa con un círculo y a los 1,3 s cae (tira el balón y a quien esté)
        if (!c.obj) { const b = this.balones[0].cuerpo.position; c.obj = { x: clamp01(0.08 + 0.84 * Math.random()) * M.ancho, y: (0.12 + 0.76 * Math.random()) * M.alto }; if (Math.random() < 0.5) { c.obj.x = Math.max(120, Math.min(M.ancho - 120, b.x + (Math.random() - 0.5) * 320)); c.obj.y = Math.max(90, Math.min(M.alto - 90, b.y + (Math.random() - 0.5) * 260)); } c.rayo = 1.3; this.eventos.push({ t: 'rayoAviso', x: r1(c.obj.x), y: r1(c.obj.y) }); }
        else { const o = c.obj; c.obj = null; c.rayo = 3.5 + Math.random() * 3; this.eventos.push({ t: 'rayoCae', x: r1(o.x), y: r1(o.y) }); const lanza = (cu, k) => { const dx = cu.position.x - o.x, dy = cu.position.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < 150) { Body.setVelocity(cu, { x: dx / d * k, y: dy / d * k }); return true; } return false; }; for (const b of this.balones) if (!this.sujeto || this.sujeto.b !== b) lanza(b.cuerpo, 13); for (const j of this.jugadores.values()) if (j.z < 30 && lanza(j.cuerpo, 9)) j.aturdido = Math.max(j.aturdido, 0.9); }
      }
    }
    if (M.brisa) x += M.brisa * Math.sin(this.reloj * 0.42) * (0.6 + 0.4 * Math.sin(this.reloj * 1.7));
    if (M.inclina) { const k = Math.sin(this.reloj * 0.62) * 0.75 + Math.sin(this.reloj * 0.27 + 1) * 0.25; this.incli = k; x += k * M.inclina; y += Math.sin(this.reloj * 0.45) * M.inclina * 0.35; }
    if (this.fase !== 'juego') { x = 0; y = 0; }
    this.fuerza.x = x; this.fuerza.y = y;
  }

  datosIniciales() {
    return {
      modo: 'futbol',
      mapa: this.mapa,
      porterias: [this.porterias.izq, this.porterias.der],
      profundidad: PROFUNDIDAD_PORTERIA,
      botones: info.botones,
      reglas: REGLAS,
      personajes: PERSONAJES,
      objetos: OBJETOS,
      poderes: this.ajustes.poderes,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      const c = j.cuerpo;
      jug.push({
        id: j.id, x: r1(c.position.x), y: r1(c.position.y), z: r1(j.z),
        vx: r1(c.velocity.x), vy: r1(c.velocity.y), vz: Math.round(j.vz),
        c: j.cara, m: j.aturdido > 0 ? 1 : 0,     // m: aturdido (el móvil deja de predecir)
        p: j.personaje,
        k: r2(j.carga),                                  // carga del chute
        pc: r2(j.recargaPoder / PERSONAJE[j.personaje].recarga), // 0 = poder listo
        o: j.objeto,
        g: j.congelado > 0 ? 1 : 0, iv: j.invertido > 0 ? 1 : 0,
        s: j.sprint > 0 ? 1 : 0, f: j.fantasma > 0 ? 1 : 0, im: j.iman > 0 ? 1 : 0, cn: j.canonListo ? 1 : 0,
        gk: j.esPortero ? 1 : 0,
        sg: r2(j.recargaSegada / RECARGA_SEGADA), so: this.puedeSegar(j) ? 1 : 0,   // recarga de la segada y si se puede ahora
        pu: r2(j.recargaPunch / RECARGA_PUNCH),
        ys: j.yeso > 0 ? 1 : 0, rt: j.roto ? 1 : 0, sl: j.deslizando ? 1 : 0, es: j.estirada,
        q: j.equipo,
      });
    }
    const restante = Math.max(0, this.ajustes.duracion - this.tiempo);
    return {
      t: Date.now(),
      tj: Math.round(this.tiempoMapa * 1000) / 1000,
      tiempo: this.oro || this.ajustes.duracion === 0 || this.fase === 'intro' ? null : Math.ceil(restante),
      meta: this.ajustes.goles ? `A ${this.ajustes.goles}${this.ajustes.diferencia ? ' (por 2)' : ''}` : null,
      f: this.fase,
      in: this.intro ? { t: r2(this.intro.t), o: this.intro.orden, s: this.intro.s, te: INTRO.equipo, tv: INTRO.vs } : undefined,
      oro: this.oro,
      mc: this.marcador,
      pt: [r1(this.porterias.izq), r1(this.porterias.der)],
      j: jug,
      bs: this.balones.map((b) => ({ id: b.id, x: r1(b.cuerpo.position.x), y: r1(b.cuerpo.position.y), r: r1(b.radio),
        loco: this.efectos.loco > 0 && !b.extra ? 1 : 0 })),
      cj: this.cajas.map((k) => ({ id: k.id, x: r1(k.x), y: r1(k.y) })),
      mt: this.murosTemp.map((m) => ({ x: r1(m.x), y: r1(m.y), w: m.w, h: m.h, e: m.equipo })),
      cine: this.cineParaEnviar(),
      cl: { t: this.clima.t, x: Math.round(this.fuerza.x * 1e4) / 1e4, y: Math.round(this.fuerza.y * 1e4) / 1e4, i: r2(this.incli) },
    };
  }

  cineParaEnviar() {
    const c = this.cine;
    if (!c) return null;
    if (c.tipo === 'segada') return { tipo: 'segada', t: r2(c.t), de: c.de, a: c.a };
    // en el penalti NO mandamos lo que ha elegido cada uno hasta que se tira (¡nada de trampas!)
    return { tipo: 'penalti', etapa: c.etapa, t: r2(c.t), tirador: c.tirador, portero: c.portero,
      eligioT: !!c.lt, eligioP: !!c.lp, quedan: c.etapa === 'elegir' ? Math.ceil(8 - c.t) : 0,
      x0: c.x0, dir: c.dir, punto: { x: r1(c.punto.x), y: r1(c.punto.y) } };
  }

  sacarEventos() {
    const e = this.eventos;
    this.eventos = [];
    return e;
  }

  terminado() { return this.fase === 'fin'; }

  resultados() {
    const { rojo, azul } = this.marcador;
    const titulo = rojo === azul ? `Empate ${rojo}-${azul}`
      : `¡Ganan los ${rojo > azul ? 'Rojos' : 'Azules'}! ${Math.max(rojo, azul)}-${Math.min(rojo, azul)}`;
    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo, desc, valor, minimo = 1) => {
      const mejor = lista.reduce((m, j) => (!m || valor(j) > valor(m) ? j : m), null);
      if (mejor && valor(mejor) >= minimo) premios.push({ titulo, desc: desc(valor(mejor)), id: mejor.id, nombre: mejor.nombre });
    };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('MVP', () => 'El mejor del partido',
      (j) => j.stats.goles * 5 + j.stats.tiros + j.stats.toques * 0.1 - j.stats.autogoles * 3 + 0.01);
    premio('Pichichi', (n) => pl(n, 'gol', 'goles'), (j) => j.stats.goles);
    premio('Traidor', (n) => pl(n, 'gol en propia', 'goles en propia'), (j) => j.stats.autogoles);
    premio('El que más estorbó', (n) => pl(n, 'choque con su equipo', 'choques con su equipo'), (j) => j.stats.estorbos, 3);
    premio('Pies de mantequilla', (n) => pl(n, 'chut al aire', 'chutes al aire'), (j) => j.stats.fallos, 2);
    premio('Superpoderoso', (n) => pl(n, 'poder usado', 'poderes usados'), (j) => j.stats.poderes, 2);
    premio('Coleccionista', (n) => pl(n, 'objeto usado', 'objetos usados'), (j) => j.stats.objetos);
    premio('Carnicero', (n) => pl(n, 'segada', 'segadas'), (j) => j.stats.segadas);
    premio('Boxeador', (n) => pl(n, 'punch', 'punches'), (j) => j.stats.punches);
    premio('Manos de oro', (n) => pl(n, 'parada', 'paradas'), (j) => j.stats.paradas);
    // Estadísticas de cada jugador (las usa el campeonato)
    const stats = {};
    for (const j of lista) {
      stats[j.id] = { nombre: j.nombre, equipo: j.equipo, goles: j.stats.goles, asistencias: j.stats.asistencias,
        paradas: j.stats.paradas, segadas: j.stats.segadas, autogoles: j.stats.autogoles };
    }
    premio('Asistente', (n) => pl(n, 'asistencia', 'asistencias'), (j) => j.stats.asistencias);
    // anti-premio: el que menos tocó el balón (solo si sois 3 o más)
    if (lista.length >= 3) {
      const t = lista.reduce((m, j) => (!m || j.stats.toques < m.stats.toques ? j : m), null);
      premios.push({ anti: true, titulo: 'Turista', desc: `Vino a ver el partido: ${pl(t.stats.toques, 'toque', 'toques')}`, id: t.id, nombre: t.nombre });
    }
    // ranking para el marcador de la noche: el equipo ganador, luego el perdedor (empate: todos juntos)
    const ids = (eq) => lista.filter((j) => j.equipo === eq).map((j) => j.id);
    const ranking = rojo === azul ? [lista.map((j) => j.id)] : rojo > azul ? [ids('rojo'), ids('azul')] : [ids('azul'), ids('rojo')];
    return { titulo, ganador: rojo === azul ? null : rojo > azul ? 'rojo' : 'azul', premios, stats, marcador: { rojo, azul }, ranking };
  }

  destruir() {
    Events.off(this.motor);
    Composite.clear(this.motor.world, false);
    Engine.clear(this.motor);
  }
}

module.exports = { info, Juego };
