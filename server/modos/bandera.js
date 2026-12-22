// ============================================================
//  server/modos/bandera.js — CAPTURA LA BANDERA (primera persona)
// ------------------------------------------------------------
//  Dos equipos, cada uno con su bandera en su base. Hay que coger
//  la bandera rival y llevarla a tu base (con la tuya en su sitio).
//
//  · Por dentro el mundo es plano (círculos y rectángulos, como el
//    resto de modos): el móvil lo dibuja en 3D.
//  · Armas a elegir (todas equilibradas: lo que ganan en daño lo
//    pierden en cadencia, alcance, munición o velocidad) + pistolas
//    de segunda arma + cuchillo para todos (mucho daño, de cerca).
//  · Disparos "instantáneos" (rayos), con un poco de ayuda para
//    apuntar en el móvil.
//  · Bandera caída: si la toca un rival la sigue llevando; si la toca
//    uno de su equipo vuelve a la base; a los 5 s vuelve sola.
//  · Potenciadores: marcar, velocidad x2, disparo x2, radar, escudo,
//    curación, invisibilidad, munición infinita, minas, pegamento y
//    huellas.
//  · Se gana con 3 capturas o con más capturas a los 5 minutos
//    (empate -> muerte súbita: la siguiente captura gana).
// ============================================================

const { fisica, fps } = require('../compartido');
const { FIS, pasoJugador, moverYChocar } = fisica;
const { girarEntrada, rayoCirculo, primeraPared, envolver } = fps;
const { MAPAS, construirMapa } = require('./bandera-mapas');

const R = FIS.RADIO_JUGADOR;
const AYUDA_APUNTAR = 14;        // px extra de "radio" al disparar (en el móvil cuesta apuntar)
const T_REAPARECER = 5;
const T_BANDERA_SUELO = 5;
const VIDA = 100;

// Armas: daño por bala, cadencia (disparos/s), cargador, reserva, recarga (s),
// dispersión (rad), alcance (px), velocidad al moverte, perdigones
const ARMAS = {
  rifle:    { nombre: 'Rifle', dano: 14, cadencia: 8, cargador: 30, reserva: 120, recarga: 1.9, disp: 0.025, alcance: 1600, eficaz: 800, vel: 1.0, desc: 'Equilibrado. Bueno a media distancia.' },
  minigun:  { nombre: 'Minigun', dano: 10, cadencia: 20, cargador: 120, reserva: 240, recarga: 3.6, disp: 0.06, alcance: 1200, eficaz: 700, vel: 0.72, arranque: 0.35, desc: 'Lluvia de balas, pero pesa (vas lento) y tarda en arrancar.' },
  sniper:   { nombre: 'Sniper', dano: 100, cadencia: 0.6, cargador: 5, reserva: 20, recarga: 2.6, disp: 0.002, alcance: 3200, vel: 0.9, arranque: 1.0, desc: 'Mata de un tiro, pero tarda un segundo en apuntar y es lentísima.' },
  escopeta: { nombre: 'Escopeta', dano: 13, cadencia: 1.1, cargador: 6, reserva: 30, recarga: 2.4, disp: 0.16, alcance: 560, vel: 1.0, perdigones: 8, caida: true, desc: 'Brutal de cerca, inútil de lejos.' },
  pistolas: { nombre: 'Pistolas dobles', dano: 14, cadencia: 8, cargador: 24, reserva: 120, recarga: 1.4, disp: 0.04, alcance: 1100, eficaz: 600, vel: 1.12, desc: 'Menos daño, pero corres más.' },
  subfusil: { nombre: 'Subfusil', dano: 11, cadencia: 12, cargador: 36, reserva: 144, recarga: 1.7, disp: 0.055, alcance: 1000, eficaz: 500, vel: 1.08, desc: 'Muy rápido de cerca, se abre de lejos.' },
  ballesta: { nombre: 'Ballesta', dano: 75, cadencia: 0.9, cargador: 1, reserva: 15, recarga: 1.1, disp: 0.004, alcance: 2400, vel: 1.0, atraviesa: true, desc: 'Flechas que atraviesan a dos enemigos en fila.' },
};
const CUCHILLO = { dano: 70, espalda: 100, alcance: 85, cono: 0.75, recarga: 0.6 };
const REGLAS = { saltar: 'b', empujar: null };   // B = saltar

const POTENCIADORES = {
  marcar:    { nombre: 'Marcar', dur: 12, desc: 'Al que golpees lo ve todo tu equipo' },
  veloz:     { nombre: 'Velocidad x2', dur: 8 },
  rafaga:    { nombre: 'Disparo x2', dur: 8 },
  radar:     { nombre: 'Radar', dur: 12, desc: 'Ves a los rivales cercanos en el mapa' },
  escudo:    { nombre: 'Escudo', dur: 20 },
  curacion:  { nombre: 'Curación', dur: 0 },
  invisible: { nombre: 'Invisible', dur: 5 },
  infinita:  { nombre: 'Munición infinita', dur: 10 },
  minas:     { nombre: 'Minas', dur: 8, desc: 'Vas soltando minas detrás de ti' },
  pegamento: { nombre: 'Pegamento', dur: 12, desc: 'Tus balas frenan a los rivales' },
  huellas:   { nombre: 'Huellas', dur: 15, desc: 'Ves el rastro de los rivales' },
};

const info = {
  id: 'bandera',
  nombre: 'Captura la bandera',
  minJugadores: 1,
  botones: [{ id: 'a', texto: 'DISPARAR' }, { id: 'b', texto: 'SALTAR' }, { id: 'c', texto: 'CUCHILLO' }],
  ajustes: [
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar',
      opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'capturas', nombre: 'Capturas para ganar', tipo: 'opciones', defecto: 3,
      opciones: [{ v: 2, t: '2' }, { v: 3, t: '3' }, { v: 5, t: '5' }] },
    { clave: 'duracion', nombre: 'Duración', tipo: 'opciones', defecto: 300,
      opciones: [{ v: 180, t: '3 min' }, { v: 300, t: '5 min' }, { v: 480, t: '8 min' }] },
    { clave: 'potenciadores', nombre: 'Potenciadores', tipo: 'interruptor', defecto: true },
  ],
  equipos() {
    return [
      { id: 'rojo', nombre: 'Rojos', color: '#ff4d6d' },
      { id: 'azul', nombre: 'Azules', color: '#4cc9f0' },
    ];
  },
};

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (l) => l[Math.floor(Math.random() * l.length)];
const otro = (eq) => (eq === 'rojo' ? 'azul' : 'rojo');

class Juego {
  constructor(ajustes, jugadores) {
    this.ajustes = ajustes;
    const id = ajustes.mapa === 'azar' ? azar(Object.keys(MAPAS)) : ajustes.mapa;
    this.mapa = construirMapa(id, jugadores.length);
    const BASE = this.mapa.bases;
    this.eventos = [];
    this.tiempo = 0;
    this.fase = 'juego';
    this.tFase = 0;
    this.subita = false;
    this.marcador = { rojo: 0, azul: 0 };
    this.banderas = {
      rojo: { estado: 'base', x: BASE.rojo.x, y: BASE.rojo.y, por: null, t: 0 },
      azul: { estado: 'base', x: BASE.azul.x, y: BASE.azul.y, por: null, t: 0 },
    };
    this.puntosPot = this.mapa.potenciadores.map((p) => ({ ...p, tipo: azar(Object.keys(POTENCIADORES)), activo: true, t: 0 }));
    this.puntosMun = this.mapa.municion.map((p) => ({ ...p, activo: true, t: 0 }));
    this.minas = [];
    this.idMina = 0;
    this.jugadores = new Map();
    jugadores.forEach((j) => this.anadirJugador(j));
  }

  // ============================================================
  //  Jugadores
  // ============================================================
  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    const j = {
      id: d.id, nombre: d.nombre, equipo: d.equipo || 'rojo',
      entrada: { x: 0, y: 0, a: false, b: false, c: false, r: 0, p: 0 },
      x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, empujon: 0, recarga: 0, mareo: 0, cdTrampolin: 0,
      antA: false, antB: false, dir: { x: 1, y: 0 }, mult: 1,
      giro: 0, incl: 0, principal: 'rifle', armas: [], actual: 0, mun: {},
      vida: VIDA, escudo: 0, muerto: 0, proteccion: 0, cdDisparo: 0, recargando: 0, giroMinigun: 0, cdCuchillo: 0,
      antC: false, antBc: false, pot: {}, marcado: 0, lento: 0, cdMina: 0, ultimoDano: null,
      stats: { bajas: 0, muertes: 0, capturas: 0, robos: 0, devueltas: 0, cuchilladas: 0, disparos: 0, aciertos: 0, potenciadores: 0, sniper: 0, mejorRacha: 0 },
      racha: 0,
    };
    this.jugadores.set(d.id, j);
    this.prepararArmas(j);
    this.reaparecer(j);
  }

  quitarJugador(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    this.soltarBandera(j);
    this.jugadores.delete(id);
  }

  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = e; }

  // Elegir arma (en cualquier momento; se aplica al reaparecer, o al momento si estás en tu base)
  accion(id, d) {
    const j = this.jugadores.get(id);
    if (!j || !d) return;
    if (d.t === 'arma' && ARMAS[d.arma]) {
      j.principal = d.arma;
      const enBase = Math.hypot(j.x - this.mapa.bases[j.equipo].x, j.y - this.mapa.bases[j.equipo].y) < 260;
      if (j.muerto > 0 || enBase) this.prepararArmas(j);
    }
  }

  // Llevas SOLO el arma que has elegido y el cuchillo (botón CAMBIAR)
  prepararArmas(j) {
    j.armas = [j.principal, 'cuchillo'];
    j.actual = 0;
    j.mun = { [j.principal]: { c: ARMAS[j.principal].cargador, r: ARMAS[j.principal].reserva } };
    j.recargando = 0;
  }

  conCuchillo(j) { return j.armas[j.actual] === 'cuchillo'; }

  reaparecer(j) {
    const b = this.mapa.bases[j.equipo];
    const sx = j.equipo === 'rojo' ? 1 : -1;
    for (let k = 0; k < 20; k++) {
      const x = b.x + sx * (Math.random() * 120 - 20), y = b.y + (Math.random() - 0.5) * 380;
      if (!this.mapa.cajas.some((r) => Math.abs(x - r.x) < r.w / 2 + R + 5 && Math.abs(y - r.y) < r.h / 2 + R + 5)) { j.x = x; j.y = y; break; }
    }
    j.vx = j.vy = 0;
    j.giro = j.equipo === 'rojo' ? 0 : Math.PI;
    j.vida = VIDA; j.escudo = 0; j.muerto = 0; j.proteccion = 2; j.pot = {}; j.marcado = 0; j.lento = 0;
    this.prepararArmas(j);
  }

  // ============================================================
  //  Daño
  // ============================================================
  danar(vic, ata, dano, como) {
    if (vic.muerto > 0 || vic.proteccion > 0) return;
    if (ata && ata.equipo === vic.equipo) return;   // sin fuego amigo
    if (vic.escudo > 0) { const q = Math.min(vic.escudo, dano); vic.escudo -= q; dano -= q; }
    vic.vida -= dano;
    vic.ultimoDano = ata ? ata.id : null;
    if (ata) {
      ata.stats.aciertos++;
      if (ata.pot.marcar > 0) vic.marcado = 8;
      if (ata.pot.pegamento > 0) vic.lento = 2;
    }
    this.eventos.push({ t: 'herido', id: vic.id, de: ata ? ata.id : null, d: Math.round(dano), x: r1(vic.x), y: r1(vic.y) });
    if (vic.vida <= 0) this.matar(vic, ata, como);
  }

  matar(vic, ata, como) {
    vic.vida = 0;
    vic.muerto = T_REAPARECER;
    vic.stats.muertes++;
    const corta = vic.racha || 0;   // la racha que tenía la víctima (¡se la han cortado!)
    vic.racha = 0;
    let racha = 0;
    if (ata && ata !== vic) {
      ata.stats.bajas++; if (como === 'sniper') ata.stats.sniper++; if (como === 'cuchillo') ata.stats.cuchilladas++;
      ata.racha = (ata.racha || 0) + 1; racha = ata.racha;
      ata.stats.mejorRacha = Math.max(ata.stats.mejorRacha, racha);
    }
    const primera = !this.hayBajas && !!ata && ata !== vic;
    if (primera) this.hayBajas = true;
    this.soltarBandera(vic);
    this.eventos.push({ t: 'baja', id: vic.id, de: ata ? ata.id : null, como, racha, corta, primera, x: r1(vic.x), y: r1(vic.y) });
  }

  // ============================================================
  //  Disparar
  // ============================================================
  disparar(j) {
    const nombreArma = j.principal, A = ARMAS[nombreArma], m = j.mun[nombreArma];
    if (m.c <= 0) { if (j.recargando === 0 && m.r > 0) j.recargando = A.recarga; return; }
    if (!(j.pot.infinita > 0)) m.c--;
    j.cdDisparo = 1 / (A.cadencia * (j.pot.rafaga > 0 ? 2 : 1));
    j.stats.disparos++;
    const n = A.perdigones || 1;
    const lineas = [];
    for (let k = 0; k < n; k++) {
      const a = j.giro + (Math.random() - 0.5) * 2 * A.disp;
      const dx = Math.cos(a), dy = Math.sin(a);
      const ox = j.x + dx * (R - 4), oy = j.y + dy * (R - 4);
      const pared = primeraPared(this.mapa.cajas, ox, oy, dx, dy, A.alcance);
      // enemigos que corta el rayo, del más cercano al más lejano
      const tocados = [];
      for (const o of this.jugadores.values()) {
        if (o === j || o.muerto > 0 || o.equipo === j.equipo) continue;
        const t = rayoCirculo(ox, oy, dx, dy, o.x, o.y, R + AYUDA_APUNTAR);
        if (t < pared) tocados.push({ o, t });
      }
      tocados.sort((p, q) => p.t - q.t);
      let fin = pared;
      const cuantos = A.atraviesa ? 2 : 1;
      for (const { o, t } of tocados.slice(0, cuantos)) {
        let dano = A.dano;
        if (A.caida) dano *= Math.max(0.25, 1 - Math.max(0, t - 220) / 420);   // la escopeta pierde fuerza
        else if (A.eficaz && t > A.eficaz) dano *= 0.6;                         // de lejos, menos daño
        this.danar(o, j, dano, nombreArma);
        fin = t;
      }
      lineas.push([r2(a), Math.round(fin), tocados.length ? 1 : 0]);
    }
    this.eventos.push({ t: 'disparo', id: j.id, arma: nombreArma, x: r1(j.x), y: r1(j.y), l: lineas });
    if (m.c <= 0 && m.r > 0) j.recargando = A.recarga;
  }

  cuchillada(j) {
    j.cdCuchillo = CUCHILLO.recarga;
    j.empujon = 0.12; j.vx = Math.cos(j.giro) * 10; j.vy = Math.sin(j.giro) * 10;   // un pasito hacia delante
    let mejor = null, dm = CUCHILLO.alcance + R;
    for (const o of this.jugadores.values()) {
      if (o === j || o.muerto > 0 || o.equipo === j.equipo) continue;
      const dx = o.x - j.x, dy = o.y - j.y, d = Math.hypot(dx, dy);
      if (d > dm) continue;
      if (Math.abs(envolver(Math.atan2(dy, dx) - j.giro)) > CUCHILLO.cono) continue;
      mejor = o; dm = d;
    }
    this.eventos.push({ t: 'cuchillo', id: j.id, x: r1(j.x), y: r1(j.y), toca: mejor ? 1 : 0 });
    if (!mejor) return;
    // ¿por la espalda? (el rival mira hacia donde vas tú)
    const espalda = Math.abs(envolver(mejor.giro - Math.atan2(mejor.y - j.y, mejor.x - j.x))) < 1.0;
    this.danar(mejor, j, espalda ? CUCHILLO.espalda : CUCHILLO.dano, 'cuchillo');
  }

  // ============================================================
  //  Banderas
  // ============================================================
  soltarBandera(j) {
    for (const eq of ['rojo', 'azul']) {
      const b = this.banderas[eq];
      if (b.estado === 'llevada' && b.por === j.id) {
        b.estado = 'suelo'; b.por = null; b.x = j.x; b.y = j.y; b.t = T_BANDERA_SUELO;
        this.eventos.push({ t: 'banderaSuelta', eq, id: j.id });
      }
    }
  }

  devolver(eq, por = null) {
    const b = this.banderas[eq];
    b.estado = 'base'; b.por = null; b.x = this.mapa.bases[eq].x; b.y = this.mapa.bases[eq].y;
    if (por) por.stats.devueltas++;
    this.eventos.push({ t: 'banderaVuelve', eq, id: por ? por.id : null });
  }

  revisarBanderas(dt) {
    for (const eq of ['rojo', 'azul']) {
      const b = this.banderas[eq];
      if (b.estado === 'suelo') {
        b.t -= dt;
        if (b.t <= 0) { this.devolver(eq); continue; }
      }
      if (b.estado === 'llevada') {
        const j = this.jugadores.get(b.por);
        if (!j || j.muerto > 0) { if (j) this.soltarBandera(j); else this.devolver(eq); continue; }
        b.x = j.x; b.y = j.y;
        // ¿Captura? Llega a su base con su propia bandera en casa
        const casa = this.mapa.bases[j.equipo];
        if (Math.hypot(j.x - casa.x, j.y - casa.y) < 90 && this.banderas[j.equipo].estado === 'base') {
          this.marcador[j.equipo]++;
          j.stats.capturas++;
          this.eventos.push({ t: 'captura', id: j.id, eq: j.equipo });
          this.devolver(eq);
          if (this.marcador[j.equipo] >= this.ajustes.capturas || this.subita) this.terminar(j.equipo);
        }
        continue;
      }
      // en la base o en el suelo: ¿quién la toca?
      for (const j of this.jugadores.values()) {
        if (j.muerto > 0 || Math.hypot(j.x - b.x, j.y - b.y) > R + 34) continue;
        if (j.equipo !== eq) {
          if (this.llevaAlgo(j)) continue;
          if (b.estado === 'base') j.stats.robos++;
          b.estado = 'llevada'; b.por = j.id;
          this.eventos.push({ t: 'banderaCogida', eq, id: j.id });
          break;
        } else if (b.estado === 'suelo') {
          this.devolver(eq, j);
          break;
        }
      }
    }
  }

  llevaAlgo(j) { return ['rojo', 'azul'].some((eq) => this.banderas[eq].estado === 'llevada' && this.banderas[eq].por === j.id); }

  terminar(ganador) {
    this.fase = 'fin'; this.tFase = 0; this.ganador = ganador;
    this.eventos.push({ t: 'fin', gana: ganador });
  }

  // ============================================================
  //  Potenciadores, munición y minas
  // ============================================================
  revisarRecogidas(dt) {
    for (const p of this.puntosPot) {
      if (!p.activo) { p.t -= dt; if (p.t <= 0) { p.activo = true; p.tipo = azar(Object.keys(POTENCIADORES)); } continue; }
      if (!this.ajustes.potenciadores) continue;
      const j = [...this.jugadores.values()].find((q) => q.muerto === 0 && Math.hypot(q.x - p.x, q.y - p.y) < R + 30);
      if (!j) continue;
      p.activo = false; p.t = 20;
      j.stats.potenciadores++;
      if (p.tipo === 'curacion') j.vida = Math.min(VIDA, j.vida + 60);
      else if (p.tipo === 'escudo') { j.escudo = 50; j.pot.escudo = POTENCIADORES.escudo.dur; }
      else j.pot[p.tipo] = POTENCIADORES[p.tipo].dur;
      this.eventos.push({ t: 'potenciador', id: j.id, tipo: p.tipo, x: r1(p.x), y: r1(p.y) });
    }
    for (const p of this.puntosMun) {
      if (!p.activo) { p.t -= dt; if (p.t <= 0) p.activo = true; continue; }
      const j = [...this.jugadores.values()].find((q) => q.muerto === 0 && Math.hypot(q.x - p.x, q.y - p.y) < R + 30);
      if (!j) continue;
      p.activo = false; p.t = 15;
      j.mun[j.principal].r = ARMAS[j.principal].reserva;
      this.eventos.push({ t: 'municion', id: j.id, x: r1(p.x), y: r1(p.y) });
    }
    // minas
    for (const mi of this.minas) {
      mi.armada -= dt;
      if (mi.armada > 0) continue;
      const pisa = [...this.jugadores.values()].find((q) => q.muerto === 0 && q.equipo !== mi.eq && Math.hypot(q.x - mi.x, q.y - mi.y) < 70);
      if (!pisa) continue;
      mi.boom = true;
      const dueno = this.jugadores.get(mi.de);
      this.eventos.push({ t: 'mina', x: r1(mi.x), y: r1(mi.y) });
      for (const q of this.jugadores.values()) {
        if (q.muerto > 0 || q.equipo === mi.eq) continue;
        const d = Math.hypot(q.x - mi.x, q.y - mi.y);
        if (d < 170) this.danar(q, dueno || null, 75 * (1 - d / 260), 'mina');
      }
    }
    this.minas = this.minas.filter((mi) => !mi.boom);
  }

  // ============================================================
  //  Un paso (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.tFase += dt;
    if (this.fase === 'fin') return;
    this.tiempo += dt;
    const quieto = { x: 0, y: 0, a: false, b: false, c: false, r: 0, p: 0 };

    for (const j of this.jugadores.values()) {
      if (j.muerto > 0) {
        j.muerto -= dt;
        if (j.muerto <= 0) { this.reaparecer(j); this.eventos.push({ t: 'reaparece', id: j.id }); }
        continue;
      }
      for (const k of Object.keys(j.pot)) { j.pot[k] -= dt; if (j.pot[k] <= 0) delete j.pot[k]; }
      if (!j.pot.escudo) j.escudo = 0;
      j.proteccion = Math.max(0, j.proteccion - dt);
      j.marcado = Math.max(0, j.marcado - dt);
      j.lento = Math.max(0, j.lento - dt);
      j.cdDisparo = Math.max(0, j.cdDisparo - dt);
      j.cdCuchillo = Math.max(0, j.cdCuchillo - dt);
      const e = j.entrada || quieto;
      j.giro = e.r || 0; j.incl = e.p || 0;
      // recarga (del arma de fuego, aunque lleves el cuchillo en la mano)
      const nombreArma = j.principal, A = ARMAS[nombreArma];
      if (j.recargando > 0 && j.mun[nombreArma]) {
        j.recargando -= dt;
        if (j.recargando <= 0) {
          j.recargando = 0;
          const m = j.mun[nombreArma], falta = A.cargador - m.c, pone = Math.min(falta, m.r);
          m.c += pone; m.r -= pone;
        }
      }
      // cambiar de arma
      if (e.c && !j.antC) { j.actual = 1 - j.actual; j.giroMinigun = 0; this.eventos.push({ t: 'cambia', id: j.id, ar: j.armas[j.actual] }); }
      j.antC = !!e.c;
      // botón A: disparar (manteniendo pulsado; la minigun y el sniper tienen que "arrancar")
      // o, con el cuchillo en la mano, cuchillada
      if (this.conCuchillo(j)) {
        if (e.a && !j.antBc && j.cdCuchillo === 0) { if (j.proteccion > 0) j.proteccion = 0; this.cuchillada(j); }
        j.antBc = !!e.a;
        j.giroMinigun = 0;
      } else if (e.a) {
        if (j.proteccion > 0) j.proteccion = 0;   // si disparas pierdes la protección de reaparecer
        j.giroMinigun = Math.min(1, j.giroMinigun + dt / (ARMAS[j.principal].arranque || 0.001));
        if (j.cdDisparo === 0 && j.recargando === 0 && j.giroMinigun >= 1) this.disparar(j);
      } else j.giroMinigun = Math.max(0, j.giroMinigun - dt * 2);
      // minas
      if (j.pot.minas > 0) {
        j.cdMina -= dt;
        if (j.cdMina <= 0) { j.cdMina = 2.5; this.minas.push({ id: ++this.idMina, x: j.x, y: j.y, eq: j.equipo, de: j.id, armada: 1 }); }
      }
      // movimiento: el joystick es relativo a donde miras
      const ent = girarEntrada({ x: e.x, y: e.y, b: !!e.b }, j.giro);   // B = saltar
      j.mult = this.multVel(j);
      pasoJugador(j, ent, this.mapa, dt, REGLAS);
      moverYChocar(j, this.mapa, 0);
    }
    // que los jugadores no se atraviesen
    const vivos = [...this.jugadores.values()].filter((j) => j.muerto <= 0);
    for (let i = 0; i < vivos.length; i++) for (let k = i + 1; k < vivos.length; k++) {
      const a = vivos[i], b = vivos[k];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < R * 2) { const e = (R * 2 - d) / 2; a.x -= (dx / d) * e; a.y -= (dy / d) * e; b.x += (dx / d) * e; b.y += (dy / d) * e; }
    }
    this.revisarBanderas(dt);
    this.revisarRecogidas(dt);

    // tiempo
    if (!this.subita && this.tiempo >= this.ajustes.duracion) {
      if (this.marcador.rojo !== this.marcador.azul) this.terminar(this.marcador.rojo > this.marcador.azul ? 'rojo' : 'azul');
      else { this.subita = true; this.eventos.push({ t: 'subita' }); }
    }
    if (this.subita && this.tiempo >= this.ajustes.duracion + 180) this.terminar(null);   // empate final
  }

  multVel(j) {
    let k = this.conCuchillo(j) ? 1.12 : ARMAS[j.principal].vel;   // con el cuchillo corres más
    if (j.pot.veloz > 0) k *= 2;
    if (j.lento > 0) k *= 0.55;
    return k;
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    const m = this.mapa;
    return {
      modo: 'bandera',
      mapa: { id: m.id, nombre: m.nombre, ancho: m.ancho, alto: m.alto, cajas: m.cajas, tema: m.tema, bases: m.bases },
      municion: m.municion, puntosPot: m.potenciadores,
      botones: info.botones,
      reglas: REGLAS,
      armas: ARMAS, potenciadores: POTENCIADORES,
      capturas: this.ajustes.capturas, tReaparecer: T_REAPARECER,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      const nombreArma = j.armas[j.actual];
      const m = j.mun[j.principal];
      jug.push({
        id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), vx: r1(j.vx), vy: r1(j.vy), vz: 0, c: 'feliz',
        m: j.muerto > 0 ? 1 : 0, r: r2(j.giro), p: r2(j.incl), eq: j.equipo,
        v: Math.max(0, Math.round(j.vida)), es: Math.round(j.escudo), ar: nombreArma, pr: j.principal,
        mu: [m.c, m.r], rc: j.recargando > 0 ? r2(j.recargando / ARMAS[j.principal].recarga) : 0,
        pw: Object.keys(j.pot), mk: j.marcado > 0 ? 1 : 0, mt: j.muerto > 0 ? r1(j.muerto) : 0,
        pt: j.proteccion > 0 ? 1 : 0, mul: r2(j.mult), cc: j.cdCuchillo > 0 ? r2(j.cdCuchillo / CUCHILLO.recarga) : 0,
        gm: nombreArma !== 'cuchillo' && ARMAS[nombreArma].arranque && j.entrada.a && j.giroMinigun < 1 ? r2(j.giroMinigun) : 0,
        k: j.stats.bajas, d: j.stats.muertes,
      });
    }
    const b = (eq) => { const q = this.banderas[eq]; return [q.estado === 'base' ? 0 : q.estado === 'llevada' ? 1 : 2, r1(q.x), r1(q.y), q.por, r1(q.t)]; };
    return {
      t: Date.now(), tj: r2(this.tiempo),
      tiempo: this.subita ? null : Math.max(0, Math.ceil(this.ajustes.duracion - this.tiempo)),
      f: this.fase === 'juego' ? 'juego' : this.fase,
      j: jug,
      ban: { rojo: b('rojo'), azul: b('azul') },
      sc: this.marcador, su: this.subita ? 1 : 0,
      pot: this.puntosPot.map((p) => (p.activo ? p.tipo : null)),
      mun: this.puntosMun.map((p) => (p.activo ? 1 : 0)),
      mi: this.minas.map((q) => [q.id, r1(q.x), r1(q.y), q.eq]),
      gana: this.fase === 'fin' ? this.ganador : undefined,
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
    premio('Ladrón de banderas', (n) => pl(n, 'captura', 'capturas'), 'capturas');
    premio('Rambo', (n) => pl(n, 'baja', 'bajas'), 'bajas');
    premio('Imparable', (n) => `Racha de ${pl(n, 'baja', 'bajas')} sin morir`, 'mejorRacha');
    premio('Chef', (n) => pl(n, 'cuchillada mortal', 'cuchilladas mortales'), 'cuchilladas');
    premio('Ojo de halcón', (n) => pl(n, 'baja con sniper', 'bajas con sniper'), 'sniper');
    premio('Guardián', (n) => `Ha devuelto la bandera ${pl(n, 'vez', 'veces')}`, 'devueltas');
    premio('Gatillo fácil', (n) => pl(n, 'disparo', 'disparos'), 'disparos');
    premio('Carne de cañón', (n) => `Ha muerto ${pl(n, 'vez', 'veces')}`, 'muertes');
    premio('Coleccionista', (n) => pl(n, 'potenciador', 'potenciadores'), 'potenciadores');
    // ranking: el equipo ganador primero; dentro, por capturas y bajas
    const punt = (j) => (j.equipo === this.ganador ? 1000 : 0) + j.stats.capturas * 50 + j.stats.bajas * 5 - j.stats.muertes;
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    const ranking = niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id));
    return { titulo: 'Captura la bandera', premios, ranking };
  }

  destruir() {}
}

module.exports = { info, Juego, ARMAS };
