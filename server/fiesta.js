// ============================================================
//  server/fiesta.js — MODO FIESTA: qué juegos entran y en versión corta
// ------------------------------------------------------------
//  Cada modo puede decir en su info:
//    fiesta: { min, max?, ajustes: {…} | (n) => ({…}), peso? }
//  · min/max = cuántos jugadores hacen falta
//  · ajustes = los de la versión corta (2-3 minutos como mucho)
// ============================================================
const { MODOS } = require('./modos');

function barajar(l) { const b = [...l]; for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; }

// ¿cuáles se pueden jugar con esta gente? (los bots solo cuentan en los modos que saben)
function posibles(humanos, bots) {
  return Object.values(MODOS).map((m) => m.info).filter((i) => i.fiesta).filter((i) => { const n = humanos + (i.bots ? bots : 0); return n >= i.fiesta.min && n <= (i.fiesta.max || 99); }).map((i) => i.id);
}
function sortearFiesta(humanos, bots, n) { const l = barajar(posibles(humanos, bots)); return l.slice(0, n); }
function ajustesFiesta(id, n) { const f = MODOS[id].info.fiesta; return f ? (typeof f.ajustes === 'function' ? f.ajustes(n) : f.ajustes || {}) : {}; }

module.exports = { posibles, sortearFiesta, ajustesFiesta };
