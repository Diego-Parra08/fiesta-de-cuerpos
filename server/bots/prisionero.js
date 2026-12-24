// Bot del BALÓN PRISIONERO: coge balones, busca ángulo, tira con más o menos puntería, esquiva y a veces atrapa
const { Guia, mandos } = require('../nav');
const { bandera: comp } = require('../compartido');
module.exports = class {
  constructor(J) { this.J = J; this.G = new Guia(J.mapa); }
  ve(j, q) { const dx = q.x - j.x, dy = q.y - j.y, dz = q.z + 42 - j.z - 58, l = Math.hypot(dx, dy, dz) || 1; return comp.rayoMapa(this.J.mapa, j.x, j.y, j.z + 58, { x: dx / l, y: dy / l, z: dz / l }, l) >= l - 26; }
  anda(j, c, x, y, dt, r, mas = {}) { const [a, b] = j.zona, tx = Math.max(a + 6, Math.min(b - 6, x)); if (c.t <= 0) { c.t = 0.35; this.G.ir(j, c, tx, y, 0); } let s = this.G.seguir(j, c, dt); if (!c.camino) { const d = Math.hypot(tx - j.x, y - j.y) || 1; s = { dx: (tx - j.x) / d, dy: (y - j.y) / d, salta: Math.random() < 0.02 }; } return mandos(s.dx, s.dy, r, { b: s.salta, ...mas }); }
  pensar(j, c, dt) {
    const J = this.J, M = J.mapa; if (j.punteria === undefined) j.punteria = 0.25 + c.habil * 0.45; if (J.fase !== 'juego' || j.ko) return mandos(0, 0, j.giro);
    const riv = J.libres(j.equipo === 'azul' ? 'rojo' : 'azul').filter((q) => !q.ko); let o = null, m = 1e9; for (const q of riv) { const d = Math.hypot(q.x - j.x, q.y - j.y) + (c.obj === q.id ? -120 : 0) + (q.inv > 0 ? 300 : 0); if (d < m) { m = d; o = q; } } if (o) c.obj = o.id;
    const mira = (q, e = 0) => { const dx = q.x - j.x, dy = q.y - j.y, l = Math.hypot(dx, dy) || 1; return [Math.atan2(dy, dx) - Math.asin(Math.min(0.9, 24 / l)) + e, Math.atan2(q.z + 42 - j.z - 78, l)]; };
    // ---------- peligro: un balón rival viene hacia mí ----------
    let pel = null; for (const b of J.balones) { if (b.est !== 'vuelo' || b.eq === j.equipo || j.preso) continue; const v = Math.hypot(b.vx, b.vy) || 1, dx = j.x - b.x, dy = j.y - b.y, t = (dx * b.vx + dy * b.vy) / (v * v); if (t < 0 || t > 0.75) continue; const lado = (dx * b.vy - dy * b.vx) / v; if (Math.abs(lado) < 62) { pel = { b, t, lado, v }; break; } }
    if (pel) {
      if (c.dec !== pel.b.id) { c.dec = pel.b.id; const r = Math.random(); c.hace = !j.balon && pel.b.tipo !== 'fuego' && pel.b.tipo !== 'bomba' && r < 0.16 + c.habil * 0.3 ? 'atrapa' : r < 0.36 + c.habil * 0.4 ? 'esquiva' : r < 0.62 ? 'salta' : 'nada'; }
      const [g, p] = mira(pel.b), s = Math.sign(pel.lado) || 1, ex = pel.b.vy / pel.v * s, ey = -pel.b.vx / pel.v * s;
      if (c.hace === 'atrapa') return mandos(0, 0, g, { p, a: pel.t < 0.32 }); if (c.hace === 'esquiva') return mandos(ex, ey, j.giro, { p, c: pel.t < 0.5 }); if (c.hace === 'salta') return mandos(ex * 0.6, ey * 0.6, j.giro, { b: pel.t < 0.42 }); return mandos(ex * 0.35, ey * 0.35, j.giro);
    }
    // ---------- con balón: buscar tiro ----------
    if (j.balon) {
      if (!o) return mandos(0, 0, j.giro); if (!c.quiero) { c.quiero = 0.35 + Math.random() * 0.6; c.err = (Math.random() - 0.5) * (0.3 - c.habil * 0.2); c.lado = Math.random() < 0.5 ? 1 : -1; } const [g, p] = mira(o, c.err), veo = j.canon === 'mortero' || this.ve(j, o), d = Math.hypot(o.x - j.x, o.y - j.y);
      const listo = j.carga >= c.quiero && veo && d < 1500, a = !listo || j.sinSoltar; if (listo) c.quiero = 0; const lat = Math.sin(J.tiempo * 1.7 + c.habil * 9) * 0.7;
      if (veo || j.preso) return mandos(-Math.sin(g) * lat + Math.cos(g) * (d > 700 ? 0.6 : d < 300 ? -0.5 : 0), Math.cos(g) * lat + Math.sin(g) * (d > 700 ? 0.6 : d < 300 ? -0.5 : 0), g, { p, a: j.sinSoltar ? false : a });
      const e = this.anda(j, c, j.x + (o.x - j.x) * 0.4, o.y + c.lado * 120, dt, g, { p, a: j.tMano > 3 && !j.sinSoltar }); return e;
    }
    c.quiero = 0;
    // ---------- sin balón: a por uno, a por una ayuda o moverse ----------
    const [z0, z1] = j.zona; let b = null; m = 1e9; for (const q of J.balones) { if (q.est !== 'suelo' || q.x < z0 - 60 || q.x > z1 + 60) continue; const cerca = [...J.jugadores.values()].some((w) => w !== j && w.bot && w.equipo === j.equipo && !w.balon && w.preso === j.preso && Math.hypot(w.x - q.x, w.y - q.y) < Math.hypot(j.x - q.x, j.y - q.y)); const d = Math.hypot(q.x - j.x, q.y - j.y) + (cerca ? 260 : 0); if (d < m) { m = d; b = q; } }
    const g = o ? mira(o)[0] : j.giro; if (b && m < 900) return this.anda(j, c, b.x, b.y, dt, g);
    const y = !j.preso && J.ayudas.find((q) => q.x > z0 && q.x < z1); if (y) return this.anda(j, c, y.x, y.y, dt, g);
    c.tv = (c.tv || 0) - dt; if (c.tv <= 0 || c.vx === undefined) { c.tv = 0.7 + Math.random(); const con = [...J.jugadores.values()].some((q) => q.equipo !== j.equipo && q.balon); c.vx = z0 + (z1 - z0) * (con && !j.preso ? (j.equipo === 'azul' ? Math.random() * 0.55 : 1 - Math.random() * 0.55) : Math.random()); c.vy = 90 + Math.random() * (M.alto - 180); }
    return this.anda(j, c, c.vx, c.vy, dt, g);
  }
};
