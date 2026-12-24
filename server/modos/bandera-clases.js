// ============================================================
//  server/modos/bandera-clases.js — Clases y vehículos de la bandera
// ------------------------------------------------------------
//  Cada uno elige clase (en el panel de armas). La habilidad se usa con su
//  botón y se recarga sola:
//   🎖️ Soldado    GRANADA: rebota y explota (hace más daño cuanto más cerca)
//   ➕ Médico     CURAR: +45 a los compañeros de alrededor. Además, los que
//                 están a su lado se van curando poco a poco
//   🔧 Ingeniero  TORRETA: dispara sola a los rivales que ve (una a la vez)
//   🕵️ Espía      DISFRAZ: 9 s con el color del rival; al disparar, se quita
//  Vehículos: uno al lado de cada base y otro en el centro. El doble de
//  rápido y atropella. Tiene su propia vida: si se la quitan, explota.
//  Se monta y se baja con USAR.
// ============================================================
const { bandera: comp } = require('../compartido');
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, otro = (e) => (e === 'rojo' ? 'azul' : 'rojo');

const CLASES = {
  soldado: { nombre: 'Soldado', ic: '🎖️', hab: 'GRANADA', icHab: '💣', cd: 13, desc: 'Lanza granadas' },
  medico: { nombre: 'Médico', ic: '➕', hab: 'CURAR', icHab: '💚', cd: 13, desc: 'Cura a los que tiene cerca' },
  ingeniero: { nombre: 'Ingeniero', ic: '🔧', hab: 'TORRETA', icHab: '🔧', cd: 24, desc: 'Pone una torreta que dispara sola' },
  espia: { nombre: 'Espía', ic: '🕵️', hab: 'DISFRAZ', icHab: '🎭', cd: 21, desc: 'Se disfraza del otro equipo' },
};
const TORRETA = { vida: 90, dura: 35, alcance: 520, dano: 6, cada: 0.38, max: 1 }, VEH = { vida: 130, mult: 2.05, conBandera: 1.45, vuelve: 18 }, TIPO_VEH = { bosque: 'quad', castillo: 'caballo', laberinto: 'caballo', ruinas: 'moto', polar: 'quad', puerto: 'moto' };

const clasesBandera = {
  iniciarClases() {
    this.torretas = []; this.granadas = []; this.vehiculos = []; this.idT = 0;
    if (this.ajustes.vehiculos === false) return;
    const M = this.mapa, tipo = TIPO_VEH[M.id] || 'quad', libre = (x, y) => x > 130 && y > 130 && x < M.ancho - 130 && y < M.alto - 130 && !M.cajas.some((r) => (r.z0 || 0) < 90 && Math.abs(x - r.x) < r.w / 2 + 52 && Math.abs(y - r.y) < r.h / 2 + 52);
    const busca = (x, y) => { for (let r = 0; r < 900; r += 40) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + r * 0.01, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (libre(px, py)) return [px, py]; } return [x, y]; };
    const pon = (x, y, g) => { const [px, py] = busca(x, y); this.vehiculos.push({ id: ++this.idT, tipo, x: px, y: py, z: 0, x0: px, y0: py, g0: g, giro: g, vida: VEH.vida, por: null, t: 0, solo: 0 }); };
    const R = M.bases.rojo, A = M.bases.azul; pon(R.x + 90, R.y + 250, 0); pon(A.x - 90, A.y - 250, Math.PI); if (this.jugadores.size >= 5 || M.escala > 1) pon(M.ancho / 2, M.alto / 2, Math.PI / 2);
  },
  // la habilidad de cada clase
  habilidad(j) {
    if (this.ajustes.clases === false || this.fase !== 'juego' || j.muerto > 0 || j.cdHab > 0) return; const C = CLASES[j.clase]; j.cdHab = C.cd;
    if (j.clase === 'soldado') { const d = comp.direccion(j.giro, Math.max(-0.5, Math.min(0.9, j.incl + 0.16))), v = 860; j.proteccion = 0; this.granadas.push({ id: ++this.idT, x: j.x + d.x * 30, y: j.y + d.y * 30, z: j.z + comp.BAN.OJO, vx: d.x * v + j.vx * 25, vy: d.y * v + j.vy * 25, vz: d.z * v + 90, t: 1.9, de: j.id }); this.eventos.push({ t: 'granada', id: j.id, x: r1(j.x), y: r1(j.y) }); }
    if (j.clase === 'medico') { let n = 0; for (const q of this.jugadores.values()) if (q.equipo === j.equipo && q.muerto <= 0 && Math.hypot(q.x - j.x, q.y - j.y) < 270) { if (q !== j && q.vida < 100) n++; q.vida = Math.min(100, q.vida + (q === j ? 35 : 50)); } j.stats.curados = (j.stats.curados || 0) + n; this.eventos.push({ t: 'cura', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
    if (j.clase === 'ingeniero') { const x = j.x + Math.cos(j.giro) * 85, y = j.y + Math.sin(j.giro) * 85, hay = !this.mapa.cajas.some((r) => (r.z0 || 0) < j.z + 40 && r.z1 > j.z + 12 && Math.abs(x - r.x) < r.w / 2 + 16 && Math.abs(y - r.y) < r.h / 2 + 16); this.torretas = this.torretas.filter((q) => q.de !== j.id); this.torretas.push({ id: ++this.idT, x: hay ? x : j.x, y: hay ? y : j.y, z: j.z, g: j.giro, vida: TORRETA.vida, t: TORRETA.dura, cd: 0.8, eq: j.equipo, de: j.id }); this.eventos.push({ t: 'torreta', id: j.id, x: r1(x), y: r1(y) }); }
    if (j.clase === 'espia') { j.disfraz = 9; const l = [...this.jugadores.values()].filter((q) => q.equipo !== j.equipo); j.como = l.length ? l[Math.floor(Math.random() * l.length)].id : null; this.eventos.push({ t: 'disfraz', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
  },
  // montarse / bajarse
  usarVehiculo(j) {
    if (j.muerto > 0) return; const v = this.vehiculos.find((q) => q.por === j.id); if (v) return this.bajar(v);
    const m = this.vehiculos.filter((q) => !q.por && q.vida > 0 && Math.abs(q.z - j.z) < 50 && Math.hypot(q.x - j.x, q.y - j.y) < 105)[0]; if (m) { m.por = j.id; m.solo = 0; j.veh = m; this.eventos.push({ t: 'monta', id: j.id, v: m.tipo }); }
  },
  bajar(v) { const j = this.jugadores.get(v.por); v.por = null; v.solo = 0; if (j) { j.veh = null; v.x = j.x; v.y = j.y; v.z = j.suelo ?? 0; v.giro = j.giro; for (const l of [1, -1]) { const x = j.x - Math.sin(j.giro) * 62 * l, y = j.y + Math.cos(j.giro) * 62 * l; if (!this.mapa.cajas.some((r) => (r.z0 || 0) < v.z + 60 && r.z1 > v.z + 10 && Math.abs(x - r.x) < r.w / 2 + 30 && Math.abs(y - r.y) < r.h / 2 + 30)) { v.x = x; v.y = y; break; } } } },
  multClase(j) { return j.veh ? (this.llevaAlgo(j) ? VEH.conBandera : VEH.mult) : 1; },
  // lo que le hacen al jinete se lo lleva a medias el vehículo
  danoVehiculo(j, dano, ata) { const v = j.veh; if (!v) return dano; v.vida -= dano * 0.8; if (v.vida <= 0) this.reventar(v, ata); return dano * 0.45; },
  reventar(v, ata) { const j = this.jugadores.get(v.por); this.bajar(v); v.vida = 0; v.t = VEH.vuelve; this.eventos.push({ t: 'vehBum', x: r1(v.x), y: r1(v.y), z: r1(v.z) }); if (j && j.muerto <= 0) this.danar(j, ata && ata !== j ? ata : null, 22, 'vehiculo'); },
  pasoClases(dt) {
    const js = [...this.jugadores.values()];
    for (const j of js) {
      j.cdHab = Math.max(0, (j.cdHab || 0) - dt); if (j.disfraz > 0) { j.disfraz -= dt; if (j.muerto > 0 || (j.entrada && j.entrada.a && !this.conCuchillo(j)) || this.llevaAlgo(j)) j.disfraz = 0; if (j.disfraz <= 0) this.eventos.push({ t: 'finDisfraz', id: j.id, x: r1(j.x), y: r1(j.y), z: r1(j.z) }); }
      if (j.clase === 'medico' && j.muerto <= 0 && this.ajustes.clases !== false) for (const q of js) if (q.equipo === j.equipo && q.muerto <= 0 && q.vida < 100 && Math.hypot(q.x - j.x, q.y - j.y) < 190) q.vida = Math.min(100, q.vida + dt * (q === j ? 1.5 : 5));
    }
    // vehículos: van con quien los lleva y atropellan
    for (const v of this.vehiculos) {
      if (v.vida <= 0) { v.t -= dt; if (v.t <= 0) Object.assign(v, { vida: VEH.vida, x: v.x0, y: v.y0, z: 0, giro: v.g0, por: null, solo: 0 }); continue; }
      const j = v.por && this.jugadores.get(v.por); if (v.por && (!j || j.muerto > 0)) { this.bajar(v); continue; }
      if (!j) { v.solo += dt; if (v.solo > 25 && Math.hypot(v.x - v.x0, v.y - v.y0) > 200) Object.assign(v, { x: v.x0, y: v.y0, z: 0, giro: v.g0, solo: 0, vida: VEH.vida }); continue; }
      v.x = j.x; v.y = j.y; v.z = j.z; v.giro = j.giro; const vel = Math.hypot(j.vx, j.vy); if (vel > 5) for (const q of js) { if (q.equipo === j.equipo || q.muerto > 0 || q.proteccion > 0 || Math.abs(q.z - j.z) > 60 || (q.tAtr || 0) > this.tiempo) continue; const dx = q.x - j.x, dy = q.y - j.y, d = Math.hypot(dx, dy); if (d < 74 && (dx * j.vx + dy * j.vy) > 0) { q.tAtr = this.tiempo + 1; this.danar(q, j, 58, 'atropello', false, Math.atan2(j.vy, j.vx)); q.vx = j.vx * 1.4; q.vy = j.vy * 1.4; q.empujon = 0.35; q.vz = 260; q.suelo = null; this.eventos.push({ t: 'atropello', id: q.id, de: j.id, x: r1(q.x), y: r1(q.y) }); v.vida -= 12; } }
    }
    // granadas
    for (const g of [...this.granadas]) {
      g.t -= dt; g.vz -= 1500 * dt; const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt, nz = g.z + g.vz * dt, l = Math.hypot(nx - g.x, ny - g.y) || 1;
      if (comp.rayoMapa(this.mapa, g.x, g.y, g.z, { x: (nx - g.x) / l, y: (ny - g.y) / l, z: 0 }, l + 8) < l + 8) { const px = comp.rayoMapa(this.mapa, g.x, g.y, g.z, { x: Math.sign(g.vx) || 1, y: 0, z: 0 }, 30) < 30; if (px) g.vx *= -0.45; else g.vy *= -0.45; } else { g.x = nx; g.y = ny; }
      const s = comp.sueloBan(this.mapa, g.x, g.y, g.z + 14); if (nz < s + 6) { g.z = s + 6; g.vz = Math.abs(g.vz) * 0.38; g.vx *= 0.62; g.vy *= 0.62; } else g.z = nz;
      if (g.t <= 0) { this.granadas.splice(this.granadas.indexOf(g), 1); this.explosion(g.x, g.y, g.z, 210, 88, this.jugadores.get(g.de)); }
    }
    // torretas
    for (const T of [...this.torretas]) {
      T.t -= dt; T.cd -= dt; const de = this.jugadores.get(T.de); if (T.t <= 0 || T.vida <= 0 || !de) { this.torretas.splice(this.torretas.indexOf(T), 1); this.eventos.push({ t: 'torretaFin', x: r1(T.x), y: r1(T.y), z: r1(T.z), roto: T.vida <= 0 ? 1 : 0 }); continue; }
      let o = null, md = TORRETA.alcance; for (const q of js) { if (q.equipo === T.eq || q.muerto > 0 || q.proteccion > 0 || q.disfraz > 0 || q.pot.invisible > 0) continue; const d = Math.hypot(q.x - T.x, q.y - T.y); if (d < md && comp.rayoMapa(this.mapa, T.x, T.y, T.z + 44, { x: (q.x - T.x) / d, y: (q.y - T.y) / d, z: (q.z + 40 - T.z - 44) / d }, d) >= d - 24) { md = d; o = q; } }
      if (!o) { T.g += dt * 0.7; continue; } const a = Math.atan2(o.y - T.y, o.x - T.x); let dg = a - T.g; while (dg > Math.PI) dg -= Math.PI * 2; while (dg < -Math.PI) dg += Math.PI * 2; T.g += Math.max(-dt * 4.5, Math.min(dt * 4.5, dg));
      if (Math.abs(dg) < 0.2 && T.cd <= 0) { T.cd = TORRETA.cada; const da = Math.random() < 0.72; this.eventos.push({ t: 'torTiro', n: T.id, x: r1(T.x), y: r1(T.y), z: r1(T.z + 44), a: r1(o.x), b: r1(o.y), c: r1(o.z + 38) }); if (da) this.danar(o, de, TORRETA.dano, 'torreta'); }
    }
  },
  explosion(x, y, z, r, dano, de) {
    this.eventos.push({ t: 'granBum', x: r1(x), y: r1(y), z: r1(z), r });
    for (const q of this.jugadores.values()) { if (q.muerto > 0 || (de && q.equipo === de.equipo && q !== de)) continue; const d = Math.hypot(q.x - x, q.y - y, q.z + 30 - z); if (d < r) { this.danar(q, q === de ? null : de || null, dano * (1 - d / (r * 1.25)) * (q === de ? 0.5 : 1), 'granada', false, Math.atan2(q.y - y, q.x - x)); } }
    for (const T of this.torretas) if ((!de || T.eq !== de.equipo) && Math.hypot(T.x - x, T.y - y) < r) T.vida -= 100; for (const v of this.vehiculos) if (v.vida > 0 && Math.hypot(v.x - x, v.y - y) < r) { v.vida -= 80; if (v.vida <= 0) this.reventar(v, de); }
  },
  // las balas también rompen torretas (y vehículos parados): lo llama disparar() con el rayo de cada bala
  balaCosas(j, ox, oy, oz, d, max, dano) {
    for (const T of this.torretas) { if (T.eq === j.equipo) continue; const k = (T.x - ox) * d.x + (T.y - oy) * d.y + (T.z + 30 - oz) * d.z; if (k < 0 || k > max) continue; if (Math.hypot(ox + d.x * k - T.x, oy + d.y * k - T.y) < 24 && Math.abs(oz + d.z * k - T.z - 30) < 36) { T.vida -= dano; this.eventos.push({ t: 'torHerida', x: r1(T.x), y: r1(T.y), z: r1(T.z + 30), id: j.id }); return true; } } return false;
  },
  estadoClases() { return { to: this.torretas.map((T) => [T.id, r1(T.x), r1(T.y), r1(T.z), r2(T.g), T.eq, Math.max(0, Math.round(T.vida)), T.de]), ve: this.vehiculos.filter((v) => v.vida > 0).map((v) => [v.id, r1(v.x), r1(v.y), r1(v.z), r2(v.giro), v.tipo, v.por || 0, Math.round(v.vida / VEH.vida * 100)]), gr: this.granadas.map((g) => [g.id, r1(g.x), r1(g.y), r1(g.z)]) }; },
};
module.exports = { CLASES, clasesBandera, VEH };
