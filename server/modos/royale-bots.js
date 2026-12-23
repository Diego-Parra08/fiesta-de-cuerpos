// ============================================================
//  server/modos/royale-bots.js — Los ROBOTS del battle royale
// ------------------------------------------------------------
//  · Navegación: el mapa se parte en casillas (también los pisos de
//    las casas y lo alto de la muralla) y se busca el camino más corto.
//  · Cabeza: buscan cofres y armas, se curan si pueden, huyen de la
//    zona y pelean con puntería de persona normal (fallan bastante).
//  Un robot es un jugador más: solo se le rellena la "entrada" de los
//  mandos, así que juega con las mismas reglas que todos.
// ============================================================

const { bandera: comp, royale: Y } = require('../compartido');
const { BAN, sueloBan, cercanas, altoDe, altoEn, rayoMapa, direccion } = comp;
const { OBJETOS } = Y;

const C = 44;
const MALLAS = new Map();      // una por mapa: solo se calcula la primera vez que hay robots

function crearMalla(mapa) {
  if (MALLAS.has(mapa.id)) return MALLAS.get(mapa.id);
  const nx = Math.floor(mapa.ancho / C), ny = Math.floor(mapa.alto / C), X = [], Y0 = [], Z = [], en = Array.from({ length: nx * ny }, () => []);
  const cabe = (x, y, z) => { for (const r of cercanas(mapa, x, y)) if (Math.abs(x - r.x) < r.w / 2 + 19 && Math.abs(y - r.y) < r.h / 2 + 19 && altoDe(r) > z + BAN.PASO && (r.z0 || 0) < z + BAN.ALTO && !(r.f && altoEn(r, x, y) <= z + BAN.PASO)) return false; return true; };
  // en cada casilla, todos los suelos donde cabe una persona de pie
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * C, y = (j + 0.5) * C, zs = new Set([Math.round(sueloBan(mapa, x, y, 0.01 + (mapa.terreno ? 1e4 : 0)) * (mapa.terreno ? 0 : 1))]);
    if (mapa.terreno) { zs.clear(); zs.add(Math.round(sueloBan({ ...mapa, cajas: [] }, x, y, 1e4))); }
    for (const r of cercanas(mapa, x, y)) if (Math.abs(x - r.x) <= r.w / 2 && Math.abs(y - r.y) <= r.h / 2 && r.t !== 'ct') zs.add(Math.round(r.f ? altoEn(r, x, y) : altoDe(r)));
    for (const z of zs) if (cabe(x, y, z)) { en[j * nx + i].push(X.length); X.push(x); Y0.push(y); Z.push(z); }
  }
  // de una casilla a la de al lado: andando, saltando un poco o dejándose caer
  const vec = X.map(() => []);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const a of en[j * nx + i]) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const u = i + di, v = j + dj; if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
    for (const b of en[v * nx + u]) {
      const dz = Z[b] - Z[a], cuesta = mapa.terreno ? 48 : 30; if (dz > 62 || dz < -270) continue;
      const mx = (X[a] + X[b]) / 2, my = (Y0[a] + Y0[b]) / 2, zm = Math.max(Z[a], Z[b]); if (!cabe(mx, my, zm - (dz > cuesta || dz < -cuesta ? 0 : 12))) continue;
      if (di && dj && !(cabe(X[a] + di * C, Y0[a], zm) && cabe(X[a], Y0[a] + dj * C, zm))) continue;
      vec[a].push(b, (di && dj ? 1.42 : 1) + (dz > cuesta ? 2.5 : dz < -90 ? 1.5 : 0));
    }
  }
  const m = { nx, ny, X, Y: Y0, Z, en, vec, n: X.length }; MALLAS.set(mapa.id, m); return m;
}

function nodoDe(M, x, y, z) {
  const i0 = Math.floor(x / C), j0 = Math.floor(y / C); let mejor = -1, m = 1e9;
  for (let d = 0; d <= 3 && mejor < 0; d++) for (let j = j0 - d; j <= j0 + d; j++) for (let i = i0 - d; i <= i0 + d; i++) { if (i < 0 || j < 0 || i >= M.nx || j >= M.ny) continue; for (const k of M.en[j * M.nx + i]) { const q = Math.hypot(M.X[k] - x, M.Y[k] - y) + Math.abs(M.Z[k] - z) * 1.5; if (q < m) { m = q; mejor = k; } } }
  return mejor;
}

// A* con montículo (los arrays se reutilizan: nada de basura)
let _g = null, _de = null, _sello = null, _vez = 0;
function camino(M, a, b, tope = 9000) {
  if (a < 0 || b < 0) return null; if (a === b) return [b];
  if (!_g || _g.length < M.n) { _g = new Float32Array(M.n); _de = new Int32Array(M.n); _sello = new Int32Array(M.n); _vez = 0; }
  _vez++; const H = (k) => Math.hypot(M.X[k] - M.X[b], M.Y[k] - M.Y[b]) / C + Math.abs(M.Z[k] - M.Z[b]) / 60;
  const cola = [], f = []; const mete = (k, v) => { let i = cola.length; cola.push(k); f.push(v); while (i > 0) { const p = (i - 1) >> 1; if (f[p] <= v) break; cola[i] = cola[p]; f[i] = f[p]; i = p; } cola[i] = k; f[i] = v; };
  const saca = () => { const k = cola[0], uk = cola.pop(), uf = f.pop(), n = cola.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && f[c + 1] < f[c]) c++; if (f[c] >= uf) break; cola[i] = cola[c]; f[i] = f[c]; i = c; } cola[i] = uk; f[i] = uf; } return k; };
  _g[a] = 0; _de[a] = -1; _sello[a] = _vez; mete(a, H(a)); let vistos = 0;
  while (cola.length) {
    const k = saca(); if (k === b) { const l = []; for (let q = b; q >= 0; q = _de[q]) l.push(q); return l.reverse(); }
    if (++vistos > tope) return null; const v = M.vec[k];
    for (let i = 0; i < v.length; i += 2) { const q = v[i], g = _g[k] + v[i + 1]; if (_sello[q] === _vez && _g[q] <= g) continue; _sello[q] = _vez; _g[q] = g; _de[q] = k; mete(q, g + H(q) * 1.05); }
  }
  return null;
}

const NOMBRES = ['Tostadora', 'Lavadora', 'Microondas', 'Aspiradora', 'Cafetera', 'Batidora', 'Nevera', 'Ventilador', 'Secador', 'Plancha', 'Impresora', 'Robotijo'];
const env = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const DISTANCIA = { escopeta: 230, subfusil: 420, pistolas: 480, rifle: 650, minigun: 520, arco: 620, ballesta: 700, sniper: 1100 };

class Bots {
  constructor(juego) { this.J = juego; this.M = crearMalla(juego.mapa); this.turno = 0; }

  // qué hace cada robot (piensan por turnos: uno o dos por paso, así no pesa)
  actualizar(dt) {
    const l = [...this.J.jugadores.values()].filter((j) => j.bot && j.muerto <= 0); if (!l.length) return;
    this.turno++;
    l.forEach((j, k) => { const c = j.ia || (j.ia = { t: Math.random(), giro: j.giro, camino: null, i: 0, x: j.x, y: j.y, parado: 0, lado: 1, err: 0, habil: 0.55 + Math.random() * 0.45, visto: null, tVisto: 9 }); c.t -= dt; if (c.t <= 0 && (this.turno + k) % 3 === 0) { c.t = 0.35 + Math.random() * 0.25; this.pensar(j, c); } this.mover(j, c, dt); });
  }

  ve(j, o) { const J = this.J, dx = o.x - j.x, dy = o.y - j.y, dz = o.z + 46 - j.z - BAN.OJO, d = Math.hypot(dx, dy, dz) || 1; if (d > 1250 || (o.pot.invisible > 0 && d > 160)) return false; if (d > 500 && Math.abs(env(Math.atan2(dy, dx) - j.giro)) > 1.5) return false; return J.rayo(j.x, j.y, j.z + BAN.OJO, { x: dx / d, y: dy / d, z: dz / d }, d, j) >= d - 34; }

  ir(j, c, x, y, z, motivo) { c.motivo = motivo; const a = nodoDe(this.M, j.x, j.y, j.z), b = nodoDe(this.M, x, y, z); if (c.dest === b && c.camino && c.i < c.camino.length) return true; const l = camino(this.M, a, b); c.dest = b; c.camino = l; c.i = 1; return !!l; }

  pensar(j, c) {
    const J = this.J, Z = J.zonaAhora, T = J.tiempo;
    // ¿a quién veo? El más cercano (o el que me acaba de dar)
    let en = null, m = 1e9; for (const o of J.jugadores.values()) { if (o === j || o.muerto > 0 || !J.rivales(j, o)) continue; const d = Math.hypot(o.x - j.x, o.y - j.y) * (o.id === j.ultimoDano ? 0.5 : 1); const lejos = J.zona ? 210 + T * 2.2 : 900; if (d < m && (d < lejos || o.id === j.ultimoDano || c.pelea === o.id) && this.ve(j, o)) { m = d; en = o; } }
    if (en) { if (c.visto !== en.id) { c.reac = 0.5 + (1 - c.habil) * 0.8; } c.visto = en.id; c.tVisto = 0; c.ux = en.x; c.uy = en.y; c.uz = en.z; c.err = (Math.random() - 0.5) * (0.3 - c.habil * 0.14); c.errV = (Math.random() - 0.5) * 0.09; if (Math.random() < 0.3) c.lado *= -1; }
    c.pelea = en ? en.id : null; c.dist = m;
    // lo que llevo: la mejor arma para esta distancia
    let arma = -1, nota = -1; j.inv.forEach((q, k) => { if (!q || q.t !== 'arma') return; if (q.m.c + q.m.r <= 0) return; const v = (q.rz + 1) * 0.5 + 2 - Math.abs((DISTANCIA[q.id] || 500) - (en ? m : 500)) / 600; if (v > nota) { nota = v; arma = k; } });
    c.arma = arma; const cura = j.inv.findIndex((q) => q && OBJETOS[q.id]?.g === 'cura' && (q.id === 'pocima' ? j.escudo < 60 : j.vida < 62)), fuera = Z && Math.hypot(j.x - Z.x, j.y - Z.y) > Z.r - 60;
    c.quiere = null;
    if (!en && cura >= 0 && !fuera && c.tVisto > 2.2) { c.quiere = cura; c.camino = null; return; }
    // 1) la zona manda; 2) pelear; 3) cofres y armas; 4) ir a por alguien
    const obj = Z && Z.sig ? Z.sig : Z;
    if (Z && (fuera || (Z.quedan < 14 && Math.hypot(j.x - obj.x, j.y - obj.y) > obj.r * 0.85))) { const a = Math.random() * 6.28, r = obj.r * 0.5 * Math.random(); if (!(c.motivo === 'zona' && c.camino && c.i < c.camino.length)) this.ir(j, c, obj.x + Math.cos(a) * r, obj.y + Math.sin(a) * r, j.z, 'zona'); return; }
    if (en) { const ideal = arma < 0 ? 30 : DISTANCIA[j.inv[arma].id] || 500; if (m > ideal) this.ir(j, c, en.x, en.y, en.z, 'ataca'); else c.camino = null; return; }
    if (c.camino && c.i < c.camino.length && c.motivo !== 'ataca' && Math.random() < 0.9) return;
    const llenos = j.inv.filter(Boolean).length, armas = j.inv.filter((q) => q && q.t === 'arma').length;
    if (c.tVisto < 7 && armas) { this.ir(j, c, c.ux, c.uy, c.uz, 'busca'); return; }
    if (llenos < 4 || armas < 1) {
      const op = []; for (const q of J.cofres) if (!q.abierto && !(c.malos && c.malos.has('c' + q.id))) op.push([q, 'c' + q.id, 1]); for (const q of J.suelo) if (!(c.malos && c.malos.has('s' + q.id)) && (q.t === 'arma' || llenos < 4)) op.push([q, 's' + q.id, q.t === 'arma' && !armas ? 0.6 : 1.3]);
      let me = null, md = 1e9; for (const [q, id, k] of op) { const d = (Math.hypot(q.x - j.x, q.y - j.y) + Math.abs(q.z - j.z) * 3) * k * (0.8 + Math.random() * 0.4); if (Z && Math.hypot(q.x - Z.x, q.y - Z.y) > Z.r - 40) continue; if (d < md) { md = d; me = [q, id]; } }
      if (me && md < 2600) { c.meta = me[1]; if (this.ir(j, c, me[0].x, me[0].y, me[0].z, 'coge')) return; (c.malos || (c.malos = new Set())).add(me[1]); }
    }
    // no queda nada cerca: a dar una vuelta por la zona (y, cuando ya ha pasado un rato, a buscar pelea)
    if (J.zona && (T < 150 || Math.random() < 0.75)) { const z = Z ? Z.sig || Z : { x: J.mapa.ancho / 2, y: J.mapa.alto / 2, r: 1800 }, a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * Math.max(60, z.r * 0.8); if (this.ir(j, c, Math.max(120, Math.min(J.mapa.ancho - 120, z.x + Math.cos(a) * d)), Math.max(120, Math.min(J.mapa.alto - 120, z.y + Math.sin(a) * d)), j.z, 'paseo')) return; }
    let o = null; m = 1e9; for (const q of J.jugadores.values()) if (q !== j && q.muerto <= 0 && J.rivales(j, q)) { const d = Math.hypot(q.x - j.x, q.y - j.y) * (0.6 + Math.random()); if (d < m) { m = d; o = q; } }
    if (o) this.ir(j, c, o.x + (Math.random() - 0.5) * 300, o.y + (Math.random() - 0.5) * 300, o.z, 'caza');
  }

  mover(j, c, dt) {
    const J = this.J, M = this.M, e = { x: 0, y: 0, a: false, b: false, c: false, d: false, e: false, r: j.giro, p: 0 }; c.tVisto += dt; j.entrada = e;
    let dx = 0, dy = 0;
    if (c.camino && c.i < c.camino.length) {
      const k = c.camino[c.i], q = Math.hypot(M.X[k] - j.x, M.Y[k] - j.y); if (q < 24 || (q < 40 && c.i < c.camino.length - 1)) c.i++;
      const g = c.camino[Math.min(c.i, c.camino.length - 1)]; dx = M.X[g] - j.x; dy = M.Y[g] - j.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; if (M.Z[g] > j.z + 24 && d < 70 && j.suelo !== null && j.suelo >= M.Z[g] - 100 && !this.cuesta(g)) e.b = Math.random() < 0.5;
    }
    // atascado: salta y busca otro camino
    if (dx || dy) { c.parado += dt; if (c.parado > 0.8) { if (Math.hypot(j.x - c.x, j.y - c.y) < 22) { e.b = true; c.fallos = (c.fallos || 0) + 1; if (c.fallos > 2) { if (c.meta) (c.malos || (c.malos = new Set())).add(c.meta); c.camino = null; c.dest = -1; c.fallos = 0; c.t = 0; } } else c.fallos = 0; c.x = j.x; c.y = j.y; c.parado = 0; } } else { c.parado = 0; c.x = j.x; c.y = j.y; }
    const o = c.pelea && J.jugadores.get(c.pelea); let giro = c.giro, incl = 0;
    if (o && o.muerto <= 0) {
      const q = j.inv[c.arma], ar = q && q.t === 'arma' ? q : null, d = Math.hypot(o.x - j.x, o.y - j.y), t = ar && ar.id === 'arco' ? d / 2100 : 0;
      giro = Math.atan2(o.y + o.vy * 60 * t - j.y, o.x + o.vx * 60 * t - j.x) + c.err * (ar ? 1 : 0.2); incl = Math.atan2(o.z + 44 - j.z - BAN.OJO + t * t * 310, d) + (ar ? c.errV : 0); c.reac = Math.max(0, (c.reac || 0) - dt);
      const mano = ar ? c.arma : -1; if (j.mano !== mano) J.accion(j.id, { t: 'mano', n: mano });
      const mira = Math.abs(env(giro - c.giro)) < 0.1;
      if (!dx && !dy) { const l = giro + Math.PI / 2 * c.lado; if (ar) { dx = Math.cos(l) * 0.8; dy = Math.sin(l) * 0.8; if (d < 170) { dx -= Math.cos(giro) * 0.7; dy -= Math.sin(giro) * 0.7; } } else { dx = Math.cos(giro); dy = Math.sin(giro); } }
      if (ar) { const A = ar.A; if (A.tensa) e.a = mira && c.reac <= 0 && j.tension < 0.92; else if (A.semi) { c.gat = (c.gat || 0) - dt; if (mira && c.reac <= 0 && c.gat <= 0) { e.a = true; c.gat = Math.max(0.16, 1.15 / A.cadencia) + Math.random() * 0.2; } } else { c.raf = (c.raf || 0) - dt; if (c.raf < -0.45) c.raf = 0.5 + Math.random() * 0.6; e.a = mira && c.reac <= 0 && c.raf > 0; } e.d = d > 420; if (ar.m.c <= 0) e.e = Math.floor(J.tiempo * 6) % 2 === 0; } else e.a = d < 130 && Math.floor(J.tiempo * 4) % 2 === 0;
      if (Math.random() < 0.004) e.b = true;
    } else if (c.quiere !== null && c.quiere !== undefined && j.inv[c.quiere]) {
      if (j.mano !== c.quiere) J.accion(j.id, { t: 'mano', n: c.quiere }); else if (!j.cura) e.a = Math.floor(J.tiempo * 5) % 2 === 0; dx = dy = 0;
    } else {
      if (dx || dy) giro = Math.atan2(dy, dx); if (c.arma >= 0 && j.mano !== c.arma) J.accion(j.id, { t: 'mano', n: c.arma }); const q = j.inv[j.mano]; if (q && q.t === 'arma' && q.m.c < q.A.cargador * 0.5) e.e = Math.floor(J.tiempo * 3) % 2 === 0;
      // abrir o coger lo que tiene al lado
      c.tc = (c.tc || 0) - dt; if (c.tc <= 0) { c.tc = 0.45; if (J.puedeCoger(j)) { e.c = true; if (c.motivo === 'coge') { c.camino = null; c.t = Math.min(c.t, 0.5); } } }
    }
    const dg = env(giro - c.giro), v = (o ? 5.5 : 7) * dt; c.giro = env(c.giro + Math.max(-v, Math.min(v, dg))); c.incl = (c.incl || 0) + (incl - (c.incl || 0)) * Math.min(1, dt * 9);
    e.r = c.giro; e.p = c.incl; const cg = Math.cos(c.giro), sg = Math.sin(c.giro); e.x = -dx * sg + dy * cg; e.y = -(dx * cg + dy * sg);   // del mundo a los mandos
  }
  cuesta(g) { const v = this.M.vec[g]; for (let i = 0; i < v.length; i += 2) if (Math.abs(this.M.Z[v[i]] - this.M.Z[g]) > 8 && Math.abs(this.M.Z[v[i]] - this.M.Z[g]) < 34) return true; return false; }
}

module.exports = { Bots, crearMalla, camino, nodoDe, NOMBRES };
