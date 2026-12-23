// ============================================================
//  public/js/desempaquetar.js  —  Abre las "fotos" de la partida
//  que manda comprimidas server/empaquetar.js
// ============================================================
import { inflateSync } from './lib/inflate.js';

const texto = new TextDecoder();
let completa = null, numero = -1;

// Devuelve la foto, o null si le falta la completa (llega otra en medio segundo)
export function desempaquetar(paquete) {
  const b = new Uint8Array(paquete);
  const datos = b.subarray(2);
  if (b[0] === 0) { completa = inflateSync(datos); numero = b[1]; return JSON.parse(texto.decode(completa)); }
  if (!completa || b[1] !== numero) return null;
  return JSON.parse(texto.decode(inflateSync(datos, { dictionary: completa })));
}
