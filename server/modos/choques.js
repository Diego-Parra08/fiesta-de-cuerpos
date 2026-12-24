// ============================================================
//  server/modos/choques.js — COCHES DE CHOQUE: EL ÚLTIMO EN PIE
// ------------------------------------------------------------
//  Todos contra todos en una pista de feria. Cada coche tiene 100 de
//  vida y gana el último al que no le haya explotado.
//    · Daño: solo hace daño quien da con el MORRO (la parte de delante).
//      Si le das a otro con tu morro, el que lo pasa mal es él. Si os
//      dais morro contra morro, daño para los dos.
//    · Paredes, setas, molino y barreras también restan vida.
//    · EL REY: el que tiene más vida. Lleva una corona que brilla. Al
//      principio no hay (todos a tope). Los eliminados ven la partida
//      desde detrás del rey.
//    · Cajas sorpresa: reparar, escudo, ariete, turbo y aceite.
//    · A los 80 s, MUERTE SÚBITA: los golpes duelen más y los coches
//      se van quedando sin vida solos.
//  Puntos: aguantar más que los demás, +1 por cada coche que revientas
//  (+3 si era el rey) y +2 por ganar la ronda.
//  Botones: A = TURBO, B = SALTITO.
// ============================================================

const { choques } = require('../compartido');
const { COCHE, pasoCoche } = choques;

const info = {
  id: 'choques',
  nombre: 'Coches de choque',
  fiesta: { min: 2, ajustes: { rondas: 1 } },
  bots: true,
  minJugadores: 2,
  botones: [{ id: 'a', texto: 'TURBO' }, { id: 'b', texto: 'SALTO' }],
  ajustes: [
    { clave: 'rondas', nombre: 'Rondas', tipo: 'opciones', defecto: 3,
      opciones: [{ v: 1, t: '1' }, { v: 3, t: '3' }, { v: 5, t: '5' }] },
    { clave: 'equipos', nombre: 'Por equipos', tipo: 'interruptor', defecto: false },
    { clave: 'mapa', nombre: 'Pista', tipo: 'opciones', defecto: 'azar',
      opciones: [{ v: 'azar', t: 'Una distinta cada ronda' }, { v: 'feria', t: 'Feria de noche' }, { v: 'hielo', t: 'Lago helado' }, { v: 'azotea', t: 'Azotea sin bordes' }, { v: 'desguace', t: 'El desguace' }] },
    { clave: 'cajas', nombre: 'Cajas sorpresa', tipo: 'interruptor', defecto: true },
  ],
  equipos(aj) { return aj && aj.equipos ? [{ id: 'rojo', nombre: 'Rojos', color: '#ff4d6d' }, { id: 'azul', nombre: 'Azules', color: '#4cc9f0' }] : []; },
};

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const VIDA = 100;
const FRENTE = 0.6;            // coseno: el morro cubre unos 53° a cada lado
const T_SUBITA = 80;           // s: empieza la muerte súbita
const SIN_REY = 4;             // s sin rey al empezar
const NUEVO = () => ({ dano: 0, bajas: 0, ganadas: 0, reyes: 0, reinado: 0, paredes: 0, primero: 0, turbos: 0, saltos: 0 });

function tamPista(n) { return n <= 4 ? [1560, 1120] : n <= 6 ? [1840, 1280] : n <= 8 ? [2120, 1440] : [2400, 1600]; }

function construirPista(n, tema = 'feria') {
  const [W, H] = tamPista(n);
  const R = (v) => Math.round(v), en = (l) => l.map(([fx, fy, r]) => ({ x: R(W * fx), y: R(H * fy), r }));
  const base = { tema, ancho: W, alto: H, columnas: [], setas: [], molinos: [], barreras: [], flechas: [], rampas: [], aceite: [], cajas: en([[0.2, 0.5], [0.8, 0.5], [0.5, 0.22], [0.5, 0.78]]) };
  // LAGO HELADO: todo resbala, montones de nieve y un muñeco que gira en el centro
  if (tema === 'hielo') return { ...base, agarre: 1.75, setas: en([[0.5, 0.5, 62], [0.2, 0.24, 44], [0.8, 0.76, 44]]), columnas: en([[0.34, 0.7, 50], [0.66, 0.3, 50], [0.8, 0.22, 40], [0.2, 0.78, 40]]), flechas: [{ x: R(W * 0.5), y: R(H * 0.1), w: 190, h: 84, ang: 0 }, { x: R(W * 0.5), y: R(H * 0.9), w: 190, h: 84, ang: Math.PI }] };
  // AZOTEA: no hay vallas. ¡Si te sales, te caes!
  if (tema === 'azotea') return { ...base, sinBordes: true, columnas: en([[0.27, 0.3, 46], [0.73, 0.7, 46]]), molinos: [{ x: R(W / 2), y: R(H / 2), r: 50, largo: R(Math.min(W, H) * 0.17), vel: 0.75, fase: 0 }], setas: en([[0.73, 0.28, 42], [0.27, 0.72, 42]]), cajas: en([[0.14, 0.5], [0.86, 0.5], [0.5, 0.16], [0.5, 0.84]]) };
  // DESGUACE: torres de coches, neumáticos, charcos de aceite y dos prensas que van y vienen
  if (tema === 'desguace') return { ...base, columnas: en([[0.3, 0.32, 62], [0.7, 0.68, 62], [0.5, 0.5, 72], [0.14, 0.78, 40], [0.86, 0.22, 40]]), setas: en([[0.7, 0.3, 44], [0.3, 0.7, 44]]), barreras: [{ x: R(W * 0.5), y: R(H * 0.2), w: 210, h: 56, dx: R(W * 0.2), dy: 0, per: 7, fase: 0 }, { x: R(W * 0.5), y: R(H * 0.8), w: 210, h: 56, dx: R(W * 0.2), dy: 0, per: 7, fase: Math.PI }], aceite: en([[0.16, 0.42, 78], [0.84, 0.58, 78], [0.44, 0.34, 58], [0.56, 0.66, 58]]), rampas: [{ x: R(W * 0.11), y: R(H * 0.2), w: 130, h: 110, ang: 0 }, { x: R(W * 0.89), y: R(H * 0.8), w: 130, h: 110, ang: Math.PI }] };
  // el molino del centro: una torre con dos brazos que barren
  const molinos = [{ x: R(W / 2), y: R(H / 2), r: 66, largo: R(Math.min(W, H) * 0.21), vel: 0.6, fase: 0 }];
  // setas de pinball en las cuatro esquinas del centro
  const setas = [[0.24, 0.29], [0.76, 0.29], [0.24, 0.71], [0.76, 0.71]].map(([fx, fy]) => ({ x: R(W * fx), y: R(H * fy), r: 48 }));
  // barreras acolchadas que se deslizan arriba y abajo por los lados
  const barreras = [
    { x: R(W * 0.09), y: R(H / 2), w: 44, h: 190, dx: 0, dy: R(H * 0.24), per: 8, fase: 0 },
    { x: R(W * 0.91), y: R(H / 2), w: 44, h: 190, dx: 0, dy: R(H * 0.24), per: 8, fase: Math.PI },
  ];
  // carriles rápidos arriba y abajo: flecha de turbo → rampa → flecha
  const flechas = [
    { x: W * 0.32, y: H * 0.11, w: 170, h: 84, ang: 0 }, { x: W * 0.68, y: H * 0.89, w: 170, h: 84, ang: Math.PI },
  ].map((f) => ({ ...f, x: R(f.x), y: R(f.y) }));
  const rampas = [{ x: R(W * 0.55), y: R(H * 0.11), w: 130, h: 110, ang: 0 }, { x: R(W * 0.45), y: R(H * 0.89), w: 130, h: 110, ang: Math.PI }];
  const aceite = [{ x: R(W * 0.34), y: R(H * 0.5), r: 72 }, { x: R(W * 0.66), y: R(H * 0.5), r: 72 }];
  const cajas = [[0.2, 0.5], [0.8, 0.5], [0.5, 0.25], [0.5, 0.75]].map(([fx, fy]) => ({ x: R(W * fx), y: R(H * fy) }));
  return { ...base, setas, molinos, barreras, flechas, rampas, aceite, cajas };
}

// ¿Este sitio está lejos de todos los obstáculos? (para colocar coches)
function sitioLibre(mapa, x, y) {
  if (x < 90 || y < 90 || x > mapa.ancho - 90 || y > mapa.alto - 90) return false;
  for (const s of mapa.setas) if (Math.hypot(x - s.x, y - s.y) < s.r + 85) return false;
  for (const s of mapa.columnas) if (Math.hypot(x - s.x, y - s.y) < s.r + 85) return false;
  for (const mo of mapa.molinos) if (Math.hypot(x - mo.x, y - mo.y) < mo.largo + 80) return false;
  for (const b of mapa.barreras) if (b.dx ? Math.abs(y - b.y) < 100 && Math.abs(x - b.x) < Math.abs(b.dx) + 170 : Math.abs(x - b.x) < 90) return false;
  return true;
}

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    this.eventos = [];
    this.datos = jugadores;
    this.ordenPistas = ['feria', 'hielo', 'azotea', 'desguace'].sort(() => Math.random() - 0.5); this.mapa = construirPista(jugadores.length, this.queMapa(1)); this.porEquipos = !!ajustes.equipos;
    this.puntos = new Map(jugadores.map((d) => [d.id, 0]));
    this.stats = new Map(jugadores.map((d) => [d.id, NUEVO()]));
    this.totalRondas = Number(this.ajustes.rondas) || 3;
    this.ronda = 0;
    this.jugadores = new Map();
    this.nuevaRonda();
  }

  queMapa(r) { return this.ajustes.mapa && this.ajustes.mapa !== 'azar' ? this.ajustes.mapa : this.ordenPistas[(r - 1) % 4]; }
  equiposVivos() { return new Set(this.vivos().map((j) => (this.porEquipos ? j.equipo : j.id))); }

  crear(d, x, y, ang) {
    return {
      equipo: d.equipo, cayendo: false,
      id: d.id, nombre: d.nombre, x, y, z: 0, vx: 0, vy: 0, vz: 0, ang, vel: 0, turbo: 0, cdTurbo: 0, cdSalto: 0, antA: false, antB: false,
      girando: 0, golpe: 0, vida: VIDA, muerto: false, escudo: 2.5, ariete: 0, cdPared: 0, ultimo: null, tUltimo: -99, hizo: 0,
      entrada: { x: 0, y: 0, a: false, b: false }, stats: this.stats.get(d.id),
    };
  }

  nuevaRonda() {
    this.ronda++;
    if (this.ronda > 1 && this.queMapa(this.ronda) !== this.mapa.tema) { this.mapa = construirPista(this.datos.length, this.queMapa(this.ronda)); }
    this.t = 0; this.fase = 'cuenta'; this.tFase = 0; this.rey = null; this.subita = false; this.muertos = []; this.contacto = new Map(); this.ganador = null;
    this.cajas = this.mapa.cajas.map((_, i) => 5 + i);   // 0 = está; >0 = segundos para que salga
    this.mapa.aceiteDin = [];
    const W = this.mapa.ancho, H = this.mapa.alto, n = this.datos.length, gira = Math.random() * 6.28;
    const orden = [...this.datos].sort(() => Math.random() - 0.5);
    this.jugadores = new Map();
    orden.forEach((d, i) => {      // en círculo, mirando hacia dentro
      let x, y, a, k = 0;
      do { a = gira + (i / n) * Math.PI * 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.09; x = W / 2 + Math.cos(a) * W * 0.41; y = H / 2 + Math.sin(a) * H * 0.4; k++; }
      while (k < 60 && (!sitioLibre(this.mapa, x, y) || [...this.jugadores.values()].some((o) => Math.hypot(o.x - x, o.y - y) < 120)));
      this.jugadores.set(d.id, this.crear(d, x, y, Math.atan2(H / 2 - y, W / 2 - x) + 0.35));
    });
    this.eventos.push({ t: 'ronda', n: this.ronda, total: this.totalRondas, mapa: this.mapa });
  }

  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    this.datos.push(d);
    this.puntos.set(d.id, this.puntos.get(d.id) || 0);
    if (!this.stats.has(d.id)) this.stats.set(d.id, NUEVO());
    // quien llega a mitad de ronda mira hasta la siguiente
    const j = this.crear(d, 120, 120, 0); j.muerto = true; j.vida = 0;
    this.jugadores.set(d.id, j);
  }

  quitarJugador(id) {
    this.jugadores.delete(id);
    this.datos = this.datos.filter((d) => d.id !== id);
  }

  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = e; }
  vivos() { return [...this.jugadores.values()].filter((j) => !j.muerto); }

  actualizar(dt) {
    this.tFase += dt;
    if (this.fase === 'cuenta') { if (this.tFase > 3.5) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } }
    if (this.fase === 'finRonda') {
      if (this.tFase > 6) { if (this.ronda >= this.totalRondas) { this.fase = 'fin'; this.tFase = 0; } else this.nuevaRonda(); }
      return;
    }
    if (this.fase === 'fin') return;
    const jugando = this.fase === 'juego';
    if (jugando) this.t += dt;
    if (jugando && !this.subita && this.t >= T_SUBITA) { this.subita = true; this.eventos.push({ t: 'subita' }); }

    for (const j of this.jugadores.values()) {
      if (j.muerto) continue;
      if (jugando) j.escudo = Math.max(0, j.escudo - dt);
      j.ariete = Math.max(0, j.ariete - dt); j.cdPared = Math.max(0, j.cdPared - dt); j.golpe = 0;
      const ev = pasoCoche(j, jugando ? j.entrada : { x: 0, y: 0, a: false, b: false }, this.mapa, dt, this.t);
      for (const s of ev) {
        if (s === 'seta') { this.eventos.push({ t: 'seta', id: j.id, x: r1(j.x), y: r1(j.y) }); this.contraAlgo(j, 2); }
        else if (s === 'molino') { this.eventos.push({ t: 'molino', id: j.id, x: r1(j.x), y: r1(j.y) }); this.contraAlgo(j, 4); }
        else if (s === 'pared' && j.golpe > 105) this.contraAlgo(j, 1 + (j.golpe - 105) / COCHE.VMAX * 4);
        else if (s === 'turbo') { j.stats.turbos++; this.eventos.push({ t: 'turbo', id: j.id }); }
        else if (s === 'salto') j.stats.saltos++;
        else if (s === 'cae') { this.eventos.push({ t: 'seCae', id: j.id, x: r1(j.x), y: r1(j.y) }); }
      }
      if (j.cayendo && j.z < -420 && !j.muerto) { j.escudo = 0; j.vida = 0.01; this.herir(j, 1, null, null); continue; }
      if (jugando) this.cogerCaja(j);
      if (jugando && this.t > T_SUBITA + 12) this.herir(j, dt * 2.5, null, null);      // se van quedando sin vida
    }
    if (jugando) this.choques();
    this.cajas = this.cajas.map((c) => Math.max(0, c - dt));
    this.mapa.aceiteDin = this.mapa.aceiteDin.filter((a) => (a.vida -= dt) > 0);
    if (!jugando) return;
    this.elegirRey(dt);
    const vivos = this.vivos();
    if (this.equiposVivos().size <= 1) {
      const g = vivos[0] || null; this.ganador = g ? g.id : null;
      if (g && this.porEquipos) { for (const j of this.jugadores.values()) if (j.equipo === g.equipo) { j.stats.ganadas++; this.sumar(j.id, 3); } }
      else if (g) { g.stats.ganadas++; this.sumar(g.id, this.jugadores.size - 1 + 2); }
      this.fase = 'finRonda'; this.tFase = 0;
      this.eventos.push({ t: 'finRonda', n: this.ronda, id: this.ganador });
    }
  }

  sumar(id, n) { this.puntos.set(id, (this.puntos.get(id) || 0) + n); }

  // El rey: quien tiene más vida. Si hay empate, sigue el que ya lo era; si no, el que más daño ha hecho.
  elegirRey(dt) {
    const vivos = this.vivos(), antes = this.rey;
    const max = Math.max(0, ...vivos.map((j) => Math.ceil(j.vida)));
    const todosATope = vivos.length === this.jugadores.size && vivos.every((j) => j.vida >= VIDA);
    if (this.t < SIN_REY || todosATope || !vivos.length) this.rey = null;
    else {
      const l = vivos.filter((j) => Math.ceil(j.vida) === max);
      if (!l.some((j) => j.id === this.rey)) { l.sort((a, b) => b.hizo - a.hizo); this.rey = l.length === 1 || l[0].hizo > l[1].hizo ? l[0].id : null; }
    }
    if (this.rey) { const j = this.jugadores.get(this.rey); j.stats.reinado += dt; }
    if (this.rey !== antes && this.rey) this.eventos.push({ t: 'rey', id: this.rey });
  }

  // golpe contra una pared o un obstáculo
  contraAlgo(j, d) {
    if (this.fase !== 'juego' || j.cdPared > 0) return;
    j.cdPared = 1.1; j.stats.paredes += d;
    this.herir(j, d, null, Math.atan2(-j.vy, -j.vx), true);
  }

  herir(j, d, por, ang, pared = false) {
    if (j.muerto || d <= 0) return;
    if (j.escudo > 0) { if (ang !== null) this.eventos.push({ t: 'escudo', id: j.id, x: r1(j.x), y: r1(j.y) }); return; }
    if (this.subita && ang !== null) d *= 1.5;
    j.vida -= d;
    if (por) { por.stats.dano += d; por.hizo += d; j.ultimo = por.id; j.tUltimo = this.t; }
    if (ang !== null) this.eventos.push({ t: 'dano', id: j.id, de: por ? por.id : null, d: Math.max(1, Math.round(d)), a: r2(ang), p: pared ? 1 : 0, x: r1(j.x), y: r1(j.y) });
    if (j.vida > 0) return;
    // ¡BUM!
    j.vida = 0; j.muerto = true; j.vx = j.vy = 0;
    const eraRey = this.rey === j.id, quien = por || (this.t - j.tUltimo < 6 ? this.jugadores.get(j.ultimo) : null);
    this.sumar(j.id, this.muertos.length);
    if (!this.muertos.length) j.stats.primero++;
    this.muertos.push(j.id);
    if (quien && quien !== j) { quien.stats.bajas++; if (eraRey) quien.stats.reyes++; this.sumar(quien.id, eraRey ? 3 : 1); }
    this.eventos.push({ t: 'explota', id: j.id, de: quien ? quien.id : null, rey: eraRey ? 1 : 0, x: r1(j.x), y: r1(j.y), z: r1(j.z), quedan: this.vivos().length });
    // la onda empuja a los que estén cerca (sin daño)
    for (const o of this.vivos()) { const dx = o.x - j.x, dy = o.y - j.y, q = Math.hypot(dx, dy) || 1; if (q < 230) { const f = (1 - q / 230) * 420; o.vx += dx / q * f; o.vy += dy / q * f; } }
  }

  cogerCaja(j) {
    if (this.ajustes.cajas === false) return;
    this.mapa.cajas.forEach((c, i) => {
      if (this.cajas[i] > 0 || j.muerto || j.z > 60 || Math.hypot(j.x - c.x, j.y - c.y) > COCHE.R + 34) return;
      this.cajas[i] = 11;
      const premios = ['reparar', 'reparar', 'escudo', 'ariete', 'turbo', 'aceite'].filter((q) => q !== 'reparar' || j.vida < VIDA - 5);
      const p = premios[Math.floor(Math.random() * premios.length)];
      if (p === 'reparar') j.vida = Math.min(VIDA, j.vida + 25);
      if (p === 'escudo') j.escudo = Math.max(j.escudo, 5);
      if (p === 'ariete') j.ariete = 9;
      if (p === 'turbo') { j.turbo = 2; j.cdTurbo = 0; }
      if (p === 'aceite') this.mapa.aceiteDin.push({ x: r1(j.x - Math.cos(j.ang) * 105), y: r1(j.y - Math.sin(j.ang) * 105), r: 78, vida: 12 });
      this.eventos.push({ t: 'caja', id: j.id, premio: p, x: r1(c.x), y: r1(c.y) });
    });
  }

  // Choques entre coches: rebote, y daño según con qué parte se han dado
  choques() {
    const lista = this.vivos(), R = COCHE.R;
    for (let i = 0; i < lista.length; i++) for (let k = i + 1; k < lista.length; k++) {
      const a = lista[i], b = lista[k];
      if (a.muerto || b.muerto || Math.abs(a.z - b.z) > 45) continue;      // uno ha saltado por encima
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= 2 * R || d === 0) continue;
      const nx = dx / d, ny = dy / d, solape = 2 * R - d;
      a.x -= nx * solape / 2; a.y -= ny * solape / 2; b.x += nx * solape / 2; b.y += ny * solape / 2;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;      // a qué velocidad se acercan
      if (rel <= 0) continue;
      // ¿con el morro? (cada uno mira hacia el otro)
      const fa = Math.cos(a.ang) * nx + Math.sin(a.ang) * ny > FRENTE, fb = -(Math.cos(b.ang) * nx + Math.sin(b.ang) * ny) > FRENTE;
      const imp = rel * 0.95 + 40;
      a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      for (const c of [a, b]) c.vel = c.vx * Math.cos(c.ang) + c.vy * Math.sin(c.ang);
      if (rel < 70) continue;
      this.eventos.push({ t: 'choque', x: r1((a.x + b.x) / 2), y: r1((a.y + b.y) / 2), f: r2(Math.min(1, rel / 450)) });
      const clave = a.id < b.id ? a.id + b.id : b.id + a.id;
      if (this.t - (this.contacto.get(clave) ?? -9) < 0.8) continue;
      this.contacto.set(clave, this.t);
      const d0 = Math.min(17, 3 + (rel - 70) / COCHE.VMAX * 7.5) * (fa && fb ? 0.75 : 1), ang = Math.atan2(ny, nx);
      if (this.porEquipos && a.equipo === b.equipo) continue;      // a los de tu equipo solo los empujas
      if (fa) this.herir(b, d0 * (a.ariete > 0 ? 1.8 : 1), a, ang + Math.PI);
      if (fb) this.herir(a, d0 * (b.ariete > 0 ? 1.8 : 1), b, ang);
    }
  }

  datosIniciales() {
    return {
      modo: 'choques', mapa: this.mapa, botones: info.botones, volante: true, reglas: { saltar: null, empujar: null },
      ronda: this.ronda, totalRondas: this.totalRondas, porEquipos: this.porEquipos, vida: VIDA, subita: T_SUBITA,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      jug.push({
        id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), vx: r2(j.vx / 60), vy: r2(j.vy / 60), vz: r1(j.vz), c: j.turbo > 0 ? 'celebra' : 'feliz',
        eq: this.porEquipos ? j.equipo : undefined, m: j.muerto || j.cayendo ? 1 : 0, g: this.fase !== 'juego' ? 1 : 0, an: r2(j.ang), ve: r1(j.vel),
        vi: Math.ceil(j.vida), mu: j.muerto ? 1 : 0, es: j.escudo > 0 ? 1 : 0, ar: j.ariete > 0 ? 1 : 0, tu: j.turbo > 0 ? 1 : 0,
        ct: r2(j.cdTurbo / COCHE.CD_TURBO), cs: r2(j.cdSalto / COCHE.CD_SALTO),
      });
    }
    return {
      t: Date.now(), tj: r2(this.t), f: this.fase, tf: r1(this.tFase), rn: this.ronda, tiempo: null, rey: this.rey, su: this.subita ? 1 : 0, gana: this.fase === 'juego' || this.fase === 'cuenta' ? null : this.ganador,
      j: jug, pts: Object.fromEntries(this.puntos),
      cj: this.cajas.map((c) => (c > 0 || this.ajustes.cajas === false ? 0 : 1)), ad: this.mapa.aceiteDin.map((a) => [a.x, a.y, a.r]),
    };
  }

  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }
  terminado() { return this.fase === 'fin'; }

  resultados() {
    const lista = [...this.jugadores.values()];
    const premios = [];
    const premio = (titulo, desc, campo) => {
      const mejor = lista.reduce((m, j) => (!m || j.stats[campo] > m.stats[campo] ? j : m), null);
      if (mejor && Math.floor(mejor.stats[campo]) > 0) premios.push({ titulo, desc: desc(Math.floor(mejor.stats[campo])), id: mejor.id, nombre: mejor.nombre });
    };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('Último en pie', (n) => `Ha ganado ${pl(n, 'ronda', 'rondas')}`, 'ganadas');
    premio('Desguace', (n) => `Ha reventado ${pl(n, 'coche', 'coches')}`, 'bajas');
    premio('Demoledor', (n) => `${n} de daño a los demás`, 'dano');
    premio('Regicida', (n) => `Ha reventado al rey ${pl(n, 'vez', 'veces')}`, 'reyes');
    premio('Larga vida al rey', (n) => `${pl(n, 'segundo', 'segundos')} con la corona`, 'reinado');
    premio('Novato al volante', (n) => `Ha perdido ${n} de vida contra las paredes`, 'paredes');
    premio('Primero en explotar', (n) => pl(n, 'vez', 'veces'), 'primero');
    premio('Nitro', (n) => pl(n, 'turbo', 'turbos'), 'turbos');
    const punt = (j) => this.puntos.get(j.id) || 0;
    if (this.porEquipos) { const gan = (e) => Math.max(0, ...lista.filter((j) => j.equipo === e).map((j) => j.stats.ganadas)), a = gan('rojo'), b = gan('azul'), de = (e) => lista.filter((j) => j.equipo === e).map((j) => j.id); return { titulo: a === b ? 'Empate' : `¡Ganan los ${a > b ? 'Rojos' : 'Azules'}! ${Math.max(a, b)} a ${Math.min(a, b)}`, ganador: a === b ? null : a > b ? 'rojo' : 'azul', premios, ranking: a === b ? [lista.map((j) => j.id)] : a > b ? [de('rojo'), de('azul')] : [de('azul'), de('rojo')] }; }
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    return { titulo: 'Coches de choque', premios, ranking: niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id)) };
  }

  destruir() {}
}

module.exports = { info, Juego };
