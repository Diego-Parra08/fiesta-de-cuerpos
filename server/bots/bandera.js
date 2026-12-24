// Bot de CAPTURA LA BANDERA: unos atacan, otros defienden; disparan con puntería de persona
const { bandera: comp } = require('../compartido');
const { Guia, mandos, env } = require('../nav');
const { BAN, FLECHA } = comp;
const DIST = { escopeta: 230, subfusil: 420, pistolas: 480, rifle: 650, minigun: 520, arco: 620, ballesta: 700, sniper: 1100 }, ARMAS_BOT = ['rifle', 'subfusil', 'escopeta', 'pistolas', 'arco', 'ballesta', 'rifle', 'minigun'];
const rival = (e) => (e === 'rojo' ? 'azul' : 'rojo');

module.exports = class {
  constructor(J) { this.J = J; this.guia = new Guia(J.mapa); }
  ve(j, o) { const J = this.J, dx = o.x - j.x, dy = o.y - j.y, dz = o.z + 46 - j.z - BAN.OJO, d = Math.hypot(dx, dy, dz) || 1; if (d > 1400 || (o.pot.invisible > 0 && d > 160) || (o.disfraz > 0 && d > 210)) return false; if (d > 460 && Math.abs(env(Math.atan2(dy, dx) - j.giro)) > 1.4) return false; return J.rayo(j.x, j.y, j.z + BAN.OJO, { x: dx / d, y: dy / d, z: dz / d }, d) >= d - 30; }
  pensar(j, c, dt) {
    const J = this.J, G = this.guia; if (c.giro === undefined) { c.giro = j.giro; c.incl = 0; c.lado = 1; J.accion(j.id, { t: 'arma', arma: ARMAS_BOT[Math.floor(Math.random() * ARMAS_BOT.length)] }); c.ataca = null; }
    if (j.muerto > 0) { c.camino = null; c.giro = j.equipo === 'rojo' ? 0 : Math.PI; c.pelea = null; return mandos(0, 0, c.giro); }
    const mia = J.banderas[j.equipo], suya = J.banderas[rival(j.equipo)], llevo = suya.estado === 'llevada' && suya.por === j.id, base = J.mapa.bases[j.equipo];
    // atacante o defensa: se reparte según el sitio en el equipo (1 de cada 3 defiende)
    if (c.ataca === null) { const comp2 = [...J.jugadores.values()].filter((o) => o.equipo === j.equipo); c.ataca = comp2.length < 2 || comp2.indexOf(j) % 3 !== 1; }
    if (c.t <= 0) {
      c.t = 0.28 + Math.random() * 0.2; let en = null, m = 1e9; for (const o of J.jugadores.values()) { if (o.equipo === j.equipo || o.muerto > 0 || o.proteccion > 0) continue; const d = Math.hypot(o.x - j.x, o.y - j.y) * (mia.por === o.id ? 0.4 : 1); if (d < m && this.ve(j, o)) { m = d; en = o; } }
      if (en) { if (c.pelea !== en.id) c.reac = 0.35 + (1 - c.habil) * 0.6; c.err = (Math.random() - 0.5) * (0.26 - c.habil * 0.13); c.errV = (Math.random() - 0.5) * 0.08; if (Math.random() < 0.3) c.lado *= -1; } c.pelea = en ? en.id : null; c.dist = m;
      let x, y, z = 0; if (llevo) { x = base.x; y = base.y; } else if (mia.estado === 'suelo') { x = mia.x; y = mia.y; z = mia.z; } else if (mia.estado === 'llevada' && !c.ataca) { const o = J.jugadores.get(mia.por); x = o ? o.x : base.x; y = o ? o.y : base.y; z = o ? o.z : 0; }
      else if (c.ataca) { if (suya.estado === 'llevada') { const o = J.jugadores.get(suya.por); if (o) { x = o.x + (Math.random() - 0.5) * 200; y = o.y + (Math.random() - 0.5) * 200; z = o.z; } } else { x = suya.x; y = suya.y; z = suya.z || 0; } }
      else if (!c.ronda || Math.hypot(c.ronda[0] - j.x, c.ronda[1] - j.y) < 70 || Math.random() < 0.05) { const a = Math.random() * 6.28, d = 140 + Math.random() * 380; c.ronda = [Math.max(80, Math.min(J.mapa.ancho - 80, base.x + Math.cos(a) * d)), Math.max(80, Math.min(J.mapa.alto - 80, base.y + Math.sin(a) * d))]; }
      if (x === undefined) [x, y] = c.ronda || [base.x, base.y]; G.ir(j, c, x, y, z);
    }
    const s = G.seguir(j, c, dt); let { dx, dy } = s, a = false, b = s.salta, r = false, incl = 0, giro = dx || dy ? Math.atan2(dy, dx) : c.giro; const o = c.pelea && J.jugadores.get(c.pelea), ar = J.arma(j), esp = J.conCuchillo(j); let camb = false;
    if (o && o.muerto <= 0) {
      const d = Math.hypot(o.x - j.x, o.y - j.y), t = ar.A.tensa ? d / 2100 : 0; giro = Math.atan2(o.y + o.vy * 60 * t - j.y, o.x + o.vx * 60 * t - j.x) + (c.err || 0); incl = Math.atan2(o.z + 42 - j.z - BAN.OJO + t * t * FLECHA.G * 0.5, d) + (c.errV || 0); c.reac = Math.max(0, (c.reac || 0) - dt); const mira = Math.abs(env(giro - c.giro)) < 0.1, seca = ar.m.c + ar.m.r <= 0;
      if ((d < 95 || seca) !== esp) { c.tc = (c.tc || 0) + dt; if (c.tc > 0.25) { camb = true; c.tc = 0; } } else c.tc = 0;
      if (esp) a = d < 100 && Math.random() < 0.15; else if (ar.A.tensa) a = mira && c.reac <= 0 && j.tension < 0.92; else if (ar.A.semi) { c.gat = (c.gat || 0) - dt; if (mira && c.reac <= 0 && c.gat <= 0) { a = true; c.gat = Math.max(0.2, 1.2 / ar.A.cadencia) + Math.random() * 0.25; } } else { c.raf = (c.raf || 0) - dt; if (c.raf < -0.5) c.raf = 0.45 + Math.random() * 0.4; a = mira && c.reac <= 0 && c.raf > 0; }
      if (!llevo && d < (DIST[ar.id] || 500) && !esp) { const l = giro + Math.PI / 2 * c.lado; dx = Math.cos(l) * 0.8; dy = Math.sin(l) * 0.8; if (d < 170) { dx -= Math.cos(giro) * 0.7; dy -= Math.sin(giro) * 0.7; } } else if (esp && d < 260) { dx = Math.cos(giro); dy = Math.sin(giro); }
      if (Math.random() < 0.006) b = true;
    } else { if (esp && ar.m.c + ar.m.r > 0) camb = Math.random() < 0.03; r = ar.m.c < ar.A.cargador * 0.5 && !esp && Math.floor(J.tiempo * 3) % 2 === 0; }
    if (j.esc) { giro = c.giro; }
    const dg = env(giro - c.giro), v = (o ? 5.5 : 7.5) * dt; c.giro = env(c.giro + Math.max(-v, Math.min(v, dg))); c.incl += (incl - c.incl) * Math.min(1, dt * 9);
    // la habilidad de su clase
    if (j.cdHab <= 0 && J.ajustes.clases !== false && Math.random() < 0.03 + c.habil * 0.04) {
      const d = o && o.muerto <= 0 ? Math.hypot(o.x - j.x, o.y - j.y) : 1e9, am = [...J.jugadores.values()].filter((q) => q.equipo === j.equipo && q.muerto <= 0 && q.vida < 65 && Math.hypot(q.x - j.x, q.y - j.y) < 250), eb = J.mapa.bases[rival(j.equipo)];
      if (j.clase === 'soldado' ? d > 190 && d < 520 : j.clase === 'medico' ? am.length : j.clase === 'ingeniero' ? d < 620 || (!c.ataca && Math.random() < 0.1) : c.ataca && !llevo && Math.hypot(eb.x - j.x, eb.y - j.y) < 1100) J.habilidad(j);
    }
    return { ...mandos(dx, dy, c.giro, { a, b, c: camb, e: r }), p: c.incl, tv: Date.now() };
  }
};
