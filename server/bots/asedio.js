// Bot del ASEDIO: ayuda a construir, ataca (catapulta, ariete o martillo) y defiende con la ballesta
const { mandos } = require('../nav');
const { asedio: K, bandera: comp } = require('../compartido');
const { C, N, CATA } = K, IDX = (x, y) => (y + 1) * (N + 2) + x + 1, M = (N + 2) * (N + 2);
module.exports = class {
  constructor(J) { this.J = J; this.r = 0; }
  antes(dt) { this.r -= dt; }
  hacia(j, x, y, giro, mas = {}, v = 1) { const dx = x - j.x, dy = y - j.y, d = Math.hypot(dx, dy) || 1; return mandos(dx / d * v, dy / d * v, giro ?? Math.atan2(dy, dx), mas); }
  // el camino más corto hasta el rey, contando lo que cuesta romper cada bloque
  camino(e, dede) {
    const J = this.J, G = J.g[e], R = J.rey[e], D = new Float64Array(M).fill(1e9), P = new Int32Array(M).fill(-1), V = new Uint8Array(M), cost = (x, y) => { if (x < 0 || y < 0 || x >= N || y >= N) return 1; const b = G.get(K.clave(x, y, 0)); if (!b) return 1; return b.t === 'pinchos' ? 6 : b.t === 'brea' ? 3 : b.t === 'muelle' ? 40 : 1 + b.hp / 14; }; const fin = IDX(R.cx, R.cy); D[IDX(dede[0], dede[1])] = 0;
    for (let n = 0; n < M; n++) { let k = -1; for (let i = 0; i < M; i++) if (!V[i] && D[i] < 1e9 && (k < 0 || D[i] < D[k])) k = i; if (k < 0 || k === fin) break; V[k] = 1; const x = k % (N + 2) - 1, y = Math.floor(k / (N + 2)) - 1; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (a < -1 || b < -1 || a > N || b > N) continue; const q = IDX(a, b), d = D[k] + cost(a, b); if (d < D[q]) { D[q] = d; P[q] = k; } } }
    const l = []; for (let k = fin; k >= 0; k = P[k]) l.push([k % (N + 2) - 1, Math.floor(k / (N + 2)) - 1]); return l.reverse();
  }
  // en qué casilla estoy (contando un pasillo por fuera de la parcela)
  casilla(e, j) { const [x0, y0] = K.centro(e, 0, 0), s = e === 'azul' ? -1 : 1; return [Math.max(-1, Math.min(N, Math.round((j.x - x0) / C * s))), Math.max(-1, Math.min(N, Math.round((j.y - y0) / C)))]; }
  // elige lo suyo antes del asalto (y mientras espera a volver) y lo usa cuando toca
  cosas(j, c) {
    const J = this.J, pa = J.papel(j); if (J.fase === 'cuenta' || (J.fase === 'asalto' && j.mu)) { if (Math.random() < 0.02) { const l = K.comunesDe(pa).filter((o) => K.OBJETOS[o].precio <= j.mon); if (!j.raro) J.comprar(j, 'raro', K.rarosDe(pa)[Math.floor(Math.random() * 3)]); else if (c.asA !== J.asalto) { c.asA = J.asalto; const a = K.armasDe(pa); J.comprar(j, 'arma', Math.random() < 0.6 ? a[0] === 'espada' ? 'ballesta' : a[0] : a[Math.floor(Math.random() * a.length)]); } else if (l.length) J.comprar(j, 'compra', l[Math.floor(Math.random() * l.length)]); } return; }
    if (J.fase !== 'asalto' || Math.random() > 0.06) return; const riv = J.equipo(j.equipo === J.at ? J.de : J.at).filter((q) => !q.mu), cerca = (d) => riv.find((w) => Math.hypot(w.x - j.x, w.y - j.y) < d);
    if (j.raro && !j.cdR && !j.lleva && j.maq < 0) { const o = j.raro.o, q = o === 'lava' ? riv.find((w) => Math.hypot(w.x - j.x, w.y - j.y) < 135 && w.z < j.z + 30) : o === 'hielo' ? riv.find((w) => Math.hypot(w.x - j.x, w.y - j.y) < 520 && this.ve(j, w)) : o === 'muro' ? cerca(330) : null; let si = !!q && Math.random() < (o === 'lava' ? 1 : 0.12); if (q) { const dx = q.x - j.x, dy = q.y - j.y, l = Math.hypot(dx, dy) || 1; j.giro = Math.atan2(dy, dx) - (o === 'hielo' ? Math.asin(Math.min(0.9, 24 / l)) : 0); j.incl = Math.atan2(q.z + 30 - j.z - 78, l); } if (o === 'polvorin') si = !!c.pega; if (o === 'pertiga') si = !!c.pega && Math.random() < 0.25; if (o === 'gancho') { si = !!c.pega && Math.random() < 0.15; if (si) j.incl = 0.7; } if (si) return J.usar(j, 9); }
    j.inv.some((o, n) => { let si = false; if (o === 'pocion') si = j.vida < 55; else if (o === 'escudo') si = j.esd <= 0 && !!cerca(900); else if (o === 'fuego') si = !j.fue && (j.arma === 'arco' || j.arma === 'ballesta'); else if (o === 'ladrillos') si = j.rep < 3; else if (o === 'barril') si = !!c.pega; if (si) { J.usar(j, n); return true; } return false; });
  }
  pensar(j, c, dt) {
    const J = this.J; this.cosas(j, c); c.pega = false; if (j.mu || (J.fase !== 'construir' && J.fase !== 'asalto')) return mandos(0, 0, j.giro); if (j.hel) return mandos(0, 0, j.giro); if (J.fase === 'construir') return this.obrar(j, c, dt); return j.equipo === J.at ? this.atacar(j, c, dt) : this.defender(j, c, dt);
  }
  obrar(j, c, dt) { c.tp = (c.tp || 0) - dt; if (c.tp <= 0 || !c.px) { c.tp = 1.2 + Math.random() * 2; const [x, y] = K.centro(j.equipo, Math.random() < 0.6 ? Math.random() * 3 - 1.5 : Math.random() * 8, Math.random() * 8); c.px = x; c.py = y; } if (Math.hypot(c.px - j.x, c.py - j.y) < 40) { const [x, y] = K.centro(j.equipo, 5, 4); return mandos(0, 0, Math.atan2(y - j.y, x - j.x)); } return this.hacia(j, c.px, c.py, null, {}, 0.7); }

  // ---------- atacar ----------
  atacar(j, c, dt) {
    const J = this.J, e = J.de, mios = J.equipo(j.equipo), k = mios.indexOf(j), otroCata = J.catas.some((q) => q.de && !J.jugadores.get(q.de)?.bot);
    // el papel de cada uno: el primero a la catapulta, el segundo al ariete y los demás con el martillo
    if (c.as !== J.asalto) { c.as = J.asalto; c.papel = mios.length > 1 && k === 0 && !otroCata ? 'cata' : mios.length > 1 && k === 1 ? 'ari' : k === 4 ? 'cata' : 'martillo'; c.q = 0; }
    if (j.maq >= 0) {      // disparar: a la muralla o a lo que tapa al rey
      if (!c.q) { const R = J.rey[e], l = [...J.g[e].keys()].map(K.de).filter((q) => q.l < 3 && Math.abs(q.cy - R.cy) < 3), o = Math.random() < 0.35 ? { cx: R.cx, cy: R.cy } : l[Math.floor(Math.random() * l.length)] || { cx: R.cx, cy: R.cy }; const [x, y] = K.centro(e, o.cx, o.cy), er = 0.16 - c.habil * 0.1; c.g = Math.atan2(y - j.y, x - j.x) + (Math.random() - 0.5) * er * 0.6; c.q = Math.max(0.1, Math.min(0.98, ((Math.hypot(x - j.x, y - j.y) - 160) * (1 + (Math.random() - 0.5) * er) - CATA.MIN) / (CATA.MAX - CATA.MIN))); }
      const q = J.catas[j.maq]; if (q.cd > 0) return mandos(0, 0, c.g); if (j.carga >= c.q) { c.q = 0; return mandos(0, 0, c.g, { a: false }); } return mandos(0, 0, c.g, { a: true });
    }
    if (c.papel === 'cata' && !j.lleva) { const q = J.catas.find((r) => !r.de); if (q) { if (Math.hypot(q.x - j.x, q.y - j.y) < 95) return mandos(0, 0, j.giro, { c: Math.random() < 0.3 }); return this.hacia(j, q.x, q.y); } }
    if (c.papel === 'ari' && !j.lleva) { const q = J.arietes.find((r) => !r.de); if (q && Math.hypot(q.x - j.x, q.y - j.y) < 700) { if (Math.hypot(q.x - j.x, q.y - j.y) < 88) return mandos(0, 0, j.giro, { c: Math.random() < 0.3 }); return this.hacia(j, q.x, q.y); } }
    // alguien delante: a por él
    if (j.lleva !== 'ari') for (const q of J.equipo(e)) if (!q.mu && Math.abs(q.z - j.z) < 50 && Math.hypot(q.x - j.x, q.y - j.y) < 130) return this.hacia(j, q.x, q.y, null, { a: Math.random() < 0.3 }, Math.hypot(q.x - j.x, q.y - j.y) > 70 ? 1 : 0);
    if (j.arma === 'arco' && !j.lleva) { let o = null, m = 1000; for (const q of J.equipo(e)) { const d = Math.hypot(q.x - j.x, q.y - j.y); if (!q.mu && d < m && this.ve(j, q)) { m = d; o = q; } } if (o) { c.te2 = (c.te2 || 0) - dt; if (c.te2 <= 0) { c.te2 = 0.6; c.err = (Math.random() - 0.5) * (0.2 - c.habil * 0.12); } const dx = o.x - j.x, dy = o.y - j.y, l = Math.hypot(dx, dy) || 1, g = Math.atan2(dy, dx) - Math.asin(Math.min(0.9, 24 / l)) + (c.err || 0); return mandos(l > 620 ? dx / l : 0, l > 620 ? dy / l : Math.sin(J.tiempo * 1.3 + c.habil * 7) * 0.6, g, { p: Math.atan2(o.z + 42 - j.z - 78, l), a: j.cdA === 0 && Math.random() < 0.1 }); } }
    // hacia el rey
    c.tc = (c.tc || 0) - dt; const yo = this.casilla(e, j); if (c.tc <= 0 || !c.l) { c.tc = 0.6 + Math.random() * 0.4; c.l = this.camino(e, yo); }
    const R = J.rey[e], [rx, ry] = K.centro(e, R.cx, R.cy), dr = Math.hypot(rx - j.x, ry - j.y); if (R.l === 0 && dr < 84) return this.hacia(j, rx, ry, null, {}, dr > 60 ? 0.6 : 0);
    let i = c.l.findIndex((q) => q[0] === yo[0] && q[1] === yo[1]); if (i < 0) i = 0; const s = c.l[Math.min(i + 1, c.l.length - 1)], [x, y] = K.centro(e, s[0], s[1]), dentro = s[0] >= 0 && s[1] >= 0 && s[0] < N && s[1] < N; let l = dentro && J.solida(e, s[0], s[1], 0) ? 0 : -1; if (R.l > 0 && s[0] === R.cx && s[1] === R.cy) { l = Math.min(R.l - 1, 1); while (l > 0 && !J.solida(e, s[0], s[1], l)) l--; }
    if (l >= 0) { const g = Math.atan2(y - j.y, x - j.x), d = Math.hypot(x - j.x, y - j.y); c.pega = d < 100; if (d > 92) return this.hacia(j, x, y, g); return mandos(0, 0, g, { p: Math.atan2(l * C + 40 - j.z - 58, Math.max(20, d - 30)), a: j.lleva === 'ari' ? j.cdA === 0 && Math.random() < 0.3 : Math.random() < 0.25 }); }
    // atascado: un saltito
    c.te = (c.te || 0) + dt; let b = false; if (c.te > 1) { if (Math.hypot(j.x - (c.ax || 0), j.y - (c.ay || 0)) < 25) { b = true; c.l = null; } c.ax = j.x; c.ay = j.y; c.te = 0; } if (Math.hypot(x - j.x, y - j.y) < 14 && i + 1 < (c.l || []).length) c.tc = 0; return this.hacia(j, x + (Math.random() - 0.5) * 6, y + (Math.random() - 0.5) * 6, null, { b });
  }

  // ---------- defender ----------
  ve(j, q) { const dx = q.x - j.x, dy = q.y - j.y, dz = q.z + 42 - j.z - 56, l = Math.hypot(dx, dy, dz) || 1; return comp.rayoMapa(this.J.mapa, j.x, j.y, j.z + 56, { x: dx / l, y: dy / l, z: dz / l }, l) >= l - 26; }
  defender(j, c, dt) {
    const J = this.J, e = j.equipo, R = J.rey[e], [rx, ry] = K.centro(e, R.cx, R.cy); let o = null, m = 1700; for (const q of J.equipo(J.at)) { if (q.mu) continue; const d = Math.hypot(q.x - j.x, q.y - j.y); if (d < m && (d < 160 || this.ve(j, q))) { m = d; o = q; } }
    // tapa agujeros de vez en cuando
    c.tr = (c.tr || 4) - dt; if (c.tr <= 0 && j.rep > 0) { c.tr = 3 + Math.random() * 5; const l = J.plano[e].l.filter(([p, cx, cy, l2]) => (p === 'madera' || p === 'piedra') && l2 < 2 && !J.g[e].has(K.clave(cx, cy, l2)) && Math.hypot(...K.centro(e, cx, cy).map((v, k) => v - (k ? j.y : j.x))) < 380); if (l.length) { const [, x, y, l2] = l[Math.floor(Math.random() * l.length)]; J.accion(j.id, { t: 'pon', p: 'madera', x, y, l: l2 }); } }
    if (o) {
      const dx = o.x - j.x, dy = o.y - j.y, l = Math.hypot(dx, dy) || 1; c.te = (c.te || 0) - dt; if (c.te <= 0) { c.te = 0.5 + Math.random() * 0.7; c.err = (Math.random() - 0.5) * (0.27 - c.habil * 0.16); c.er2 = (Math.random() - 0.5) * 0.05; } const g = Math.atan2(dy, dx) - Math.asin(Math.min(0.9, 24 / l)) + (c.err || 0), p = Math.atan2(o.z + 42 - j.z - 78, l) + (c.er2 || 0);
      if (l < 120 && Math.abs(o.z - j.z) < 60) return this.hacia(j, o.x, o.y, g, { p, d: Math.random() < 0.08, a: Math.random() < 0.05 }); const es = j.arma === 'espada', anda = es ? 1 : 0; if (es && l < 100) return mandos(dx / l * 0.4, dy / l * 0.4, Math.atan2(dy, dx), { a: Math.random() < 0.3 }); return mandos(dx / l * anda, dy / l * anda, g, { p, a: !es && j.cdA === 0 && Math.random() < 0.05 + c.habil * 0.06, b: es && Math.random() < 0.02 });
    }
    // nadie a la vista: si está en el suelo, cerca del rey
    if (j.z < 10 && Math.hypot(rx - j.x, ry - j.y) > 260) return this.hacia(j, rx, ry, null, { b: Math.random() < 0.02 }, 0.8); return mandos(0, 0, (e === 'azul' ? 0 : Math.PI) + Math.sin(J.tiempo * 0.7 + c.habil * 9) * 0.6);
  }
};
