// ============================================================
//  server/modos/gato.js — EL GATO GIGANTE (3D, tercera persona)
// ------------------------------------------------------------
//  Uno es un gato enorme. Los demás sois ratones y tenéis que llevar
//  queso a la ratonera antes de que se acabe el tiempo.
//   · Ratón: A coge y suelta el queso (con él corres menos; al llegar a la
//     ratonera se entrega solo), C chilla y sale un RATÓN DE CUERDA que
//     despista, D acelerón. Con un 🥒 PEPINO, C lo pone en el suelo: si el
//     gato pasa cerca, pega un bote del susto y se queda pasmado.
//   · Gato: A zarpazo (llega por encima de las mesas y un poco por debajo),
//     C maullido (sueltan el queso y tiemblan), D salto.
//   · A la jaula: un amigo te saca quedándose al lado 2 segundos.
//   · Ganan los ratones si juntan el queso; el gato, si los encierra a
//     todos a la vez o si se acaba el tiempo.
// ============================================================
const { Base3D, sitios, cabe, r1, r2, azar, entre, barajar, pl } = require('./base3d');
const { mini, bandera: comp } = require('../compartido');
const { MAPAS, construirMapa, mapaDelGato } = require('./gato-mapas');

const info = {
  id: 'gato', nombre: 'El gato gigante', minJugadores: 2, bots: true, fiesta: { min: 3, ajustes: { rondas: 1, mapa: 'azar', duracion: 90 } }, tipo: 'individual', equipos() { return []; },
  botones: [{ id: 'a', texto: 'COGER' }, { id: 'b', texto: 'SALTAR' }, { id: 'c', texto: 'CHILLAR' }, { id: 'd', texto: 'ACELERÓN' }],
  ajustes: [
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'rondas', nombre: 'Rondas (cada una, otro gato)', tipo: 'opciones', defecto: 3, opciones: [{ v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }, { v: 5, t: '5' }] },
    { clave: 'duracion', nombre: 'Tiempo', tipo: 'opciones', defecto: 120, opciones: [{ v: 90, t: '1:30' }, { v: 120, t: '2:00' }, { v: 180, t: '3:00' }] },
  ],
};
const ALCANCE = 205, CD = { zarpa: 1.15, chillo: 11, miau: 14, dashR: 3.2, dashG: 4.2 };

class JuegoGato extends Base3D {
  constructor(ajustes, jugadores) {
    super(ajustes); const ids = Object.keys(MAPAS); this.mapaId = !MAPAS[ajustes.mapa] ? azar(ids) : ajustes.mapa; this.mapa = construirMapa(this.mapaId); this.mapaG = mapaDelGato(this.mapa); this.total = ajustes.rondas || 1; this.dur = ajustes.duracion || 120; this.ronda = 0; this.turnos = [];
    this.quesos = []; this.cosas = []; this.cuerdas = []; this.pepinos = []; for (const d of jugadores) this.anadirJugador(d); this.empezarRonda();
  }
  anadirJugador(d) {
    const j = this.crear(d, { gato: false, preso: false, lleva: null, pepino: 0, cdA: 0, cdC: 0, susto: 0, pasmo: 0, golpe: 0, saca: 0, tPreso: 0, stats: { quesos: 0, cazados: 0, rescates: 0, sustos: 0, pepinos: 0, veces: 0 } }); this.jugadores.set(d.id, j); if (!this.puntos.has(d.id)) this.puntos.set(d.id, 0);
    if (this.ronda) { const c = azar(this.mapa.casas); this.colocar(j, c.x + Math.cos(c.a) * 80, c.y + Math.sin(c.a) * 80, 0, c.a); } return j;
  }
  quitarJugador(id) { const j = this.jugadores.get(id); if (j) this.soltar(j); super.quitarJugador(id); if (j && j.gato && this.fase === 'juego') this.acabarRonda('ratones', 'El gato se ha ido'); }
  ratones() { return [...this.jugadores.values()].filter((j) => !j.gato); }
  elGato() { return [...this.jugadores.values()].find((j) => j.gato); }

  empezarRonda() {
    this.ronda++; this.fase = 'cuenta'; this.tFase = 0; this.reloj = this.dur; this.hechos = 0; this.cosas = []; this.cuerdas = []; this.pepinos = []; this.tCosa = 9; const l = [...this.jugadores.values()];
    // el gato: uno que no lo haya sido todavía (primero, personas de verdad)
    if (!this.turnos.some((id) => this.jugadores.has(id))) this.turnos = barajar(l.map((j) => j.id)).sort((a, b) => (this.jugadores.get(a).bot ? 1 : 0) - (this.jugadores.get(b).bot ? 1 : 0)); let g = null; while (!g && this.turnos.length) g = this.jugadores.get(this.turnos.shift()); g = g || l[0];
    const C = this.mapa.camaG, n = l.length - 1; let k = 0;
    for (const j of barajar(l)) { Object.assign(j, { gato: j === g, preso: false, lleva: null, pepino: 0, cdA: 0, cdC: 0, susto: 0, pasmo: 0, golpe: 0, saca: 0, tPreso: 0, cdDash: 0, mult: 1 }); if (j === g) { this.colocar(j, C.x, C.y, 0, Math.atan2(this.mapa.alto / 2 - C.y, this.mapa.ancho / 2 - C.x)); continue; } const c = this.mapa.casas[k % 2], f = Math.floor(k / 2); k++; this.colocar(j, c.x + Math.cos(c.a) * 85 + Math.sin(c.a) * (f - 1) * 62, c.y + Math.sin(c.a) * 85 + Math.cos(c.a) * (f - 1) * 62, 0, c.a); }
    this.meta = Math.max(4, Math.min(18, Math.round(n * 2.4 * (this.dur / 120) + 1))); this.quesos = []; const q = barajar(this.mapa.quesos); this.libres = q; for (let i = 0; i < Math.min(q.length - 3, 5 + n); i++) this.ponerQueso(); const oro = this.mapa.quesos.find((s) => s[3]); if (oro && !this.quesos.some((s) => s.oro)) { this.libres.splice(this.libres.indexOf(oro), 1); this.quesos.push({ id: ++this.ids, x: oro[0], y: oro[1], z: oro[2], oro: true, por: null, sitio: oro }); }
    this.eventos.push({ t: 'ronda', n: this.ronda, de: this.total, id: g.id });
  }
  ponerQueso() { const s = this.libres.shift(); if (!s) return; this.quesos.push({ id: ++this.ids, x: s[0], y: s[1], z: s[2], oro: !!s[3], por: null, sitio: s }); }
  soltar(j) { const q = this.quesos.find((o) => o.por === j.id); j.lleva = null; if (!q) return; q.por = null; q.x = j.x + Math.cos(j.dir || 0) * 34; q.y = j.y + Math.sin(j.dir || 0) * 34; if (!cabe(this.mapa, q.x, q.y, 6, j.z)) { q.x = j.x; q.y = j.y; } q.z = comp.sueloBan(this.mapa, q.x, q.y, j.z + 12); q.t = 0.4; }

  actualizar(dt) {
    this.tiempo += dt; this.tFase += dt; mini.moverCajas(this.mapa, this.tiempo); const js = [...this.jugadores.values()], quieto = this.fase !== 'juego', gato = this.elGato();
    for (const j of js) {
      for (const k of ['cdA', 'cdC', 'susto', 'pasmo', 'golpe']) j[k] = Math.max(0, j[k] - dt);
      const mapa = this.mapa; if (j.gato) this.mapa = this.mapaG;
      const evs = this.mover(j, dt, { dash: 'd', para: quieto || j.preso || j.pasmo > 0, mult: j.gato ? 1.06 + Math.min(0.18, (this.jugadores.size - 2) * 0.025) : (j.lleva ? 0.84 : 1.04) * (j.susto > 0 ? 0.45 : 1), op: j.gato ? { cdDash: CD.dashG, dash: 1.5 } : { cdDash: CD.dashR } }); this.mapa = mapa; void evs;
      if (j.preso) { const J = this.mapa.jaula, k = j.nj || 0; j.x = J.x + Math.cos(k * 2.1) * 42; j.y = J.y + Math.sin(k * 2.1) * 42; j.z = 6; j.vx = j.vy = j.vz = 0; j.suelo = 6; }
    }
    this.separar(js.filter((j) => !j.preso && !j.gato));
    for (const q of this.quesos) { q.t = Math.max(0, (q.t || 0) - dt); if (q.por) { const j = this.jugadores.get(q.por); if (j) { q.x = j.x; q.y = j.y; q.z = j.z; } } }
    if (this.fase === 'cuenta') { if (this.tFase > 4) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } return; }
    if (this.fase === 'finRonda') { if (this.tFase > 5) { if (this.ronda >= this.total) { this.fase = 'fin'; this.tFase = 0; this.eventos.push({ t: 'fin' }); } else this.empezarRonda(); } return; }
    if (this.fase !== 'juego') return;
    this.reloj -= dt; for (const j of js) if (j.gato) this.pasoGato(j, dt); else this.pasoRaton(j, dt, gato);
    this.juguetes(dt, gato);
    const rs = this.ratones(); if (!rs.length || !gato) return this.acabarRonda('nadie', ''); if (rs.every((j) => j.preso)) return this.acabarRonda('gato', '¡Todos en la jaula!'); if (this.reloj <= 0) this.acabarRonda('gato', '¡Se acabó el tiempo!');
  }

  pasoRaton(j, dt, gato) {
    const a = this.pulsa(j, 'a'), c = this.pulsa(j, 'c');
    if (j.preso) { j.tPreso += dt; if (j.tPreso > (this.jugadores.size < 5 ? 15 : 26)) this.liberar([j], null); return; }
    // ¿estoy abriendo la jaula?
    const J = this.mapa.jaula, hay = this.ratones().filter((q) => q.preso); if (hay.length && Math.hypot(j.x - J.x, j.y - J.y) < J.r + 62 && j.z < 40) { j.saca += dt; if (j.saca >= 2) { j.saca = 0; this.liberar(hay, j); } } else j.saca = 0;
    if (a) { if (j.lleva) { this.soltar(j); this.eventos.push({ t: 'suelta', id: j.id }); } else { let m = null, md = 74; for (const q of this.quesos) { if (q.por || q.t > 0 || Math.abs(q.z - j.z) > 60) continue; const d = Math.hypot(q.x - j.x, q.y - j.y); if (d < md) { md = d; m = q; } } if (m) { m.por = j.id; j.lleva = m.id; this.eventos.push({ t: 'coge', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), oro: m.oro ? 1 : 0 }); } } }
    if (c && !j.cdC) {
      if (j.pepino) { j.pepino = 0; j.cdC = 3; this.pepinos.push({ id: ++this.ids, x: j.x, y: j.y, z: j.z, de: j.id }); this.eventos.push({ t: 'pepino', id: j.id, x: r1(j.x), y: r1(j.y) }); }
      else { j.cdC = CD.chillo; const g = j.giro; this.cuerdas.push({ id: ++this.ids, x: j.x, y: j.y, a: g, t: 7, de: j.id }); this.eventos.push({ t: 'chillo', id: j.id, x: r1(j.x), y: r1(j.y) }); }
    }
    // entregar en la ratonera
    if (j.lleva) for (const h of this.mapa.casas) if (Math.hypot(j.x - h.x, j.y - h.y) < 105 && j.z < 60) {
      const q = this.quesos.find((o) => o.id === j.lleva); j.lleva = null; if (!q) break; this.quesos.splice(this.quesos.indexOf(q), 1); this.libres.push(q.sitio); this.ponerQueso(); const v = q.oro ? 3 : 1; this.hechos += v; j.stats.quesos += v; this.sumar(j.id, v * 2); this.eventos.push({ t: 'entrega', id: j.id, x: r1(h.x), y: r1(h.y), v }); if (this.hechos >= this.meta) this.acabarRonda('ratones', '¡Despensa llena!'); break;
    }
    void gato;
  }
  pasoGato(j, dt) {
    const a = this.pulsa(j, 'a'), c = this.pulsa(j, 'c'); if (j.pasmo > 0) { j.zz = 0; return; }
    if (a && !j.cdA) { j.cdA = CD.zarpa; j.zz = 0.2; this.eventos.push({ t: 'zarpa', id: j.id, x: r1(j.x), y: r1(j.y) }); }
    if (j.zz > 0) { j.zz -= dt; if (j.zz <= 0) { let n = 0; for (const r of this.ratones()) { if (r.preso || r.salvo > this.tiempo) continue; const dx = r.x - j.x, dy = r.y - j.y, d = Math.hypot(dx, dy); if (d > ALCANCE || r.z > 262 || (d > 70 && Math.abs(comp.corto ? comp.corto(Math.atan2(dy, dx) - j.giro) : Math.atan2(Math.sin(Math.atan2(dy, dx) - j.giro), Math.cos(Math.atan2(dy, dx) - j.giro))) > 0.95)) continue; if (this.tapado(j, r, d)) continue; this.cazar(j, r); n++; } if (!n) this.eventos.push({ t: 'aire', id: j.id }); } }
    if (c && !j.cdC) { j.cdC = CD.miau; let n = 0; for (const r of this.ratones()) if (!r.preso && Math.hypot(r.x - j.x, r.y - j.y) < 470) { r.susto = 1.7; if (r.lleva) this.soltar(r); n++; } j.stats.sustos += n; this.eventos.push({ t: 'miau', id: j.id, x: r1(j.x), y: r1(j.y) }); }
    for (const p of [...this.pepinos]) if (Math.hypot(p.x - j.x, p.y - j.y) < 150) { this.pepinos.splice(this.pepinos.indexOf(p), 1); j.pasmo = 2.6; j.zz = 0; const an = Math.atan2(j.y - p.y, j.x - p.x); this.lanzar(j, an, 9, 520); const de = this.jugadores.get(p.de); if (de) { de.stats.pepinos++; this.sumar(de.id, 1); } this.eventos.push({ t: 'bote', id: j.id, de: p.de, x: r1(p.x), y: r1(p.y) }); break; }
  }
  // un ratón detrás de una pared alta no se caza; debajo de una mesa, solo si está cerca del borde
  tapado(j, r, d) { if (d < 60) return false; const dir = { x: (r.x - j.x) / d, y: (r.y - j.y) / d, z: 0 }, z = Math.max(24, r.z + 26); return comp.rayoMapa(this.mapa, j.x, j.y, z, dir, d) < d - 26; }
  cazar(j, r) { this.soltar(r); r.preso = true; r.tPreso = 0; r.nj = this.ratones().filter((q) => q.preso).length - 1; r.golpe = 0.5; j.stats.cazados++; r.stats.veces++; this.sumar(j.id, 3); this.eventos.push({ t: 'caza', id: r.id, de: j.id, x: r1(r.x), y: r1(r.y), z: r1(r.z) }); const J = this.mapa.jaula; this.colocar(r, J.x, J.y, 6, r.giro); }
  liberar(l, quien) { const J = this.mapa.jaula; l.forEach((r, k) => { const a = Math.atan2(this.mapa.alto / 2 - J.y, this.mapa.ancho / 2 - J.x) + (k - (l.length - 1) / 2) * 0.5; r.preso = false; r.salvo = this.tiempo + 2.2; this.colocar(r, J.x + Math.cos(a) * (J.r + 70), J.y + Math.sin(a) * (J.r + 70), 0, a); }); if (quien) { quien.stats.rescates += l.length; quien.salvo = this.tiempo + 1.4; this.sumar(quien.id, 2 * l.length); } this.eventos.push({ t: 'libre', id: quien ? quien.id : null, l: l.map((r) => r.id), x: J.x, y: J.y }); }

  // ratones de cuerda y pepinos por el suelo
  juguetes(dt, gato) {
    for (const c of [...this.cuerdas]) { c.t -= dt; const v = 330 * dt, nx = c.x + Math.cos(c.a) * v, ny = c.y + Math.sin(c.a) * v; if (cabe(this.mapa, nx, ny, 18)) { c.x = nx; c.y = ny; c.a += Math.sin(this.tiempo * 3 + c.id) * dt * 0.9; } else c.a += 1.9 + Math.random(); if (c.t <= 0 || (gato && gato.zz > 0 && Math.hypot(c.x - gato.x, c.y - gato.y) < ALCANCE)) { this.cuerdas.splice(this.cuerdas.indexOf(c), 1); this.eventos.push({ t: 'muelle', x: r1(c.x), y: r1(c.y), gato: c.t > 0 ? 1 : 0 }); } }
    this.tCosa -= dt; if (this.tCosa <= 0 && this.cosas.length < 2) { this.tCosa = entre(9, 14); const [x, y] = sitios(this.mapa, 1, 46)[0]; this.cosas.push({ id: ++this.ids, x, y }); this.eventos.push({ t: 'hayPepino' }); }
    for (const c of [...this.cosas]) { const j = this.ratones().find((q) => !q.preso && !q.pepino && Math.hypot(q.x - c.x, q.y - c.y) < 54 && q.z < 60); if (j) { this.cosas.splice(this.cosas.indexOf(c), 1); j.pepino = 1; j.cdC = 0; this.eventos.push({ t: 'cogeP', id: j.id }); } }
  }
  acabarRonda(g, por) { if (this.fase !== 'juego') return; this.fase = 'finRonda'; this.tFase = 0; const gato = this.elGato(); for (const j of this.jugadores.values()) if (j.lleva) this.soltar(j); if (g === 'ratones') for (const j of this.ratones()) this.sumar(j.id, 3); if (g === 'gato' && gato) this.sumar(gato.id, 5); this.eventos.push({ t: 'gana', g, por, id: gato ? gato.id : null }); }

  datosIniciales() { const l = (q) => ({ ...q, _rejilla: undefined }); return { modo: 'gato', botones: info.botones, reglas: { saltar: null, empujar: null }, mapa: l(this.mapa), mapaG: l(this.mapaG), rondas: this.total, raton: true, teclas: { KeyE: 'a', KeyQ: 'c', KeyF: 'c', ShiftLeft: 'd', Space: 'b' } }; }
  estado() {
    return { t: Date.now(), tj: r2(this.tiempo), f: this.fase, cu: this.fase === 'cuenta' ? r1(4 - this.tFase) : 0, ro: this.ronda, tiempo: Math.max(0, Math.ceil(this.reloj)), h: this.hechos, me: this.meta, q: this.quesos.map((q) => [q.id, r1(q.x), r1(q.y), r1(q.z), q.oro ? 1 : 0, q.por || 0]), c: this.cuerdas.map((c) => [c.id, r1(c.x), r1(c.y), r2(c.a)]), o: this.cosas.map((c) => [c.id, r1(c.x), r1(c.y)]), p: this.pepinos.map((c) => [c.id, r1(c.x), r1(c.y), r1(c.z)]),
      j: [...this.jugadores.values()].map((j) => ({ ...this.deBase(j), ga: j.gato ? 1 : 0, pr: j.preso ? 1 : 0, ll: j.lleva ? 1 : 0, pe: j.pepino, ka: r1(j.cdA), kc: r1(j.cdC), su2: j.susto > 0 ? 1 : 0, pa: j.pasmo > 0 ? 1 : 0, zz: j.zz > 0 || j.cdA > CD.zarpa - 0.42 ? 1 : 0, sc: r2(j.saca / 2), pt: this.puntos.get(j.id) || 0 })) };
  }
  resultados() {
    const rk = this.porPuntos(), g = rk[0] && this.jugadores.get(rk[0][0]);
    return { titulo: rk[0] && rk[0].length > 1 ? '¡Empate!' : g ? `¡Gana ${g.nombre}!` : 'Fin', premios: this.premios([['🧀 Rey del queso', 'quesos', (v) => pl(v, 'queso entregado', 'quesos entregados')], ['🐱 Zarpas de acero', 'cazados', (v) => pl(v, 'ratón cazado', 'ratones cazados')], ['🗝️ Héroe de la jaula', 'rescates', (v) => pl(v, 'amigo rescatado', 'amigos rescatados')], ['🥒 Maestro del pepino', 'pepinos', (v) => pl(v, 'susto al gato', 'sustos al gato')], ['🪤 Carne de jaula', 'veces', (v) => `Cazado ${pl(v, 'vez', 'veces')}`, true]]), ranking: rk, puntos: Object.fromEntries(this.puntos) };
  }
}
module.exports = { info, Juego: JuegoGato };
