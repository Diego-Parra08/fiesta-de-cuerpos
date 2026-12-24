// ============================================================
//  server/retos.js — RETOS SECRETOS (se ponen o se quitan en Ajustes)
// ------------------------------------------------------------
//  Al empezar, a cada jugador le llega un reto que solo ve él.
//  Al acabar se destapan todos: si lo ha cumplido, +2 puntos.
//  Sirven para cualquier modo: miran los botones, el movimiento, los
//  emotes y el puesto final (el «ranking» de cada modo).
// ============================================================
const PTS = 2;
const azar = (l) => l[Math.floor(Math.random() * l.length)];

// cada reto: { txt(d), si?(d) puede salir, ok(d) cumplido }.  d = datos de ese jugador
const RETOS = {
  aliado: { peso: 3, si: (d) => d.otro && !d.solo2, txt: (d) => `Que ${d.otro.nombre} acabe entre los primeros (¡no se lo digas!)`, ok: (d) => d.pos(d.otro.id) >= 0 && d.pos(d.otro.id) < d.puestos / 2 && d.puestos > 1 },
  rival: { peso: 4, si: (d) => d.otro && !d.mismoEquipo, txt: (d) => `Acaba por delante de ${d.otro.nombre}`, ok: (d) => d.pos(d.id) >= 0 && (d.pos(d.otro.id) < 0 || d.pos(d.id) < d.pos(d.otro.id)) },
  gana: { peso: 2, txt: () => 'Gana la partida', ok: (d) => d.pos(d.id) === 0 && d.puestos > 1 },
  segundo: { peso: 2, si: (d) => !d.equipos && d.n > 3, txt: () => 'Queda justo el segundo', ok: (d) => d.pos(d.id) === 1 },
  noUltimo: { peso: 2, si: (d) => !d.equipos && d.n > 2, txt: () => 'No quedes el último', ok: (d) => d.puestos > 1 && d.pos(d.id) >= 0 && d.pos(d.id) < d.puestos - 1 },
  sinSaltar: { peso: 3, si: (d) => !!d.salto && !['lava', 'asedio'].includes(d.modo), txt: () => 'No saltes en toda la partida', ok: (d) => d.c.pulsa[d.salto] === 0 && d.c.mueve > 10 },
  canguro: { peso: 2, si: (d) => !!d.salto, txt: (d) => `Salta ${d.meta(25)} veces`, ok: (d) => d.c.pulsa[d.salto] >= d.meta(25) },
  emotes3: { peso: 3, txt: () => 'Haz 3 emotes distintos durante la partida', ok: (d) => d.c.emotes.size >= 3 },
  bailarin: { peso: 2, txt: () => 'Ponte a bailar (emote «Baile») en mitad de la partida', ok: (d) => d.c.emotes.has('baile') },
  llorica: { peso: 2, txt: () => 'Haz el emote «Triste»… y aun así no quedes el último', ok: (d) => d.c.emotes.has('triste') && d.puestos > 1 && d.pos(d.id) < d.puestos - 1 },
  burlon: { peso: 2, txt: () => 'Búrlate (emote «Burla») 4 veces', ok: (d) => d.c.burlas >= 4 },
  inquieto: { peso: 3, si: (d) => !['escondite', 'topo', 'nave', 'marioneta', 'infectado', 'futbol'].includes(d.modo), txt: () => 'No te quedes quieto más de 6 segundos seguidos', ok: (d) => d.c.mueve > 15 && d.c.quietoMax < 6 },
  ahorrador: { peso: 3, si: (d) => !!d.bajo, txt: (d) => `Usa «${d.bajo.texto.replace('\n', ' ')}» como mucho 3 veces`, ok: (d) => d.c.pulsa[d.bajo.id] <= 3 && d.c.mueve > 10 },
};

class Retos {
  /** sala, participantes (jugadores de la sala que juegan) */
  constructor(sala, participantes, info) {
    this.sala = sala; this.info = info; this.t0 = Date.now(); this.l = new Map();
    const hum = participantes.filter((j) => !j.bot), todos = participantes, salto = info.botones.find((b) => /SALT/.test(b.texto)), eq = sala.equiposDelModo().length > 0;
    const usados = new Set();
    for (const j of hum) {
      const otros = todos.filter((q) => q.id !== j.id), otro = otros.length ? azar(otros) : null, bajo = azar(info.botones.filter((b) => b.id !== 'a' && b.lado !== 'izq' && !/SALT|^[A-F0-9]$|OBJETO/.test(b.texto)) || []) || null;
      const d = { id: j.id, modo: info.id, n: todos.length, otro: otro && { id: otro.id, nombre: otro.nombre }, solo2: todos.length < 3, equipos: eq, mismoEquipo: !!(eq && otro && otro.equipo === j.equipo), salto: salto && salto.id, bajo, meta: (n) => n, puestos: 0, pos: () => -1,
        c: { pulsa: Object.fromEntries('abcdef'.split('').map((q) => [q, 0])), ant: {}, mueve: 0, quieto: 0, quietoMax: 0, emotes: new Set(), burlas: 0, x: 0, y: 0 } };
      const l = Object.entries(RETOS).filter(([, r]) => !r.si || r.si(d)), libres = l.filter(([k]) => !usados.has(k)), bolsa = (libres.length ? libres : l).flatMap(([k, r]) => Array(r.peso).fill(k)); const k = azar(bolsa); usados.add(k);
      this.l.set(j.id, { k, d, txt: RETOS[k].txt(d) });
    }
  }
  mandar(j) { const r = this.l.get(j.id); if (r && j.socketId) this.sala.io.to(j.socketId).emit('reto', { txt: r.txt, pts: PTS }); }
  entrada(id, e) { const r = this.l.get(id); if (!r) return; const c = r.d.c; for (const k of 'abcdef') { if (e[k] && !c.ant[k]) c.pulsa[k]++; c.ant[k] = e[k]; } c.x = e.x; c.y = e.y; }
  emote(id, em) { const r = this.l.get(id); if (!r) return; r.d.c.emotes.add(em); if (em === 'burla') r.d.c.burlas++; }
  // cada paso de la partida: cuánto lleva quieto cada uno
  paso(dt) { for (const r of this.l.values()) { const c = r.d.c; if (Math.hypot(c.x, c.y) > 0.2) { c.mueve += dt; c.quieto = 0; } else if (c.mueve > 0.5) { c.quieto += dt; c.quietoMax = Math.max(c.quietoMax, c.quieto); } } }
  /** al acabar: quién lo ha cumplido */
  cerrar(ranking) {
    const rk = ranking || []; const fuera = Date.now() - this.t0 < 20000;          // si el admin la corta enseguida, no cuenta
    return [...this.l.values()].map((r) => { r.d.puestos = rk.length; r.d.pos = (id) => rk.findIndex((g) => g.includes(id)); const j = this.sala.jugador(r.d.id); let ok = false; try { ok = !fuera && !!RETOS[r.k].ok(r.d); } catch { /* da igual */ } return { id: r.d.id, nombre: j ? j.nombre : '(se fue)', txt: r.txt, ok, pts: PTS }; });
  }
}
module.exports = { Retos, RETOS };
