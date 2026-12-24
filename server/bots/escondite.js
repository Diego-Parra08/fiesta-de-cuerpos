// Bot del ESCONDITE: escondido, se pone al lado de un objeto y lo copia; buscando, patrulla, oye ruidos y sospecha
const { Guia, mandos } = require('../nav');
const { bandera: comp, escondite } = require('../compartido');
module.exports = class {
  constructor(J) { this.J = J; this.oido = []; }
  antes() { const J = this.J; if (this.m !== J.mapa) { this.m = J.mapa; this.G = new Guia(J.mapa); this.ob = J.mapa.cajas.filter((r) => r.ob); } for (const e of J.eventos) if ((e.t === 'ruido' || e.t === 'silbo') && !e.oido) { Object.defineProperty(e, 'oido', { value: 1, enumerable: false }); this.oido.push({ x: e.x, y: e.y, t: J.tiempo, id: e.id }); if (this.oido.length > 12) this.oido.shift(); } }
  ve(j, x, y, z) { const dx = x - j.x, dy = y - j.y, dz = z - j.z - 62, l = Math.hypot(dx, dy, dz) || 1; return comp.rayoMapa({ ...this.J.mapa, cajas: this.muros || (this.muros = this.J.mapa.cajas.filter((r) => !r.ob)) }, j.x, j.y, j.z + 62, { x: dx / l, y: dy / l, z: dz / l }, l) >= l - 20; }
  pensar(j, c, dt) {
    const J = this.J; if (c.m !== this.m) { c.m = this.m; c.sitio = null; c.sos = new Map(); this.muros = null; this.G.parar(c); } if (j.busca) return this.buscar(j, c, dt);
    if (J.fase !== 'esconder' && J.fase !== 'buscar') return mandos(0, 0, j.giro);
    // asustado: le han dado y se cambia de sitio
    if (j.hp < (c.hp ?? j.hp)) { c.susto = 3 + Math.random() * 2; c.sitio = null; } c.hp = j.hp; c.susto = Math.max(0, (c.susto || 0) - dt);
    if (!c.sitio) { for (let k = 0; k < 40 && !c.sitio; k++) { const o = this.ob[Math.floor(Math.random() * this.ob.length)], a = Math.random() * 6.28, x = o.x + Math.cos(a) * 74, y = o.y + Math.sin(a) * 74; if (c.susto > 0 && Math.hypot(x - j.x, y - j.y) < 350) continue; if (!require('../modos/base3d').cabe(J.mapa, x, y, 26) || J.escondidos().some((q) => q !== j && Math.hypot(q.x - x, q.y - y) < 130)) continue; c.sitio = { x, y, t: o.t }; } this.G.parar(c); c.t = 0; }
    if (!c.sitio) return mandos(0, 0, j.giro);
    const d = Math.hypot(c.sitio.x - j.x, c.sitio.y - j.y);
    if (j.ancla) { if (d > 60 || c.susto > 2.4) return mandos(0, 0, j.giro, { a: Math.random() < 0.3 }); return mandos(0, 0, j.giro, { d: J.fase === 'buscar' && Math.random() < 0.0006 }); }
    if (d < 26) { if (j.ob !== c.sitio.t && !j.tCambio && (J.fase === 'esconder' || j.cambios > 0)) return mandos(0, 0, j.giro, { c: Math.random() < 0.2 }); return mandos(0, 0, j.giro, { a: Math.random() < 0.15 }); }
    if (c.t <= 0) { c.t = 0.8; this.G.ir(j, c, c.sitio.x, c.sitio.y, 0); } const s = this.G.seguir(j, c, dt); if (!c.camino || d < 60) { return mandos((c.sitio.x - j.x) / (d || 1) * Math.min(1, d / 40 + 0.3), (c.sitio.y - j.y) / (d || 1) * Math.min(1, d / 40 + 0.3), j.giro); } return mandos(s.dx, s.dy, j.giro, { b: s.salta });
  }
  buscar(j, c, dt) {
    const J = this.J; if (J.fase !== 'buscar' || j.tFuera || j.pasa > 0) return mandos(0, 0, j.giro);
    // sospechas: lo que se mueve canta mucho; lo quieto, poco a poco y de cerca
    let o = null, m = 0; for (const q of J.escondidos()) { const d = Math.hypot(q.x - j.x, q.y - j.y); let s = c.sos.get(q.id) || 0; const mov = Math.hypot(q.vx, q.vy) > 0.5, frente = ((q.x - j.x) * Math.cos(j.giro) + (q.y - j.y) * Math.sin(j.giro)) / (d || 1) > 0.4; if (d < 620 && frente && this.ve(j, q.x, q.y, q.z + 25)) s += dt * (mov ? 1.6 : d < 300 ? 0.13 + c.habil * 0.15 : 0.02); else s = Math.max(0, s - dt * 0.05); c.sos.set(q.id, s); if (s > 1 && s > m) { m = s; o = q; } }
    if (o) { const dx = o.x - j.x, dy = o.y - j.y, d = Math.hypot(dx, dy) || 1, g = Math.atan2(dy, dx), e = (Math.random() - 0.5) * 0.05, p = Math.atan2(o.z + escondite.altoObj(o.ob) * 0.5 - j.z - 62, d), veo = this.ve(j, o.x, o.y, o.z + 25); if (veo && d < 520) { this.G.parar(c); c.espera = (c.espera || 0) + dt; return mandos(d > 260 ? dx / d : 0, d > 260 ? dy / d : 0, g + e, { p, a: c.espera > 0.35 && Math.random() < 0.55 }); } if (c.t <= 0) { c.t = 0.6; this.G.ir(j, c, o.x, o.y, o.z); } const s = this.G.seguir(j, c, dt); return mandos(s.dx, s.dy, s.dx || s.dy ? Math.atan2(s.dy, s.dx) : j.giro, { b: s.salta }); }
    c.espera = 0;
    // de vez en cuando le dispara a algo inocente
    if (c.fijo) { c.fijo.t -= dt; const dx = c.fijo.x - j.x, dy = c.fijo.y - j.y, d = Math.hypot(dx, dy) || 1; if (c.fijo.t < 0) { c.fijo = null; return mandos(0, 0, j.giro); } return mandos(0, 0, Math.atan2(dy, dx), { p: Math.atan2(20 - j.z - 62, d), a: c.fijo.t < 0.25 }); }
    if (Math.random() < 0.0016 && j.vida > 45) { const r = this.ob.find((q) => { const d = Math.hypot(q.x - j.x, q.y - j.y); return d < 320 && d > 80 && Math.random() < 0.3 && this.ve(j, q.x, q.y, 20); }); if (r) c.fijo = { x: r.x, y: r.y, t: 0.9 }; }
    // ha oído algo: va hacia allí y desconfía más
    const r = this.oido.filter((q) => J.tiempo - q.t < 0.2 && Math.hypot(q.x - j.x, q.y - j.y) < 620)[0]; if (r && Math.random() < 0.6) { c.meta = { x: r.x + (Math.random() - 0.5) * 120, y: r.y + (Math.random() - 0.5) * 120 }; c.t = 0; this.G.parar(c); c.sos.set(r.id, (c.sos.get(r.id) || 0) + 0.4 + c.habil * 0.4); }
    if (!c.meta || Math.hypot(c.meta.x - j.x, c.meta.y - j.y) < 90 || (c.tm = (c.tm || 0) - dt) < -14) { const q = this.ob[Math.floor(Math.random() * this.ob.length)]; c.meta = { x: q.x + (Math.random() - 0.5) * 160, y: q.y + (Math.random() - 0.5) * 160 }; c.tm = 0; this.G.parar(c); c.mira = 1.2; }
    if (c.mira > 0) { c.mira -= dt; return mandos(0, 0, j.giro + dt * 3.2, { c: !j.tEsc && Math.random() < 0.1 }); }
    if (c.t <= 0) { c.t = 1; this.G.ir(j, c, c.meta.x, c.meta.y, 0); } const s = this.G.seguir(j, c, dt), ob = s.dx || s.dy ? Math.atan2(s.dy, s.dx) : j.giro; let g = ob - j.giro; while (g > Math.PI) g -= 6.2832; while (g < -Math.PI) g += 6.2832; return mandos(s.dx * 0.85, s.dy * 0.85, j.giro + g * Math.min(1, dt * 6), { b: s.salta });
  }
};
