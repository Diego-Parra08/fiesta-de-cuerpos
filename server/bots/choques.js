// Bot de los COCHES DE CHOQUE: busca a uno, le apunta con el morro y mete turbo
const { env } = require('../nav');
module.exports = class {
  constructor(J) { this.J = J; }
  pensar(j, c, dt) {
    const J = this.J, e = { x: 0, y: 0, a: false, b: false, c: false, r: 0, p: 0 }; if (j.muerto || J.fase !== 'juego') return e;
    if (c.t <= 0 || !c.obj || J.jugadores.get(c.obj)?.muerto) { c.t = 1.5 + Math.random() * 2; let m = 1e9; for (const o of J.vivos()) { if (o === j || o.cayendo || (J.porEquipos && o.equipo === j.equipo)) continue; const d = Math.hypot(o.x - j.x, o.y - j.y) * (0.6 + Math.random() * 0.8) * (J.rey === o.id ? 0.6 : 1); if (d < m) { m = d; c.obj = o.id; } } }
    const o = J.jugadores.get(c.obj); if (!o) return e; let tx = o.x + o.vx * 0.35, ty = o.y + o.vy * 0.35;
    const d = Math.hypot(o.x - j.x, o.y - j.y);
    // esquivar columnas, setas y molinos que hay justo delante
    const ux = Math.cos(j.ang), uy = Math.sin(j.ang); let esq = 0; for (const q of [...(J.mapa.columnas || []), ...(J.mapa.setas || []), ...(J.mapa.molinos || []).map((m) => ({ x: m.x, y: m.y, r: m.r + 30 }))]) { const ax = q.x - j.x, ay = q.y - j.y, f = ax * ux + ay * uy, l = -ax * uy + ay * ux; if (f > 0 && f < 190 && Math.abs(l) < q.r + 46 && f < d) esq = l > 0 ? -1 : 1; }
    // en la azotea, ojo con el borde: si va hacia fuera, vuelve al centro
    if (J.mapa.sinBordes) { const M = J.mapa, q = 0.55, fx = j.x + j.vx * q, fy = j.y + j.vy * q, g = 90; if (fx < g || fy < g || fx > M.ancho - g || fy > M.alto - g) { if (Math.random() < 0.35 + c.habil * 0.6 || c.vuelve > 0) { c.vuelve = c.vuelve > 0 ? c.vuelve - dt : 0.6; tx = M.ancho / 2; ty = M.alto / 2; } } }
    const dif = env(Math.atan2(ty - j.y, tx - j.x) - j.ang);
    // si se queda parado contra algo, marcha atrás un rato
    c.quieto = Math.hypot(j.vx, j.vy) < 45 ? (c.quieto || 0) + dt : 0; if (c.quieto > 0.6) { c.atras = 0.7; c.quieto = 0; c.gir = Math.random() < 0.5 ? 1 : -1; }
    if (c.atras > 0) { c.atras -= dt; e.y = 1; e.x = c.gir; return e; }
    e.y = Math.abs(dif) > 1.9 && d < 200 ? -0.5 : -1; e.x = esq || Math.max(-1, Math.min(1, dif * 2.2));
    e.a = Math.abs(dif) < 0.22 && d < 420 && d > 90 && Math.random() < 0.05 + 0.1 * c.habil;
    e.b = d < 150 && Math.random() < 0.006;
    return e;
  }
};
