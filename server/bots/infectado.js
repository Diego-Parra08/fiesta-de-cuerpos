// Bot del INFECTADO: el zombi va por el camino más corto; el civil huye y cierra puertas
const { mandos } = require('../nav');
module.exports = class {
  constructor(J) { this.J = J; }
  // distancias (en casillas) desde una lista de casillas a todas las demás
  mapaD(desde) {
    const m = this.J.mapa, C = m.cols, F = m.filas, D = new Int16Array(C * F).fill(999), cola = []; for (const [c, f] of desde) { D[f * C + c] = 0; cola.push([c, f]); }
    const cerrado = this.J.muros.filter((w) => w.cerrado);
    for (let k = 0; k < cola.length; k++) { const [c, f] = cola[k], d = D[f * C + c]; for (const [dc, df] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = c + dc, b = f + df; if (a < 0 || b < 0 || a >= C || b >= F || D[b * C + a] !== 999) continue; const pared = dc === 1 ? this.P[c][f] & 1 : dc === -1 ? this.P[a][f] & 1 : df === 1 ? this.P[c][f] & 2 : this.P[c][b] & 2; if (pared) continue; const mx = (c + a + 1) / 2 * m.celda, my = (f + b + 1) / 2 * m.celda; if (cerrado.some((w) => Math.abs(w.x - mx) < 40 && Math.abs(w.y - my) < 40)) continue; D[b * C + a] = d + 1; cola.push([a, b]); } }
    return D;
  }
  antes(dt) {
    const J = this.J, m = J.mapa; if (this.m !== m) { this.m = m; this.P = m.P; this.t = 0; } this.t = (this.t || 0) - dt; if (this.t > 0) return; this.t = 0.3;
    const cel = (j) => [Math.max(0, Math.min(m.cols - 1, Math.floor(j.cuerpo.position.x / m.celda))), Math.max(0, Math.min(m.filas - 1, Math.floor(j.cuerpo.position.y / m.celda)))], l = [...J.jugadores.values()];
    const H = l.filter((j) => !j.inf), Z = l.filter((j) => j.inf); this.dH = H.length ? this.mapaD(H.map(cel)) : null; this.dZ = Z.length ? this.mapaD(Z.map(cel)) : null;
  }
  pensar(j, c, dt) {
    const J = this.J, m = J.mapa; if (J.fase !== 'juego' || !this.P) return mandos(0, 0, 0);
    const C = m.cols, F = m.filas, S = m.celda, p = j.cuerpo.position, cc = Math.max(0, Math.min(C - 1, Math.floor(p.x / S))), cf = Math.max(0, Math.min(F - 1, Math.floor(p.y / S))), D = j.inf ? this.dH : this.dZ; if (!D) return mandos(0, 0, 0);
    // en cada casilla elige la vecina que más le conviene (y va a su centro)
    const llega = c.meta && Math.hypot((c.meta[0] + 0.5) * S - p.x, (c.meta[1] + 0.5) * S - p.y) < 24;
    if (!c.meta || llega || c.t <= 0) {
      c.t = 1.2; let mejor = [cc, cf], nota = -1e9;
      for (const [dc, df] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = cc + dc, b = cf + df; if (a < 0 || b < 0 || a >= C || b >= F) continue; if ((dc === 1 && this.P[cc][cf] & 1) || (dc === -1 && this.P[a][cf] & 1) || (df === 1 && this.P[cc][cf] & 2) || (df === -1 && this.P[cc][b] & 2)) continue;
        const d = D[b * C + a]; let v = j.inf ? -d * 10 : Math.min(d, 10) * 10; if (!j.inf) { let sal = 0; if (!(this.P[a][b] & 1)) sal++; if (a > 0 && !(this.P[a - 1][b] & 1)) sal++; if (!(this.P[a][b] & 2)) sal++; if (b > 0 && !(this.P[a][b - 1] & 2)) sal++; v += sal * 5; if (c.antes && c.antes[0] === a && c.antes[1] === b) v -= 9; } v += Math.random() * (j.inf ? (d > 3 ? 26 - c.habil * 14 : 6) : 7);      // el zombi duda si no lo tiene cerca
        if (!dc && !df) v -= j.inf ? 50 : D[cf * C + cc] > 8 ? 0 : 14; if (v > nota) { nota = v; mejor = [a, b]; } }
      c.antes = c.meta && llega ? [cc, cf] : c.antes; c.meta = mejor;
    }
    let tx = (c.meta[0] + 0.5) * S, ty = (c.meta[1] + 0.5) * S, a = false;
    if (j.inf) { let o = null, dm = S * 1.1; for (const q of J.humanos()) { const d = Math.hypot(q.cuerpo.position.x - p.x, q.cuerpo.position.y - p.y); if (d < dm) { dm = d; o = q; } } if (o && this.dH[cf * C + cc] <= 1) { tx = o.cuerpo.position.x; ty = o.cuerpo.position.y; a = dm < 120 && Math.random() < 0.05 * c.habil + 0.01; } const pu = J.puertaCerca(j, 105); if (pu && pu.estado === 1) a = Math.random() < 0.2; }
    else { const pu = J.puertaCerca(j, 95), d = D[cf * C + cc]; if (pu && !j.puerta) { if (pu.estado === 1 && d > 1) a = Math.random() < 0.08; else if (pu.estado === 0 && d <= 3 && Math.hypot(pu.x - p.x, pu.y - p.y) > 58) a = Math.random() < 0.1; } }
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); const calma = j.inf ? (D[cf * C + cc] > 2 ? 0.72 : 0.84 + c.habil * 0.1) : D[cf * C + cc] > 8 ? 0.6 : 1; return d < 12 ? mandos(0, 0, 0, { a }) : mandos(dx / d * calma, dy / d * calma, 0, { a });
  }
};
