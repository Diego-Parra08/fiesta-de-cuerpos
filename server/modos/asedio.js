// ============================================================
//  server/modos/asedio.js — ASEDIO AL CASTILLO (3D, dos equipos)
// ------------------------------------------------------------
//   1. CONSTRUIR (90 s): los dos equipos a la vez, cada uno en su
//      parcela: bloques, trampas y el rey donde quieran.
//   2. ASALTO: un equipo ataca el castillo del otro con catapultas,
//      ariete, escaleras y martillos. Los muros se rompen de verdad.
//   3. Se cambian los papeles.
//   Antes de cada asalto cada uno elige un objeto RARO (gratis), un ARMA
//   y se compra COSAS con sus monedas (también mientras espera a volver).
//   Por el campo salen más. Al morir se queda todo en el suelo y lo coge
//   cualquiera (OBJETOS y ARMAS, en compartido/asedio.mjs).
//   Una parte del castillo ya está hecha (HECHO) y detrás hay un patio.
//   Gana quien tarde menos en quitarle la corona al rey (estar a su
//   lado unos segundos). Si no llega ninguno, el que más cerca se quede.
//  Botones: A = poner / golpear / disparar, B = SALTAR,
//  C = quitar / coger máquinas / reparar, D = IMPULSO.
// ============================================================
const { Base3D, cabe, r1, r2, azar, entre, barajar, pl } = require('./base3d');
const { asedio: K, bandera: comp } = require('../compartido');
const { MAPAS, construirMapa, PLANOS } = require('./asedio-mapas');
const { C, N, PISOS, PIEZAS, LETRA, CATA, VISTA, MEDIO, ANCHO, ALTO, OBJETOS, ARMAS, HUECOS, PRECIO_RARO, T_BARRIL, T_LAVA, R_LAVA, R_HIELO, T_HIELO, HECHO, sirve } = K;

const info = {
  id: 'asedio', nombre: 'Asedio al castillo', minJugadores: 2, bots: true, fiesta: { min: 2, ajustes: { obra: 60, asalto: 100, mapa: 'azar' } }, tipo: 'equipos', eligenEquipo: true,
  botones: [{ id: 'a', texto: 'PONER' }, { id: 'b', texto: 'SALTAR' }, { id: 'c', texto: 'QUITAR' }, { id: 'd', texto: 'IMPULSO' }], raton: true,
  ajustes: [
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'obra', nombre: 'Tiempo para construir', tipo: 'opciones', defecto: 90, opciones: [{ v: 60, t: '60 s' }, { v: 90, t: '90 s' }, { v: 120, t: '2 min' }] },
    { clave: 'asalto', nombre: 'Tiempo de cada asalto', tipo: 'opciones', defecto: 150, opciones: [{ v: 100, t: '1:40' }, { v: 150, t: '2:30' }, { v: 210, t: '3:30' }] },
  ],
  equipos() { return [{ id: 'azul', nombre: 'Azules', color: '#4aa3ff' }, { id: 'rojo', nombre: 'Rojos', color: '#ff5a5f' }]; },
};
const EQ = ['azul', 'rojo'], OTRO = { azul: 'rojo', rojo: 'azul' }, VIDA = 120, T_PREPARA = 22, T_CAMBIO = 5, T_CORONA = 6, REP = 8;
const DANO = { martillo: 9, martilloP: 28, espada: 4, espadaP: 44, arco: 15, ariete: 95, arieteP: 45, flecha: 27, piedra: 150, piedraP: 60, pinchos: 34 };

class JuegoAsedio extends Base3D {
  constructor(ajustes, jugadores) {
    super(ajustes); this.n = jugadores.length; const ids = Object.keys(MAPAS); this.mapa = construirMapa(ajustes.mapa === 'azar' || !MAPAS[ajustes.mapa] ? azar(ids) : ajustes.mapa); this.base = [...this.mapa.cajas]; this.T1 = ajustes.obra || 90; this.T2 = ajustes.asalto || 150;
    this.g = { azul: new Map(), rojo: new Map() }; this.rey = { azul: { cx: 6, cy: 4, l: 0 }, rojo: { cx: 6, cy: 4, l: 0 } }; this.oro = { azul: 100 + this.n * 6, rojo: 100 + this.n * 6 }; this.auto = { azul: false, rojo: false }; this.plano = {}; this.tAuto = { azul: 0, rojo: 0 }; for (const e of EQ) this.plano[e] = { ...azar(PLANOS)(), i: 0 };
    for (const e of EQ) for (const [x, y, l] of HECHO) this.g[e].set(K.clave(x, y, l), { t: 'piedra', hp: PIEZAS.piedra.vida, fijo: true }); this.orden = barajar(EQ); this.asalto = 0; this.at = null; this.marcas = { azul: null, rojo: null }; this.corona = 0; this.esc = []; this.arietes = []; this.catas = []; this.piedras = []; this.fase = 'construir'; this.sucio = true; this.refrescar();
    for (const d of jugadores) this.anadirJugador(d); this.eventos.push({ t: 'obra' });
  }
  anadirJugador(d) {
    const j = this.crear(d, { equipo: d.equipo === 'rojo' ? 'rojo' : 'azul', vida: VIDA, mu: 0, lleva: '', maq: -1, carga: 0, cdA: 0, cdC: 0, cdPin: 0, emb: 0, rep: REP, listo: !!d.bot, inv: [], raro: null, arma: 'martillo', mon: 0, gana: 0, fue: 0, esd: 0, que: 0, quePor: 0, cdR: 0, hel: 0, stats: { puestos: 0, rotos: 0, bajas: 0, muertes: 0, coronas: 0, reparados: 0, tiros: 0 } }); this.jugadores.set(d.id, j); this.aSuSitio(j); return j;
  }
  quitarJugador(id) { const j = this.jugadores.get(id); if (j) this.soltar(j); super.quitarJugador(id); }
  papel(j) { return j.equipo === this.at ? 'ataca' : 'defiende'; }
  equipo(e) { return [...this.jugadores.values()].filter((j) => j.equipo === e); }
  get de() { return this.at ? OTRO[this.at] : null; }

  // ---------- la cuadrícula ----------
  letra(b) { if (LETRA[b.t]) return LETRA[b.t]; const v = b.hp / PIEZAS[b.t].vida, n = v > 0.67 ? 0 : v > 0.34 ? 1 : 2; return (b.t === 'piedra' ? 'ABC' : 'abc')[n]; }
  texto(e) { const t = new Array(N * N * PISOS).fill('.'); for (const [k, b] of this.g[e]) t[k] = this.letra(b); return t.join(''); }
  refrescar() { this.sucio = false; this.cz = EQ.map((e) => this.texto(e)); K.montar(this.mapa, this.base, this.cz); this.ponEsc(); }
  // las que apoyan los que atacan y dos fijas por detrás, para que el que vuelve al patio pueda subir a su castillo
  ponEsc() { const e = this.de, l = []; if (e) for (const cy of [2, 6]) { const h = K.altura(this.cz[EQ.indexOf(e)], N - 1, cy); if (!h) continue; const [x, y] = K.centro(e, N - 1, cy), s = e === 'azul' ? 1 : -1; l.push({ id: -cy, x: x - s * C / 2, y, dx: s, dy: 0, z0: 0, z1: h * C }); } this.mapa.escaleras = [...(this.esc || []), ...l]; }
  solida(e, cx, cy, l) { const b = this.g[e].get(K.clave(cx, cy, l)); return !!b && !LETRA[b.t]; }
  // qué bloques se aguantan: los que llegan al suelo, o a 2 casillas como mucho de uno que llega
  firmes(e, mas = null) {
    const D = new Map(), G = this.g[e], S = (k) => (mas === k ? true : G.has(k) && !LETRA[G.get(k).t]);
    for (let l = 0; l < PISOS; l++) { const cola = []; for (let k = l * N * N; k < (l + 1) * N * N; k++) if (S(k)) { const d = l === 0 ? 0 : D.get(k - N * N); if (d !== undefined) { D.set(k, d); cola.push(k); } }
      cola.sort((a, b) => D.get(a) - D.get(b)); for (let i = 0; i < cola.length; i++) { const k = cola[i], d = D.get(k) + 1, { cx, cy } = K.de(k); if (d > 2) continue; for (const [x, y] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) { if (x < 0 || y < 0 || x >= N || y >= N) continue; const q = K.clave(x, y, l); if (S(q) && (D.get(q) ?? 9) > d) { D.set(q, d); cola.push(q); } } } } return D;
  }
  hayAlguien(e, cx, cy, l) { const [x, y] = K.centro(e, cx, cy); return [...this.jugadores.values()].some((j) => !j.mu && Math.abs(j.x - x) < C / 2 + 24 && Math.abs(j.y - y) < C / 2 + 24 && j.z < (l + 1) * C - 4 && j.z + 72 > l * C + 2); }
  // poner una pieza. Devuelve null si va bien o por qué no se puede
  poner(e, p, cx, cy, l, j = null, gratis = false) {
    const P = PIEZAS[p]; if (!P || ![cx, cy, l].every(Number.isInteger) || cx < 0 || cy < 0 || l < 0 || cx >= N || cy >= N || l >= PISOS) return 'fuera'; const k = K.clave(cx, cy, l), R = this.rey[e], G = this.g[e]; if (G.has(k)) return 'ocupado';
    if (p === 'rey') { if (cx < 2) return 'El rey no puede ir tan adelante'; if (l > 0 && !this.solida(e, cx, cy, l - 1)) return 'aire'; this.rey[e] = { cx, cy, l }; this.eventos.push({ t: 'rey', e }); return null; }
    if (R.cx === cx && R.cy === cy && (l === R.l || l === R.l + 0)) return 'Ahí está el rey'; if (LETRA[p] && l > 0) return 'Las trampas van en el suelo'; if (l > 0 && G.has(K.clave(cx, cy, 0)) && l === 1 && LETRA[G.get(K.clave(cx, cy, 0)).t]) return 'Ahí hay una trampa';
    if (!gratis && this.oro[e] < P.precio) return 'Se han acabado las monedas'; if (!LETRA[p]) { if (this.hayAlguien(e, cx, cy, l)) return 'Hay alguien ahí'; if (!this.firmes(e, k).has(k)) return 'Se caería: ponlo apoyado en otro'; }
    if (!gratis) this.oro[e] -= P.precio; G.set(k, { t: p, hp: P.vida || 3 }); this.sucio = true; if (j) j.stats.puestos++; this.eventos.push({ t: 'pone', p, e: EQ.indexOf(e), k, id: j ? j.id : 0 }); return null;
  }
  quitar(e, k) { const b = this.g[e].get(k); if (!b) return; if (b.fijo) return 'Esa parte ya estaba hecha: no se quita'; this.g[e].delete(k); this.oro[e] += PIEZAS[b.t].precio; this.sucio = true; this.eventos.push({ t: 'quita', e: EQ.indexOf(e), k }); const F = this.firmes(e); for (const [q, w] of [...this.g[e]]) if (!LETRA[w.t] && !w.fijo && !F.has(q)) { this.g[e].delete(q); this.oro[e] += PIEZAS[w.t].precio; } this.reyBaja(e); return null; }
  reyBaja(e) { const R = this.rey[e]; while (R.l > 0 && !this.solida(e, R.cx, R.cy, R.l - 1)) R.l--; }
  danar(e, k, d, j) {
    const b = this.g[e].get(k); if (!b) return; if (LETRA[b.t]) { this.g[e].delete(k); this.sucio = true; return; } b.hp -= d; this.sucio = true; if (b.hp > 0) { this.eventos.push({ t: 'toca', e: EQ.indexOf(e), k, p: b.t }); return; }
    this.g[e].delete(k); const caen = [], F = this.firmes(e); for (const [q, w] of [...this.g[e]]) if (!LETRA[w.t] && !F.has(q)) { caen.push(q); this.g[e].delete(q); } if (j) { const n = 1 + caen.length, a = Math.floor(j.stats.rotos / 4); j.stats.rotos += n; const g = Math.floor(j.stats.rotos / 4) - a; j.mon += g; j.gana += g; } this.sumar(j ? j.id : 0, 1); this.reyBaja(e); this.eventos.push({ t: 'rompe', e: EQ.indexOf(e), k, p: b.t, c: caen, id: j ? j.id : 0 });
  }

  // ---------- fases ----------
  // vuelve = true: vuelve después de morir (los que atacan, atrás del todo; los que defienden, detrás del rey)
  aSuSitio(j, vuelve = false) {
    this.soltar(j); Object.assign(j, { vida: VIDA, mu: 0, carga: 0, cdA: 0.4, que: 0 }); let x, y, z = 0;
    if (this.fase === 'construir') { const s = j.equipo === 'azul' ? 1 : -1; for (let k = 0; k < 30; k++) { x = MEDIO - s * entre(440, 540); y = entre(200, ALTO - 200); if (cabe(this.mapa, x, y, 34)) break; } return this.colocar(j, x, y, 0, j.equipo === 'azul' ? Math.PI : 0); }
    if (j.equipo === this.at) { const c = K.campamento(this.at); for (let k = 0; k < 30; k++) { x = c.sale + entre(-40, 40); y = entre(300, ALTO - 300); if (cabe(this.mapa, x, y, 34)) break; } return this.colocar(j, x, y, 0, c.s > 0 ? 0 : Math.PI); }
    // defensor que vuelve: en el patio, detrás del rey
    if (vuelve) { const s = j.equipo === 'azul' ? 1 : -1, x0 = j.equipo === 'azul' ? 0 : ANCHO, [, ry] = K.centro(j.equipo, this.rey[j.equipo].cx, this.rey[j.equipo].cy); let ok = false; for (let k = 0; k < 60 && !ok; k++) { x = x0 + s * entre(110, K.MARGEN - 30); y = Math.max(80, Math.min(ALTO - 80, ry + entre(-90 - k * 5, 90 + k * 5))); ok = cabe(this.mapa, x, y, 32); } return this.colocar(j, x, y, 0, s > 0 ? 0 : Math.PI); }
    // defensor al empezar: en lo alto de su muralla
    const e = j.equipo, t = this.cz[EQ.indexOf(e)], l = [], R = this.rey[e]; for (let cx = 0; cx < N; cx++) for (let cy = 0; cy < N; cy++) { const h = K.altura(t, cx, cy); if (cx === R.cx && cy === R.cy) continue; const libre = h < PISOS ? ![h, h + 1].some((q) => q < PISOS && this.solida(e, cx, cy, q)) : true; if (libre && !LETRA[(this.g[e].get(K.clave(cx, cy, h < PISOS ? h : 0)) || {}).t] && !this.hayAlguien(e, cx, cy, Math.min(h, 3))) l.push([cx, cy, h, h === 0 ? 0 : h * 2 + (cx < 4 ? 2.5 : 0) + Math.random() * 1.5]); }
    l.sort((a, b) => b[3] - a[3]); const s = l[Math.floor(Math.random() * Math.min(6, l.length))] || [0, 0, 0]; [x, y] = K.centro(e, s[0], s[1]); z = s[2] * C; this.colocar(j, x, y, z, e === 'azul' ? 0 : Math.PI);
  }
  poner1(f) { this.fase = f; this.tFase = 0; }
  prepararAsalto() {
    this.at = this.orden[this.asalto]; this.asalto++; this.poner1('cuenta'); this.corona = 0; this.tAsalto = 0; this.limite = this.asalto === 2 && this.marcas[this.orden[0]].t !== null ? this.marcas[this.orden[0]].t : this.T2;
    const c = K.campamento(this.at), na = this.equipo(this.at).length; this.catas = c.cata.slice(0, na >= 3 ? 2 : 1).map(([x, y]) => ({ x, y, g: c.s > 0 ? 0 : Math.PI, cd: 0, de: null })); this.arietes = c.ariete.slice(0, na >= 4 ? 2 : 1).map(([x, y]) => ({ x, y, g: c.s > 0 ? 0 : Math.PI, de: null })); this.esc = []; this.ponEsc(); this.piedras = []; this.barriles = []; this.lavas = []; this.suelo = []; this.tObj = 5; for (const j of this.jugadores.values()) { Object.assign(j, { rep: REP, inv: [], raro: null, arma: this.papel(j) === 'ataca' ? 'martillo' : 'ballesta', mon: 8 + Math.min(6, j.gana), gana: 0, fue: 0, esd: 0, cdR: 0, hel: 0, listo: j.bot }); this.aSuSitio(j); } this.eventos.push({ t: 'prepara', at: this.at, n: this.asalto, lim: Math.round(this.limite) });
  }
  acabarAsalto(ok) {
    const e = this.at; this.marcas[e] = { t: ok ? r1(this.tAsalto) : null, c: r2(ok ? 1 : this.mejorC || 0), r: this.equipo(e).reduce((a, j) => a + j.stats.rotos, 0) }; this.mejorC = 0; for (const j of this.jugadores.values()) this.soltar(j); this.poner1('cambio'); this.eventos.push({ t: 'fuera', at: e, ok: ok ? 1 : 0, s: r1(this.tAsalto) });
  }
  ganador() { const a = this.marcas.azul, b = this.marcas.rojo; if (!a || !b) return null; if (a.t !== null || b.t !== null) { if (a.t === null) return 'rojo'; if (b.t === null) return 'azul'; if (a.t !== b.t) return a.t < b.t ? 'azul' : 'rojo'; } if (Math.abs(a.c - b.c) > 0.05) return a.c > b.c ? 'azul' : 'rojo'; return a.r === b.r ? null : a.r > b.r ? 'azul' : 'rojo'; }

  // ---------- un paso ----------
  actualizar(dt) {
    this.tiempo += dt; this.tFase += dt; const F = this.fase, js = [...this.jugadores.values()], juega = F === 'construir' || F === 'asalto';
    for (const j of js) {
      for (const k of ['cdA', 'cdC', 'cdPin', 'emb', 'cdR', 'hel']) j[k] = Math.max(0, j[k] - dt); const a = this.pulsa(j, 'a'), c = this.pulsa(j, 'c'); if (j.mu > 0) { j.mu -= dt; j.giro = j.entrada.r || 0; if (j.mu <= 0) { j.mu = 0; if (juega) this.aSuSitio(j, true); } continue; }
      j.zona = this.zona(j); const m = j.maq >= 0, ev = this.mover(j, dt, { para: !juega || m || j.hel > 0, dash: 'd', mult: j.lleva === 'ari' ? 0.52 : j.lleva === 'esc' ? 0.9 : 1, op: { cdDash: 2.6 } }); if (ev.includes('dash')) j.emb = 0.3; if (!juega || j.hel > 0) continue;
      if (F === 'construir') this.obrero(j, a, c); else if (j.equipo === this.at) this.atacante(j, a, c, dt); else this.defensor(j, a, c);
    }
    this.separar(js.filter((j) => !j.mu && j.maq < 0), 25); if (this.sucio) this.refrescar();
    if (F === 'construir') { this.albanil(dt); if (this.tFase >= this.T1 || (this.tFase > 8 && js.every((j) => j.listo) && js.some((j) => !j.bot))) { for (const e of EQ) if ([...this.g[e].values()].filter((b) => !b.fijo).length < 26) { this.auto[e] = true; for (let k = 0; k < 90; k++) this.unaMas(e); this.eventos.push({ t: 'ayuda', e }); } this.refrescar(); this.prepararAsalto(); } return; }
    if (F === 'cuenta') { if (this.tFase < T_PREPARA - 3.2 && js.every((j) => j.listo) && js.some((j) => !j.bot)) this.tFase = T_PREPARA - 3.2; if (this.tFase >= T_PREPARA) { for (const j of js) if (!j.raro) this.darRaro(j, azar(K.rarosDe(this.papel(j)))); this.poner1('asalto'); this.eventos.push({ t: 'ya' }); } return; }
    if (F === 'cambio') { if (this.tFase >= T_CAMBIO) { if (this.asalto < 2) this.prepararAsalto(); else { this.gana = this.ganador(); this.tFin = 6; this.poner1('fin'); if (this.gana) for (const j of this.equipo(this.gana)) this.sumar(j.id, 10); this.eventos.push({ t: 'gana', e: this.gana, m: this.marcas }); } } return; }
    if (F !== 'asalto') return;
    this.tAsalto += dt; this.volar(dt); this.maquinas(dt); this.trampas(); this.cosas(dt); this.coronar(dt); if (this.sucio) this.refrescar(); if (this.fase === 'asalto' && this.tAsalto >= this.limite) this.acabarAsalto(false);
  }
  zona(j) { const a = j.equipo === 'azul'; if (this.fase === 'construir' || !this.at) return a ? [32, MEDIO - 40] : [MEDIO + 40, ANCHO - 32]; if (j.equipo === this.at) return a ? [MEDIO - 530, ANCHO - 32] : [32, MEDIO + 530]; return a ? [32, MEDIO - 200] : [MEDIO + 200, ANCHO - 32]; }

  // ---------- construir ----------
  obrero(j, a, c) { void j; void a; void c; }      // los bloques llegan por «accion» (la casilla la elige el móvil, que es quien ve la mirilla)
  unaMas(e) { const P = this.plano[e]; if (P.i === 0 && !P.r) { P.r = 1; const [cx, cy, l = 0] = P.rey; if (l === 0) { this.rey[e] = { cx, cy, l: 0 }; } else { P.alto = [cx, cy, l]; this.rey[e] = { cx: 8, cy, l: 0 }; } } while (P.i < P.l.length) { const [p, cx, cy, l] = P.l[P.i++]; if (P.alto && l >= P.alto[2] && this.rey[e].l !== P.alto[2]) this.poner(e, 'rey', ...P.alto); const no = this.poner(e, p, cx, cy, l); if (!no) return true; if ((no === 'Hay alguien ahí' || no.startsWith('Se caería')) && P.l.length < 260) P.l.push([p, cx, cy, l]); } return false; }
  albanil(dt) { for (const e of EQ) { const b = this.equipo(e).filter((j) => j.bot).length, humanos = this.equipo(e).length - b; if (!this.auto[e] && (!b || (humanos && this.tFase < 4))) continue; this.tAuto[e] -= dt; if (this.tAuto[e] <= 0) { this.tAuto[e] = this.auto[e] ? 0.22 : Math.max(0.35, 1.1 - b * 0.2); this.unaMas(e); } } }
  accion(id, d) {
    const j = this.jugadores.get(id); if (!j || !d) return; const e = j.equipo;
    if (this.fase === 'construir') {
      if (d.t === 'pon' || d.t === 'quita') { if (j.cdC > 0) return; const [x, y] = K.centro(e, d.x | 0, d.y | 0); if (Math.hypot(x - j.x, y - j.y) > 560) return; j.cdC = 0.07; if (d.t === 'quita') { const no = this.quitar(e, K.clave(d.x | 0, d.y | 0, d.l | 0)); if (no) this.eventos.push({ t: 'no', id, m: no }); return; } const no = this.poner(e, d.p, d.x, d.y, d.l, j); if (no) this.eventos.push({ t: 'no', id, m: no.length > 8 ? no : '' }); }
      else if (d.t === 'auto') { this.auto[e] = !this.auto[e]; this.eventos.push({ t: 'auto', e, si: this.auto[e] ? 1 : 0, id }); } else if (d.t === 'listo') { j.listo = !j.listo; this.eventos.push({ t: 'listo', id, si: j.listo ? 1 : 0 }); } return;
    }
    if (d.t === 'listo' && this.fase === 'cuenta') { j.listo = true; return; }
    if (d.t === 'compra' || d.t === 'raro' || d.t === 'arma') return this.comprar(j, d.t, d.v); if (d.t === 'usa') return this.usar(j, d.n | 0);
    // reparar durante el asalto
    if (this.fase === 'asalto' && e === this.de && d.t === 'pon' && !j.mu && j.rep > 0 && !j.cdC) { const [x, y] = K.centro(e, d.x | 0, d.y | 0); if (Math.hypot(x - j.x, y - j.y) > 420) return; const no = this.poner(e, j.rep > REP ? 'piedra' : 'madera', d.x, d.y, d.l, null, true); if (no) return this.eventos.push({ t: 'no', id, m: no.length > 8 ? no : '' }); j.rep--; j.cdC = 0.7; j.stats.reparados++; }
  }

  // ---------- atacar ----------
  // lo que puedo coger aquí con C
  cosa(j) { if (j.maq >= 0) return 'baja'; if (j.lleva) return 'suelta'; const c = K.campamento(this.at); if (this.catas.some((q) => !q.de && Math.hypot(q.x - j.x, q.y - j.y) < 105)) return 'cata'; if (this.arietes.some((q) => !q.de && Math.hypot(q.x - j.x, q.y - j.y) < 100)) return 'ari'; if (Math.hypot(c.esc[0] - j.x, c.esc[1] - j.y) < 110) return 'esc'; return ''; }
  soltar(j) { if (j.lleva === 'ari') { const q = this.arietes.find((r) => r.de === j.id); if (q) { q.de = null; q.x = j.x; q.y = j.y; q.g = j.giro; } } if (j.maq >= 0 && this.catas[j.maq]) this.catas[j.maq].de = null; j.lleva = ''; j.maq = -1; j.carga = 0; }
  atacante(j, a, c, dt) {
    if (c) { const q = this.cosa(j); if (q === 'baja' || q === 'suelta') { this.soltar(j); this.eventos.push({ t: 'suelta', id: j.id }); } else if (q === 'cata') { const k = this.catas.findIndex((r) => !r.de && Math.hypot(r.x - j.x, r.y - j.y) < 105); this.catas[k].de = j.id; j.maq = k; j.carga = 0; j.sinSoltar = !!j.entrada.a; const r = this.catas[k]; Object.assign(j, { x: r.x - Math.cos(r.g) * 62, y: r.y - Math.sin(r.g) * 62, vx: 0, vy: 0 }); this.eventos.push({ t: 'coge', id: j.id, q }); } else if (q) { j.lleva = q; if (q === 'ari') this.arietes.find((r) => !r.de && Math.hypot(r.x - j.x, r.y - j.y) < 100).de = j.id; this.eventos.push({ t: 'coge', id: j.id, q }); } return; }
    if (j.maq >= 0) { const q = this.catas[j.maq], s = K.campamento(this.at).s, g0 = s > 0 ? 0 : Math.PI; let g = j.giro - g0; while (g > Math.PI) g -= 6.2832; while (g < -Math.PI) g += 6.2832; q.g = g0 + Math.max(-1, Math.min(1, g)); if (q.cd > 0) { j.carga = 0; return; } if (j.entrada.a) j.carga = Math.min(1, j.carga + dt / CATA.CARGA); else if (j.carga > 0) { this.dispararCata(j, q, j.carga); j.carga = 0; } return; }
    if (!a && !(j.entrada.a && j.cdA === 0 && j.lleva !== 'esc')) return; if (j.cdA > 0) return;
    if (j.lleva === 'esc') return this.ponerEscalera(j); const d = [Math.cos(j.giro), Math.sin(j.giro)], e = this.de;
    if (j.lleva === 'ari') { j.cdA = 1.6; let dio = 0; for (const l of [0, 1]) { const q = K.celda(j.x + d[0] * 78, j.y + d[1] * 78, j.z + 10 + l * C); if (q && q.eq === e && this.solida(e, q.cx, q.cy, q.l)) { this.danar(e, K.clave(q.cx, q.cy, q.l), DANO.ariete, j); dio = 1; } } for (const q of this.equipo(e)) if (!q.mu && Math.hypot(q.x - j.x - d[0] * 60, q.y - j.y - d[1] * 60) < 62 && Math.abs(q.z - j.z) < 60) { this.herir(q, DANO.arieteP, j, 'ariete'); this.lanzar(q, j.giro, 10, 220); dio = 1; } j.empujon = 0.12; j.vx = d[0] * 9; j.vy = d[1] * 9; this.eventos.push({ t: 'ariete', id: j.id, x: r1(j.x + d[0] * 80), y: r1(j.y + d[1] * 80), z: r1(j.z + 45), s: dio }); return; }
    this.conArma(j, e);
  }
  conArma(j, e) {
    const A = ARMAS[j.arma], d = [Math.cos(j.giro), Math.sin(j.giro)]; j.cdA = A.cd; if (j.arma === 'arco' || j.arma === 'ballesta') return this.flecha(j);
    // de cerca: primero a quien tenga delante; si no, al bloque que marca la mirilla
    const es = j.arma === 'espada'; let o = null, m = es ? 108 : 98; for (const q of this.equipo(e)) { if (q.mu) continue; const dx = q.x - j.x, dy = q.y - j.y, l = Math.hypot(dx, dy); if (l < m && Math.abs(q.z - j.z) < 62 && (dx * d[0] + dy * d[1]) / (l || 1) > 0.6) { m = l; o = q; } } j.nG = ((j.nG || 0) + 1) % 2; this.eventos.push({ t: 'golpe', id: j.id, n: j.nG });
    if (o) { this.herir(o, es ? DANO.espadaP : DANO.martilloP, j, j.arma); this.lanzar(o, j.giro, es ? 5 : 6.5, 170); return; } if (e !== this.de) return;
    for (const p of [Math.max(-0.9, Math.min(0.9, j.incl + 0.12)), 0, 0.5]) { const v = comp.direccion(j.giro, p), t = comp.rayoMapa(this.mapa, j.x, j.y, j.z + 58, v, 112); if (t >= 112) continue; const q = K.celda(j.x + v.x * (t + 6), j.y + v.y * (t + 6), Math.max(0, j.z + 58 + v.z * (t + 6))); if (q && q.eq === e && this.solida(e, q.cx, q.cy, q.l)) { this.danar(e, K.clave(q.cx, q.cy, q.l), es ? DANO.espada : DANO.martillo, j); return; } }
  }
  ponerEscalera(j) {
    const e = this.de, dx = Math.cos(j.giro), dy = Math.sin(j.giro), ex = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; for (const [ux, uy] of [ex, Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dy) || 1] : [Math.sign(dx) || 1, 0]]) {
      const t = comp.rayoMapa(this.mapa, j.x, j.y, j.z + 30, { x: ux, y: uy, z: 0 }, 130); if (t >= 130) continue; const q = K.celda(j.x + ux * (t + 8), j.y + uy * (t + 8), j.z + 30); if (!q || q.eq !== e || !this.solida(e, q.cx, q.cy, q.l)) continue; const h = K.altura(this.cz[EQ.indexOf(e)], q.cx, q.cy), [bx, by] = K.centro(e, q.cx, q.cy); if (h * C < j.z + 60) continue;
      if (this.esc.length >= 8) this.esc.shift(); this.esc.push({ id: ++this.ids, x: r1(ux ? bx - ux * C / 2 : bx), y: r1(uy ? by - uy * C / 2 : by), dx: ux, dy: uy, z0: Math.round(j.z), z1: h * C, cx: q.cx, cy: q.cy }); this.ponEsc(); j.lleva = ''; j.cdA = 0.4; this.eventos.push({ t: 'escalera', id: j.id, x: r1(j.x), y: r1(j.y) }); return;
    } j.cdA = 0.3; this.eventos.push({ t: 'no', id: j.id, m: 'Ponte pegado a un muro para apoyar la escalera' });
  }
  dispararCata(j, q, f) { const t = K.tiroCata([q.x, q.y], q.g, f); q.cd = CATA.CD; j.stats.tiros++; const p = { id: ++this.ids, ...t, de: j.id, t: 0 }; this.piedras.push(p); this.eventos.push({ t: 'cata', id: j.id, n: p.id, x: r1(t.x), y: r1(t.y), z: r1(t.z), vx: r1(t.vx), vy: r1(t.vy), vz: r1(t.vz) }); }
  volar(dt) {
    for (const p of [...this.piedras]) { const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy, p.vz) * dt / 24)), h = dt / n; let f = false; p.t += dt; for (let k = 0; k < n && !f; k++) { p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.vz -= CATA.G * h; const q = p.z < PISOS * C && K.celda(p.x, p.y, Math.max(0, p.z)); f = p.z < 10 || (q && this.solida(q.eq, q.cx, q.cy, q.l)) || this.equipo(this.de).some((j) => !j.mu && Math.hypot(j.x - p.x, j.y - p.y) < 40 && p.z > j.z - 5 && p.z < j.z + 80); } if (f || p.t > 8) { this.piedras.splice(this.piedras.indexOf(p), 1); this.reventar(p); } }
  }
  reventar(p, F = 1, R = 85) {
    const e = this.de, j = this.jugadores.get(p.de), l = []; for (const [k, b] of this.g[e]) { const { cx, cy, l: h } = K.de(k), [x, y] = K.centro(e, cx, cy), d = Math.hypot(Math.max(0, Math.abs(x - p.x) - C / 2), Math.max(0, Math.abs(y - p.y) - C / 2), Math.max(0, Math.abs(h * C + C / 2 - p.z) - C / 2)); if (d < R) l.push([k, DANO.piedra * F * (1 - d / (R * 1.24)), b]); } l.sort((a, b) => b[1] - a[1]); this.eventos.push({ t: 'bum', n: p.id, g: F > 1 ? 1 : 0, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); for (const [k, d] of l) if (this.g[e].has(k)) this.danar(e, k, d, j);
    for (const q of this.equipo(e)) { if (q.mu) continue; const d = Math.hypot(q.x - p.x, q.y - p.y, q.z + 36 - p.z); if (d < 150) { this.lanzar(q, Math.atan2(q.y - p.y, q.x - p.x), 9 * (1 - d / 240), 300); this.herir(q, DANO.piedraP * (1 - d / 220), j, 'catapulta'); } }
  }
  // ---------- tienda, inventario y cosas por el suelo ----------
  // se puede comprar antes del asalto y mientras se espera a volver
  comprar(j, q, v) {
    const pa = this.papel(j), antes = this.fase === 'cuenta', o = OBJETOS[v]; if (!antes && !(this.fase === 'asalto' && j.mu > 0)) return;
    if (q === 'arma') { if (K.armasDe(pa).includes(v)) { j.arma = v; this.eventos.push({ t: 'elige', id: j.id, o: v }); } return; }
    if (!o || !sirve(v, pa)) return; if (q === 'raro') { if (!o.raro) return; if (!antes) { if (j.raro || j.mon < PRECIO_RARO) return; j.mon -= PRECIO_RARO; } this.darRaro(j, v); this.eventos.push({ t: 'elige', id: j.id, o: v }); return; }
    if (o.raro || j.mon < o.precio || j.inv.length >= HUECOS) return; j.mon -= o.precio; j.inv.push(v); this.eventos.push({ t: 'elige', id: j.id, o: v });
  }
  darRaro(j, o, u = OBJETOS[o].usos) { j.raro = { o, u }; j.cdR = 0; }
  dejar(o, x, y, z, vida = 30, u = 0) { this.suelo.push({ id: ++this.ids, o, u, x: r1(Math.max(50, Math.min(ANCHO - 50, x))), y: r1(Math.max(50, Math.min(ALTO - 50, y))), z: r1(z), v: vida }); if (this.suelo.length > 16) this.suelo.shift(); }
  tirarTodo(j) { const l = j.inv.map((o) => [o, 0]); if (j.raro) l.push([j.raro.o, j.raro.u]); l.forEach(([o, u], k) => { const a = k * 1.7 + j.giro, x = j.x + Math.cos(a) * 34, y = j.y + Math.sin(a) * 34; this.dejar(o, x, y, comp.sueloBan(this.mapa, x, y, j.z + 30), 30, u); }); j.inv = []; j.raro = null; j.hel = 0; j.fue = 0; j.esd = 0; }
  // una cosa nueva por el campo: unas para los que atacan (delante del castillo) y otras para los que defienden (dentro)
  aparece(papel) {
    const o = azar(Math.random() < 0.2 ? K.rarosDe(papel) : K.comunesDe(papel)), e = this.de; for (let k = 0; k < 30; k++) { let x, y, z = 0; if (papel === 'ataca') { const s = this.at === 'azul' ? 1 : -1; x = MEDIO + s * entre(-60, 520); y = entre(120, ALTO - 120); if (!cabe(this.mapa, x, y, 30)) continue; } else { const cx = Math.floor(entre(1, N)), cy = Math.floor(entre(0, N)), h = K.altura(this.cz[EQ.indexOf(e)], cx, cy), b = this.g[e].get(K.clave(cx, cy, 0)); if (h >= PISOS || (b && LETRA[b.t]) || (h < PISOS && this.solida(e, cx, cy, h))) continue; [x, y] = K.centro(e, cx, cy); z = h * C; } if (this.suelo.some((q) => Math.hypot(q.x - x, q.y - y) < 90)) continue; this.dejar(o, x, y, z, 40, OBJETOS[o].usos || 0); this.eventos.push({ t: 'sale', o, x: r1(x), y: r1(y) }); return; }
  }
  // n = 0, 1, 2: lo comprado · 9: el objeto raro
  usar(j, n) {
    const raro = n === 9, o = raro ? j.raro && j.raro.o : j.inv[n]; if (!o || j.mu || j.hel || this.fase !== 'asalto' || j.maq >= 0) return; const ex = Math.cos(j.giro), ey = Math.sin(j.giro), ev = (t, m = {}) => this.eventos.push({ t, id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), ...m }), no = (m = '') => this.eventos.push({ t: 'no', id: j.id, m });
    if (raro) { if (j.cdR > 0) return no(); if (this[`raro_${o}`](j, ex, ey, ev, no) === false) return; j.cdR = OBJETOS[o].cd; if (j.raro.u > 0 && --j.raro.u === 0) j.raro = null; return; }
    if (o === 'pocion') { if (j.vida >= VIDA) return no('Ya tienes toda la vida'); j.vida = Math.min(VIDA, j.vida + 70); ev('cura'); } else if (o === 'escudo') { j.esd = 80; ev('escudo'); }
    else if (o === 'fuego') { if (j.arma !== 'arco' && j.arma !== 'ballesta') return no('Hace falta un arco o una ballesta'); j.fue += 6; ev('prende'); } else if (o === 'ladrillos') { j.rep = Math.max(j.rep, 0) + 6; if (j.rep <= REP) j.rep = REP + 6; ev('ladrillos'); } else if (o === 'barril') this.barril(j, ex, ey, ev, 1);
    j.inv.splice(n, 1);
  }
  barril(j, ex, ey, ev, g) { const x = j.x + ex * 46, y = j.y + ey * 46, si = cabe(this.mapa, x, y, 8, j.z); this.barriles.push({ id: ++this.ids, x: r1(si ? x : j.x), y: r1(si ? y : j.y), z: r1(j.z), t: T_BARRIL, de: j.id, g }); ev('barril'); }
  raro_polvorin(j, ex, ey, ev) { this.barril(j, ex, ey, ev, 2); }
  raro_pertiga(j, ex, ey, ev, no) { if (j.suelo === null || j.lleva) { no(j.lleva ? 'Suelta antes lo que llevas' : ''); return false; } j.esc = false; j.sinEsc = 0.6; j.vx = ex * 7.2; j.vy = ey * 7.2; j.empujon = 0.5; j.vz = 930; j.suelo = null; j.z += 3; ev('pertiga'); }
  raro_gancho(j, ex, ey, ev, no) { if (j.lleva) { no('Suelta antes lo que llevas'); return false; } const P = this.puntoMira(j, 1000); if (!P.toca || P.l < 70) { no('Apunta a un muro que esté más cerca'); return false; } j.esc = false; j.sinEsc = 0.5; j.gan = { x: P.x, y: P.y, z: P.z, t: 1.7 }; ev('gancho', { gx: r1(P.x), gy: r1(P.y), gz: r1(P.z) }); }
  // la lava cae desde donde estás hasta lo que haya debajo, un paso por delante
  raro_lava(j, ex, ey, ev) {
    const x = j.x + ex * 74, y = j.y + ey * 74, z1 = comp.sueloBan(this.mapa, x, y, j.z + 20), L = { id: ++this.ids, x: r1(x), y: r1(y), z: r1(z1), t: T_LAVA, de: j.id, eq: j.equipo, td: 0 }; this.lavas.push(L); ev('lava', { x: L.x, y: L.y, z: r1(j.z + 60), z1: L.z });
    for (const q of this.equipo(OTRO[j.equipo])) if (!q.mu && Math.hypot(q.x - x, q.y - y) < 78 && q.z < j.z + 60 && q.z > z1 - 20) { q.que = 3; q.quePor = j.id; q.esc = false; q.sinEsc = 0.7; this.herir(q, 45, j, 'lava'); } this.esc = this.esc.filter((s) => Math.hypot(s.x - x, s.y - y) > 64);
  }
  raro_hielo(j, ex, ey, ev) { const P = this.puntoMira(j, 1100); ev('hielo', { hx: r1(P.x), hy: r1(P.y), hz: r1(P.z) }); for (const q of this.equipo(OTRO[j.equipo])) if (!q.mu && Math.hypot(q.x - P.x, q.y - P.y) < R_HIELO && Math.abs(q.z + 30 - P.z) < 120) { q.hel = T_HIELO; q.que = 0; if (q.maq >= 0) this.soltar(q); this.herir(q, 10, j, 'hielo'); } }
  raro_muro(j, ex, ey, ev, no) {
    const e = j.equipo, eje = Math.abs(ex) > Math.abs(ey), q = K.celda(j.x + ex * 130, j.y + ey * 130, 0); if (!q || q.eq !== e) { no('Solo se puede levantar dentro de tu castillo'); return false; } const h0 = Math.max(0, Math.round(j.z / C)); let n = 0; for (const d of [0, 1, -1]) for (const l of [0, 1]) if (!this.poner(e, 'piedra', q.cx + (eje ? 0 : d), q.cy + (eje ? d : 0), h0 + l, null, true)) n++; if (!n) { no('Ahí no cabe'); return false; } ev('muro'); this.refrescar();
  }
  // el punto que marca la mirilla (muro, suelo o rival)
  puntoMira(j, max) {
    const R = this.mirilla(j, VISTA.LADO, VISTA.ALTO), sl = R.d.z < -1e-4 ? R.oz / -R.d.z : 1e9, m = comp.rayoMapa(this.mapa, R.ox, R.oy, R.oz, R.d, max); let t = Math.min(m, sl, max), toca = m < max || sl < max; for (const q of this.equipo(OTRO[j.equipo])) { if (q.mu) continue; const a = comp.rayoJugador(R.ox, R.oy, R.oz, R.d, q.x, q.y, q.z, 27, 74); if (a < t) { t = a; toca = true; } }
    return { x: R.ox + R.d.x * t, y: R.oy + R.d.y * t, z: Math.max(4, R.oz + R.d.z * t), l: t, toca };
  }
  cosas(dt) {
    this.tObj -= dt; if (this.tObj <= 0) { this.tObj = 9; for (const p of ['ataca', 'defiende']) if (this.suelo.filter((q) => OBJETOS[q.o].de === p || !OBJETOS[q.o].de).length < 5) this.aparece(p); }
    for (const q of [...this.suelo]) { q.v -= dt; q.z = Math.min(q.z, comp.sueloBan(this.mapa, q.x, q.y, q.z + 10)); if (q.v <= 0) { this.suelo.splice(this.suelo.indexOf(q), 1); continue; } const j = [...this.jugadores.values()].find((w) => !w.mu && w.maq < 0 && (OBJETOS[q.o].raro ? !w.raro : w.inv.length < HUECOS) && sirve(q.o, this.papel(w)) && Math.hypot(w.x - q.x, w.y - q.y) < 44 && Math.abs(w.z - q.z) < 46); if (j) { if (OBJETOS[q.o].raro) this.darRaro(j, q.o, q.u); else j.inv.push(q.o); this.suelo.splice(this.suelo.indexOf(q), 1); this.eventos.push({ t: 'pilla', id: j.id, o: q.o, x: q.x, y: q.y, z: q.z }); } }
    for (const b of [...this.barriles]) { b.t -= dt; b.z = Math.max(b.z - 400 * dt, comp.sueloBan(this.mapa, b.x, b.y, b.z + 5)); if (b.t <= 0) { this.barriles.splice(this.barriles.indexOf(b), 1); this.reventar({ id: b.id, x: b.x, y: b.y, z: b.z + 40, de: b.de }, b.g > 1 ? 3 : 2, b.g > 1 ? 165 : 130); } }
    for (const l of [...this.lavas]) { l.t -= dt; l.td -= dt; l.z = comp.sueloBan(this.mapa, l.x, l.y, l.z + 6); if (l.t <= 0) { this.lavas.splice(this.lavas.indexOf(l), 1); continue; } if (l.td > 0) continue; l.td = 0.45; for (const q of this.equipo(OTRO[l.eq])) if (!q.mu && Math.hypot(q.x - l.x, q.y - l.y) < R_LAVA && Math.abs(q.z - l.z) < 26) { q.que = 1.6; q.quePor = l.de; this.herir(q, 13, this.jugadores.get(l.de), 'lava'); } }
    for (const j of this.jugadores.values()) { if (!j.que || j.mu) continue; const a = Math.floor(j.que * 2); j.que = Math.max(0, j.que - dt); if (Math.floor(j.que * 2) !== a) this.herir(j, 5, this.jugadores.get(j.quePor), 'fuego'); }
  }
  maquinas(dt) {
    for (const q of this.catas) q.cd = Math.max(0, q.cd - dt); const t = this.cz[EQ.indexOf(this.de)]; let camb = false; this.esc = this.esc.filter((s) => { const h = K.altura(t, s.cx, s.cy) * C; if (h < s.z0 + 60) { camb = true; this.eventos.push({ t: 'caeesc', x: s.x, y: s.y }); return false; } if (h !== s.z1) { s.z1 = h; camb = true; } return true; }); if (camb) this.ponEsc();
  }
  trampas() { const e = this.de; for (const j of this.equipo(this.at)) { if (j.mu || j.z > 8) continue; const q = K.celda(j.x, j.y, 0); if (!q || q.eq !== e) continue; const k = K.clave(q.cx, q.cy, 0), b = this.g[e].get(k); if (!b || b.t !== 'pinchos' || j.cdPin > 0) continue; j.cdPin = 1; this.herir(j, DANO.pinchos, null, 'pinchos'); j.vz = 260; j.suelo = null; j.z += 2; this.eventos.push({ t: 'pincha', id: j.id, x: r1(j.x), y: r1(j.y) }); if (--b.hp <= 0) { this.g[e].delete(k); this.sucio = true; } } }
  coronar(dt) {
    const e = this.de, R = this.rey[e], [x, y] = K.centro(e, R.cx, R.cy), z = R.l * C, l = this.equipo(this.at).filter((j) => !j.mu && Math.hypot(j.x - x, j.y - y) < 96 && Math.abs(j.z - z) < 76); this.junto = l.length; if (!l.length) { this.corona = Math.max(0, this.corona - dt * 0.12); return; }
    if (this.corona === 0) this.eventos.push({ t: 'alrey', id: l[0].id }); this.corona = Math.min(1, this.corona + dt / T_CORONA * (1 + (l.length - 1) * 0.15)); this.mejorC = Math.max(this.mejorC || 0, this.corona); if (this.corona >= 1) { for (const j of l) { j.stats.coronas++; this.sumar(j.id, 6); } this.eventos.push({ t: 'corona', id: l[0].id, s: r1(this.tAsalto) }); this.acabarAsalto(true); }
  }
  herir(j, d, de, con) { if (j.mu || this.fase !== 'asalto') return; if (j.esd > 0) { const p = Math.min(j.esd, d); j.esd -= p; d -= p; this.eventos.push({ t: j.esd > 0 ? 'para' : 'rompeesc', id: j.id }); if (d <= 0) return; } j.vida -= d; this.eventos.push({ t: 'dano', id: j.id, de: de ? de.id : 0, v: Math.max(0, Math.round(j.vida)), c: con }); if (j.vida > 0) return; j.vida = 0; j.stats.muertes++; if (de) { de.stats.bajas++; this.sumar(de.id, 2); de.mon += 2; de.gana += 2; } this.tirarTodo(j); this.soltar(j); j.mu = j.equipo === this.at ? 5 : 6; this.eventos.push({ t: 'baja', id: j.id, de: de ? de.id : 0, c: con, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }

  // ---------- defender ----------
  defensor(j, a) {
    if (j.emb > 0) for (const q of this.equipo(this.at)) if (!q.mu && !(q.empujado > this.tiempo) && Math.hypot(q.x - j.x, q.y - j.y) < 74 && Math.abs(q.z - j.z) < 70) { q.empujado = this.tiempo + 0.6; q.esc = false; q.sinEsc = 0.8; this.herir(q, 12, j, 'empujón'); if (!q.mu) this.lanzar(q, Math.atan2(q.y - j.y, q.x - j.x), 11, 240); this.eventos.push({ t: 'empuja', id: q.id, de: j.id }); }
    if (j.emb > 0) { const s = this.esc.find((q) => Math.hypot(q.x - j.x, q.y - j.y) < 76 && j.z > q.z1 - 90); if (s) { this.esc = this.esc.filter((q) => q !== s); this.ponEsc(); this.eventos.push({ t: 'caeesc', x: s.x, y: s.y, id: j.id }); } }
    if ((a || j.entrada.a) && j.cdA === 0) this.conArma(j, OTRO[j.equipo]);
  }
  // la flecha sale del pecho y va justo a donde marca la mirilla
  flecha(j) {
    const R = this.mirilla(j, VISTA.LADO, VISTA.ALTO), e = OTRO[j.equipo], MX = 2200, cuerpo = (ox, oy, oz, d, max) => { let m = max, o = null; for (const q of this.equipo(e)) { if (q.mu) continue; const t = comp.rayoJugador(ox, oy, oz, d, q.x, q.y, q.z, 27, 74); if (t < m) { m = t; o = q; } } return [m, o]; }, suelo = (oz, d) => (d.z < -1e-4 ? oz / -d.z : MX);
    let t = Math.min(comp.rayoMapa(this.mapa, R.ox, R.oy, R.oz, R.d, MX), suelo(R.oz, R.d)); [t] = cuerpo(R.ox, R.oy, R.oz, R.d, t); const px = R.ox + R.d.x * t, py = R.oy + R.d.y * t, pz = R.oz + R.d.z * t, ox = j.x, oy = j.y, oz = j.z + 56, l = Math.hypot(px - ox, py - oy, pz - oz) || 1, d = { x: (px - ox) / l, y: (py - oy) / l, z: (pz - oz) / l };
    let t2 = Math.min(comp.rayoMapa(this.mapa, ox, oy, oz, d, MX), suelo(oz, d)); const [t3, q] = cuerpo(ox, oy, oz, d, t2); t2 = t3; j.stats.tiros++; this.eventos.push({ t: 'flecha', id: j.id, x: r1(ox + d.x * t2), y: r1(oy + d.y * t2), z: r1(oz + d.z * t2), h: q ? 1 : 0, f: j.fue ? 1 : 0 }); if (q) { if (j.fue) { q.que = 3; q.quePor = j.id; } this.herir(q, j.arma === 'arco' ? DANO.arco : DANO.flecha, j, 'flecha'); } if (j.fue) j.fue--;
  }

  // ---------- lo que ven los móviles ----------
  datosIniciales() { return { modo: 'asedio', botones: info.botones, reglas: { saltar: null, empujar: null }, mapa: { ...this.mapa, cajas: this.base, barro: [], muelles: [], escaleras: [], _rejilla: undefined }, limite: this.T2, raton: true }; }
  estado() {
    const F = this.fase, A = F === 'asalto', T = F === 'construir' ? this.T1 - this.tFase : A || F === 'cuenta' ? this.limite - (this.tAsalto || 0) : null; if (this.sucio) this.refrescar();
    return { t: Date.now(), tj: r2(this.tiempo), f: F === 'construir' || A ? 'juego' : F, fa: F, cu: F === 'cuenta' && T_PREPARA - this.tFase <= 3 ? r1(T_PREPARA - this.tFase) : undefined, tt: F === 'cuenta' ? Math.max(0, Math.ceil(T_PREPARA - this.tFase)) : 0, tiempo: T === null ? null : Math.max(0, Math.ceil(T)), ta: r1(this.tAsalto || 0), at: this.at, as: this.asalto, cz: this.cz, rey: EQ.map((e) => [this.rey[e].cx, this.rey[e].cy, this.rey[e].l]), oro: EQ.map((e) => this.oro[e]), au: EQ.map((e) => (this.auto[e] ? 1 : 0)), co: r2(this.corona), jr: this.junto || 0, ma: EQ.map((e) => (this.marcas[e] ? this.marcas[e].t ?? -1 : null)), g: F === 'fin' ? this.gana : null,
      so: (this.suelo || []).map((q) => [q.id, q.o, q.x, q.y, r1(q.z)]), lv: (this.lavas || []).map((q) => [q.id, q.x, q.y, q.z, r1(q.t)]), bq: (this.barriles || []).map((q) => [q.id, q.x, q.y, r1(q.z), r1(q.t), q.g]),
      es: this.mapa.escaleras.map((s) => [s.id, s.x, s.y, s.dx, s.dy, s.z0, s.z1]), ar: this.arietes.map((q, k) => [k, r1(q.x), r1(q.y), r2(q.g), q.de]), ct: this.catas.map((q) => [q.x, q.y, r2(q.g), r2(q.cd / CATA.CD), q.de]),
      j: [...this.jugadores.values()].map((j) => ({ ...this.deBase(j), p: r2(j.incl), eq: j.equipo, vi: Math.max(0, Math.round(j.vida)), mu: j.mu > 0 ? r1(j.mu) : 0, ll: j.lleva, mq: j.maq, ca: r2(j.carga), ra: r2(Math.min(1, j.cdA / (j.lleva === 'ari' ? 1.6 : ARMAS[j.arma].cd))), rc: r2(j.cdC / 0.7), re: j.rep, li: j.listo ? 1 : 0, iv: j.inv, mo: j.mon, fu: j.fue, ed: Math.round(j.esd), qm: j.que > 0 ? 1 : 0, aw: j.arma, rr: j.raro ? [j.raro.o, j.raro.u] : 0, cr: j.raro ? r2(j.cdR / OBJETOS[j.raro.o].cd) : 0, hl: j.hel > 0 ? 1 : 0, gn: j.gan ? [r1(j.gan.x), r1(j.gan.y), r1(j.gan.z)] : 0, cc: A && j.equipo === this.at && !j.mu ? this.cosa(j) : '', es: j.esc ? 1 : 0, k: j.stats.bajas })) };
  }
  resultados() {
    const g = this.gana !== undefined ? this.gana : this.ganador(), s = (e) => { const m = this.marcas[e]; return m && m.t !== null ? `${m.t} s` : 'no ha llegado'; };
    return { titulo: g ? `¡Ganan los ${g === 'azul' ? 'Azules' : 'Rojos'}! Azules: ${s('azul')} · Rojos: ${s('rojo')}` : '¡Empate!', premios: this.premios([['👑 Ladrón de coronas', 'coronas', () => 'Le ha quitado la corona al rey'], ['💥 Demoledor', 'rotos', (v) => pl(v, 'bloque roto', 'bloques rotos')], ['🏗️ Arquitecto', 'puestos', (v) => pl(v, 'pieza puesta', 'piezas puestas')], ['⚔️ Terror del castillo', 'bajas', (v) => pl(v, 'baja', 'bajas')], ['🔨 Manitas', 'reparados', (v) => pl(v, 'arreglo en plena batalla', 'arreglos en plena batalla')], ['💀 Carne de catapulta', 'muertes', (v) => `Ha caído ${pl(v, 'vez', 'veces')}`, true]]), ranking: g ? this.porEquipos([g, OTRO[g]]) : [[...this.jugadores.keys()]] };
  }
}
module.exports = { info, Juego: JuegoAsedio };
