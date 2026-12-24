// Bot de EL TOPO: cocina lo que hace falta, sospecha, vota… y si le toca ser topo, sabotea cuando no lo miran
const { Guia, mandos } = require('../nav');
const { topo } = require('../compartido');
const { INGR, PLATOS, COCINA } = topo;
const FRASES = { culpa: ['Yo creo que ha sido {x}', 'He visto a {x} haciendo algo raro', '{x} estaba al lado, eh', 'Yo voto a {x}'], duda: ['Yo no he visto nada', 'Estaba cortando tomates, lo juro', 'Yo no he sido', '¿Quién estaba en los fogones?'] };
module.exports = class {
  constructor(J) { this.J = J; this.G = new Guia(J.mapa); }
  ir(j, c, e, dt) {      // andar hasta el borde de la estación
    const dx = e.x - j.x, dy = e.t === 'ventana' ? Math.sign(e.y - j.y) * Math.max(0, Math.abs(e.y - j.y) - 90) : e.y - j.y, d = Math.hypot(dx, dy); if (d < COCINA.ALC - 8) return null;
    if (c.pe !== e.id || c.t <= 0) { c.pe = e.id; c.t = 0.7; let m = null, md = 1e9; const M = this.G.M; for (let k = 0; k < M.n; k++) { const q = Math.hypot(M.X[k] - e.x, M.Y[k] - e.y); if (q < COCINA.ALC - 14 && M.Z[k] < 10) { const w = q * 0.3 + Math.hypot(M.X[k] - j.x, M.Y[k] - j.y); if (w < md) { md = w; m = k; } } } if (m !== null) this.G.ir(j, c, M.X[m], M.Y[m], 0); else this.G.ir(j, c, e.x, e.y, 0); }
    const s = this.G.seguir(j, c, dt); if (!s.dx && !s.dy) return [dx / (d || 1), dy / (d || 1), false]; return [s.dx, s.dy, s.salta];
  }
  // la tarea más útil ahora mismo -> [estación, acción]
  tarea(j, c) {
    const J = this.J, E = J.est, h = j.mano, D = (e) => Math.hypot(e.x - j.x, e.y - j.y), cerca = (l) => l.sort((a, b) => D(a) - D(b))[0], otros = [...J.jugadores.values()].filter((q) => q !== j && !q.ko);
    if (h) {
      if (h.plato) return [E.find((e) => e.t === 'ventana'), 'entregar']; const I = INGR[h.i];
      if (h.e === I.paso) { const m = cerca(E.filter((e) => e.t === 'mesa' && !e.mosca && PLATOS[e.rec].lleva.some((q, k) => q === h.i && !e.tiene[k]))); return m ? [m, 'poner'] : [E.find((e) => e.t === 'basura'), 'tirar']; }
      if (h.e === 0 && I.paso === 1) { const t = cerca(E.filter((e) => e.t === 'tabla' && !e.it)); return t ? [t, 'cortar'] : null; } if (h.e === 0 && I.paso === 2) { const f = cerca(E.filter((e) => e.t === 'fogon' && !e.it)); return f ? [f, 'freir'] : null; } return [E.find((e) => e.t === 'basura'), 'tirar'];
    }
    const libre = (e) => !otros.some((q) => q.bot && q.meta === e.id && Math.hypot(q.x - e.x, q.y - e.y) < D(e)); let l;
    if (!J.luz) { const u = E.find((e) => e.t === 'luz'); if (libre(u) && !j.topo) return [u, 'luz']; }
    l = E.filter((e) => e.t === 'mesa' && !e.mosca && J.lista(e) && libre(e)); if (l.length) return [cerca(l), 'plato']; l = E.filter((e) => e.t === 'mesa' && e.mosca && libre(e)); if (l.length) return [cerca(l), 'limpiar'];
    l = E.filter((e) => ((e.t === 'fogon' && e.it && e.it.e >= 2) || (e.t === 'tabla' && e.it)) && libre(e)); if (l.length) return [cerca(l), l[0].t === 'tabla' ? 'cortar' : 'recoger'];
    // qué falta que nadie esté preparando ya
    const falta = {}; for (const e of E) if (e.t === 'mesa') PLATOS[e.rec].lleva.forEach((q, k) => { if (!e.tiene[k]) falta[q] = (falta[q] || 0) + 1; }); for (const q of otros) if (q.mano && q.mano.i) falta[q.mano.i]--; else if (q.bot && q.meta !== undefined && E[q.meta]?.t === 'caja') falta[E[q.meta].ing]--; for (const e of E) if (e.it && (e.t === 'fogon' || e.t === 'tabla')) falta[e.it.i]--;
    l = E.filter((e) => e.t === 'caja' && !e.oculta && falta[e.ing] > 0); if (l.length) return [l[Math.floor(Math.random() * l.length)], 'coger']; return null;
  }
  pensar(j, c, dt) {
    const J = this.J; if (J.fase === 'reunion') return this.votar(j, c); c.vt = null; if (J.fase !== 'cocina' || j.ko) return mandos(0, 0, 0); if (j.fan && j.topo) return mandos(0, 0, 0); let sab = false;
    if (j.topo && !j.cdS) { const [s] = J.contextoTopo(j), mirones = J.activos().filter((q) => q !== j && !q.topo && Math.hypot(q.x - j.x, q.y - j.y) < 300).length; sab = Math.random() < (s === 'aceite' ? 0.0015 : mirones === 0 ? 0.08 : mirones === 1 ? 0.012 : 0.003); }
    // si ha visto algo muy raro, a la campana
    if (!j.topo && !j.fan && j.campanas > 0 && !J.cdCampana && !j.mano && J.tCocina > 20 && Object.values(j.sos || {}).some((v) => v > 0.85)) { const e = J.est.find((q) => q.t === 'campana'), v = this.ir(j, c, e, dt); j.meta = e.id; if (!v) return mandos(0, 0, 0, { a: Math.random() < 0.2 }); return mandos(v[0], v[1], 0, { b: v[2] }); }
    c.tt = (c.tt || 0) - dt; const h = j.mano ? j.mano.plato || j.mano.i + j.mano.e : ''; if (c.tt <= 0 || c.h !== h) { c.h = h; c.tt = 1.2 + Math.random(); c.ta = this.tarea(j, c); j.meta = c.ta ? c.ta[0].id : undefined; c.lento = 0.12 + (1 - c.habil) * 0.7 * Math.random(); }
    if (!c.ta) { if (this.G.llegando(c) || c.t <= 0) { c.t = 3; c.pe = null; this.G.ir(j, c, 120 + Math.random() * (J.mapa.ancho - 240), 120 + Math.random() * (J.mapa.alto - 240), 0); } const s = this.G.seguir(j, c, dt); return mandos(s.dx * 0.7, s.dy * 0.7, 0, { c: sab }); }
    const [e, ac] = c.ta, v = this.ir(j, c, e, dt); if (v) return mandos(v[0] * (0.8 + c.habil * 0.2), v[1] * (0.8 + c.habil * 0.2), 0, { b: v[2], c: sab });
    if (c.lento > 0) { c.lento -= dt; return mandos(0, 0, 0, { c: sab }); } const m = ac === 'cortar' || ac === 'limpiar' || ac === 'luz', [q, qe] = J.contexto(j); if (qe !== e || !q) { const d = Math.hypot(e.x - j.x, e.y - j.y) || 1; if (Math.random() < 0.02) c.tt = 0; return mandos((e.x - j.x) / d * 0.6, (e.y - j.y) / d * 0.6, 0, { a: false }); } if (m) { c.man = (c.man || 0) + dt; if (c.man > 3.5) { c.man = 0; return mandos(0, 0, 0); } return mandos(0, 0, 0, { a: c.man > 0.05 }); } c.man = 0; return mandos(0, 0, 0, { a: Math.random() < 0.15 });
  }
  votar(j, c) {
    const J = this.J; if (j.fan || j.voto !== null) return mandos(0, 0, 0); if (!c.vt) c.vt = 7 + Math.random() * 16; const S = j.sos || {}, v = J.activos().filter((q) => q !== j); let m = null, md = 0.28; for (const q of v) { let s = (S[q.id] || 0) + Math.random() * 0.12; if (j.topo) s = q.topo ? 0 : Math.random() * 0.6; if (s > md) { md = s; m = q; } }
    if (!j.dicho && J.tFase > c.vt * 0.45) { j.dicho = 1; const l = m && Math.random() < 0.8 ? FRASES.culpa : FRASES.duda; J.eventos.push({ t: 'dice', id: j.id, txt: l[Math.floor(Math.random() * l.length)].replace('{x}', m ? m.nombre : '') }); if (m) for (const q of v) if (q.bot) J.sospecha(q, m.id, 0.07); }
    if (J.tFase > c.vt) J.accion(j.id, { t: 'voto', v: m ? m.id : 'nadie' }); return mandos(0, 0, 0);
  }
};
