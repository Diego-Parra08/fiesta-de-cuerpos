// ============================================================
//  server/modos/pruebas.js  —  "Zona de pruebas"
// ------------------------------------------------------------
//  Un parque visto desde arriba donde cada jugador mueve a su
//  personaje: correr, saltar, empujar, chocar y chutar un balón.
//  El mapa tiene de todo para probarlo: setas que rebotan,
//  cajas, muros que se mueven, hielo, barro, flechas que te
//  lanzan, trampolines y portales.
//
//  IMPORTANTE: aquí está la física de verdad (Matter.js).
//  Los móviles solo mandan "entradas" (joystick y botones).
//  Las reglas de movimiento están en public/js/compartido/fisica.mjs
//  porque el móvil las usa también para predecir tu movimiento.
// ============================================================

const Matter = require('matter-js');
const { Engine, Bodies, Body, Composite, Events } = Matter;
const { fisica } = require('../compartido');
const { MundoMapa, CAT } = require('../mapa');
const { FIS, pasoJugador } = fisica;

const RADIO_BALON = 22;
const VEL_MAX_BALON = 26;

// ---------- el mapa ----------
const MAPA = {
  nombre: 'Parque de pruebas',
  ancho: 1700,
  alto: 820,
  setas: [{ x: 560, y: 200, r: 46 }, { x: 1140, y: 620, r: 46 }],
  cajas: [{ x: 560, y: 640, w: 80, h: 80 }, { x: 1140, y: 200, w: 80, h: 80 }],
  muros: [
    { x: 850, y: 185, w: 160, h: 26, eje: 'x', amplitud: 150, periodo: 6 },
    { x: 850, y: 635, w: 160, h: 26, eje: 'x', amplitud: 150, periodo: 6, fase: Math.PI },
  ],
  zonas: [
    { tipo: 'hielo', x: 260, y: 675, w: 400, h: 230 },
    { tipo: 'barro', x: 1440, y: 145, w: 400, h: 230 },
  ],
  aceleradores: [
    { x: 850, y: 85, w: 190, h: 70, ang: 0 },            // flecha hacia la derecha
    { x: 850, y: 735, w: 190, h: 70, ang: Math.PI },     // flecha hacia la izquierda
  ],
  trampolines: [{ x: 300, y: 400, r: 44 }, { x: 1400, y: 420, r: 44 }],
  portales: [{ a: { x: 120, y: 110 }, b: { x: 1590, y: 340 }, r: 46 }],
  salida: { x: 850, y: 410 },   // donde aparece el balón
};

const info = {
  id: 'pruebas',
  nombre: 'Zona de pruebas',
  minJugadores: 1,
  // Botones que aparecen en el móvil (a la derecha)
  botones: [
    { id: 'a', texto: 'SALTAR' },
    { id: 'b', texto: 'EMPUJÓN' },
  ],
  ajustes: [
    { clave: 'duracion', nombre: 'Duración', tipo: 'opciones', defecto: 180,
      opciones: [{ v: 60, t: '1 min' }, { v: 180, t: '3 min' }, { v: 300, t: '5 min' }, { v: 0, t: 'Sin límite' }] },
    { clave: 'numEquipos', nombre: 'Equipos', tipo: 'opciones', defecto: 2,
      opciones: [{ v: 2, t: '2' }, { v: 3, t: '3' }] },
    { clave: 'balon', nombre: 'Balón', tipo: 'interruptor', defecto: true },
    { clave: 'bestia', nombre: 'Empujones bestias', tipo: 'interruptor', defecto: false },
  ],
  equipos(ajustes) {
    const todos = [
      { id: 'rojo', nombre: 'Rojos', color: '#ff4d6d' },
      { id: 'azul', nombre: 'Azules', color: '#4cc9f0' },
      { id: 'verde', nombre: 'Verdes', color: '#80ed99' },
    ];
    return todos.slice(0, ajustes.numEquipos);
  },
};

const r1 = (v) => Math.round(v * 10) / 10; // redondear a 1 decimal (mensajes más cortos)

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.mapa = MAPA;
    this.tiempo = 0;
    this.eventos = [];      // cosas que pasan (golpes, toques...) para que el móvil haga efectos
    this.pendientes = [];   // cambios que aplicamos DESPUÉS del paso de física
    this.motor = Engine.create();
    this.motor.gravity.x = 0;
    this.motor.gravity.y = 0;  // vista desde arriba: no hay gravedad "hacia abajo"
    this.mundo = new MundoMapa(this.motor, MAPA);

    // --- balón ---
    this.balon = null;
    if (ajustes.balon) {
      this.balon = Bodies.circle(MAPA.salida.x, MAPA.salida.y, RADIO_BALON, {
        label: 'balon', restitution: 0.85, friction: 0, frictionAir: 0.012, density: 0.0006,
        collisionFilter: { category: CAT.BALON, mask: CAT.TODO },
      });
      Composite.add(this.motor.world, this.balon);
    }

    this.jugadores = new Map();
    jugadores.forEach((j) => this.anadirJugador(j));

    Events.on(this.motor, 'collisionStart', (e) => this.alChocar(e));
  }

  // ---------- jugadores ----------
  anadirJugador(datos) {
    if (this.jugadores.has(datos.id)) return;
    // Aparecen en círculo alrededor del centro
    const n = this.jugadores.size;
    const ang = n * 2.4;
    const x = MAPA.ancho / 2 + Math.cos(ang) * 250;
    const y = MAPA.alto / 2 + Math.sin(ang) * 150;
    const cuerpo = Bodies.circle(x, y, FIS.RADIO_JUGADOR, {
      label: 'jugador', restitution: 0.5, friction: 0, frictionAir: 0, density: 0.002,
      collisionFilter: { category: CAT.JUGADOR, mask: CAT.TODO },
    });
    Body.setInertia(cuerpo, Infinity); // que no gire como una peonza
    cuerpo.plugin.jid = datos.id;
    Composite.add(this.motor.world, cuerpo);
    this.jugadores.set(datos.id, {
      id: datos.id, nombre: datos.nombre, cuerpo,
      entrada: { x: 0, y: 0, a: false, b: false, c: false },
      // estado que usan las reglas compartidas (pasoJugador)
      x, y, vx: 0, vy: 0, z: 0, vz: 0,
      empujon: 0, recarga: 0, mareo: 0, cdTrampolin: 0,
      antA: false, antB: false, dir: { x: 1, y: 0 },
      cara: 'feliz',
      stats: { toques: 0, golpes: 0, mareos: 0, saltos: 0, portales: 0 },
    });
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    Composite.remove(this.motor.world, j.cuerpo);
    this.jugadores.delete(id);
  }

  entrada(id, e) {
    const j = this.jugadores.get(id);
    if (j) j.entrada = e;
  }

  // ---------- choques ----------
  alChocar(evento) {
    for (const par of evento.pairs) {
      const A = par.bodyA, B = par.bodyB;
      const vrel = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y);
      const x = r1((A.position.x + B.position.x) / 2);
      const y = r1((A.position.y + B.position.y) / 2);
      const etiquetas = [A.label, B.label].sort().join('-');

      if (etiquetas === 'jugador-jugador') {
        const ja = this.jugadores.get(A.plugin.jid);
        const jb = this.jugadores.get(B.plugin.jid);
        if (!ja || !jb) continue;
        // El "atacante" es el que va más rápido
        const rapA = Math.hypot(A.velocity.x, A.velocity.y);
        const rapB = Math.hypot(B.velocity.x, B.velocity.y);
        const [ata, vic] = rapA >= rapB ? [ja, jb] : [jb, ja];
        if (ata.empujon > 0 && vrel > 9) {
          this.marear(vic, ata, 1.3);
          ata.stats.golpes++;
          this.eventos.push({ t: 'golpe', x, y, id: vic.id, fuerte: true });
        } else if (vrel > 4) {
          this.eventos.push({ t: 'choque', x, y });
        }
      } else if (etiquetas === 'balon-jugador') {
        const cuerpoJ = A.label === 'jugador' ? A : B;
        const j = this.jugadores.get(cuerpoJ.plugin.jid);
        if (j && vrel > 2) {
          j.stats.toques++;
          this.eventos.push({ t: 'toque', x, y, f: r1(vrel) });
        }
      } else if (etiquetas.startsWith('jugador-')) {
        // jugador contra pared, caja, muro o seta
        const cuerpoJ = A.label === 'jugador' ? A : B;
        const j = this.jugadores.get(cuerpoJ.plugin.jid);
        if (!j) continue;
        if (vrel > 11 && j.empujon > 0) {
          // ¡Se ha estampado!
          j.mareo = 0.9;
          j.stats.mareos++;
          this.eventos.push({ t: 'golpe', x: r1(cuerpoJ.position.x), y: r1(cuerpoJ.position.y), id: j.id, fuerte: false });
        } else if (etiquetas === 'jugador-seta' && vrel > 3) {
          this.eventos.push({ t: 'boing', x, y });
        }
      } else if (etiquetas === 'balon-seta' && vrel > 3) {
        this.eventos.push({ t: 'boing', x, y });
      }
    }
  }

  marear(vic, ata, segundos) {
    vic.mareo = segundos;
    vic.stats.mareos++;
    // El empujón se aplica tras el paso de física (si no, la física lo "corrige")
    this.pendientes.push(() => {
      const dx = vic.cuerpo.position.x - ata.cuerpo.position.x;
      const dy = vic.cuerpo.position.y - ata.cuerpo.position.y;
      const d = Math.hypot(dx, dy) || 1;
      const fuerza = this.ajustes.bestia ? 24 : 14;
      Body.setVelocity(vic.cuerpo, { x: (dx / d) * fuerza, y: (dy / d) * fuerza });
      vic.vz = this.ajustes.bestia ? 650 : 380; // ¡sale volando!
    });
  }

  // ---------- un paso de simulación (1/60 s) ----------
  actualizar(dt) {
    this.tiempo += dt;
    this.mundo.actualizar(this.tiempo, dt);

    for (const j of this.jugadores.values()) {
      const c = j.cuerpo;
      // 1) copiamos de Matter la posición y velocidad reales
      j.x = c.position.x; j.y = c.position.y;
      j.vx = c.velocity.x; j.vy = c.velocity.y;
      // 2) aplicamos las reglas compartidas (las mismas que predice el móvil)
      for (const ev of pasoJugador(j, j.entrada, MAPA, dt)) {
        if (ev === 'salto') j.stats.saltos++;
        if (ev === 'empujon') this.eventos.push({ t: 'empujon', id: j.id });
        if (ev === 'trampolin') this.eventos.push({ t: 'trampolin', id: j.id, x: r1(j.x), y: r1(j.y) });
      }
      // 3) le devolvemos a Matter la velocidad decidida
      Body.setVelocity(c, { x: j.vx, y: j.vy });
      // En el aire pasa por encima de jugadores y balón (solo choca con paredes)
      c.collisionFilter.mask = j.z > FIS.ALTURA_AIRE ? CAT.PARED : CAT.TODO;
      // Portales (solo si está en el suelo)
      if (j.z === 0) {
        const p = this.mundo.portal(c, FIS.RADIO_JUGADOR);
        if (p) { j.stats.portales++; this.eventos.push({ t: 'portal', id: j.id, x: p.desde.x, y: p.desde.y, x2: p.hasta.x, y2: p.hasta.y }); }
      }
      j.cara = this.elegirCara(j);
    }

    // El balón: rozamiento según el suelo, flechas y portales
    if (this.balon) {
      const b = this.balon;
      b.frictionAir = this.mundo.rozamientoBalon(b.position.x, b.position.y);
      const emp = this.mundo.empujeBalon(b.position.x, b.position.y);
      if (emp) Body.setVelocity(b, { x: b.velocity.x + emp.x, y: b.velocity.y + emp.y });
      const p = this.mundo.portal(b, RADIO_BALON);
      if (p) this.eventos.push({ t: 'portal', x: p.desde.x, y: p.desde.y, x2: p.hasta.x, y2: p.hasta.y });
    }

    Engine.update(this.motor, 1000 / 60);

    for (const f of this.pendientes) f();
    this.pendientes = [];

    // Que el balón no se escape a velocidades absurdas
    if (this.balon) {
      const v = this.balon.velocity;
      const rap = Math.hypot(v.x, v.y);
      if (rap > VEL_MAX_BALON) {
        Body.setVelocity(this.balon, { x: (v.x / rap) * VEL_MAX_BALON, y: (v.y / rap) * VEL_MAX_BALON });
      }
    }
  }

  elegirCara(j) {
    if (j.mareo > 0) return 'mareo';
    if (j.empujon > 0) return 'esfuerzo';
    if (j.z > 200) return 'susto';   // ¡qué alto!
    if (this.balon) {
      // ¿El balón viene rápido hacia mí? -> susto
      const dx = j.cuerpo.position.x - this.balon.position.x;
      const dy = j.cuerpo.position.y - this.balon.position.y;
      const d = Math.hypot(dx, dy) || 1;
      const haciaMi = (this.balon.velocity.x * dx + this.balon.velocity.y * dy) / d;
      if (d < 230 && haciaMi > 7) return 'susto';
    }
    return 'feliz';
  }

  // ---------- lo que se manda a los móviles ----------
  datosIniciales() {
    return {
      modo: 'pruebas',
      mapa: MAPA,
      radioBalon: RADIO_BALON,
      botones: info.botones,
      reglas: { saltar: 'a', empujar: 'b' },
    };
  }

  estado() {
    const restante = this.ajustes.duracion > 0 ? Math.max(0, this.ajustes.duracion - this.tiempo) : null;
    const jug = [];
    for (const j of this.jugadores.values()) {
      const c = j.cuerpo;
      jug.push({
        id: j.id, x: r1(c.position.x), y: r1(c.position.y), z: r1(j.z),
        vx: r1(c.velocity.x), vy: r1(c.velocity.y), vz: Math.round(j.vz),
        c: j.cara, m: j.mareo > 0 ? r1(j.mareo) : 0,
      });
    }
    return {
      t: Date.now(),
      tj: Math.round(this.tiempo * 1000) / 1000,   // tiempo de partida (mueve los muros)
      tiempo: restante === null ? null : Math.ceil(restante),
      j: jug,
      b: this.balon ? { x: r1(this.balon.position.x), y: r1(this.balon.position.y) } : null,
    };
  }

  sacarEventos() {
    const e = this.eventos;
    this.eventos = [];
    return e;
  }

  terminado() {
    return this.ajustes.duracion > 0 && this.tiempo >= this.ajustes.duracion;
  }

  resultados() {
    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo, desc, campo) => {
      const mejor = lista.reduce((m, j) => (!m || j.stats[campo] > m.stats[campo] ? j : m), null);
      if (mejor && mejor.stats[campo] > 0) {
        premios.push({ titulo, desc: desc(mejor.stats[campo]), id: mejor.id, nombre: mejor.nombre });
      }
    };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('Pies de oro', (n) => pl(n, 'toque al balón', 'toques al balón'), 'toques');
    premio('El abusón', (n) => pl(n, 'empujón acertado', 'empujones acertados'), 'golpes');
    premio('Cabeza de chorlito', (n) => `Mareado ${pl(n, 'vez', 'veces')}`, 'mareos');
    premio('Canguro', (n) => pl(n, 'salto', 'saltos'), 'saltos');
    premio('Teletransportista', (n) => pl(n, 'viaje por portal', 'viajes por portal'), 'portales');
    // ranking: por número de premios (los que más, primero)
    const cuenta = new Map(lista.map((j) => [j.id, premios.filter((p) => p.id === j.id).length]));
    const niveles = [...new Set(cuenta.values())].sort((a, b) => b - a);
    const ranking = niveles.map((n) => lista.filter((j) => cuenta.get(j.id) === n).map((j) => j.id));
    return { titulo: 'Zona de pruebas', premios, ranking };
  }

  destruir() {
    Events.off(this.motor);
    Composite.clear(this.motor.world, false);
    Engine.clear(this.motor);
  }
}

module.exports = { info, Juego };
