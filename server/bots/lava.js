// Bot de EL SUELO ES LAVA: salta al mueble de al lado que más le conviene
const { lava: L } = require('../compartido');
const { mandos } = require('../nav');
module.exports = class {
  constructor(J) { this.J = J; }
  pensar(j, c, dt) {
    const J = this.J, t = J.t, m = J.mapa; if (J.fase !== 'juego') return mandos(0, 0, 0);
    if (j.fantasma) { const v = J.vivos(); if (!v.length) return mandos(0, 0, 0); const o = v[(j.id.charCodeAt(0) + Math.floor(t / 6)) % v.length], dx = o.x - j.x, dy = o.y - j.y, d = Math.hypot(dx, dy) || 1; return mandos(dx / d, dy / d, 0, { a: d < 130 && Math.random() < 0.04 }); }
    const P = (i) => { const q = m.plats[i], w = L.posPlat(m, i, t); return { ...w, w: q.w, h: q.h, q }; }, lav = L.nivelLava(t), aqui = j.suelo !== null && j.sobre >= 0 ? j.sobre : -1;
    // ¿a qué mueble voy? Cerca, a una altura a la que llegue, alto y que no se hunda
    if (aqui >= 0 && (c.t <= 0 || c.va === undefined || c.va === aqui)) {
      const yo = P(aqui); let nota = -1e9, va = aqui; c.t = 1.6 + Math.random() * 2.2; const peligro = yo.z < lav + 34 || (m.caidas && m.caidas[aqui]) || (m.barras || []).some((b) => Math.hypot(b.x - yo.x, b.y - yo.y) < 60);
      m.plats.forEach((q, i) => { if (i === aqui) { if (!peligro && nota < 6 + yo.z * 0.03) { nota = 6 + yo.z * 0.03 + Math.random() * 8; va = i; } return; } const o = P(i), hx = Math.max(0, Math.abs(o.x - j.x) - o.w / 2), hy = Math.max(0, Math.abs(o.y - j.y) - o.h / 2), d = Math.hypot(hx, hy), sube = o.z - j.z; if (d > 215 - Math.max(0, sube) * 0.6 || sube > 125 || o.z < lav + 26 || (m.caidas && m.caidas[i])) return; const n = o.z * 0.09 - d * 0.05 + Math.random() * 9 - (q.tipo === 'platos' || q.tipo === 'cristal' ? 6 : 0) - (q.mov ? 3 : 0) - (i === c.vengo ? 5 : 0); if (n > nota) { nota = n; va = i; } });
      if (va !== aqui) c.vengo = aqui; c.va = va; c.fase = 'corre';
    }
    if (c.va === undefined || !m.plats[c.va]) { let me = 0, dm = 1e9; m.plats.forEach((q, i) => { const o = P(i), d = Math.hypot(o.x - j.x, o.y - j.y); if (d < dm) { dm = d; me = i; } }); c.va = me; }
    const o = P(c.va), dx = o.x - j.x, dy = o.y - j.y, d = Math.hypot(dx, dy) || 1; let a = false, b = false;
    if (c.va === aqui) {      // quieto en su sitio: se pone en el centro y, si alguien se acerca, le empuja
      const r = J.vivos().find((q) => q !== j && Math.abs(q.z - j.z) < 50 && Math.hypot(q.x - j.x, q.y - j.y) < 95); if (r && j.cdEmpujon === 0) { const k = Math.hypot(r.x - j.x, r.y - j.y) || 1; b = Math.random() < 0.05 + 0.1 * c.habil; return mandos((r.x - j.x) / k * 0.6, (r.y - j.y) / k * 0.6, 0, { b }); }
      return d < 14 ? mandos(0, 0, 0) : mandos(dx / d * 0.7, dy / d * 0.7, 0);
    }
    const hx = Math.max(0, Math.abs(dx) - o.w / 2), hy = Math.max(0, Math.abs(dy) - o.h / 2), falta = Math.hypot(hx, hy);
    if (aqui >= 0) { const y = P(aqui), bx = y.w / 2 - Math.abs(j.x - y.x), by = y.h / 2 - Math.abs(j.y - y.y), borde = Math.min(Math.abs(dx / d) > 0.35 ? bx : 1e9, Math.abs(dy / d) > 0.35 ? by : 1e9); a = borde < 26 || falta < 20 || (o.z > j.z + 40 && falta < 75); if (a && j.antA) a = false; }
    else { a = !j.antA && j.vz < 60 && (falta > 8 || j.z < o.z) && j.saltos < j.maxSaltos && (j.z < o.z + 50 || falta > 70); }      // doble salto cuando empieza a caer
    const frena = aqui < 0 && falta < 1 && d < 40 ? 0.35 : 1; return mandos(dx / d * frena, dy / d * frena, 0, { a, b });
  }
};
