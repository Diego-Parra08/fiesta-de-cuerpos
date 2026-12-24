// Bot de la CARRERA: compra algo en la tienda y sigue la pista por su línea
module.exports = class {
  constructor(J) { this.J = J; }
  pensar(j, c, dt) {
    const J = this.J, e = { x: 0, y: 0, a: false, b: false, c: false, d: false, e: false, r: 0, p: 0 };
    if (J.fase === 'tienda') {
      if (c.compra !== J.numCarrera) { c.compra = J.numCarrera; const v = ['kart', 'moto', 'camion', 'kart']; J.accion(j.id, { t: 'vehiculo', v: v[Math.floor(Math.random() * v.length)] }); for (const o of ['turbo', 'misil', 'escudo', 'aceite', 'turbo', 'iman'].sort(() => Math.random() - 0.5)) J.accion(j.id, { t: 'comprar', o }); if (Math.random() < 0.5 && J.ofertaEspecial.length) J.accion(j.id, { t: 'especial', e: J.ofertaEspecial[0] }); if (!j.listo) J.accion(j.id, { t: 'listo' }); }
      return e;
    }
    if (J.fase !== 'carrera' || !j.cuerpo || !J.L) return e;
    const L = J.L, n = L.length, p = j.cuerpo.position, v = Math.hypot(j.cuerpo.velocity.x, j.cuerpo.velocity.y);
    if (c.linea === undefined || Math.random() < 0.004) c.linea = (Math.random() - 0.5) * J.anchoPista * 0.55;
    // mira un poco por delante (más lejos si va rápido) y esquiva lo malo que haya en su línea
    const k = 4 + Math.round(v * 0.75), q = L[(j.idx + k) % n]; let l = c.linea;
    for (const z of [...J.pel.lava.map((w) => [w, w.r + 34]), ...J.aceites.map((w) => [w, w.r + 26])]) { const w = z[0], ax = w.x - p.x, ay = w.y - p.y, f = ax * Math.cos(j.ang) + ay * Math.sin(j.ang); if (f < 0 || f > 330) continue; const lw = (w.x - q.x) * q.nx + (w.y - q.y) * q.ny; if (Math.abs(lw - l) < z[1]) { const a = J.anchoPista / 2 - 45; l = lw > 0 ? lw - z[1] - 10 : lw + z[1] + 10; l = Math.max(-a, Math.min(a, l)); } }
    const dx = q.x + q.nx * l - p.x, dy = q.y + q.ny * l - p.y, d = Math.hypot(dx, dy) || 1, ritmo = 0.86 + c.habil * 0.16; e.x = dx / d * Math.min(1, ritmo); e.y = dy / d * Math.min(1, ritmo);
    c.quieto = v < 1.2 && j.trompo <= 0 && j.caido <= 0 ? (c.quieto || 0) + dt : 0; if (c.quieto > 1) { c.sal = 0.8; c.quieto = 0; } if (c.sal > 0) { c.sal -= dt; const h = L[(j.idx + 2) % n], a = Math.atan2(h.y - p.y, h.x - p.x); e.x = Math.cos(a); e.y = Math.sin(a); }
    c.tu = (c.tu ?? 4 + Math.random() * 5) - dt; if (c.tu <= 0 && v > 5) { c.tu = 4 + Math.random() * 7; const b = 'abcde'[Math.floor(Math.random() * Math.min(5, j.inv.length + 1))]; e[b] = true; }
    return e;
  }
};
