// Cosas que usan varias cabezas de bot
const { mandos } = require('../nav');
const { bandera: comp } = require('../compartido');

// huir de «malos»: prueba 16 direcciones y se queda con la que más aleja sin meterse en un rincón
function huir(J, j, c, malos, dt) {
  c.th = (c.th || 0) - dt; const M = J.mapa;
  if (c.th <= 0 || c.hx === undefined) {
    c.th = 0.14 + Math.random() * 0.1; let mejor = -1e9;
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, x = Math.cos(a), y = Math.sin(a), l = Math.min(230, comp.rayoMapa(M, j.x, j.y, j.z + 30, { x, y, z: 0 }, 230)), px = j.x + x * Math.min(l, 170), py = j.y + y * Math.min(l, 170);
      let v = Math.min(l, 230) * 1.5; for (const m of malos) v += Math.min(700, Math.hypot(m.x - px, m.y - py)) * 2;
      const b = Math.min(px, py, M.ancho - px, M.alto - py); if (b < 170) v -= (170 - b) * 2.6; if (c.hx !== undefined) v += (c.hx * x + c.hy * y) * 60; for (const q of M.barro || []) if (Math.hypot(q.x - px, q.y - py) < q.r) v -= 160;
      if (v > mejor) { mejor = v; c.hx = x; c.hy = y; }
    }
  }
  return mandos(c.hx, c.hy, j.giro || 0, { b: Math.random() < 0.004 });
}
module.exports = { huir };
