// Bot del FÚTBOL: uno va al balón, los demás se colocan, el portero guarda la portería
const LADOS = ['izquierda', 'centro', 'derecha'], lim = (v, a, b) => Math.max(a, Math.min(b, v));
const nada = () => ({ x: 0, y: 0, a: false, b: false, c: false, d: false, e: false, f: false, r: 0, p: 0 });

module.exports = class {
  constructor(J) { this.J = J; }
  antes() {      // ¿quién va al balón en cada equipo? el que antes llega (mejor si está por detrás)
    const J = this.J, b = J.balones[0].cuerpo.position; this.va = {};
    for (const eq of ['rojo', 'azul']) { const s = eq === 'rojo' ? 1 : -1; let m = 1e9; for (const j of J.jugadores.values()) if (j.equipo === eq && !(j.esPortero && !J.enArea(b.x, b.y, eq)) && j.aturdido <= 0) { const p = j.cuerpo.position, d = Math.hypot(b.x - p.x, b.y - p.y) + ((b.x - p.x) * s < 0 ? 110 : 0); if (d < m) { m = d; this.va[eq] = j.id; } } }
  }
  pensar(j, c, dt) {
    const J = this.J, e = nada(), W = J.mapa.ancho, H = J.mapa.alto, B = J.balones[0], b = B.cuerpo.position, bv = B.cuerpo.velocity, p = j.cuerpo.position, s = j.equipo === 'rojo' ? 1 : -1, golX = s > 0 ? W : 0, miaX = s > 0 ? 0 : W, cy = H / 2;
    const q = J.cine; if (q && q.tipo === 'penalti' && q.etapa === 'elegir') { c.tPen = (c.tPen || 0) + dt; if (c.tPen > 1 + c.habil * 2 && (q.tirador === j.id || q.portero === j.id)) { J.accion(j.id, { tipo: 'penalti', lado: LADOS[Math.floor(Math.random() * 3)] }); c.tPen = -9; } return e; } c.tPen = 0;
    if (J.fase !== 'juego') return e;
    const ir = (x, y, k = 1) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d > 14) { e.x = dx / d * k; e.y = dy / d * k; } return d; };
    const db = Math.hypot(b.x - p.x, b.y - p.y), tengo = J.sujeto && J.sujeto.j === j, R = 30 + B.radio, gm = s > 0 ? J.porterias.der : J.porterias.izq;
    // el portero con el balón en las manos: mira a un compañero libre (o hacia delante) y saca
    if (tengo) { c.tSaca = (c.tSaca || 0) + dt; e.x = s; e.y = Math.sin(j.id.charCodeAt(1)) * 0.6; e.a = c.tSaca > 0.7 && c.tSaca < 1.25; if (c.tSaca > 1.6) c.tSaca = 0; return e; } c.tSaca = 0;
    const voy = this.va[j.equipo] === j.id;
    if (j.esPortero && !voy) { const x = miaX + s * 62, k = lim((b.x - miaX) * s / W, 0.1, 1); ir(x + s * k * 40, cy + lim((b.y + bv.y * 8 - cy) * 0.75, -gm * 0.95, gm * 0.95)); }
    else if (voy) {
      // colocarse detrás del balón (entre él y mi portería) y llevárselo hacia la suya
      const tx = golX, ty = cy + (c.palo ?? (c.palo = (Math.random() - 0.5) * gm * 1.1)), fx = b.x + bv.x * 7, fy = b.y + bv.y * 7; let gx = tx - fx, gy = ty - fy; const dg = Math.hypot(gx, gy) || 1; gx /= dg; gy /= dg;
      const det = ((p.x - fx) * gx + (p.y - fy) * gy), lado = (p.x - fx) * -gy + (p.y - fy) * gx;      // det < 0: estoy detrás
      if (det > -8 && db < 260) { const l = Math.sign(lado) || 1; ir(fx - gx * (R + 34) - gy * l * (R + 26), fy - gy * (R + 34) + gx * l * (R + 26)); }      // rodearlo sin empujarlo hacia mi portería
      else if (Math.abs(lado) > 26) ir(fx - gx * (R + 10), fy - gy * (R + 10));
      else ir(fx + gx * 30, fy + gy * 30);
      // chutar: cargar cuando se está llegando y soltar con el balón a tiro
      const cerca = db < R + 26, bien = det < 0 && Math.abs(lado) < 34;
      if (j.cargando || (bien && db < R + 120 && (dg < W * 0.5 || Math.random() < 0.02))) { e.a = true; const quiero = dg < W * 0.28 ? 0.35 : 0.75; if (cerca && bien && j.carga > quiero * (0.6 + c.habil * 0.4)) { e.a = false; c.palo = null; } if (j.carga >= 1 && !cerca && Math.random() < 0.03) e.a = false; }
      if (e.a === false && j.cargando) { e.x = gx; e.y = gy; }
    } else {
      // sin balón: unos de apoyo por delante, otros entre el balón y la portería
      const comp = [...J.jugadores.values()].filter((o) => o.equipo === j.equipo && !o.esPortero && o.id !== this.va[j.equipo]), k = Math.max(0, comp.indexOf(j)), nuestro = J.equipoConBalon() === j.equipo, banda = (k % 2 ? 1 : -1) * (0.24 + 0.06 * k);
      const x = nuestro ? lim(b.x + s * W * (0.16 + 0.05 * k), W * 0.08, W * 0.92) : lim(b.x - s * W * (0.13 + 0.05 * k), W * 0.08, W * 0.92); ir(x, cy + (nuestro ? banda * H : (b.y - cy) * 0.6 + banda * H * 0.35), 0.95);
    }
    // cajas, poderes, objetos y golpes: de vez en cuando
    if (!j.objeto && !voy && !j.esPortero) { const k = J.cajas.find((z) => Math.hypot(z.x - p.x, z.y - p.y) < 260); if (k) ir(k.x, k.y); }
    const riv = J.rivalMasCercano(j, 300), dr = riv ? Math.hypot(riv.cuerpo.position.x - p.x, riv.cuerpo.position.y - p.y) : 1e9;
    if (j.recargaPoder === 0) { const P = j.personaje, si = P === 'canon' ? j.cargando : P === 'hielo' ? riv && J.equipoConBalon() !== j.equipo : P === 'iman' ? db < 230 && db > 70 : P === 'rayo' ? voy && db > 200 : P === 'muro' ? (b.x - miaX) * s < W * 0.35 && (p.x - miaX) * s < (b.x - miaX) * s : voy && dr < 130; e.b = !!si && Math.random() < 0.05; }
    if (j.objeto) e.f = Math.random() < 0.012;
    if (dr < 90 && j.recargaPunch === 0) e.e = Math.random() < 0.004 + 0.006 * c.habil;
    if (j.recargaSegada === 0) e.d = Math.random() < 0.0003;
    if (Math.random() < 0.0015) e.c = true;
    // atascado con algo del campo: se aparta de lado
    c.tq = (c.tq || 0) + dt; if (c.tq > 0.7) { c.tq = 0; c.lat = Math.hypot(p.x - (c.qx ?? -999), p.y - (c.qy ?? -999)) < 16 && Math.hypot(e.x, e.y) > 0.5 ? (Math.random() < 0.5 ? 1 : -1) : 0; c.qx = p.x; c.qy = p.y; }
    if (c.lat) { const x = e.x; e.x = e.x * 0.3 - e.y * c.lat; e.y = e.y * 0.3 + x * c.lat; }
    return e;
  }
};
