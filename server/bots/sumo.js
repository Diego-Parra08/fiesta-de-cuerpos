// Bot del SUMO: va a por el que está más cerca del borde, carga, embiste y no se tira solo
const { sumo } = require('../compartido');
const { mandos } = require('../nav');
const { sobrePlataforma } = sumo;

module.exports = class {
  constructor(J) { this.J = J; }
  // ¿se puede andar hacia (dx, dy)? Si no, prueba girando poco a poco
  segura(x, y, dx, dy, lejos) { const pl = this.J.pl; for (const g of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) { const c = Math.cos(g), s = Math.sin(g), a = dx * c - dy * s, b = dx * s + dy * c; if (sobrePlataforma(pl, x + a * lejos, y + b * lejos, -6) && sobrePlataforma(pl, x + a * lejos * 0.5, y + b * lejos * 0.5, -6)) return [a, b, g]; } return null; }
  pensar(j, c, dt) {
    const J = this.J, pl = J.pl;
    if (j.fuera) {       // nube: se pone encima de alguien y suelta el plátano
      const v = J.vivos(); if (!v.length) return mandos(0, 0, 0); const o = v[Math.floor(j.id.charCodeAt(0) + J.reloj / 7) % v.length], dx = o.x - j.nube.x, dy = o.y - 20 - j.nube.y, d = Math.hypot(dx, dy) || 1;
      return mandos(d > 20 ? dx / d : 0, d > 20 ? dy / d : 0, 0, { c: d < 50 && Math.random() < 0.05 });
    }
    if (J.fase !== 'juego') return mandos(0, 0, 0);
    const x = j.x, y = j.y, cx = J.CX - x, cy = J.CY - y, dc = Math.hypot(cx, cy) || 1;
    // ¿a por quién? cerca de mí y cerca del borde
    if (c.t <= 0 || !c.obj) { c.t = 0.4 + Math.random() * 0.5; let m = 1e9; c.obj = null; for (const o of J.vivos()) { if (o === j) continue; const d = Math.hypot(o.x - x, o.y - y) - Math.hypot(o.x - J.CX, o.y - J.CY) * 0.5 + Math.random() * 90; if (d < m) { m = d; c.obj = o.id; } } }
    const o = J.jugadores.get(c.obj), hueco = pl.tipo === 'donut' || pl.tipo === 'agujeros' || pl.tipo === 'trozos'; let dx = cx / dc, dy = cy / dc, a = false, b = false;
    if (o && !o.fuera) {
      const ox = o.x + o.vx * 6 - x, oy = o.y + o.vy * 6 - y, d = Math.hypot(ox, oy) || 1; dx = ox / d; dy = oy / d;
      c.carga = c.carga || 0;
      const meta = c.meta || (c.meta = 0.25 + c.habil * Math.random() * 0.9), alcance = 95 + 190 * Math.min(1, j.carga), libre = !hueco || this.segura(x, y, dx, dy, Math.min(d, alcance)) !== null;
      // sigue cargando hasta tener la fuerza que quiere y al rival a tiro
      if (j.recargaEmb === 0 && d < 330) { a = !(j.carga >= meta && d < alcance && libre); if (!a) c.meta = null; if (j.carga >= 1 && d > alcance * 1.4 && Math.random() < 0.02) a = false; }
      // si me viene uno embistiendo, a veces salto
      if (o.empujon > 0 && d < 170 && Math.random() < 0.09 * c.habil) b = true;
      if (d < 130 && j.carga < 0.2 && Math.random() < 0.3) { const l = c.lado || (c.lado = Math.random() < 0.5 ? 1 : -1); dx -= dy * 0.7 * l; dy += dx * 0.7 * l; }
    }
    // una caja cerca y sin objeto: a por ella
    if (!j.objeto) { const k = J.cajas.find((q) => Math.hypot(q.x - x, q.y - y) < 190); if (k && !a) { const d = Math.hypot(k.x - x, k.y - y) || 1; dx = (k.x - x) / d; dy = (k.y - y) / d; } }
    // el borde: lo primero es no caerse
    const lim = pl.r * (pl.tipo === 'cuadrada' ? 0.86 : 0.8); if (pl.tipo !== 'donut' && dc > lim) { const k = Math.min(1, (dc - lim) / 50 + 0.35); dx = dx * (1 - k) + cx / dc * k * 1.4; dy = dy * (1 - k) + cy / dc * k * 1.4; if (dc > pl.r * 0.93) a = false; }
    let n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; const s = this.segura(x, y, dx, dy, 62); if (s) { dx = s[0]; dy = s[1]; } else { dx = cx / dc; dy = cy / dc; if (hueco && Math.random() < 0.1) b = true; }
    // la habilidad de su luchador, cuando le viene bien
    let d = false; if (!j.cdHab && !j.hab && o && !o.fuera && Math.random() < 0.05 + c.habil * 0.12) {
      const D = (q) => Math.hypot(q.x - x, q.y - y), v = J.vivos().filter((q) => q !== j), de = (alc, cono) => J.delante(j, alc, cono);
      d = j.luch === 'culazo' ? v.some((q) => D(q) < 165) && dc < pl.r * 0.9 : j.luch === 'rafaga' ? !!de(118, 0.3) : j.luch === 'roca' ? v.some((q) => D(q) < 190 && (q.carga > 0.15 || q.empujon > 0 || q.hab)) || (dc > pl.r * 0.72 && v.some((q) => D(q) < 170)) : j.luch === 'tifon' ? v.some((q) => D(q) < 135) : !!de(235, 0.8);
      if (d) a = false;
    }
    if (j.hab === 'zarpas') { const q = this.J.jugadores.get(j.habOtro); if (q) { let m = 1e9, r = [1, 0]; for (let k = 0; k < 12; k++) { const u = Math.cos(k * 0.5236), w = Math.sin(k * 0.5236); let l = 60; while (l < 460 && sobrePlataforma(pl, x + u * l, y + w * l, 0)) l += 40; l += 60 * (1 - c.habil) * Math.random(); if (l < m) { m = l; r = [u, w]; } } return mandos(r[0], r[1], 0); } }
    if (j.hab === 'tifon' && o && !o.fuera) { const q = Math.hypot(o.x - x, o.y - y) || 1; if (dc < pl.r * 0.82) return mandos((o.x - x) / q, (o.y - y) / q, 0); }
    let usa = false; if (j.objeto) { c.tObj = (c.tObj || 0) + dt; if (c.tObj > 0.8 && o && Math.hypot(o.x - x, o.y - y) < (j.objeto === 'iman' ? 300 : 210) && Math.random() < 0.08) { usa = true; c.tObj = 0; } }
    return mandos(dx, dy, 0, { a, b, c: usa, d });
  }
};
