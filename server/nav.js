// ============================================================
//  server/nav.js — Cómo encuentran el camino los BOTS
// ------------------------------------------------------------
//  El mapa se parte en casillas (también los pisos de las casas y lo
//  alto de las murallas) y se busca el camino más corto (A*).
//  «Guia» lleva a un bot por ese camino y, si se atasca, busca otro.
// ============================================================

const { bandera: comp } = require('./compartido');
const { BAN, sueloBan, cercanas, altoDe, altoEn } = comp;

const C = 44;
const MALLAS = new Map();      // las de los mapas fijos (battle royale) se calculan una sola vez
const SUELTAS = new WeakMap();  // las de los mapas que cambian en cada partida

// fija = el mapa es siempre igual (se guarda por su id)
function crearMalla(mapa, fija = false) {
  if (fija && MALLAS.has(mapa.id)) return MALLAS.get(mapa.id); if (SUELTAS.has(mapa)) return SUELTAS.get(mapa);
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
  const m = { nx, ny, X, Y: Y0, Z, en, vec, n: X.length }; if (fija) MALLAS.set(mapa.id, m); else SUELTAS.set(mapa, m); return m;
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


const env = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// de una dirección del mundo a los mandos (el joystick va según hacia dónde miras)
function mandos(dx, dy, giro, mas = {}) { const c = Math.cos(giro), s = Math.sin(giro); return { x: -dx * s + dy * c, y: -(dx * c + dy * s), a: false, b: false, c: false, d: false, e: false, f: false, r: giro, p: 0, ...mas }; }

class Guia {
  constructor(mapa, fija = false) { this.mapa = mapa; this.M = crearMalla(mapa, fija); }
  olvidar() { SUELTAS.delete(this.mapa); this.M = crearMalla(this.mapa); }         // el mapa ha cambiado (se ha roto un muro…)
  // calcula el camino (si ya va hacia allí, no hace nada). c = memoria del bot
  ir(j, c, x, y, z = j.z) {
    const b = nodoDe(this.M, x, y, z); if (c.dest === b && c.camino && c.i < c.camino.length) return true;
    const l = camino(this.M, nodoDe(this.M, j.x, j.y, j.z), b); c.dest = b; c.camino = l; c.i = 1; return !!l;
  }
  parar(c) { c.camino = null; c.dest = -1; }
  llegando(c) { return !c.camino || c.i >= c.camino.length; }
  // un paso por el camino: { dx, dy, salta }
  seguir(j, c, dt) {
    const M = this.M; let dx = 0, dy = 0, salta = false;
    if (c.camino && c.i < c.camino.length) {
      const k = c.camino[c.i], q = Math.hypot(M.X[k] - j.x, M.Y[k] - j.y); if (q < 24 || (q < 40 && c.i < c.camino.length - 1)) c.i++;
      const g = c.camino[Math.min(c.i, c.camino.length - 1)]; dx = M.X[g] - j.x; dy = M.Y[g] - j.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      if (M.Z[g] > j.z + 24 && d < 70 && j.suelo !== null && j.suelo >= M.Z[g] - 100) salta = Math.random() < 0.5;
      c.parado = (c.parado || 0) + dt;
      if (c.parado > 0.8) { if (Math.hypot(j.x - (c.px ?? -1e9), j.y - (c.py ?? -1e9)) < 22) { salta = true; c.fallos = (c.fallos || 0) + 1; if (c.fallos > 2) { this.parar(c); c.fallos = 0; } } else c.fallos = 0; c.px = j.x; c.py = j.y; c.parado = 0; }
    }
    return { dx, dy, salta };
  }
}

module.exports = { crearMalla, camino, nodoDe, Guia, mandos, env };
