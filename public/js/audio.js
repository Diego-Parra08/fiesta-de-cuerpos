// ============================================================
//  audio.js — Sonidos cómicos generados con Web Audio
// ------------------------------------------------------------
//  No hay archivos de sonido: cada sonido es un oscilador
//  (una onda) o un poco de "ruido" cuyo tono y volumen
//  cambiamos muy rápido. Por ejemplo, "boing" = un tono que
//  sube de golpe y baja temblando.
//
//  OJO: los navegadores no dejan sonar nada hasta que el
//  usuario toca la pantalla. Por eso hay que llamar a
//  desbloquearAudio() dentro de un toque.
// ============================================================

let ctx = null;
let maestro = null;
let ruidoBuffer = null;

export function desbloquearAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    maestro = ctx.createGain();
    maestro.gain.value = 0.55;
    maestro.connect(ctx.destination);
    // 1 segundo de ruido blanco, para golpes y "plofs"
    ruidoBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const datos = ruidoBuffer.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

const listo = () => ctx && ctx.state === 'running';

// Un "tono": onda que va de f0 a f1 en 'dur' segundos
function tono({ tipo = 'sine', f0, f1 = f0, dur = 0.15, vol = 0.5, retraso = 0, curva = 'exp' }) {
  const t0 = ctx.currentTime + retraso;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(f0, t0);
  if (curva === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  else osc.frequency.linearRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(maestro);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
  return osc;
}

function ruido({ dur = 0.15, vol = 0.5, f0 = 1200, f1 = 200, retraso = 0 }) {
  const t0 = ctx.currentTime + retraso; vol = Math.max(0.0002, vol);
  const src = ctx.createBufferSource();
  src.buffer = ruidoBuffer;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.setValueAtTime(f0, t0);
  filtro.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filtro).connect(g).connect(maestro);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export const sonido = {
  boing(vol = 1) {
    if (!listo()) return;
    const osc = tono({ tipo: 'sine', f0: 140, f1: 520, dur: 0.09, vol: 0.5 * vol });
    tono({ tipo: 'sine', f0: 520, f1: 260, dur: 0.22, vol: 0.4 * vol, retraso: 0.08 });
    // vibrato: un oscilador lento que hace temblar el tono
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 28; lg.gain.value = 40;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(); lfo.stop(ctx.currentTime + 0.1);
  },
  plof(vol = 1) {
    if (!listo()) return;
    ruido({ dur: 0.18, vol: 0.7 * vol, f0: 1500, f1: 150 });
    tono({ tipo: 'sine', f0: 160, f1: 45, dur: 0.2, vol: 0.7 * vol });
  },
  // ---- minijuegos nuevos (patata, balón prisionero, escondite, topo, asedio) ----
  bip(f = 900, vol = 1) { if (!listo()) return; tono({ tipo: 'square', f0: f, f1: f, dur: 0.06, vol: 0.16 * vol, curva: 'lin' }); },
  campana(vol = 1) { if (!listo()) return; for (const [k, r] of [[0, 0], [1, 0.32], [2, 0.64]]) for (const [f, v] of [[1318, 0.3], [2637, 0.14], [3951, 0.07]]) tono({ tipo: 'sine', f0: f, f1: f * 0.995, dur: 0.9, vol: v * vol, retraso: r + k * 0 }); },
  timbre(vol = 1) { if (!listo()) return; tono({ tipo: 'sine', f0: 1568, f1: 1560, dur: 0.5, vol: 0.3 * vol }); tono({ tipo: 'sine', f0: 3136, f1: 3130, dur: 0.3, vol: 0.12 * vol }); },
  pelotazo(vol = 1) { if (!listo()) return; tono({ tipo: 'sine', f0: 310, f1: 90, dur: 0.13, vol: 0.7 * vol }); ruido({ dur: 0.07, vol: 0.5 * vol, f0: 1900, f1: 300 }); },
  atrapa(vol = 1) { if (!listo()) return; ruido({ dur: 0.06, vol: 0.4 * vol, f0: 1400, f1: 500 }); [784, 1175].forEach((f, i) => tono({ tipo: 'triangle', f0: f, dur: 0.12, vol: 0.28 * vol, retraso: 0.03 + i * 0.08 })); },
  chisporroteo(vol = 1) { if (!listo()) return; for (let k = 0; k < 4; k++) ruido({ dur: 0.05, vol: 0.2 * vol, f0: 6000, f1: 2500, retraso: k * 0.07 }); },
  derrumbe(vol = 1) { if (!listo()) return; ruido({ dur: 0.7, vol: 0.8 * vol, f0: 900, f1: 60 }); for (let k = 0; k < 4; k++) tono({ tipo: 'triangle', f0: 150 - k * 14, f1: 50, dur: 0.12, vol: 0.45 * vol, retraso: k * 0.09 }); },
  maullido(vol = 1, tono = 1) { if (!listo()) return; const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = ctx.currentTime; o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 4; o.frequency.setValueAtTime(330 * tono, t); o.frequency.linearRampToValueAtTime(620 * tono, t + 0.22); o.frequency.linearRampToValueAtTime(300 * tono, t + 0.85); f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1900, t + 0.25); f.frequency.linearRampToValueAtTime(600, t + 0.85); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.7 * vol, t + 0.08); g.gain.linearRampToValueAtTime(0.55 * vol, t + 0.5); g.gain.linearRampToValueAtTime(0.0001, t + 0.9); o.connect(f); f.connect(g); g.connect(maestro); o.start(t); o.stop(t + 0.95); },
  susurro(vol = 1) { if (!listo()) return; tono({ tipo: 'sine', f0: 620, f1: 240, dur: 0.5, vol: 0.22 * vol }); ruido({ dur: 0.4, vol: 0.12 * vol, f0: 2200, f1: 700 }); },
  silbido(vol = 1) { if (!listo()) return; tono({ tipo: 'sine', f0: 1100, f1: 1900, dur: 0.16, vol: 0.22 * vol }); tono({ tipo: 'sine', f0: 1900, f1: 900, dur: 0.3, vol: 0.22 * vol, retraso: 0.18 }); },
  toc(vol = 1) {
    if (!listo()) return;
    tono({ tipo: 'triangle', f0: 420, f1: 160, dur: 0.07, vol: 0.4 * vol });
  },
  pum(vol = 1) {
    if (!listo()) return;
    tono({ tipo: 'sine', f0: 110, f1: 40, dur: 0.14, vol: 0.6 * vol });
    ruido({ dur: 0.05, vol: 0.3 * vol, f0: 3000, f1: 800 });
  },
  espada(vol = 1) { // la hoja cortando el aire, con un brillo de cristal
    if (!listo()) return;
    ruido({ dur: 0.22, vol: 0.55 * vol, f0: 900, f1: 5200 });
    tono({ tipo: 'triangle', f0: 2100, f1: 3300, dur: 0.2, vol: 0.09 * vol, retraso: 0.05 }); tono({ tipo: 'sine', f0: 4200, f1: 3900, dur: 0.35, vol: 0.05 * vol, retraso: 0.08 });
  },
  tajo(vol = 1) { // la espada da en alguien
    if (!listo()) return;
    ruido({ dur: 0.12, vol: 0.9 * vol, f0: 3800, f1: 260 }); ruido({ dur: 0.3, vol: 0.45 * vol, f0: 700, f1: 90 });
    tono({ tipo: 'sawtooth', f0: 170, f1: 48, dur: 0.17, vol: 0.32 * vol });
  },
  cae(vol = 1) { // un cuerpo contra el suelo
    if (!listo()) return;
    ruido({ dur: 0.16, vol: 0.6 * vol, f0: 420, f1: 70 }); tono({ tipo: 'sine', f0: 105, f1: 42, dur: 0.2, vol: 0.5 * vol });
  },
  cuerda(vol = 1) { // la cuerda de la ballesta al soltarse
    if (!listo()) return;
    tono({ tipo: 'triangle', f0: 260, f1: 120, dur: 0.16, vol: 0.32 * vol }); ruido({ dur: 0.05, vol: 0.4 * vol, f0: 2600, f1: 700 });
  },
  clac(vol = 1) { // la cuerda enganchada
    if (!listo()) return;
    ruido({ dur: 0.035, vol: 0.5 * vol, f0: 4200, f1: 1500 }); tono({ tipo: 'square', f0: 640, f1: 420, dur: 0.04, vol: 0.12 * vol }); tono({ tipo: 'square', f0: 900, f1: 700, dur: 0.03, vol: 0.09 * vol, retraso: 0.05 });
  },
  fiu(vol = 1) { // empujón
    if (!listo()) return;
    ruido({ dur: 0.16, vol: 0.25 * vol, f0: 4000, f1: 600 });
  },
  portal(vol = 1) { // fiuuuu con temblor
    if (!listo()) return;
    const osc = tono({ tipo: 'sine', f0: 250, f1: 1400, dur: 0.35, vol: 0.3 * vol });
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 18; lg.gain.value = 60;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(); lfo.stop(ctx.currentTime + 0.36);
  },
  gol() { // el público grita
    if (!listo()) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = ruidoBuffer; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6);
    src.connect(f).connect(g).connect(maestro); src.start(t0); src.stop(t0 + 2.7);
    [523, 659, 784, 1046].forEach((fr, i) => tono({ tipo: 'square', f0: fr, dur: 0.18, vol: 0.12, retraso: i * 0.12, curva: 'lin' }));
  },
  canon() {
    if (!listo()) return;
    ruido({ dur: 0.5, vol: 0.9, f0: 2500, f1: 80 });
    tono({ tipo: 'sine', f0: 120, f1: 30, dur: 0.5, vol: 0.9 });
  },
  hielo() {
    if (!listo()) return;
    ruido({ dur: 0.12, vol: 0.5, f0: 8000, f1: 3000 });
    [2093, 2637, 3136].forEach((fr, i) => tono({ tipo: 'sine', f0: fr, dur: 0.15, vol: 0.15, retraso: 0.05 + i * 0.06 }));
  },
  caja(vol = 1) {
    if (!listo()) return;
    [660, 880, 1320].forEach((fr, i) => tono({ tipo: 'triangle', f0: fr, dur: 0.1, vol: 0.25 * vol, retraso: i * 0.07 }));
  },
  poder(tipo, vol = 1) {
    if (!listo()) return;
    if (tipo === 'fantasma') { tono({ tipo: 'sine', f0: 400, f1: 250, dur: 0.6, vol: 0.3 * vol, curva: 'lin' }); return; }
    if (tipo === 'muro') { tono({ tipo: 'square', f0: 90, f1: 60, dur: 0.25, vol: 0.3 * vol }); return; }
    if (tipo === 'hielo') { this.hielo(); return; }
    tono({ tipo: 'sawtooth', f0: 200, f1: 900, dur: 0.25, vol: 0.15 * vol });
  },
  crack() { // ¡crac! + grito
    if (!listo()) return;
    ruido({ dur: 0.08, vol: 1, f0: 6000, f1: 1500 });
    tono({ tipo: 'square', f0: 900, f1: 300, dur: 0.06, vol: 0.4, retraso: 0.05 });
    const osc = tono({ tipo: 'sawtooth', f0: 700, f1: 260, dur: 0.9, vol: 0.18, retraso: 0.15 });
    const lfo = ctx.createOscillator(); const lg = ctx.createGain();
    lfo.frequency.value = 9; lg.gain.value = 40; lfo.connect(lg).connect(osc.frequency);
    lfo.start(); lfo.stop(ctx.currentTime + 1.1);
  },
  sirena() { // ambulancia de dibujos
    if (!listo()) return;
    for (let k = 0; k < 4; k++) tono({ tipo: 'square', f0: k % 2 ? 700 : 950, dur: 0.22, vol: 0.08, retraso: k * 0.24, curva: 'lin' });
  },
  laser(vol = 1, grave = false) {
    if (!listo()) return;
    tono({ tipo: 'square', f0: grave ? 600 : 1400, f1: grave ? 200 : 300, dur: 0.12, vol: 0.12 * vol });
  },
  zap() {
    if (!listo()) return;
    tono({ tipo: 'sawtooth', f0: 1800, f1: 600, dur: 0.15, vol: 0.15 });
    ruido({ dur: 0.1, vol: 0.2, f0: 6000, f1: 2000 });
  },
  boom(vol = 1) {
    if (!listo()) return;
    ruido({ dur: 0.6 * vol + 0.2, vol: 0.8 * vol, f0: 1200, f1: 60 });
    tono({ tipo: 'sine', f0: 90, f1: 30, dur: 0.5, vol: 0.6 * vol });
  },
  // para la presentación del fútbol: tambor grande, latido, y un zumbido que va subiendo
  tambor(vol = 1) {
    if (!listo()) return;
    tono({ tipo: 'sine', f0: 105, f1: 36, dur: 0.85, vol: 0.9 * vol }); tono({ tipo: 'triangle', f0: 210, f1: 60, dur: 0.22, vol: 0.3 * vol });
    ruido({ dur: 0.35, vol: 0.45 * vol, f0: 900, f1: 90 });
  },
  latido(vol = 1) {
    if (!listo()) return;
    tono({ tipo: 'sine', f0: 62, f1: 40, dur: 0.16, vol: 0.7 * vol }); tono({ tipo: 'sine', f0: 56, f1: 36, dur: 0.2, vol: 0.5 * vol, retraso: 0.2 });
  },
  destello(vol = 1) { // el brillo de los ojos: "¡ting!"
    if (!listo()) return;
    [2637, 3951, 5274].forEach((f, i) => tono({ tipo: 'sine', f0: f, dur: 0.5 - i * 0.1, vol: 0.1 * vol, retraso: i * 0.015 }));
  },
  tension(seg = 1.5, vol = 1) {
    if (!listo()) return;
    tono({ tipo: 'sawtooth', f0: 70, f1: 280, dur: seg, vol: 0.09 * vol }); tono({ tipo: 'sawtooth', f0: 105.5, f1: 424, dur: seg, vol: 0.07 * vol }); ruido({ dur: seg, vol: 0.06 * vol, f0: 500, f1: 5000 });
  },
  alarma() {
    if (!listo()) return;
    for (let k = 0; k < 3; k++) tono({ tipo: 'square', f0: 880, f1: 660, dur: 0.18, vol: 0.12, retraso: k * 0.22 });
  },
  trombon() { // "uaa uaa uaaaa"
    if (!listo()) return;
    [[392, 370], [370, 349], [349, 330], [330, 280]].forEach(([a, b], k) => tono({ tipo: 'sawtooth', f0: a, f1: b, dur: k === 3 ? 0.9 : 0.35, vol: 0.15, retraso: k * 0.4, curva: 'lin' }));
  },
  pitido() {
    if (!listo()) return;
    tono({ tipo: 'square', f0: 2100, f1: 2000, dur: 0.18, vol: 0.12, curva: 'lin' });
    tono({ tipo: 'square', f0: 2100, f1: 2000, dur: 0.35, vol: 0.12, retraso: 0.22, curva: 'lin' });
  },
  clic() {
    if (!listo()) return;
    tono({ tipo: 'sine', f0: 700, f1: 900, dur: 0.05, vol: 0.2 });
  },
};

export function vibrar(ms) {
  // Android sí vibra. El iPhone (Safari) no deja: simplemente no pasa nada.
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* nada */ }
}

// ============================================================
//  MÚSICA DE FONDO (también generada con código)
// ------------------------------------------------------------
//  Cada "tema" es una pequeña canción en bucle de 4 compases:
//  bajo + melodía + batería (bombo, caja y charles con ruido).
//  Un "programador" mira cada 0,1 s qué notas tocan en el
//  próximo trocito de tiempo y las deja programadas en el reloj
//  de Web Audio (así no se descuadra aunque el móvil vaya lento).
//  Se puede silenciar; la elección se recuerda en el móvil.
// ============================================================

// Notas en semitonos respecto a la nota base (null = silencio). 16 pasos por compás.
const TEMAS = {
  vestibulo: { bpm: 104, base: 220, onda: 'triangle', vol: 0.05,
    bajo: [0, null, 7, null, 5, null, 7, null, -2, null, 5, null, 3, null, 5, null],
    acordes: [0, 0, 5, 7],
    melodia: [12, null, 14, 16, null, 19, null, 16, 14, null, 12, null, 9, null, 12, null,
      12, null, 16, 19, null, 21, null, 19, 16, null, 14, null, 12, null, null, null],
    bateria: 'suave' },
  // Samba brasileña: batucada (surdo, caja, agogô y silbato) y una melodía alegre en modo mayor
  futbol: { bpm: 100, base: 262, onda: 'square', vol: 0.03,
    bajo: [0, null, null, 0, null, null, 7, null, 0, null, null, 0, null, 7, 5, null],
    acordes: [0, 5, 7, 0],
    melodia: [12, null, 14, 12, null, 9, null, 12, 14, 16, null, 14, 12, null, 9, null,
      7, null, 9, 12, null, 12, 14, null, 16, null, 14, 12, 9, null, 12, null],
    bateria: 'samba' },
  // Épica espacial (melodía ORIGINAL, con aire de banda sonora): fanfarria de metales,
  // acordes largos tipo orquesta, timbales y redoble de caja
  nave: { bpm: 104, base: 147, onda: 'sawtooth', vol: 0.032, pad: true, menor: true,
    bajo: [0, null, null, null, 0, null, 7, null, 0, null, null, null, -5, null, -2, null],
    acordes: [0, -4, -2, -5],
    melodia: [0, null, null, 7, 12, null, null, null, 10, 8, 7, null, 3, null, null, null,
      0, null, null, 7, 12, null, 15, null, 14, 12, 10, 12, 7, null, null, null],
    bateria: 'epica' },
  marioneta: { bpm: 96, base: 262, onda: 'square', vol: 0.03,
    bajo: [0, null, null, 7, null, null, 0, null, 5, null, null, 0, null, null, 7, null],
    acordes: [0, 5, 0, 7],
    melodia: [12, 11, 12, null, 7, null, 4, null, 5, 4, 5, null, 9, null, 7, null,
      12, 11, 12, null, 16, null, 14, 12, 11, null, 7, null, 12, null, null, null],
    bateria: 'circo' },
  pruebas: { bpm: 112, base: 233, onda: 'triangle', vol: 0.045,
    bajo: [0, null, 7, null, 0, null, 7, null, 5, null, 12, null, 5, null, 7, null],
    acordes: [0, 3, 5, 3],
    melodia: [12, null, 15, null, 17, 15, 12, null, 10, null, 12, null, null, null, null, null,
      12, null, 15, null, 17, 19, 17, null, 15, null, 12, null, null, null, null, null],
    bateria: 'suave' },
  resultados: { bpm: 140, base: 262, onda: 'square', vol: 0.035,
    bajo: [0, null, 0, null, 5, null, 5, null, 7, null, 7, null, 5, null, 7, null],
    acordes: [0, 5, 7, 0],
    melodia: [12, null, 16, null, 19, null, 24, null, 19, null, 24, null, 28, null, null, null,
      24, null, 22, null, 21, null, 19, null, 17, null, 19, null, 24, null, null, null],
    bateria: 'rapida' },
};

let musicaActiva = (() => { try { return localStorage.getItem('fiesta-musica') !== 'no'; } catch { return true; } })();
let temaActual = null;
let temaPedido = null;
let paso = 0;
let siguienteNota = 0;
let reloj = null;
let busMusica = null;

const hz = (base, semis) => base * Math.pow(2, semis / 12);

function notaMusica(f, t0, dur, onda, vol) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = onda; o.frequency.setValueAtTime(f, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(busMusica);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function golpeMusica(t0, tipo, vol) {
  if (tipo === 'timbal') {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(60, t0 + 0.4);
    g.gain.setValueAtTime(vol * 4, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    o.connect(g).connect(busMusica); o.start(t0); o.stop(t0 + 0.62);
    return;
  }
  if (tipo === 'agogo' || tipo === 'agogoAlto') {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(tipo === 'agogo' ? 880 : 1175, t0);
    g.gain.setValueAtTime(vol * 0.6, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
    o.connect(g).connect(busMusica); o.start(t0); o.stop(t0 + 0.1);
    return;
  }
  if (tipo === 'silbato') {
    const o = ctx.createOscillator(); const g = ctx.createGain(); const lfo = ctx.createOscillator(); const lg = ctx.createGain();
    o.frequency.setValueAtTime(2600, t0); lfo.frequency.value = 28; lg.gain.value = 120;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(vol * 1.2, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
    o.connect(g).connect(busMusica); o.start(t0); o.stop(t0 + 0.15); lfo.start(t0); lfo.stop(t0 + 0.15);
    return;
  }
  if (tipo === 'bombo') {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(45, t0 + 0.12);
    g.gain.setValueAtTime(vol * 3, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
    o.connect(g).connect(busMusica); o.start(t0); o.stop(t0 + 0.17);
    return;
  }
  const src = ctx.createBufferSource(); src.buffer = ruidoBuffer;
  const f = ctx.createBiquadFilter(); f.type = tipo === 'charles' ? 'highpass' : 'bandpass';
  f.frequency.value = tipo === 'charles' ? 7000 : 1800;
  const g = ctx.createGain();
  const dur = tipo === 'charles' ? 0.04 : 0.1;
  g.gain.setValueAtTime(vol * (tipo === 'charles' ? 0.8 : 1.6), t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(busMusica);
  src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.02);
}

function programarPaso(T, k, t0, dur) {
  const c = Math.floor(k / 16) % 4;          // compás (0-3)
  const p = k % 16;
  const acorde = T.acordes[c];
  const b = T.bajo[p];
  if (b !== null) notaMusica(hz(T.base / 2, b + acorde), t0, dur * 1.6, 'triangle', T.vol * 1.4);
  // acordes largos (como una sección de cuerdas/metales): fundamental, tercera y quinta
  if (T.pad && p % 8 === 0) {
    for (const semi of [0, T.menor ? 3 : 4, 7]) notaMusica(hz(T.base / 2, acorde + semi + 12), t0, dur * 8, 'triangle', T.vol * 0.55);
  }
  const m = T.melodia[(k % 32)];
  if (m !== null && m !== undefined) notaMusica(hz(T.base, m + (c >= 2 ? acorde : 0)), t0, dur * 1.8, T.onda, T.vol);
  // batería
  const bat = T.bateria;
  if (bat === 'samba') {
    // surdo: fuerte en el 2 y el 4, flojito en el 1 y el 3
    if (p === 4 || p === 12) golpeMusica(t0, 'bombo', T.vol * 1.3);
    if (p === 0 || p === 8) golpeMusica(t0, 'bombo', T.vol * 0.6);
    golpeMusica(t0, 'caja', T.vol * ([0, 3, 6, 10, 12].includes(p) ? 0.9 : 0.35));   // caixa con acentos
    if ([0, 3, 6, 10, 13].includes(p)) golpeMusica(t0, p % 2 ? 'agogoAlto' : 'agogo', T.vol);
    if (c === 3 && (p === 12 || p === 14)) golpeMusica(t0, 'silbato', T.vol);       // ¡piiii-pi!
    return;
  }
  if (bat === 'epica') {
    if (p === 0 || p === 8 || p === 10) golpeMusica(t0, 'timbal', T.vol * 1.4);
    if (c % 2 === 1 && p >= 12) golpeMusica(t0, 'caja', T.vol * (0.5 + (p - 12) * 0.2));   // redoble
    if (p === 4 || p === 12) golpeMusica(t0, 'caja', T.vol * 0.8);
    return;
  }
  if (bat === 'circo') {
    if (p % 4 === 0) golpeMusica(t0, 'bombo', T.vol);
    if (p % 4 === 2) golpeMusica(t0, 'caja', T.vol * 0.7);
  } else {
    if (p % 8 === 0 || (bat === 'rapida' && p === 10)) golpeMusica(t0, 'bombo', T.vol);
    if (p % 8 === 4) golpeMusica(t0, 'caja', T.vol);
    if (bat === 'rapida' ? p % 2 === 0 : p % 4 === 2) golpeMusica(t0, 'charles', T.vol);
  }
}

function programador() {
  if (!listo() || !temaActual) return;
  const T = TEMAS[temaActual];
  const dur = 60 / T.bpm / 4;               // una semicorchea
  if (siguienteNota < ctx.currentTime) siguienteNota = ctx.currentTime + 0.05;
  while (siguienteNota < ctx.currentTime + 0.25) {
    programarPaso(T, paso, siguienteNota, dur);
    siguienteNota += dur; paso++;
  }
}

function arrancarMusica() {
  if (!ctx) return;
  if (!busMusica) { busMusica = ctx.createGain(); busMusica.gain.value = 1; busMusica.connect(maestro); }
  if (!reloj) reloj = setInterval(programador, 100);
}

// ============================================================
//  CANCIONES DE VERDAD (archivos MP3 de /musica)
// ------------------------------------------------------------
//  /musica/lista.json dice qué trozos (de ~55 s) hay para cada
//  modo. Si un modo tiene canciones, suenan en vez del tema
//  generado: se barajan y, cuando acaba una, entra la siguiente
//  con un fundido cruzado, así no se repite enseguida.
//  Los trozos se descargan y decodifican uno a uno (el siguiente
//  se prepara mientras suena el actual) y suenan con Web Audio,
//  que en iPhone funciona mejor que <audio>.
//  "cuentaAtras" es especial: suena al final del partido.
// ============================================================
const SOLAPE = 2.5;            // segundos de fundido cruzado entre canciones
const VOL_CANCION = 0.55;      // volumen de las canciones respecto a los efectos
let listaCanciones = null;     // { futbol: ['futbol/01.mp3', ...], ... }
const cargaLista = fetch('/musica/lista.json').then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({})).then((l) => { listaCanciones = l || {}; if (temaPedido) musica.reintentar(); });
// la zona de pruebas usa la música de la sala; el sumo, la de circo; el infectado, la épica de la nave
const ALIAS_LISTA = { pruebas: 'vestibulo', sumo: 'marioneta', infectado: 'nave', carrera: 'vestibulo', bandera: 'nave', royale: 'nave', atraco: 'vestibulo', lava: 'marioneta', choques: 'futbol', patata: 'marioneta', prisionero: 'futbol', escondite: 'vestibulo', topo: 'marioneta', asedio: 'nave' };
const cacheBuffers = new Map();                  // ruta -> Promise<AudioBuffer> (solo unos pocos)

function listaDe(nombre) {
  if (!listaCanciones || !nombre) return null;
  const l = listaCanciones[nombre] || listaCanciones[ALIAS_LISTA[nombre]];
  return l && l.length ? l : null;
}
function cargarBuffer(ruta) {
  if (!cacheBuffers.has(ruta)) {
    const p = fetch('/musica/' + ruta).then((r) => r.arrayBuffer())
      .then((datos) => new Promise((ok, mal) => ctx.decodeAudioData(datos, ok, mal)));
    p.catch(() => cacheBuffers.delete(ruta));
    cacheBuffers.set(ruta, p);
    // no guardamos más de 4 canciones decodificadas (ocupan memoria)
    while (cacheBuffers.size > 4) cacheBuffers.delete(cacheBuffers.keys().next().value);
  }
  return cacheBuffers.get(ruta);
}

const repro = {
  nombre: null,      // lista que suena ('futbol', 'cuentaAtras'...)
  orden: [], pos: 0, // orden barajado
  actual: null,      // { src, g, fin }
  temporizador: null,
  generacion: 0,     // cambia cada vez que se cambia de lista (para ignorar cargas viejas)
  ultima: null,
};

function barajar(l, evitar) {
  const a = l.slice();
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  if (a.length > 1 && a[0] === evitar) [a[0], a[1]] = [a[1], a[0]];   // que no repita la que acaba de sonar
  return a;
}
function apagarCancion(c, enSeg = 0.6) {
  if (!c || !ctx) return;
  const t = ctx.currentTime;
  try {
    c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(Math.max(0.0001, c.g.gain.value), t);
    c.g.gain.linearRampToValueAtTime(0.0001, t + enSeg); c.src.stop(t + enSeg + 0.05);
  } catch { /* ya parada */ }
}
function pararCanciones(enSeg = 0.6) {
  repro.generacion++;
  clearTimeout(repro.temporizador); repro.temporizador = null;
  apagarCancion(repro.actual, enSeg); repro.actual = null; repro.nombre = null;
}
function siguienteRuta() {
  const l = listaDe(repro.nombre);
  if (!l) return null;
  if (repro.pos >= repro.orden.length) { repro.orden = barajar(l, repro.ultima); repro.pos = 0; }
  return repro.orden[repro.pos++];
}
// Pone a sonar una ruta en cuanto esté descargada; programa la siguiente
function sonarCancion(ruta, gen, { unaVez = false, entrada = 1.2 } = {}) {
  cargarBuffer(ruta).then((buf) => {
    if (gen !== repro.generacion || !musicaActiva) return;
    arrancarMusica();
    const t = ctx.currentTime + 0.05;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(VOL_CANCION, t + entrada);
    src.connect(g).connect(busMusica);
    src.start(t);
    const anterior = repro.actual;
    repro.actual = { src, g, ruta };
    repro.ultima = ruta;
    apagarCancion(anterior, SOLAPE);
    if (unaVez) return;
    // cuando queden SOLAPE segundos, que entre la siguiente (y la vamos descargando ya)
    const sig = siguienteRuta();
    if (sig) cargarBuffer(sig);
    const espera = Math.max(1, (buf.duration - SOLAPE) * 1000);
    clearTimeout(repro.temporizador);
    repro.temporizador = setTimeout(() => {
      if (gen !== repro.generacion) return;
      if (sig) sonarCancion(sig, gen, { entrada: SOLAPE });
    }, espera);
  }).catch(() => {
    // si una canción falla, probamos con la siguiente
    if (gen !== repro.generacion || unaVez) return;
    const sig = siguienteRuta();
    if (sig && sig !== ruta) setTimeout(() => sonarCancion(sig, gen), 500);
  });
}
function empezarLista(nombre) {
  pararCanciones(0.8);
  repro.nombre = nombre;
  repro.orden = barajar(listaDe(nombre), repro.ultima); repro.pos = 0;
  const gen = repro.generacion;
  const unaVez = nombre === 'cuentaAtras';
  sonarCancion(siguienteRuta(), gen, { unaVez, entrada: unaVez ? 0.4 : 1.2 });
}

let cuentaAtrasActiva = false;

export const musica = {
  // Cambia el tema (si ya suena ese, no hace nada)
  tocar(nombre) {
    if (nombre !== temaPedido) cuentaAtrasActiva = false;
    temaPedido = nombre || null;
    if (!musicaActiva || !ctx) return;
    // ¿Hay canciones para esto? Entonces nada de tema generado
    const deseada = cuentaAtrasActiva && listaDe('cuentaAtras') ? 'cuentaAtras' : (listaDe(temaPedido) ? temaPedido : null);
    if (deseada) {
      temaActual = null;
      if (repro.nombre !== deseada) empezarLista(deseada);
      return;
    }
    if (repro.nombre) pararCanciones();
    if (!TEMAS[temaPedido]) { temaActual = null; return; }
    if (temaActual === temaPedido) return;
    // un fundido rápido para que el cambio no suene a golpe
    if (busMusica) {
      const t = ctx.currentTime;
      busMusica.gain.cancelScheduledValues(t);
      busMusica.gain.setValueAtTime(busMusica.gain.value, t);
      busMusica.gain.linearRampToValueAtTime(0.0001, t + 0.15);
      busMusica.gain.linearRampToValueAtTime(1, t + 0.5);
    }
    temaActual = temaPedido; paso = 0; siguienteNota = ctx.currentTime + 0.2;
    arrancarMusica();
  },
  activa() { return musicaActiva; },
  // Últimos segundos del partido: suena la música de cuenta atrás (si hay)
  cuentaAtras(si) {
    si = !!si;
    if (si === cuentaAtrasActiva) return;
    cuentaAtrasActiva = si;
    if (listaDe('cuentaAtras')) this.tocar(temaPedido);
  },
  // Se llama al cargar el juego para que la lista esté lista antes
  precargar() { return cargaLista; },
  // Bajar/subir la música (p. ej. durante un penalti, para oír la grada)
  atenuar(nivel = 1) {
    if (!busMusica || !ctx || !musicaActiva) return;
    const t = ctx.currentTime;
    busMusica.gain.cancelScheduledValues(t);
    busMusica.gain.setValueAtTime(Math.max(0.0001, busMusica.gain.value), t);
    busMusica.gain.linearRampToValueAtTime(Math.max(0.0001, nivel), t + 0.6);
  },
  alternar() {
    musicaActiva = !musicaActiva;
    try { localStorage.setItem('fiesta-musica', musicaActiva ? 'si' : 'no'); } catch { /* sin almacenamiento */ }
    if (!musicaActiva) { temaActual = null; pararCanciones(0.2); if (busMusica && ctx) busMusica.gain.setValueAtTime(0.0001, ctx.currentTime); }
    else { const p = temaPedido; temaActual = null; if (busMusica && ctx) busMusica.gain.setValueAtTime(1, ctx.currentTime); this.tocar(p); }
    return musicaActiva;
  },
  // Al desbloquear el audio (primer toque) empieza lo que se había pedido
  reintentar() { const p = temaPedido; temaActual = null; this.tocar(p); },
};

// ============================================================
//  LA GRADA (penaltis): murmullo que va subiendo, y luego
//  "¡GOOOL!" (rugido) o "¡uuuuh!" (decepción)
// ============================================================
let murmullo = null;
function capaRuido(f, q, vol) {
  const src = ctx.createBufferSource(); src.buffer = ruidoBuffer; src.loop = true;
  const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0.0001;
  src.connect(fl).connect(g).connect(maestro);
  src.start(ctx.currentTime, Math.random() * 0.5);
  return { src, fl, g };
}
export const grada = {
  empezar() {
    if (!listo() || murmullo) return;
    const t = ctx.currentTime;
    // dos capas de "voces" con ruido filtrado; el volumen sube poco a poco (tensión)
    murmullo = [capaRuido(450, 1.2, 0), capaRuido(900, 2, 0)];
    murmullo[0].g.gain.linearRampToValueAtTime(0.09, t + 1.5); murmullo[0].g.gain.linearRampToValueAtTime(0.2, t + 7);
    murmullo[1].g.gain.linearRampToValueAtTime(0.04, t + 1.5); murmullo[1].g.gain.linearRampToValueAtTime(0.1, t + 7);
  },
  parar(fin = null) {
    if (!listo()) return;
    const t = ctx.currentTime;
    if (murmullo) {
      for (const c of murmullo) { c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0.0001, t + 0.3); c.src.stop(t + 0.35); }
      murmullo = null;
    }
    if (fin === 'gol') {
      // rugido: mucho ruido que sube de golpe y se apaga en 2,5 s
      const c = capaRuido(700, 0.6, 0);
      c.g.gain.linearRampToValueAtTime(0.45, t + 0.15); c.g.gain.linearRampToValueAtTime(0.25, t + 1.2); c.g.gain.linearRampToValueAtTime(0.0001, t + 2.6);
      c.fl.frequency.setValueAtTime(600, t); c.fl.frequency.linearRampToValueAtTime(1100, t + 0.4);
      c.src.stop(t + 2.7);
    } else if (fin === 'uh') {
      // "uuuuh": ruido con el tono bajando
      const c = capaRuido(800, 3, 0);
      c.g.gain.linearRampToValueAtTime(0.35, t + 0.15); c.g.gain.linearRampToValueAtTime(0.0001, t + 1.6);
      c.fl.frequency.setValueAtTime(900, t); c.fl.frequency.exponentialRampToValueAtTime(250, t + 1.5);
      c.src.stop(t + 1.7);
    }
  },
};
