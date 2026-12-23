// ============================================================
//  personaje.js — El personaje gracioso (todo dibujado con código)
// ------------------------------------------------------------
//  Dos piezas:
//   1. AnimPersonaje: guarda el "estado de animación" de UN
//      personaje (gelatina, ojos, parpadeo, brazos de goma...).
//      Se actualiza cada fotograma con muelles (resortes).
//   2. dibujarPersonaje(ctx, datos): lo pinta en el canvas.
//
//  Truco de los muelles: cada cosa "blandita" tiene una posición
//  y una velocidad. En cada fotograma:
//      aceleración = -rigidez * (posición - objetivo) - freno * velocidad
//  Si el freno es pequeño, se pasa del objetivo y rebota: ¡gelatina!
// ============================================================

// Los móviles algo antiguos no tienen roundRect (rectángulo con esquinas redondas): lo añadimos
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}

export const SOMBREROS = [
  { id: 'ninguno', texto: 'Nada' }, { id: 'copa', texto: 'Chistera' },
  { id: 'gorra', texto: 'Gorra' }, { id: 'corona', texto: 'Corona' },
  { id: 'fiesta', texto: 'Gorro fiesta' }, { id: 'peluca', texto: 'Peluca' },
  { id: 'vikingo', texto: 'Vikingo' }, { id: 'pirata', texto: 'Pirata' },
  { id: 'chef', texto: 'Chef' }, { id: 'helice', texto: 'Gorra hélice' },
  { id: 'cresta', texto: 'Cresta punk' }, { id: 'mago', texto: 'Mago' },
];
export const CARAS = [
  { id: 'ninguno', texto: 'Nada' }, { id: 'bigote', texto: 'Bigote' },
  { id: 'gafas', texto: 'Gafas de sol' }, { id: 'nariz', texto: 'Nariz payaso' },
  { id: 'barba', texto: 'Barba' }, { id: 'monoculo', texto: 'Monóculo' },
  { id: 'parche', texto: 'Parche' }, { id: 'gafas3d', texto: 'Gafas 3D' },
];

const LINEA = '#1b1b2f';

// Caras de la pandilla (fotos en caras/<id>.png). Devuelve la imagen cuando ya ha cargado.
const fotos = new Map();
export function fotoCara(id) {
  if (!id) return null;
  let im = fotos.get(id);
  if (!im) { im = new Image(); im.onload = () => window.dispatchEvent(new Event('caraCargada')); im.src = `caras/${id}.png`; fotos.set(id, im); }
  return im.complete && im.naturalWidth ? im : null;
}
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

// Un muelle de 1 dimensión. Devuelve la nueva velocidad.
function muelle(pos, vel, objetivo, rigidez, freno, dt) {
  return vel + (-rigidez * (pos - objetivo) - freno * vel) * dt;
}

export class AnimPersonaje {
  constructor() {
    this.s = 0; this.vs = 0;          // aplastar (+) / estirar (-)
    this.inc = 0; this.vinc = 0;      // inclinación del cuerpo (radianes)
    this.ojo = { x: 0, y: 0, vx: 0, vy: 0 };     // pupilas
    this.vistazo = { x: 0, y: 0, t: 0 };        // miradas al azar ("ojos que se mueven solos")
    this.parpadeo = 0;
    this.proxParpadeo = 1 + Math.random() * 3;
    this.fase = Math.random() * 6;   // fase de las piernas al andar
    this.andando = 0;
    this.tiempo = Math.random() * 10;
    this.antZ = 0;
    this.enAire = false;
    // manos con muelle (brazos de goma): [izquierda, derecha]
    this.manos = [-1, 1].map((l) => ({ x: l * 36, y: -16, vx: 0, vy: 0 }));
  }

  aplastar(f = 1) { this.vs += 9 * f; }
  estirar(f = 1) { this.vs -= 7 * f; }

  /**
   * dt: segundos desde el último fotograma
   * vx, vy: velocidad en el mundo (px/s)
   * z: altura del salto
   * mirar: vector (x,y) hacia lo que mira (unitario) o null
   * expr: 'feliz' | 'susto' | 'esfuerzo' | 'mareo' | 'celebra'
   */
  actualizar(dt, { vx = 0, vy = 0, z = 0, mirar = null, expr = 'feliz', emote = null } = {}) {
    if (emote === 'contento' || emote === 'aplauso' || emote === 'baile') expr = expr === 'feliz' ? 'celebra' : expr;
    dt = Math.min(dt, 0.05);
    this.ultimo = { dt, vx, vy, mirar };      // (lo usa figura() de munecos.js)
    this.tiempo += dt;

    // Saltar / aterrizar -> estirar / aplastar
    const estabaEnAire = this.antZ > 1;
    this.enAire = z > 1;
    if (!estabaEnAire && this.enAire) this.estirar(1);
    if (estabaEnAire && !this.enAire) this.aplastar(1.3);
    this.antZ = z;

    // Gelatina (aplastar/estirar)
    this.vs = muelle(this.s, this.vs, 0, 260, 8, dt);
    this.s = limitar(this.s + this.vs * dt, -0.45, 0.5);

    // Inclinación: se inclina hacia donde corre. Al frenar de golpe el
    // objetivo vuelve a 0 y el muelle se pasa: se tambalea.
    const objetivoInc = limitar(vx * 0.0011, -0.38, 0.38);
    this.vinc = muelle(this.inc, this.vinc, objetivoInc, 130, 6, dt);
    this.inc += this.vinc * dt;

    // Piernas
    const rapidez = Math.hypot(vx, vy);
    this.fase += dt * rapidez * 0.045;
    this.andando += (limitar(rapidez / 140, 0, 1) - this.andando) * Math.min(1, dt * 10);

    // Ojos: miradas al azar + lo que le interesa
    this.vistazo.t -= dt;
    if (this.vistazo.t <= 0) {
      this.vistazo.x = (Math.random() * 2 - 1) * 0.9;
      this.vistazo.y = (Math.random() * 2 - 1) * 0.6;
      this.vistazo.t = 0.4 + Math.random() * 2.2;
    }
    let ox = this.vistazo.x, oy = this.vistazo.y;
    if (mirar) { ox = mirar.x + this.vistazo.x * 0.2; oy = mirar.y + this.vistazo.y * 0.2; }
    if (expr === 'mareo') { ox = Math.cos(this.tiempo * 9); oy = Math.sin(this.tiempo * 9); }
    const largo = Math.hypot(ox, oy);
    if (largo > 1) { ox /= largo; oy /= largo; }
    this.ojo.vx = muelle(this.ojo.x, this.ojo.vx, ox, 240, 13, dt);
    this.ojo.vy = muelle(this.ojo.y, this.ojo.vy, oy, 240, 13, dt);
    this.ojo.x += this.ojo.vx * dt;
    this.ojo.y += this.ojo.vy * dt;

    // Parpadeo
    this.proxParpadeo -= dt;
    if (this.proxParpadeo <= 0) { this.parpadeo = 0.13; this.proxParpadeo = 1.5 + Math.random() * 4; }
    if (this.parpadeo > 0) this.parpadeo -= dt;

    // Manos (brazos de goma): cada expresión pone las manos en un sitio
    const t = this.tiempo;
    this.manos.forEach((m, i) => {
      const lado = i === 0 ? -1 : 1;
      let mx, my;
      const pose = emote && !this.enAire && expr !== 'mareo' ? poseEmote(emote, lado, i, t) : null;
      if (pose) {
        [mx, my] = pose;
      } else if (expr === 'mareo') {
        mx = lado * (40 + Math.sin(t * 7 + i * 2) * 12);
        my = -52 + Math.cos(t * 6 + i * 3) * 26;
      } else if (this.enAire) {               // aletea como un pollo
        mx = lado * 46;
        my = -72 + Math.sin(t * 28 + i) * 14;
      } else if (expr === 'susto') {          // manos arriba, temblando
        mx = lado * 40 + Math.sin(t * 45) * 2;
        my = -100 + Math.cos(t * 40) * 2;
      } else if (expr === 'esfuerzo') {       // brazos hacia delante, bombeando
        mx = lado * 48;
        my = -50 + Math.sin(t * 22 + i * Math.PI) * 6;
      } else if (expr === 'celebra') {        // baile ridículo
        mx = lado * (34 + Math.sin(t * 10 + i * Math.PI) * 14);
        my = -110 + Math.abs(Math.sin(t * 10 + i)) * 30;
      } else {                                // colgando y balanceándose al andar
        const balanceo = Math.sin(this.fase + (i ? Math.PI : 0)) * 12 * this.andando;
        mx = lado * (35 + Math.sin(t * 2 + i) * 1.5) + balanceo;
        my = -14 + Math.abs(balanceo) * 0.3;
      }
      m.vx = muelle(m.x, m.vx, mx, 180, 9, dt);
      m.vy = muelle(m.y, m.vy, my, 180, 9, dt);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    });
  }
}

// ---------- utilidades de color ----------
function mezclar(hex, conHex, k) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(conHex.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
  const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
  const bl = Math.round((a & 255) * (1 - k) + (b & 255) * k);
  return `rgb(${r},${g},${bl})`;
}
const aclarar = (c, k) => mezclar(c, '#ffffff', k);
const oscurecer = (c, k) => mezclar(c, '#000000', k);

function elipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}
function rellenarYBorde(ctx, relleno, grosor = 3) {
  ctx.fillStyle = relleno; ctx.fill();
  ctx.lineWidth = grosor; ctx.strokeStyle = LINEA; ctx.stroke();
}

/**
 * Dibuja un personaje con los PIES en (0,0) del contexto actual.
 * datos = { color, sombrero, cara, expr, anim, z, anillo, escala, transparencia,
 *           tipo (personaje del fútbol: rayo, muro, iman, canon, fantasma, hielo),
 *           camiseta (color del equipo), guantes (portero),
 *           rotas (piernas rotas tras una segada), yeso (piernas escayoladas),
 *           espaldas (visto de espaldas, con dorsal: cámara del penalti), dorsal }
 */
export function dibujarPersonaje(ctx, d) {
  const a = d.anim;
  const t = a.tiempo;
  const color = d.color || '#ff5a5f';
  const claro = aclarar(color, 0.4);
  const oscuro = oscurecer(color, 0.3);
  const em = d.emote || null;
  let expr = d.expr || 'feliz';
  if (em && expr === 'feliz') expr = { contento: 'celebra', aplauso: 'celebra', baile: 'celebra', sorpresa: 'susto' }[em] || expr;
  const z = d.z || 0;
  const tipo = d.tipo || null;
  // El aspecto delata el poder: Muro es enorme y cuadrado, Rayo flaco, Fantasma medio transparente
  const tamTipo = tipo === 'muro' ? 1.2 : 1;

  ctx.save();
  ctx.scale((d.escala || 1) * tamTipo, (d.escala || 1) * tamTipo);
  const alfa = (d.transparencia || 1) * (tipo === 'fantasma' ? 0.62 : 1);
  if (alfa < 1) ctx.globalAlpha = alfa;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ---- sombra en el suelo (más pequeña cuanto más alto salta) ----
  const fs = Math.max(0.35, 1 - z / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  elipse(ctx, 0, 0, 28 * fs, 10 * fs);
  ctx.fill();
  if (d.anillo) {
    ctx.strokeStyle = d.anillo; ctx.lineWidth = 4;
    elipse(ctx, 0, 0, 33, 13); ctx.stroke();
  }

  // ---- todo el cuerpo sube con el salto y es de gelatina ----
  ctx.translate(0, -z);
  const respira = Math.sin(t * 3) * 0.025 * (1 - a.andando);
  ctx.rotate(a.inc + (em === 'baile' ? Math.sin(t * 9) * 0.18 : 0) + (em === 'risa' || em === 'enfadado' ? Math.sin(t * 40) * 0.03 : 0));
  ctx.scale(1 + a.s + respira, 1 - a.s - respira);

  // ---- piernas cortitas (el fantasma no tiene: tiene una cola ondulada) ----
  if (tipo === 'fantasma') {
    ctx.beginPath();
    ctx.moveTo(-22, -30);
    for (let k = 0; k <= 8; k++) {
      const x = -22 + k * 5.5;
      ctx.lineTo(x, -4 + Math.sin(t * 8 + k * 1.3) * 4 + (k % 2 ? -5 : 0));
    }
    ctx.lineTo(22, -30);
    ctx.closePath();
    rellenarYBorde(ctx, color);
  }
  for (const lado of (tipo === 'fantasma' ? [] : [-1, 1])) {
    const ph = a.fase + (lado > 0 ? Math.PI : 0);
    let lev = Math.max(0, Math.sin(ph)) * 8 * a.andando;
    let paso = Math.cos(ph) * 6 * a.andando;
    if (a.enAire) { lev = 6 + Math.sin(t * 20 + lado) * 3; paso = lado * 6; } // patalea
    let px = lado * 11 + paso, py = -3 - lev;
    if (d.rotas) {
      // ¡piernas en zigzag! (dibujos animados: luego se curan)
      const rodX = lado * 22, rodY = -12;
      px = lado * 8; py = -2;
      ctx.strokeStyle = LINEA; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(lado * 9, -18); ctx.lineTo(rodX, rodY); ctx.lineTo(px, py); ctx.stroke();
      ctx.strokeStyle = oscuro; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(lado * 9, -18); ctx.lineTo(rodX, rodY); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = '#d90429';
      for (let k = 0; k < 3; k++) { elipse(ctx, rodX + Math.sin(k * 2.1) * 6, rodY + k * 4, 3.5, 3); ctx.fill(); }
      elipse(ctx, px + lado * 3, py + 1, 10, 6);
      rellenarYBorde(ctx, oscuro, 2.5);
      continue;
    }
    const colPierna = d.yeso ? '#f8f9fa' : oscuro;
    ctx.strokeStyle = LINEA; ctx.lineWidth = d.yeso ? 16 : 12;
    ctx.beginPath(); ctx.moveTo(lado * 9, -18); ctx.lineTo(px, py); ctx.stroke();
    ctx.strokeStyle = colPierna; ctx.lineWidth = d.yeso ? 11 : 7;
    ctx.beginPath(); ctx.moveTo(lado * 9, -18); ctx.lineTo(px, py); ctx.stroke();
    elipse(ctx, px + lado * 3, py + 1, 10, 6);
    rellenarYBorde(ctx, colPierna, 2.5);
  }

  // ---- peluca (va detrás de la cabeza) ----
  const cabX = -a.inc * 10 + Math.sin(t * 2.2) * 0.8;          // la cabeza va un poco retrasada
  const cabY = -76 + Math.sin(a.fase * 2) * 1.8 * a.andando;
  if (d.sombrero === 'peluca') dibujarPeluca(ctx, cabX, cabY, t);

  // ---- barriga (redonda; cuadrada si es Muro; estrecha si es Rayo) ----
  const cuerpo = () => {
    if (tipo === 'muro') { ctx.beginPath(); ctx.roundRect(-31, -60, 62, 56, 12); }
    else if (tipo === 'rayo') elipse(ctx, 0, -32, 19, 25);
    else elipse(ctx, 0, -32, 26, 24);
  };
  cuerpo();
  ctx.fillStyle = color; ctx.fill();
  if (d.camiseta) {
    // camiseta del equipo: pintamos la parte de abajo del cuerpo
    ctx.save(); cuerpo(); ctx.clip();
    ctx.fillStyle = d.camiseta; ctx.fillRect(-40, -47, 80, 50);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-40, -47, 80, 4);
    ctx.restore();
  } else {
    elipse(ctx, 0, -28, 16, 14);
    ctx.fillStyle = claro; ctx.fill();
  }
  cuerpo();
  ctx.lineWidth = 3; ctx.strokeStyle = LINEA; ctx.stroke();
  if (d.espaldas) {
    // de espaldas: el dorsal en la camiseta
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(String(d.dorsal || 10), 0, -30); ctx.fillText(String(d.dorsal || 10), 0, -30);
  } else if (tipo) dibujarEmblema(ctx, tipo, t);
  else {
    ctx.strokeStyle = oscuro; ctx.lineWidth = 2;               // ombligo
    ctx.beginPath(); ctx.arc(0, -26, 2.5, 0.2, Math.PI - 0.2); ctx.stroke();
  }

  // ---- brazos largos de goma ----
  a.manos.forEach((m, i) => {
    const lado = i === 0 ? -1 : 1;
    const hx = lado * 20, hy = -44;           // hombro
    // punto de control: a mitad de camino y "colgando" hacia abajo -> curva de fideo
    const cx = (hx + m.x) / 2 + lado * 6;
    const cy = (hy + m.y) / 2 + 16;
    for (const [col, gr] of [[LINEA, 11], [color, 6.5]]) {
      ctx.strokeStyle = col; ctx.lineWidth = gr;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(cx, cy, m.x, m.y); ctx.stroke();
    }
    if (d.guantes) {
      // guantes de portero: enormes
      elipse(ctx, m.x, m.y, 13, 14);
      rellenarYBorde(ctx, '#c0ff3e', 3);
      ctx.fillStyle = '#ff9f1c'; ctx.fillRect(m.x - 10, m.y + 7, 20, 5);
      ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(m.x - 4, m.y - 10); ctx.lineTo(m.x - 4, m.y - 2); ctx.moveTo(m.x + 3, m.y - 10); ctx.lineTo(m.x + 3, m.y - 2); ctx.stroke();
    } else {
      elipse(ctx, m.x, m.y, 8, 8);
      rellenarYBorde(ctx, claro, 2.5);
    }
    if (i === 1 && (em === 'peineta' || em === 'pulgar')) dibujarDedo(ctx, m.x, m.y - (d.guantes ? 6 : 0), d.guantes ? '#c0ff3e' : claro, em);
  });
  if (em === '67') {
    // "6" y "7" encima de cada mano, que suben y bajan
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = LINEA;
    a.manos.forEach((m, i) => { const txt = i === 0 ? '6' : '7'; ctx.strokeText(txt, m.x, m.y - 16); ctx.fillStyle = '#ffd23f'; ctx.fillText(txt, m.x, m.y - 16); });
  }

  // ---- cabeza ENORME ----
  ctx.save();
  ctx.translate(cabX, cabY);
  if (tipo === 'rayo') dibujarPeloPincho(ctx, t);
  if (tipo === 'muro') { ctx.beginPath(); ctx.roundRect(-36, -32, 72, 62, 14); }
  else if (tipo === 'rayo') elipse(ctx, 0, 0, 29, 32);
  else elipse(ctx, 0, 0, 33, 31);
  rellenarYBorde(ctx, color);
  if (tipo === 'hielo') {
    // carámbanos en la frente
    ctx.fillStyle = '#e0f7ff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-26, -18);
    for (let k = 0; k < 7; k++) { ctx.lineTo(-22 + k * 7.5, -10 + (k % 2 ? 0 : 6)); }
    ctx.lineTo(26, -18); ctx.quadraticCurveTo(0, -36, -26, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (d.espaldas) {
    // nuca: solo un remolino de pelo y las orejas
    ctx.strokeStyle = oscuro; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let k = 0; k < 22; k++) { const ang = k * 0.5, r = k * 0.45; ctx.lineTo(Math.cos(ang) * r, -14 + Math.sin(ang) * r); }
    ctx.stroke();
    for (const l of [-1, 1]) { elipse(ctx, l * 32, 2, 6, 9); rellenarYBorde(ctx, color, 2.5); }
    dibujarSombrero(ctx, d.sombrero, color, t);
    if (tipo === 'iman') dibujarImanCabeza(ctx, d.sombrero && d.sombrero !== 'ninguno');
    if (tipo === 'canon') dibujarMecha(ctx, t);
    ctx.restore();
    ctx.restore();
    return;
  }

  const foto = fotoCara(d.quien);
  if (foto) {
    // la cara de verdad, dentro de la cabeza (con un poco de gelatina al moverse)
    ctx.save();
    elipse(ctx, 0, 0, 31.5, 29.5); ctx.clip();
    ctx.drawImage(foto, -35, -35, 70, 70);
    ctx.restore();
    elipse(ctx, 0, 0, 33, 31); ctx.lineWidth = 3.5; ctx.strokeStyle = LINEA; ctx.stroke();
  } else {
  // mofletes
  ctx.fillStyle = 'rgba(255,120,150,0.45)';
  elipse(ctx, -21, 10, 7, 4.5); ctx.fill();
  elipse(ctx, 21, 10, 7, 4.5); ctx.fill();
  }

  if (!foto && !caraEmote(ctx, em, t, 'ojos')) dibujarOjos(ctx, a, expr, t);
  if (d.yeso) {
    // tirita en la cabeza
    ctx.save(); ctx.rotate(-0.4);
    ctx.fillStyle = '#ffe8cc'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-10, -30, 26, 9, 3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (!foto && !caraEmote(ctx, em, t, 'boca')) dibujarBoca(ctx, expr, t);
  dibujarCara(ctx, d.cara);
  dibujarSombrero(ctx, d.sombrero, color, t);
  if (tipo === 'iman') dibujarImanCabeza(ctx, d.sombrero && d.sombrero !== 'ninguno');
  if (tipo === 'canon') dibujarMecha(ctx, t);

  caraEmote(ctx, em, t, 'encima');
  // estrellitas de mareo dando vueltas
  if (expr === 'mareo') {
    for (let k = 0; k < 3; k++) {
      const ang = t * 5 + (k * Math.PI * 2) / 3;
      estrella(ctx, Math.cos(ang) * 34, -40 + Math.sin(ang) * 9, 7, '#ffe66d');
    }
  }
  ctx.restore();

  ctx.restore();
}

// ============================================================
//  EMOTES: el personaje hace el gesto
// ============================================================
// Dónde van las manos en cada emote (coordenadas del cuerpo; la cabeza está en (0,-76))
function poseEmote(em, lado, i, t) {
  switch (em) {
    case 'enfadado': return [lado * 46 + Math.sin(t * 30) * 4, -52 + Math.cos(t * 26) * 4];     // puños temblando
    case 'triste': return [lado * 15, -78 + Math.sin(t * 8 + i) * 3];                            // frotándose los ojos
    case 'peineta': return i === 1 ? [30, -112 + Math.sin(t * 4) * 2] : [-30, -22];
    case '67': return [lado * 44, -42 + Math.sin(t * 7 + i * Math.PI) * 20];                     // palmas arriba y abajo
    case 'risa': return [lado * 18, -28 + Math.sin(t * 22) * 2];                                 // manos en la barriga
    case 'sorpresa': return [lado * 30, -62];                                                    // manos en los mofletes
    case 'aplauso': return [lado * (5 + Math.abs(Math.sin(t * 9)) * 15), -48];
    case 'pulgar': return i === 1 ? [42, -54] : [-35, -14];
    case 'burla': return [lado * (38 + Math.sin(t * 14) * 5), -86];                               // manos en las orejas
    case 'dormido': return [lado * 30, -6];
    default: return null;   // contento y baile: el baile de celebrar
  }
}

// Dedo levantado (peineta) o pulgar arriba, en la mano (x, y)
function dibujarDedo(ctx, x, y, color, em) {
  ctx.save();
  ctx.translate(x, y);
  if (em === 'peineta') {
    ctx.beginPath(); ctx.roundRect(-3.5, -22, 7, 20, 3.5);
  } else {
    ctx.rotate(-0.25);
    ctx.beginPath(); ctx.roundRect(-4, -19, 8, 15, 4);
  }
  rellenarYBorde(ctx, color, 2.5);
  ctx.restore();
}

// Ojos, boca o cosas encima de la cabeza según el emote. Devuelve true si ha dibujado esa parte.
function caraEmote(ctx, em, t, parte) {
  if (!em) return false;
  ctx.lineWidth = 3; ctx.strokeStyle = LINEA; ctx.lineCap = 'round';
  if (parte === 'ojos') {
    if (em === 'risa' || em === 'burla') {
      // ojos cerrados de risa: ^ ^
      for (const [x, y] of [[-12, -6], [13, -8]]) { ctx.beginPath(); ctx.moveTo(x - 9, y + 3); ctx.lineTo(x, y - 5); ctx.lineTo(x + 9, y + 3); ctx.stroke(); }
      return true;
    }
    if (em === 'dormido') {
      for (const [x, y] of [[-12, -6], [13, -8]]) { ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.quadraticCurveTo(x, y + 6, x + 9, y); ctx.stroke(); }
      return true;
    }
    if (em === 'enfadado' || em === 'triste' || em === 'peineta' || em === 'pulgar') {
      // ojos normales (blancos y pupila) y luego las cejas
      for (const [x, y, r] of [[-12, -6, 12], [13, -8, 11]]) {
        elipse(ctx, x, y, r, r); rellenarYBorde(ctx, '#ffffff', 2.5);
        const guino = (em === 'pulgar' && x > 0) || (em === 'peineta' && x > 0);
        if (guino) {
          // guiño / mirada chulesca: medio párpado
          ctx.fillStyle = '#e8e3ff'; ctx.beginPath(); ctx.ellipse(x, y, r, r, 0, Math.PI, 0); ctx.fill();
          ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.stroke();
          if (em === 'pulgar') continue;
        }
        elipse(ctx, x, y + (em === 'triste' ? 3 : 1), 5, 5); ctx.fillStyle = LINEA; ctx.fill();
        const lado = x < 0 ? -1 : 1;
        ctx.lineWidth = 4; ctx.beginPath();
        if (em === 'enfadado') { ctx.moveTo(x - lado * 11, y - r - 8); ctx.lineTo(x + lado * 7, y - r + 2); }
        if (em === 'triste') { ctx.moveTo(x - lado * 10, y - r + 1); ctx.lineTo(x + lado * 8, y - r - 6); }
        ctx.stroke(); ctx.lineWidth = 3;
      }
      return true;
    }
    return false;
  }
  if (parte === 'boca') {
    if (em === 'enfadado') {
      ctx.beginPath(); ctx.roundRect(-11, 12, 22, 8, 3); rellenarYBorde(ctx, '#ffffff', 2.5);
      ctx.beginPath(); for (const x of [-5, 0, 5]) { ctx.moveTo(x, 12); ctx.lineTo(x, 20); } ctx.lineWidth = 1.5; ctx.stroke();
      return true;
    }
    if (em === 'triste') { ctx.beginPath(); ctx.moveTo(-10, 20); ctx.quadraticCurveTo(0, 10, 10, 20); ctx.stroke(); return true; }
    if (em === 'peineta' || em === '67') { ctx.beginPath(); ctx.moveTo(-9, 15); ctx.quadraticCurveTo(3, 20, 11, 11); ctx.stroke(); return true; }
    if (em === 'dormido') { elipse(ctx, 2, 16, 4, 4 + Math.sin(t * 2) * 1.5); rellenarYBorde(ctx, '#5a1020', 2); return true; }
    if (em === 'risa') {
      elipse(ctx, 0, 16, 13, 9 + Math.abs(Math.sin(t * 22)) * 3); rellenarYBorde(ctx, '#5a1020', 2.5);
      elipse(ctx, 0, 21, 6, 3); ctx.fillStyle = '#ff7b9c'; ctx.fill();
      return true;
    }
    if (em === 'burla') {
      ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(10, 12); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-6, 12, 12, 14 + Math.sin(t * 16) * 2, 6); rellenarYBorde(ctx, '#ff7b9c', 2.5);
      return true;
    }
    return false;
  }
  // encima: cosas alrededor de la cabeza
  if (em === 'enfadado') {
    ctx.fillStyle = 'rgba(255,40,40,0.25)'; elipse(ctx, 0, 0, 33, 31); ctx.fill();
    for (const l of [-1, 1]) {
      const sube = (t * 1.6 + (l > 0 ? 0.5 : 0)) % 1;
      ctx.globalAlpha = 1 - sube; ctx.fillStyle = '#ffffff';
      elipse(ctx, l * (30 + sube * 10), -30 - sube * 30, 7 + sube * 6, 6 + sube * 5); ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (em === 'triste') {
    ctx.fillStyle = '#4cc9f0';
    for (const [x, y] of [[-14, 4], [14, 2]]) {
      for (let k = 0; k < 3; k++) {
        const c = (t * 1.5 + k / 3) % 1;
        elipse(ctx, x + (x < 0 ? -1 : 1) * c * 6, y + c * 34, 3, 4.5); ctx.fill();
      }
    }
  } else if (em === 'risa') {
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4;
    const y = -52 - Math.abs(Math.sin(t * 10)) * 6;
    ctx.strokeText('JA JA JA', 0, y); ctx.fillStyle = '#ffd23f'; ctx.fillText('JA JA JA', 0, y);
  } else if (em === 'dormido') {
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4;
    for (let k = 0; k < 3; k++) {
      const c = (t * 0.7 + k / 3) % 1;
      ctx.globalAlpha = 1 - c;
      ctx.strokeText('z', 30 + c * 20, -36 - c * 40); ctx.fillStyle = '#ffffff'; ctx.fillText('z', 30 + c * 20, -36 - c * 40);
    }
    ctx.globalAlpha = 1;
  } else if (em === 'sorpresa') {
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5;
    ctx.strokeText('!', 0, -48); ctx.fillStyle = '#ff4d6d'; ctx.fillText('!', 0, -48);
  }
  return true;
}

// ---------- ojos saltones ----------
function dibujarOjos(ctx, a, expr, t) {
  const ojos = [{ x: -12, y: -6, r: 13 }, { x: 13, y: -8, r: 11.5 }]; // uno más grande: más gracioso
  const susto = expr === 'susto';
  for (const o of ojos) {
    const r = o.r * (susto ? 1.22 : 1);
    // blanco del ojo
    elipse(ctx, o.x, o.y, r, r * 1.05);
    rellenarYBorde(ctx, '#ffffff', 2.5);

    if (expr === 'mareo') {
      // ojos en espiral
      ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 40; k++) {
        const ang = k * 0.45 - t * 8;
        const rr = (k / 40) * (r - 2);
        const px = o.x + Math.cos(ang) * rr, py = o.y + Math.sin(ang) * rr;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      continue;
    }
    if (a.parpadeo > 0) {
      // párpado cerrado
      elipse(ctx, o.x, o.y, r + 1, r * 1.05 + 1);
      ctx.fillStyle = '#e8e3ff'; ctx.fill();
      ctx.strokeStyle = LINEA; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(o.x - r + 2, o.y); ctx.quadraticCurveTo(o.x, o.y + 5, o.x + r - 2, o.y); ctx.stroke();
      continue;
    }
    // pupila
    const pr = susto ? 3.5 : 5.5;
    const max = r - pr - 2;
    const px = o.x + a.ojo.x * max, py = o.y + a.ojo.y * max;
    elipse(ctx, px, py, pr, pr);
    ctx.fillStyle = LINEA; ctx.fill();
    elipse(ctx, px - pr * 0.35, py - pr * 0.4, pr * 0.35, pr * 0.35);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    // cejas de esfuerzo
    if (expr === 'esfuerzo') {
      ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
      const lado = o.x < 0 ? -1 : 1;
      ctx.beginPath(); ctx.moveTo(o.x - lado * 10, o.y - r - 6); ctx.lineTo(o.x + lado * 6, o.y - r + 1); ctx.stroke();
    }
  }
}

// ---------- boca ----------
function dibujarBoca(ctx, expr, t) {
  ctx.lineWidth = 2.5; ctx.strokeStyle = LINEA;
  if (expr === 'susto') {
    elipse(ctx, 0, 17, 7, 9 + Math.sin(t * 30) * 0.8);
    rellenarYBorde(ctx, '#5a1020', 2.5);
  } else if (expr === 'esfuerzo') {
    // dientes apretados
    ctx.beginPath(); ctx.roundRect(-11, 11, 22, 10, 4);
    rellenarYBorde(ctx, '#ffffff', 2.5);
    ctx.beginPath();
    for (const x of [-5.5, 0, 5.5]) { ctx.moveTo(x, 11); ctx.lineTo(x, 21); }
    ctx.moveTo(-11, 16); ctx.lineTo(11, 16);
    ctx.lineWidth = 1.5; ctx.stroke();
  } else if (expr === 'mareo') {
    ctx.beginPath();
    for (let x = -11; x <= 11; x += 1) {
      const y = 16 + Math.sin(x * 0.6 + t * 6) * 2.5;
      if (x === -11) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    // sonrisa abierta (más grande si celebra)
    const g = expr === 'celebra' ? 1.35 : 1;
    ctx.beginPath();
    ctx.moveTo(-11 * g, 10);
    ctx.quadraticCurveTo(0, 10 + 18 * g, 11 * g, 10);
    ctx.closePath();
    rellenarYBorde(ctx, '#5a1020', 2.5);
    elipse(ctx, 0, 10 + 9 * g, 5 * g, 3 * g);   // lengua
    ctx.fillStyle = '#ff7b9c'; ctx.fill();
  }
}

// ---------- accesorios de la cara ----------
function dibujarCara(ctx, cara) {
  if (cara === 'bigote') {
    ctx.fillStyle = '#4a2c1a'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
    for (const l of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(l * 8, 1, l * 18, 3, l * 22, 9);
      ctx.bezierCurveTo(l * 25, 12, l * 26, 6, l * 23, 4);
      ctx.bezierCurveTo(l * 25, 13, l * 14, 14, 0, 11);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (cara === 'gafas') {
    ctx.fillStyle = '#111'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-27, -16, 24, 17, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(2, -17, 24, 17, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(2, -9); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-23, -12); ctx.lineTo(-17, -12); ctx.moveTo(6, -13); ctx.lineTo(12, -13); ctx.stroke();
  } else if (cara === 'nariz') {
    elipse(ctx, 0, 4, 7, 7);
    rellenarYBorde(ctx, '#ff2d2d', 2.5);
    elipse(ctx, -2, 2, 2, 2); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  } else if (cara === 'barba') {
    // barbaza que rodea la boca
    ctx.beginPath();
    ctx.moveTo(-30, 2);
    ctx.quadraticCurveTo(-30, 40, 0, 44);
    ctx.quadraticCurveTo(30, 40, 30, 2);
    ctx.quadraticCurveTo(20, 16, 12, 10);
    ctx.quadraticCurveTo(0, 26, -12, 10);
    ctx.quadraticCurveTo(-20, 16, -30, 2);
    ctx.closePath();
    rellenarYBorde(ctx, '#6b3e26', 2.5);
    ctx.strokeStyle = '#4a2a18'; ctx.lineWidth = 1.5;
    for (const [x, y] of [[-20, 22], [-8, 32], [6, 34], [18, 24]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y + 6); ctx.stroke(); }
  } else if (cara === 'monoculo') {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(13, -8, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = LINEA; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(13, -8, 15.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5;          // cadenita
    ctx.beginPath(); ctx.moveTo(25, 0); ctx.quadraticCurveTo(32, 20, 22, 34); ctx.stroke();
  } else if (cara === 'parche') {
    ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-32, -18); ctx.lineTo(30, -2); ctx.stroke();
    elipse(ctx, -12, -6, 13, 12);
    rellenarYBorde(ctx, '#1b1b1b', 2.5);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('☠', -12, -6);
  } else if (cara === 'gafas3d') {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-30, -19, 60, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,40,60,0.75)'; ctx.fillRect(-26, -15, 22, 14);
    ctx.fillStyle = 'rgba(40,160,255,0.75)'; ctx.fillRect(4, -15, 22, 14);
  }
}

// ---------- sombreros ----------
function dibujarSombrero(ctx, s, _color, t = 0) {
  if (s === 'vikingo') {
    for (const l of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(l * 22, -26);
      ctx.quadraticCurveTo(l * 44, -34, l * 40, -62);
      ctx.quadraticCurveTo(l * 36, -42, l * 16, -36);
      ctx.closePath();
      rellenarYBorde(ctx, '#fff3d6', 2.5);
    }
    ctx.beginPath(); ctx.arc(0, -20, 28, Math.PI, 0); ctx.closePath();
    rellenarYBorde(ctx, '#9aa1b0');
    ctx.fillStyle = '#c9a227'; ctx.fillRect(-28, -24, 56, 7);
    ctx.strokeStyle = LINEA; ctx.lineWidth = 2; ctx.strokeRect(-28, -24, 56, 7);
    for (const x of [-18, -6, 6, 18]) { elipse(ctx, x, -20.5, 1.8, 1.8); ctx.fillStyle = '#fff'; ctx.fill(); }
  } else if (s === 'pirata') {
    ctx.beginPath();
    ctx.moveTo(-40, -22);
    ctx.quadraticCurveTo(-30, -62, 0, -56);
    ctx.quadraticCurveTo(30, -62, 40, -22);
    ctx.quadraticCurveTo(0, -34, -40, -22);
    ctx.closePath();
    rellenarYBorde(ctx, '#1b1b1b');
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-36, -28, 72, 3);
    ctx.fillStyle = '#ffffff';
    elipse(ctx, 0, -44, 6, 5.5); ctx.fill();
    ctx.fillStyle = '#1b1b1b'; elipse(ctx, -2, -45, 1.4, 1.4); ctx.fill(); elipse(ctx, 2, -45, 1.4, 1.4); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, -34); ctx.lineTo(8, -40); ctx.moveTo(8, -34); ctx.lineTo(-8, -40); ctx.stroke();
  } else if (s === 'chef') {
    ctx.beginPath(); ctx.roundRect(-20, -42, 40, 18, 3); rellenarYBorde(ctx, '#ffffff');
    for (const [x, y, r] of [[-16, -52, 13], [0, -60, 16], [16, -52, 13]]) { elipse(ctx, x, y, r, r); rellenarYBorde(ctx, '#ffffff'); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-18, -46, 36, 8);
  } else if (s === 'helice') {
    ctx.beginPath(); ctx.arc(0, -20, 29, Math.PI, 0); ctx.closePath();
    ctx.save(); ctx.clip();
    for (let k = 0; k < 4; k++) { ctx.fillStyle = ['#ff4d6d', '#ffd23f', '#4cc9f0', '#7ae582'][k]; ctx.fillRect(-30 + k * 15, -52, 15, 34); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, -20, 29, Math.PI, 0); ctx.closePath();
    ctx.lineWidth = 3; ctx.strokeStyle = LINEA; ctx.stroke();
    ctx.fillStyle = LINEA; ctx.fillRect(-1.5, -58, 3, 10);
    // la hélice gira
    const g = Math.cos(t * 14);
    ctx.save(); ctx.translate(0, -58); ctx.scale(g, 1);
    elipse(ctx, -12, 0, 12, 3.5); rellenarYBorde(ctx, '#ff4d6d', 2);
    elipse(ctx, 12, 0, 12, 3.5); rellenarYBorde(ctx, '#4cc9f0', 2);
    ctx.restore();
  } else if (s === 'cresta') {
    ctx.beginPath();
    ctx.moveTo(-14, -26);
    for (let k = 0; k < 6; k++) {
      const x = -14 + k * 5.6;
      ctx.lineTo(x + 2.8, -62 - Math.sin(k * 1.3 + t * 3) * 3 + Math.abs(k - 2.5) * 5);
      ctx.lineTo(x + 5.6, -30);
    }
    ctx.closePath();
    rellenarYBorde(ctx, '#80ed99', 2.5);
  } else if (s === 'mago') {
    ctx.beginPath();
    ctx.moveTo(-26, -24);
    ctx.lineTo(-2, -78);
    ctx.quadraticCurveTo(10, -84, 22, -72);
    ctx.quadraticCurveTo(10, -72, 6, -64);
    ctx.lineTo(26, -24);
    ctx.closePath();
    rellenarYBorde(ctx, '#3a2d9c');
    elipse(ctx, 0, -24, 36, 7); rellenarYBorde(ctx, '#3a2d9c');
    estrella(ctx, -4, -46, 5, '#ffd23f'); estrella(ctx, 9, -34, 3.5, '#ffd23f'); estrella(ctx, 4, -60, 3, '#ffffff');
  } else if (s === 'copa') {
    ctx.save(); ctx.rotate(-0.12);
    ctx.beginPath(); ctx.roundRect(-17, -66, 34, 38, 3); rellenarYBorde(ctx, '#222233');
    ctx.fillStyle = '#e63946'; ctx.fillRect(-16, -36, 32, 7);
    elipse(ctx, 0, -28, 28, 6); rellenarYBorde(ctx, '#222233');
    ctx.restore();
  } else if (s === 'gorra') {
    ctx.beginPath(); ctx.arc(0, -20, 29, Math.PI, 0); ctx.closePath();
    rellenarYBorde(ctx, '#2a9d8f');
    elipse(ctx, 22, -20, 22, 5, 0.1); rellenarYBorde(ctx, '#21867a');
    elipse(ctx, 0, -49, 4, 4); rellenarYBorde(ctx, '#e9c46a', 2);
  } else if (s === 'corona') {
    ctx.beginPath();
    ctx.moveTo(-20, -24); ctx.lineTo(-22, -52); ctx.lineTo(-11, -38); ctx.lineTo(0, -58);
    ctx.lineTo(11, -38); ctx.lineTo(22, -52); ctx.lineTo(20, -24); ctx.closePath();
    rellenarYBorde(ctx, '#ffd23f');
    for (const [x, y, c] of [[-10, -31, '#e63946'], [0, -33, '#3ec1ff'], [10, -31, '#7ae582']]) {
      elipse(ctx, x, y, 3.5, 3.5); rellenarYBorde(ctx, c, 1.5);
    }
  } else if (s === 'fiesta') {
    ctx.save(); ctx.rotate(0.18);
    ctx.beginPath(); ctx.moveTo(-15, -25); ctx.lineTo(0, -72); ctx.lineTo(15, -25); ctx.closePath();
    ctx.save(); ctx.clip();
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? '#ff70c8' : '#3ec1ff';
      ctx.fillRect(-20, -75 + k * 9, 40, 9);
    }
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = LINEA; ctx.stroke();
    elipse(ctx, 0, -74, 6, 6); rellenarYBorde(ctx, '#ffd23f', 2.5);
    ctx.restore();
  }
}

// Todos los accesorios de la cabeza, para usarlos fuera del personaje normal
// (la marioneta, las ventanillas de la nave, el podio...). (0,0) = centro de la cabeza; radio ~32.
export function dibujarAccesorios(ctx, sombrero, cara, t = 0, conCara = true) {
  if (sombrero === 'peluca') dibujarPeluca(ctx, 0, 0, t);
  if (conCara && cara) dibujarCara(ctx, cara);
  if (sombrero && sombrero !== 'peluca') dibujarSombrero(ctx, sombrero, null, t);
}

function dibujarPeluca(ctx, cx, cy, t) {
  const bolas = 11;
  for (let k = 0; k < bolas; k++) {
    const ang = Math.PI * 1.05 + (k / (bolas - 1)) * Math.PI * 0.9 - Math.PI * 0.03;
    const r = 34 + Math.sin(k * 2.3) * 3;
    const x = cx + Math.cos(ang) * r;
    const y = cy - 6 + Math.sin(ang) * r * 0.95 + Math.sin(t * 3 + k) * 0.8;
    elipse(ctx, x, y, 15, 15);
    rellenarYBorde(ctx, '#8e44ad', 2.5);
  }
  elipse(ctx, cx, cy - 22, 30, 22);
  ctx.fillStyle = '#8e44ad'; ctx.fill();
}

export function estrella(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const ang = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = LINEA; ctx.stroke();
}

/** Dibuja un personaje quieto en un canvas pequeño (para listas y premios) */
export function retrato(canvas, jugador, expr = 'feliz') {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Tamaño en pantalla (si la pantalla aún está oculta, lo leemos del CSS)
  const css = getComputedStyle(canvas);
  const w = canvas.clientWidth || parseFloat(css.width) || 40;
  const h = canvas.clientHeight || parseFloat(css.height) || 46;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const anim = new AnimPersonaje();
  for (let i = 0; i < 40; i++) anim.actualizar(0.02, { expr }); // que las manos lleguen a su pose
  anim.parpadeo = 0;
  anim.ojo.x = 0.3; anim.ojo.y = 0.2;
  const escala = h / 165;
  ctx.translate(w / 2, h - 8 * escala);
  dibujarPersonaje(ctx, { ...jugador, anim, expr, escala });
}

// ---------- detalles de los personajes del fútbol ----------
function dibujarEmblema(ctx, tipo, t) {
  ctx.save();
  ctx.translate(0, -27);
  ctx.lineWidth = 2; ctx.strokeStyle = LINEA;
  if (tipo === 'rayo') {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(3, -12); ctx.lineTo(-6, 1); ctx.lineTo(0, 1); ctx.lineTo(-3, 12); ctx.lineTo(7, -2); ctx.lineTo(1, -2); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (tipo === 'muro') {
    ctx.fillStyle = '#c0583a';
    for (const [x, y] of [[-10, -8], [1, -8], [-5, -1], [6, -1], [-10, 6], [1, 6]]) { ctx.fillRect(x, y, 10, 6); ctx.strokeRect(x, y, 10, 6); }
  } else if (tipo === 'iman') {
    ctx.lineWidth = 6; ctx.strokeStyle = LINEA;
    ctx.beginPath(); ctx.arc(0, -2, 8, Math.PI, 0, true); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = '#e63946';
    ctx.beginPath(); ctx.arc(0, -2, 8, Math.PI, 0, true); ctx.stroke();
    ctx.fillStyle = '#ddd'; ctx.fillRect(-10, -4, 4, 5); ctx.fillRect(6, -4, 4, 5);
  } else if (tipo === 'canon') {
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff9f1c'; ctx.beginPath(); ctx.arc(6, -8, 2.5 + Math.sin(t * 20), 0, 7); ctx.fill();
  } else if (tipo === 'fantasma') {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -3, 8, Math.PI, 0); ctx.lineTo(8, 7); ctx.lineTo(4, 4); ctx.lineTo(0, 7); ctx.lineTo(-4, 4); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(-3, -3, 1.5, 0, 7); ctx.arc(3, -3, 1.5, 0, 7); ctx.fill();
  } else if (tipo === 'hielo') {
    ctx.strokeStyle = '#e0f7ff'; ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * -9, Math.sin(a) * -9); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.stroke(); }
  }
  ctx.restore();
}

function dibujarPeloPincho(ctx, t) {
  // pelo de punta, como si le hubiera caído un rayo
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-26, -14);
  const puntas = 6;
  for (let k = 0; k <= puntas; k++) {
    const ang = Math.PI + (k / puntas) * Math.PI;
    const largo = 52 + (k % 2 ? 0 : 10) + Math.sin(t * 6 + k) * 2;
    ctx.lineTo(Math.cos(ang) * largo * 0.62, Math.sin(ang) * largo * 0.85 - 8);
    ctx.lineTo(Math.cos(ang + 0.25) * 28, Math.sin(ang + 0.25) * 28 - 6);
  }
  ctx.lineTo(26, -14);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

function dibujarImanCabeza(ctx, conSombrero) {
  ctx.save();
  ctx.translate(conSombrero ? 30 : 0, conSombrero ? -22 : -34);
  ctx.rotate(conSombrero ? 0.5 : 0);
  ctx.lineCap = 'butt';
  ctx.lineWidth = 12; ctx.strokeStyle = LINEA;
  ctx.beginPath(); ctx.arc(0, 0, 13, Math.PI, 0); ctx.stroke();
  ctx.lineWidth = 8; ctx.strokeStyle = '#e63946';
  ctx.beginPath(); ctx.arc(0, 0, 13, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#dee2e6'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
  ctx.fillRect(-19, 0, 12, 7); ctx.strokeRect(-19, 0, 12, 7);
  ctx.fillRect(7, 0, 12, 7); ctx.strokeRect(7, 0, 12, 7);
  ctx.restore();
}

function dibujarMecha(ctx, t) {
  // mecha de bomba en la cabeza, con chispas
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(18, -24); ctx.quadraticCurveTo(30, -42, 24, -50); ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const a = t * 15 + k * 1.6;
    ctx.fillStyle = k % 2 ? '#ffd23f' : '#ff5a3c';
    ctx.beginPath(); ctx.arc(24 + Math.cos(a) * 5, -51 + Math.sin(a) * 5, 2.5, 0, 7); ctx.fill();
  }
}
