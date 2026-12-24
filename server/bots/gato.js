// Bot de EL GATO GIGANTE: de ratón roba queso y rescata; de gato, caza
const { Guia, mandos } = require('../nav');
const { bandera: comp } = require('../compartido');
const { huir } = require('./comun');
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
module.exports = class {
  constructor(J) { this.J = J; this.G = new Guia(J.mapa); this.GG = new Guia(J.mapaG); }
  pensar(j, c, dt) { const J = this.J; if (J.fase !== 'juego' || j.preso) return mandos(0, 0, j.giro || 0); if (c.ronda !== J.ronda) { c.ronda = J.ronda; this.G.parar(c); this.GG.parar(c); c.quiero = null; } return j.gato ? this.gato(j, c, dt) : this.raton(j, c, dt); }
  raton(j, c, dt) {
    const J = this.J, g = J.elGato(), d = g ? dist(g, j) : 1e9, M = J.mapa, techo = M.cajas.some((r) => r.z0 > 60 && Math.abs(j.x - r.x) < r.w / 2 - 90 && Math.abs(j.y - r.y) < r.h / 2 - 90) || (j.z > 100 && M.cajas.some((r) => r.z1 > 100 && Math.abs(j.x - r.x) < r.w / 2 - 170 && Math.abs(j.y - r.y) < r.h / 2 - 170));
    if (g && !g.pasmo && d < 250 + c.habil * 160 && !techo) { this.G.parar(c); c.quiero = null; const e = huir(J, j, c, [g], dt); e.d = d < 260 && Math.random() < 0.04 + c.habil * 0.05; e.c = (d < 330 && !j.cdC && Math.random() < 0.02 + c.habil * 0.05); e.a = false; return e; }
    c.tq = (c.tq || 0) - dt; const presos = J.ratones().filter((q) => q.preso);
    let q = c.quiero; if (q && (q.tipo === 'queso' ? j.lleva || !J.quesos.some((o) => o.id === q.id && !o.por) : q.tipo === 'casa' ? !j.lleva : q.tipo === 'jaula' ? !presos.length : !J.cosas.some((o) => o.id === q.id))) q = null;
    if (!q || c.tq <= 0) {
      c.tq = 5 + Math.random() * 3; const L = [];
      if (j.lleva) for (const h of M.casas) L.push({ tipo: 'casa', x: h.x + Math.cos(h.a) * 40, y: h.y + Math.sin(h.a) * 40, z: 0, v: dist(h, j) + (g ? Math.max(0, 700 - dist(h, g)) : 0) });
      else { if (presos.length && g && dist(g, M.jaula) > 520 && Math.random() < 0.55 + (c.habil || 0) * 0.3) { const a = Math.atan2(900 - M.jaula.y, 1200 - M.jaula.x) + (j.id.charCodeAt(j.id.length - 1) % 3 - 1) * 0.4; L.push({ tipo: 'jaula', x: M.jaula.x + Math.cos(a) * 130, y: M.jaula.y + Math.sin(a) * 130, z: 0, v: dist(M.jaula, j) * 0.6 }); }
        for (const o of J.quesos) if (!o.por && (c.malos || new Map()).get(o.id) !== 1) L.push({ tipo: 'queso', id: o.id, x: o.x, y: o.y, z: o.z, v: dist(o, j) * (1 + Math.random() * 0.5) + o.z * 2.4 + (g ? Math.max(0, 600 - dist(o, g)) * 1.3 : 0) - (o.oro ? 150 : 0) }); if (!j.pepino) for (const o of J.cosas) L.push({ tipo: 'pepino', id: o.id, x: o.x, y: o.y, z: 0, v: dist(o, j) * 1.2 }); }
      L.sort((a, b) => a.v - b.v); if (q && q.tipo === 'queso') { (c.malos = c.malos || new Map()).set(q.id, 1); } q = c.quiero = L[0] || null; if (q) this.G.ir(j, c, q.x, q.y, q.z);
    }
    if (!q) return mandos(0, 0, 0); const dq = dist(q, j), s = this.G.seguir(j, c, dt); let x = s.dx, y = s.dy; if (dq < 120 && Math.abs(q.z - j.z) < 50) { x = (q.x - j.x) / (dq || 1); y = (q.y - j.y) / (dq || 1); if (q.tipo === 'jaula' && Math.hypot(j.x - M.jaula.x, j.y - M.jaula.y) < M.jaula.r + 50) x = y = 0; }
    if (this.G.llegando(c) && dq > 140 && c.tq < 4) c.tq = 0; const v = 0.88 + (c.habil || 0) * 0.12;
    return mandos(x * v, y * v, Math.atan2(y, x), { b: s.salta, a: q.tipo === 'queso' && dq < 62 && Math.abs(q.z - j.z) < 50 && Math.floor(J.tiempo * 6) % 2 === 0, c: !!j.pepino && d < 620 && Math.random() < 0.05, d: j.lleva && d < 600 && Math.random() < 0.02 });
  }
  gato(j, c, dt) {
    const J = this.J; if (j.pasmo > 0) return mandos(0, 0, j.giro); c.tg = (c.tg || 0) - dt; const rs = J.ratones().filter((r) => !r.preso); let p = rs.find((r) => r.id === c.presa) || J.cuerdas.find((r) => r.id === c.presa);
    if (!p || c.tg <= 0) { c.tg = 2.6 + Math.random() * 2; const L = [...rs.map((r) => [r, dist(r, j) + (r.lleva ? -220 : 0) + (r.z > 80 ? 260 : 0) + (c.presa === r.id ? 160 : 0) + Math.random() * 260 * (1.3 - (c.habil || 0))]), ...J.cuerdas.map((q) => [q, dist(q, j) - 260 + (c.habil || 0) * 420])].sort((a, b) => a[1] - b[1]); p = L[0] && L[0][0]; c.presa = p ? p.id : null; c.ti = 0; }
    if (!p) return mandos(0, 0, j.giro); const d = dist(p, j), a = Math.atan2(p.y - j.y, p.x - j.x), reac = (c.habil || 0); c.ti = (c.ti || 0) - dt;
    const libre = comp.rayoMapa(J.mapaG, j.x, j.y, 30, { x: Math.cos(a), y: Math.sin(a), z: 0 }, d) >= d - 30; let x, y, b = false;
    if (libre) { this.GG.parar(c); x = Math.cos(a); y = Math.sin(a); } else { if (c.ti <= 0) { c.ti = 0.6; this.GG.ir(j, c, p.x, p.y, 0); } const s = this.GG.seguir(j, c, dt); x = s.dx; y = s.dy; if (!x && !y) { x = Math.cos(a + 1.2) * 0.7; y = Math.sin(a + 1.2) * 0.7; } } void b;
    const cerca = rs.filter((r) => dist(r, j) < 420).length, e = mandos(x * (0.8 + reac * 0.18), y * (0.8 + reac * 0.18), a, { a: d < 175 && Math.random() < 0.05 + reac * 0.1, c: !j.cdC && cerca >= Math.min(2, rs.length) && Math.random() < 0.02 + reac * 0.02, d: libre && d > 230 && d < 520 && Math.random() < 0.008 + reac * 0.02 }); return e;
  }
};
