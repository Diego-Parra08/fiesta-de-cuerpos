// Bot de LA PATATA BOMBA: con la patata, persigue; sin ella, huye hacia donde haya sitio
const { Guia, mandos } = require('../nav');
const { bandera: comp } = require('../compartido');
const { huir } = require('./comun');
module.exports = class {
  constructor(J) { this.J = J; this.G = new Guia(J.mapa); }
  pensar(j, c, dt) {
    const J = this.J; if (J.fase !== 'juego') return mandos(0, 0, 0); const vivos = J.vivos();
    if (j.fan) { let o = null, md = 1e9; for (const q of vivos) { const d = Math.hypot(q.x - j.x, q.y - j.y); if (d < md) { md = d; o = q; } } if (!o) return mandos(0, 0, 0); const k = md > 110 ? 1 : 0; return mandos((o.x - j.x) / (md || 1) * k * 0.7, (o.y - j.y) / (md || 1) * k * 0.7, 0, { a: md < 120 && Math.random() < 0.01 }); }
    const tengo = J.bombas.some((b) => b.de === j.id);
    if (tengo) {
      // al más cercano que valga (y con un poco de cabezonería para no ir cambiando)
      let o = null, md = 1e9; for (const q of vivos) { if (q === j || J.bombas.some((b) => b.de === q.id) || (j.no === q.id && j.tNo > 0.6)) continue; const d = Math.hypot(q.x - j.x, q.y - j.y) + Math.abs(q.z - j.z) * 2 - (c.presa === q.id ? 120 : 0) + (q.capa ? 300 : 0); if (d < md) { md = d; o = q; } }
      if (!o) { c.presa = null; return huir(J, j, c, [], dt); } c.presa = o.id; const dx = o.x + o.vx * 9 - j.x, dy = o.y + o.vy * 9 - j.y, d = Math.hypot(dx, dy) || 1;
      const libre = Math.abs(o.z - j.z) < 40 && comp.rayoMapa(J.mapa, j.x, j.y, j.z + 30, { x: dx / d, y: dy / d, z: 0 }, d) >= d - 40;
      if (libre) { this.G.parar(c); const v = 0.86 + c.habil * 0.14; return mandos(dx / d * v, dy / d * v, 0, { a: d < 190 && d > 60 && Math.random() < 0.02 + c.habil * 0.05 }); }
      if (c.t <= 0) { c.t = 0.5; this.G.ir(j, c, o.x, o.y, o.z); } const s = this.G.seguir(j, c, dt); return mandos(s.dx, s.dy, 0, { b: s.salta });
    }
    const malos = J.bombas.map((b) => J.jugadores.get(b.de)).filter(Boolean); let cerca = 1e9; for (const m of malos) cerca = Math.min(cerca, Math.hypot(m.x - j.x, m.y - j.y));
    if (cerca < 330 + c.habil * 160) { this.G.parar(c); const e = huir(J, j, c, malos, dt); if (cerca < 150) e.a = Math.random() < 0.03 + c.habil * 0.05; return e; }
    // tranquilo: a por un premio o de paseo
    if (this.G.llegando(c) || c.t <= 0) { c.t = 3 + Math.random() * 2; const p = J.cosas.filter((q) => malos.every((m) => Math.hypot(m.x - q.x, m.y - q.y) > 300)).sort((a, b) => Math.hypot(a.x - j.x, a.y - j.y) - Math.hypot(b.x - j.x, b.y - j.y))[0]; if (p && Math.random() < 0.8) this.G.ir(j, c, p.x, p.y, 0); else for (let k = 0; k < 6; k++) { const x = 90 + Math.random() * (J.mapa.ancho - 180), y = 90 + Math.random() * (J.mapa.alto - 180); if (malos.every((m) => Math.hypot(m.x - x, m.y - y) > 380)) { this.G.ir(j, c, x, y, 0); break; } } }
    const s = this.G.seguir(j, c, dt); return mandos(s.dx * 0.8, s.dy * 0.8, 0, { b: s.salta });
  }
};
