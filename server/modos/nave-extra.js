// ============================================================
//  server/modos/nave-extra.js — Jefes finales y mejoras de la nave
// ------------------------------------------------------------
//  JEFES (sale uno distinto cada vez):
//   nodriza    gira escupiendo balas y suelta kamikazes
//   ojo        apunta con un láser (se ve la línea) y dispara un rayo que
//              barre. Solo le duele de verdad cuando tiene el ojo abierto
//   fortaleza  tres escudos que giran: hay que colar los tiros por los huecos
//   gusano     serpentea por todo el sector y embiste; le duele en la cabeza
//  MEJORAS: entre oleadas, la tripulación vota una de tres. El villano
//  también elige la suya.
// ============================================================
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), nor = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const baraja = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
const JEFES = { nodriza: { nombre: 'LA NODRIZA', vida: 1, r: 115 }, ojo: { nombre: 'EL OJO', vida: 0.8, r: 100 }, fortaleza: { nombre: 'LA FORTALEZA', vida: 0.75, r: 95 }, gusano: { nombre: 'EL GUSANO ESTELAR', vida: 0.7, r: 78 } };
const MEJORAS = {
  canones: { ic: '🔫', nombre: 'Cañones dobles', desc: 'Cada disparo son dos' },
  cargador: { ic: '📦', nombre: 'Cargador grande', desc: '20 balas antes de recargar' },
  blindaje: { ic: '🛡️', nombre: 'Blindaje', desc: 'Los golpes quitan un 30 % menos' },
  nanobots: { ic: '🔧', nombre: 'Nanobots', desc: 'El casco se repara solo, poco a poco' },
  motor: { ic: '🚀', nombre: 'Motor de plasma', desc: 'La nave va un 25 % más rápida' },
  bateria: { ic: '🔋', nombre: 'Batería extra', desc: 'Los escudos gastan la mitad' },
  auto: { ic: '🤖', nombre: 'Torreta automática', desc: 'Dispara sola al más cercano' },
  iman: { ic: '🧲', nombre: 'Imán de cápsulas', desc: 'Las cápsulas vienen hacia la nave' },
  antena: { ic: '📡', nombre: 'Antena nueva', desc: 'El radar se sintoniza mejor y pregunta menos' },
};
const MEJORAS_V = {
  rabia: { ic: '⚡', nombre: 'Rabia', desc: 'Tu energía se recarga un 25 % más rápido' },
  barato: { ic: '💸', nombre: 'Rebajas', desc: 'Todas las cartas cuestan 1 menos' },
  duros: { ic: '🪖', nombre: 'Tropas duras', desc: 'Tus enemigos aguantan más' },
  bis: { ic: '☄️', nombre: 'Dos por uno', desc: 'Cada meteorito lleva otro detrás' },
};

const extraNave = {
  // ---------- jefes ----------
  tipoDeJefe() { if (!this.pilaJefes || !this.pilaJefes.length) this.pilaJefes = baraja(Object.keys(JEFES)); return this.pilaJefes.pop(); },
  prepararJefe(J) { J.tipo = this.tipoDeJefe(); const D = JEFES[J.tipo]; J.vida = J.vidaMax = Math.round(J.vidaMax * D.vida); J.nombre = D.nombre; J.fase = 0; J.tf = 0; J.ang = Math.PI / 2; if (J.tipo === 'gusano') { J.cola = Array.from({ length: 8 }, (_, k) => ({ x: J.x, y: J.y - k * 60 })); J.vx = 0; J.vy = 200; } return J; },
  radioJefe() { return JEFES[this.jefe.tipo]?.r || 110; },
  // devuelve true si ya lo ha movido (la nodriza sigue con lo suyo)
  moverJefe(J, dt, v, ANCHO, ALTO) {
    if (J.tipo === 'nodriza') return false; J.t += dt; J.golpeHace += dt; J.tf += dt; const n = this.naveMasCercana(J), lim = (o, m) => { o.x = Math.max(m, Math.min(ANCHO - m, o.x)); o.y = Math.max(m, Math.min(ALTO - m, o.y)); };
    if (J.tipo === 'ojo') {
      J.x = J.x0 + Math.sin(J.t * 0.28) * 520; J.y = J.y0 + Math.sin(J.t * 0.5) * 240; lim(J, 160); const a = n ? Math.atan2(n.y - J.y, n.x - J.x) : J.ang;
      if (J.fase === 0) { J.ang += Math.max(-dt * 2.4, Math.min(dt * 2.4, nor(a - J.ang))); J.recarga -= dt; if (J.recarga <= 0) { J.recarga = 1.5 / v; for (let k = -2; k <= 2; k++) this.disparar(J.x, J.y, a + k * 0.24, 270 * v, 'enemigo', 7, 9); } if (J.tf > 4.5) { J.fase = 1; J.tf = 0; this.eventos.push({ t: 'jefeCarga' }); } }
      else if (J.fase === 1) { J.ang += Math.max(-dt * 0.9, Math.min(dt * 0.9, nor(a - J.ang))); if (J.tf > 1.5) { J.fase = 2; J.tf = 0; J.giraL = nor(a - J.ang) >= 0 ? 1 : -1; this.eventos.push({ t: 'jefeRayo' }); } }
      else { J.ang += J.giraL * dt * 0.42 * v; for (const q of this.naves) { if (!q.viva) continue; const dx = q.x - J.x, dy = q.y - J.y, ade = dx * Math.cos(J.ang) + dy * Math.sin(J.ang), lat = Math.abs(-dx * Math.sin(J.ang) + dy * Math.cos(J.ang)); q.tRayo = Math.max(0, (q.tRayo || 0) - dt); if (ade > 0 && lat < 70 && q.tRayo === 0) { q.tRayo = 0.45; this.danar(q, 7, J.x, J.y, 'rayo'); } } if (J.tf > 2.4) { J.fase = 0; J.tf = 0; } }
    } else if (J.tipo === 'fortaleza') {
      J.giro += dt * 0.75 * v; J.x = J.x0 + Math.sin(J.t * 0.22) * 380; J.y = J.y0 + Math.cos(J.t * 0.3) * 160; lim(J, 170); J.recarga -= dt; if (J.recarga <= 0 && n) { J.recarga = 2.1 / v; const a = Math.atan2(n.y - J.y, n.x - J.x); for (const k of [-0.16, 0, 0.16]) this.disparar(J.x + Math.cos(a) * 100, J.y + Math.sin(a) * 100, a + k, 360 * v, 'enemigo', 8, 9); }
      J.recargaHijos -= dt; if (J.recargaHijos <= 0) { J.recargaHijos = 5.5; const a = Math.random() * 6.28; if (this.enemigos.length < 6) this.crearEnemigo('mina', Math.max(60, Math.min(ANCHO - 60, J.x + Math.cos(a) * 300)), Math.max(60, Math.min(ALTO - 60, J.y + Math.sin(a) * 300))); }
    } else if (J.tipo === 'gusano') {
      const a = n ? Math.atan2(n.y - J.y, n.x - J.x) : 0, h = Math.atan2(J.vy, J.vx), emb = J.tf % 7 > 5, vel = (emb ? 520 : 250) * v, g = h + Math.max(-1, Math.min(1, nor(a - h + (emb ? 0 : Math.sin(J.t * 2.2) * 0.9)))) * dt * (emb ? 1.1 : 1.9); J.vx = Math.cos(g) * vel; J.vy = Math.sin(g) * vel; J.x += J.vx * dt; J.y += J.vy * dt; lim(J, 40); J.ang = g; J.emb = emb ? 1 : 0;
      let p = J; for (const s of J.cola) { const dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy) || 1, L = 74; if (d > L) { s.x = p.x + dx / d * L; s.y = p.y + dy / d * L; } p = s; }
      for (const q of this.naves) { if (!q.viva) continue; q.tRayo = Math.max(0, (q.tRayo || 0) - dt); if (q.tRayo === 0 && J.cola.some((s) => dist(s, q) < 46 + 44)) { q.tRayo = 0.8; this.danar(q, 6, J.x, J.y, 'jefe'); } }
      J.recarga -= dt; if (J.recarga <= 0) { J.recarga = 2.4 / v; const s = J.cola[J.cola.length - 1]; for (let k = 0; k < 8; k++) this.disparar(s.x, s.y, k * Math.PI / 4 + J.t, 210 * v, 'enemigo', 6, 9); }
    }
    return true;
  },
  // cuánto daño le hace de verdad una bala (0 = rebota)
  golpeJefe(J, b) {
    if (J.tipo === 'ojo') return J.fase === 0 ? 0.45 : 1.5;
    if (J.tipo === 'fortaleza') { const a = Math.atan2(b.y - J.y, b.x - J.x); for (let k = 0; k < 3; k++) if (Math.abs(nor(a - J.giro - k * Math.PI * 2 / 3)) < 0.66) return 0; return 1.25; }
    return 1;
  },
  jefeFoto(J) { return { tp: J.tipo, no: J.nombre, a: r2(J.ang || 0), fa: J.fase, k: r2(J.tf), co: J.cola ? J.cola.map((s) => [Math.round(s.x), Math.round(s.y)]) : undefined, em: J.emb }; },

  // ---------- mejoras entre oleadas ----------
  abrirMejoras() {
    const tengo = this.mejoras, l = baraja(Object.keys(MEJORAS).filter((k) => !tengo[k] && !(k === 'antena' && !this.naves.some((n) => this.puestoSolo(n, 'radar'))))).slice(0, 3); this.opM = l; this.votos = new Map(); this.opV = this.villano ? baraja(Object.keys(MEJORAS_V).filter((k) => !this.mejorasV[k])).slice(0, 2) : []; this.votoV = null; if (l.length < 2) return false; this.fase = 'mejoras'; this.tFase = 0; this.eventos.push({ t: 'mejoras' }); return true;
  },
  accion(id, d) { if (this.fase !== 'mejoras' || !d || d.t !== 'mejora' || !Number.isInteger(d.i)) return; if (this.villano && this.villano.id === id) { if (this.opV[d.i]) this.votoV = d.i; } else if (this.opM[d.i]) this.votos.set(id, d.i); },
  pasoMejoras() {
    const trip = this.naves.flatMap((n) => n.tripulacion).filter((id) => this.jugadores.has(id)), todos = trip.every((id) => this.votos.has(id)) && (!this.villano || !this.opV.length || this.votoV !== null); if (this.tFase < 14 && !(todos && this.tFase > 1.2)) return;
    const c = this.opM.map((_, i) => [...this.votos.values()].filter((v) => v === i).length + Math.random() * 0.5), g = this.opM[c.indexOf(Math.max(...c))]; this.mejoras[g] = true; if (this.opV.length) { const v = this.opV[this.votoV ?? 0]; this.mejorasV[v] = true; if (v === 'rabia') this.dif = { ...this.dif, energia: this.dif.energia * 1.25 }; if (v === 'duros') this.dif = { ...this.dif, vida: this.dif.vida * 1.35 }; }
    if (g === 'cargador') for (const n of this.naves) for (const t of n.torretas) if (!t.secuencia) t.municion = 20; this.eventos.push({ t: 'mejora', id: g }); this.siguienteOleada();
  },
  pasoMejorasNave(nave, dt, ANCHO) {
    const M = this.mejoras; if (M.nanobots) nave.casco = Math.min(100, nave.casco + 0.9 * dt); if (M.iman) for (const c of this.capsulas) { const d = dist(c, nave); if (d < 900 && d > 1) { c.x += (nave.x - c.x) / d * 150 * dt; c.y += (nave.y - c.y) / d * 150 * dt; } }
    if (M.auto && this.fase === 'combate') { nave.tAuto = (nave.tAuto || 0) - dt; if (nave.tAuto <= 0) { const o = this.peligroMasCercano(nave); if (o && dist(o, nave) < 620) { nave.tAuto = 0.75; const a = Math.atan2(o.y - nave.y, o.x - nave.x), b = this.disparar(nave.x + Math.cos(a) * 56, nave.y + Math.sin(a) * 56, a, 900, 'nave', 0.8, 5); b.autor = null; b.puesto = 'artillero'; } } } void ANCHO;
  },
  fotoMejoras() { return this.fase === 'mejoras' ? { op: this.opM, vo: Object.fromEntries(this.votos), t: Math.max(0, Math.ceil(14 - this.tFase)), vi: this.opV, vv: this.votoV } : undefined; },
};
module.exports = { JEFES, MEJORAS, MEJORAS_V, extraNave };
