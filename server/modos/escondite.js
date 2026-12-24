// ============================================================
//  server/modos/escondite.js — ESCONDITE DE OBJETOS (3D)
// ------------------------------------------------------------
//  Unos se convierten en objetos del mapa y otros los buscan.
//   · 30 segundos para colocarse (los buscadores no ven nada).
//   · Los buscadores disparan a lo que les parezca raro, pero si dan
//     a un objeto normal pierden vida. Sin vida: 20 s fuera de juego.
//   · Cada 30 s los escondidos hacen un ruidito sin querer.
//   · Se puede cambiar de objeto 2 veces (mientras te colocas, las
//     que quieras): te conviertes en el que tengas más cerca.
//   · Al que pillan pasa a buscar. Si al acabar queda alguno, ganan
//     los escondidos.
//  Escondidos: A = ANCLAR, B = SALTAR, C = COPIAR, D = SILBAR (+1 punto).
//  Buscadores: A = DISPARAR, B = SALTAR, C = ESCÁNER.
// ============================================================
const { Base3D, sitios, r1, r2, azar, entre, barajar, pl } = require('./base3d');
const { escondite, bandera: comp } = require('../compartido');
const { MAPAS, construirMapa } = require('./escondite-mapas');
const { OBJETOS, TIRO, altoObj } = escondite;

const info = {
  id: 'escondite', nombre: 'Escondite de objetos', minJugadores: 2, bots: true, fiesta: { min: 3, ajustes: { rondas: 1, tiempo: 90, mapa: 'azar' } }, tipo: 'individual', equipos() { return []; }, raton: true,
  botones: [{ id: 'a', texto: 'ANCLAR' }, { id: 'b', texto: 'SALTAR' }, { id: 'c', texto: 'COPIAR' }, { id: 'd', texto: 'SILBAR' }],
  ajustes: [
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'rondas', nombre: 'Rondas (cambian los buscadores)', tipo: 'opciones', defecto: 3, opciones: [{ v: 1, t: '1' }, { v: 3, t: '3' }, { v: 5, t: '5' }] },
    { clave: 'tiempo', nombre: 'Tiempo para buscar', tipo: 'opciones', defecto: 150, opciones: [{ v: 90, t: '1:30' }, { v: 150, t: '2:30' }, { v: 210, t: '3:30' }] },
  ],
};
const T_ESC = 30, T_RUIDO = 30, CD_ESCANER = 22, T_FUERA = 20, CD_SILBO = 12;

class JuegoEscondite extends Base3D {
  constructor(ajustes, jugadores) {
    super(ajustes); this.n = jugadores.length; this.ids_ = Object.keys(MAPAS); this.total = ajustes.rondas || 1; this.ronda = 0; this.haBuscado = new Map(); this.mapaId = ajustes.mapa === 'azar' || !MAPAS[ajustes.mapa] ? azar(this.ids_) : ajustes.mapa; this.mapa = construirMapa(this.mapaId, this.n);
    for (const d of jugadores) this.anadirJugador(d); this.empezarRonda();
  }
  anadirJugador(d) { const j = this.crear(d, { busca: true, vida: 100, ob: 'caja', hp: 3, ancla: false, ang: 0, cambios: 2, tSilbo: 0, tEsc: 0, cdT: 0, tFuera: 0, tCambio: 0, stats: { pillados: 0, salvado: 0, silbidos: 0, fallos: 0, tiempo: 0, tiros: 0 } }); this.jugadores.set(d.id, j); if (!this.puntos.has(d.id)) this.puntos.set(d.id, 0); this.colocar(j, this.mapa.garita.x + entre(-40, 40), this.mapa.garita.y, 0, 0); return j; }
  escondidos() { return [...this.jugadores.values()].filter((j) => !j.busca); }
  buscadores() { return [...this.jugadores.values()].filter((j) => j.busca); }

  empezarRonda() {
    this.ronda++; this.fase = 'esconder'; this.tFase = 0; this.tRuido = T_RUIDO; if (this.ronda > 1) this.mapa = construirMapa(this.mapaId, this.n);
    const l = barajar([...this.jugadores.values()]).sort((a, b) => (this.haBuscado.get(a.id) || 0) - (this.haBuscado.get(b.id) || 0)), nb = l.length <= 4 ? 1 : l.length <= 7 ? 2 : 3, s = sitios(this.mapa, l.length, 40);
    l.forEach((j, k) => {
      const b = k < nb && l.length > 1; if (b) this.haBuscado.set(j.id, (this.haBuscado.get(j.id) || 0) + 1); Object.assign(j, { busca: b, vida: 100, ancla: false, cambios: 2, tSilbo: 0, tEsc: 4, cdT: 0, tFuera: 0, tCambio: 0, ob: azar(this.mapa.tipos), ruido: entre(-2, 4) }); j.hp = OBJETOS[j.ob].vida;
      if (b) this.colocar(j, this.mapa.garita.x + (k - nb / 2 + 0.5) * 66, this.mapa.garita.y, 0, Math.PI / 2); else this.colocar(j, s[k][0], s[k][1], 0, entre(-3, 3)); j.ang = 0;
    });
    this.eventos.push({ t: 'ronda', n: this.ronda, de: this.total, datos: this.ronda > 1 ? { mapa: this.mapaLimpio() } : null });
  }

  actualizar(dt) {
    this.tiempo += dt; this.tFase += dt; const js = [...this.jugadores.values()], F = this.fase, buscando = F === 'buscar';
    for (const j of js) {
      for (const k of ['tSilbo', 'tEsc', 'cdT', 'tCambio']) j[k] = Math.max(0, j[k] - dt);
      const a = this.pulsa(j, 'a'), c = this.pulsa(j, 'c'), d = this.pulsa(j, 'd');
      if (j.busca) {
        const fuera = j.tFuera > 0; if (fuera) { j.tFuera -= dt; if (j.tFuera <= 0) { j.tFuera = 0; j.vida = 60; this.colocar(j, this.mapa.garita.x, this.mapa.garita.y, 0, j.giro); this.eventos.push({ t: 'vuelve', id: j.id }); } }
        this.mover(j, dt, { para: F === 'esconder' || fuera || j.pasa > 0 }); if (j.pasa > 0) j.pasa -= dt; if (!buscando || fuera || j.pasa > 0) continue;
        if (j.entrada.a && !j.cdT) this.disparar(j); if (c && !j.tEsc) { j.tEsc = CD_ESCANER; const n = this.escondidos().filter((q) => Math.hypot(q.x - j.x, q.y - j.y) < 330).length; this.eventos.push({ t: 'escaner', id: j.id, n, x: r1(j.x), y: r1(j.y) }); }
      } else {
        if (buscando) j.stats.tiempo += dt; if (a && (j.suelo !== null || j.ancla)) { j.ancla = !j.ancla; if (j.ancla) { j.ang = Math.round(j.ang / (Math.PI / 2)) * (Math.PI / 2); j.vx = j.vy = 0; } this.eventos.push({ t: 'ancla', id: j.id, si: j.ancla ? 1 : 0 }); }
        this.mover(j, dt, { para: j.ancla || F === 'fin', mult: j.tCambio > 0 ? 0.5 : 0.92 }); if (Math.hypot(j.vx, j.vy) > 0.6 && !j.ancla) { const q = Math.atan2(j.vy, j.vx); let g = q - j.ang; while (g > Math.PI) g -= Math.PI * 2; while (g < -Math.PI) g += Math.PI * 2; j.ang += g * Math.min(1, dt * 9); }
        if (c && (F === 'esconder' || F === 'buscar') && !j.tCambio) this.copiar(j);
        if (d && buscando && !j.tSilbo) { j.tSilbo = CD_SILBO; j.stats.silbidos++; this.sumar(j.id, 1); this.eventos.push({ t: 'silbo', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
      }
    }
    this.separar(js.filter((j) => j.busca && !j.tFuera), 27);
    if (F === 'esconder') { if (this.tFase > T_ESC) { this.fase = 'buscar'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } if (!this.escondidos().length || !this.buscadores().length) this.acabar(!!this.escondidos().length); return; }
    if (F === 'finRonda') { if (this.tFase > 5.5) { if (this.ronda >= this.total) { this.fase = 'fin'; this.tFase = 0; } else this.empezarRonda(); } return; }
    if (!buscando) return;
    // el ruidito de cada 30 segundos (cada uno el suyo, no a la vez)
    for (const j of this.escondidos()) { j.ruido += dt; if (j.ruido >= T_RUIDO) { j.ruido = entre(-3, 1); this.sumar(j.id, 1); this.eventos.push({ t: 'ruido', id: j.id, o: j.ob, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); } }
    const e = this.escondidos().length, b = this.buscadores(); if (!e) return this.acabar(false); if (!b.length || b.every((j) => j.tFuera > 0)) return this.acabar(true); if (this.tFase > (this.ajustes.tiempo || 150)) this.acabar(true);
  }
  // convertirse en el objeto normal que tenga más cerca
  copiar(j) {
    let o = null, m = 130; for (const r of this.mapa.cajas) if (r.ob && r.t !== j.ob) { const d = Math.hypot(r.x - j.x, r.y - j.y); if (d < m) { m = d; o = r; } } if (!o) { this.eventos.push({ t: 'nada', id: j.id }); return; }
    if (this.fase === 'buscar') { if (j.cambios <= 0) { this.eventos.push({ t: 'nada', id: j.id, c: 1 }); return; } j.cambios--; }
    const k = j.hp / OBJETOS[j.ob].vida; j.ob = o.t; j.hp = Math.max(1, Math.round(OBJETOS[o.t].vida * k)); j.tCambio = 0.6; this.eventos.push({ t: 'cambia', id: j.id, o: o.t, x: r1(j.x), y: r1(j.y), z: r1(j.z) });
  }
  disparar(j) {
    j.cdT = TIRO.CD; j.stats.tiros++; const M = j.bot ? { ox: j.x, oy: j.y, oz: j.z + 62, d: comp.direccion(j.giro, j.incl) } : this.mirilla(j, TIRO.LADO, TIRO.ALTO), MAX = 1300; let t = comp.rayoMapa(this.mapa, M.ox, M.oy, M.oz, M.d, MAX), dado = null;
    for (const q of this.escondidos()) { const O = OBJETOS[q.ob], gi = Math.abs(Math.sin(q.ang)) > 0.7, w = (gi ? O.h : O.w) / 2 + 5, h = (gi ? O.w : O.h) / 2 + 5, k = comp.rayoMapa({ cajas: [{ x: q.x, y: q.y, w: w * 2, h: h * 2, z0: q.z, z1: q.z + altoObj(q.ob) + 4 }] }, M.ox, M.oy, M.oz, M.d, t); if (k < t - 0.01 && M.oz + M.d.z * k > q.z - 1) { t = k; dado = q; } }
    const x = M.ox + M.d.x * t, y = M.oy + M.d.y * t, z = Math.max(0, M.oz + M.d.z * t), ev = { t: 'tiro', id: j.id, x: r1(x), y: r1(y), z: r1(z), q: 0 };
    if (dado) { ev.q = 2; this.eventos.push(ev); dado.hp--; dado.ultimo = j.id; this.eventos.push({ t: 'toque', id: dado.id, de: j.id, x: r1(dado.x), y: r1(dado.y), z: r1(dado.z) }); if (dado.hp <= 0) this.pillar(dado, j); return; }
    // ¿era un objeto normal?
    const r = this.mapa.cajas.find((q) => q.ob && Math.abs(x - q.x) <= q.w / 2 + 3 && Math.abs(y - q.y) <= q.h / 2 + 3 && z <= q.z1 + 4); if (r) { ev.q = 1; j.vida -= TIRO.DANO; j.stats.fallos++; if (j.vida <= 0) { j.vida = 0; j.tFuera = T_FUERA; this.eventos.push({ t: 'fuera', id: j.id }); } } this.eventos.push(ev);
  }
  pillar(q, j) { q.busca = true; q.pasa = 2.5; q.ancla = false; q.vida = 100; q.tEsc = 6; j.stats.pillados++; j.vida = Math.min(100, j.vida + 25); this.sumar(j.id, 3); this.colocar(q, q.x, q.y, q.z, q.giro); this.eventos.push({ t: 'pillado', id: q.id, de: j.id, o: q.ob, x: r1(q.x), y: r1(q.y), z: r1(q.z) }); }
  acabar(salvados) { this.fase = 'finRonda'; this.tFase = 0; this.salvados = salvados; const l = this.escondidos(); if (salvados) for (const j of l) { this.sumar(j.id, 4); j.stats.salvado++; } this.eventos.push({ t: 'gana', s: salvados ? 1 : 0, l: l.map((j) => j.id) }); }

  mapaLimpio() { return { ...this.mapa, _rejilla: undefined }; }
  datosIniciales() { return { modo: 'escondite', botones: info.botones, raton: true, reglas: { saltar: null, empujar: null }, mapa: this.mapaLimpio(), rondas: this.total }; }
  estado() {
    const T = this.ajustes.tiempo || 150, F = this.fase;
    return { t: Date.now(), tj: r2(this.tiempo), f: F === 'esconder' || F === 'buscar' ? 'juego' : F, fa: F, tiempo: F === 'buscar' ? Math.max(0, Math.ceil(T - this.tFase)) : F === 'esconder' ? Math.max(0, Math.ceil(T_ESC - this.tFase)) : null, ro: this.ronda, sa: F === 'finRonda' ? (this.salvados ? 1 : 0) : null,
      j: [...this.jugadores.values()].map((j) => ({ ...this.deBase(j), p: r2(j.incl), bu: j.busca ? 1 : 0, vi: Math.round(j.vida), ob: j.busca ? null : j.ob, hp: j.hp, an: j.ancla ? 1 : 0, ag: r2(j.ang), ch: j.cambios, ts: r1(j.tSilbo), te: r1(j.tEsc), fu: j.tFuera > 0 ? Math.ceil(j.tFuera) : 0, pa: j.pasa > 0 ? 1 : 0, ti: j.cdT > TIRO.CD - 0.16 ? 1 : 0, ru: Math.max(0, Math.ceil(T_RUIDO - j.ruido)), pt: this.puntos.get(j.id) || 0 })) };
  }
  resultados() {
    const rk = this.porPuntos(), g = rk[0] && this.jugadores.get(rk[0][0]);
    return { titulo: rk[0] && rk[0].length > 1 ? '¡Empate!' : g ? `¡Gana ${g.nombre}!` : 'Fin', premios: this.premios([['🔎 Sabueso', 'pillados', (v) => `Ha encontrado a ${pl(v, 'escondido', 'escondidos')}`], ['🪑 Mueble de verdad', 'tiempo', (v) => `Ha aguantado escondido ${v} segundos`], ['🎵 Descarado', 'silbidos', (v) => `Ha silbado ${pl(v, 'vez', 'veces')} estando escondido`], ['🛋️ Enemigo de los muebles', 'fallos', (v) => `Le ha disparado a ${pl(v, 'objeto inocente', 'objetos inocentes')}`, true]]), ranking: rk };
  }
}
module.exports = { info, Juego: JuegoEscondite };
