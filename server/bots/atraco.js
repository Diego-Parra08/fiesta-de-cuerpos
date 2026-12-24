// Bot de EL GRAN ATRACO: de ladrón roba y vuelve a la furgoneta; de policía patrulla y dispara el taser
const { Guia, mandos, env } = require('../nav');
const { bandera: comp } = require('../compartido');
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), azar = (l) => l[Math.floor(Math.random() * l.length)], FURGO = { x: 300, y: 1200 };
module.exports = class {
  constructor(J) { this.J = J; this.eleg = new Map(); }
  // el sitio cambia en cada ronda: se vuelve a calcular por dónde se puede andar
  preparar() { const J = this.J; if (this.de === J.museo) return; this.de = J.museo; this.eleg.clear(); this.mapa = { ancho: J.museo.ancho, alto: J.museo.alto, cajas: J.mapa.cajas.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, t: 'pared', z0: 0, z1: 400 })) }; this.G = new Guia(this.mapa); }
  veo(a, b) { const d = dist(a, b) || 1; return comp.rayoMapa(this.mapa, a.x, a.y, 40, { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: 0 }, d) >= d - 20 && !this.J.humos.some((h) => { const k = ((h.x - a.x) * (b.x - a.x) + (h.y - a.y) * (b.y - a.y)) / (d * d); return k > 0 && k < 1 && Math.hypot(a.x + (b.x - a.x) * k - h.x, a.y + (b.y - a.y) * k - h.y) < h.r; }); }
  pensar(j, c, dt) {
    const J = this.J; this.preparar(); j.z = 0; if (j.suelo === undefined) j.suelo = 0; if (c.giro === undefined || c.ronda !== J.ronda) { c.ronda = J.ronda; c.giro = j.giro; c.meta = null; this.G.parar(c); c.pm = 0; }
    if (J.fase === 'plan' && !c.plan) { c.plan = J.ronda; if (j.rol === 'policia') { const s = azar(J.museo.salas); J.accion(j.id, { p: [s.x + (Math.random() - 0.5) * 200, s.y + (Math.random() - 0.5) * 200] }); } else for (const o of J.obras.filter((q) => Math.random() < 0.25).slice(0, 3)) J.accion(j.id, { p: [o.x, o.y] }); } if (J.fase !== 'plan') c.plan = 0;
    if (J.fase !== 'juego' || j.aturdido > 0) { c.meta = null; return mandos(0, 0, j.giro); } return j.rol === 'policia' ? this.poli(j, c, dt) : this.ladron(j, c, dt);
  }
  libre(x, y, m = 34) { return !this.mapa.cajas.some((r) => Math.abs(x - r.x) < r.w / 2 + m && Math.abs(y - r.y) < r.h / 2 + m); }
  // un sitio libre al lado de la obra, desde donde se alcanza
  sitio(o, j) { const pa = o.estado === 'sitio' && o.pared !== undefined && o.pared !== null ? o.pared : null, l = []; for (const R of [66, 84, 98]) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; if (pa !== null && Math.cos(a - pa) < 0.6) continue; const x = o.x + Math.cos(a) * R, y = o.y + Math.sin(a) * R; if (this.libre(x, y)) l.push([Math.hypot(x - j.x, y - j.y) + R * 2, x, y]); } l.sort((a, b) => a[0] - b[0]); return l[0] ? [l[0][1], l[0][2]] : null; }
  andar(j, c, dt, x, y, v = 1) { c.ti = (c.ti || 0) - dt; if (c.ti <= 0 || (this.G.llegando(c) && c.ti < 0.9)) { c.ti = 1.4 + Math.random() * 0.6; this.G.ir(j, c, x, y, 0); } const s = this.G.seguir(j, c, dt); return [s.dx * v, s.dy * v]; }
  gira(c, a, dt, v = 7) { const d = env(a - c.giro); c.giro = env(c.giro + Math.max(-v * dt, Math.min(v * dt, d))); return Math.abs(env(a - c.giro)); }
  ladron(j, c, dt) {
    const J = this.J, polis = [...J.jugadores.values()].filter((q) => q.rol === 'policia'), cerca = polis.map((p) => [dist(p, j), p]).sort((a, b) => a[0] - b[0])[0], hab = c.habil || 0.5; let b = false, k = false;
    if (cerca && cerca[0] < 620 && this.veo(cerca[1], j)) { if (cerca[0] < 420 && j.humos > 0 && Math.random() < 0.02 + hab * 0.05) b = true; else if (j.cdDisfraz === 0 && Math.random() < 0.02 + hab * 0.04) k = true; }
    const queda = J.ajustes.duracion - J.tiempo, lleno = j.lleva.length >= 3 || (j.lleva.length && (queda < 45 || (c.vuelve ?? 9) <= j.lleva.length));
    if (lleno) { const [dx, dy] = this.andar(j, c, dt, FURGO.x, FURGO.y); c.meta = null; if (dist(j, FURGO) < 150) c.vuelve = 1 + Math.floor(Math.random() * 3); this.gira(c, Math.atan2(dy, dx), dt); const p = this.puerta(j, dx, dy); return mandos(p ? 0 : dx, p ? 0 : dy, c.giro, { a: !!p, b, c: k }); }
    let o = c.meta && J.obras.find((q) => q.id === c.meta); c.tm = (c.tm || 0) - dt; if (o && (o.estado !== 'sitio' && o.estado !== 'suelo')) o = null;
    if (!o || c.tm <= 0) { if (o) c.mala = o.id; const l = J.obras.filter((q) => (q.estado === 'sitio' || q.estado === 'suelo') && q.id !== c.mala && ![...this.eleg].some(([id, v]) => id !== j.id && v === q.id)).map((q) => [dist(q, j) * (0.8 + Math.random() * 0.6) - Math.min(900, q.valor * 0.12), q]).sort((x, y) => x[0] - y[0]); o = null; c.sitio = null; for (const [, q] of l) { const z = this.sitio(q, j); if (z) { o = q; c.sitio = z; break; } } c.meta = o ? o.id : null; c.tm = 16; c.ti = 0; if (c.vuelve === undefined) c.vuelve = 1 + Math.floor(Math.random() * 3); this.eleg.set(j.id, c.meta); }
    if (!o) return mandos(0, 0, c.giro); const [tx, ty] = c.sitio || [o.x, o.y], d = Math.hypot(tx - j.x, ty - j.y); let [dx, dy] = this.andar(j, c, dt, tx, ty); if (this.G.llegando(c) && d < 260) { dx = (tx - j.x) / (d || 1); dy = (ty - j.y) / (d || 1); }
    const bien = J.obraCerca(j), p = !bien && this.puerta(j, dx, dy); this.gira(c, d < 130 ? Math.atan2(o.y - j.y, o.x - j.x) : Math.atan2(dy, dx), dt); c.tk = (c.tk || 0) + dt; const a = p ? true : bien && (bien.id === o.id || d < 60) ? Math.floor(c.tk * 5) % 2 === 0 : false; if (d < 40 && !bien) c.tm = Math.min(c.tm, 0.4);
    return mandos(p || (bien && bien.id === o.id && d < 60) ? 0 : dx * 0.95, p || (bien && bien.id === o.id && d < 60) ? 0 : dy * 0.95, c.giro, { a, b, c: k });
  }
  // ¿hay una puerta cerrada justo por donde quiero pasar?
  puerta(j, dx, dy) { const p = this.J.puertaCerca(j); if (!p) return null; const d = dist(p, j) || 1; return d < 105 && ((p.x - j.x) * dx + (p.y - j.y) * dy) / d > 0.35 ? p : null; }
  poli(j, c, dt) {
    const J = this.J, hab = c.habil || 0.5, L = [...J.jugadores.values()].filter((q) => q.rol === 'ladron' && q.aturdido <= 0 && !(q.x < 470 && Math.abs(q.y - 1200) < 360)); let o = null, md = 1000; for (const q of L) { const d = dist(q, j); if (d < md && (q.disfraz <= 0 || d < 150) && this.veo(j, q) && (d < 260 || Math.abs(env(Math.atan2(q.y - j.y, q.x - j.x) - c.giro)) < 1.4)) { md = d; o = q; } }
    if (j.camaras) return mandos(0, 0, c.giro, { c: Math.floor(J.tiempo * 4) % 2 === 0 }); if (!o) { c.reac = 0.55 + (1 - hab) * 0.8; }
    if (o) { c.ult = [o.x, o.y]; c.tu = 5; c.reac = Math.max(0, (c.reac ?? 0.5) - dt); const a = Math.atan2(o.y + o.vy * 5 - j.y, o.x + o.vx * 5 - j.x) + Math.sin(J.tiempo * 3 + j.x) * (0.1 - hab * 0.07), g = this.gira(c, a, dt, 4.5), libre = md > 120; let [dx, dy] = this.andar(j, c, dt, o.x, o.y); if (md < 330) { dx = Math.cos(a); dy = Math.sin(a); } c.esp = (c.esp || 0) - dt; const tira = c.esp <= 0 && j.cdTaser === 0 && c.reac <= 0 && g < 0.07 && md < 560 && Math.random() < 0.025 + hab * 0.05; if (tira) c.esp = 3.5 + (1 - hab) * 5; return mandos(libre ? dx : 0, libre ? dy : 0, c.giro, { a: tira }); }
    c.tu = (c.tu || 0) - dt; const rev = L.filter((q) => q.revelado > 0 || J.vistosCam.has(q.id)).sort((x, y) => dist(x, j) - dist(y, j))[0]; let m = rev ? [rev.x, rev.y] : c.tu > 0 && c.ult ? c.ult : null;
    if (!m) { if (!c.ronda2 || Math.hypot(c.ronda2[0] - j.x, c.ronda2[1] - j.y) < 90 || (c.pm -= dt) <= 0) { const e = J.obras.find((q) => q.estrella && q.estado !== 'vendida'), s = Math.random() < 0.3 && e ? e : azar(J.museo.salas); c.ronda2 = [s.x + (Math.random() - 0.5) * 260, s.y + (Math.random() - 0.5) * 260]; c.pm = 14; } m = c.ronda2; }
    if (m[0] < 640) m = [760, m[1]]; const [dx, dy] = this.andar(j, c, dt, m[0], m[1]), v = rev || c.tu > 0 ? 1 : 0.72; this.gira(c, dx || dy ? Math.atan2(dy, dx) + Math.sin(J.tiempo * 1.7) * 0.5 : c.giro + dt, dt, 5); return mandos(dx * v, dy * v, c.giro, { b: j.cdAlarma === 0 && Math.random() < 0.003 });
  }
};
