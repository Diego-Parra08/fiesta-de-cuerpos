// ============================================================
//  server/modos/royale.js — BATTLE ROYALE (primera persona)
// ------------------------------------------------------------
//  Mapa abierto con casas y cofres: empiezas con la espada y te vas
//  equipando. El combate es el mismo de la bandera (combate.js).
//    · Submodos: SURVIVAL (una vida, gana el último en pie, con zona
//      que se cierra) o KILLS (reapareces, gana quien llegue antes)
//    · Todos contra todos, o 1-4 equipos (con 1, contra robots)
//    · Inventario: la espada (siempre) + 4 huecos
//    · Armas en 4 rarezas, curas, granadas, trampas y objetos raros
//    · Piedra de resurrección, cajas que caen del cielo y robots
//  Los mapas están en royale-mapas.js, los robots en royale-bots.js y
//  la tabla de objetos en public/js/compartido/royale.mjs
// ============================================================

const { fps, bandera: comp, royale: Y } = require('../compartido');
const { BAN, pasoBandera, direccion, sueloBan, rayoJugador, alturaTerreno, altoDe } = comp;
const { girarEntrada } = fps;
const { EQUIPOS, RAREZAS, HUECOS, OBJETOS, T_REVIVIR, T_LEVANTAR, alcance, solido, LANZA, salidaGranada, pasoGranada, zonaEn } = Y;
const { Combate, ARMAS, CUCHILLO, VIDA, r1, r2, azar } = require('./combate');
const { MAPAS, construirMapa } = require('./royale-mapas');
const { Bots, NOMBRES } = require('./royale-bots');

const R = BAN.R;
const ESCUDO = 100;                  // lo máximo de escudo
const T_COFRE = 45;                  // en KILLS, los cofres se vuelven a llenar a los 45 s
const CAJAS = { primera: 40, cada: 70, cae: 9 };       // cajas que caen del cielo
const RADIO = { granada: 235, mina: 175, falso: 260, meteoro: 135, humo: 210, molotov: 135, hielo: 190, cegadora: 520, burbuja: 125 };

// aquí se aguanta más que en la bandera (hay curas y escudo): cada bala quita algo menos
const FLOJA = { sniper: 0.82, arco: 0.8, ballesta: 0.8, escopeta: 0.74 };
// cada arma en sus 4 rarezas (se calcula una vez)
const ARMAS_R = {};
for (const [id, a] of Object.entries(ARMAS)) ARMAS_R[id] = RAREZAS.map((q) => ({ ...a, dano: a.dano * q.dano * (FLOJA[id] || 0.68), recarga: a.recarga * q.recarga, cargador: a.cargador <= 1 ? a.cargador : Math.round(a.cargador * q.cargador) }));

// qué puede salir (peso = lo fácil que es)
const PESO_ARMA = { rifle: 10, subfusil: 10, escopeta: 10, pistolas: 10, arco: 8, ballesta: 8, sniper: 6, minigun: 4 };
const PESO_COSA = { hierbas: 9, vendas: 10, pocima: 8, botiquin: 3, granada: 9, humo: 5, molotov: 6, hielo: 5, cegadora: 4, cepo: 6, mina: 6, muelle: 4, falso: 3 };
const PESO_RARO = { jetpack: 8, gancho: 10, capa: 8, burbuja: 10, meteoros: 7, varita: 8, botas: 9, dron: 8, piedra: 9 };
const RZ_COFRE = [[52, 33, 12, 3], [0, 34, 44, 22], [0, 0, 45, 55]];       // cofre normal, dorado y caja del cielo
const sortea = (pesos) => { const l = Object.entries(pesos); let q = Math.random() * l.reduce((a, [, p]) => a + p, 0); for (const [k, p] of l) if ((q -= p) < 0) return k; return l[0][0]; };

const info = {
  id: 'royale',
  nombre: 'Battle royale',
  minJugadores: 1,
  botones: [{ id: 'a', texto: 'ATACAR' }, { id: 'b', texto: 'SALTAR' }, { id: 'd', texto: 'APUNTAR', alterna: true }, { id: 'c', texto: 'COGER' }, { id: 'e', texto: 'RECARGAR' }, { id: 'a2', texto: 'FUEGO', como: 'a', lado: 'izq', baja: 44 }],
  eligenEquipo: true,        // en el vestíbulo cada uno toca el equipo que quiere
  ajustes: [
    { clave: 'submodo', nombre: 'Cómo se gana', tipo: 'opciones', defecto: 'survival', opciones: [{ v: 'survival', t: 'Survival (una vida)' }, { v: 'kills', t: 'A kills' }] },
    { clave: 'equipos', nombre: 'Equipos', tipo: 'opciones', defecto: 0, opciones: [{ v: 0, t: 'Todos contra todos' }, { v: 2, t: '2 equipos' }, { v: 3, t: '3 equipos' }, { v: 4, t: '4 equipos' }, { v: 1, t: '1 equipo contra robots' }] },
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'duracion', nombre: 'Duración', tipo: 'opciones', defecto: 480, opciones: [{ v: 300, t: '5 min' }, { v: 480, t: '8 min' }, { v: 720, t: '12 min' }] },
    { clave: 'kills', nombre: 'Kills para ganar', si: { submodo: 'kills' }, tipo: 'opciones', defecto: 15, opciones: [{ v: 5, t: '5' }, { v: 10, t: '10' }, { v: 15, t: '15' }, { v: 25, t: '25' }, { v: 40, t: '40' }] },
    { clave: 'bots', nombre: 'Robots', tipo: 'opciones', defecto: 0, opciones: [{ v: 0, t: 'Sin robots' }, { v: 3, t: '3 robots' }, { v: 6, t: '6 robots' }, { v: 9, t: '9 robots' }] },
  ],
  equipos(aj) { return EQUIPOS.slice(0, (aj && aj.equipos) || 0); },
};

class Juego extends Combate {
  constructor(ajustes, jugadores) {
    super();
    this.ajustes = ajustes; this.survival = ajustes.submodo === 'survival'; this.nEq = ajustes.equipos || 0;
    this.tReaparecer = this.survival ? 1e6 : 4.5;
    this.mapa = construirMapa(ajustes.mapa === 'azar' ? azar(Object.keys(MAPAS)) : ajustes.mapa);
    this.tiempo = 0; this.fase = 'juego'; this.tFase = 0; this.ganador = null; this.caidas = 0;
    this.ids = 0; this.cofres = this.mapa.cofres.map((c, k) => ({ id: k, ...c, abierto: false, t: 0 })); this.nFijos = this.cofres.length;
    this.suelo = []; this.granadas = []; this.areas = []; this.trampas = []; this.lluvias = []; this.meteoros = []; this.caja = null; this.tCaja = CAJAS.primera;
    this.zona = this.survival ? this.crearZona(ajustes.duracion) : null; this.zonaAhora = this.zona ? zonaEn(this.zona, 0) : null; this.tZona = 0;
    this.turnoEsquina = EQUIPOS.map((_, k) => k).sort(() => Math.random() - 0.5);
    // cosas sueltas por el suelo para que nadie se quede solo con la espada
    for (const p of this.mapa.sueltos) this.soltar(this.cosaSuelta(), p.x, p.y, p.z);
    jugadores.forEach((j) => this.anadirJugador(j));
    // robots: los que se pidan (si es un solo equipo hacen falta sí o sí)
    this.bots = []; const nb = this.nEq === 1 ? Math.max(4, ajustes.bots || Math.min(9, jugadores.length + 2)) : ajustes.bots || 0; const nom = [...NOMBRES].sort(() => Math.random() - 0.5);
    for (let k = 0; k < nb; k++) {
      const n = (e) => [...this.jugadores.values()].filter((j) => j.equipo === e).length, eq = this.nEq === 0 ? null : this.nEq === 1 ? 'robots' : EQUIPOS.slice(0, this.nEq).map((e) => e.id).sort((a, b) => n(a) - n(b))[0];
      const b = { id: 'bot' + (k + 1), nombre: '🤖 ' + nom[k % nom.length], equipo: eq, bot: true, color: ['#9aa3b8', '#c98bdb', '#7fd1b9', '#e6a15c', '#8fb4ff', '#d98f8f', '#b7c96a', '#cfcfcf', '#f29ec4'][k % 9] }; this.bots.push(b); this.anadirJugador(b);
    }
    if (nb) this.ia = new Bots(this);
    this.nEquipos = new Set([...this.jugadores.values()].map((j) => j.equipo)).size;
  }

  // ============================================================
  //  La zona: 5 cierres; el último la deja en nada
  // ============================================================
  crearZona(T) {
    const c = this.mapa.ancho / 2, ini = { x: c, y: c, r: 3150 }; let a = ini, t = 0; const fases = [];
    [[0.2, 0.12, 1500, 1], [0.12, 0.1, 900, 2.5], [0.09, 0.09, 480, 5], [0.07, 0.08, 190, 8], [0.05, 0.08, 0, 14]].forEach(([espera, cierra, r, d]) => {
      const an = Math.random() * 6.28, m = Math.random() * Math.max(0, Math.min(a.r - r, a === ini ? 750 : a.r - r)) * 0.85, lim = (v) => Math.max(500, Math.min(this.mapa.ancho - 500, v));
      const f = { x: Math.round(lim(a.x + Math.cos(an) * m)), y: Math.round(lim(a.y + Math.sin(an) * m)), r, t0: t + espera * T, t1: t + (espera + cierra) * T, d }; t = f.t1; fases.push(f); a = f;
    });
    return { ini, fases };
  }

  revisarZona(dt) {
    if (!this.zona) return; const z = this.zonaAhora = zonaEn(this.zona, this.tiempo), n = this.zona.fases.filter((f) => this.tiempo >= f.t0).length;
    if (n !== this.nZona) { this.nZona = n; if (n) this.eventos.push({ t: 'zona', n }); }
    this.tZona += dt; if (this.tZona < 1) return; this.tZona = 0; const d = n ? this.zona.fases[n - 1].d : 0; if (!d) return;
    for (const j of this.jugadores.values()) if (j.muerto <= 0 && Math.hypot(j.x - z.x, j.y - z.y) > z.r) { const e = j.escudo; j.escudo = 0; j.proteccion = 0; super.danar(j, null, d, 'zona', false, Math.atan2(z.y - j.y, z.x - j.x)); j.escudo = e; }
  }

  // ============================================================
  //  Jugadores
  // ============================================================
  anadirJugador(d) {
    if (this.jugadores.has(d.id)) return;
    const j = {
      id: d.id, nombre: d.nombre, equipo: this.nEq === 0 ? d.id : d.equipo || 'rojo', bot: !!d.bot,
      entrada: { x: 0, y: 0, a: false, b: false, c: false, r: 0, p: 0 },
      x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, suelo: 0, empujon: 0, esc: false, sinEsc: 0, antB: false, antE: false, antC: false, antBc: false, mult: 1, apunta: false, tension: 0, previo: [], giro: 0, incl: 0,
      inv: [null, null, null, null], mano: -1, vida: VIDA, escudo: 0, muerto: 0, proteccion: 0, cdDisparo: 0, recargando: 0, giroMinigun: 0, cdCuchillo: 0, pot: {}, marcado: 0, lento: 0, ultimoDano: null,
      cura: null, carga: 0, rev: null, atrapado: 0, hielo: 0, gallina: 0, ciego: 0, gan: null, jet: 0, piedra: 0, tMuerte: 0, tFin: 0, racha: 0,
      stats: { bajas: 0, muertes: 0, cabezas: 0, flechazos: 0, cuchilladas: 0, disparos: 0, aciertos: 0, sniper: 0, mejorRacha: 0, cofres: 0, curado: 0, trampas: 0, explosiones: 0, gallinas: 0, revividos: 0, vuelo: 0, minigun: 0 },
    };
    this.jugadores.set(d.id, j);
    if (this.survival && this.tiempo > 25) { const s = azar(this.mapa.salidas); Object.assign(j, { x: s.x, y: s.y, z: s.z, muerto: 1e6, vida: 0, tFin: 0.01 }); return; }     // llega tarde: mira hasta la siguiente
    this.colocar(j);
  }

  quitarJugador(id) { const j = this.jugadores.get(id); if (!j) return; if (j.muerto <= 0) this.vaciar(j); this.jugadores.delete(id); this.revisarFinal(); }
  entrada(id, e) { const j = this.jugadores.get(id); if (j && !j.bot) j.entrada = e; }

  accion(id, d) {
    const j = this.jugadores.get(id); if (!j || !d || j.muerto > 0 || this.fase !== 'juego') return;
    const n = Number(d.n);
    if (d.t === 'mano' && n >= -1 && n < HUECOS && Number.isInteger(n) && !(j.gallina > 0) && (n < 0 || j.inv[n]) && j.mano !== n) this.aLaMano(j, n);
    if (d.t === 'soltar' && Number.isInteger(n) && j.inv[n]) { const q = j.inv[n]; j.inv[n] = null; if (j.mano === n) this.aLaMano(j, -1); const l = this.delante(j, 70); this.soltar(q, l.x, l.y, l.z); }
  }
  aLaMano(j, n) { j.mano = n; j.recargando = 0; j.tension = 0; j.giroMinigun = 0; j.cura = null; j.carga = 0; j.gatillo = 0; j.antBc = true; const q = n >= 0 && j.inv[n]; this.eventos.push({ t: 'cambia', id: j.id, ar: q ? q.id : 'cuchillo' }); }

  // ---- lo que pide combate.js ----
  arma(j) { const q = j.mano >= 0 && j.inv[j.mano]; return q && q.t === 'arma' ? q : null; }
  objeto(j) { const q = j.mano >= 0 && j.inv[j.mano]; return q && q.t === 'obj' ? q : null; }
  conCuchillo(j) { return j.mano < 0 || !j.inv[j.mano]; }
  gastar(j, A, m) { super.gastar(j, A, m); delete j.pot.invisible; }
  cuchillada(j) { super.cuchillada(j); delete j.pot.invisible; }
  // las balas también chocan con las burbujas (desde dentro y desde fuera)
  rayo(ox, oy, oz, d, max) {
    let t = super.rayo(ox, oy, oz, d, max);
    for (const b of this.areas) if (b.tipo === 'burbuja') { const fx = ox - b.x, fy = oy - b.y, fz = oz - b.z, B = fx * d.x + fy * d.y + fz * d.z, D = B * B - (fx * fx + fy * fy + fz * fz - b.r * b.r); if (D < 0) continue; const s = Math.sqrt(D); for (const q of [-B - s, -B + s]) if (q > 0.5 && q < t) { t = q; break; } }
    return t;
  }

  danar(vic, ata, dano, como, cabeza = false, ang = null) {
    if (this.fase !== 'juego' || vic.muerto > 0 || vic.proteccion > 0) return;
    if (ata && ata !== vic && ata.bot) dano *= 0.62;        // los robots pegan más flojo
    super.danar(vic, ata, dano, como, cabeza, ang); vic.cura = null; vic.rev = null;
  }

  matar(vic, ata, como, cabeza = false, ang = null) {
    super.matar(vic, ata, como, cabeza, ang);
    if (ata && ata !== vic) { if (['cepo', 'mina', 'falso'].includes(como)) ata.stats.trampas++; if (['granada', 'mina', 'falso', 'meteoro', 'molotov'].includes(como)) ata.stats.explosiones++; if (como === 'minigun') ata.stats.minigun++; }
    vic.tMuerte = this.tiempo; vic.caida = ++this.caidas;
    if (this.survival) vic.tFin = this.tiempo;
    else if (ata && ata !== vic) { const k = [...this.jugadores.values()].filter((j) => j.equipo === ata.equipo).reduce((a, j) => a + j.stats.bajas, 0); if (k >= this.ajustes.kills) this.terminar(ata.equipo); }
    this.revisarFinal();
  }

  alMorir(vic) {
    // la piedra, si juegas solo en survival, te da otra oportunidad en otro sitio
    if (this.survival && this.nEq === 0) { const k = vic.inv.findIndex((q) => q && q.id === 'piedra'); if (k >= 0) { vic.inv[k] = null; vic.piedra = 3; } }
    this.vaciar(vic); vic.pot = {}; vic.escudo = 0; vic.cura = null; vic.rev = null; vic.carga = 0; vic.gan = null; vic.gallina = 0; vic.hielo = 0; vic.atrapado = 0; vic.recargando = 0; vic.tension = 0;
  }

  // suelta todo lo que lleva, en corro
  vaciar(j) { const l = j.inv.filter(Boolean); j.inv = [null, null, null, null]; j.mano = -1; l.forEach((q, k) => { const a = k / l.length * 6.28 + 0.6, x = j.x + Math.cos(a) * 52, y = j.y + Math.sin(a) * 52; this.soltar(q, ...(solido(this.mapa, x, y, j.z + 30) ? [j.x, j.y] : [x, y]), j.z); }); }

  colocar(j) {
    const rivales = [...this.jugadores.values()].filter((o) => o !== j && o.muerto <= 0 && this.rivales(o, j)), cerca = (x, y) => rivales.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.y - y)), 1e9);
    let s = null; const k = EQUIPOS.findIndex((e) => e.id === j.equipo), esq = this.nEq && this.mapa.esquinas[k >= 0 ? this.turnoEsquina[k] : this.turnoEsquina[1]];
    if (esq && (this.tiempo < 1 || cerca(esq.x, esq.y) > 700)) {
      if (j.equipo === 'robots') s = this.mapa.salidas.filter((q) => Math.hypot(q.x - this.mapa.esquinas[this.turnoEsquina[0]].x, q.y - this.mapa.esquinas[this.turnoEsquina[0]].y) > 1400).sort(() => Math.random() - 0.5)[0];
      else for (let q = 0; q < 40 && !s; q++) { const a = Math.random() * 6.28, d = 30 + Math.random() * 110, x = esq.x + Math.cos(a) * d, y = esq.y + Math.sin(a) * d; if (this.cabe(x, y) && ![...this.jugadores.values()].some((o) => o !== j && Math.hypot(o.x - x, o.y - y) < 62)) s = { x, y }; }
    }
    if (!s) s = this.mapa.salidas.map((q) => [q, Math.min(1500, cerca(q.x, q.y)) + Math.random() * 260]).sort((a, b) => b[1] - a[1])[0][0];
    this.situar(j, s.x, s.y, VIDA);
  }

  cabe(x, y) { return !this.mapa.cajas.some((r) => (r.z0 || 0) < this.sueloEn(x, y) + 80 && Math.abs(x - r.x) < r.w / 2 + R + 6 && Math.abs(y - r.y) < r.h / 2 + R + 6); }
  sueloEn(x, y) { return this.mapa.terreno ? alturaTerreno(this.mapa, x, y) : 0; }

  situar(j, x, y, vida, z = null) {
    z = z ?? this.sueloEn(x, y); const c = this.mapa.ancho / 2;
    Object.assign(j, { x, y, z, vx: 0, vy: 0, vz: 0, suelo: z, esc: false, previo: [], gan: null, giro: Math.atan2(c - y, c - x), vida, escudo: 0, muerto: 0, proteccion: 2.5, pot: {}, mano: -1, recargando: 0, cura: null, tFin: 0, piedra: 0 });
    if (j.ia) { j.ia.giro = j.giro; j.ia.camino = null; j.ia.dest = -1; } this.eventos.push({ t: 'coloca', id: j.id, r: r2(j.giro) });
  }

  // ============================================================
  //  Botín
  // ============================================================
  nuevaArma(id, rz) { const A = ARMAS_R[id][rz]; return { t: 'arma', id, rz, A, m: { c: A.cargador, r: Math.round(A.reserva * 0.5) } }; }
  nuevoObjeto(id, n = 1) { const O = OBJETOS[id]; return { t: 'obj', id, n, u: O.usos || 0 }; }
  armaAlAzar(c) { const w = RZ_COFRE[c]; let q = Math.random() * 100, rz = 0; while (rz < 3 && (q -= w[rz]) >= 0) rz++; return this.nuevaArma(sortea(PESO_ARMA), rz); }
  cosaAlAzar() { const id = sortea(PESO_COSA); return this.nuevoObjeto(id, Math.min(OBJETOS[id].pila, id === 'hierbas' ? 3 : Math.random() < 0.4 ? 2 : 1)); }
  raroAlAzar() { const p = { ...PESO_RARO }; if (!this.survival) delete p.piedra; if (this.nEq === 0 && [...this.jugadores.values()].filter((j) => !j.bot).length < 2) p.piedra = 5; return this.nuevoObjeto(sortea(p)); }
  cosaSuelta() { const q = Math.random(); return q < 0.42 ? this.armaAlAzar(0) : q < 0.62 ? { t: 'mun' } : this.cosaAlAzar(); }
  contenido(c) { return c === 0 ? [this.armaAlAzar(0), this.cosaAlAzar(), Math.random() < 0.13 ? this.raroAlAzar() : { t: 'mun' }] : c === 1 ? [this.armaAlAzar(1), this.cosaAlAzar(), this.raroAlAzar()] : [this.armaAlAzar(2), this.raroAlAzar(), this.nuevoObjeto('botiquin'), this.nuevoObjeto('pocima', 2)]; }

  soltar(q, x, y, z) { const s = sueloBan(this.mapa, x, y, z + 30); this.suelo.push({ id: ++this.ids, t: q.t, q, x: r1(x), y: r1(y), z: r1(s) }); if (this.suelo.length > 140) this.suelo.splice(this.suelo.findIndex((o) => o.t === 'mun' || o.t === 'obj') >= 0 ? this.suelo.findIndex((o) => o.t === 'mun' || o.t === 'obj') : 0, 1); }
  delante(j, d) { const x = j.x + Math.cos(j.giro) * d, y = j.y + Math.sin(j.giro) * d; return solido(this.mapa, x, y, j.z + 30) || solido(this.mapa, j.x + Math.cos(j.giro) * d * 0.5, j.y + Math.sin(j.giro) * d * 0.5, j.z + 30) ? { x: j.x, y: j.y, z: j.z } : { x, y, z: j.z }; }

  abrir(j, c) {
    c.abierto = true; c.t = T_COFRE; j.stats.cofres++; this.eventos.push({ t: 'abre', id: j.id, c: c.id, x: r1(c.x), y: r1(c.y), z: r1(c.z) });
    if (c.c === 3) { c.fuera = true; this.explota(c.x, c.y, c.z + 20, RADIO.falso, 105, this.jugadores.get(c.de), 'falso'); return; }
    const l = this.contenido(c.c || 0), hacia = Math.atan2(j.y - c.y, j.x - c.x);
    l.forEach((q, k) => { const a = hacia + (k - (l.length - 1) / 2) * 0.85, x = c.x + Math.cos(a) * 62, y = c.y + Math.sin(a) * 62; this.soltar(q, ...(solido(this.mapa, x, y, c.z + 25) ? [c.x + (j.x - c.x) * (0.5 + k * 0.12), c.y + (j.y - c.y) * (0.5 + k * 0.12)] : [x, y]), c.z); });
  }

  // coger algo del suelo: se junta con lo que ya tengas, o va a un hueco libre, o se cambia por lo de la mano
  coger(j, o) {
    const q = o.q, quita = () => { this.suelo = this.suelo.filter((x) => x !== o); this.eventos.push({ t: 'coge', id: j.id, q: q.id || 'mun', rz: q.rz ?? OBJETOS[q.id]?.rz ?? 0, x: o.x, y: o.y, z: o.z }); };
    if (q.t === 'obj') { const O = OBJETOS[q.id], k = j.inv.findIndex((v) => v && v.id === q.id && v.n < O.pila); if (k >= 0) { const n = Math.min(O.pila - j.inv[k].n, q.n); j.inv[k].n += n; q.n -= n; if (q.n <= 0) quita(); else this.eventos.push({ t: 'coge', id: j.id, q: q.id, rz: O.rz, x: o.x, y: o.y, z: o.z }); return true; } }
    if (q.t === 'arma') { const k = j.inv.findIndex((v) => v && v.id === q.id); if (k >= 0) { const v = j.inv[k], tope = v.A.reserva * 1.6; if (q.rz > v.rz) { q.m.r = Math.min(q.A.reserva * 1.6, q.m.r + v.m.r + v.m.c); j.inv[k] = q; if (j.mano === k) this.aLaMano(j, k); } else { if (v.m.r >= tope) return false; v.m.r = Math.min(tope, v.m.r + q.m.c + q.m.r); } quita(); return true; } }
    let k = j.inv.findIndex((v) => !v);
    if (k < 0) { k = j.mano; if (k < 0) { this.eventos.push({ t: 'lleno', id: j.id }); return false; } this.soltar(j.inv[k], o.x, o.y, o.z); }
    j.inv[k] = q; quita(); if (j.mano === k || (this.conCuchillo(j) && q.t === 'arma')) this.aLaMano(j, k); return true;
  }

  caidos(j) { return !this.survival || !this.nEq ? [] : [...this.jugadores.values()].filter((o) => o !== j && o.equipo === j.equipo && o.muerto > 0 && this.tiempo - o.tMuerte < T_REVIVIR && o.caida); }
  alAlcance(j) { return alcance(j, j.giro, this.cofres.filter((c) => Math.abs(c.x - j.x) < 110 && Math.abs(c.y - j.y) < 110 && !(c.c === 3 && c.eq === j.equipo)), this.suelo.filter((o) => o.t !== 'mun'), j.inv.some((q) => q && q.id === 'piedra') ? this.caidos(j) : []); }
  puedeCoger(j) { const a = this.alAlcance(j); if (!a || a.k === 'caido') return !!a; if (a.k === 'cofre') return true; const q = a.o.q, v = q.t === 'arma' && j.inv.find((x) => x && x.id === q.id); return v ? q.rz > v.rz || v.m.r < v.A.reserva * 0.5 : j.inv.some((x) => !x) && !(q.t === 'arma' && j.inv.filter((x) => x && x.t === 'arma').length > 2); }

  interactuar(j, e, dt) {
    if (e.c && !j.antC) { const a = this.alAlcance(j); if (a && a.k === 'cofre') this.abrir(j, a.o); else if (a && a.k === 'suelo') this.coger(j, a.o); }
    // revivir: hay que mantener el botón al lado del cuerpo
    const quiere = e.c || (e.a && this.objeto(j)?.id === 'piedra'), a = quiere ? this.alAlcance(j) : null;
    if (a && a.k === 'caido') { if (!j.rev || j.rev.id !== a.o.id) j.rev = { id: a.o.id, t: 0 }; j.rev.t += dt; if (j.rev.t >= T_LEVANTAR) { const k = j.inv.findIndex((q) => q && q.id === 'piedra'); j.inv[k] = null; if (j.mano === k) this.aLaMano(j, -1); j.rev = null; j.stats.revividos++; const o = a.o; this.situar(o, o.x, o.y, 50, o.z); this.eventos.push({ t: 'revive', id: o.id, de: j.id, x: r1(o.x), y: r1(o.y), z: r1(o.z) }); } } else j.rev = null;
    j.antC = !!e.c;
  }

  // ============================================================
  //  Usar lo que llevas en la mano
  // ============================================================
  gastarObjeto(j, q) { if (--q.n > 0) return; const k = j.inv.indexOf(q); if (k >= 0) j.inv[k] = null; if (j.mano === k) this.aLaMano(j, j.inv.findIndex((v) => v && v.t === 'arma')); }

  usar(j, q, e, dt) {
    const O = OBJETOS[q.id], pulsa = e.a && !j.antBc, d = direccion(j.giro, j.incl), oz = j.z + BAN.OJO; if (pulsa && O.g !== 'cura') { j.proteccion = 0; }
    if (O.g === 'cura') {
      const c = j.cura;
      if (c) {
        // indefenso: si te mueves mucho, saltas o te dan, se corta
        if (Math.hypot(j.x - c.x, j.y - c.y) > 70 || j.suelo === null) { j.cura = null; this.eventos.push({ t: 'curaMal', id: j.id }); } else if ((c.t += dt) >= O.t) {
          j.cura = null; if (O.vida) { const g = Math.min(O.vida, VIDA - j.vida); j.vida += g; j.stats.curado += Math.round(g); } if (O.escudo) j.escudo = Math.min(ESCUDO, j.escudo + O.escudo);
          this.eventos.push({ t: 'curado', id: j.id, q: q.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); this.gastarObjeto(j, q);
        }
      } else if (pulsa) { if ((O.vida && j.vida < VIDA - 0.5) || (O.escudo && j.escudo < ESCUDO)) { j.cura = { t: 0, x: j.x, y: j.y }; this.eventos.push({ t: 'cura', id: j.id, q: q.id }); } else this.eventos.push({ t: 'sinFalta', id: j.id, q: q.id }); }
    } else if (O.g === 'granada') {
      if (e.a) { if (pulsa) j.carga = 0.01; else if (j.carga > 0) j.carga = Math.min(1, j.carga + dt / LANZA.T); } else if (j.carga > 0) {
        const v = salidaGranada(j.giro, j.incl, j.carga); j.carga = 0; delete j.pot.invisible; let x = j.x + d.x * 26, y = j.y + d.y * 26; if (solido(this.mapa, x, y, oz)) { x = j.x; y = j.y; }
        this.granadas.push({ id: ++this.ids, tipo: q.id, de: j.id, eq: j.equipo, x, y, z: oz - 4, vx: v.vx + j.vx * 30, vy: v.vy + j.vy * 30, vz: v.vz, t: O.mecha }); this.eventos.push({ t: 'lanza', id: j.id, q: q.id, x: r1(x), y: r1(y) }); this.gastarObjeto(j, q);
      }
    } else if (O.g === 'trampa') {
      if (!pulsa || j.suelo === null) return; const l = this.delante(j, 74), z = sueloBan(this.mapa, l.x, l.y, j.z + 20); if (this.trampas.some((t) => Math.hypot(t.x - l.x, t.y - l.y) < 50 && Math.abs(t.z - z) < 40)) return;
      if (q.id === 'falso') this.cofres.push({ id: ++this.ids + 1000, x: r1(l.x), y: r1(l.y), z: r1(z), r: r2(j.giro + Math.PI), c: 3, de: j.id, eq: j.equipo, abierto: false, t: 0 }); else this.trampas.push({ id: ++this.ids, tipo: q.id, de: j.id, eq: j.equipo, x: r1(l.x), y: r1(l.y), z: r1(z), espera: 0.8, usos: q.id === 'muelle' ? 12 : 1 });
      const mias = this.trampas.filter((t) => t.de === j.id); if (mias.length > 6) this.trampas.splice(this.trampas.indexOf(mias[0]), 1);
      this.eventos.push({ t: 'pone', id: j.id, q: q.id, x: r1(l.x), y: r1(l.y) }); this.gastarObjeto(j, q);
    } else if (pulsa) {
      const usa = () => { if (O.usos) { if (--q.u > 0) return; } this.gastarObjeto(j, q); };
      switch (q.id) {
        case 'gancho': { const t = this.rayo(j.x, j.y, oz, d, 1300, j); if (t < 1295 && t > 60 && !j.gan) { j.gan = { x: j.x + d.x * t, y: j.y + d.y * t, z: Math.max(oz + d.z * t, 20), t: 1.8 }; j.esc = false; this.eventos.push({ t: 'gancho', id: j.id, x: r1(j.gan.x), y: r1(j.gan.y), z: r1(j.gan.z) }); usa(); } else if (!j.gan) this.eventos.push({ t: 'lejos', id: j.id }); break; }
        case 'capa': case 'botas': case 'dron': j.pot[q.id === 'capa' ? 'invisible' : q.id === 'dron' ? 'radar' : 'botas'] = O.dur; this.eventos.push({ t: 'usa', id: j.id, q: q.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); usa(); break;
        case 'burbuja': this.areas.push({ id: ++this.ids, tipo: 'burbuja', x: r1(j.x), y: r1(j.y), z: r1(j.z), r: RADIO.burbuja, t: O.dur, de: j.id, eq: j.equipo }); this.eventos.push({ t: 'usa', id: j.id, q: 'burbuja', x: r1(j.x), y: r1(j.y), z: r1(j.z) }); usa(); break;
        case 'meteoros': { const t = this.rayo(j.x, j.y, oz, d, 2600, j), x = j.x + d.x * t, y = j.y + d.y * t; this.lluvias.push({ x, y, r: 330, t: -2.2, n: 0, de: j.id }); this.eventos.push({ t: 'lluvia', id: j.id, x: r1(x), y: r1(y), r: 330, s: 2.2 }); usa(); break; }
        case 'varita': {
          const pared = this.rayo(j.x, j.y, oz, d, 1200, j); let v = null, tm = pared; for (const o of this.jugadores.values()) { if (o === j || o.muerto > 0 || o.proteccion > 0 || !this.rivales(o, j)) continue; const t = rayoJugador(j.x, j.y, oz, d, o.x, o.y, o.z - 6, R + 14, BAN.ALTO + 14); if (t < tm) { tm = t; v = o; } }
          this.eventos.push({ t: 'hechizo', id: j.id, x: r1(j.x + d.x * tm), y: r1(j.y + d.y * tm), z: r1(oz + d.z * tm), a: v ? v.id : null }); if (v) { v.gallina = 6; v.cura = null; v.carga = 0; v.tension = 0; v.gan = null; j.stats.gallinas++; } usa(); break;
        }
        default:
      }
    }
  }

  // ============================================================
  //  Explosiones, granadas, trampas y meteoritos
  // ============================================================
  explota(x, y, z, r, dano, de, como) {
    this.eventos.push({ t: 'explota', x: r1(x), y: r1(y), z: r1(z), r, como });
    for (const o of this.jugadores.values()) {
      if (o.muerto > 0) continue; const dx = o.x - x, dy = o.y - y, dz = o.z + 36 - z, d = Math.hypot(dx, dy, dz) || 1; if (d > r) continue;
      const tapa = this.rayo(x, y, z + 4, { x: dx / d, y: dy / d, z: dz / d }, d) < d - 24; this.danar(o, de || null, dano * (1 - 0.75 * d / r) * (tapa ? 0.25 : 1), como, false, Math.atan2(dy, dx));
      if (o.muerto <= 0 && !tapa) { o.vx += dx / d * 9 * (1 - d / r); o.vy += dy / d * 9 * (1 - d / r); if (d < r * 0.6) { o.vz = 260; o.suelo = null; } }
    }
    // una explosión hace saltar las trampas y los cofres bomba de al lado
    for (const t of this.trampas) if (t.tipo === 'mina' && !t.fuera && Math.hypot(t.x - x, t.y - y) < r * 0.7) t.salta = 0.12;
    for (const c of this.cofres) if (c.c === 3 && !c.abierto && Math.hypot(c.x - x, c.y - y) < r * 0.6) { c.abierto = c.fuera = true; this.pendientes = (this.pendientes || []); this.pendientes.push([0.15, () => this.explota(c.x, c.y, c.z + 20, RADIO.falso, 105, this.jugadores.get(c.de), 'falso')]); }
  }

  revienta(g) {
    const de = this.jugadores.get(g.de), z = g.z; g.fuera = true;
    if (g.tipo === 'granada') this.explota(g.x, g.y, z, RADIO.granada, 115, de, 'granada');
    else if (g.tipo === 'humo' || g.tipo === 'molotov') { this.areas.push({ id: ++this.ids, tipo: g.tipo, x: r1(g.x), y: r1(g.y), z: r1(g.tipo === 'molotov' ? sueloBan(this.mapa, g.x, g.y, z + 10) : z), r: RADIO[g.tipo], t: g.tipo === 'humo' ? 12 : 7, de: g.de, eq: g.eq, p: 0 }); this.eventos.push({ t: 'revienta', q: g.tipo, x: r1(g.x), y: r1(g.y), z: r1(z) }); } else {
      this.eventos.push({ t: 'revienta', q: g.tipo, x: r1(g.x), y: r1(g.y), z: r1(z) });
      for (const o of this.jugadores.values()) {
        if (o.muerto > 0 || (de && o !== de && !this.rivales(o, de))) continue; const dx = o.x - g.x, dy = o.y - g.y, dz = o.z + 40 - z, d = Math.hypot(dx, dy, dz) || 1; if (d > RADIO[g.tipo] || this.rayo(g.x, g.y, z + 6, { x: dx / d, y: dy / d, z: dz / d }, d) < d - 26) continue;
        if (g.tipo === 'hielo') { o.hielo = 2; o.cura = null; o.carga = 0; o.gan = null; this.danar(o, de || null, 12, 'hielo'); } else { let a = Math.atan2(-dy, -dx) - o.giro; while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; o.ciego = Math.max(o.ciego, (Math.abs(a) < 1.2 ? 3 : 0.9) * (1 - 0.5 * d / RADIO.cegadora)); if (o.ia) { o.ia.reac = o.ciego; o.ia.pelea = null; } }
      }
    }
  }

  moverCosas(dt) {
    if (this.pendientes) { for (const p of this.pendientes) if ((p[0] -= dt) <= 0) { p[2] = true; p[1](); } this.pendientes = this.pendientes.filter((p) => !p[2]); if (!this.pendientes.length) this.pendientes = null; }
    for (const g of this.granadas) {
      const golpe = pasoGranada(g, this.mapa, dt); g.t -= dt; g.vuelo = (g.vuelo || 0) + dt;
      let da = false; if (OBJETOS[g.tipo].mecha === 0) for (const o of this.jugadores.values()) if (o.muerto <= 0 && o.id !== g.de && Math.hypot(o.x - g.x, o.y - g.y) < 34 && g.z > o.z && g.z < o.z + 80) da = true;
      if (OBJETOS[g.tipo].mecha === 0 ? golpe || da || g.vuelo > 5 : g.t <= 0) this.revienta(g); else if (golpe && Math.hypot(g.vx, g.vy, g.vz) > 140) this.eventos.push({ t: 'bota', x: r1(g.x), y: r1(g.y) });
    }
    this.granadas = this.granadas.filter((g) => !g.fuera);
    for (const a of this.areas) {
      a.t -= dt; if (a.tipo !== 'molotov') continue; a.p -= dt; if (a.p > 0) continue; a.p = 0.5; const de = this.jugadores.get(a.de);
      for (const o of this.jugadores.values()) if (o.muerto <= 0 && Math.hypot(o.x - a.x, o.y - a.y) < a.r + 12 && Math.abs(o.z - a.z) < 60) this.danar(o, de || null, 9, 'molotov', false, Math.atan2(o.y - a.y, o.x - a.x));
    }
    this.areas = this.areas.filter((a) => a.t > 0);
    // trampas del suelo
    for (const t of this.trampas) {
      if (t.salta !== undefined && (t.salta -= dt) <= 0) { t.fuera = true; this.explota(t.x, t.y, t.z + 14, RADIO.mina, 90, this.jugadores.get(t.de), 'mina'); continue; }
      if ((t.espera -= dt) > 0) continue; const de = this.jugadores.get(t.de);
      for (const o of this.jugadores.values()) {
        if (o.muerto > 0 || Math.abs(o.z - t.z) > (t.tipo === 'muelle' ? 14 : 24)) continue; const d = Math.hypot(o.x - t.x, o.y - t.y);
        if (t.tipo === 'muelle') { if (d < 40 && o.suelo !== null) { o.vz = 1050; o.suelo = null; o.vx *= 1.6; o.vy *= 1.6; t.espera = 0.25; this.eventos.push({ t: 'muelle', id: o.id, n: t.id, x: t.x, y: t.y }); if (--t.usos <= 0) t.fuera = true; break; } continue; }
        if (o.proteccion > 0 || (t.eq === o.equipo)) continue;
        if (t.tipo === 'cepo' && d < 36) { t.fuera = true; o.atrapado = 2.5; o.vx = o.vy = 0; o.gan = null; this.eventos.push({ t: 'cepo', id: o.id, x: t.x, y: t.y, z: t.z }); this.danar(o, de || null, 30, 'cepo'); break; }
        if (t.tipo === 'mina' && d < 44) { t.fuera = true; this.explota(t.x, t.y, t.z + 14, RADIO.mina, 90, de, 'mina'); break; }
      }
    }
    this.trampas = this.trampas.filter((t) => !t.fuera);
    // lluvia de meteoritos: 16 piedras en 5 segundos
    for (const l of this.lluvias) { l.t += dt; while (l.n < 16 && l.t > l.n * 0.3) { l.n++; const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * l.r, x = Math.max(20, Math.min(this.mapa.ancho - 20, l.x + Math.cos(a) * d)), y = Math.max(20, Math.min(this.mapa.alto - 20, l.y + Math.sin(a) * d)), z = sueloBan(this.mapa, x, y, 1e9); this.meteoros.push({ x, y, z, t: 0.95, de: l.de }); this.eventos.push({ t: 'meteoro', x: r1(x), y: r1(y), z: r1(z), s: 0.95 }); } }
    this.lluvias = this.lluvias.filter((l) => l.n < 16);
    for (const m of this.meteoros) if ((m.t -= dt) <= 0) this.explota(m.x, m.y, m.z + 10, RADIO.meteoro, 80, this.jugadores.get(m.de), 'meteoro'); this.meteoros = this.meteoros.filter((m) => m.t > 0);
    // cofres: en KILLS se vuelven a llenar; los cofres bomba gastados desaparecen
    if (!this.survival) for (const c of this.cofres) if (c.abierto && c.c !== 3 && c.c !== 2 && (c.t -= dt) <= 0) { c.abierto = false; this.eventos.push({ t: 'rellena', c: c.id }); }
    this.cofres = this.cofres.filter((c) => !c.fuera);
    this.caerCaja(dt);
    // munición: se coge sola al pasar por encima
    for (const o of this.suelo) if (o.t === 'mun') for (const j of this.jugadores.values()) { if (j.muerto > 0 || Math.abs(j.x - o.x) > 50 || Math.abs(j.y - o.y) > 50 || Math.abs(j.z - o.z) > 60) continue; const l = j.inv.filter((q) => q && q.t === 'arma' && q.m.r < q.A.reserva * 1.6); if (!l.length) continue; for (const q of l) q.m.r = Math.min(Math.round(q.A.reserva * 1.6), q.m.r + Math.ceil(q.A.reserva * 0.35)); o.fuera = true; this.eventos.push({ t: 'coge', id: j.id, q: 'mun', rz: 0, x: o.x, y: o.y, z: o.z }); break; }
    this.suelo = this.suelo.filter((o) => !o.fuera);
  }

  caerCaja(dt) {
    if (this.caja) { this.caja.t -= dt; if (this.caja.t <= 0) { const c = this.caja; this.caja = null; this.cofres.push({ id: ++this.ids + 1000, x: c.x, y: c.y, z: c.z, r: 0, c: 2, abierto: false, t: 0 }); this.eventos.push({ t: 'cajaCae', x: c.x, y: c.y, z: c.z }); } return; }
    this.tCaja -= dt; if (this.tCaja > 0) return; this.tCaja = CAJAS.cada; const z = this.zona ? this.zonaAhora.sig || this.zonaAhora : { x: this.mapa.ancho / 2, y: this.mapa.alto / 2, r: 1700 }; if (z.r < 150) return;
    for (let k = 0; k < 60; k++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * z.r * 0.8, x = Math.round(z.x + Math.cos(a) * d), y = Math.round(z.y + Math.sin(a) * d); if (x < 150 || y < 150 || x > this.mapa.ancho - 150 || y > this.mapa.alto - 150) continue; const s = this.sueloEn(x, y); if (!this.cabe(x, y) || sueloBan(this.mapa, x, y, 1e9) > s + 1) continue; this.caja = { id: ++this.ids, x, y, z: Math.round(s), t: CAJAS.cae }; this.eventos.push({ t: 'cajaVa', x, y, z: Math.round(s) }); return; }
  }

  // ============================================================
  //  Un paso (1/60 s)
  // ============================================================
  actualizar(dt) {
    this.tFase += dt; if (this.fase === 'fin') return; this.tiempo += dt;
    this.revisarZona(dt); if (this.fase === 'fin') return; if (this.ia) this.ia.actualizar(dt);
    for (const j of this.jugadores.values()) {
      if (j.muerto > 0) {
        if (j.piedra > 0) { j.piedra -= dt; if (j.piedra <= 0) this.otraVida(j); } else if (!this.survival) { j.muerto -= dt; if (j.muerto <= 0) { this.colocar(j); this.eventos.push({ t: 'reaparece', id: j.id }); } } continue;
      }
      for (const k of Object.keys(j.pot)) { j.pot[k] -= dt; if (j.pot[k] <= 0) delete j.pot[k]; }
      for (const k of ['proteccion', 'atrapado', 'hielo', 'ciego', 'lento', 'marcado']) j[k] = Math.max(0, j[k] - dt);
      if (j.gallina > 0) { j.gallina -= dt; if (j.gallina <= 0) { j.gallina = 0; this.eventos.push({ t: 'desgallina', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); } }
      const e0 = j.entrada, quieto = j.hielo > 0, e = { ...e0, ...(j.gallina > 0 || quieto ? { a: false, c: false, d: false, e: false } : {}), ...(j.atrapado > 0 || quieto ? { x: 0, y: 0, b: false } : {}) };
      j.giro = e.r || 0; j.incl = e.p || 0;
      const q = this.objeto(j), jet = j.inv.find((v) => v && v.id === 'jetpack');
      if (j.gallina > 0 || quieto) { j.cura = null; j.tension = 0; j.carga = 0; j.antBc = !!e0.a; } else { this.interactuar(j, e, dt); if (q && j.inv[j.mano] === q) this.usar(j, q, e, dt); this.manejarArma(j, e, dt); }
      // movimiento: el joystick es relativo a donde miras
      const ent = girarEntrada({ x: e.x, y: e.y, b: !!e.b || !!(q && q.id === 'jetpack' && e.a) }, j.giro); j.mult = this.multVel(j); j.brinco = j.pot.botas > 0 ? 1.45 : j.gallina > 0 ? 1.15 : 1; j.jet = jet && !(j.gallina > 0) ? jet.u : 0;
      pasoBandera(j, ent, this.mapa, dt);
      if (jet && !(j.gallina > 0)) { if (j.vuela) j.stats.vuelo += dt; jet.u = j.jet; if (jet.u <= 0) { this.eventos.push({ t: 'sinGas', id: j.id }); this.gastarObjeto(j, jet); } }
      this.recordarPaso(j);
    }
    this.moverFlechas(dt); this.separar(); this.moverCosas(dt); if (this.fase === 'fin') return;
    if (!this.survival && this.tiempo >= this.ajustes.duracion) { const p = this.puntosEquipos(); this.terminar(p.length > 1 && p[0][1] === p[1][1] ? null : p[0] ? p[0][0] : null); }
    if (this.survival && this.tiempo >= this.ajustes.duracion + 30) this.terminar(null);
  }

  // la piedra: vuelves en otro sitio, con media vida, la espada y un arma sencilla
  otraVida(j) {
    const z = this.zona ? this.zonaAhora : null; const op = this.mapa.salidas.filter((s) => !z || Math.hypot(s.x - z.x, s.y - z.y) < z.r * 0.85).map((s) => [s, Math.min(...[...this.jugadores.values()].filter((o) => o !== j && o.muerto <= 0).map((o) => Math.hypot(o.x - s.x, o.y - s.y)), 1600) + Math.random() * 200]).sort((a, b) => b[1] - a[1]);
    let s = op[0] && op[0][0]; if (!s) for (let k = 0; k < 80 && !s; k++) { const a = Math.random() * 6.28, d = Math.random() * z.r * 0.8, x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d; if (this.cabe(x, y)) s = { x, y }; } if (!s) s = { x: j.x, y: j.y };
    this.situar(j, s.x, s.y, 50); j.inv = [this.nuevaArma(azar(['pistolas', 'subfusil', 'rifle', 'escopeta']), 0), null, null, null]; j.mano = 0; this.eventos.push({ t: 'piedra', id: j.id });
  }

  multVel(j) {
    const ar = this.arma(j); let k = ar ? ar.A.vel : this.objeto(j) ? 1.04 : 1.12;
    if (j.pot.botas > 0) k *= 1.35; if (j.cura) k *= 0.35; if (j.lento > 0) k *= 0.55; if (j.apunta) k *= 0.6; if (j.tension > 0) k *= 0.75; if (j.gallina > 0) k = 1.25; if (j.rev) k *= 0.3; return k;
  }

  // ============================================================
  //  Final
  // ============================================================
  vivos() { return [...this.jugadores.values()].filter((j) => j.muerto <= 0 || j.piedra > 0); }
  puntosEquipos() { const p = new Map(); for (const j of this.jugadores.values()) p.set(j.equipo, (p.get(j.equipo) || 0) + j.stats.bajas); return [...p.entries()].sort((a, b) => b[1] - a[1]); }
  revisarFinal() {
    if (!this.survival || this.fase === 'fin' || !this.nEquipos) return; const v = this.vivos(), eq = [...new Set(v.map((j) => j.equipo))];
    if (this.nEquipos > 1 ? eq.length <= 1 : eq.length < 1) this.terminar(eq[0] || null); else if (this.bots.length && !v.some((j) => !j.bot)) this.terminar(eq.length === 1 ? eq[0] : 'robots');      // solo quedan robots: no se hace esperar a nadie
  }
  terminar(g) { if (this.fase === 'fin') return; this.fase = 'fin'; this.tFase = 0; this.ganador = g; this.eventos.push({ t: 'fin', gana: g }); }

  // ============================================================
  //  Lo que se manda a los móviles
  // ============================================================
  datosIniciales() {
    const m = this.mapa;
    return {
      modo: 'royale', survival: this.survival, nEq: this.nEq, equipos: this.nEq === 1 ? [EQUIPOS[0], { id: 'robots', nombre: 'Robots', color: '#9aa3b8' }] : EQUIPOS.slice(0, this.nEq), kills: this.ajustes.kills, duracion: this.ajustes.duracion,
      mapa: { id: m.id, nombre: m.nombre, ancho: m.ancho, alto: m.alto, cajas: m.cajas, tema: m.tema, escaleras: m.escaleras, agua: m.agua, terreno: m.terreno, lugares: m.lugares, casas: m.casas, esquinas: m.esquinas, calles: m.calles },
      cofres: m.cofres, zona: this.zona, bots: this.bots.map((b) => ({ id: b.id, nombre: b.nombre, color: b.color, equipo: b.equipo, traje: 'robot', bot: true })),
      botones: info.botones, raton: true, teclas: { Space: 'b', KeyR: 'e', KeyE: 'c', KeyF: 'c', KeyQ: 'nada', ArrowLeft: 'giraIzq', ArrowRight: 'giraDer' }, reglas: { saltar: 'b', empujar: null },
      armas: ARMAS, tReaparecer: this.tReaparecer,
    };
  }

  estado() {
    const jug = [];
    for (const j of this.jugadores.values()) {
      const ar = this.arma(j), ob = this.objeto(j);
      jug.push({
        id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), vx: r1(j.vx), vy: r1(j.vy), vz: Math.round(j.vz), su: j.suelo === null ? -1 : r1(j.suelo), es3: j.esc ? 1 : 0, c: 'feliz',
        m: j.muerto > 0 ? 1 : 0, r: r2(j.giro), p: r2(j.incl), eq: j.equipo, v: Math.max(0, Math.ceil(j.vida)), es: Math.round(j.escudo), ar: ar ? ar.id : ob ? ob.id : 'cuchillo', pr: ar ? ar.id : 'rifle', rz: ar ? ar.rz : 0,
        mu: ar ? [ar.m.c, ar.m.r] : [0, 0], rc: j.recargando > 0 && ar ? r2(j.recargando / ar.A.recarga) : 0, pw: Object.keys(j.pot), mt: j.piedra > 0 ? -1 : j.muerto > 0 && !this.survival ? r1(j.muerto) : 0, pt: j.proteccion > 0 ? 1 : 0, mul: r2(j.mult),
        cc: j.cdCuchillo > 0 ? r2(j.cdCuchillo / CUCHILLO.recarga) : 0, ap: j.apunta ? 1 : 0, tn: j.tension > 0 ? r2(j.tension) : 0, gm: ar && ar.A.arranque && j.entrada.a && j.giroMinigun < 1 ? r2(j.giroMinigun) : 0, k: j.stats.bajas, d: j.stats.muertes,
        mn: j.mano, iv: j.inv.map((q) => (!q ? 0 : q.t === 'arma' ? [q.id, q.rz, q.m.c + q.m.r] : [q.id, -1, q.n, ...(q.u ? [Math.ceil(q.u)] : [])])),
        // estados especiales (solo viajan cuando están activos)
        ...(j.cura && ob ? { cu: r2(j.cura.t / OBJETOS[ob.id].t) } : {}), ...(j.carga > 0 ? { cg: r2(j.carga) } : {}), ...(j.rev ? { rv: r2(j.rev.t / T_LEVANTAR) } : {}), ...(j.atrapado > 0 ? { at: r1(j.atrapado) } : {}), ...(j.hielo > 0 ? { hi: r1(j.hielo) } : {}), ...(j.gallina > 0 ? { ga: r1(j.gallina) } : {}), ...(j.ciego > 0 ? { ci: r1(j.ciego) } : {}),
        ...(j.gan ? { gn: [r1(j.gan.x), r1(j.gan.y), r1(j.gan.z), r2(j.gan.t)] } : {}), ...(j.jet > 0 ? { jt: [r2(j.jet), j.vuela ? 1 : 0] } : {}), ...(j.brinco > 1 ? { br: j.brinco } : {}), ...(this.survival && this.nEq && j.muerto > 0 && j.caida && this.tiempo - j.tMuerte < T_REVIVIR ? { tr: Math.ceil(T_REVIVIR - this.tiempo + j.tMuerte) } : {}),
      });
    }
    return {
      t: Date.now(), tj: r2(this.tiempo), tiempo: Math.max(0, Math.ceil(this.ajustes.duracion - this.tiempo)), f: this.fase, j: jug,
      cf: this.cofres.filter((c) => c.id < this.nFijos).map((c) => (c.abierto ? 1 : 0)).join(''), cx: this.cofres.filter((c) => c.id >= this.nFijos).map((c) => [c.id, c.x, c.y, c.z, c.c, c.abierto ? 1 : 0, c.r, c.eq || 0]),
      bo: this.suelo.map((o) => [o.id, o.x, o.y, o.z, o.t === 'mun' ? 'mun' : o.q.id, o.t === 'arma' ? o.q.rz : -1, o.q.n || 1]),
      gr: this.granadas.map((g) => [g.id, g.tipo, r1(g.x), r1(g.y), r1(g.z)]), ar: this.areas.map((a) => [a.id, a.tipo, a.x, a.y, a.z, a.r, r1(a.t)]), tr: this.trampas.map((t) => [t.id, t.tipo, t.x, t.y, t.z, t.eq]),
      ca: this.caja ? [this.caja.id, this.caja.x, this.caja.y, this.caja.z, r1(this.caja.t)] : 0, gana: this.fase === 'fin' ? this.ganador : undefined,
    };
  }

  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }
  terminado() { return this.fase === 'fin' && this.tFase > 6; }

  resultados() {
    const lista = [...this.jugadores.values()].filter((j) => !j.bot), premios = [];
    const premio = (titulo, desc, campo) => { const mejor = lista.reduce((m, j) => (!m || j.stats[campo] > m.stats[campo] ? j : m), null), n = mejor && Math.round(mejor.stats[campo]); if (n > 0) premios.push({ titulo, desc: desc(n), id: mejor.id, nombre: mejor.nombre }); };
    const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
    premio('Terminator', (n) => pl(n, 'kill', 'kills'), 'bajas'); premio('Imparable', (n) => `Racha de ${pl(n, 'kill', 'kills')} sin morir`, 'mejorRacha'); premio('Samurái', (n) => `Ha partido por la mitad a ${n}`, 'cuchilladas'); premio('Ángel de la guarda', (n) => `Ha revivido a ${n}`, 'revividos');
    premio('Granjero', (n) => `Ha convertido en gallina a ${n}`, 'gallinas'); premio('Tramposo', (n) => pl(n, 'kill con trampas', 'kills con trampas'), 'trampas'); premio('Pirotécnico', (n) => pl(n, 'kill con explosiones', 'kills con explosiones'), 'explosiones'); premio('Robin Hood', (n) => pl(n, 'kill con flechas', 'kills con flechas'), 'flechazos');
    premio('Puntería', (n) => pl(n, 'tiro en la cabeza', 'tiros en la cabeza'), 'cabezas'); premio('Buscador de tesoros', (n) => `Ha abierto ${pl(n, 'cofre', 'cofres')}`, 'cofres'); premio('Hombre cohete', (n) => `${pl(n, 'segundo', 'segundos')} volando`, 'vuelo'); premio('El enfermero', (n) => `Se ha curado ${n} de vida`, 'curado'); premio('Gatillo fácil', (n) => pl(n, 'disparo', 'disparos'), 'disparos');
    // survival: por orden de caída (el equipo entero cuenta lo que dura el último). Kills: por kills del equipo y luego las propias
    const eqs = this.puntosEquipos(), nEq = (e) => (eqs.find((q) => q[0] === e) || [0, 0])[1], dura = (e) => Math.max(...[...this.jugadores.values()].filter((j) => j.equipo === e).map((j) => j.tFin || (j.muerto > 0 ? 0 : 1e6)));
    const punt = (j) => (j.equipo === this.ganador ? 1e9 : 0) + (this.survival ? Math.round(dura(j.equipo) * 10) * 100 + Math.min(99, j.stats.bajas) : nEq(j.equipo) * 1000 + j.stats.bajas * 10 - Math.min(9, j.stats.muertes));
    const niveles = [...new Set(lista.map(punt))].sort((a, b) => b - a);
    return { titulo: 'Battle royale', premios: premios.slice(0, 8), ranking: niveles.map((n) => lista.filter((j) => punt(j) === n).map((j) => j.id)) };
  }

  destruir() {}
}

void altoDe;
module.exports = { info, Juego };
