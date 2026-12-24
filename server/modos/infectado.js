// ============================================================
//  server/modos/infectado.js — EL INFECTADO
// ------------------------------------------------------------
//  Un laberinto a oscuras. Uno (o dos) empiezan INFECTADOS y el
//  resto son humanos. Si un infectado toca a un humano, lo
//  contagia y pasa a su bando. Los humanos ganan si queda alguno
//  sano cuando se acaba el tiempo.
//
//  · Los humanos solo ven un poco a su alrededor (lo que no tapan
//    las paredes) y su minimapa solo muestra lo que han explorado.
//  · El infectado ve el laberinto entero, pero a los humanos solo
//    los ve de cerca… o cuando hacen RUIDO (correr o abrir/cerrar
//    puertas). Andar despacio (joystick a medias) es silencioso.
//  · Puertas: solo los humanos las abren y cierran (botón PUERTA).
//    El infectado las rompe a golpes (3 golpes, ~3 s).
//  · El infectado es un poco más rápido, y aún más cuando quedan
//    pocos humanos. Botón GOLPE: un salto hacia delante (o golpe a
//    la puerta que tenga delante).
//  · Caos: apagones, paredes que se mueven, trampillas y
//    teletransportes.
// ============================================================

const Matter = require('matter-js');
const { Engine, Bodies, Body, Composite, Events } = Matter;
const { fisica, fps } = require('../compartido');
const { MundoMapa, CAT } = require('../mapa');
const { FIS, pasoJugador } = fisica;

const R = FIS.RADIO_JUGADOR;
const S = 150;          // tamaño de cada casilla del laberinto
const T = 26;           // grosor de las paredes
// el laberinto crece con los jugadores (columnas x filas)
const tamLaberinto = (n) => (n <= 4 ? [11, 7] : n <= 6 ? [13, 8] : n <= 8 ? [15, 9] : [17, 10]);
const REGLAS = { saltar: null, empujar: null };
const VEL_RUIDO = 4.6;          // por encima de esto (px/paso) haces ruido
const T_SALIDA_INF = 6;         // segundos que el infectado espera al principio
const RECARGA_SALTO = 2.5;      // el "golpe" (embestida) del infectado
const T_MANO = 0.2;             // lo que tarda la mano en llegar al pomo
const T_PUERTA = 0.5;           // lo que dura el gesto entero (mientras, casi no te mueves)
const RECARGA_PUERTA = 0.9;     // entre golpes a una puerta
const VIDA_PUERTA = 3;

const info = {
  id: 'infectado',
  nombre: 'El infectado',
  fiesta: { min: 3, ajustes: { duracion: 120, rondas: 1 } },
  bots: true,
  minJugadores: 2,
  botones: [{ id: 'a', texto: 'PUERTA' }],
  ajustes: [
    { clave: 'mapa', nombre: 'Sitio', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Uno distinto cada ronda' }, { v: 'hospital', t: 'Hospital abandonado' }, { v: 'colegio', t: 'Colegio' }, { v: 'mansion', t: 'Mansión encantada' }, { v: 'barco', t: 'Barco fantasma' }] },
    { clave: 'duracion', nombre: 'Duración', tipo: 'opciones', defecto: 180,
      opciones: [{ v: 120, t: '2 min' }, { v: 180, t: '3 min' }, { v: 240, t: '4 min' }] },
    { clave: 'rondas', nombre: 'Rondas', tipo: 'opciones', defecto: 2,
      opciones: [{ v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }] },
    { clave: 'caos', nombre: 'Caos (apagones, paredes, trampillas…)', tipo: 'interruptor', defecto: true },
  ],
  // en el vestíbulo el admin arrastra a cada uno: quién empieza siendo zombi y quién civil
  tipo: 'roles',
  equipos() { return [{ id: 'zombi', nombre: '🧟 Zombis', color: '#7cc576' }, { id: 'civil', nombre: '🏃 Civiles', color: '#4cc9f0' }]; },
  cupos: { zombi: (n) => (n >= 7 ? 2 : 1) },
  pistaGrupos: 'Mantén pulsado a un jugador y arrástralo para elegir quién empieza siendo zombi',
};

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (l) => l[Math.floor(Math.random() * l.length)];
const centro = (c, f) => ({ x: c * S + S / 2, y: f * S + S / 2 });

// ------------------------------------------------------------
//  El laberinto: árbol con DFS (siempre conectado) + algunos
//  huecos extra para que haya caminos alternativos (si no, el
//  infectado te acorrala en un callejón y se acabó la gracia).
// ------------------------------------------------------------
function crearLaberinto(COLS, FILAS) {
  // paredes[c][f] = { e: hay pared al este, s: hay pared al sur }
  const P = Array.from({ length: COLS }, () => Array.from({ length: FILAS }, () => ({ e: true, s: true })));
  const visto = Array.from({ length: COLS }, () => Array(FILAS).fill(false));
  const pila = [[Math.floor(COLS / 2), Math.floor(FILAS / 2)]];
  visto[pila[0][0]][pila[0][1]] = true;
  while (pila.length) {
    const [c, f] = pila[pila.length - 1];
    const vecinos = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dc, df]) => [c + dc, f + df, dc, df])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < FILAS && !visto[x][y]);
    if (!vecinos.length) { pila.pop(); continue; }
    const [x, y, dc, df] = azar(vecinos);
    if (dc === 1) P[c][f].e = false; else if (dc === -1) P[x][y].e = false;
    else if (df === 1) P[c][f].s = false; else P[x][y].s = false;
    visto[x][y] = true;
    pila.push([x, y]);
  }
  // huecos extra (bucles): quitamos ~22 % de las paredes interiores que quedan
  const extras = [];
  for (let c = 0; c < COLS; c++) {
    for (let f = 0; f < FILAS; f++) {
      if (c < COLS - 1 && P[c][f].e && Math.random() < 0.22) { P[c][f].e = false; extras.push({ c, f, eje: 'e' }); }
      if (f < FILAS - 1 && P[c][f].s && Math.random() < 0.22) { P[c][f].s = false; extras.push({ c, f, eje: 's' }); }
    }
  }
  // sala central despejada (de aquí sale el infectado)
  const mc = Math.floor(COLS / 2), mf = Math.floor(FILAS / 2);
  P[mc - 1][mf].e = false; P[mc][mf].e = false; P[mc][mf - 1].s = false; P[mc][mf].s = false;
  return { P, extras };
}

// rectángulo de la pared/puerta entre una casilla y la de al lado
function rectHueco(c, f, eje) {
  return eje === 'e'
    ? { x: (c + 1) * S, y: f * S + S / 2, w: T, h: S + T }
    : { x: c * S + S / 2, y: (f + 1) * S, w: S + T, h: T };
}

function construirMapa(COLS, FILAS) {
  const W = COLS * S, H = FILAS * S;
  const { P, extras } = crearLaberinto(COLS, FILAS);
  const cajas = [];
  const huecos = [];   // pasos abiertos (candidatos a puerta)
  for (let c = 0; c < COLS; c++) {
    for (let f = 0; f < FILAS; f++) {
      if (c < COLS - 1) (P[c][f].e ? cajas : huecos).push({ ...rectHueco(c, f, 'e'), c, f, eje: 'e' });
      if (f < FILAS - 1) (P[c][f].s ? cajas : huecos).push({ ...rectHueco(c, f, 's'), c, f, eje: 's' });
    }
  }
  const mc = Math.floor(COLS / 2), mf = Math.floor(FILAS / 2);
  const lejosCentro = (h) => Math.abs(h.c - mc) + Math.abs(h.f - mf) > 2;
  // paredes que se mueven: solo en huecos "extra" (así el laberinto nunca queda cortado)
  const extraSet = new Set(extras.map((e) => `${e.c},${e.f},${e.eje}`));
  const candidatosMuro = huecos.filter((h) => extraSet.has(`${h.c},${h.f},${h.eje}`) && lejosCentro(h)).sort(() => Math.random() - 0.5);
  const area = COLS * FILAS / 135;   // 1 = el tamaño de siempre (15 x 9)
  // Nada de puertas (ni muros móviles) pegadas en la misma esquina: al abrirse se meterían unas dentro de otras.
  // Cada hueco tiene dos esquinas; una esquina solo puede tener UNA puerta o UN muro móvil.
  const esquinas = (h) => (h.eje === 'e' ? [`${h.c + 1},${h.f}`, `${h.c + 1},${h.f + 1}`] : [`${h.c},${h.f + 1}`, `${h.c + 1},${h.f + 1}`]);
  const ocupadas = new Set(), conPared = new Set();
  for (const q of cajas) for (const v of esquinas(q)) conPared.add(v);
  for (let c = 0; c <= COLS; c++) { conPared.add(`${c},0`); conPared.add(`${c},${FILAS}`); }
  for (let f = 0; f <= FILAS; f++) { conPared.add(`0,${f}`); conPared.add(`${COLS},${f}`); }
  const escoger = (lista, n, vale = () => true) => { const l = []; for (const h of lista) { if (l.length >= n) break; const v = esquinas(h); if (v.some((q) => ocupadas.has(q)) || !vale(v)) continue; v.forEach((q) => ocupadas.add(q)); l.push(h); } return l; };
  const muros = escoger(candidatosMuro, Math.round(9 * area)).map((h, i) => ({ x: h.x, y: h.y, w: h.w, h: h.h, grupo: i % 2 }));
  // puertas
  const puertas = escoger(huecos.filter(lejosCentro).sort(() => Math.random() - 0.5), Math.round(16 * area), (v) => v.every((q) => conPared.has(q)))
    .map((h) => ({ x: h.x, y: h.y, w: h.eje === 'e' ? T - 6 : S - 8, h: h.eje === 'e' ? S - 8 : T - 6, eje: h.eje }));
  // casillas especiales (lejos del centro y distintas entre sí)
  const casillas = [];
  for (let c = 0; c < COLS; c++) for (let f = 0; f < FILAS; f++) if (Math.abs(c - mc) + Math.abs(f - mf) > 3) casillas.push([c, f]);
  casillas.sort(() => Math.random() - 0.5);
  const trampillas = casillas.slice(0, 4).map(([c, f]) => ({ ...centro(c, f), r: 38 }));
  const p = casillas.slice(4, 8).map(([c, f]) => centro(c, f));
  const portales = [{ a: p[0], b: p[1], r: 40 }, { a: p[2], b: p[3], r: 40 }];
  return {
    nombre: 'Laberinto', ancho: W, alto: H, cajas, puertas, muros, trampillas, portales,
    celda: S, cols: COLS, filas: FILAS, P: P.map((col) => col.map((x) => (x.e ? 1 : 0) + (x.s ? 2 : 0))),
  };
}

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.eventos = [];
    this.pendientes = [];
    this.reloj = 0;
    this.ronda = 0;
    this.puntos = new Map();
    this.jugadores = new Map();
    this.datosJug = jugadores;
    this.yaFueron = new Set();     // quién ha sido paciente cero (para rotar)
    jugadores.forEach((j) => this.puntos.set(j.id, 0));
    this.nuevaRonda();
  }

  // ============================================================
  //  Rondas
  // ============================================================
  nuevaRonda() {
    if (!this.sitios) this.sitios = ['hospital', 'colegio', 'mansion', 'barco'].sort(() => Math.random() - 0.5); this.lugar = !this.ajustes.mapa || this.ajustes.mapa === 'azar' ? this.sitios[(this.ronda || 0) % 4] : this.ajustes.mapa;
    if (this.motor) this.destruir();
    this.ronda++;
    this.mapa = construirMapa(...tamLaberinto(this.datosJug.length));
    this.motor = Engine.create();
    this.motor.gravity.x = 0; this.motor.gravity.y = 0;
    this.mundo = new MundoMapa(this.motor, this.mapa);
    Events.on(this.motor, 'collisionStart', (e) => this.alChocar(e));
    // puertas y muros móviles: cuerpos que se ponen y se quitan
    this.puertas = this.mapa.puertas.map((p) => ({ ...p, estado: 0, vida: VIDA_PUERTA, cuerpo: null }));
    this.muros = this.mapa.muros.map((m) => ({ ...m, cerrado: m.grupo === 0, cuerpo: null }));
    for (const m of this.muros) this.ponerCuerpo(m, m.cerrado);
    this.tiempo = 0;
    this.fase = 'juego';
    this.tFase = 0;
    this.apagon = 0;
    this.siguienteApagon = 35 + Math.random() * 20;
    this.siguienteMuros = 20;
    this.avisoMuros = 0;
    this.jugadores = new Map();
    for (const d of this.datosJug) this.crearJugador(d);
    this.elegirInfectados();
    this.humanosInicio = [...this.jugadores.values()].filter((j) => !j.inf).length;
    // El laberinto es nuevo en cada ronda: se lo mandamos a los móviles con el evento
    if (this.ronda > 1) this.eventos.push({ t: 'ronda', n: this.ronda, datos: this.datosIniciales() });
  }

  crearJugador(d) {
    const cuerpo = Bodies.circle(0, 0, R, {
      label: 'jugador', restitution: 0.2, friction: 0, frictionAir: 0, density: 0.002,
      collisionFilter: { category: CAT.JUGADOR, mask: CAT.TODO },
    });
    Body.setInertia(cuerpo, Infinity);
    cuerpo.plugin.jid = d.id;
    Composite.add(this.motor.world, cuerpo);
    const viejo = this.jugadores.get(d.id);
    const j = {
      id: d.id, nombre: d.nombre, cuerpo,
      entrada: { x: 0, y: 0, a: false, b: false, c: false },
      x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, empujon: 0, recarga: 0, mareo: 0, cdTrampolin: 0,
      antA: false, antB: false, dir: { x: 1, y: 0 }, mult: 1, antBoton: false,
      inf: false, ruido: 0, cdGolpe: 0, cdTrampilla: 0, tInfectado: null, cara: 'feliz',
      stats: (viejo && viejo.stats) || { contagios: 0, puertas: 0, rotas: 0, sobrevive: 0, ceros: 0, ruidos: 0, trampillas: 0 },
    };
    this.jugadores.set(d.id, j);
    return j;
  }

  elegirInfectados() {
    const lista = [...this.jugadores.values()];
    // primera ronda: los zombis que ha elegido el admin en el vestíbulo; en las demás, el mismo número y van rotando
    const elegidos = new Set(this.datosJug.filter((d) => d.equipo === 'zombi').map((d) => d.id)), hay = elegidos.size && elegidos.size < lista.length;
    const n = hay ? elegidos.size : lista.length >= 7 ? 2 : 1;
    const orden = lista.sort(() => Math.random() - 0.5).sort((a, b) => (this.ronda === 1 && hay ? elegidos.has(b.id) - elegidos.has(a.id) : this.yaFueron.has(a.id) - this.yaFueron.has(b.id)));
    const { cols: COLS, filas: FILAS } = this.mapa;
    const mc = Math.floor(COLS / 2), mf = Math.floor(FILAS / 2);
    const libres = [];
    for (let c = 0; c < COLS; c++) for (let f = 0; f < FILAS; f++) if (Math.abs(c - mc) + Math.abs(f - mf) >= 5) libres.push([c, f]);
    libres.sort(() => Math.random() - 0.5);
    orden.forEach((j, i) => {
      if (i < Math.min(n, lista.length - 1)) {
        j.inf = true; j.stats.ceros++; this.yaFueron.add(j.id);
        const p = centro(mc, mf); p.x += ((i % 3) - 1) * 62 * (n > 1 ? 1 : 0); p.y += Math.floor(i / 3) * 62 - (n > 3 ? 31 : 0);
        Body.setPosition(j.cuerpo, p);
      } else {
        const [c, f] = libres[i % libres.length];
        Body.setPosition(j.cuerpo, centro(c, f));
      }
    });
  }

  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    this.datosJug.push(d);
    this.puntos.set(d.id, this.puntos.get(d.id) || 0);
    const j = this.crearJugador(d);
    // quien entra a mitad de ronda empieza infectado (así no estropea la partida)
    j.inf = true;
    Body.setPosition(j.cuerpo, centro(Math.floor(this.mapa.cols / 2), Math.floor(this.mapa.filas / 2)));
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    Composite.remove(this.motor.world, j.cuerpo);
    this.jugadores.delete(id);
    this.datosJug = this.datosJug.filter((d) => d.id !== id);
  }

  // el joystick va según la cámara de cada uno (r = hacia dónde mira): lo pasamos a direcciones del mapa
  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = { ...e, ...fps.girarEntrada(e, e.r || 0) }; }

  ponerCuerpo(o, si) {
    if (si && !o.cuerpo) {
      o.cuerpo = Bodies.rectangle(o.x, o.y, o.w, o.h, this.mundo.pared({ label: 'puerta' }));
      Composite.add(this.motor.world, o.cuerpo);
    } else if (!si && o.cuerpo) {
      Composite.remove(this.motor.world, o.cuerpo);
      o.cuerpo = null;
    }
  }

  // ¿hay algún jugador encima de este rectángulo? (no se puede cerrar encima de nadie)
  ocupado(o) {
    for (const j of this.jugadores.values()) {
      const { x, y } = j.cuerpo.position;
      if (Math.abs(x - o.x) < o.w / 2 + R && Math.abs(y - o.y) < o.h / 2 + R) return true;
    }
    return false;
  }

  // ============================================================
  //  Contagio
  // ============================================================
  alChocar(evento) {
    for (const par of evento.pairs) {
      const A = par.bodyA, B = par.bodyB;
      if (A.label !== 'jugador' || B.label !== 'jugador') continue;
      const ja = this.jugadores.get(A.plugin.jid), jb = this.jugadores.get(B.plugin.jid);
      if (!ja || !jb || ja.inf === jb.inf) continue;
      const [inf, hum] = ja.inf ? [ja, jb] : [jb, ja];
      if (this.tiempo < T_SALIDA_INF || inf.mareo > 0) continue;
      this.pendientes.push(() => this.contagiar(hum, inf));
    }
  }

  contagiar(hum, inf) {
    if (hum.inf) return;
    hum.inf = true;
    hum.tInfectado = this.tiempo;
    hum.mareo = 1.2;   // se queda un momento "transformándose"
    inf.stats.contagios++;
    this.puntos.set(inf.id, (this.puntos.get(inf.id) || 0) + 1);
    const { x, y } = hum.cuerpo.position;
    this.eventos.push({ t: 'contagio', id: hum.id, por: inf.id, x: r1(x), y: r1(y) });
  }

  humanos() { return [...this.jugadores.values()].filter((j) => !j.inf); }

  // ============================================================
  //  Botón A: PUERTA (humanos) o GOLPE (infectados)
  // ============================================================
  puertaCerca(j, dist = 100) {
    let mejor = null, dm = dist;
    const { x, y } = j.cuerpo.position;
    for (const p of this.puertas) {
      if (p.estado === 2) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < dm) { dm = d; mejor = p; }
    }
    return mejor;
  }

  // la mano llega al pomo: ahora sí, la puerta se abre o se cierra
  moverPuerta(j, dt) {
    const q = j.puerta, p = q.p; q.t += dt;
    if (!q.hecho && q.t >= T_MANO) {
      q.hecho = true;
      if (p.estado === 0) {
        if (!this.ocupado(p)) { p.estado = 1; p.vida = VIDA_PUERTA; this.ponerCuerpo(p, true); j.stats.puertas++; this.eventos.push({ t: 'puerta', x: r1(p.x), y: r1(p.y), cerrada: 1, id: j.id }); }
      } else if (p.estado === 1) { p.estado = 0; this.ponerCuerpo(p, false); this.eventos.push({ t: 'puerta', x: r1(p.x), y: r1(p.y), cerrada: 0, id: j.id, l: q.lado }); }
      j.ruido = Math.max(j.ruido, 1.5);
    }
    if (q.t >= T_PUERTA || j.inf) j.puerta = null;
  }

  boton(j) {
    const { x, y } = j.cuerpo.position;
    if (!j.inf) {
      const p = this.puertaCerca(j);
      if (!p) return;
      if (j.puerta || (p.estado === 0 && this.ocupado(p))) return;
      // primero alarga el brazo hasta el pomo; la puerta se mueve cuando llega (ver moverPuerta)
      const lado = p.eje === 'e' ? Math.sign(x - p.x) || 1 : Math.sign(y - p.y) || 1;
      j.puerta = { p, t: 0, hecho: false, lado };
      this.eventos.push({ t: 'mano', id: j.id, i: this.puertas.indexOf(p), l: lado, x: r1(p.x), y: r1(p.y) });
      return;
    }
    if (j.cdGolpe > 0 || this.tiempo < T_SALIDA_INF) return;
    // ¿Puerta cerrada delante? -> golpe
    const p = this.puertaCerca(j, 105);
    if (p && p.estado === 1) {
      p.vida--;
      j.cdGolpe = RECARGA_PUERTA;
      if (p.vida <= 0) {
        p.estado = 2; this.ponerCuerpo(p, false); j.stats.rotas++;
        this.eventos.push({ t: 'puertaRota', x: r1(p.x), y: r1(p.y), eje: p.eje, id: j.id });
      } else {
        this.eventos.push({ t: 'golpePuerta', x: r1(p.x), y: r1(p.y), vida: p.vida, id: j.id });
      }
      return;
    }
    // si no, embestida hacia delante
    j.cdGolpe = RECARGA_SALTO;
    j.empujon = 0.22;
    j.vx = j.dir.x * 15; j.vy = j.dir.y * 15;
    this.eventos.push({ t: 'empujon', id: j.id, x: r1(x), y: r1(y) });
  }

  // ============================================================
  //  Un paso de simulación (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.reloj += dt;
    this.tFase += dt;
    if (this.fase === 'fin' || this.fase === 'ronda') {
      if (this.fase === 'ronda' && this.tFase > 5) this.nuevaRonda();
      return;
    }
    this.tiempo += dt;
    this.mundo.actualizar(this.tiempo, dt);
    this.actualizarCaos(dt);

    const humanos = this.humanos().length;
    const multInf = 1.06 + 0.16 * (1 - humanos / Math.max(1, this.humanosInicio));
    const quieto = { x: 0, y: 0, a: false };

    for (const j of this.jugadores.values()) {
      const c = j.cuerpo;
      j.x = c.position.x; j.y = c.position.y; j.vx = c.velocity.x; j.vy = c.velocity.y;
      j.ruido = Math.max(0, j.ruido - dt);
      j.cdGolpe = Math.max(0, j.cdGolpe - dt);
      j.cdTrampilla = Math.max(0, j.cdTrampilla - dt);
      // El infectado espera en su sala al principio
      const congelado = j.inf && this.tiempo < T_SALIDA_INF;
      const e = congelado ? quieto : j.entrada;
      if (e.a && !j.antBoton && j.mareo === 0) this.boton(j);
      j.antBoton = !!e.a;
      if (j.puerta) this.moverPuerta(j, dt);
      j.mult = j.inf ? multInf : j.puerta ? 0.14 : 1;
      pasoJugador(j, e, this.mapa, dt, REGLAS);
      Body.setVelocity(c, { x: j.vx, y: j.vy });
      // Ruido: correr
      if (!j.inf && Math.hypot(j.vx, j.vy) > VEL_RUIDO) { if (j.ruido < 0.3) j.stats.ruidos++; j.ruido = Math.max(j.ruido, 0.5); }
      // Portales
      const p = this.mundo.portal(c, R);
      if (p) this.eventos.push({ t: 'portal', id: j.id, x: p.desde.x, y: p.desde.y, x2: p.hasta.x, y2: p.hasta.y });
      // Trampillas: caes por un tobogán y sales en otra parte del laberinto
      if (this.ajustes.caos && j.cdTrampilla === 0) {
        const tr = this.mapa.trampillas.find((q) => Math.hypot(q.x - j.x, q.y - j.y) < q.r);
        if (tr) {
          j.cdTrampilla = 3; j.stats.trampillas++;
          const destino = centro(Math.floor(Math.random() * this.mapa.cols), Math.floor(Math.random() * this.mapa.filas));
          this.pendientes.push(() => { Body.setPosition(c, destino); Body.setVelocity(c, { x: 0, y: 0 }); j.mareo = 0.8; });
          this.eventos.push({ t: 'trampilla', id: j.id, x: r1(tr.x), y: r1(tr.y), x2: r1(destino.x), y2: r1(destino.y) });
        }
      }
      j.cara = j.mareo > 0 ? 'mareo' : j.inf ? 'esfuerzo' : j.ruido > 0.6 ? 'susto' : 'feliz';
    }

    Engine.update(this.motor, 1000 / 60);
    for (const f of this.pendientes) f();
    this.pendientes = [];

    // ¿Se acaba la ronda?
    const quedan = this.humanos();
    if (quedan.length === 0 || this.tiempo >= this.ajustes.duracion) {
      const ganan = quedan.length > 0 ? 'humanos' : 'infectados';
      for (const j of quedan) { j.stats.sobrevive++; this.puntos.set(j.id, (this.puntos.get(j.id) || 0) + 3); }
      this.ganador = ganan;
      this.eventos.push({ t: 'finRonda', ganan, quedan: quedan.map((j) => j.id) });
      this.fase = this.ronda >= this.ajustes.rondas ? 'fin' : 'ronda';
      this.tFase = 0;
    }
  }

  actualizarCaos(dt) {
    if (!this.ajustes.caos) return;
    // Apagón: los humanos casi no ven nada durante 7 s
    this.apagon = Math.max(0, this.apagon - dt);
    this.siguienteApagon -= dt;
    if (this.siguienteApagon <= 0) {
      this.apagon = 7;
      this.siguienteApagon = 40 + Math.random() * 25;
      this.eventos.push({ t: 'apagon' });
    }
    // Paredes que se mueven: aviso 2 s antes y cambian los dos grupos
    this.siguienteMuros -= dt;
    if (this.siguienteMuros <= 2 && this.avisoMuros === 0) { this.avisoMuros = 1; this.eventos.push({ t: 'avisoMuros' }); }
    if (this.siguienteMuros <= 0) {
      this.siguienteMuros = 20 + Math.random() * 8;
      this.avisoMuros = 0;
      for (const m of this.muros) {
        const quiere = !m.cerrado;
        if (quiere && this.ocupado(m)) continue;    // no aplastamos a nadie
        m.cerrado = quiere;
        this.ponerCuerpo(m, quiere);
      }
      this.eventos.push({ t: 'muros' });
    }
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    const m = this.mapa;
    return {
      modo: 'infectado',
      lugar: this.lugar, mapa: { nombre: m.nombre, ancho: m.ancho, alto: m.alto, cajas: m.cajas.map(({ x, y, w, h }) => ({ x, y, w, h })),
        trampillas: m.trampillas, portales: m.portales, celda: S, cols: m.cols, filas: m.filas },
      puertas: this.mapa.puertas.map(({ x, y, w, h, eje }) => ({ x, y, w, h, eje })),
      muros: this.mapa.muros.map(({ x, y, w, h }) => ({ x, y, w, h })),
      botones: info.botones,
      reglas: REGLAS,
      salida: T_SALIDA_INF,
      ronda: this.ronda,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      const c = j.cuerpo;
      jug.push({
        id: j.id, x: r1(c.position.x), y: r1(c.position.y), z: 0,
        vx: r1(c.velocity.x), vy: r1(c.velocity.y), vz: 0,
        c: j.cara, m: j.mareo > 0 ? 1 : 0,
        i: j.inf ? 1 : 0, ru: j.ruido > 0 ? 1 : 0, mu: r2(j.mult),
        cd: j.cdGolpe > 0 ? r2(j.cdGolpe / RECARGA_SALTO) : 0,
      });
    }
    const restante = Math.max(0, this.ajustes.duracion - this.tiempo);
    return {
      t: Date.now(),
      tj: Math.round(this.tiempo * 1000) / 1000,
      tiempo: Math.ceil(restante),
      f: this.fase === 'juego' ? 'juego' : this.fase,
      j: jug,
      pu: this.puertas.map((p) => p.estado * 10 + p.vida),
      mu: this.muros.map((m) => (m.cerrado ? 1 : 0)),
      ap: this.apagon > 0 ? 1 : 0,
      am: this.avisoMuros,
      sal: Math.max(0, r1(T_SALIDA_INF - this.tiempo)),
      rn: this.ronda,
      gana: this.fase !== 'juego' ? this.ganador : null,
      pts: Object.fromEntries(this.puntos),
    };
  }

  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }

  terminado() { return this.fase === 'fin' && this.tFase > 5; }

  resultados() {
    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo, desc, campo) => {
      const mejor = lista.reduce((m, j) => (!m || j.stats[campo] > m.stats[campo] ? j : m), null);
      if (mejor && mejor.stats[campo] > 0) premios.push({ titulo, desc: desc(mejor.stats[campo]), id: mejor.id, nombre: mejor.nombre });
    };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('Superviviente', (n) => `Ha sobrevivido ${pl(n, 'ronda', 'rondas')}`, 'sobrevive');
    premio('Paciente cero', (n) => `Ha contagiado a ${pl(n, 'persona', 'personas')}`, 'contagios');
    premio('Portero de discoteca', (n) => `Ha cerrado ${pl(n, 'puerta', 'puertas')}`, 'puertas');
    premio('Rompepuertas', (n) => `Ha roto ${pl(n, 'puerta', 'puertas')}`, 'rotas');
    premio('Elefante en cacharrería', (n) => `Ha hecho ruido ${pl(n, 'vez', 'veces')}`, 'ruidos');
    premio('Tobogán humano', (n) => `Se ha caído por ${pl(n, 'trampilla', 'trampillas')}`, 'trampillas');
    const punt = (j) => this.puntos.get(j.id) || 0;
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    const ranking = niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id));
    return { titulo: 'El infectado', premios, ranking };
  }

  destruir() {
    Events.off(this.motor);
    Composite.clear(this.motor.world, false);
    Engine.clear(this.motor);
  }
}

module.exports = { info, Juego };
