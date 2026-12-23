// ============================================================
//  server/empaquetar.js  —  Mandar la partida gastando 10 veces menos
// ------------------------------------------------------------
//  El servidor manda 30 "fotos" de la partida por segundo, y cada
//  foto se parece muchísimo a la anterior. Así que:
//   - cada 15 fotos (medio segundo) va una COMPLETA, comprimida
//   - las demás van comprimidas usando esa completa de chuleta
//     (lo que ya salía en ella casi no ocupa)
//  El móvil las abre (public/js/desempaquetar.js) y queda EXACTAMENTE
//  la misma foto que antes: el juego no nota nada.
//  Se comprime una sola vez para toda la sala, no una por jugador.
//
//  Paquete = [0 completa | 1 con chuleta] [nº de la completa] [datos]
//
//  (La compresión normal de los WebSocket no sirve en Render: su
//   intermediario la quita por el camino.)
// ============================================================

const zlib = require('zlib');

const CADA = 15;

class Empaquetador {
  constructor() { this.n = 0; this.numero = 0; this.completa = null; }

  // La próxima foto saldrá completa (ha entrado alguien que no tiene la anterior)
  reiniciar() { this.n = 0; }

  empaquetar(foto) {
    const texto = Buffer.from(JSON.stringify(foto));
    const esCompleta = this.n === 0 || !this.completa;
    if (esCompleta) { this.completa = texto; this.numero = (this.numero + 1) & 255; }
    this.n = (esCompleta ? 1 : this.n + 1) % CADA;
    const datos = zlib.deflateRawSync(texto, esCompleta ? { level: 6 } : { level: 6, dictionary: this.completa });
    return { esCompleta, paquete: Buffer.concat([Buffer.from([esCompleta ? 0 : 1, this.numero]), datos]) };
  }
}

module.exports = { Empaquetador };
