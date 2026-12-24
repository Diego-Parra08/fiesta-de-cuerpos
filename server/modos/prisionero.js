// ============================================================
//  server/modos/prisionero.js — BALÓN PRISIONERO (3D)
// ------------------------------------------------------------
//  Dos equipos. Pista: cárcel de los rojos | campo azul | campo rojo
//  | cárcel de los azules (la cárcel de cada uno está DETRÁS del
//  campo del rival).
//   · Si un balón rival te da en el aire: a la cárcel.
//   · Si lo ATRAPAS en el aire: cae el que lo ha tirado y sale de la
//     cárcel uno de los tuyos.
//   · Desde la cárcel también se tira: si das a alguien, quedas libre.
//   · Gana la ronda quien deja al rival sin nadie en su campo.
//   · Balones especiales: 🔥 fuego (rapidísimo, no se puede atrapar),
//     💣 bomba (da a todos los de alrededor), 🎯 teledirigido y
//     🪀 rebotón (sigue vivo aunque bote). Y ayudas: ⚡ 🛡️ 🔑.
//   · Cada uno lleva un CAÑÓN (cinco para elegir, ver
//     compartido/prisionero.mjs) que dispara las bolas.
//  Botones: A = DISPARAR (mantén para más potencia) o ASPIRAR si no
//  tienes bola (así se atrapa en el aire), B = SALTAR, C = ESQUIVAR,
//  D = ZOOM (solo cambia lo que se ve: lo hace el móvil).
// ============================================================
const { Base3D, cabe, r1, r2, azar, entre, barajar, pl } = require('./base3d');
const { mini, bandera: comp, prisionero: comun } = require('../compartido');
const { MAPAS, construirMapa } = require('./prisionero-mapas');
const { CANONES, CANON, TIRO, salida } = comun;

const info = {
  id: 'prisionero', nombre: 'Balón prisionero', minJugadores: 2, bots: true, fiesta: { min: 2, ajustes: { rondas: 1, mapa: 'azar', especiales: true } }, tipo: 'equipos', eligenEquipo: true,
  botones: [{ id: 'a', texto: 'ATRAPAR' }, { id: 'b', texto: 'SALTAR' }, { id: 'c', texto: 'ESQUIVAR' }, { id: 'd', texto: 'ZOOM' }], raton: true, personajes: CANONES, tituloPersonajes: 'Tu cañón',
  ajustes: [
    { clave: 'mapa', nombre: 'Mapa', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'rondas', nombre: 'Gana quien llegue a', tipo: 'opciones', defecto: 3, opciones: [{ v: 1, t: '1 ronda' }, { v: 2, t: '2 rondas' }, { v: 3, t: '3 rondas' }] },
    { clave: 'especiales', nombre: 'Balones especiales y ayudas', tipo: 'interruptor', defecto: true },
  ],
  equipos() { return [{ id: 'azul', nombre: 'Azules', color: '#4aa3ff' }, { id: 'rojo', nombre: 'Rojos', color: '#ff5a5f' }]; },
};

const RB = 13, T_ATRAPA = TIRO.ATRAPA, CD_ATRAPA = TIRO.CD_ATRAPA, T_ELIGE = 12, T_RONDA = 150, T_MANO = 9;
const ESPECIALES = ['fuego', 'bomba', 'iman', 'rebote'], AYUDAS = ['rayo', 'escudo', 'llave'], OTRO = { azul: 'rojo', rojo: 'azul' };

class JuegoPrisionero extends Base3D {
  constructor(ajustes, jugadores) {
    super(ajustes); this.n = jugadores.length; const ids = Object.keys(MAPAS); this.mapa = construirMapa(ajustes.mapa === 'azar' || !MAPAS[ajustes.mapa] ? azar(ids) : ajustes.mapa, this.n); this.meta = ajustes.rondas || 1; this.gan = { azul: 0, rojo: 0 }; this.ronda = 0; this.balones = []; this.ayudas = [];
    for (const d of jugadores) this.anadirJugador(d); this.empezarRonda();
  }
  anadirJugador(d) { const eq = d.equipo === 'rojo' ? 'rojo' : 'azul', j = this.crear(d, { equipo: eq, canon: CANON[d.personaje] ? d.personaje : azar(CANONES).id, elegido: !!d.bot || !!CANON[d.personaje], sig: null, preso: false, balon: 0, carga: 0, tMano: 0, atrapa: 0, cdA: 0, inv: 0, ko: 0, rayo: 0, escudo: false, stats: { eliminados: 0, atrapados: 0, fugas: 0, veces: 0, tiros: 0, esquivas: 0, liberados: 0 } }); this.jugadores.set(d.id, j); this.sitio(j); return j; }
  quitarJugador(id) { const j = this.jugadores.get(id); if (j && j.balon) this.soltar(j); super.quitarJugador(id); }
  // campo en el que puede estar (x mínima y máxima)
  zona(eq, preso) { const M = this.mapa, a = eq === 'azul', m = 32; return preso ? (a ? [M.ancho - M.carcel + m, M.ancho - m] : [m, M.carcel - m]) : a ? [M.carcel + m, M.medio - m] : [M.medio + m, M.ancho - M.carcel - m]; }
  sitio(j, preso = false) { const [a, b] = this.zona(j.equipo, preso); j.preso = preso; let x = (a + b) / 2, y = this.mapa.alto / 2; for (let k = 0; k < 80; k++) { const u = entre(a, b), v = entre(90, this.mapa.alto - 90); if (cabe(this.mapa, u, v, 34) && ![...this.jugadores.values()].some((q) => q !== j && Math.hypot(q.x - u, q.y - v) < 70)) { x = u; y = v; break; } } this.colocar(j, x, y, 0, (j.equipo === 'azul') !== preso ? 0 : Math.PI); j.zona = [a, b]; }
  libres(eq) { return [...this.jugadores.values()].filter((j) => j.equipo === eq && !j.preso); }
  presos(eq) { return [...this.jugadores.values()].filter((j) => j.equipo === eq && j.preso); }

  empezarRonda() {
    this.ronda++; this.fase = this.ronda === 1 && [...this.jugadores.values()].some((j) => !j.elegido) ? 'elige' : 'cuenta'; this.tFase = 0; this.tRonda = 0; this.balones = []; this.ayudas = []; this.tEsp = 9; this.tAyu = 7; this.avisado = false;
    for (const j of this.jugadores.values()) { this.cambiarCanon(j); Object.assign(j, { recoge: 0, balon: 0, carga: 0, atrapa: 0, cdA: 0, inv: 0, ko: 0, rayo: 0, escudo: this.n <= 4 }); this.sitio(j); }
    const n = this.n >= 9 ? 5 : this.n >= 6 ? 4 : 3, M = this.mapa; for (let k = 0; k < n; k++) this.nuevoBalon('normal', M.medio, M.alto * (k + 0.5) / n);
    this.eventos.push({ t: 'ronda', n: this.ronda });
  }
  nuevoBalon(tipo, x, y, z = RB) { const b = { id: ++this.ids, tipo, x, y, z, vx: 0, vy: 0, vz: 0, est: 'suelo', de: null, eq: null, t: 0, botes: 0, quieto: 0 }; this.balones.push(b); return b; }
  balonDe(j) { return j.balon ? this.balones.find((b) => b.id === j.balon) : null; }
  soltar(j) { const b = this.balonDe(j); j.balon = 0; j.carga = 0; if (b) { b.est = 'suelo'; b.x = j.x; b.y = j.y; b.z = j.z + 40; b.vx = entre(-90, 90); b.vy = entre(-90, 90); b.vz = 120; b.quieto = 0; } }

  // el punto exacto al que apunta la mirilla (y, si está encima de un rival que se mueve, un poco por delante)
  apuntar(j, c, f, extra) {
    const R = this.mirilla(j, TIRO.LADO, TIRO.ALTO), d = R.d, ox = j.x + Math.cos(j.giro) * TIRO.ADELANTE, oy = j.y + Math.sin(j.giro) * TIRO.ADELANTE, oz = j.z + TIRO.BOCA; let L = Math.min(2600, comp.rayoMapa(this.mapa, R.ox, R.oy, R.oz, d, 2600)), a = null, me = 1e9;
    // la mirilla está al lado de la cabeza: lo que quede entre la cámara y el jugador no cuenta
    for (const q of this.jugadores.values()) { if (q.equipo === j.equipo || q.preso || q.ko) continue; const dx = q.x - R.ox, dy = q.y - R.oy, dz = q.z + 42 - R.oz, l = Math.hypot(dx, dy, dz) || 1, g = Math.acos(Math.max(-1, Math.min(1, (dx * d.x + dy * d.y + dz * d.z) / l))); if (g < TIRO.IMAN + 24 / l && g < me && l < L + 60) { me = g; a = q; } }
    if (a) { const s = salida(c, f, ox, oy, oz, a.x, a.y, a.z + 42, extra), k = j.bot ? 0.35 + (j.punteria || 0.4) * 0.8 : 0.9; return { ox, oy, oz, a, ...salida(c, f, ox, oy, oz, a.x + a.vx * 60 * s.t * k, a.y + a.vy * 60 * s.t * k, a.z + (c.id === 'mortero' ? 8 : 42), extra) }; }
    return { ox, oy, oz, a: null, ...salida(c, f, ox, oy, oz, R.ox + d.x * L, R.oy + d.y * L, R.oz + d.z * L, extra) };
  }
  lanzarBalon(j) {
    const b = this.balonDe(j); if (!b) return; const c = CANON[j.canon], f = Math.min(1, j.carga), p = this.apuntar(j, c, f, b.tipo === 'fuego' ? 1.25 : 1); j.balon = 0; j.carga = 0; j.stats.tiros++; j.tiro = 0.3;
    Object.assign(b, { est: 'vuelo', de: j.id, eq: j.equipo, preso: j.preso, x: p.ox, y: p.oy, z: p.oz, vx: p.vx, vy: p.vy, vz: p.vz, g: c.g, t: 0, botes: 0, maxBotes: c.botes || 0, mortero: c.id === 'mortero', a: b.tipo === 'iman' && p.a ? p.a.id : null, dados: new Set() });
    if (c.id === 'trabuco') for (const s of [-1, 1]) { const g = s * 0.095, co = Math.cos(g), si = Math.sin(g), m = this.nuevoBalon(b.tipo === 'fuego' ? 'fuego' : 'normal', b.x, b.y, b.z); Object.assign(m, { est: 'vuelo', de: j.id, eq: j.equipo, preso: j.preso, vx: p.vx * co - p.vy * si, vy: p.vx * si + p.vy * co, vz: p.vz, g: c.g, mini: true, dados: b.dados }); }
    // retroceso
    const l = Math.hypot(p.vx, p.vy) || 1; if (!j.empujon) { j.vx -= p.vx / l * 2.6 * c.retro * (0.4 + f * 0.6); j.vy -= p.vy / l * 2.6 * c.retro * (0.4 + f * 0.6); }
    this.eventos.push({ t: 'tira', id: j.id, b: b.tipo, c: c.id, f: r1(f), x: r1(b.x), y: r1(b.y), z: r1(b.z) }); if (b.mortero) this.eventos.push({ t: 'caera', id: j.id, eq: j.equipo, T: r2(p.t), x: r1(b.x + p.vx * p.t), y: r1(b.y + p.vy * p.t) });
  }

  actualizar(dt) {
    this.tiempo += dt; this.tFase += dt; mini.moverCajas(this.mapa, this.tiempo); const js = [...this.jugadores.values()], jugando = this.fase === 'juego';
    for (const j of js) {
      for (const k of ['cdA', 'recoge', 'inv', 'rayo', 'atrapa', 'tiro']) j[k] = Math.max(0, (j[k] || 0) - dt);
      if (j.ko > 0) { j.ko -= dt; j.quieto = true; if (j.ko <= 0) { j.ko = 0; if (jugando) { this.sitio(j, true); j.inv = 1; this.eventos.push({ t: 'preso', id: j.id }); } } }
      this.mover(j, dt, { dash: 'c', para: !jugando && this.fase !== 'finRonda' || j.ko > 0, mult: (j.rayo ? 1.3 : 1) * (j.recoge > 0 ? 0.3 : 1) * (j.carga > 0 ? CANON[j.canon].mult : 1), op: { cdDash: 2 } });
      const a = this.pulsa(j, 'a'), sig = !!j.entrada.a; if (!jugando || j.ko > 0) { j.carga = 0; continue; }
      if (j.balon) { j.tMano += dt; if (j.recoge > 0) { j.carga = 0; j.sinSoltar = sig; } else if (sig && !j.sinSoltar) j.carga = Math.min(1, j.carga + dt / CANON[j.canon].carga); else if (!sig) { if (j.carga > 0) this.lanzarBalon(j); j.sinSoltar = false; } if (j.balon && j.tMano > T_MANO) { this.eventos.push({ t: 'tarde', id: j.id }); this.soltar(j); } }
      else { j.sinSoltar = sig; if (a && !j.cdA) { j.atrapa = T_ATRAPA; j.cdA = CD_ATRAPA; this.eventos.push({ t: 'manos', id: j.id }); } }
    }
    this.separar(js.filter((j) => !j.ko));
    this.moverBalones(dt, jugando);
    if (this.fase === 'elige') { if (this.tFase > T_ELIGE || (this.tFase > 1 && js.every((j) => j.elegido))) { this.fase = 'cuenta'; this.tFase = 0; } return; }
    if (this.fase === 'cuenta') { if (this.tFase > 3) { this.fase = 'juego'; this.tFase = 0; this.eventos.push({ t: 'ya' }); } return; }
    if (this.fase === 'finRonda') { if (this.tFase > 4.2) { if (this.gan.azul >= this.meta || this.gan.rojo >= this.meta) { this.fase = 'fin'; this.tFase = 0; } else this.empezarRonda(); } return; }
    if (!jugando) return; this.tRonda += dt; this.cosas(dt);
    const a = this.libres('azul').filter((j) => !j.ko).length, r = this.libres('rojo').filter((j) => !j.ko).length, hayA = js.some((j) => j.equipo === 'azul'), hayR = js.some((j) => j.equipo === 'rojo');
    if (!hayA || !hayR) return this.acabar(hayA ? 'azul' : 'rojo'); if (!a || !r) return this.acabar(!a && !r ? null : a ? 'azul' : 'rojo');
    if (this.tRonda > T_RONDA) { if (a !== r) return this.acabar(a > r ? 'azul' : 'rojo'); if (!this.avisado) { this.avisado = true; this.eventos.push({ t: 'oro' }); } if (this.tRonda > T_RONDA + 45) this.acabar(null); }
  }
  acabar(eq) { this.fase = 'finRonda'; this.tFase = 0; this.ganaRonda = eq; if (eq) { this.gan[eq]++; for (const j of this.jugadores.values()) if (j.equipo === eq) this.sumar(j.id, 1); } this.eventos.push({ t: 'gana', eq }); }

  // balones especiales y ayudas que caen del cielo
  cosas(dt) {
    if (this.ajustes.especiales === false) return; const M = this.mapa; this.tEsp -= dt; this.tAyu -= dt;
    if (this.tEsp <= 0) { this.tEsp = entre(10, 15); if (this.balones.filter((b) => b.tipo !== 'normal').length < 2) { const b = this.nuevoBalon(azar(ESPECIALES), M.medio + entre(-20, 20), entre(120, M.alto - 120), 500); b.vx = azar([-1, 1]) * entre(60, 150); b.vz = -100; b.cae = true; this.eventos.push({ t: 'especial', b: b.tipo }); } }
    if (this.tAyu <= 0) { this.tAyu = entre(9, 13); const menos = this.libres('azul').length <= this.libres('rojo').length ? 'azul' : 'rojo', eq = Math.random() < 0.65 ? menos : OTRO[menos], [a, b] = this.zona(eq, false), tipo = azar(this.presos(eq).length ? AYUDAS : ['rayo', 'escudo']); if (this.ayudas.length < 3) for (let k = 0; k < 40; k++) { const x = entre(a + 20, b - 20), y = entre(90, M.alto - 90); if (cabe(M, x, y, 36)) { this.ayudas.push({ id: ++this.ids, tipo, x: Math.round(x), y: Math.round(y) }); break; } } }
    for (const c of [...this.ayudas]) { const j = [...this.jugadores.values()].find((q) => !q.preso && !q.ko && Math.hypot(q.x - c.x, q.y - c.y) < 54 && q.z < 60); if (!j) continue; this.ayudas.splice(this.ayudas.indexOf(c), 1); if (c.tipo === 'rayo') j.rayo = 7; else if (c.tipo === 'escudo') j.escudo = true; else this.liberar(j.equipo, null, j); this.eventos.push({ t: 'coge', id: j.id, q: c.tipo, x: c.x, y: c.y }); }
  }
  // sale de la cárcel el que más tiempo lleva (o ese)
  liberar(eq, quien = null, por = null) { const l = this.presos(eq).filter((j) => !j.ko); const j = quien || l.sort((a, b) => (a.tPreso || 0) - (b.tPreso || 0))[0]; if (!j) return null; if (j.balon) this.soltar(j); this.sitio(j, false); j.inv = 2; j.stats.fugas++; if (por && por !== j) por.stats.liberados++; this.eventos.push({ t: 'libre', id: j.id, por: por ? por.id : null }); return j; }
  eliminar(j, por, b) {
    if (j.escudo) { j.escudo = false; j.inv = 0.8; this.eventos.push({ t: 'escudo', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); return false; }
    if (j.balon) this.soltar(j); j.ko = 1.1; j.carga = 0; j.tPreso = this.tiempo; j.stats.veces++; const a = Math.atan2(b ? b.vy : 0, b ? b.vx : 1); this.lanzar(j, a, 12.5, 400); if (por) { por.stats.eliminados++; this.sumar(por.id, 0.01); }
    this.eventos.push({ t: 'dado', id: j.id, de: por ? por.id : null, b: b ? b.tipo : null, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); return true;
  }

  moverBalones(dt, jugando) {
    const M = this.mapa;
    for (const b of [...this.balones]) {
      if (b.est === 'mano') continue; b.t += dt; const vuelo = b.est === 'vuelo'; b.vz -= (vuelo ? b.g || 150 : 1500) * dt;
      if (vuelo && b.tipo === 'iman' && b.a) { const q = this.jugadores.get(b.a); if (q && !q.preso && !q.ko && b.t < 1.6) { const v = Math.hypot(b.vx, b.vy), ac = Math.atan2(b.vy, b.vx), ob = Math.atan2(q.y - b.y, q.x - b.x); let d = ob - ac; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const g = ac + Math.max(-3.4 * dt, Math.min(3.4 * dt, d)); b.vx = Math.cos(g) * v; b.vy = Math.sin(g) * v; b.vz += ((q.z + 42 - b.z) * 3 - b.vz) * Math.min(1, dt * 5) + (b.g || 150) * dt; } }
      // avanza en trocitos (que no atraviese a nadie ni las paredes)
      if (b.mini && b.t > 0.36) { this.balones.splice(this.balones.indexOf(b), 1); this.eventos.push({ t: 'puf', x: r1(b.x), y: r1(b.y), z: r1(b.z), m: 1 }); continue; }
      const L = Math.hypot(b.vx, b.vy, b.vz) * dt, n = Math.max(1, Math.ceil(L / 16)); let golpe = false;
      for (let k = 0; k < n && !golpe; k++) {
        const x0 = b.x, y0 = b.y, z0 = b.z; b.x += b.vx * dt / n; b.y += b.vy * dt / n; b.z += b.vz * dt / n;
        if (b.x < RB || b.x > M.ancho - RB) { b.x = Math.max(RB, Math.min(M.ancho - RB, b.x)); b.vx *= -0.55; golpe = 'pared'; } if (b.y < RB || b.y > M.alto - RB) { b.y = Math.max(RB, Math.min(M.alto - RB, b.y)); b.vy *= -0.55; golpe = 'pared'; }
        for (const r of M.cajas) { if (Math.abs(b.x - r.x) > r.w / 2 + RB || Math.abs(b.y - r.y) > r.h / 2 + RB) continue; const zt = comp.altoEn(r, b.x, b.y); if (b.z - RB > zt || b.z + RB < (r.z0 || 0)) continue;
          if (z0 - RB >= zt - 7) { b.z = zt + RB; b.vz = Math.abs(b.vz) * 0.5; golpe = 'suelo'; } else if (Math.abs(x0 - r.x) > r.w / 2 + RB - 1) { b.x = x0; b.vx *= -0.6; golpe = 'pared'; } else if (Math.abs(y0 - r.y) > r.h / 2 + RB - 1) { b.y = y0; b.vy *= -0.6; golpe = 'pared'; } else { b.z = zt + RB; b.vz = 60; golpe = 'suelo'; } break; }
        if (b.z < RB) { b.z = RB; if (b.vz < -40) b.vz *= -0.55; else b.vz = 0; golpe = 'suelo'; }
        if (b.est === 'mano') break;
        if (b.est === 'vuelo' && jugando && this.tocar(b)) return this.moverBalones(0, jugando);        // la lista ha cambiado
      }
      if (b.est === 'mano') continue;
      if (golpe && vuelo && b.est === 'vuelo') {
        if (b.tipo === 'bomba' || b.mortero) { this.explota(b); continue; }
        if (b.mini) { this.balones.splice(this.balones.indexOf(b), 1); this.eventos.push({ t: 'puf', x: r1(b.x), y: r1(b.y), z: r1(b.z), m: 1 }); continue; }
        if (b.botes < (b.tipo === 'rebote' ? 5 : b.maxBotes || 0)) { b.botes++; b.vx *= golpe === 'pared' ? 1.75 : 0.96; b.vy *= golpe === 'pared' ? 1.75 : 0.96; b.dados.clear(); if (golpe === 'suelo') b.vz = Math.max(b.vz, 170); this.eventos.push({ t: 'bote', x: r1(b.x), y: r1(b.y), v: 1 }); } else { b.est = 'suelo'; b.quieto = 0; if (b.tipo !== 'normal') { this.balones.splice(this.balones.indexOf(b), 1); this.eventos.push({ t: 'puf', x: r1(b.x), y: r1(b.y), z: r1(b.z) }); continue; } this.eventos.push({ t: 'bote', x: r1(b.x), y: r1(b.y), v: 0.7 }); }
      }
      if (b.est === 'suelo') {
        const k = Math.max(0, 1 - dt * (b.z <= RB + 1 ? 1.6 : 0.3)); b.vx *= k; b.vy *= k; b.quieto += dt; if (Math.abs(b.vz) < 60 && b.z <= RB + 1) b.vz = 0;
        for (const c of M.cintas) if (b.z < RB + 6 && Math.abs(b.x - c.x) < c.w / 2 && Math.abs(b.y - c.y) < c.h / 2) { b.x += c.dx * dt; b.y += c.dy * dt; }
        if (!jugando) continue;
        // ¿lo coge alguien? (sin balón y tocándolo)
        let q = null, md = 52; for (const j of this.jugadores.values()) { if (j.balon || j.ko || Math.abs(j.z + 20 - b.z) > 60) continue; const d = Math.hypot(j.x - b.x, j.y - b.y); if (d < md && !(b.tarde === j.id && b.quieto < 1.5)) { md = d; q = j; } }
        if (q) { b.est = 'mano'; b.de = q.id; q.balon = b.id; q.tMano = 0; q.carga = 0; q.sinSoltar = !!q.entrada.a; q.atrapa = 0; q.recoge = TIRO.RECOGE; this.eventos.push({ t: 'agarra', id: q.id, b: b.tipo }); continue; }
        // si nadie lo quiere, un cañón lo manda donde hagan falta balones
        if (b.quieto > 6) this.recolocar(b);
      }
    }
  }
  recolocar(b) {
    const zs = []; for (const eq of ['azul', 'rojo']) for (const p of [false, true]) { const gente = p ? this.presos(eq).length : this.libres(eq).length; if (!gente) continue; const [a, c] = this.zona(eq, p), hay = this.balones.filter((q) => q !== b && q.est !== 'vuelo' && q.x > a - 32 && q.x < c + 32).length; zs.push({ a, c, n: (hay + (b.x > a - 32 && b.x < c + 32 ? 1.2 : 0)) / (p ? 0.8 : 1) + Math.random() * 0.5 }); }
    const z = zs.sort((p, q) => p.n - q.n)[0]; if (!z) return; const tx = entre(z.a + 10, z.c - 10), ty = entre(100, this.mapa.alto - 100), T = 1.3; b.quieto = 0; b.vx = (tx - b.x) / T; b.vy = (ty - b.y) / T; b.vz = 0.5 * 1500 * T; b.z += 4; this.eventos.push({ t: 'canon', x: r1(b.x), y: r1(b.y) });
  }
  // ¿da a alguien? Devuelve true si el balón desaparece
  tocar(b) {
    for (const j of this.jugadores.values()) {
      if (j.equipo === b.eq || j.preso || j.ko || j.inv > 0 || b.dados.has(j.id)) continue; const dx = b.x - j.x, dy = b.y - j.y; if (Math.hypot(dx, dy) > 25 + RB || b.z < j.z - 6 || b.z > j.z + 82) continue;
      const por = this.jugadores.get(b.de), v = Math.hypot(b.vx, b.vy) || 1, cara = -(Math.cos(j.giro) * b.vx + Math.sin(j.giro) * b.vy) / v;
      // ¡atrapado!
      if (j.atrapa > 0 && cara > 0.15 && b.tipo !== 'fuego' && !j.balon && !b.mini) {
        b.est = 'mano'; b.de = j.id; b.eq = j.equipo; j.balon = b.id; j.tMano = 0; j.sinSoltar = !!j.entrada.a; j.recoge = 0; j.stats.atrapados++; this.sumar(j.id, 0.02); this.eventos.push({ t: 'atrapado', id: j.id, de: por ? por.id : null, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); if (por && !por.preso && !por.ko) this.eliminar(por, j, null); this.liberar(j.equipo, null, j); return false;
      }
      if (b.tipo === 'bomba' || b.mortero) { this.explota(b); return true; }
      b.dados.add(j.id); const cae = this.eliminar(j, por, b); if (cae && por && por.preso && b.preso) this.liberar(por.equipo, por);
      if (b.mini) { this.balones.splice(this.balones.indexOf(b), 1); return true; } b.vx *= -0.16; b.vy *= -0.16; b.vz = 240; if (b.tipo === 'normal') { b.est = 'suelo'; b.quieto = 0; return false; } this.balones.splice(this.balones.indexOf(b), 1); this.eventos.push({ t: 'puf', x: r1(b.x), y: r1(b.y), z: r1(b.z) }); return true;
    }
    return false;
  }
  explota(b) { const por = this.jugadores.get(b.de), k = this.balones.indexOf(b); if (k >= 0) this.balones.splice(k, 1); this.eventos.push({ t: 'bum', x: r1(b.x), y: r1(b.y), z: r1(b.z), m: b.mortero && b.tipo !== 'bomba' ? 1 : 0 }); if (b.tipo === 'bomba') b.mortero = false; let n = 0; for (const j of this.jugadores.values()) { if (j.equipo === b.eq || j.preso || j.ko || j.inv > 0) continue; const d = Math.hypot(j.x - b.x, j.y - b.y, j.z + 40 - b.z); if (d < (b.mortero ? CANON.mortero.radio : 165)) { b.vx = j.x - b.x; b.vy = j.y - b.y; if (this.eliminar(j, por, b)) n++; } } if (n && por && por.preso && b.preso) this.liberar(por.equipo, por);
    // la bola del mortero no desaparece: se queda en el suelo
    if (b.mortero && b.tipo === 'normal') { Object.assign(b, { est: 'suelo', mortero: false, quieto: 0, vx: 0, vy: 0, vz: 180, z: Math.max(RB, b.z) }); this.balones.push(b); } }
  // elegir cañón (al empezar, entre rondas o estando en la cárcel)
  accion(id, d) { const j = this.jugadores.get(id); if (!j || d.t !== 'canon' || !CANON[d.v]) return; j.elegido = true; j.sig = d.v; if (this.fase !== 'juego' || (j.preso && !j.balon)) this.cambiarCanon(j); }
  cambiarCanon(j) { if (j.sig) { j.canon = j.sig; j.sig = null; } }

  datosIniciales() { return { modo: 'prisionero', botones: info.botones, raton: true, reglas: { saltar: null, empujar: null }, mapa: { ...this.mapa, _rejilla: undefined }, meta: this.meta, equipos: info.equipos() }; }
  // a quién está apuntando el que carga (para avisarle con tiempo)
  apuntado(j) { if (!j.balon || !j.carga) return 0; const R = j.bot ? { ox: j.x, oy: j.y, d: comp.direccion(j.giro, 0) } : this.mirilla(j, TIRO.LADO, TIRO.ALTO); let a = 0, me = 0.13; for (const q of this.jugadores.values()) { if (q.equipo === j.equipo || q.preso || q.ko) continue; const dx = q.x - R.ox, dy = q.y - R.oy, l = Math.hypot(dx, dy) || 1, g = Math.acos(Math.min(1, (dx * R.d.x + dy * R.d.y) / l / (Math.hypot(R.d.x, R.d.y) || 1))); if (g < me) { me = g; a = q.id; } } return a; }
  estado() {
    return { t: Date.now(), tj: r2(this.tiempo), tiempo: this.fase === 'juego' ? Math.max(0, Math.ceil(T_RONDA - this.tRonda)) : null, f: this.fase, tf: r1(this.tFase), cu: this.fase === 'cuenta' ? r1(3 - this.tFase) : 0, ro: this.ronda, g: [this.gan.azul, this.gan.rojo], gr: this.fase === 'finRonda' ? this.ganaRonda : null,
      b: this.balones.map((b) => [b.id, b.tipo, r1(b.x), r1(b.y), r1(b.z), Math.round(b.vx), Math.round(b.vy), Math.round(b.vz), b.est === 'mano' ? b.de : b.est === 'vuelo' ? 1 : 0, b.eq === 'azul' ? 1 : b.eq ? 2 : 0, b.mini ? 1 : 0]), o: this.ayudas.map((c) => [c.id, c.tipo, c.x, c.y]),
      j: [...this.jugadores.values()].map((j) => ({ ...this.deBase(j), p: r2(j.incl), eq: j.equipo, pr: j.preso ? 1 : 0, ba: j.balon, ca: r2(j.carga), cn: j.canon, sg: j.sig, el: j.elegido ? 1 : 0, at: j.atrapa > 0 ? 1 : 0, ct: r2(j.cdA / CD_ATRAPA), iv: j.inv > 0 ? 1 : 0, ko: j.ko > 0 ? 1 : 0, ry: j.rayo > 0 ? 1 : 0, es: j.escudo ? 1 : 0, tm: j.balon ? r1(T_MANO - j.tMano) : 0, ti: j.tiro > 0 ? 1 : 0, rc: j.recoge > 0 ? r2(j.recoge) : 0, ap: this.fase === 'juego' ? this.apuntado(j) : 0, k: j.stats.eliminados })) };
  }
  resultados() {
    const { azul, rojo } = this.gan, g = azul === rojo ? null : azul > rojo ? 'azul' : 'rojo';
    return { titulo: g ? `¡Ganan los ${g === 'azul' ? 'Azules' : 'Rojos'}! (${Math.max(azul, rojo)}-${Math.min(azul, rojo)})` : `Empate a ${azul}`, premios: this.premios([['🎯 Brazo de oro', 'eliminados', (v) => `Ha mandado a la cárcel a ${pl(v, 'rival', 'rivales')}`], ['🧤 Manos de portero', 'atrapados', (v) => pl(v, 'balón atrapado', 'balones atrapados')], ['🔓 Fuguista', 'fugas', (v) => `Se ha escapado ${pl(v, 'vez', 'veces')} de la cárcel`], ['🔑 Buen compañero', 'liberados', (v) => `Ha liberado a ${pl(v, 'compañero', 'compañeros')}`], ['🎱 Imán de balones', 'veces', (v) => `Le han dado ${pl(v, 'vez', 'veces')}`, true]]), ranking: g ? this.porEquipos([g, OTRO[g]]) : [[...this.jugadores.keys()]] };
  }
}
module.exports = { info, Juego: JuegoPrisionero, RB };
void barajar;
