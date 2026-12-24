// ============================================================
//  server/modos/base3d.js — Lo común de los minijuegos en 3D nuevos
// ------------------------------------------------------------
//  Jugadores que andan, saltan y se impulsan (compartido/mini.mjs),
//  que no se atraviesan, efectos para los móviles, premios y ranking.
//  Cada juego hereda de Base3D y pone sus reglas.
// ============================================================
const { mini, fps, bandera: comp } = require('../compartido');
const { BAN } = comp;

const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, azar = (l) => l[Math.floor(Math.random() * l.length)], entre = (a, b) => a + Math.random() * (b - a);
const barajar = (l) => { const b = [...l]; for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; };
const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

// ¿cabe una persona de pie en (x, y)? (a ras de suelo, sin tocar nada)
function cabe(mapa, x, y, m = 40, z = 0) { if (x < 60 || y < 60 || x > mapa.ancho - 60 || y > mapa.alto - 60) return false; return !mapa.cajas.some((r) => (r.z0 || 0) < z + 72 && r.z1 > z + 14 && Math.abs(x - r.x) < r.w / 2 + m && Math.abs(y - r.y) < r.h / 2 + m) && !(mapa.moviles || []).some((q) => { const r = mapa.cajas[q.i]; return Math.abs(x - q.x0) < Math.abs(q.ax) + r.w / 2 + m && Math.abs(y - q.y0) < Math.abs(q.ay) + r.h / 2 + m; }); }
// n sitios libres, lo más separados que se pueda
function sitios(mapa, n, m = 44, dentro = null) {
  const cs = []; for (let x = 80; x < mapa.ancho - 60; x += 55) for (let y = 80; y < mapa.alto - 60; y += 55) if (cabe(mapa, x, y, m) && (!dentro || dentro(x, y))) cs.push([x + entre(-10, 10), y + entre(-10, 10)]);
  if (!cs.length) return Array.from({ length: n }, () => [mapa.ancho / 2, mapa.alto / 2]); const l = [azar(cs)];
  while (l.length < n) { let mejor = null, md = -1; for (let k = 0; k < 60; k++) { const c = azar(cs), d = Math.min(...l.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1]))) * entre(0.85, 1.15); if (d > md) { md = d; mejor = c; } } l.push(mejor); } return l;
}

class Base3D {
  constructor(ajustes) { this.ajustes = ajustes; this.eventos = []; this.jugadores = new Map(); this.tiempo = 0; this.fase = 'cuenta'; this.tFase = 0; this.puntos = new Map(); this.ids = 0; }
  // los datos de siempre + lo de cada juego
  crear(d, mas = {}) {
    return { id: d.id, nombre: d.nombre, bot: !!d.bot, equipo: d.equipo, entrada: { x: 0, y: 0, a: false, b: false, c: false, d: false, e: false, r: 0, p: 0 }, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, suelo: 0, empujon: 0, esc: false, sinEsc: 0, antB: false, antDash: false, cdDash: 0, mult: 1, quieto: false, giro: 0, incl: 0, ant: {}, ...mas };
  }
  quitarJugador(id) { this.jugadores.delete(id); }
  entrada(id, e) { const j = this.jugadores.get(id); if (j) j.entrada = e; }
  // ¿acaba de pulsar este botón?
  pulsa(j, k) { const a = !!j.entrada[k], r = a && !j.ant[k]; j.ant[k] = a; return r; }
  colocar(j, x, y, z = 0, giro = 0) { Object.assign(j, { x, y, z, vx: 0, vy: 0, vz: 0, suelo: z, empujon: 0, esc: false, giro, giroIni: giro, nSitio: (j.nSitio || 0) + 1 }); }

  // un paso de un jugador con sus mandos (dash = qué botón es el impulso)
  mover(j, dt, { mult = 1, dash = null, para = false, op } = {}) {
    const e = j.entrada; j.giro = e.r || 0; j.incl = e.p || 0; j.mult = mult; j.quieto = para;
    const ent = fps.girarEntrada({ x: e.x, y: e.y, b: !!e.b }, j.giro); ent.dash = dash ? !!e[dash] : false;
    return mini.pasoMini(j, ent, this.mapa, dt, op);
  }
  // el rayo de la mirilla: pasa por un punto al lado de la cabeza (lado y alto en metros, los mismos que usa la cámara del móvil)
  mirilla(j, lado, alto) { const d = comp.direccion(j.giro, j.incl); return { ox: j.x - Math.sin(j.giro) * lado * 40, oy: j.y + Math.cos(j.giro) * lado * 40, oz: j.z + alto * 40, d }; }
  // que no se atraviesen
  separar(lista = [...this.jugadores.values()], R = 27) {
    for (let i = 0; i < lista.length; i++) for (let k = i + 1; k < lista.length; k++) { const a = lista[i], b = lista[k], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > 0 && d < R * 2 && Math.abs(a.z - b.z) < BAN.ALTO * 0.8) { const e = (R * 2 - d) / 2; a.x -= dx / d * e; a.y -= dy / d * e; b.x += dx / d * e; b.y += dy / d * e; } }
  }
  // lanzar a alguien por los aires
  lanzar(j, ang, vel, vz) { j.vx = Math.cos(ang) * vel; j.vy = Math.sin(ang) * vel; j.empujon = 0.35; j.vz = vz; j.suelo = null; j.z += 2; }
  sumar(id, n) { this.puntos.set(id, (this.puntos.get(id) || 0) + n); }
  // lo que se manda de cada uno (lo entiende mundo3d.js)
  deBase(j) { return { id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z), vx: r2(j.vx), vy: r2(j.vy), vz: Math.round(j.vz), r: r2(j.giro), su: j.suelo === null || j.suelo === undefined ? -1 : r1(j.suelo), mul: r2(j.mult), q: j.quieto ? 1 : 0, cd: r1(j.cdDash), em: j.empujon > 0 ? 1 : 0, ns: j.nSitio || 0, gi: r2(j.giroIni || 0) }; }
  sacarEventos() { const e = this.eventos; this.eventos = []; return e; }
  terminado() { return this.fase === 'fin' && this.tFase > (this.tFin || 4); }
  destruir() {}

  // ---------- premios y ranking ----------
  premios(tabla) {
    const l = [...this.jugadores.values()], out = [];
    for (const [titulo, campo, desc, anti] of tabla) { const m = l.reduce((a, j) => (!a || (j.stats[campo] || 0) > (a.stats[campo] || 0) ? j : a), null); if (m && m.stats[campo] > 0) out.push({ titulo, desc: desc(typeof m.stats[campo] === 'number' ? Math.round(m.stats[campo]) : m.stats[campo]), id: m.id, nombre: m.nombre, ...(anti ? { anti: true } : {}) }); }
    return out;
  }
  porPuntos(f = (j) => this.puntos.get(j.id) || 0) { const l = [...this.jugadores.values()], n = [...new Set(l.map(f))].sort((a, b) => b - a); return n.map((v) => l.filter((j) => f(j) === v).map((j) => j.id)); }
  porEquipos(orden) { return orden.map((e) => [...this.jugadores.values()].filter((j) => j.equipo === e).map((j) => j.id)).filter((g) => g.length); }
}

module.exports = { Base3D, cabe, sitios, r1, r2, azar, entre, barajar, pl };
