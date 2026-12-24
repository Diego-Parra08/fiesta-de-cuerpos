// ============================================================
//  server/modos/patata.js — LA PATATA BOMBA (3D, tercera persona)
// ------------------------------------------------------------
//  Uno empieza con una patata bomba en la cabeza. Se la pasa a otro
//  tocándolo. Nadie sabe cuándo explota: pita cada vez más deprisa.
//  Al que le explota, eliminado; la patata cae sobre otro. ¡El
//  último en pie gana la ronda!
//   · Quien la lleva corre un poco más.
//   · No se la puedes devolver al que te la acaba de dar (2 s).
//   · Con 7 o más jugadores vivos hay DOS patatas.
//   · Cosas que se cogen: ⚡ rapidez, 🛡 escudo (rebota la patata) y
//     👻 capa (casi no se te ve).
//   · Los eliminados son fantasmas: vuelan y pueden dar SUSTOS.
//  Botones: A = IMPULSO, B = SALTAR.
// ============================================================
const { Base3D, sitios, cabe, r1, r2, azar, entre, barajar, pl } = require('./base3d');
const { mini, fps } = require('../compartido');
const { MAPAS, construirMapa } = require('./patata-mapas');

const info = {
  id: 'patata', nombre: 'La patata bomba', minJugadores: 2, bots: true, fiesta: { min: 2, ajustes: { rondas: 1, mapa: 'azar' } }, tipo: 'individual', equipos() { return []; },
  botones: [{ id: 'a', texto: 'IMPULSO' }, { id: 'b', texto: 'SALTAR' }],
  ajustes: [
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'rondas', nombre: 'Rondas', tipo: 'opciones', defecto: 3, opciones: [{ v: 1, t: '1' }, { v: 3, t: '3' }, { v: 5, t: '5' }] },
  ],
};

const COSAS = ['rayo', 'escudo', 'capa'], CD_SUSTO = 5;

class JuegoPatata extends Base3D {
  constructor(ajustes, jugadores) {
    super(ajustes); this.n = jugadores.length; const ids = Object.keys(MAPAS); this.mapaId = ajustes.mapa === 'azar' || !MAPAS[ajustes.mapa] ? azar(ids) : ajustes.mapa; this.mapa = construirMapa(this.mapaId, this.n); this.total = ajustes.rondas || 1; this.ronda = 0; this.bombas = []; this.cosas = [];
    for (const d of jugadores) this.anadirJugador(d); this.empezarRonda();
  }
  anadirJugador(d) {
    const j = this.crear(d, { vivo: false, stats: { pases: 0, sustos: 0, ganadas: 0, tiempo: 0, muelles: 0, bums: 0, escapes: 0 }, rayo: 0, escudo: 0, capa: 0, freno: 0, no: null, tNo: 0, cdSusto: 0 }); this.jugadores.set(d.id, j); if (!this.puntos.has(d.id)) this.puntos.set(d.id, 0);
    const [x, y] = sitios(this.mapa, 1)[0]; this.colocar(j, x, y, 70); if (this.ronda) j.fan = true; return j;
  }
  quitarJugador(id) { for (const b of this.bombas) if (b.de === id) { b.de = null; b.t = 0; } super.quitarJugador(id); }
  vivos() { return [...this.jugadores.values()].filter((j) => j.vivo); }

  empezarRonda() {
    this.ronda++; this.fase = 'cuenta'; this.tFase = 0; this.bombas = []; this.cosas = []; this.tCosa = 4; const l = barajar([...this.jugadores.values()]), s = sitios(this.mapa, l.length);
    l.forEach((j, k) => { const [x, y] = s[k]; j.vivo = true; j.fan = false; Object.assign(j, { rayo: 0, escudo: 0, capa: 0, freno: 0, no: null, tNo: 0, cdDash: 0, mult: 1 }); this.colocar(j, x, y, 0, Math.atan2(this.mapa.alto / 2 - y, this.mapa.ancho / 2 - x)); });
    this.eventos.push({ t: 'ronda', n: this.ronda, de: this.total });
  }
  nuevaBomba() { const v = this.vivos().length; return { id: ++this.ids, de: null, t: 0, dur: v <= 2 ? entre(8, 15) : v <= 4 ? entre(9, 16) : entre(8.5, 14.5), espera: this.bombas.length ? 0.6 : 1.4 }; }
  // la patata cae del cielo sobre alguien (al que ha tenido menos suerte ya no)
  asignar(b) { const l = this.vivos().filter((j) => !this.bombas.some((q) => q.de === j.id)); if (!l.length) return; l.sort((p, q) => (p.stats.tuvo || 0) - (q.stats.tuvo || 0) + (Math.random() - 0.5) * 1.6); const j = l[0]; j.stats.tuvo = (j.stats.tuvo || 0) + 1; b.de = j.id; b.t = 0; j.no = null; j.capa = 0; this.eventos.push({ t: 'toca', id: j.id }); }

  actualizar(dt) {
    this.tiempo += dt; this.tFase += dt; mini.moverCajas(this.mapa, this.tiempo); const js = [...this.jugadores.values()];
    for (const j of js) {
      j.tNo = Math.max(0, j.tNo - dt); for (const k of ['rayo', 'escudo', 'capa', 'freno', 'cdSusto']) j[k] = Math.max(0, j[k] - dt);
      if (j.fan) { j.giro = j.entrada.r || 0; const e = fps.girarEntrada({ x: j.entrada.x, y: j.entrada.y, b: !!j.entrada.b }, j.giro); mini.pasoFantasma(j, e, this.mapa, dt); if (this.pulsa(j, 'a') && !j.cdSusto && this.fase === 'juego') this.susto(j); continue; }
      const con = this.bombas.find((b) => b.de === j.id); if (con) j.stats.tiempo += dt;
      for (const ev of this.mover(j, dt, { dash: 'a', para: this.fase !== 'juego' && this.fase !== 'fin' && this.fase !== 'finRonda', mult: (con ? 1.19 : 1) * (j.rayo ? 1.28 : 1) * (j.freno ? 0.3 : 1), op: { cdDash: con ? 1.7 : 2.6 } })) if (ev === 'muelle') j.stats.muelles++;
    }
    this.separar(js.filter((j) => !j.fan));
    if (this.fase === 'cuenta') { if (this.tFase > 3) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } return; }
    if (this.fase === 'finRonda') { if (this.tFase > 4.5) { if (this.ronda >= this.total) { this.fase = 'fin'; this.tFase = 0; this.eventos.push({ t: 'fin' }); } else this.empezarRonda(); } return; }
    if (this.fase !== 'juego') return;
    const vivos = this.vivos(); if (vivos.length <= 1) return this.acabarRonda(vivos[0]);
    // cuántas patatas toca que haya
    const quiero = Math.min(vivos.length - 1, vivos.length >= 7 ? 2 : 1); while (this.bombas.length < quiero) this.bombas.push(this.nuevaBomba());
    for (const b of [...this.bombas]) {
      if (!b.de) { b.espera -= dt; if (b.espera <= 0) { if (this.bombas.filter((q) => q.de).length >= quiero) { this.bombas.splice(this.bombas.indexOf(b), 1); continue; } this.asignar(b); } continue; }
      b.t += dt; const j = this.jugadores.get(b.de); if (!j) { b.de = null; b.espera = 0.5; continue; }
      if (b.t >= b.dur) { this.explotar(b, j); continue; }
      // ¿toca a alguien?
      if (j.freno > 0) continue; let q = null, md = 68; for (const o of vivos) { if (o === j || !o.vivo || this.bombas.some((c) => c.de === o.id) || (j.no === o.id && j.tNo > 0) || Math.abs(o.z - j.z) > 62) continue; const d = Math.hypot(o.x - j.x, o.y - j.y); if (d < md) { md = d; q = o; } }
      if (q) this.pasar(b, j, q);
    }
    this.poderes(dt, vivos);
  }
  pasar(b, j, q) {
    if (q.escudo > 0) { q.escudo = 0; const a = Math.atan2(j.y - q.y, j.x - q.x); this.lanzar(j, a, 10, 260); j.freno = 0.5; j.no = q.id; j.tNo = 1.5; q.stats.escapes++; this.eventos.push({ t: 'rebota', id: q.id, de: j.id, x: r1(q.x), y: r1(q.y), z: r1(q.z) }); return; }
    b.de = q.id; q.no = j.id; q.tNo = 2; q.freno = 0.55; q.capa = 0; j.rayo = Math.max(j.rayo, 0.7); j.stats.pases++; q.stats.tuvo = (q.stats.tuvo || 0) + 1; if (b.dur - b.t < 1.1) b.dur = b.t + 1.1; this.eventos.push({ t: 'pasa', id: q.id, de: j.id, x: r1(q.x), y: r1(q.y), z: r1(q.z) });
  }
  explotar(b, j) {
    this.bombas.splice(this.bombas.indexOf(b), 1); j.vivo = false; j.fan = true; j.stats.bums++; this.eventos.push({ t: 'bum', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) });
    for (const o of this.vivos()) { this.sumar(o.id, 1); const d = Math.hypot(o.x - j.x, o.y - j.y); if (d < 190 && Math.abs(o.z - j.z) < 130) this.lanzar(o, Math.atan2(o.y - j.y, o.x - j.x), 11 * (1 - d / 260), 330); }
    j.z += 40; j.vx = j.vy = 0; j.cdSusto = 2;
  }
  susto(j) { j.cdSusto = CD_SUSTO; let n = 0; for (const o of this.vivos()) { const d = Math.hypot(o.x - j.x, o.y - j.y); if (d < 150 && Math.abs(o.z - j.z) < 150) { this.lanzar(o, Math.atan2(o.y - j.y, o.x - j.x), 7.5, 210); n++; } } if (n) j.stats.sustos += n; this.eventos.push({ t: 'susto', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), n }); }
  poderes(dt, vivos) {
    this.tCosa -= dt; if (this.tCosa <= 0 && this.cosas.length < Math.min(4, 1 + Math.floor(vivos.length / 2))) { this.tCosa = entre(4, 7); for (let k = 0; k < 40; k++) { const x = entre(90, this.mapa.ancho - 90), y = entre(90, this.mapa.alto - 90); if (cabe(this.mapa, x, y, 36)) { this.cosas.push({ id: ++this.ids, tipo: azar(COSAS), x: Math.round(x), y: Math.round(y) }); break; } } }
    for (const c of [...this.cosas]) { const j = vivos.find((q) => q.vivo && Math.hypot(q.x - c.x, q.y - c.y) < 52 && q.z < 60); if (!j) continue; this.cosas.splice(this.cosas.indexOf(c), 1); if (c.tipo === 'rayo') j.rayo = 5; else if (c.tipo === 'escudo') j.escudo = 12; else j.capa = 6; this.eventos.push({ t: 'coge', id: j.id, q: c.tipo, x: c.x, y: c.y }); }
  }
  acabarRonda(g) { this.fase = 'finRonda'; this.tFase = 0; this.bombas = []; if (g) { this.sumar(g.id, 2); g.stats.ganadas++; } this.eventos.push({ t: 'gana', id: g ? g.id : null }); }

  datosIniciales() { return { modo: 'patata', botones: info.botones, reglas: { saltar: null, empujar: null }, mapa: { ...this.mapa, _rejilla: undefined }, rondas: this.total }; }
  estado() {
    return { t: Date.now(), tj: r2(this.tiempo), f: this.fase, cu: this.fase === 'cuenta' ? r1(3 - this.tFase) : 0, ro: this.ronda, b: this.bombas.filter((b) => b.de).map((b) => [b.id, b.de, Math.min(10, Math.floor(Math.pow(b.t / b.dur, 1.25) * 11))]), o: this.cosas.map((c) => [c.id, c.tipo, c.x, c.y]),
      j: [...this.jugadores.values()].map((j) => ({ ...this.deBase(j), v: j.vivo ? 1 : 0, fa: j.fan ? 1 : 0, ry: j.rayo > 0 ? 1 : 0, es: j.escudo > 0 ? 1 : 0, ca: j.capa > 0 ? 1 : 0, no: j.tNo > 0 ? j.no : 0, cs: r1(j.cdSusto), pt: this.puntos.get(j.id) || 0 })) };
  }
  resultados() {
    const rk = this.porPuntos(), g = rk[0] && this.jugadores.get(rk[0][0]);
    return { titulo: rk[0] && rk[0].length > 1 ? '¡Empate!' : g ? `¡Gana ${g.nombre}!` : 'Fin', premios: this.premios([['🥔 Manos calientes', 'pases', (v) => `Ha pasado la patata ${pl(v, 'vez', 'veces')}`], ['🐇 Canguro', 'muelles', (v) => pl(v, 'salto en cama elástica', 'saltos en camas elásticas')], ['👻 Alma en pena', 'sustos', (v) => pl(v, 'susto de fantasma', 'sustos de fantasma')], ['🛡 Intocable', 'escapes', (v) => `Ha rebotado la patata ${pl(v, 'vez', 'veces')}`], ['💥 Puré', 'bums', (v) => `Le ha explotado ${pl(v, 'vez', 'veces')}`, true]]), ranking: rk };
  }
}
module.exports = { info, Juego: JuegoPatata };
