// ============================================================
//  emotes.js — La colección de emotes
// ------------------------------------------------------------
//  Cada jugador elige 4 favoritos en la sala de espera; en la
//  partida salen esos 4 a mano y el resto en "Más".
//  En el fútbol (y la zona de pruebas) el PROPIO personaje hace
//  el gesto (cara, manos...); en la nave y la marioneta sale un
//  bocadillo con el emoji.
//  (La lista de ids también está en server/rooms.js)
// ============================================================

export const EMOTES = [
  { id: 'contento', emoji: '😄', nombre: 'Contento' },
  { id: 'enfadado', emoji: '😠', nombre: 'Enfadado' },
  { id: 'triste', emoji: '😢', nombre: 'Triste' },
  { id: 'peineta', emoji: '🖕', nombre: 'Peineta' },
  { id: '67', emoji: '67', nombre: '67' },
  { id: 'risa', emoji: '😂', nombre: 'Risa' },
  { id: 'sorpresa', emoji: '😲', nombre: 'Sorpresa' },
  { id: 'aplauso', emoji: '👏', nombre: 'Aplauso' },
  { id: 'pulgar', emoji: '👍', nombre: 'Pulgar' },
  { id: 'burla', emoji: '😛', nombre: 'Burla' },
  { id: 'dormido', emoji: '😴', nombre: 'Dormido' },
  { id: 'baile', emoji: '💃', nombre: 'Baile' },
];
export const EMOTES_DEFECTO = ['contento', 'enfadado', 'triste', 'peineta'];
export const DURACION_EMOTE = 2.6;   // segundos
export const emoteInfo = (id) => EMOTES.find((e) => e.id === id) || null;

// Bocadillo con el emoji (para la nave y la marioneta). (x, y) = punta del bocadillo.
export function dibujarBocadillo(ctx, x, y, id, edad, nombre = null, escala = 1) {
  const e = emoteInfo(id);
  if (!e) return;
  const entra = Math.min(1, edad / 0.15), sale = Math.min(1, (DURACION_EMOTE - edad) / 0.3);
  const k = Math.max(0, Math.min(entra, sale));
  ctx.save();
  ctx.translate(x, y - 10 * Math.sin(edad * 6) * 0.3);
  ctx.scale(escala * (0.6 + 0.4 * k), escala * (0.6 + 0.4 * k));
  ctx.globalAlpha = k;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-30, -66, 60, 52, 16); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -15); ctx.lineTo(0, 0); ctx.lineTo(8, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(-9, -18, 18, 5);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = e.id === '67' ? 'bold 26px "Trebuchet MS", sans-serif' : '30px sans-serif';
  ctx.fillStyle = '#1b1b2f';
  ctx.fillText(e.emoji, 0, -40);
  if (nombre) {
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.lineWidth = 4;
    ctx.strokeText(nombre, 0, -76); ctx.fillStyle = '#ffffff'; ctx.fillText(nombre, 0, -76);
  }
  ctx.restore();
}
