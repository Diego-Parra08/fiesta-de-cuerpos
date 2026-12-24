// ============================================================
//  server/torneo.js — TORNEO CON ELIMINATORIAS, en el modo que elija el admin
// ------------------------------------------------------------
//  · Modos sin equipos: en cada ronda juegan todos los que quedan y los
//    últimos quedan eliminados, hasta la FINAL de dos.
//  · Modos por equipos: cuatro equipos (o dos si sois pocos), semifinales y final.
//  Los eliminados ven la partida desde los ojos de otro (se puede cambiar).
//  Aquí solo está el cuadro; quien arranca las partidas es rooms.js.
// ============================================================
const { MODOS } = require('./modos');
const NO = new Set(['pruebas', 'nave', 'topo']);          // en estos no hay ganadores claros
const barajar = (l) => { const b = [...l]; for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; };
const NOMBRES = ['Los Tornados', 'Los Volcanes', 'Los Tiburones', 'Los Cactus'], COL = ['#ff5a5f', '#ffd23f', '#3ec1ff', '#7ae582'];
const pasan = (n) => (n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5);

const sePuede = (modo) => !NO.has(modo) && !!MODOS[modo];

class Torneo {
  /** ids = quién juega · porEquipos = el modo tiene dos equipos */
  constructor(modo, ids, porEquipos) {
    this.modo = modo; this.porEquipos = porEquipos; this.ronda = 0; this.fase = 'presenta'; this.historia = []; this.campeon = null; this.tSig = 0; this.timer = null; this.sorteo = false;
    if (porEquipos) {
      const l = barajar(ids), n = l.length >= 4 ? 4 : 2; this.eq = Array.from({ length: n }, (_, k) => ({ k, nombre: NOMBRES[k], color: COL[k], ids: l.filter((__, i) => i % n === k) }));
      this.partidos = n === 4 ? [{ a: 0, b: 1, t: 'Semifinal 1' }, { a: 2, b: 3, t: 'Semifinal 2' }, { a: null, b: null, t: 'FINAL' }] : [{ a: 0, b: 1, t: 'FINAL' }]; this.i = 0;
    } else { this.vivos = barajar(ids); this.fuera = []; }
  }
  titulo() { if (this.porEquipos) return this.partidos[this.i]?.t || 'FINAL'; const n = this.vivos.length; return n <= 2 ? 'FINAL' : n <= 4 ? 'Semifinal' : n <= 6 ? 'Cuartos de final' : 'Primera ronda'; }
  // los que juegan ahora, con su equipo (0 o 1) si hace falta
  juegan() { if (!this.porEquipos) return this.vivos.map((id) => ({ id, lado: null })); const p = this.partidos[this.i]; return [...this.eq[p.a].ids.map((id) => ({ id, lado: 0 })), ...this.eq[p.b].ids.map((id) => ({ id, lado: 1 }))]; }
  quitar(id) { if (this.porEquipos) for (const e of this.eq) e.ids = e.ids.filter((q) => q !== id); else { this.vivos = this.vivos.filter((q) => q !== id); this.fuera = this.fuera.filter((q) => q.id !== id); } }
  /** ranking del modo: [[ids del 1º], [2º], …]. lados = id -> 0/1 */
  apuntar(ranking, lados) {
    const rk = (ranking || []).map((g) => barajar(g)); this.sorteo = false;
    if (this.porEquipos) {
      const p = this.partidos[this.i]; let g = -1; if (rk.length > 1) { const c = [0, 0]; for (const id of rk[0]) if (lados.get(id) !== undefined) c[lados.get(id)]++; if (c[0] !== c[1]) g = c[0] > c[1] ? 0 : 1; }
      if (g < 0) { g = Math.random() < 0.5 ? 0 : 1; this.sorteo = true; }
      p.gana = g === 0 ? p.a : p.b; this.historia.push({ t: p.t, gana: p.gana, pierde: g === 0 ? p.b : p.a, sorteo: this.sorteo });
      if (this.i === this.partidos.length - 1) { this.campeon = this.eq[p.gana].ids; return; }
      const f = this.partidos[this.partidos.length - 1]; if (this.i === 0) f.a = p.gana; else f.b = p.gana; this.i++; this.ronda++; return;
    }
    const orden = rk.flat().filter((id) => this.vivos.includes(id)); for (const id of barajar(this.vivos)) if (!orden.includes(id)) orden.push(id);
    const k = pasan(this.vivos.length), g0 = rk.findIndex((g) => g.includes(orden[k - 1])), g1 = rk.findIndex((g) => g.includes(orden[k])); this.sorteo = g0 >= 0 && g0 === g1;
    const t = this.titulo(), caen = orden.slice(k); this.historia.push({ t, pasan: orden.slice(0, k), caen, sorteo: this.sorteo }); this.fuera.unshift(...caen.map((id) => ({ id, t }))); this.vivos = orden.slice(0, k); this.ronda++;
    if (this.vivos.length <= 1) this.campeon = [...this.vivos];
  }
  publico(nombre) {
    const falta = this.tSig && (this.fase === 'presenta' || this.fase === 'entre') ? Math.max(0, this.tSig - Date.now()) : null;
    return { modo: this.modo, porEquipos: this.porEquipos, fase: this.fase, ronda: this.ronda, titulo: this.campeon ? '' : this.titulo(), falta, campeon: this.campeon, sorteo: this.sorteo, historia: this.historia,
      vivos: this.vivos || null, fuera: (this.fuera || []).map((q) => q.id), eq: this.eq ? this.eq.map((e) => ({ ...e, nombres: e.ids.map(nombre) })) : null, partidos: this.partidos || null, i: this.i };
  }
}
module.exports = { Torneo, sePuede };
