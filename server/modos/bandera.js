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
//  · Sala de bombas: al lado de cada base hay una caseta con una
//    consola. Desde dentro se elige un punto del mapa y a los 5 s cae
//    ahí una bomba que elimina a TODO el que siga en la zona (también a
//    los de tu equipo). Sale el aviso para todos y hay que esperar un
//    rato entre bomba y bomba.
//  · Se gana con 3 capturas o con más capturas a los 5 minutos
//    (empate -> muerte súbita: la siguiente captura gana).
// ============================================================

const { fps, bandera: comp } = require('../compartido');
const { BAN, pasoBandera, direccion, primera3, rayoJugador, FLECHA, posFlecha } = comp;
const { girarEntrada, envolver } = fps;
const { MAPAS, construirMapa } = require('./bandera-mapas');

const R = BAN.R;
const AYUDA_APUNTAR = 4;         // px extra de "radio" al disparar (poquito: hay que apuntar de verdad)
const CABEZA = 52;               // por encima de esta altura (desde los pies) es un tiro en la cabeza
const REBOBINAR = 350;           // ms: lo máximo que se retrocede para comprobar un disparo (por la red)
const T_REAPARECER = 5;
const T_BANDERA_SUELO = 5;
const VIDA = 100;

// Armas: daño por bala, cadencia (disparos/s), cargador, reserva, recarga (s),
// dispersión (rad), alcance (px), velocidad al moverte, perdigones.
//   semi: un disparo por cada pulsación (las demás, manteniendo pulsado)
//   mira: aumento al APUNTAR (x veces) · cabeza: multiplicador en la cabeza
const ARMAS = {
  rifle:    { nombre: 'Rifle', dano: 15, cadencia: 8, cargador: 30, reserva: 120, recarga: 1.9, disp: 0.022, alcance: 2400, eficaz: 1100, vel: 1.0, mira: 1.6, cabeza: 1.6, desc: 'Equilibrado. Bueno a media distancia.' },
  arco:     { nombre: 'Arco', dano: 95, cadencia: 1.6, cargador: 1, reserva: 24, recarga: 0.55, disp: 0, alcance: 3000, vel: 1.05, mira: 1.4, cabeza: 1.5, tensa: true, desc: 'Mantén para tensar y suelta para lanzar. Silencioso; la flecha cae un poco.' },
  sniper:   { nombre: 'Sniper', dano: 85, cadencia: 0.75, cargador: 5, reserva: 20, recarga: 2.6, disp: 0.05, dispMira: 0.0005, alcance: 4000, vel: 0.9, mira: 4, cabeza: 2, semi: true, desc: 'Apunta con la mira: a la cabeza, mata de un tiro. Sin mira no aciertas.' },
  escopeta: { nombre: 'Escopeta', dano: 13, cadencia: 1.15, cargador: 6, reserva: 30, recarga: 2.4, disp: 0.13, alcance: 640, vel: 1.0, perdigones: 8, caida: true, mira: 1.25, cabeza: 1.2, semi: true, desc: 'Brutal de cerca, inútil de lejos.' },
  subfusil: { nombre: 'Subfusil', dano: 11, cadencia: 12, cargador: 36, reserva: 144, recarga: 1.7, disp: 0.045, alcance: 1500, eficaz: 550, vel: 1.08, mira: 1.35, cabeza: 1.5, desc: 'Muy rápido de cerca, se abre de lejos.' },
  pistolas: { nombre: 'Pistolas dobles', dano: 24, cadencia: 7, cargador: 24, reserva: 120, recarga: 1.4, disp: 0.03, alcance: 1500, eficaz: 700, vel: 1.12, mira: 1.3, cabeza: 1.6, semi: true, desc: 'Un tiro por toque: cuanto más rápido le des, mejor. Corres más.' },
  ballesta: { nombre: 'Ballesta', dano: 78, cadencia: 0.9, cargador: 1, reserva: 15, recarga: 1.5, disp: 0.004, alcance: 3000, vel: 1.0, atraviesa: true, mira: 2, cabeza: 1.5, semi: true, desc: 'Virotes que atraviesan a dos enemigos en fila.' },
  minigun:  { nombre: 'Minigun', dano: 10, cadencia: 20, cargador: 120, reserva: 240, recarga: 3.6, disp: 0.055, alcance: 1800, eficaz: 750, vel: 0.72, arranque: 0.35, mira: 1.25, cabeza: 1.3, desc: 'Lluvia de balas, pero pesa (vas lento) y tarda en arrancar.' },
};
// La espada (por dentro se sigue llamando 'cuchillo'). golpe: cuánto tarda la hoja en pasar por delante;
// punta: hasta dónde llega desde donde estés en ese momento (la estocada ya te ha llevado hacia delante)
const CUCHILLO = { dano: 70, espalda: 100, alcance: 85, cono: 0.75, recarga: 0.6, golpe: 0.14, punta: 44 };
const BOMBA = { AVISO: 5, RADIO: 290, PRIMERA: 15 };   // s de aviso, px de radio y s que hay que esperar al empezar
const REGLAS = { saltar: 'b', empujar: null };   // B = saltar (la física propia está en compartido/bandera.mjs)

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
  botones: [{ id: 'a', texto: 'DISPARAR' }, { id: 'b', texto: 'SALTAR' }, { id: 'd', texto: 'APUNTAR', alterna: true }, { id: 'c', texto: 'ESPADA' }, { id: 'e', texto: 'RECARGAR' }, { id: 'a2', texto: 'FUEGO', como: 'a', lado: 'izq' }],
  ajustes: [
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar',
      opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'capturas', nombre: 'Capturas para ganar', tipo: 'opciones', defecto: 3,
      opciones: [{ v: 2, t: '2' }, { v: 3, t: '3' }, { v: 5, t: '5' }] },
    { clave: 'duracion', nombre: 'Duración', tipo: 'opciones', defecto: 300,
      opciones: [{ v: 180, t: '3 min' }, { v: 300, t: '5 min' }, { v: 480, t: '8 min' }] },
    { clave: 'bombas', nombre: 'Sala de bombas', tipo: 'opciones', defecto: 45,
      opciones: [{ v: 0, t: 'Sin bombas' }, { v: 30, t: 'Una cada 30 s' }, { v: 45, t: 'Una cada 45 s' }, { v: 60, t: 'Una cada minuto' }] },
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
      rojo: { estado: 'base', x: BASE.rojo.x, y: BASE.rojo.y, z: 0, por: null, t: 0 },
      azul: { estado: 'base', x: BASE.azul.x, y: BASE.azul.y, z: 0, por: null, t: 0 },
    };
    this.puntosPot = this.mapa.potenciadores.map((p) => ({ ...p, tipo: azar(Object.keys(POTENCIADORES)), activo: true, t: 0 }));
    this.puntosMun = this.mapa.municion.map((p) => ({ ...p, activo: true, t: 0 }));
    this.minas = [];
    this.idMina = 0;
    this.bombas = [];
    this.idBomba = 0;
    this.esperaBomba = { rojo: BOMBA.PRIMERA, azul: BOMBA.PRIMERA };
    this.radioBomba = Math.round(BOMBA.RADIO * this.mapa.escala);
    this.flechas = [];
    this.idFlecha = 0;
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
      x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, suelo: 0, empujon: 0, esc: false, sinEsc: 0,
      antA: false, antB: false, antE: false, mult: 1, apunta: false, tension: 0, previo: [],
      giro: 0, incl: 0, principal: 'rifle', armas: [], actual: 0, mun: {},
      vida: VIDA, escudo: 0, muerto: 0, proteccion: 0, cdDisparo: 0, recargando: 0, giroMinigun: 0, cdCuchillo: 0,
      antC: false, antBc: false, pot: {}, marcado: 0, lento: 0, cdMina: 0, ultimoDano: null,
      stats: { bajas: 0, muertes: 0, cabezas: 0, flechazos: 0, capturas: 0, robos: 0, devueltas: 0, cuchilladas: 0, disparos: 0, aciertos: 0, potenciadores: 0, sniper: 0, mejorRacha: 0, bombazos: 0 },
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
      const enBase = Math.hypot(j.x - this.mapa.bases[j.equipo].x, j.y - this.mapa.bases[j.equipo].y) < 260;
      if (j.muerto > 0 || enBase) { j.principal = d.arma; j.proxima = null; this.prepararArmas(j); }
      else j.proxima = d.arma;           // lejos de la base: la tendrás al reaparecer
    }
    if (d.t === 'bomba') this.programarBomba(j, Number(d.x), Number(d.y));
  }

  // ============================================================
  //  Sala de bombas
  // ============================================================
  enSala(j) {
    const s = this.mapa.salas[j.equipo];
    return j.muerto <= 0 && j.z < 60 && Math.abs(j.x - s.x) < s.w / 2 && Math.abs(j.y - s.y) < s.h / 2;
  }

  programarBomba(j, x, y) {
    if (!this.ajustes.bombas || this.fase !== 'juego' || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!this.enSala(j) || this.esperaBomba[j.equipo] > 0) return;
    x = Math.max(0, Math.min(this.mapa.ancho, x)); y = Math.max(0, Math.min(this.mapa.alto, y));
    this.esperaBomba[j.equipo] = this.ajustes.bombas;
    const b = { id: ++this.idBomba, x, y, t: BOMBA.AVISO, eq: j.equipo, de: j.id };
    this.bombas.push(b);
    this.eventos.push({ t: 'bombaAviso', n: b.id, id: j.id, eq: j.equipo, x: r1(x), y: r1(y), s: BOMBA.AVISO });
  }

  revisarBombas(dt) {
    for (const eq of ['rojo', 'azul']) this.esperaBomba[eq] = Math.max(0, this.esperaBomba[eq] - dt);
    for (const b of this.bombas) {
      b.t -= dt;
      if (b.t > 0) continue;
      const dueno = this.jugadores.get(b.de), caen = [];
      // da igual el equipo, la vida, el escudo o estar bajo techo: si sigues en la zona, caes
      // (menos los que acaban de reaparecer, que todavía están protegidos)
      for (const q of this.jugadores.values()) if (q.muerto <= 0 && q.proteccion <= 0 && Math.hypot(q.x - b.x, q.y - b.y) <= this.radioBomba) caen.push(q);
      this.eventos.push({ t: 'bombaCae', n: b.id, id: b.de, eq: b.eq, x: r1(b.x), y: r1(b.y), k: caen.length });
      for (const q of caen) {
        const rival = q.equipo !== b.eq;
        if (rival && dueno) dueno.stats.bombazos++;
        this.matar(q, rival ? dueno || null : null, 'bomba', false, Math.atan2(q.y - b.y, q.x - b.x));
      }
      this.minas = this.minas.filter((mi) => Math.hypot(mi.x - b.x, mi.y - b.y) > this.radioBomba);
    }
    this.bombas = this.bombas.filter((b) => b.t > 0);
  }

  // Llevas SOLO el arma que has elegido y el cuchillo (botón CAMBIAR)
  prepararArmas(j) {
    j.armas = [j.principal, 'cuchillo'];
    j.actual = 0;
    j.mun = { [j.principal]: { c: ARMAS[j.principal].cargador, r: ARMAS[j.principal].reserva } };
    j.recargando = 0; j.tension = 0;
  }

  conCuchillo(j) { return j.armas[j.actual] === 'cuchillo'; }

  reaparecer(j) {
    const b = this.mapa.bases[j.equipo];
    const sx = j.equipo === 'rojo' ? 1 : -1;
    for (let k = 0; k < 20; k++) {
      const x = b.x + sx * (Math.random() * 120 - 20), y = b.y + (Math.random() - 0.5) * 380;
      if (!this.mapa.cajas.some((r) => (r.z0 || 0) < 70 && Math.abs(x - r.x) < r.w / 2 + R + 5 && Math.abs(y - r.y) < r.h / 2 + R + 5)) { j.x = x; j.y = y; break; }
    }
    j.vx = j.vy = 0; j.z = 0; j.vz = 0; j.suelo = 0; j.esc = false; j.previo = [];
    j.giro = j.equipo === 'rojo' ? 0 : Math.PI;
    j.vida = VIDA; j.escudo = 0; j.muerto = 0; j.proteccion = 2; j.pot = {}; j.marcado = 0; j.lento = 0;
    if (j.proxima) { j.principal = j.proxima; j.proxima = null; }
    this.prepararArmas(j);
  }

  // ============================================================
  //  Daño
  // ============================================================
  // ang: hacia dónde empuja el golpe (para que el cuerpo reaccione y caiga hacia ese lado)
  danar(vic, ata, dano, como, cabeza = false, ang = null) {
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
    if (ang === null) ang = ata && ata !== vic ? Math.atan2(vic.y - ata.y, vic.x - ata.x) : vic.giro + Math.PI;
    this.eventos.push({ t: 'herido', id: vic.id, de: ata ? ata.id : null, d: Math.round(dano), x: r1(vic.x), y: r1(vic.y), z: r1(vic.z), cb: cabeza ? 1 : 0, a: r2(ang), como });
    if (cabeza && ata) ata.stats.cabezas++;
    if (vic.vida <= 0) this.matar(vic, ata, como, cabeza, ang);
  }

  matar(vic, ata, como, cabeza = false, ang = null) {
    vic.corte = null;
    vic.vida = 0;
    vic.muerto = T_REAPARECER;
    vic.stats.muertes++;
    const corta = vic.racha || 0;   // la racha que tenía la víctima (¡se la han cortado!)
    vic.racha = 0;
    let racha = 0;
    if (ata && ata !== vic) {
      ata.stats.bajas++; if (como === 'sniper') ata.stats.sniper++; if (como === 'cuchillo') ata.stats.cuchilladas++; if (como === 'arco' || como === 'ballesta') ata.stats.flechazos++;
      ata.racha = (ata.racha || 0) + 1; racha = ata.racha;
      ata.stats.mejorRacha = Math.max(ata.stats.mejorRacha, racha);
    }
    const primera = !this.hayBajas && !!ata && ata !== vic;
    if (primera) this.hayBajas = true;
    this.soltarBandera(vic);
    this.eventos.push({ t: 'baja', id: vic.id, de: ata ? ata.id : null, como, racha, corta, primera, cb: cabeza ? 1 : 0, x: r1(vic.x), y: r1(vic.y), z: r1(vic.z),
      // s: número al azar para que todos los móviles vean la misma forma de caer
      a: r2(ang ?? vic.giro + Math.PI), r: r2(vic.giro), s: Math.floor(Math.random() * 1000) });
  }

  // ============================================================
  //  Disparar (en 3D: cuenta hacia dónde miras, también arriba y abajo)
  // ============================================================
  // dónde estaba cada rival cuando el que dispara lo vio en su pantalla
  dondeEstaba(o, cuando) {
    const h = o.previo;
    if (!cuando || !h.length || h[0].t > cuando) return cuando && h.length ? h[0] : o;
    for (let k = h.length - 1; k >= 0; k--) if (h[k].t <= cuando) {
      const a = h[k], b = h[k + 1]; if (!b) return o;
      const f = (cuando - a.t) / Math.max(1, b.t - a.t);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
    }
    return o;
  }

  gastar(j, A, m) {
    if (!(j.pot.infinita > 0)) m.c--;
    j.cdDisparo = 1 / (A.cadencia * (j.pot.rafaga > 0 ? 2 : 1));
    j.stats.disparos++;
  }

  disparar(j) {
    const nombreArma = j.principal, A = ARMAS[nombreArma], m = j.mun[nombreArma];
    if (m.c <= 0) { this.recargar(j); return; }
    this.gastar(j, A, m);
    const n = A.perdigones || 1;
    const lineas = [];
    // quieto y apuntando se acierta más; corriendo o en el aire, menos
    const corre = Math.hypot(j.vx, j.vy) > 2.5;
    let disp = j.apunta ? (A.dispMira ?? A.disp * 0.35) : A.disp * (corre ? 1.35 : 1);
    if (j.suelo === null && !j.esc) disp = Math.max(disp, 0.02) * 1.6;
    const cuando = j.entrada.tv ? Math.max(Date.now() - REBOBINAR, Math.min(Date.now(), j.entrada.tv)) : 0;
    const ox = j.x, oy = j.y, oz = j.z + BAN.OJO;
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * 6.28, rad = Math.sqrt(Math.random()) * disp;
      const d = direccion(j.giro + Math.cos(ang) * rad, j.incl + Math.sin(ang) * rad);
      const pared = primera3(this.mapa.cajas, ox, oy, oz, d, A.alcance);
      // enemigos que corta el rayo, del más cercano al más lejano
      const tocados = [];
      for (const o of this.jugadores.values()) {
        if (o === j || o.muerto > 0 || o.equipo === j.equipo) continue;
        const q = this.dondeEstaba(o, cuando);
        const t = rayoJugador(ox, oy, oz, d, q.x, q.y, q.z, R * 0.78 + AYUDA_APUNTAR, BAN.ALTO + 4);
        if (t < pared) tocados.push({ o, t, alto: oz + d.z * t - q.z });
      }
      tocados.sort((p, q) => p.t - q.t);
      let fin = pared, ultimo = null;
      for (const { o, t, alto } of tocados.slice(0, A.atraviesa ? 2 : 1)) {
        let dano = A.dano;
        if (A.caida) dano *= Math.max(0.25, 1 - Math.max(0, t - 220) / 420);   // la escopeta pierde fuerza
        else if (A.eficaz && t > A.eficaz) dano *= 0.6;                         // de lejos, menos daño
        const cabeza = alto > CABEZA;
        if (cabeza) dano *= A.cabeza || 1.5;
        this.danar(o, j, dano, nombreArma, cabeza, Math.atan2(d.y, d.x));
        fin = t; ultimo = o.id;
      }
      lineas.push([r2(Math.atan2(d.y, d.x)), r2(Math.asin(d.z)), Math.round(fin), tocados.length ? 1 : 0, ...(nombreArma === 'ballesta' && ultimo ? [ultimo] : [])]);
    }
    this.eventos.push({ t: 'disparo', id: j.id, arma: nombreArma, x: r1(j.x), y: r1(j.y), z: r1(j.z), l: lineas });
    if (m.c <= 0) this.recargar(j);
  }

  recargar(j) {
    const A = ARMAS[j.principal], m = j.mun[j.principal];
    if (j.recargando > 0 || m.r <= 0 || m.c >= A.cargador) return;
    j.recargando = A.recarga;
    if (A.recarga > 0.9) this.eventos.push({ t: 'recarga', id: j.id });
  }

  // El arco: una flecha de verdad, que vuela y cae
  lanzarFlecha(j) {
    const A = ARMAS.arco, m = j.mun.arco, k = Math.min(1, j.tension);
    j.tension = 0;
    if (k < 0.18 || m.c <= 0) return;
    this.gastar(j, A, m);
    const v = FLECHA.VMIN + (FLECHA.VMAX - FLECHA.VMIN) * k, d = direccion(j.giro, j.incl);
    const f = { id: ++this.idFlecha, de: j.id, eq: j.equipo, x: j.x + d.x * 20, y: j.y + d.y * 20, z: j.z + BAN.OJO - 3, vx: d.x * v, vy: d.y * v, vz: d.z * v, t: 0, dano: A.dano * (0.35 + 0.65 * k), tocados: new Set() };
    this.flechas.push(f);
    this.eventos.push({ t: 'flecha', id: j.id, n: f.id, x: r1(f.x), y: r1(f.y), z: r1(f.z), vx: Math.round(f.vx), vy: Math.round(f.vy), vz: Math.round(f.vz) });
    if (m.c <= 0) this.recargar(j);
  }

  moverFlechas(dt) {
    for (const f of this.flechas) {
      const a = posFlecha(f, f.t); f.t += dt; const b = posFlecha(f, f.t);
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1, d = { x: dx / L, y: dy / L, z: dz / L };
      let fin = primera3(this.mapa.cajas, a.x, a.y, a.z, d, L + 0.01), clava = fin <= L;
      if (b.x < 0 || b.y < 0 || b.x > this.mapa.ancho || b.y > this.mapa.alto || f.t > 4) { f.fuera = true; fin = 0; }
      const dueno = this.jugadores.get(f.de);
      for (const o of this.jugadores.values()) {
        if (o.muerto > 0 || o.equipo === f.eq) continue;
        const t = rayoJugador(a.x, a.y, a.z, d, o.x, o.y, o.z, R * 0.8 + 6, BAN.ALTO + 6);
        if (t > L || t > fin) continue;
        const cabeza = a.z + d.z * t - o.z > CABEZA;
        this.danar(o, dueno || null, f.dano * (cabeza ? ARMAS.arco.cabeza : 1), 'arco', cabeza, Math.atan2(d.y, d.x));
        f.fuera = true; this.eventos.push({ t: 'flechaFin', n: f.id, x: r1(a.x + d.x * t), y: r1(a.y + d.y * t), z: r1(a.z + d.z * t), c: 0, o: o.id });
        break;
      }
      if (!f.fuera && clava) { f.fuera = true; this.eventos.push({ t: 'flechaFin', n: f.id, x: r1(a.x + d.x * fin), y: r1(a.y + d.y * fin), z: r1(a.z + d.z * fin), c: 1 }); }
    }
    this.flechas = this.flechas.filter((f) => !f.fuera);
  }

  cuchillada(j) {
    j.cdCuchillo = CUCHILLO.recarga;
    j.empujon = 0.12; j.vx = Math.cos(j.giro) * 10; j.vy = Math.sin(j.giro) * 10;   // un pasito hacia delante
    // el corte da cuando pasa la hoja, no al pulsar (ver corte)
    j.nCorte = (j.nCorte || 0) + 1; j.corte = { t: CUCHILLO.golpe, x: j.x, y: j.y, giro: j.giro };
    this.eventos.push({ t: 'cuchillo', id: j.id, x: r1(j.x), y: r1(j.y), n: j.nCorte % 2 });
  }

  corte(j) {
    const c = j.corte; j.corte = null;
    let mejor = null, dm = Infinity;
    for (const o of this.jugadores.values()) {
      if (o === j || o.muerto > 0 || o.equipo === j.equipo || Math.abs(o.z - j.z) > 70) continue;
      // vale lo que tenías delante al empezar o lo que alcanza la hoja al final de la zancada
      const toca = (x, y, giro, max) => { const dx = o.x - x, dy = o.y - y; return Math.hypot(dx, dy) <= max && Math.abs(envolver(Math.atan2(dy, dx) - giro)) <= CUCHILLO.cono; };
      if (!toca(c.x, c.y, c.giro, CUCHILLO.alcance + R) && !toca(j.x, j.y, j.giro, CUCHILLO.punta + R)) continue;
      const d = Math.hypot(o.x - j.x, o.y - j.y); if (d < dm) { mejor = o; dm = d; }
    }
    if (!mejor) return;
    this.eventos.push({ t: 'tajo', id: j.id, x: r1(mejor.x), y: r1(mejor.y) });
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
        b.estado = 'suelo'; b.por = null; b.x = j.x; b.y = j.y; b.z = comp.sueloBan(this.mapa, j.x, j.y, j.z + 6); b.t = T_BANDERA_SUELO;
        this.eventos.push({ t: 'banderaSuelta', eq, id: j.id });
      }
    }
  }

  devolver(eq, por = null) {
    const b = this.banderas[eq];
    b.estado = 'base'; b.por = null; b.x = this.mapa.bases[eq].x; b.y = this.mapa.bases[eq].y; b.z = 0;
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
        b.x = j.x; b.y = j.y; b.z = j.z;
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
        if (j.muerto > 0 || Math.hypot(j.x - b.x, j.y - b.y) > R + 34 || Math.abs(j.z - b.z) > 70) continue;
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
      const j = [...this.jugadores.values()].find((q) => q.muerto === 0 && Math.hypot(q.x - p.x, q.y - p.y) < R + 30 && Math.abs(q.z - (p.z || 0)) < 60);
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
      const j = [...this.jugadores.values()].find((q) => q.muerto === 0 && Math.hypot(q.x - p.x, q.y - p.y) < R + 30 && Math.abs(q.z - (p.z || 0)) < 60);
      if (!j) continue;
      p.activo = false; p.t = 15;
      j.mun[j.principal].r = ARMAS[j.principal].reserva;
      this.eventos.push({ t: 'municion', id: j.id, x: r1(p.x), y: r1(p.y) });
    }
    // minas
    for (const mi of this.minas) {
      mi.armada -= dt;
      if (mi.armada > 0) continue;
      const pisa = [...this.jugadores.values()].find((q) => q.muerto === 0 && q.equipo !== mi.eq && Math.hypot(q.x - mi.x, q.y - mi.y) < 70 && Math.abs(q.z - mi.z) < 40);
      if (!pisa) continue;
      mi.boom = true;
      const dueno = this.jugadores.get(mi.de);
      this.eventos.push({ t: 'mina', x: r1(mi.x), y: r1(mi.y), z: r1(mi.z) });
      for (const q of this.jugadores.values()) {
        if (q.muerto > 0 || q.equipo === mi.eq) continue;
        const d = Math.hypot(q.x - mi.x, q.y - mi.y, q.z - mi.z);
        if (d < 170) this.danar(q, dueno || null, 75 * (1 - d / 260), 'mina', false, Math.atan2(q.y - mi.y, q.x - mi.x));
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
      if (j.corte && (j.corte.t -= dt) <= 0) this.corte(j);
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
      // cambiar de arma (C) y recargar (E)
      if (e.c && !j.antC) { j.actual = 1 - j.actual; j.giroMinigun = 0; j.tension = 0; this.eventos.push({ t: 'cambia', id: j.id, ar: j.armas[j.actual] }); }
      j.antC = !!e.c;
      if (e.e && !j.antE && !this.conCuchillo(j)) this.recargar(j);
      j.antE = !!e.e;
      // D = apuntar (mirilla): más puntería y más lento. El móvil manda si está puesto o no
      j.apunta = !!e.d && !this.conCuchillo(j) && j.recargando === 0;
      // A = DISPARAR. Nunca se dispara solo: rifle, subfusil y minigun mientras mantienes;
      // pistolas, sniper, escopeta y ballesta, un tiro por pulsación; el arco, al soltar.
      if (this.conCuchillo(j)) {
        if (e.a && !j.antBc && j.cdCuchillo === 0) { if (j.proteccion > 0) j.proteccion = 0; this.cuchillada(j); }
        j.giroMinigun = 0; j.tension = 0;
      } else if (A.tensa) {
        if (e.a && j.recargando === 0 && j.cdDisparo === 0 && j.mun.arco.c > 0) { j.tension = Math.min(1, j.tension + dt / FLECHA.T_TENSAR); j.proteccion = 0; }
        else if (!e.a && j.tension > 0) this.lanzarFlecha(j);
        else if (e.a && !j.antBc && j.mun.arco.c <= 0) this.recargar(j);
      } else if (e.a) {
        if (j.proteccion > 0) j.proteccion = 0;   // si disparas pierdes la protección de reaparecer
        j.giroMinigun = Math.min(1, j.giroMinigun + dt / (A.arranque || 0.001));
        if (!j.antBc) j.gatillo = 0.18;           // si pulsas un pelín antes de tiempo, también vale
        const quiere = A.semi ? j.gatillo > 0 : true;
        if (quiere && j.cdDisparo === 0 && j.recargando === 0 && j.giroMinigun >= 1) { j.gatillo = 0; this.disparar(j); }
      } else j.giroMinigun = Math.max(0, j.giroMinigun - dt * 2);
      j.gatillo = Math.max(0, (j.gatillo || 0) - dt);
      j.antBc = !!e.a;
      // minas
      if (j.pot.minas > 0) {
        j.cdMina -= dt;
        if (j.cdMina <= 0) { j.cdMina = 2.5; if (j.suelo !== null) this.minas.push({ id: ++this.idMina, x: j.x, y: j.y, z: j.z, eq: j.equipo, de: j.id, armada: 1 }); }
      }
      // movimiento: el joystick es relativo a donde miras
      const ent = girarEntrada({ x: e.x, y: e.y, b: !!e.b }, j.giro);   // B = saltar
      j.mult = this.multVel(j);
      pasoBandera(j, ent, this.mapa, dt);
      // por dónde ha pasado (para comprobar los disparos de quien tiene más retraso)
      j.previo.push({ t: Date.now(), x: j.x, y: j.y, z: j.z }); if (j.previo.length > 30) j.previo.shift();
    }
    this.moverFlechas(dt);
    // que los jugadores no se atraviesen
    const vivos = [...this.jugadores.values()].filter((j) => j.muerto <= 0);
    for (let i = 0; i < vivos.length; i++) for (let k = i + 1; k < vivos.length; k++) {
      const a = vivos[i], b = vivos[k];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < R * 2 && Math.abs(a.z - b.z) < BAN.ALTO && !a.esc && !b.esc) { const e = (R * 2 - d) / 2; a.x -= (dx / d) * e; a.y -= (dy / d) * e; b.x += (dx / d) * e; b.y += (dy / d) * e; }
    }
    this.revisarBombas(dt);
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
    if (j.apunta) k *= 0.6;
    if (j.tension > 0) k *= 0.75;
    return k;
  }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    const m = this.mapa;
    return {
      modo: 'bandera',
      mapa: { id: m.id, nombre: m.nombre, ancho: m.ancho, alto: m.alto, cajas: m.cajas, tema: m.tema, bases: m.bases, escaleras: m.escaleras, agua: m.agua, escala: m.escala, salas: this.ajustes.bombas ? m.salas : null },
      bomba: { radio: this.radioBomba, aviso: BOMBA.AVISO, espera: this.ajustes.bombas },
      municion: m.municion, puntosPot: m.potenciadores,
      botones: info.botones, raton: true, teclas: { Space: 'b', KeyR: 'e', KeyF: 'd', KeyQ: 'c', KeyE: 'a', ArrowLeft: 'giraIzq', ArrowRight: 'giraDer' },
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
        id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), vx: r1(j.vx), vy: r1(j.vy), vz: Math.round(j.vz), su: j.suelo === null ? -1 : r1(j.suelo), es3: j.esc ? 1 : 0, c: 'feliz',
        m: j.muerto > 0 ? 1 : 0, r: r2(j.giro), p: r2(j.incl), eq: j.equipo,
        v: Math.max(0, Math.round(j.vida)), es: Math.round(j.escudo), ar: nombreArma, pr: j.principal,
        mu: [m.c, m.r], rc: j.recargando > 0 ? r2(j.recargando / ARMAS[j.principal].recarga) : 0,
        pw: Object.keys(j.pot), mk: j.marcado > 0 ? 1 : 0, mt: j.muerto > 0 ? r1(j.muerto) : 0,
        pt: j.proteccion > 0 ? 1 : 0, mul: r2(j.mult), cc: j.cdCuchillo > 0 ? r2(j.cdCuchillo / CUCHILLO.recarga) : 0,
        ap: j.apunta ? 1 : 0, tn: j.tension > 0 ? r2(j.tension) : 0,
        gm: nombreArma !== 'cuchillo' && ARMAS[nombreArma].arranque && j.entrada.a && j.giroMinigun < 1 ? r2(j.giroMinigun) : 0,
        k: j.stats.bajas, d: j.stats.muertes,
      });
    }
    const b = (eq) => { const q = this.banderas[eq]; return [q.estado === 'base' ? 0 : q.estado === 'llevada' ? 1 : 2, r1(q.x), r1(q.y), q.por, r1(q.t), r1(q.z || 0)]; };
    return {
      t: Date.now(), tj: r2(this.tiempo),
      tiempo: this.subita ? null : Math.max(0, Math.ceil(this.ajustes.duracion - this.tiempo)),
      f: this.fase === 'juego' ? 'juego' : this.fase,
      j: jug,
      ban: { rojo: b('rojo'), azul: b('azul') },
      sc: this.marcador, su: this.subita ? 1 : 0,
      pot: this.puntosPot.map((p) => (p.activo ? p.tipo : null)),
      mun: this.puntosMun.map((p) => (p.activo ? 1 : 0)),
      bo: this.bombas.map((q) => [q.id, r1(q.x), r1(q.y), r2(q.t), q.eq]),
      eb: [Math.ceil(this.esperaBomba.rojo), Math.ceil(this.esperaBomba.azul)],
      mi: this.minas.map((q) => [q.id, r1(q.x), r1(q.y), q.eq, r1(q.z)]),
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
    premio('Samurái', (n) => `Ha partido por la mitad a ${n}`, 'cuchilladas');
    premio('Robin Hood', (n) => pl(n, 'baja con flechas', 'bajas con flechas'), 'flechazos');
    premio('Puntería', (n) => pl(n, 'tiro en la cabeza', 'tiros en la cabeza'), 'cabezas');
    premio('Ojo de halcón', (n) => pl(n, 'baja con sniper', 'bajas con sniper'), 'sniper');
    premio('Lluvia de bombas', (n) => pl(n, 'rival pillado por tus bombas', 'rivales pillados por tus bombas'), 'bombazos');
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
