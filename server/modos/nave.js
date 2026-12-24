// ============================================================
//  server/modos/nave.js — LA NAVE A CIEGAS (tripulación contra villano)
// ------------------------------------------------------------
//  Un jugador es el VILLANO (todos saben quién es): ve todo el mapa,
//  mueve una mirilla y lanza cartas (meteoritos, cazas, minas, EMP...).
//  Los demás son la TRIPULACIÓN de una nave (o dos, si son más de 6) y
//  cada uno ve una pantalla distinta. Además, cada puesto tiene
//  "deberes" (minijuegos) para que su herramienta siga funcionando:
//
//    piloto     joystick = mover. Solo ve estrellas y bordes.
//               Puede recoger cápsulas que SOLO ven el radar y el villano.
//    radar      lo ve TODO… si lo mantiene sintonizado (aguja con el
//               joystick) y contesta bien las preguntas (A/B/C).
//               Si falla, se apaga unos segundos. D = ¡ALERTA!
//    artillero  joystick = apuntar, A = fuego. Tiene cargador: al
//               vaciarse hay que pulsar una secuencia (B, C, D) para recargar.
//    escudos    joystick = lado del escudo. La energía NO se recarga sola:
//               hay que pulsar A cuando el anillo está en su punto.
//               Si pones el escudo justo al llegar el golpe: ¡parada perfecta!
//    ingeniero  A/B/C = energía a motor/armas/escudos. Joystick = reparar
//               averías (flechas). D (mantener) = ventilar el reactor.
//    artillero2 torreta trasera (solo dispara hacia atrás).
//
//  Por debajo hay una "base automática" flojita (algún meteorito) para
//  que nunca esté vacío.
//
//  RONDAS: en cada ronda cambian el villano Y todos los puestos, de forma
//  que con N jugadores, en N rondas todos han sido de todo. Todas las
//  rondas son igual de difíciles (el villano tiene todas las cartas desde
//  el principio), así el primer villano tiene las mismas opciones que el
//  último. En cada ronda la tripulación tiene que aguantar X oleadas.
//
//  PUNTOS POR PUESTO: cada cosa que haces suma puntos al puesto que
//  ocupas en ese momento. Al final: el mejor villano, el mejor piloto…
//  (si uno es el mejor en varios puestos, se los lleva todos).
//
//  Sin villano (o jugando solo) se juega como antes: oleadas automáticas.
// ============================================================

const { MEJORAS, MEJORAS_V, extraNave } = require('./nave-extra');
const ANCHO = 2400;
const ALTO = 1600;
const RADIO_NAVE = 46;
const DISTANCIA_MINIMA = 350;   // (normal) el villano no puede soltar nada tan cerca de una nave; cambia con la dificultad

// Puestos según cuántos tripulantes tiene una nave
const TABLA_PUESTOS = {
  1: [['todo']],
  2: [['piloto', 'escudos'], ['radar', 'artillero']],
  3: [['piloto', 'escudos'], ['radar'], ['artillero']],
  4: [['piloto'], ['radar'], ['artillero'], ['escudos']],
  5: [['piloto'], ['radar'], ['artillero'], ['escudos'], ['ingeniero']],
  6: [['piloto'], ['radar'], ['artillero'], ['escudos'], ['ingeniero'], ['artillero2']],
};
const SISTEMAS = ['motor', 'armas', 'escudos', 'radar'];
const DIRS = ['arriba', 'abajo', 'izquierda', 'derecha'];
const SIMBOLOS = ['b', 'c', 'd'];   // botones de la recarga del artillero

// ---------- cartas del villano ----------
//  coste: energía · recarga: segundos · desde: oleada en la que se desbloquea
const CARTAS = [
  { id: 'meteorito', nombre: 'Meteorito', coste: 1, recarga: 0.7, desde: 1 },
  { id: 'caza', nombre: 'Caza', coste: 3, recarga: 4, desde: 1 },
  { id: 'kamikaze', nombre: 'Kamikaze', coste: 2, recarga: 3, desde: 2 },
  { id: 'lluvia', nombre: 'Lluvia', coste: 4, recarga: 9, desde: 2 },
  { id: 'mina', nombre: 'Mina', coste: 2, recarga: 2.5, desde: 3 },
  { id: 'emp', nombre: 'Pulso EMP', coste: 5, recarga: 15, desde: 3, aNave: true },
  { id: 'niebla', nombre: 'Niebla', coste: 3, recarga: 12, desde: 4, libre: true },
  { id: 'torreta', nombre: 'Torreta', coste: 4, recarga: 9, desde: 4 },
  { id: 'hackeo', nombre: 'Hackeo', coste: 4, recarga: 16, desde: 5, aNave: true },
  { id: 'agujero', nombre: 'Agujero negro', coste: 6, recarga: 22, desde: 5 },
  { id: 'jefe', nombre: 'JEFE', coste: 10, recarga: 60, desde: 5 },
];
const CARTA = Object.fromEntries(CARTAS.map((c) => [c.id, c]));

// 5 niveles. Cada número multiplica algo:
//  dano = daño que recibe la nave · vel = velocidad de enemigos y balas · vida = vida de los enemigos
//  energia = recarga de energía del villano · espera = tiempo de espera de sus cartas
//  cerca = distancia mínima a la nave para lanzar · enemigos = cuántos enemigos puede tener a la vez
//  emp = segundos entre EMP · apagado = segundos que se apaga el radar si falla · pregunta = segundos para contestar
const DIFICULTAD = {
  facil:     { dano: 0.6, vel: 0.8,  vida: 0.8, energia: 0.75, espera: 1.3,  cerca: 450, enemigos: 2, emp: 22, apagado: 3, pregunta: 9 },
  normal:    { dano: 1,   vel: 1,    vida: 1,   energia: 1,    espera: 1,    cerca: 350, enemigos: 3, emp: 15, apagado: 4, pregunta: 7 },
  dificil:   { dano: 1.3, vel: 1.12, vida: 1.2, energia: 1.2,  espera: 0.85, cerca: 300, enemigos: 4, emp: 12, apagado: 5, pregunta: 6 },
  muyDificil:{ dano: 1.6, vel: 1.25, vida: 1.4, energia: 1.45, espera: 0.7,  cerca: 260, enemigos: 5, emp: 10, apagado: 6, pregunta: 5 },
  // Hardcore: pensado para que casi nunca gane la tripulación. Solo para valientes.
  hardcore:  { dano: 2.1, vel: 1.4,  vida: 1.7, energia: 1.8,  espera: 0.55, cerca: 220, enemigos: 7, emp: 8,  apagado: 7, pregunta: 4 },
};

const info = {
  id: 'nave',
  nombre: 'La Nave a Ciegas',
  minJugadores: 1,
  // Los 4 botones cambian de nombre (o se esconden) según tu puesto
  botones: [
    { id: 'a', texto: 'A' }, { id: 'b', texto: 'B' }, { id: 'c', texto: 'C' }, { id: 'd', texto: 'D' },
  ],
  ajustes: [
    { clave: 'villano', nombre: 'Villano (2 o más jugadores)', tipo: 'interruptor', defecto: true },
    { clave: 'rondas', nombre: 'Rondas (con villano)', tipo: 'opciones', defecto: 'todas',
      opciones: [{ v: 'todas', t: 'Una por jugador (todos son de todo)' }, { v: 1, t: '1 ronda' }, { v: 3, t: '3 rondas' }] },
    { clave: 'oleadas', nombre: 'Oleadas que hay que aguantar (por ronda)', tipo: 'opciones', defecto: 3,
      opciones: [{ v: 2, t: '2' }, { v: 3, t: '3' }, { v: 4, t: '4' }, { v: 6, t: '6' }] },
    { clave: 'dificultad', nombre: 'Dificultad', tipo: 'opciones', defecto: 'normal',
      opciones: [{ v: 'facil', t: 'Fácil' }, { v: 'normal', t: 'Normal' }, { v: 'dificil', t: 'Difícil' },
                 { v: 'muyDificil', t: 'Muy difícil' }, { v: 'hardcore', t: '💀 Hardcore' }] },
    { clave: 'mejoras', nombre: 'Mejoras entre oleadas', tipo: 'interruptor', defecto: true },
    { clave: 'jefeFinal', nombre: 'Jefe final en la última oleada', tipo: 'interruptor', defecto: true },
  ],
  tipo: 'juntos',
  pistaGrupos: 'Una sola tripulación: ganáis o perdéis todos juntos',
  equipos() { return []; },
};

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = (l) => l[Math.floor(Math.random() * l.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function normalizarAng(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function barajar(l) { const c = [...l]; for (let i = c.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [c[i], c[k]] = [c[k], c[i]]; } return c; }

const nuevasStats = () => ({ bajas: 0, bloqueos: 0, reparaciones: 0, choques: 0, disparos: 0, paradas: 0, preguntas: 0, capsulas: 0, cartas: 0, dano: 0 });

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.dif = DIFICULTAD[ajustes.dificultad] || DIFICULTAD.normal;
    this.eventos = [];
    this.siguienteId = 1;
    this.jugadores = new Map(jugadores.map((j) => [j.id, { id: j.id, nombre: j.nombre, color: j.color,
      entrada: { x: 0, y: 0, a: false, b: false, c: false, d: false }, ant: {}, neutro: true, stats: nuevasStats() }]));

    // ---- rondas ----
    this.conVillano = !!ajustes.villano && jugadores.length >= 2;
    this.orden = barajar([...this.jugadores.keys()]);      // orden fijo para rotar
    this.totalRondas = this.conVillano ? (ajustes.rondas === 'todas' ? this.orden.length : Number(ajustes.rondas) || 1) : 1;
    this.ronda = 0;
    this.historialRondas = [];   // [{ronda, villano, gano, oleada}]
    this.puntos = {};            // id -> { villano: n, piloto: n, ... }
    this.villano = null;
    this.naves = [];

    this.asteroides = [];
    this.enemigos = [];
    this.balas = [];
    this.capsulas = [];
    this.zonas = [];          // niebla y agujeros negros
    this.jefe = null;
    this.oleada = 0;
    this.fase = 'cuenta';     // 'cuenta' | 'combate' | 'despejado' | 'explosion' | 'victoria' | 'fin'
    this.tFase = 0;
    this.tiempo = 0;
    this.tBase = 4;           // siguiente meteorito automático
    this.tCapsula = 12;       // siguiente cápsula
    this.ganador = null;      // de la ronda actual: 'villano' | 'tripulacion' | null
    this.iniciarRonda();
  }

  // ============================================================
  //  Rondas y rotación de puestos
  // ============================================================
  // Reparto de una ronda: el villano y, después, la tripulación en orden.
  // Al desplazar el orden una posición cada ronda, cada jugador pasa por
  // todas las posiciones (villano, y cada uno de los puestos).
  repartoDeRonda(r) {
    const ids = this.orden.filter((id) => this.jugadores.has(id));
    const n = ids.length;
    if (!n) return { villano: null, tripulacion: [] };
    const giro = ids.map((_, i) => ids[(i + r) % n]);
    if (!this.conVillano) return { villano: null, tripulacion: giro };
    return { villano: giro[0], tripulacion: giro.slice(1) };
  }

  iniciarRonda() {
    const { villano, tripulacion } = this.repartoDeRonda(this.ronda);
    this.villano = villano ? {
      id: villano, x: ANCHO / 2, y: ALTO / 2, energia: 6, carta: 0,
      recargas: Object.fromEntries(CARTAS.map((c) => [c.id, 0])),
      aviso: null, avisoT: 0, empHace: 99, jefeUsado: false,
    } : null;
    const numNaves = tripulacion.length > 6 ? 2 : 1;
    this.naves = [];
    for (let k = 0; k < numNaves; k++) this.naves.push(this.crearNave(k, tripulacion.filter((_, i) => i % numNaves === k), numNaves));
    for (const nv of this.naves) this.asignarPuestos(nv);
    this.asteroides = []; this.enemigos = []; this.balas = []; this.capsulas = []; this.zonas = []; this.jefe = null;
    this.oleada = 0; this.mejoras = {}; this.mejorasV = {}; this.jefePuesto = false; this.dif = DIFICULTAD[this.ajustes.dificultad] || this.dif;
    this.ganador = null;
    this.eventos.push({ t: 'ronda', r: this.ronda + 1, total: this.totalRondas, villano: villano });
    this.siguienteOleada();
  }

  // ---- puntos por puesto ----
  sumar(id, puesto, pts) {
    if (!id || !pts || puesto === 'todo' || puesto === 'espectador') return;
    if (puesto === 'artillero2') puesto = 'artillero';
    this.puntos[id] = this.puntos[id] || {};
    this.puntos[id][puesto] = (this.puntos[id][puesto] || 0) + pts;
  }

  // suma a quien tenga ese puesto en esa nave
  sumarPuesto(nave, puesto, pts) {
    for (const [id, p] of Object.entries(nave.puestos)) if (p.includes(puesto)) this.sumar(id, puesto, pts);
  }

  // segundos de ronda que le quedaban (para premiar al villano que destruye la nave rápido)
  tiempoSobrante() {
    const dur = this.duracionOleada();
    const restantesOleada = this.fase === 'combate' ? Math.max(0, dur - this.tFase) : dur;
    return restantesOleada + Math.max(0, this.ajustes.oleadas - this.oleada) * dur;
  }

  // ============================================================
  //  Naves y puestos
  // ============================================================
  crearNave(n, tripulacion, total) {
    return {
      id: n, tripulacion,
      x: total === 1 ? ANCHO / 2 : ANCHO / 2 + (n ? 220 : -220), y: ALTO / 2,
      vx: 0, vy: 0, ang: -Math.PI / 2,
      casco: 100, viva: true,
      energia: { motor: 2, armas: 2, escudos: 2 },   // 6 puntos en total (0..4 cada uno)
      energiaEscudo: 100,
      escudo: null, escudoHace: 9,                     // escudoHace: segundos desde que se puso (parada perfecta)
      torretas: [{ ang: -Math.PI / 2, recarga: 0, municion: 12, secuencia: null, progreso: 0 },
                 { ang: Math.PI / 2, recarga: 0, municion: 12, secuencia: null, progreso: 0 }],
      averias: [],
      presion: 30,                                     // reactor (lo controla el ingeniero)
      condensador: 0,                                  // fase del anillo de los escudos (0..1)
      bloqueoCondensador: 0,
      radar: { aguja: 0, banda: 0, calidad: 1, apagado: 0, pregunta: null, tPregunta: 10, deriva: 0 },
      hackeo: 0,
      puestos: {},
      golpeHace: 9, bloqueoHace: 9, cara: 'feliz',
    };
  }

  asignarPuestos(nave, desplazar = 0) {
    const m = Math.min(6, nave.tripulacion.length);
    const tabla = TABLA_PUESTOS[m] || [];
    nave.puestos = {};
    nave.tripulacion.forEach((id, i) => {
      nave.puestos[id] = i < tabla.length ? tabla[(i + desplazar) % tabla.length] : ['espectador'];
    });
  }

  // ¿Tiene esta persona este puesto SOLO (sin combinar con otro)? -> entonces tiene "deberes"
  puestoSolo(nave, puesto) {
    return Object.values(nave.puestos).some((p) => p.length === 1 && p[0] === puesto);
  }

  anadirJugador(datos) {
    if (this.jugadores.has(datos.id)) return;
    this.jugadores.set(datos.id, { id: datos.id, nombre: datos.nombre, color: datos.color,
      entrada: { x: 0, y: 0 }, ant: {}, neutro: true, stats: nuevasStats() });
    this.orden.push(datos.id);   // en las próximas rondas también rotará
    // entra en la nave con menos gente y tendrá puesto en la siguiente oleada
    const nave = [...this.naves].sort((a, b) => a.tripulacion.length - b.tripulacion.length)[0];
    nave.tripulacion.push(datos.id);
    nave.puestos[datos.id] = ['espectador'];
  }

  quitarJugador(id) {
    this.jugadores.delete(id);
    if (this.villano && this.villano.id === id) { this.villano = null; this.eventos.push({ t: 'sinVillano' }); }
    for (const n of this.naves) {
      if (!n.tripulacion.includes(id)) continue;
      n.tripulacion = n.tripulacion.filter((x) => x !== id);
      this.asignarPuestos(n);
    }
  }

  entrada(id, e) {
    const j = this.jugadores.get(id);
    if (j) j.entrada = e;
  }

  // ============================================================
  //  Oleadas
  // ============================================================
  // Con villano, todas las oleadas duran lo mismo y son igual de difíciles (rondas justas)
  // (para hacer pruebas rápidas se puede arrancar el servidor con NAVE_OLEADA_SEG=5)
  // Cuánto queda de la oleada: con villano, el tiempo; sin villano, los enemigos que quedan
  queQuedaDeOleada() {
    if (this.fase !== 'combate') return this.fase === 'cuenta' ? 1 : 0;
    if (this.villano) return Math.round(Math.max(0, 1 - this.tFase / this.duracionOleada()) * 100) / 100;
    const quedan = this.asteroides.length + this.enemigos.length + (this.jefe ? 3 : 0);
    this.maxQuedan = Math.max(this.maxQuedan || 0, quedan);
    return this.maxQuedan ? Math.round((quedan / this.maxQuedan) * 100) / 100 : 0;
  }

  duracionOleada() { return this.conVillano ? Number(process.env.NAVE_OLEADA_SEG) || 45 : 40 + this.oleada * 5; }

  siguienteOleada() {
    this.oleada++;
    this.fase = 'cuenta';
    this.tFase = 0;
    // los que llegaron tarde ya tienen puesto en esta oleada
    for (const n of this.naves) if (Object.values(n.puestos).some((p) => p.includes('espectador'))) this.asignarPuestos(n);
    for (const n of this.naves) {
      if (!n.viva) { n.viva = true; n.casco = 50; n.averias = []; n.vx = 0; n.vy = 0; }
    }
    if (this.villano) this.villano.energia = Math.min(10, this.villano.energia + 3);
    this.eventos.push({ t: 'oleada', n: this.oleada, jefe: !this.villano && this.oleada % 5 === 0 });
  }

  // Sin villano: la oleada aparece de golpe (como antes)
  generarOleadaAutomatica() {
    const n = this.oleada;
    const jefe = n % 5 === 0;
    const numAst = jefe ? 2 : Math.min(3 + n, 11);
    for (let i = 0; i < numAst; i++) this.crearAsteroide(null, null, elegir(n > 2 ? [3, 3, 2] : [3, 2, 2]));
    if (jefe) { this.crearJefe(ANCHO / 2, 260); return; }
    for (let i = 0; i < Math.floor((n + 1) / 2); i++) this.crearEnemigo('caza');
    for (let i = 0; i < Math.floor(n / 2); i++) this.crearEnemigo('kamikaze');
    if (n >= 4) for (let i = 0; i < Math.floor((n - 2) / 2); i++) this.crearEnemigo('torreta');
  }

  puntoBorde(margen = 80) {
    for (let k = 0; k < 20; k++) {
      const lado = Math.floor(Math.random() * 4);
      const p = lado === 0 ? { x: azar(0, ANCHO), y: margen } : lado === 1 ? { x: azar(0, ANCHO), y: ALTO - margen }
        : lado === 2 ? { x: margen, y: azar(0, ALTO) } : { x: ANCHO - margen, y: azar(0, ALTO) };
      if (this.naves.every((nv) => dist(nv, p) > 500)) return p;
    }
    return { x: margen, y: margen };
  }

  crearAsteroide(x, y, tam, haciaNave = false) {
    const p = x === null ? this.puntoBorde(100) : { x, y };
    const radios = { 1: 26, 2: 44, 3: 70 };
    let ang = azar(0, Math.PI * 2);
    let vel = azar(40, 110) * this.dif.vel * (4 - tam) * 0.6;
    if (haciaNave) {
      const n = this.naveMasCercana(p);
      if (n) { ang = Math.atan2(n.y - p.y, n.x - p.x) + azar(-0.15, 0.15); vel = azar(140, 190) * this.dif.vel; }
    }
    this.asteroides.push({ id: this.siguienteId++, x: p.x, y: p.y, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel,
      r: radios[tam], tam, vida: tam === 3 ? 4 : tam === 2 ? 2 : 1, rot: azar(0, 6), vrot: azar(-1, 1),
      forma: Array.from({ length: 9 }, () => r2(azar(0.75, 1.15))) });
  }

  crearEnemigo(tipo, x, y) {
    const p = x === undefined ? this.puntoBorde() : { x, y };
    const vida = { caza: 3, kamikaze: 2, torreta: 5, mina: 1 }[tipo];
    this.enemigos.push({ id: this.siguienteId++, tipo, x: p.x, y: p.y, vx: 0, vy: 0, ang: 0,
      vida: Math.ceil(vida * this.dif.vida), recarga: azar(1, 3), golpeHace: 9, lado: Math.random() < 0.5 ? 1 : -1 });
  }

  crearJefe(x, y) {
    const vida = Math.round(60 * Math.max(1, this.oleada / 5) * this.dif.vida);
    this.jefe = { x, y, x0: x, y0: y, vida, vidaMax: vida, t: 0, giro: 0, recarga: 0, recargaHijos: 4, golpeHace: 9 };
    this.prepararJefe(this.jefe); this.eventos.push({ t: 'jefe', n: this.jefe.nombre, tp: this.jefe.tipo });
  }

  disparar(x, y, ang, vel, de, dano, radio = 7) {
    const b = { id: this.siguienteId++, x, y, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel, de, dano, r: radio, vida: 3 };
    this.balas.push(b);
    return b;
  }

  naveMasCercana(p) {
    let mejor = null, d = Infinity;
    for (const n of this.naves) { if (!n.viva) continue; const dd = dist(n, p); if (dd < d) { d = dd; mejor = n; } }
    return mejor;
  }

  // ============================================================
  //  EL VILLANO
  // ============================================================
  // Con villano están todas desde el principio (todas las rondas igual de difíciles)
  cartasDisponibles() { return CARTAS; }

  controlarVillano(dt) {
    const V = this.villano;
    if (!V) return;
    const j = this.jugadores.get(V.id);
    if (!j) return;
    const e = j.entrada;
    const pulsa = (b) => e[b] && !j.ant[b];
    // mirilla: rápida para que haya que ser ágil
    V.x = Math.max(30, Math.min(ANCHO - 30, V.x + e.x * 1500 * dt));
    V.y = Math.max(30, Math.min(ALTO - 30, V.y + e.y * 1500 * dt));
    const lista = this.cartasDisponibles();
    V.carta = Math.min(V.carta, lista.length - 1);
    if (pulsa('b')) V.carta = (V.carta - 1 + lista.length) % lista.length;
    if (pulsa('c')) V.carta = (V.carta + 1) % lista.length;
    if (pulsa('a') && this.fase === 'combate') this.lanzarCarta(lista[V.carta]);
    j.ant = { a: e.a, b: e.b, c: e.c, d: e.d };
    // energía: se recarga sola (más rápido en oleadas avanzadas), máximo 10
    V.energia = Math.min(10, V.energia + 0.7 * this.dif.energia * dt);
    for (const k of Object.keys(V.recargas)) V.recargas[k] = Math.max(0, V.recargas[k] - dt);
    V.empHace += dt;
    if (V.avisoT > 0) V.avisoT -= dt; else V.aviso = null;
  }

  avisarVillano(txt) { this.villano.aviso = txt; this.villano.avisoT = 1.8; this.eventos.push({ t: 'noPuedes' }); }

  // Reglas para que la tripulación tenga tiempo de reaccionar y de arreglar cosas
  porQueNoPuede(c) {
    const V = this.villano;
    const coste = Math.max(1, c.coste - (this.mejorasV?.barato ? 1 : 0)); if (V.energia < coste) return `Te falta energía (${coste})`;
    if (V.recargas[c.id] > 0) return `${c.nombre}: recargando ${Math.ceil(V.recargas[c.id])} s`;
    const nave = this.naveMasCercana(V);
    if (!nave) return 'No hay nave';
    if (!c.aNave && !c.libre && this.naves.some((n) => n.viva && dist(n, V) < this.dif.cerca)) return '¡Demasiado cerca de la nave! Que lo vean venir';
    const enemigos = this.enemigos.filter((e) => e.tipo !== 'mina').length;
    if (['caza', 'kamikaze', 'torreta'].includes(c.id) && enemigos >= this.dif.enemigos + this.oleada) return 'Demasiados enemigos a la vez';
    if (c.id === 'mina' && this.enemigos.filter((e) => e.tipo === 'mina').length >= 6) return 'Máximo 6 minas';
    if (['meteorito', 'lluvia'].includes(c.id) && this.asteroides.length >= 16) return 'Demasiados meteoritos a la vez';
    if (c.id === 'emp') {
      if (nave.averias.length >= 2) return 'La nave ya tiene 2 averías: dales tiempo';
      if (V.empHace < this.dif.emp) return 'Espera a que arreglen lo anterior';
    }
    if (c.id === 'hackeo' && nave.hackeo > 0) return 'Ya está hackeada';
    if (c.id === 'jefe') {
      if (this.jefe) return 'Ya hay un jefe';
      if (this.villano.jefeUsado) return 'Solo un jefe por ronda';
      if (this.oleada < 2) return 'El jefe, a partir de la oleada 2';
    }
    if (c.id === 'agujero' && this.zonas.some((z) => z.tipo === 'agujero')) return 'Ya hay un agujero negro';
    return null;
  }

  lanzarCarta(c) {
    const V = this.villano;
    const motivo = this.porQueNoPuede(c);
    if (motivo) { this.avisarVillano(motivo); return; }
    V.energia -= Math.max(1, c.coste - (this.mejorasV?.barato ? 1 : 0));
    V.recargas[c.id] = c.recarga * this.dif.espera;
    const j = this.jugadores.get(V.id);
    if (j) j.stats.cartas++;
    const nave = this.naveMasCercana(V);
    switch (c.id) {
      case 'meteorito': this.crearAsteroide(V.x, V.y, 2, true); if (this.mejorasV?.bis) this.crearAsteroide(Math.max(40, Math.min(ANCHO - 40, V.x + azar(-90, 90))), Math.max(40, Math.min(ALTO - 40, V.y + azar(-90, 90))), 2, true); break;
      case 'lluvia': for (let k = 0; k < 6; k++) this.crearAsteroide(V.x + azar(-80, 80), V.y + azar(-80, 80), 1, true); break;
      case 'caza': case 'kamikaze': case 'torreta': case 'mina': this.crearEnemigo(c.id, V.x, V.y); break;
      case 'emp': this.romper(nave, elegir(SISTEMAS.filter((s) => !this.averiado(nave, s)))); V.empHace = 0; break;
      case 'hackeo': nave.hackeo = 5; break;
      case 'niebla': this.zonas.push({ id: this.siguienteId++, tipo: 'niebla', x: V.x, y: V.y, r: 380, hasta: 12 }); break;
      case 'agujero': this.zonas.push({ id: this.siguienteId++, tipo: 'agujero', x: V.x, y: V.y, r: 650, hasta: 7 }); break;
      case 'jefe': this.crearJefe(V.x, V.y); V.jefeUsado = true; break;
      default: break;
    }
    this.eventos.push({ t: 'carta', c: c.id, nombre: c.nombre, x: r1(V.x), y: r1(V.y) });
  }

  // ============================================================
  //  Daño, escudos y averías
  // ============================================================
  ladoDe(nave, x, y) {
    const local = normalizarAng(Math.atan2(y - nave.y, x - nave.x) - nave.ang);
    const g = Math.abs(local) * 180 / Math.PI;
    if (g <= 45) return 'delante';
    if (g >= 135) return 'detras';
    return local < 0 ? 'izq' : 'der';
  }

  jugadorConPuesto(nave, ...puestos) {
    const id = Object.keys(nave.puestos).find((k) => puestos.some((p) => nave.puestos[k].includes(p)));
    return id ? this.jugadores.get(id) : null;
  }

  // Devuelve true si el escudo lo ha parado
  danar(nave, dano, x, y, causa, objeto = null) {
    if (!nave.viva) return false;
    const lado = this.ladoDe(nave, x, y);
    const protegido = nave.escudo && (nave.escudo === 'todo' || nave.escudo === lado) && !this.averiado(nave, 'escudos');
    if (protegido) {
      const perfecta = nave.escudoHace < 0.3;   // ¡puesto justo a tiempo!
      nave.energiaEscudo = Math.max(0, nave.energiaEscudo - dano * (perfecta ? 0 : 0.6));
      nave.bloqueoHace = 0;
      const esc = this.jugadorConPuesto(nave, 'escudos', 'todo');
      if (esc) { esc.stats.bloqueos++; if (perfecta) esc.stats.paradas++; }
      this.sumarPuesto(nave, 'escudos', perfecta ? 25 : 8);
      if (perfecta && objeto && objeto.vx !== undefined && causa === 'bala') {
        // la bala sale rebotada y ahora es NUESTRA
        const b = this.disparar(objeto.x, objeto.y, Math.atan2(-objeto.vy, -objeto.vx), 900, 'nave', 2, 8);
        b.autor = esc ? esc.id : null;
        b.puesto = 'escudos';
      }
      this.eventos.push({ t: perfecta ? 'parada' : 'bloqueo', nave: nave.id, lado, x: r1(x), y: r1(y) });
      return true;
    }
    const d = dano * this.dif.dano * (this.mejoras.blindaje ? 0.7 : 1);
    nave.casco = Math.max(0, nave.casco - d);
    nave.golpeHace = 0;
    if (this.villano) { const vj = this.jugadores.get(this.villano.id); if (vj) vj.stats.dano += d; this.sumar(this.villano.id, 'villano', d * 0.6); }
    if (causa === 'asteroide') { const p = this.jugadorConPuesto(nave, 'piloto', 'todo'); if (p) p.stats.choques++; this.sumarPuesto(nave, 'piloto', -15); }
    this.eventos.push({ t: 'golpe', nave: nave.id, lado, x: r1(x), y: r1(y), d: Math.round(d) });
    if (Math.random() < 0.18 && nave.averias.length < 2) {
      const libres = SISTEMAS.filter((s) => !this.averiado(nave, s));
      if (libres.length) this.romper(nave, elegir(libres));
    }
    if (nave.casco <= 0) {
      nave.viva = false;
      nave.escudo = null;
      // el villano que destruye la nave rápido gana más puntos
      if (this.villano) this.sumar(this.villano.id, 'villano', 80 + Math.round(this.tiempoSobrante() * 0.7));
      this.eventos.push({ t: 'boom', nave: nave.id, x: r1(nave.x), y: r1(nave.y) });
    }
    return false;
  }

  romper(nave, sistema) {
    if (!nave || !sistema || this.averiado(nave, sistema)) return;
    const hayIngeniero = Object.values(nave.puestos).some((p) => p.includes('ingeniero'));
    nave.averias.push({ sistema, secuencia: Array.from({ length: 4 }, () => elegir(DIRS)), progreso: 0,
      auto: hayIngeniero ? null : 8 });   // sin ingeniero se arregla sola en 8 s
    this.eventos.push({ t: 'averia', nave: nave.id, sistema });
  }

  averiado(nave, sistema) { return nave.averias.some((a) => a.sistema === sistema); }

  // ============================================================
  //  Un paso (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.tiempo += dt;
    this.tFase += dt;
    if (this.fase === 'fin') return;
    if (this.fase === 'explosion' || this.fase === 'victoria') {
      if (this.tFase > 3.5) this.terminarRonda();
      this.moverTodo(dt);
      return;
    }
    if (this.fase === 'entreRondas') {
      if (this.tFase > 9) { this.ronda++; this.iniciarRonda(); }
      return;
    }
    if (this.fase === 'cuenta' && this.tFase >= 3) {
      this.fase = 'combate'; this.tFase = 0;
      this.maxQuedan = 0;
      if (!this.villano) this.generarOleadaAutomatica();
    }
    if (this.fase === 'despejado' && this.tFase >= 2.6) { if (this.ajustes.mejoras === false || !this.abrirMejoras()) this.siguienteOleada(); }
    if (this.fase === 'mejoras') { this.pasoMejoras(); this.moverTodo(dt); return; }
    // la última oleada termina siempre con un jefe final
    if (this.fase === 'combate' && this.villano && this.ajustes.jefeFinal !== false && this.oleada >= this.ajustes.oleadas && !this.jefe && !this.jefePuesto && this.tFase > this.duracionOleada() * 0.3) { this.jefePuesto = true; const n = this.naves.find((q) => q.viva), x = n && n.x > ANCHO / 2 ? 400 : ANCHO - 400; this.crearJefe(x, ALTO * 0.35); this.jefe.vida = this.jefe.vidaMax = Math.round(this.jefe.vidaMax * 0.6); }

    this.controlarVillano(dt);
    for (const nave of this.naves) this.controlarNave(nave, dt);
    if (this.fase === 'combate') this.baseAutomatica(dt);
    this.moverTodo(dt);
    this.colisiones();

    // ¿se acaba la oleada?
    if (this.fase === 'combate') {
      const acabada = this.villano
        ? this.tFase >= this.duracionOleada()
        : this.asteroides.length === 0 && this.enemigos.length === 0 && !this.jefe;
      if (acabada) {
        const meta = this.conVillano ? this.ajustes.oleadas : 0;
        if (meta && this.oleada >= meta) {
          this.fase = 'victoria'; this.tFase = 0; this.ganador = 'tripulacion';
          for (const n of this.naves) if (n.viva) for (const [id, ps] of Object.entries(n.puestos)) for (const p of ps) this.sumar(id, p, 40);
          this.eventos.push({ t: 'victoria' });
          return;
        }
        this.fase = 'despejado';
        this.tFase = 0;
        // al acabar la oleada se limpia el mapa y se repara un poco la nave
        if (this.villano) { this.enemigos = []; this.asteroides = []; this.balas = []; this.zonas = []; this.jefe = null; }
        for (const n of this.naves) if (n.viva) n.casco = Math.min(100, n.casco + 15);
        // cada oleada aguantada: puntos para toda la tripulación (a cada uno en su puesto)
        for (const n of this.naves) if (n.viva) for (const [id, ps] of Object.entries(n.puestos)) for (const p of ps) this.sumar(id, p, 20);
        this.eventos.push({ t: 'despejado', n: this.oleada });
      }
    }
    if (this.naves.every((n) => !n.viva) && this.fase !== 'explosion') {
      this.fase = 'explosion';
      this.tFase = 0;
      this.ganador = this.villano ? 'villano' : null;
      this.eventos.push({ t: 'gameover', n: this.oleada });
    }
  }

  terminarRonda() {
    this.historialRondas.push({ ronda: this.ronda + 1, villano: this.villano ? this.villano.id : null,
      gano: this.ganador, oleada: this.oleada });
    if (this.ronda + 1 >= this.totalRondas || !this.conVillano) { this.fase = 'fin'; return; }
    this.fase = 'entreRondas';
    this.tFase = 0;
    this.eventos.push({ t: 'finRonda', gano: this.ganador });
  }

  // La "base automática" flojita: algún meteorito y cápsulas de vez en cuando
  baseAutomatica(dt) {
    if (this.villano) {
      this.tBase -= dt;
      if (this.tBase <= 0) { this.tBase = azar(5, 8); if (this.asteroides.length < 8) this.crearAsteroide(null, null, elegir([2, 3])); }
    }
    this.tCapsula -= dt;
    if (this.tCapsula <= 0) {
      this.tCapsula = azar(13, 18);
      if (this.capsulas.length < 2) {
        const p = { x: azar(200, ANCHO - 200), y: azar(200, ALTO - 200) };
        if (this.naves.every((n) => dist(n, p) > 500)) this.capsulas.push({ id: this.siguienteId++, ...p, tipo: elegir(['casco', 'energia']), vida: 25 });
      }
    }
  }

  controlarNave(nave, dt) {
    const factor = (p) => 0.6 + 0.2 * p;   // 0 puntos = 60 %, 2 = 100 %, 4 = 140 %
    nave.hackeo = Math.max(0, nave.hackeo - dt);
    if (!nave.viva) return;
    let escudoPedido = null;
    let ventilando = false;
    const escudosConDeberes = this.puestoSolo(nave, 'escudos');
    const radarConDeberes = this.puestoSolo(nave, 'radar');

    for (const [id, puestos] of Object.entries(nave.puestos)) {
      const j = this.jugadores.get(id);
      if (!j) continue;
      const e = j.entrada;
      const pulsa = (b) => e[b] && !j.ant[b];
      const fuerza = Math.hypot(e.x, e.y);

      for (const p of puestos) {
        if (p === 'piloto' && this.fase === 'combate') this.sumar(id, 'piloto', dt);   // 1 punto por segundo vivo
        if (p === 'ingeniero' && this.fase === 'combate' && nave.presion < 80) this.sumar(id, 'ingeniero', dt * 0.5);
        if (p === 'piloto' || p === 'todo') {
          let max = 330 * factor(nave.energia.motor) * (this.mejoras.motor ? 1.25 : 1);
          if (this.averiado(nave, 'motor')) max *= 0.4;
          if (ventilando) max *= 0.6;
          const inv = nave.hackeo > 0 ? -1 : 1;   // hackeo del villano: ¡controles al revés!
          if (fuerza > 0.15) {
            nave.vx += e.x * inv * 900 * dt; nave.vy += e.y * inv * 900 * dt;
            const objetivo = Math.atan2(e.y * inv, e.x * inv);
            nave.ang += normalizarAng(objetivo - nave.ang) * Math.min(1, dt * 5);
          }
          const v = Math.hypot(nave.vx, nave.vy);
          if (v > max) { nave.vx *= max / v; nave.vy *= max / v; }
        }
        if (p === 'artillero' || p === 'artillero2' || p === 'todo') {
          const k = p === 'artillero2' ? 1 : 0;
          const t = nave.torretas[k];
          if (p === 'todo') {
            const objetivo = this.peligroMasCercano(nave);
            if (objetivo) t.ang = Math.atan2(objetivo.y - nave.y, objetivo.x - nave.x);
            if (e.a) this.dispararTorreta(nave, t, j, factor, false);
          } else {
            if (fuerza > 0.3) {
              let ang = Math.atan2(e.y, e.x);
              if (k === 1) {
                // la torreta trasera solo cubre la parte de atrás de la nave (±80º)
                const rel = normalizarAng(ang - (nave.ang + Math.PI));
                ang = nave.ang + Math.PI + Math.max(-1.4, Math.min(1.4, rel));
              }
              t.ang = ang;
            }
            if (t.secuencia) this.recargarTorreta(nave, t, j, pulsa);
            else if (e.a) this.dispararTorreta(nave, t, j, factor, true);
          }
        }
        if (p === 'escudos') {
          if (puestos.includes('piloto')) {
            escudoPedido = e.a ? 'delante' : e.b ? 'detras' : e.c ? 'izq' : e.d ? 'der' : escudoPedido;
          } else {
            if (fuerza > 0.4) escudoPedido = Math.abs(e.y) > Math.abs(e.x) ? (e.y < 0 ? 'delante' : 'detras') : (e.x < 0 ? 'izq' : 'der');
            if (pulsa('a')) this.cargarCondensador(nave, j);
          }
        }
        if (p === 'todo' && e.b) escudoPedido = 'todo';
        if (p === 'ingeniero') {
          if (pulsa('a')) this.moverEnergia(nave, 'motor');
          if (pulsa('b')) this.moverEnergia(nave, 'armas');
          if (pulsa('c')) this.moverEnergia(nave, 'escudos');
          if (e.d) ventilando = true;
          this.reparar(nave, j, e);
        }
        if (p === 'radar') {
          if (radarConDeberes) {
            // sintonizar: el joystick empuja la aguja
            nave.radar.aguja = Math.max(-1, Math.min(1, nave.radar.aguja + e.x * 1.6 * dt));
            const q = nave.radar.pregunta;
            if (q) for (const [b, k] of [['a', 0], ['b', 1], ['c', 2]]) if (pulsa(b)) this.responder(nave, j, k);
            if (pulsa('d')) this.eventos.push({ t: 'alerta', nave: nave.id, de: j.nombre });
          } else if (!puestos.includes('artillero') && pulsa('a')) this.eventos.push({ t: 'alerta', nave: nave.id, de: j.nombre });
          if (!radarConDeberes && this.fase === 'combate') this.sumar(id, 'radar', dt);
        }
      }
      j.ant = { a: e.a, b: e.b, c: e.c, d: e.d };
    }

    // ---- escudo ----
    if (escudoPedido !== nave.escudo) nave.escudoHace = 0; else nave.escudoHace += dt;
    const gasto = (escudoPedido === 'todo' ? 35 : 16) * (this.mejoras.bateria ? 0.5 : 1);
    if (escudoPedido && nave.energiaEscudo > 3 && !this.averiado(nave, 'escudos')) {
      if (nave.escudo !== escudoPedido) nave.escudoHace = 0;
      nave.escudo = escudoPedido;
      nave.energiaEscudo = Math.max(0, nave.energiaEscudo - gasto * dt);
    } else {
      nave.escudo = null;
      // con un jugador dedicado a los escudos, NO se recarga sola (la carga él con el condensador)
      const regen = escudosConDeberes ? 1.5 : 9 * factor(nave.energia.escudos);
      nave.energiaEscudo = Math.min(100, nave.energiaEscudo + regen * dt);
    }
    nave.condensador = (nave.condensador + dt / 1.2) % 1;
    nave.bloqueoCondensador = Math.max(0, nave.bloqueoCondensador - dt);

    // ---- reactor (solo si hay ingeniero) ----
    if (Object.values(nave.puestos).some((p) => p.includes('ingeniero'))) {
      if (ventilando) nave.presion = Math.max(0, nave.presion - 30 * dt);
      else nave.presion += (2.2 + nave.energia.motor * 0.6 + nave.energia.armas * 0.4) * dt;
      if (nave.presion >= 100) {
        nave.presion = 55;
        this.sumarPuesto(nave, 'ingeniero', -30);
        this.eventos.push({ t: 'reactor', nave: nave.id });
        this.romper(nave, elegir(SISTEMAS.filter((s) => !this.averiado(nave, s))));
      }
    }
    nave.ventilando = ventilando;

    // ---- radar: deberes ----
    if (radarConDeberes) this.actualizarRadar(nave, dt);
    else { nave.radar.calidad = 1; nave.radar.apagado = 0; nave.radar.pregunta = null; }

    // averías que se arreglan solas (si no hay ingeniero)
    for (const a of [...nave.averias]) {
      if (a.auto === null) continue;
      a.auto -= dt;
      if (a.auto <= 0) { nave.averias = nave.averias.filter((x) => x !== a); this.eventos.push({ t: 'reparado', nave: nave.id, sistema: a.sistema }); }
    }

    // cápsulas (solo las ven el radar y el villano; las recoge el piloto)
    for (const c of [...this.capsulas]) {
      if (dist(c, nave) < RADIO_NAVE + 35) {
        this.capsulas = this.capsulas.filter((x) => x !== c);
        if (c.tipo === 'casco') nave.casco = Math.min(100, nave.casco + 25); else nave.energiaEscudo = Math.min(100, nave.energiaEscudo + 50);
        const p = this.jugadorConPuesto(nave, 'piloto', 'todo');
        if (p) p.stats.capsulas++;
        this.sumarPuesto(nave, 'piloto', 25);
        this.eventos.push({ t: 'capsula', nave: nave.id, tipo: c.tipo, x: r1(c.x), y: r1(c.y) });
      }
    }

    this.pasoMejorasNave(nave, dt, ANCHO);
    nave.vx *= Math.pow(0.6, dt); nave.vy *= Math.pow(0.6, dt);
    nave.golpeHace += dt; nave.bloqueoHace += dt;
    const peligro = this.peligroMasCercano(nave);
    const cerca = peligro && dist(peligro, nave) < 260;
    nave.cara = nave.golpeHace < 0.6 ? 'dolor' : nave.bloqueoHace < 0.8 || nave.escudo ? 'escudo' : cerca ? 'susto' : 'feliz';
  }

  // ---------- deberes del artillero: cargador y recarga ----------
  dispararTorreta(nave, t, j, factor, conCargador) {
    if (t.recarga > 0 || this.averiado(nave, 'armas')) return;
    t.recarga = 0.3 / factor(nave.energia.armas);
    const x = nave.x + Math.cos(t.ang) * (RADIO_NAVE + 10), y = nave.y + Math.sin(t.ang) * (RADIO_NAVE + 10);
    if (this.mejoras.canones) { const b2 = this.disparar(x - Math.sin(t.ang) * 18, y + Math.cos(t.ang) * 18, t.ang + 0.05, 950, 'nave', (0.7 + 0.15 * nave.energia.armas) * 0.8, 6); b2.autor = j.id; b2.puesto = 'artillero'; }
    const b = this.disparar(x, y, t.ang, 950, 'nave', 0.7 + 0.15 * nave.energia.armas, 6);
    b.autor = j.id;
    b.puesto = 'artillero';
    j.stats.disparos++;
    this.eventos.push({ t: 'pium', nave: nave.id });
    if (conCargador) {
      t.municion--;
      if (t.municion <= 0) {
        t.secuencia = Array.from({ length: 3 + Math.min(2, Math.floor(this.oleada / 3)) }, () => elegir(SIMBOLOS));
        t.progreso = 0;
        this.eventos.push({ t: 'sinBalas', nave: nave.id, id: j.id });
      }
    }
  }

  recargarTorreta(nave, t, j, pulsa) {
    for (const s of SIMBOLOS) {
      if (!t.secuencia) return;
      if (!pulsa(s)) continue;
      if (s === t.secuencia[t.progreso]) {
        t.progreso++;
        if (t.progreso >= t.secuencia.length) { t.secuencia = null; t.municion = this.mejoras.cargador ? 20 : 12; this.eventos.push({ t: 'recargado', nave: nave.id, id: j.id }); }
      } else {
        t.progreso = 0;
        this.eventos.push({ t: 'flechaMal', nave: nave.id, id: j.id });
      }
    }
  }

  // ---------- deberes de los escudos: el condensador ----------
  cargarCondensador(nave, j) {
    if (nave.bloqueoCondensador > 0) return;
    const f = nave.condensador;                    // el anillo está "en su punto" cerca de 0.5
    if (Math.abs(f - 0.5) < 0.12) {
      nave.energiaEscudo = Math.min(100, nave.energiaEscudo + 16);
      this.sumar(j.id, 'escudos', 1);
      this.eventos.push({ t: 'cargaBien', nave: nave.id, id: j.id });
    } else {
      nave.energiaEscudo = Math.max(0, nave.energiaEscudo - 4);
      nave.bloqueoCondensador = 0.5;
      this.eventos.push({ t: 'cargaMal', nave: nave.id, id: j.id });
    }
  }

  // ---------- deberes del radar: sintonía y preguntas ----------
  actualizarRadar(nave, dt) {
    const R = nave.radar;
    R.apagado = Math.max(0, R.apagado - dt);
    // la banda buena se mueve sola, cada vez más rápido
    R.deriva += dt * (0.4 + this.oleada * 0.05);
    R.banda = Math.sin(R.deriva) * 0.65 + Math.sin(R.deriva * 2.3) * 0.2;
    const fuera = Math.abs(R.aguja - R.banda);
    R.calidad = Math.max(0, Math.min(1, R.calidad + (fuera < (this.mejoras.antena ? 0.27 : 0.18) ? 1.5 : -0.9) * dt));
    if (R.calidad > 0.8 && this.fase === 'combate') this.sumarPuesto(nave, 'radar', 2 * dt);
    // preguntas
    if (R.pregunta) {
      R.pregunta.quedan -= dt;
      if (R.pregunta.quedan <= 0) { R.pregunta = null; R.apagado = this.dif.apagado; R.tPregunta = azar(10, 14); this.sumarPuesto(nave, 'radar', -10); this.eventos.push({ t: 'radarMal', nave: nave.id }); }
    } else if (this.fase === 'combate') {
      R.tPregunta -= dt * (this.mejoras.antena ? 0.55 : 1);
      if (R.tPregunta <= 0) R.pregunta = this.crearPregunta(nave);
    }
  }

  crearPregunta(nave) {
    const contar = (f) => this.enemigos.filter(f).length;
    const tipos = [
      () => ({ texto: '¿Cuántos ASTEROIDES ves?', valor: this.asteroides.length }),
      () => ({ texto: '¿Cuántos ENEMIGOS (cazas, kamikazes, torretas) ves?', valor: contar((e) => e.tipo !== 'mina') }),
      () => ({ texto: '¿Cuántas MINAS ves?', valor: contar((e) => e.tipo === 'mina') }),
      () => ({ texto: '¿Cuántas CÁPSULAS hay?', valor: this.capsulas.length }),
    ];
    // pregunta de dirección: ¿dónde está el peligro más cercano?
    const p = this.peligroMasCercano(nave);
    if (p) {
      tipos.push(() => {
        const dx = p.x - nave.x, dy = p.y - nave.y;
        const correcta = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'IZQUIERDA' : 'DERECHA') : (dy < 0 ? 'ARRIBA' : 'ABAJO');
        const otras = barajar(['ARRIBA', 'ABAJO', 'IZQUIERDA', 'DERECHA'].filter((x) => x !== correcta)).slice(0, 2);
        const opciones = barajar([correcta, ...otras]);
        return { texto: '¿Dónde está el peligro MÁS CERCANO a la nave?', opciones, correcta: opciones.indexOf(correcta) };
      });
    }
    const q = elegir(tipos)();
    if (!q.opciones) {
      const v = q.valor;
      const set = new Set([v]);
      while (set.size < 3) set.add(Math.max(0, v + elegir([-2, -1, 1, 2, 3])));
      q.opciones = barajar([...set]).map(String);
      q.correcta = q.opciones.indexOf(String(v));
    }
    return { texto: q.texto, opciones: q.opciones, correcta: q.correcta, quedan: this.dif.pregunta };
  }

  responder(nave, j, k) {
    const R = nave.radar;
    const q = R.pregunta;
    if (!q) return;
    R.pregunta = null;
    R.tPregunta = azar(11, 15);
    if (k === q.correcta) {
      j.stats.preguntas++;
      this.sumar(j.id, 'radar', 20);
      nave.energiaEscudo = Math.min(100, nave.energiaEscudo + 10);   // premio pequeño
      this.eventos.push({ t: 'radarBien', nave: nave.id });
    } else {
      R.apagado = this.dif.apagado;
      this.sumar(j.id, 'radar', -10);
      this.eventos.push({ t: 'radarMal', nave: nave.id });
    }
  }

  peligroMasCercano(nave) {
    let mejor = null, d = Infinity;
    for (const o of [...this.enemigos, ...this.asteroides, ...(this.jefe ? [this.jefe] : [])]) {
      const dd = dist(o, nave); if (dd < d) { d = dd; mejor = o; }
    }
    return mejor;
  }

  moverEnergia(nave, sistema) {
    const en = nave.energia;
    if (en[sistema] >= 4) return;
    const otros = Object.keys(en).filter((k) => k !== sistema && en[k] > 0).sort((a, b) => en[b] - en[a]);
    if (!otros.length) return;
    en[otros[0]]--; en[sistema]++;
    this.eventos.push({ t: 'energia', nave: nave.id });
  }

  // Minijuego de reparación: mover el joystick siguiendo la secuencia de flechas
  reparar(nave, j, e) {
    const a = nave.averias.find((x) => x.auto === null);
    const fuerza = Math.hypot(e.x, e.y);
    if (fuerza < 0.3) { j.neutro = true; return; }
    if (!a || !j.neutro || fuerza < 0.7) return;
    j.neutro = false;
    const dir = Math.abs(e.y) > Math.abs(e.x) ? (e.y < 0 ? 'arriba' : 'abajo') : (e.x < 0 ? 'izquierda' : 'derecha');
    if (dir === a.secuencia[a.progreso]) {
      a.progreso++;
      if (a.progreso >= a.secuencia.length) {
        nave.averias = nave.averias.filter((x) => x !== a);
        j.stats.reparaciones++;
        this.sumar(j.id, 'ingeniero', 25);
        this.eventos.push({ t: 'reparado', nave: nave.id, sistema: a.sistema });
      } else this.eventos.push({ t: 'flecha', nave: nave.id });
    } else {
      a.progreso = 0;
      this.eventos.push({ t: 'flechaMal', nave: nave.id });
    }
  }

  // ============================================================
  //  Movimiento de todo lo demás
  // ============================================================
  moverTodo(dt) {
    const v = this.dif.vel;
    // zonas (niebla y agujeros negros)
    for (const z of this.zonas) z.hasta -= dt;
    this.zonas = this.zonas.filter((z) => z.hasta > 0);
    const tirar = (o, fuerza) => {
      for (const z of this.zonas) {
        if (z.tipo !== 'agujero') continue;
        const dx = z.x - o.x, dy = z.y - o.y, d = Math.hypot(dx, dy) || 1;
        if (d < z.r) { o.vx += (dx / d) * fuerza * (1 - d / z.r) * dt; o.vy += (dy / d) * fuerza * (1 - d / z.r) * dt; }
      }
    };
    for (const n of this.naves) {
      for (const t of n.torretas) t.recarga = Math.max(0, t.recarga - dt);
      if (!n.viva) { n.vx *= 0.95; n.vy *= 0.95; }
      tirar(n, 700);
      n.x += n.vx * dt; n.y += n.vy * dt;
      if (n.x < RADIO_NAVE) { n.x = RADIO_NAVE; n.vx = Math.abs(n.vx) * 0.5; }
      if (n.x > ANCHO - RADIO_NAVE) { n.x = ANCHO - RADIO_NAVE; n.vx = -Math.abs(n.vx) * 0.5; }
      if (n.y < RADIO_NAVE) { n.y = RADIO_NAVE; n.vy = Math.abs(n.vy) * 0.5; }
      if (n.y > ALTO - RADIO_NAVE) { n.y = ALTO - RADIO_NAVE; n.vy = -Math.abs(n.vy) * 0.5; }
    }
    for (const a of this.asteroides) {
      tirar(a, 400);
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vrot * dt;
      if (a.x < a.r || a.x > ANCHO - a.r) a.vx *= -1;
      if (a.y < a.r || a.y > ALTO - a.r) a.vy *= -1;
      a.x = Math.max(a.r, Math.min(ANCHO - a.r, a.x)); a.y = Math.max(a.r, Math.min(ALTO - a.r, a.y));
    }
    for (const c of this.capsulas) c.vida -= dt;
    this.capsulas = this.capsulas.filter((c) => c.vida > 0);
    for (const e of this.enemigos) {
      e.golpeHace += dt;
      const objetivo = this.naveMasCercana(e);
      if (!objetivo) continue;
      const dx = objetivo.x - e.x, dy = objetivo.y - e.y, d = Math.hypot(dx, dy) || 1;
      e.ang = Math.atan2(dy, dx);
      if (e.tipo === 'kamikaze') {
        e.vx += (dx / d) * 500 * v * dt; e.vy += (dy / d) * 500 * v * dt;
        const s = Math.hypot(e.vx, e.vy), max = 270 * v;
        if (s > max) { e.vx *= max / s; e.vy *= max / s; }
      } else if (e.tipo === 'caza') {
        const radial = d > 420 ? 1 : d < 330 ? -1 : 0;
        const tx = (dx / d) * radial + (-dy / d) * e.lado * 0.8, ty = (dy / d) * radial + (dx / d) * e.lado * 0.8;
        e.vx += (tx * 170 * v - e.vx) * Math.min(1, dt * 2); e.vy += (ty * 170 * v - e.vy) * Math.min(1, dt * 2);
        e.recarga -= dt;
        if (e.recarga <= 0 && d < 750) { e.recarga = azar(1.6, 2.4); this.disparar(e.x, e.y, e.ang, 430 * v, 'enemigo', 8); this.eventos.push({ t: 'piu', x: r1(e.x), y: r1(e.y) }); }
      } else if (e.tipo === 'torreta') {
        e.vx = 0; e.vy = 0;
        e.recarga -= dt;
        if (e.recarga <= 0 && d < 1000) {
          e.recarga = azar(2.2, 2.8);
          for (const off of [-0.2, 0, 0.2]) this.disparar(e.x, e.y, e.ang + off, 380 * v, 'enemigo', 7);
          this.eventos.push({ t: 'piu', x: r1(e.x), y: r1(e.y) });
        }
      } else if (e.tipo === 'mina') {
        e.vx = 0; e.vy = 0;
      }
      if (e.tipo !== 'mina' && e.tipo !== 'torreta') tirar(e, 300);
      e.x += e.vx * dt; e.y += e.vy * dt;
      e.x = Math.max(20, Math.min(ANCHO - 20, e.x)); e.y = Math.max(20, Math.min(ALTO - 20, e.y));
    }
    if (this.jefe && !this.moverJefe(this.jefe, dt, v, ANCHO, ALTO)) {
      const J = this.jefe;
      J.t += dt; J.golpeHace += dt;
      J.x = Math.max(150, Math.min(ANCHO - 150, J.x0 + Math.sin(J.t * 0.35) * 600));
      J.y = Math.max(150, Math.min(ALTO - 150, J.y0 + Math.sin(J.t * 0.7) * 300));
      J.giro += dt * 1.6;
      J.recarga -= dt;
      if (J.recarga <= 0) {
        J.recarga = 0.16 / v;
        for (let k = 0; k < 2; k++) this.disparar(J.x, J.y, J.giro + k * Math.PI, 300 * v, 'enemigo', 10, 10);
      }
      J.recargaHijos -= dt;
      if (J.recargaHijos <= 0) { J.recargaHijos = 7; this.crearEnemigo('kamikaze', J.x, J.y + 80); }
    }
    for (const b of this.balas) { b.x += b.vx * dt; b.y += b.vy * dt; b.vida -= dt; }
    this.balas = this.balas.filter((b) => b.vida > 0 && b.x > -50 && b.x < ANCHO + 50 && b.y > -50 && b.y < ALTO + 50);
  }

  colisiones() {
    const quitarBalas = new Set();
    for (const b of this.balas) {
      if (b.de !== 'nave') continue;
      const autor = this.jugadores.get(b.autor);
      for (const a of this.asteroides) {
        if (dist(a, b) < a.r + b.r) {
          quitarBalas.add(b); a.vida -= b.dano;
          if (a.vida <= 0) { this.romperAsteroide(a, autor); if (autor) this.sumar(autor.id, b.puesto, 4); }
          break;
        }
      }
      if (quitarBalas.has(b)) continue;
      for (const e of this.enemigos) {
        if (dist(e, b) < 30 + b.r) {
          quitarBalas.add(b); e.vida -= b.dano; e.golpeHace = 0;
          if (e.vida <= 0) { e.muerto = true; if (autor) { autor.stats.bajas++; this.sumar(autor.id, b.puesto, 8); } this.eventos.push({ t: 'explosion', x: r1(e.x), y: r1(e.y), g: 1 }); }
          break;
        }
      }
      if (!quitarBalas.has(b) && this.jefe && dist(this.jefe, b) < this.radioJefe()) {
        const kj = this.golpeJefe(this.jefe, b); quitarBalas.add(b); if (kj) { this.jefe.vida -= b.dano * kj; this.jefe.golpeHace = 0; } else this.eventos.push({ t: 'rebote', x: r1(b.x), y: r1(b.y) });
        if (this.jefe.vida <= 0) {
          if (autor) { autor.stats.bajas += 5; this.sumar(autor.id, b.puesto, 60); }
          this.eventos.push({ t: 'explosion', x: r1(this.jefe.x), y: r1(this.jefe.y), g: 4 });
          this.eventos.push({ t: 'jefeFuera' });
          this.jefe = null;
        }
      }
    }
    this.enemigos = this.enemigos.filter((e) => !e.muerto);
    for (const n of this.naves) {
      if (!n.viva) continue;
      for (const b of this.balas) {
        if (b.de === 'enemigo' && !quitarBalas.has(b) && dist(n, b) < RADIO_NAVE + b.r) { quitarBalas.add(b); this.danar(n, b.dano, b.x, b.y, 'bala', b); }
      }
      for (const a of [...this.asteroides]) {
        if (dist(n, a) < RADIO_NAVE + a.r * 0.85) {
          this.danar(n, { 1: 6, 2: 12, 3: 20 }[a.tam], a.x, a.y, 'asteroide');
          const dx = n.x - a.x, dy = n.y - a.y, d = Math.hypot(dx, dy) || 1;
          n.vx += (dx / d) * 260; n.vy += (dy / d) * 260;
          this.romperAsteroide(a, null);
        }
      }
      for (const e of this.enemigos) {
        if (e.tipo === 'kamikaze' && dist(n, e) < RADIO_NAVE + 24) {
          e.muerto = true;
          this.danar(n, 15, e.x, e.y, 'kamikaze');
          this.eventos.push({ t: 'explosion', x: r1(e.x), y: r1(e.y), g: 1 });
        }
        if (e.tipo === 'mina' && dist(n, e) < RADIO_NAVE + 55) {
          e.muerto = true;
          this.danar(n, 18, e.x, e.y, 'mina');
          this.eventos.push({ t: 'explosion', x: r1(e.x), y: r1(e.y), g: 2 });
        }
      }
      if (this.jefe && dist(n, this.jefe) < RADIO_NAVE + this.radioJefe() - 5) {
        this.danar(n, 1, this.jefe.x, this.jefe.y, 'jefe');
        const dx = n.x - this.jefe.x, dy = n.y - this.jefe.y, d = Math.hypot(dx, dy) || 1;
        n.vx += (dx / d) * 120; n.vy += (dy / d) * 120;
      }
    }
    this.enemigos = this.enemigos.filter((e) => !e.muerto);
    this.balas = this.balas.filter((b) => !quitarBalas.has(b));
  }

  romperAsteroide(a, autor) {
    this.asteroides = this.asteroides.filter((x) => x !== a);
    if (autor) autor.stats.bajas++;
    this.eventos.push({ t: 'explosion', x: r1(a.x), y: r1(a.y), g: a.tam === 3 ? 2 : 1, roca: 1 });
    if (a.tam > 1) for (let k = 0; k < 2; k++) this.crearAsteroide(a.x + azar(-20, 20), a.y + azar(-20, 20), a.tam - 1);
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    return { modo: 'nave', mapa: { ancho: ANCHO, alto: ALTO }, botones: info.botones, reglas: {},
      radioNave: RADIO_NAVE, cartas: CARTAS, mejoras: MEJORAS, mejorasV: MEJORAS_V, distanciaMinima: this.dif.cerca };
  }

  estado() {
    const V = this.villano;
    return {
      t: Date.now(),
      tiempo: this.villano && this.fase === 'combate' ? Math.ceil(this.duracionOleada() - this.tFase) : null,
      j: [],
      f: this.fase, tf: r1(this.tFase), ol: this.oleada, meta: this.conVillano ? this.ajustes.oleadas : 0,
      qo: this.queQuedaDeOleada(),   // cuánto queda de oleada (1 = empieza, 0 = acabada)
      ro: this.ronda + 1, tr: this.totalRondas, gr: this.ganador,
      mj: this.fotoMejoras(), tm: Object.keys(this.mejoras || {}), prox: this.fase === 'entreRondas' ? this.proximaRonda() : null,
      top: this.fase === 'entreRondas' ? this.clasificacion().slice(0, 5) : null,
      naves: this.naves.map((n) => ({
        id: n.id, x: r1(n.x), y: r1(n.y), vx: r1(n.vx), vy: r1(n.vy), ang: r2(n.ang),
        casco: Math.round(n.casco), viva: n.viva, en: n.energia, ee: Math.round(n.energiaEscudo), esc: n.escudo,
        tor: n.torretas.map((t) => r2(t.ang)),
        mun: n.torretas.map((t) => ({ m: t.municion, s: t.secuencia, p: t.progreso })),
        av: n.averias.map((a) => ({ s: a.sistema, sec: a.secuencia, p: a.progreso, auto: a.auto !== null })),
        pu: n.puestos, cara: n.cara, gh: r1(Math.min(n.golpeHace, 9)),
        pr: Math.round(n.presion), vent: n.ventilando ? 1 : 0, cond: r2(n.condensador), cb: n.bloqueoCondensador > 0 ? 1 : 0,
        hk: n.hackeo > 0 ? 1 : 0,
        rd: { ag: r2(n.radar.aguja), ba: r2(n.radar.banda), ca: r2(n.radar.calidad), ap: r1(n.radar.apagado),
          q: n.radar.pregunta ? { tx: n.radar.pregunta.texto, op: n.radar.pregunta.opciones, qu: Math.ceil(n.radar.pregunta.quedan) } : null },
      })),
      as: this.asteroides.map((a) => ({ id: a.id, x: r1(a.x), y: r1(a.y), r: a.r, rot: r1(a.rot), fo: a.forma })),
      en: this.enemigos.map((e) => ({ id: e.id, tp: e.tipo, x: r1(e.x), y: r1(e.y), ang: r2(e.ang), gh: e.golpeHace < 0.15 ? 1 : 0 })),
      ba: this.balas.map((b) => ({ id: b.id, x: r1(b.x), y: r1(b.y), de: b.de === 'nave' ? 1 : 0, r: b.r })),
      ca: this.capsulas.map((c) => ({ id: c.id, x: r1(c.x), y: r1(c.y), tp: c.tipo })),
      zo: this.zonas.map((z) => ({ id: z.id, tp: z.tipo, x: r1(z.x), y: r1(z.y), r: z.r, h: r1(z.hasta) })),
      jefe: this.jefe ? { x: r1(this.jefe.x), y: r1(this.jefe.y), v: Math.max(0, Math.round(this.jefe.vida)), vm: this.jefe.vidaMax, ...this.jefeFoto(this.jefe), giro: r1(this.jefe.giro), gh: this.jefe.golpeHace < 0.15 ? 1 : 0 } : null,
      vi: V ? {
        id: V.id, x: r1(V.x), y: r1(V.y), en: r1(V.energia), sel: V.carta,
        rc: Object.fromEntries(Object.entries(V.recargas).filter(([, s]) => s > 0).map(([k, s]) => [k, r1(s)])),
        av: V.aviso,
      } : null,
    };
  }

  // Lo que le tocará a cada uno en la siguiente ronda (se enseña entre rondas)
  proximaRonda() {
    const { villano, tripulacion } = this.repartoDeRonda(this.ronda + 1);
    const res = { villano, puestos: {} };
    const numNaves = tripulacion.length > 6 ? 2 : 1;
    for (let k = 0; k < numNaves; k++) {
      const trip = tripulacion.filter((_, i) => i % numNaves === k);
      const tabla = TABLA_PUESTOS[Math.min(6, trip.length)] || [];
      trip.forEach((id, i) => { res.puestos[id] = tabla[i] || ['espectador']; });
    }
    return res;
  }

  clasificacion() {
    return [...this.jugadores.values()].map((j) => {
      const p = this.puntos[j.id] || {};
      const total = Object.values(p).reduce((a, b) => a + b, 0);
      return { id: j.id, nombre: j.nombre, total: Math.round(total),
        roles: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Math.round(v)])) };
    }).sort((a, b) => b.total - a.total);
  }

  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }
  terminado() { return this.fase === 'fin'; }

  resultados() {
    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo, desc, campo, min = 1, filtro = () => true) => {
      const m = lista.filter(filtro).reduce((a, j) => (!a || j.stats[campo] > a.stats[campo] ? j : a), null);
      if (m && m.stats[campo] >= min) premios.push({ titulo, desc: desc(m.stats[campo]), id: m.id, nombre: m.nombre });
    };
    const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    const noVillano = (j) => !this.villano || j.id !== this.villano.id;
    premio('Pistolero', (n) => pl(n, 'cosa destruida', 'cosas destruidas'), 'bajas', 1, noVillano);
    premio('Parada perfecta', (n) => pl(n, 'bala devuelta', 'balas devueltas'), 'paradas');
    premio('Muro de energía', (n) => pl(n, 'golpe parado', 'golpes parados'), 'bloqueos');
    premio('Manitas', (n) => pl(n, 'avería arreglada', 'averías arregladas'), 'reparaciones');
    premio('Ojo de halcón', (n) => pl(n, 'pregunta acertada', 'preguntas acertadas'), 'preguntas');
    premio('Recolector', (n) => pl(n, 'cápsula', 'cápsulas'), 'capsulas');
    premio('Conductor temerario', (n) => pl(n, 'asteroide en la cara', 'asteroides en la cara'), 'choques', 2);
    if (!this.conVillano) {
      return { titulo: `¡Habéis llegado a la oleada ${this.oleada}!`, puntuacion: this.oleada, premios };
    }
    // ---- con villano: puntos por puesto y "el mejor de cada puesto" ----
    const tabla = this.clasificacion();
    const NOMBRES = { villano: 'Mejor villano', piloto: 'Mejor piloto', radar: 'Mejor radar', artillero: 'Mejor artillero',
      escudos: 'Mejores escudos', ingeniero: 'Mejor ingeniero' };
    const mejores = [];
    for (const [puesto, titulo] of Object.entries(NOMBRES)) {
      const m = tabla.filter((t) => (t.roles[puesto] || 0) > 0).sort((a, b) => b.roles[puesto] - a.roles[puesto])[0];
      if (m) mejores.push({ titulo, desc: `${m.roles[puesto]} puntos`, id: m.id, nombre: m.nombre });
    }
    if (tabla.length >= 3 && tabla[tabla.length - 1].total < tabla[0].total * 0.5) {
      const ult = tabla[tabla.length - 1];
      mejores.push({ anti: true, titulo: 'De vacaciones', desc: `Solo ${ult.total} puntos… ¿estabas mirando el móvil de otro?`, id: ult.id, nombre: ult.nombre });
    }
    if (tabla.length && tabla[0].total > 0) mejores.unshift({ titulo: 'MVP', desc: `${tabla[0].total} puntos en total`, id: tabla[0].id, nombre: tabla[0].nombre });
    const nombre = (id) => this.jugadores.get(id)?.nombre || '?';
    const rondas = this.historialRondas.map((r) => ({ ...r, villano: nombre(r.villano) }));
    const ganadasVillano = rondas.filter((r) => r.gano === 'villano').length;
    return {
      titulo: `${rondas.length} ${rondas.length === 1 ? 'ronda' : 'rondas'}: la tripulación ganó ${rondas.length - ganadasVillano} y los villanos ${ganadasVillano}`,
      premios: mejores, tablaNave: tabla, rondasNave: rondas,
      ranking: tabla.map((t) => [t.id]),   // marcador de la noche: cada uno por sus puntos
    };
  }

  destruir() {}
}

Object.assign(Juego.prototype, extraNave);
module.exports = { info, Juego, CARTAS };
