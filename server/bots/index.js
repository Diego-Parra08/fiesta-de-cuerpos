// ============================================================
//  server/bots/ — Los BOTS del vestíbulo, jugando
// ------------------------------------------------------------
//  Un bot es un jugador más: esto solo le "mueve los mandos"
//  (juego.entrada), así que juega con las mismas reglas que todos.
//  Cada modo tiene su cabeza. El battle royale lleva la suya dentro
//  (server/modos/royale-bots.js).
//
//  Para que un modo admita bots: info.bots = true y su cabeza aquí.
//  Una cabeza es una clase con pensar(j, c, dt) -> entrada
//    j = el jugador dentro del juego · c = la memoria de ese bot
// ============================================================
const { NIVELES, azar } = require('./personas');
const CABEZAS = {
  sumo: './sumo', futbol: './futbol', bandera: './bandera', choques: './choques', infectado: './infectado', carrera: './carrera', lava: './lava',
  patata: './patata', prisionero: './prisionero', escondite: './escondite', topo: './topo', asedio: './asedio', gato: './gato', atraco: './atraco',
};

class Cerebros {
  /** op = { nivel: 'facil'|'normal'|'dificil', personas: Map id -> persona, botones, emote(id, em) } */
  constructor(Cabeza, juego, ids, op = {}) {
    this.J = juego; this.ids = ids; this.op = op; const N = this.N = NIVELES[op.nivel] || NIVELES.normal; this.cabeza = Cabeza ? new Cabeza(juego) : null; this.fallos = 0;
    const salto = (op.botones || []).find((b) => /SALT/.test(b.texto)); this.salto = salto && !['lava', 'asedio'].includes(op.modo) ? salto.id : null;
    this.memoria = new Map(ids.map((id) => [id, { habil: N.min + Math.random() * N.van, t: Math.random(), _pe: (op.personas && op.personas.get(id)) || {}, _tEm: 4 + Math.random() * 14, _desp: 0, _tDesp: 3 + Math.random() * 6, _siesta: 0 }]));
  }
  // el carácter y el nivel cambian un poco lo que ha pensado
  caracter(c, e, dt) {
    const pe = c._pe, N = this.N;
    if ((c._tDesp -= dt) <= 0) { c._tDesp = 5 + Math.random() * 6; if (Math.random() < N.despiste * 3) c._desp = 0.4 + Math.random() * 0.7; if (Math.random() < (pe.vago || 0) * 0.4) c._siesta = 0.7 + Math.random() * 1.2; }
    if (c._siesta > 0) { c._siesta -= dt; e.x *= 0.1; e.y *= 0.1; } if (c._desp > 0) { c._desp -= dt; if (c._ult) { e.x = c._ult.x; e.y = c._ult.y; } }
    if (N.lento < 1) { const k = N.lento + (pe.prisa || 0) * 0.06; e.x *= k; e.y *= k; }
    if (this.salto && pe.payaso && Math.random() < 0.008 * pe.payaso) c._brinco = 0.12; if (c._brinco > 0) { c._brinco -= dt; e[this.salto] = true; }
    c._ult = { x: e.x, y: e.y }; return e;
  }
  emotes(id, c, dt) { if (!c._pe.emotes || !this.op.emote) return; if ((c._tEm -= dt) <= 0) { c._tEm = c._pe.cada * (0.6 + Math.random()); this.op.emote(id, azar(c._pe.emotes)); } }
  actualizar(dt) {
    // si una cabeza falla no se puede caer la partida de nadie: el bot se queda quieto
    try {
      this.cabeza?.antes?.(dt);
      for (const id of this.ids) { const j = this.J.jugadores.get(id); if (!j) continue; const c = this.memoria.get(id); this.emotes(id, c, dt); if (!this.cabeza) continue; c.t -= dt; const e = this.cabeza.pensar(j, c, dt); if (e) this.J.entrada(id, this.caracter(c, e, dt)); }
    } catch (e) { if (this.fallos++ < 3) console.error('bot:', e); }
  }
}

function crearCerebros(modo, juego, ids, op = {}) {
  if (!ids.length) return null; op.modo = modo; if (!CABEZAS[modo]) return new Cerebros(null, juego, ids, op);
  let Cabeza; try { Cabeza = require(CABEZAS[modo]); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') console.error('bot:', e); return null; }
  return new Cerebros(Cabeza, juego, ids, op);
}
module.exports = { crearCerebros };
