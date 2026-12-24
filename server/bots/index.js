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
const CABEZAS = {
  sumo: './sumo', futbol: './futbol', bandera: './bandera', choques: './choques', infectado: './infectado', carrera: './carrera', lava: './lava',
  patata: './patata', prisionero: './prisionero', escondite: './escondite', topo: './topo', asedio: './asedio',
};

class Cerebros {
  constructor(Cabeza, juego, ids) { this.J = juego; this.ids = ids; this.cabeza = new Cabeza(juego); this.memoria = new Map(ids.map((id) => [id, { habil: 0.45 + Math.random() * 0.5, t: Math.random() }])); this.fallos = 0; }
  actualizar(dt) {
    // si una cabeza falla no se puede caer la partida de nadie: el bot se queda quieto
    try {
      this.cabeza.antes?.(dt);
      for (const id of this.ids) { const j = this.J.jugadores.get(id); if (!j) continue; const c = this.memoria.get(id); c.t -= dt; const e = this.cabeza.pensar(j, c, dt); if (e) this.J.entrada(id, e); }
    } catch (e) { if (this.fallos++ < 3) console.error('bot:', e); }
  }
}

function crearCerebros(modo, juego, ids) {
  if (!ids.length || !CABEZAS[modo]) return null;
  let Cabeza; try { Cabeza = require(CABEZAS[modo]); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') console.error('bot:', e); return null; }
  return new Cerebros(Cabeza, juego, ids);
}
module.exports = { crearCerebros };
