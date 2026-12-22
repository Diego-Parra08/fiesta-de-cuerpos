// ============================================================
//  modos/nave.js — LA NAVE A CIEGAS en el móvil
// ------------------------------------------------------------
//  CADA PUESTO VE UNA PANTALLA DISTINTA y tiene sus "deberes":
//    piloto     estrellas, cuadrícula y bordes (¡ningún peligro!)
//    radar      todo el mapa… si mantiene la aguja sintonizada y
//               contesta bien las preguntas (si no, ruido o apagón)
//    artillero  la nave en el centro y los peligros, sin fondo.
//               Al vaciar el cargador: secuencia de botones para recargar
//    escudos    la nave mirando hacia arriba, solo lo muy cercano.
//               Hay que cargar el condensador pulsando a tiempo
//    ingeniero  panel: energía, averías (flechas) y reactor (ventilar)
//    villano    sala de control roja: mirilla y cartas
//    todo       (jugando solo) se ve todo
//  Como el dibujo es tan distinto, este modo dibuja la pantalla
//  entera (dibujarEspecial) y tiene su propia interpolación.
// ============================================================

import { sonido, vibrar } from '../audio.js';
import { estrella, dibujarAccesorios, fotoCara } from '../personaje.js';
import { dibujarBocadillo } from '../emotes.js';

const LINEA = '#1b1b2f';
const NOMBRE_PUESTO = {
  piloto: 'PILOTO', radar: 'RADAR', artillero: 'ARTILLERO', artillero2: 'ARTILLERO TRASERO',
  escudos: 'ESCUDOS', ingeniero: 'INGENIERO', todo: 'TODO (vas solo)', espectador: 'ESPECTADOR', villano: 'VILLANO',
};
const AYUDA = {
  piloto: 'Mueves la nave, pero NO ves los peligros. ¡Haz caso al radar! Él ve las cápsulas.',
  radar: 'Lo ves todo: avisa a gritos. Mantén la aguja en verde (joystick) y contesta A/B/C.',
  artillero: 'Apunta y dispara. Sin balas: pulsa la secuencia de símbolos para recargar.',
  artillero2: 'Torreta trasera: solo cubre la parte de atrás. Recarga con la secuencia.',
  escudos: 'Joystick hacia el lado del golpe (arriba = delante). Pulsa CARGAR cuando el anillo esté en verde.',
  ingeniero: 'Reparte energía (A/B/C), arregla averías con flechas y mantén VENTILAR si el reactor se calienta.',
  todo: 'Joystick: mover. FUEGO: disparar (apunta sola). ESCUDO: burbuja.',
  espectador: 'Has llegado a mitad: en la próxima oleada tendrás puesto.',
  villano: '¡Eres el malo! Mueve la mirilla, elige carta (◀ ▶) y LANZAR. No puedes soltar nada pegado a la nave.',
};
const RADIO_CERCA = 230;   // lo que ven los escudos alrededor de la nave
const LADO_ANG = { delante: 0, der: Math.PI / 2, detras: Math.PI, izq: -Math.PI / 2 };
const NOMBRE_SISTEMA = { motor: 'MOTOR', armas: 'ARMAS', escudos: 'ESCUDOS', radar: 'RADAR' };
const FLECHA = { arriba: '▲', abajo: '▼', izquierda: '◀', derecha: '▶' };
const SIMBOLO = { b: '▲', c: '●', d: '■' };
const COLOR_SIMBOLO = { b: '#ff5a8a', c: '#4cc9f0', d: '#ff9f1c' };

const normAng = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function iniciar(vista) {
  vista.nv = {
    estrellas: Array.from({ length: 220 }, () => ({ x: Math.random() * 2000, y: Math.random() * 2000, p: 0.2 + Math.random() * 0.8, r: Math.random() * 1.8 + 0.4 })),
    particulas: [],
    anuncio: null,
    puestosPrevios: '',
    cartel: null,
    temblor: 0,
    alerta: 0,
    cursor: null,        // mirilla del villano (predicha en el móvil para que responda al momento)
  };
}

// ============================================================
//  Interpolación propia
// ============================================================
function interpolar(vista) {
  const f = vista.fotos;
  if (!f.length) return null;
  const t = vista.tiempoDibujo();
  let i = f.length - 1;
  while (i > 0 && f[i - 1].t > t) i--;
  const B = f[i], A = i > 0 ? f[i - 1] : B;
  const al = A === B ? 1 : Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t)));
  const lista = (la, lb, angulos = []) => {
    const m = new Map((la || []).map((o) => [o.id, o]));
    return (lb || []).map((o) => {
      const a = m.get(o.id) || o;
      const r = { ...o, x: a.x + (o.x - a.x) * al, y: a.y + (o.y - a.y) * al };
      for (const k of angulos) r[k] = a[k] + normAng(o[k] - a[k]) * al;
      return r;
    });
  };
  const naves = lista(A.naves, B.naves, ['ang']).map((n) => {
    const a = (A.naves || []).find((x) => x.id === n.id) || n;
    return { ...n, tor: n.tor.map((ang, k) => a.tor[k] + normAng(ang - a.tor[k]) * al) };
  });
  let jefe = B.jefe;
  if (jefe && A.jefe) jefe = { ...jefe, x: A.jefe.x + (jefe.x - A.jefe.x) * al, y: A.jefe.y + (jefe.y - A.jefe.y) * al };
  return { naves, as: lista(A.as, B.as, ['rot']), en: lista(A.en, B.en, ['ang']), ba: lista(A.ba, B.ba),
    ca: B.ca || [], zo: B.zo || [], jefe, foto: B };
}

function misPuestos(vista, e) {
  if (e.foto.vi && e.foto.vi.id === vista.miId) return { nave: null, puestos: ['villano'] };
  for (const n of e.naves) if (n.pu[vista.miId]) return { nave: n, puestos: n.pu[vista.miId] };
  return { nave: e.naves[0], puestos: ['espectador'] };
}

// La nave más reciente (sin interpolar) para los minijuegos: así responden al momento
function naveAhora(vista, nave) {
  const f = vista.ultimaFoto;
  return (f && nave && f.naves.find((n) => n.id === nave.id)) || nave;
}

// ============================================================
//  Dibujo principal
// ============================================================
export function dibujarEspecial(ctx, vista, _estado, dt, W, H) {
  const nv = vista.nv;
  const e = interpolar(vista);
  ctx.fillStyle = '#05050f'; ctx.fillRect(0, 0, W, H);
  if (!e) return true;
  const { nave, puestos } = misPuestos(vista, e);
  const p = new Set(puestos);
  vista.nvPuestos = puestos;
  vista.nvNave = nave;

  const clave = puestos.join('+');
  if (clave !== nv.puestosPrevios) { nv.puestosPrevios = clave; nv.cartel = { t0: performance.now(), puestos }; }

  ctx.save();
  if (nv.temblor > 0) {
    ctx.translate((Math.random() - 0.5) * nv.temblor, (Math.random() - 0.5) * nv.temblor);
    nv.temblor = Math.max(0, nv.temblor - dt * 40);
  }

  if (p.has('villano')) vistaVillano(ctx, vista, e, W, H, dt);
  else if (p.has('todo')) {
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: true, bordes: true, peligros: true, propias: true, capsulas: true, zoom: escalaVista(W, H, 1) });
  } else if (p.has('radar') || p.has('espectador')) {
    vistaRadar(ctx, vista, e, nave, W, H, dt, p.has('artillero'), puestos.length === 1 && p.has('radar'));
  } else if (p.has('piloto')) {
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: true, bordes: true, peligros: p.has('escudos') ? 'cerca' : false, propias: false, zoom: escalaVista(W, H, 1.1) });
    if (nave && nave.hk) hackeado(ctx, W, H);
  } else if (p.has('artillero') || p.has('artillero2')) {
    const k = p.has('artillero2') ? 1 : 0;
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: false, bordes: false, peligros: true, propias: true, zoom: escalaVista(W, H, 0.85), torreta: k });
    panelArtillero(ctx, naveAhora(vista, nave), k, W, H);
  } else if (p.has('escudos')) {
    vistaMundo(ctx, vista, e, nave, W, H, dt, { fondo: false, bordes: false, peligros: 'cerca', propias: false, rotar: true, zoom: (Math.min(W, H) * 0.4) / RADIO_CERCA });
    panelEscudos(ctx, naveAhora(vista, nave), W, H);
  } else if (p.has('ingeniero')) {
    vistaIngeniero(ctx, vista, e, naveAhora(vista, nave), W, H);
  }
  ctx.restore();

  dibujarRotulos(ctx, vista, e, nave, puestos, W, H);
  dibujarEmotes(ctx, vista, W, H);
  return true;
}

// Emotes en la nave: cada uno ve una pantalla distinta, así que los bocadillos
// salen en fila abajo en el centro, con el nombre de quien lo hace.
function dibujarEmotes(ctx, vista, W, H) {
  const activos = [];
  for (const [id] of vista.jugadoresSala) {
    const em = vista.emoteDe(id);
    if (em) activos.push({ id, em });
  }
  activos.forEach((a, k) => {
    const x = W / 2 + (k - (activos.length - 1) / 2) * 78;
    const nombre = vista.jugadoresSala.get(a.id)?.nombre || '';
    dibujarBocadillo(ctx, x, H - 8, a.em.id, a.em.edad, nombre, 0.95);
  });
}

function escalaVista(W, H, zoom) { return (Math.min(W, H * 1.8) / 1100) * zoom; }

function hackeado(ctx, W, H) {
  const t = performance.now() / 1000;
  ctx.fillStyle = `rgba(180,0,255,${0.12 + Math.sin(t * 10) * 0.05})`; ctx.fillRect(0, 0, W, H);
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 7; ctx.strokeStyle = LINEA;
  ctx.strokeText('¡CONTROLES HACKEADOS! (van al revés)', W / 2, H * 0.3);
  ctx.fillStyle = '#e0aaff'; ctx.fillText('¡CONTROLES HACKEADOS! (van al revés)', W / 2, H * 0.3);
}

// ============================================================
//  Vista "en el espacio" (piloto, artillero, escudos, todo)
// ============================================================
function vistaMundo(ctx, vista, e, nave, W, H, dt, op) {
  const nv = vista.nv;
  const t = performance.now() / 1000;
  const centro = { x: nave.x, y: nave.y };
  const z = op.zoom;
  const ancho = vista.mapa.ancho, alto = vista.mapa.alto;

  if (op.fondo) {
    for (const s of nv.estrellas) {
      const sx = (((s.x - centro.x * s.p * z * 0.5) % 2000) + 2000) % 2000;
      const sy = (((s.y - centro.y * s.p * z * 0.5) % 2000) + 2000) % 2000;
      for (let ox = 0; ox < W; ox += 2000) for (let oy = 0; oy < H; oy += 2000) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + s.p * 0.7})`;
        ctx.fillRect(sx + ox, sy + oy, s.r * 1.5, s.r * 1.5);
      }
    }
  } else if (op.rotar) {
    ctx.fillStyle = '#0b1d33'; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = '#100818'; ctx.fillRect(0, 0, W, H);
  }

  ctx.save();
  ctx.translate(W / 2, H / 2 + (op.rotar ? H * 0.08 : 0));
  ctx.scale(z, z);
  if (op.rotar) ctx.rotate(-nave.ang - Math.PI / 2);
  ctx.translate(-centro.x, -centro.y);

  if (op.bordes) {
    ctx.strokeStyle = 'rgba(120,160,255,0.12)'; ctx.lineWidth = 2;
    for (let x = 0; x <= ancho; x += 200) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, alto); ctx.stroke(); }
    for (let y = 0; y <= alto; y += 200) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ancho, y); ctx.stroke(); }
    ctx.lineWidth = 16; ctx.strokeStyle = '#ffd23f'; ctx.setLineDash([40, 40]);
    ctx.strokeRect(0, 0, ancho, alto); ctx.setLineDash([]);
  }

  const visible = (o, r = 0) => op.peligros === true || (op.peligros === 'cerca' && Math.hypot(o.x - centro.x, o.y - centro.y) < RADIO_CERCA + r);
  if (op.peligros) {
    for (const zo of e.zo) if (zo.tp === 'agujero' && visible(zo, zo.r)) dibujarAgujero(ctx, zo, t);
    for (const a of e.as) if (visible(a, a.r)) dibujarAsteroide(ctx, a);
    if (e.jefe && visible(e.jefe, 120)) dibujarJefe(ctx, e.jefe, t);
    for (const en of e.en) if (visible(en, 30)) dibujarEnemigo(ctx, en, t);
    for (const b of e.ba) if (!b.de && visible(b)) dibujarBala(ctx, b, false);
  }
  if (op.capsulas) for (const c of e.ca) dibujarCapsula(ctx, c, t);
  if (op.propias) for (const b of e.ba) if (b.de) dibujarBala(ctx, b, true);
  for (const n of e.naves) dibujarNave(ctx, vista, n, t, { apunte: op.torreta !== undefined && n === nave ? op.torreta : null });
  dibujarParticulas(ctx, nv, dt);
  ctx.restore();

  if (op.peligros === 'cerca') {
    const cx = W / 2, cy = H / 2 + (op.rotar ? H * 0.08 : 0);
    const r = RADIO_CERCA * z;
    const g = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.05);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, op.rotar ? 'rgba(11,29,51,1)' : 'rgba(5,5,15,0.85)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (op.rotar) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('DELANTE', cx, cy - r - 14);
      ctx.fillText('DETRÁS', cx, Math.min(H - 12, cy + r + 14));
      ctx.fillText('IZQ', cx - r - 26, cy);
      ctx.fillText('DER', cx + r + 26, cy);
    }
  }
}

// ---------- la nave ----------
function dibujarNave(ctx, vista, n, t, op = {}) {
  ctx.save();
  ctx.translate(n.x, n.y);
  const golpe = n.gh < 0.3;
  const vel = Math.hypot(n.vx, n.vy);
  if (n.esc && n.viva) {
    ctx.save(); ctx.rotate(n.ang);
    ctx.strokeStyle = `rgba(76,201,240,${0.7 + Math.sin(t * 20) * 0.2})`; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.shadowColor = '#4cc9f0'; ctx.shadowBlur = 20;
    ctx.beginPath();
    if (n.esc === 'todo') ctx.arc(0, 0, 82, 0, Math.PI * 2);
    else ctx.arc(0, 0, 82, LADO_ANG[n.esc] - 0.85, LADO_ANG[n.esc] + 0.85);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(n.ang);
  if (!n.viva) ctx.rotate(t * 2);
  if (vel > 30 && n.viva) {
    const largo = 25 + Math.min(60, vel / 6) + Math.random() * 12;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(-50, -14); ctx.lineTo(-50 - largo, 0); ctx.lineTo(-50, 14); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(-50, -7); ctx.lineTo(-50 - largo * 0.6, 0); ctx.lineTo(-50, 7); ctx.fill();
  }
  const casco = n.viva ? (golpe ? '#ffb3b3' : n.hk ? '#e0c3fc' : '#e0e1dd') : '#6c757d';
  ctx.fillStyle = n.viva ? '#ff5a8a' : '#555'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(-20, s * 30); ctx.lineTo(-62, s * 62); ctx.lineTo(-44, s * 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = casco;
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const trip = Object.keys(n.pu || {});
  const huecos = Math.min(6, Math.max(3, trip.length));
  for (let k = 0; k < huecos; k++) {
    const vx = -38 + k * (56 / Math.max(1, huecos - 1)), vy = -18;
    ctx.fillStyle = '#1d3557'; ctx.beginPath(); ctx.arc(vx, vy, 9, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    const id = trip[k];
    if (!id) continue;
    const color = vista.jugadoresSala.get(id)?.color || '#fff';
    const zarandeo = (golpe ? 6 : 1.5) * Math.sin(t * (golpe ? 40 : 6) + k * 2);
    ctx.save(); ctx.beginPath(); ctx.arc(vx, vy, 8, 0, Math.PI * 2); ctx.clip();
    const foto = fotoCara(vista.jugadoresSala.get(id)?.quien);
    if (foto) ctx.drawImage(foto, vx + zarandeo - 8, vy - 6, 16, 16);
    else {
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(vx + zarandeo, vy + 3, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(vx + zarandeo - 2, vy + 2, 1.8, 0, 7); ctx.arc(vx + zarandeo + 2, vy + 2, 1.8, 0, 7); ctx.fill();
    }
    ctx.restore();
    // su sombrero asoma por encima de la ventanilla
    const jug = vista.jugadoresSala.get(id);
    if (jug && jug.sombrero && jug.sombrero !== 'ninguno' && jug.sombrero !== 'peluca') {
      ctx.save(); ctx.translate(vx + zarandeo, vy - 2); ctx.scale(0.2, 0.2);
      dibujarAccesorios(ctx, jug.sombrero, null, t, false);
      ctx.restore();
    }
  }
  dibujarCaraNave(ctx, n, t);
  if (n.casco < 40 && n.viva) {
    for (let k = 0; k < 3; k++) {
      const f = (t * 1.5 + k / 3) % 1;
      ctx.fillStyle = `rgba(80,80,80,${0.6 - f * 0.6})`;
      ctx.beginPath(); ctx.arc(-20 - f * 60, 10 + Math.sin(k + t) * 6, 8 + f * 14, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  if (n.viva) {
    n.tor.forEach((ang, k) => {
      if (k === 1 && !Object.values(n.pu || {}).some((p) => p.includes('artillero2'))) return;
      ctx.save(); ctx.rotate(ang);
      ctx.fillStyle = k ? '#7ae582' : '#ffd23f'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
      ctx.fillRect(0, -5, 52, 10); ctx.strokeRect(0, -5, 52, 10);
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (op.apunte === k) {
        ctx.strokeStyle = 'rgba(255,210,63,0.5)'; ctx.setLineDash([10, 12]); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
    });
  }
  ctx.fillStyle = LINEA; ctx.fillRect(-50, -82, 100, 10);
  ctx.fillStyle = n.casco > 50 ? '#7ae582' : n.casco > 25 ? '#ffd23f' : '#ff4d6d';
  ctx.fillRect(-48, -80, 96 * (n.casco / 100), 6);
  ctx.restore();
}

function dibujarCaraNave(ctx, n, t) {
  ctx.save();
  ctx.translate(30, 6);
  ctx.rotate(Math.PI / 2);
  const cara = n.viva ? n.cara : 'muerta';
  for (const s of [-1, 1]) {
    const r = cara === 'susto' ? 10 : 8.5;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s * 11, -6, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = LINEA;
    if (cara === 'muerta') {
      ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(s * 11 - 5, -11); ctx.lineTo(s * 11 + 5, -1); ctx.moveTo(s * 11 + 5, -11); ctx.lineTo(s * 11 - 5, -1); ctx.stroke();
    } else if (cara === 'dolor') {
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s * 11 - 6, -6 + s * 3); ctx.lineTo(s * 11 + 6, -6 - s * 3); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(s * 11 + Math.sin(t * 2) * 2, -6, cara === 'susto' ? 3 : 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.lineWidth = 3; ctx.strokeStyle = LINEA;
  if (cara === 'susto') { ctx.fillStyle = '#5a1020'; ctx.beginPath(); ctx.ellipse(0, 12, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  else if (cara === 'dolor') { ctx.fillStyle = '#fff'; ctx.fillRect(-9, 8, 18, 8); ctx.strokeRect(-9, 8, 18, 8); }
  else if (cara === 'escudo') { ctx.fillStyle = '#5a1020'; ctx.beginPath(); ctx.moveTo(-11, 7); ctx.quadraticCurveTo(0, 24, 11, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (cara === 'muerta') { ctx.beginPath(); ctx.moveTo(-9, 14); ctx.quadraticCurveTo(0, 6, 9, 14); ctx.stroke(); }
  else { ctx.beginPath(); ctx.moveTo(-8, 9); ctx.quadraticCurveTo(0, 17, 8, 9); ctx.stroke(); }
  ctx.restore();
}

function dibujarAsteroide(ctx, a) {
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
  ctx.fillStyle = '#8d6e63'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath();
  a.fo.forEach((f, k) => { const ang = (k / a.fo.length) * Math.PI * 2; ctx.lineTo(Math.cos(ang) * a.r * f, Math.sin(ang) * a.r * f); });
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6d4c41';
  for (const [x, y, r] of [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.15], [0.1, -0.4, 0.1]]) { ctx.beginPath(); ctx.arc(x * a.r, y * a.r, r * a.r, 0, 7); ctx.fill(); }
  ctx.restore();
}

function dibujarEnemigo(ctx, e, t) {
  ctx.save(); ctx.translate(e.x, e.y);
  if (e.gh) ctx.filter = 'brightness(2)';
  ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
  if (e.tp === 'caza') {
    ctx.save(); ctx.rotate(e.ang);
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-22, -24); ctx.lineTo(-12, 0); ctx.lineTo(-22, 24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    caraMala(ctx, 0, 0, 1);
  } else if (e.tp === 'kamikaze') {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    for (let k = 0; k < 16; k++) { const ang = (k / 16) * Math.PI * 2 + t * 4, r = k % 2 ? 18 : 27; ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    caraMala(ctx, 0, 0, 0.8, true);
  } else if (e.tp === 'mina') {
    ctx.fillStyle = '#495057';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); ctx.stroke();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.stroke(); }
    ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff4d6d' : '#550000';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#7b2cbf';
    ctx.beginPath(); ctx.roundRect(-26, -26, 52, 52, 10); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.rotate(e.ang); ctx.fillStyle = '#3c096c'; ctx.fillRect(10, -7, 30, 14); ctx.strokeRect(10, -7, 30, 14); ctx.restore();
    caraMala(ctx, 0, 0, 0.9);
  }
  ctx.restore();
}

function caraMala(ctx, x, y, s, loca = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
  for (const l of [-1, 1]) {
    ctx.beginPath(); ctx.arc(l * 7, -2, loca && l > 0 ? 7 : 5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(l * 7, -1, 2.2, 0, 7); ctx.fill(); ctx.fillStyle = '#fff';
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(l * 12, -10); ctx.lineTo(l * 3, -6); ctx.stroke(); ctx.lineWidth = 2;
  }
  ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(-2, 5); ctx.lineTo(2, 8); ctx.lineTo(6, 5); ctx.stroke();
  ctx.restore();
}

function dibujarJefe(ctx, j, t) {
  ctx.save(); ctx.translate(j.x, j.y);
  if (j.gh) ctx.filter = 'brightness(1.8)';
  ctx.strokeStyle = LINEA; ctx.lineWidth = 6;
  ctx.fillStyle = '#5a189a';
  ctx.beginPath(); ctx.ellipse(0, 10, 130, 55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9d4edd';
  ctx.beginPath(); ctx.ellipse(0, -15, 70, 60, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (let k = 0; k < 10; k++) {
    const ang = (k / 10) * Math.PI * 2 + j.giro;
    ctx.fillStyle = k % 2 ? '#ffd23f' : '#ff4d6d';
    ctx.beginPath(); ctx.arc(Math.cos(ang) * 105, 10 + Math.sin(ang) * 40, 9, 0, 7); ctx.fill();
  }
  caraMala(ctx, 0, -25, 3.2);
  ctx.filter = 'none';
  ctx.fillStyle = LINEA; ctx.fillRect(-120, -110, 240, 18);
  ctx.fillStyle = '#ff4d6d'; ctx.fillRect(-116, -106, 232 * (j.v / j.vm), 10);
  ctx.restore();
}

function dibujarAgujero(ctx, z, t) {
  ctx.save(); ctx.translate(z.x, z.y);
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = `rgba(157,78,221,${0.5 - k * 0.1})`; ctx.lineWidth = 10;
    ctx.beginPath();
    for (let i = 0; i < 40; i++) { const a = i * 0.3 + t * 2 + k * 1.5, r = 20 + i * (z.r / 60); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.stroke();
  }
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, 50, 0, 7); ctx.fill();
  ctx.restore();
}

function dibujarCapsula(ctx, c, t) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.sin(t * 2) * 0.3);
  ctx.fillStyle = c.tp === 'casco' ? '#7ae582' : '#4cc9f0'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-26, -16, 52, 32, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(c.tp === 'casco' ? '+' : '⚡', 0, 1);
  ctx.restore();
}

function dibujarBala(ctx, b, propia) {
  ctx.fillStyle = propia ? '#c0ff3e' : '#ff4d6d';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 2, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
}

function dibujarParticulas(ctx, nv, dt) {
  nv.particulas = nv.particulas.filter((q) => (q.vida -= dt) > 0);
  for (const q of nv.particulas) {
    q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96;
    ctx.globalAlpha = Math.min(1, q.vida * 1.5);
    if (q.estrella) estrella(ctx, q.x, q.y, q.tam * 1.5, q.color);
    else { ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.tam, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

function explosionEn(nv, x, y, n, colores, vel, tam = 6) {
  for (let k = 0; k < n; k++) {
    const ang = Math.random() * Math.PI * 2, v = vel * (0.3 + Math.random() * 0.7);
    nv.particulas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, vida: 0.5 + Math.random() * 0.7,
      color: colores[k % colores.length], tam: tam * (0.5 + Math.random()), estrella: k % 5 === 0 });
  }
}

// ---------- minijuego del artillero: munición y recarga ----------
function panelArtillero(ctx, nave, k, W, H) {
  const m = nave.mun && nave.mun[k];
  if (!m) return;
  const t = performance.now() / 1000;
  // balas que quedan
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i < m.m ? '#ffd23f' : 'rgba(255,255,255,0.15)';
    ctx.fillRect(14 + i * 11, H - 30, 7, 18);
  }
  if (!m.s) return;
  // ¡sin balas! secuencia para recargar
  ctx.fillStyle = 'rgba(27,27,47,0.9)';
  ctx.beginPath(); ctx.roundRect(W * 0.12, H * 0.3, W * 0.5, 110, 16); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = Math.sin(t * 10) > 0 ? '#ff4d6d' : '#ffd23f';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('¡SIN BALAS! Pulsa en orden:', W * 0.37, H * 0.3 + 22);
  const n = m.s.length;
  m.s.forEach((s, i) => {
    const x = W * 0.37 + (i - (n - 1) / 2) * 52, y = H * 0.3 + 70;
    ctx.fillStyle = i < m.p ? '#2ee68c' : COLOR_SIMBOLO[s];
    ctx.globalAlpha = i < m.p ? 0.5 : 1;
    ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fill();
    ctx.strokeStyle = i === m.p ? '#fff' : LINEA; ctx.lineWidth = i === m.p ? 4 : 2; ctx.stroke();
    ctx.fillStyle = LINEA; ctx.font = 'bold 22px sans-serif'; ctx.fillText(SIMBOLO[s], x, y + 1);
    ctx.globalAlpha = 1;
  });
}

// ---------- minijuego de los escudos: el condensador ----------
function panelEscudos(ctx, nave, W, H) {
  const x = 80, y = H * 0.55;
  // anillo que late: cuando el círculo interior coincide con el aro verde, ¡pulsa!
  const f = nave.cond;                       // 0..1, punto perfecto en 0.5
  const radio = 14 + f * 44;
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(46,230,140,0.6)';
  ctx.beginPath(); ctx.arc(x, y, 36, 0, 7); ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = nave.cb ? '#ff4d6d' : (Math.abs(f - 0.5) < 0.12 ? '#ffffff' : '#4cc9f0');
  ctx.beginPath(); ctx.arc(x, y, radio, 0, 7); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CARGAR', x, y - 62);
  ctx.fillText('cuando coincida', x, y + 62);
  // energía
  ctx.fillStyle = LINEA; ctx.fillRect(W - 40, H * 0.2, 22, H * 0.6);
  ctx.fillStyle = nave.ee > 30 ? '#4cc9f0' : '#ff4d6d';
  ctx.fillRect(W - 37, H * 0.2 + H * 0.6 * (1 - nave.ee / 100) + 3, 16, H * 0.6 * (nave.ee / 100) - 6);
  ctx.save(); ctx.translate(W - 50, H * 0.5); ctx.rotate(-Math.PI / 2); ctx.fillStyle = '#fff'; ctx.fillText(`ENERGÍA ${nave.ee}%`, 0, 0); ctx.restore();
}

// ============================================================
//  RADAR (con sus deberes: aguja y preguntas)
// ============================================================
function vistaRadar(ctx, vista, e, nave, W, H, dt, conArtillero, conDeberes) {
  const t = performance.now() / 1000;
  const ancho = vista.mapa.ancho, alto = vista.mapa.alto;
  const s = Math.min((W * 0.94) / ancho, (H * 0.7) / alto);
  const ox = (W - ancho * s) / 2, oy = 52;
  const ahora = naveAhora(vista, nave);
  const rd = ahora ? ahora.rd : null;
  const averiado = nave && nave.av.some((a) => a.s === 'radar');
  const calidad = conDeberes && rd ? rd.ca : 1;
  const apagado = conDeberes && rd && rd.ap > 0;
  ctx.fillStyle = '#021d0f'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(46,230,140,0.18)'; ctx.lineWidth = 2 / s;
  for (let x = 0; x <= ancho; x += 200) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, alto); ctx.stroke(); }
  for (let y = 0; y <= alto; y += 200) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ancho, y); ctx.stroke(); }
  ctx.strokeStyle = '#2ee68c'; ctx.lineWidth = 4 / s; ctx.strokeRect(0, 0, ancho, alto);
  if (!apagado) {
    const cx = nave ? nave.x : ancho / 2, cy = nave ? nave.y : alto / 2;
    const ang = t * 2;
    if (ctx.createConicGradient) {
      const g = ctx.createConicGradient(ang - 0.6, cx, cy);
      g.addColorStop(0, 'rgba(46,230,140,0)'); g.addColorStop(0.09, 'rgba(46,230,140,0.25)'); g.addColorStop(0.1, 'rgba(46,230,140,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, ancho, alto);
    }
    // con mala sintonía, los puntos tiemblan y se apagan
    const ruido = 1 - calidad;
    const blip = (x, y, r, color) => {
      if (averiado && Math.random() < 0.7) return;
      if (Math.random() < ruido * 0.8) return;
      const tx = (Math.random() - 0.5) * ruido * 220, ty = (Math.random() - 0.5) * ruido * 220;
      ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(x + tx, y + ty, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    };
    for (const a of e.as) blip(a.x, a.y, a.r, '#7fbf9a');
    for (const c of e.ca) blip(c.x, c.y, 34, c.tp === 'casco' ? '#ffffff' : '#4cc9f0');
    for (const en of e.en) {
      if (en.tp === 'mina') { blip(en.x, en.y, 24, '#ffd23f'); continue; }
      if ((averiado && Math.random() < 0.7) || Math.random() < ruido * 0.8) continue;
      ctx.save(); ctx.translate(en.x, en.y); ctx.rotate(en.ang);
      ctx.fillStyle = en.tp === 'kamikaze' ? '#ff9f1c' : en.tp === 'torreta' ? '#c77dff' : '#ff4d6d';
      ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(-20, -20); ctx.lineTo(-20, 20); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    for (const b of e.ba) blip(b.x, b.y, 9, b.de ? '#c0ff3e' : '#ff4d6d');
    if (e.jefe) blip(e.jefe.x, e.jefe.y, 110 + Math.sin(t * 8) * 8, '#ff4d6d');
    for (const z of e.zo) {
      if (z.tp === 'agujero') { ctx.strokeStyle = '#9d4edd'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(z.x, z.y, 60 + (t * 80) % 200, 0, 7); ctx.stroke(); }
    }
    // la niebla del villano tapa lo que hay debajo
    for (const z of e.zo) {
      if (z.tp !== 'niebla') continue;
      for (let k = 0; k < 7; k++) {
        ctx.fillStyle = 'rgba(110,130,120,0.85)';
        ctx.beginPath(); ctx.arc(z.x + Math.cos(k * 0.9 + t * 0.5) * z.r * 0.45, z.y + Math.sin(k * 1.3 + t * 0.4) * z.r * 0.45, z.r * 0.55, 0, 7); ctx.fill();
      }
    }
  }
  for (const n of e.naves) {
    ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.ang);
    ctx.fillStyle = n.viva ? '#ffffff' : '#666'; ctx.strokeStyle = '#2ee68c'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(-45, -45); ctx.lineTo(-25, 0); ctx.lineTo(-45, 45); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (n.esc) { ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 12; ctx.beginPath(); n.esc === 'todo' ? ctx.arc(0, 0, 90, 0, 7) : ctx.arc(0, 0, 90, LADO_ANG[n.esc] - 0.8, LADO_ANG[n.esc] + 0.8); ctx.stroke(); }
    if (conArtillero && n === nave) {
      ctx.rotate(-n.ang + n.tor[0]); ctx.strokeStyle = 'rgba(255,210,63,0.6)'; ctx.lineWidth = 6; ctx.setLineDash([20, 20]);
      ctx.beginPath(); ctx.moveTo(80, 0); ctx.lineTo(900, 0); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    if (e.naves.length > 1) { ctx.fillStyle = '#fff'; ctx.font = 'bold 80px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`NAVE ${n.id + 1}`, n.x, n.y - 110); }
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(46,230,140,0.8)'; ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ARRIBA', W / 2, oy - 8);
  if (averiado) {
    for (let k = 0; k < 120; k++) { ctx.fillStyle = `rgba(200,255,220,${Math.random() * 0.25})`; ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 60, 2); }
    ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('¡RADAR AVERIADO! Que lo arregle el ingeniero', W / 2, oy + alto * s / 2);
  }
  if (apagado) {
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(ox, oy, ancho * s, alto * s);
    ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText(`RADAR APAGADO… ${Math.ceil(rd.ap)}`, W / 2, oy + alto * s / 2);
  }
  if (!conDeberes || !rd) return;

  // ---- deberes: aguja de sintonía (abajo) ----
  const gx = ox, gw = Math.min(ancho * s, W * 0.62), gy = oy + alto * s + 14;
  ctx.fillStyle = LINEA; ctx.fillRect(gx, gy, gw, 16);
  const aX = (v) => gx + ((v + 1) / 2) * gw;
  ctx.fillStyle = 'rgba(46,230,140,0.7)'; ctx.fillRect(aX(rd.ba - 0.18), gy, aX(rd.ba + 0.18) - aX(rd.ba - 0.18), 16);
  ctx.fillStyle = '#fff'; ctx.fillRect(aX(rd.ag) - 3, gy - 5, 6, 26);
  ctx.fillStyle = calidad > 0.6 ? '#2ee68c' : '#ff4d6d'; ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`SINTONÍA ${Math.round(calidad * 100)}%  (joystick ◀ ▶: mete la aguja en lo verde)`, gx, gy + 30);
  // ---- deberes: la pregunta ----
  if (rd.q) {
    const bx = W * 0.1, bw = W * 0.6, by = H * 0.3;
    ctx.fillStyle = 'rgba(2,29,15,0.94)'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 104, 14); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText(`${rd.q.tx} (${rd.q.qu} s)`, bx + bw / 2, by + 22, bw - 20);
    rd.q.op.forEach((o, i) => {
      const x = bx + bw * (0.2 + i * 0.3), y = by + 68;
      ctx.fillStyle = ['#ffd23f', '#ff5a8a', '#4cc9f0'][i];
      ctx.beginPath(); ctx.roundRect(x - 52, y - 22, 104, 44, 10); ctx.fill();
      ctx.fillStyle = LINEA; ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
      ctx.fillText(`${'ABC'[i]}: ${o}`, x, y + 1);
    });
  }
}

// ============================================================
//  VILLANO: sala de control
// ============================================================
function vistaVillano(ctx, vista, e, W, H, dt) {
  const nv = vista.nv;
  const t = performance.now() / 1000;
  const vi = vista.ultimaFoto.vi;
  const ancho = vista.mapa.ancho, alto = vista.mapa.alto;
  // el mapa a la izquierda (a la derecha están los botones) y las cartas abajo
  const s = Math.min((W * 0.66) / ancho, (H * 0.6) / alto);
  const ox = (W * 0.7 - ancho * s) / 2, oy = 62;
  // mirilla predicha: se mueve con mi joystick al momento y se va corrigiendo con la del servidor
  if (!nv.cursor) nv.cursor = { x: vi.x, y: vi.y };
  const ent = vista.entrada;
  nv.cursor.x = Math.max(30, Math.min(ancho - 30, nv.cursor.x + ent.x * 1500 * dt));
  nv.cursor.y = Math.max(30, Math.min(alto - 30, nv.cursor.y + ent.y * 1500 * dt));
  nv.cursor.x += (vi.x - nv.cursor.x) * 0.08; nv.cursor.y += (vi.y - nv.cursor.y) * 0.08;
  const cur = nv.cursor;

  ctx.fillStyle = '#1a0505'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(255,77,109,0.15)'; ctx.lineWidth = 2 / s;
  for (let x = 0; x <= ancho; x += 200) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, alto); ctx.stroke(); }
  for (let y = 0; y <= alto; y += 200) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ancho, y); ctx.stroke(); }
  ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 5 / s; ctx.strokeRect(0, 0, ancho, alto);
  for (const z of e.zo) {
    if (z.tp === 'niebla') { ctx.fillStyle = 'rgba(150,150,150,0.3)'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fill(); }
    else dibujarAgujero(ctx, z, t);
  }
  for (const a of e.as) dibujarAsteroide(ctx, a);
  for (const c of e.ca) dibujarCapsula(ctx, c, t);
  for (const en of e.en) dibujarEnemigo(ctx, en, t);
  if (e.jefe) dibujarJefe(ctx, e.jefe, t);
  for (const b of e.ba) dibujarBala(ctx, b, !!b.de);
  for (const n of e.naves) {
    // zona prohibida alrededor de la nave
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([30, 25]); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(n.x, n.y, vista.init.distanciaMinima, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    dibujarNave(ctx, vista, n, t);
  }
  // mirilla
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(cur.x, cur.y, 55 + Math.sin(t * 6) * 6, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cur.x - 90, cur.y); ctx.lineTo(cur.x - 30, cur.y); ctx.moveTo(cur.x + 30, cur.y); ctx.lineTo(cur.x + 90, cur.y);
  ctx.moveTo(cur.x, cur.y - 90); ctx.lineTo(cur.x, cur.y - 30); ctx.moveTo(cur.x, cur.y + 30); ctx.lineTo(cur.x, cur.y + 90); ctx.stroke();
  dibujarParticulas(ctx, nv, dt);
  ctx.restore();

  // energía
  ctx.fillStyle = LINEA; ctx.fillRect(ox, oy - 20, 200, 14);
  ctx.fillStyle = '#ff4d6d'; ctx.fillRect(ox + 2, oy - 18, 196 * (vi.en / 10), 10);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`ENERGÍA ${Math.floor(vi.en)}/10`, ox + 206, oy - 13);

  // cartas (carrusel: la elegida en el centro)
  const cartas = vista.init.cartas;
  const disponibles = cartas;   // el villano tiene todas las cartas desde el principio
  const sel = Math.min(vi.sel, disponibles.length - 1);
  const cw = Math.min(112, W * 0.14), chh = 74;
  const cy = H - chh - 12;
  const cx0 = W * 0.36;
  for (let d = -2; d <= 2; d++) {
    const i = sel + d;
    if (i < 0 || i >= disponibles.length) continue;
    const c = disponibles[i];
    const x = cx0 + d * (cw + 8) - cw / 2;
    const elegida = d === 0;
    const rec = vi.rc[c.id] || 0;
    const puede = vi.en >= c.coste && rec <= 0;
    ctx.globalAlpha = elegida ? 1 : 0.6;
    ctx.fillStyle = elegida ? '#3d0a14' : '#24080d'; ctx.strokeStyle = elegida ? '#ffd23f' : '#ff4d6d'; ctx.lineWidth = elegida ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(x, cy - (elegida ? 8 : 0), cw, chh, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = puede ? '#ffffff' : '#888'; ctx.textAlign = 'center';
    ctx.font = `bold ${elegida ? 14 : 12}px "Trebuchet MS", sans-serif`;
    ctx.fillText(c.nombre, x + cw / 2, cy + 20 - (elegida ? 8 : 0), cw - 8);
    // coste en puntitos
    for (let k = 0; k < c.coste; k++) {
      ctx.fillStyle = k < vi.en ? '#ff4d6d' : '#552';
      ctx.beginPath(); ctx.arc(x + cw / 2 + (k - (c.coste - 1) / 2) * 9, cy + 44 - (elegida ? 8 : 0), 3.5, 0, 7); ctx.fill();
    }
    if (rec > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, cy - (elegida ? 8 : 0), cw, chh);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(`${Math.ceil(rec)} s`, x + cw / 2, cy + chh / 2 - (elegida ? 8 : 0));
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#ff8fa3'; ctx.font = '12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`Carta ${sel + 1} de ${disponibles.length}  ·  ◀ ▶ para cambiar`, cx0, cy - 22);
  // aviso de por qué no se puede
  if (vi.av) {
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = LINEA; ctx.strokeText(vi.av, W * 0.45, oy + alto * s * 0.5);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(vi.av, W * 0.45, oy + alto * s * 0.5);
  }
}

// ============================================================
//  INGENIERO: panel de energía, reparaciones y reactor
// ============================================================
function vistaIngeniero(ctx, vista, e, nave, W, H) {
  const t = performance.now() / 1000;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#495057'); g.addColorStop(1, '#212529');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const s = Math.min((W * 0.7) / 780, (H - 20) / 360);
  ctx.save(); ctx.translate(0, 18); ctx.scale(s, s);   // un poco más abajo: arriba están el reloj y el marcador
  const h = 360;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const caja = (x, y, ancho, alto, titulo) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.strokeStyle = '#ced4da'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x, y, ancho, alto, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.fillText(titulo, x + ancho / 2, y + 16);
  };
  // --- sistemas + reactor ---
  caja(14, 60, 200, h - 80, 'SISTEMAS');
  ['motor', 'armas', 'escudos', 'radar'].forEach((sis, k) => {
    const roto = nave.av.some((a) => a.s === sis);
    const y = 96 + k * 34;
    ctx.fillStyle = roto ? (Math.sin(t * 12) > 0 ? '#ff4d6d' : '#7a1020') : '#2ee68c';
    ctx.beginPath(); ctx.arc(38, y, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${NOMBRE_SISTEMA[sis]} ${roto ? '¡ROTO!' : 'OK'}`, 56, y);
    ctx.textAlign = 'center';
  });
  // reactor
  const p = nave.pr;
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText(nave.vent ? 'VENTILANDO…' : 'REACTOR (D = ventilar)', 114, 244);
  ctx.fillStyle = LINEA; ctx.fillRect(28, 256, 172, 20);
  ctx.fillStyle = p > 80 ? (Math.sin(t * 14) > 0 ? '#ff4d6d' : '#ffd23f') : p > 60 ? '#ff9f1c' : '#7ae582';
  ctx.fillRect(30, 258, 168 * Math.min(1, p / 100), 16);
  ctx.fillStyle = '#fff'; ctx.fillText(`${p}%`, 114, 266);
  const barra = (x, y, ancho, valor, color, texto) => {
    ctx.fillStyle = LINEA; ctx.fillRect(x, y, ancho, 16);
    ctx.fillStyle = color; ctx.fillRect(x + 2, y + 2, (ancho - 4) * (valor / 100), 12);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.fillText(texto, x + ancho / 2, y + 8);
  };
  barra(28, 290, 172, nave.casco, nave.casco > 40 ? '#7ae582' : '#ff4d6d', `CASCO ${nave.casco}%`);
  barra(28, 312, 172, nave.ee, '#4cc9f0', `ESCUDO ${nave.ee}%`);
  // --- energía ---
  caja(228, 60, 220, h - 80, 'ENERGÍA (A / B / C)');
  [['motor', 'A', '#ffd23f'], ['armas', 'B', '#ff5a8a'], ['escudos', 'C', '#4cc9f0']].forEach(([sis, letra, color], k) => {
    const x = 262 + k * 72;
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = nave.en[sis] > q ? color : 'rgba(255,255,255,0.1)';
      ctx.strokeStyle = LINEA; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x - 22, 250 - q * 40, 44, 32, 6); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillText(NOMBRE_SISTEMA[sis], x, 300);
    ctx.fillStyle = color; ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.fillText(letra, x, 322);
  });
  // --- reparación ---
  const x0 = 462, ancho = 780 - x0 - 14;
  caja(x0, 60, ancho, h - 80, 'REPARACIÓN');
  const a = nave.av.find((x) => !x.auto);
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fff';
  if (!a) {
    ctx.fillText('Todo en orden 👍', x0 + ancho / 2, 150);
    ctx.fillStyle = '#ced4da'; ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText('Si algo se rompe (golpes, EMP del', x0 + ancho / 2, 185);
    ctx.fillText('villano o el reactor), aquí saldrán', x0 + ancho / 2, 203);
    ctx.fillText('las flechas para arreglarlo', x0 + ancho / 2, 221);
  } else {
    ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff4d6d' : '#ffd23f';
    ctx.fillText(`¡AVERÍA EN ${NOMBRE_SISTEMA[a.s]}!`, x0 + ancho / 2, 100);
    a.sec.forEach((d, k) => {
      const cx = x0 + ancho / 2 + (k - 1.5) * 64, cy = 175;
      const hecho = k < a.p, actual = k === a.p;
      ctx.fillStyle = hecho ? '#2ee68c' : actual ? '#ffd23f' : 'rgba(255,255,255,0.15)';
      ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
      const z = actual ? 1 + Math.sin(t * 10) * 0.08 : 1;
      ctx.beginPath(); ctx.roundRect(cx - 26 * z, cy - 26 * z, 52 * z, 52 * z, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = LINEA; ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
      ctx.fillText(FLECHA[d], cx, cy + 1);
    });
    ctx.fillStyle = '#ced4da'; ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText('Mueve el joystick en este orden', x0 + ancho / 2, 240);
    ctx.fillText('(suelta entre flecha y flecha)', x0 + ancho / 2, 258);
    const mas = nave.av.filter((x) => !x.auto).length - 1;
    if (mas > 0) ctx.fillText(`…y ${mas} avería${mas > 1 ? 's' : ''} más`, x0 + ancho / 2, 290);
  }
  ctx.restore();
}

// ============================================================
//  Rótulos
// ============================================================
function dibujarRotulos(ctx, vista, e, nave, puestos, W, H) {
  const nv = vista.nv;
  const ahora = performance.now();
  const f = e.foto;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const grande = (txt, y, color, tam = 46) => {
    ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`;
    ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = LINEA;
    ctx.strokeText(txt, W / 2, y); ctx.fillStyle = color; ctx.fillText(txt, W / 2, y);
  };
  // (la vida de la nave ahora está siempre arriba, en el marcador: ver hud())
  const villano = f.vi ? vista.jugadoresSala.get(f.vi.id)?.nombre : null;
  if (f.f === 'cuenta') {
    grande(`OLEADA ${f.ol}${f.meta ? ` de ${f.meta}` : ''}`, H * 0.36, '#ffd23f');
    if (!f.vi && f.ol % 5 === 0) grande('¡¡JEFE!!', H * 0.5, '#ff4d6d', 34);
    if (f.vi) grande(`Villano: ${villano}`, H * 0.5, '#ff4d6d', 26);
    grande(String(Math.max(1, Math.ceil(3 - f.tf))), H * 0.64, '#ffffff', 40);
  } else if (f.f === 'entreRondas') {
    pantallaEntreRondas(ctx, vista, f, W, H);
    return;
  } else if (f.f === 'despejado') {
    grande('¡OLEADA SUPERADA!', H * 0.45, '#7ae582', 40);
  } else if (f.f === 'victoria') {
    grande('¡LA TRIPULACIÓN GANA!', H * 0.45, '#7ae582', 40);
  } else if (f.f === 'explosion' || f.f === 'fin') {
    grande(f.vi ? `¡GANA EL VILLANO (${villano})!` : '¡LA NAVE HA EXPLOTADO!', H * 0.45, '#ff4d6d', 34);
  }
  if (nv.cartel && ahora - nv.cartel.t0 < 5000) {
    const p = nv.cartel.puestos;
    ctx.globalAlpha = Math.min(1, (5000 - (ahora - nv.cartel.t0)) / 600);
    ctx.fillStyle = 'rgba(27,27,47,0.9)';
    ctx.beginPath(); ctx.roundRect(W * 0.06, H * 0.62, W * 0.62, 84, 16); ctx.fill();
    ctx.fillStyle = p.includes('villano') ? '#ff4d6d' : '#ffd23f'; ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
    ctx.fillText(`ERES: ${p.map((x) => NOMBRE_PUESTO[x]).join(' + ')}`, W * 0.37, H * 0.62 + 24);
    ctx.fillStyle = '#fff'; ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText(p.map((x) => AYUDA[x]).join(' '), W * 0.37, H * 0.62 + 56, W * 0.58);
    ctx.globalAlpha = 1;
  }
  if (nv.anuncio && ahora - nv.anuncio.t0 < 1800) {
    const edad = (ahora - nv.anuncio.t0) / 1000;
    ctx.save(); ctx.translate(W / 2, H * 0.22); const s = edad < 0.2 ? edad * 5 : 1; ctx.scale(s, s);
    ctx.font = 'bold 28px "Trebuchet MS", sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = LINEA;
    ctx.strokeText(nv.anuncio.txt, 0, 0); ctx.fillStyle = nv.anuncio.color; ctx.fillText(nv.anuncio.txt, 0, 0);
    ctx.restore();
  }
  if (nv.alerta > 0) {
    ctx.strokeStyle = `rgba(255,77,109,${nv.alerta})`; ctx.lineWidth = 18; ctx.strokeRect(0, 0, W, H);
    nv.alerta = Math.max(0, nv.alerta - 0.02);
  }
}

// Entre rondas: quién ganó, qué te toca ahora y cómo va la clasificación
function pantallaEntreRondas(ctx, vista, f, W, H) {
  const nombre = (id) => vista.jugadoresSala.get(id)?.nombre || '?';
  ctx.fillStyle = 'rgba(15,15,35,0.94)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillStyle = f.gr === 'villano' ? '#ff4d6d' : '#7ae582';
  ctx.fillText(`RONDA ${f.ro} de ${f.tr}: ${f.gr === 'villano' ? `¡gana el villano (${nombre(f.vi && f.vi.id)})!` : '¡gana la tripulación!'}`, W / 2, H * 0.17);
  const prox = f.prox;
  if (prox) {
    const mio = prox.villano === vista.miId ? ['villano'] : (prox.puestos[vista.miId] || ['espectador']);
    ctx.fillStyle = '#ffffff'; ctx.font = '16px "Trebuchet MS", sans-serif';
    ctx.fillText(`Siguiente ronda (${f.ro + 1} de ${f.tr}) · villano: ${nombre(prox.villano)}`, W / 2, H * 0.3);
    ctx.fillStyle = mio.includes('villano') ? '#ff4d6d' : '#ffd23f'; ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText(`TÚ SERÁS: ${mio.map((x) => NOMBRE_PUESTO[x]).join(' + ')}`, W / 2, H * 0.43);
    ctx.fillStyle = '#b9b9e0'; ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText(mio.map((x) => AYUDA[x]).join(' '), W / 2, H * 0.53, W * 0.9);
  }
  // clasificación provisional
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText('Clasificación', W / 2, H * 0.64);
  (f.top || []).forEach((t, i) => {
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#ffffff'; ctx.font = `${i === 0 ? 'bold ' : ''}14px "Trebuchet MS", sans-serif`;
    ctx.fillText(`${i + 1}. ${t.nombre} — ${t.total} puntos`, W / 2, H * 0.71 + i * 19);
  });
  ctx.fillStyle = '#b9b9e0'; ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(`Empieza en ${Math.max(1, Math.ceil(9 - f.tf))} s`, W / 2, H - 16);
}

// ============================================================
//  Eventos del servidor
// ============================================================
export function efecto(vista, e) {
  const nv = vista.nv;
  const miNave = vista.nvNave && e.nave === vista.nvNave.id;
  const soyVillano = (vista.nvPuestos || []).includes('villano');
  const anuncio = (txt, color) => { nv.anuncio = { txt, color, t0: performance.now() }; };
  switch (e.t) {
    case 'golpe':
      explosionEn(nv, e.x, e.y, 14, ['#ff9f1c', '#ffd23f', '#ffffff'], 300);
      if (miNave) { nv.temblor = 18; vibrar(120); sonido.plof(1); }
      if (soyVillano) sonido.plof(0.5);
      break;
    case 'bloqueo':
      explosionEn(nv, e.x, e.y, 10, ['#4cc9f0', '#ffffff'], 260);
      if (miNave) sonido.zap();
      break;
    case 'parada':
      explosionEn(nv, e.x, e.y, 16, ['#4cc9f0', '#ffffff', '#c0ff3e'], 320);
      if (miNave) { anuncio('¡PARADA PERFECTA!', '#4cc9f0'); sonido.zap(); sonido.caja(0.8); }
      break;
    case 'explosion':
      explosionEn(nv, e.x, e.y, 12 * e.g, e.roca ? ['#8d6e63', '#a1887f', '#ffd23f'] : ['#ff4d6d', '#ff9f1c', '#ffd23f'], 220 + e.g * 80, 5 + e.g * 2);
      sonido.boom(Math.min(1, 0.3 + e.g * 0.2));
      break;
    case 'boom':
      explosionEn(nv, e.x, e.y, 60, ['#ff4d6d', '#ff9f1c', '#ffd23f', '#ffffff'], 600, 10);
      nv.temblor = 30; vibrar([200, 100, 300]); sonido.boom(1);
      break;
    case 'pium': if (miNave) sonido.laser(0.25); break;
    case 'piu': sonido.laser(0.08, true); break;
    case 'averia': if (miNave) { anuncio(`¡AVERÍA: ${NOMBRE_SISTEMA[e.sistema]}!`, '#ff4d6d'); sonido.alarma(); } break;
    case 'reparado': if (miNave) { anuncio(`${NOMBRE_SISTEMA[e.sistema]} REPARADO`, '#7ae582'); sonido.caja(0.8); } break;
    case 'reactor': if (miNave) { anuncio('¡EL REACTOR HA PETADO!', '#ff9f1c'); nv.temblor = 15; sonido.boom(0.7); } break;
    case 'flecha': if (miNave) sonido.clic(); break;
    case 'flechaMal': if (miNave && (!e.id || e.id === vista.miId)) { sonido.toc(1); vibrar(60); } break;
    case 'energia': if (miNave) sonido.clic(); break;
    case 'sinBalas': if (e.id === vista.miId) { sonido.toc(1); vibrar(80); } break;
    case 'recargado': if (e.id === vista.miId) sonido.caja(0.7); break;
    case 'cargaBien': if (e.id === vista.miId) sonido.zap(); break;
    case 'cargaMal': if (e.id === vista.miId) { sonido.toc(1); vibrar(60); } break;
    case 'radarBien': if (miNave) sonido.caja(0.6); break;
    case 'radarMal': if (miNave) { anuncio('¡EL RADAR SE HA APAGADO!', '#ff4d6d'); sonido.toc(1); } break;
    case 'capsula':
      explosionEn(nv, e.x, e.y, 16, ['#7ae582', '#4cc9f0', '#ffffff'], 250);
      if (miNave) { anuncio(e.tipo === 'casco' ? '+25 CASCO' : '+50 ESCUDO', '#7ae582'); sonido.caja(1); }
      break;
    case 'alerta':
      if (miNave) { nv.alerta = 1; anuncio(`¡ALERTA! (${e.de})`, '#ff4d6d'); sonido.sirena(); vibrar(200); }
      break;
    case 'carta':
      if (soyVillano) { sonido.clic(); explosionEn(nv, e.x, e.y, 10, ['#ff4d6d', '#ffd23f'], 200); }
      else if (['emp', 'hackeo', 'niebla', 'agujero', 'jefe'].includes(e.c)) { anuncio(`¡El villano usa ${e.nombre}!`, '#e0aaff'); sonido.alarma(); }
      break;
    case 'noPuedes': if (soyVillano) { sonido.toc(1); vibrar(40); } break;
    case 'oleada': sonido.pitido(); if (soyVillano && e.cartas && e.cartas.length) anuncio(`Nueva carta: ${e.cartas.join(', ')}`, '#ffd23f'); break;
    case 'jefe': sonido.alarma(); anuncio('¡SE ACERCA EL JEFE!', '#ff4d6d'); break;
    case 'jefeFuera': anuncio('¡JEFE DERROTADO!', '#7ae582'); sonido.gol(); break;
    case 'despejado': sonido.caja(1); break;
    case 'victoria': sonido.gol(); break;
    case 'rotacion': sonido.clic(); break;
    case 'gameover': soyVillano ? sonido.gol() : sonido.trombon(); break;
    case 'sinVillano': anuncio('El villano se ha ido', '#ffd23f'); break;
    case 'ronda': sonido.pitido(); break;
    case 'finRonda': e.gano === 'villano' && soyVillano ? sonido.gol() : sonido.caja(1); break;
    default: break;
  }
  return true;
}

// ============================================================
//  HUD y botones (cambian según tu puesto)
// ============================================================
export function hud(vista) {
  const f = vista.ultimaFoto;
  if (!f) return '';
  const puestos = vista.nvPuestos || [];
  const record = (vista.records && vista.records.nave) || 0;
  return (f.tr > 1 ? `<span style="color:#b388ff">RONDA ${f.ro}/${f.tr}</span><span class="guion">·</span>` : '')
    + barraOleada(f) + `<span class="guion">·</span>`
    + (f.vi ? '' : `<span class="meta">Récord: ${record}</span><span class="guion">·</span>`)
    + `<span style="color:${puestos.includes('villano') ? '#ff4d6d' : '#7ae582'}">${puestos.map((p) => NOMBRE_PUESTO[p]).join(' + ')}</span>`
    + `<span class="guion">·</span>` + vidaNaves(f);
}

// Barra de vida de cada nave, igual para todos (también el villano y el radar).
// Con dos naves salen las dos.
// Barra de lo que queda de oleada (igual que la de la vida): con villano es tiempo, sin villano enemigos
function barraOleada(f) {
  const q = Math.max(0, Math.min(1, f.qo ?? 0));
  const etiqueta = `OLEADA ${f.ol}${f.meta ? '/' + f.meta : ''}`;
  if (f.f !== 'combate') return `<span style="color:#ffd23f">${etiqueta}</span>`;
  const resto = f.tiempo != null ? `${f.tiempo}s` : `${Math.round(q * 100)}%`;
  return `<span class="vida-nave"><b style="color:#ffd23f">${etiqueta}</b>`
    + `<span class="vida-barra"><i style="width:${Math.round(q * 100)}%;background:#ffd23f"></i></span>`
    + `<b style="color:#ffd23f">${resto}</b></span>`;
}

function vidaNaves(f) {
  return (f.naves || []).map((n, i) => {
    const c = Math.max(0, Math.round(n.casco));
    const color = !n.viva ? '#6c757d' : c > 50 ? '#7ae582' : c > 25 ? '#ffd23f' : '#ff4d6d';
    const etiqueta = f.naves.length > 1 ? `NAVE ${i + 1}` : 'NAVE';
    return `<span class="vida-nave${c <= 25 && n.viva ? ' peligro' : ''}"><b>${etiqueta}</b>`
      + `<span class="vida-barra"><i style="width:${c}%;background:${color}"></i></span>`
      + `<b style="color:${color}">${n.viva ? c + '%' : '💥'}</b></span>`;
  }).join(' ');
}

export function estadoBotones(vista) {
  const p = new Set(vista.nvPuestos || []);
  const nave = naveAhora(vista, vista.nvNave);
  const oculto = { oculto: true };
  const b = { a: oculto, b: oculto, c: oculto, d: oculto };
  let pista = '';
  if (p.has('villano')) {
    b.a = { texto: 'LANZAR' }; b.b = { texto: '◀ CARTA' }; b.c = { texto: 'CARTA ▶' };
    pista = 'Joystick: mover la mirilla';
  } else if (p.has('todo')) { b.a = { texto: 'FUEGO' }; b.b = { texto: 'ESCUDO' }; pista = 'Joystick: mover la nave'; }
  else if (p.has('piloto') && p.has('escudos')) {
    b.a = { texto: '▲ DELANTE' }; b.b = { texto: '▼ DETRÁS' }; b.c = { texto: '◀ IZQ.' }; b.d = { texto: 'DER. ▶' };
    pista = 'Joystick: mover · botones: escudos';
  } else if (p.has('piloto')) pista = 'Joystick: mover la nave';
  else if (p.has('radar') && p.has('artillero')) { b.a = { texto: 'FUEGO' }; pista = 'Joystick: apuntar'; }
  else if (p.has('radar')) {
    const q = nave && nave.rd && nave.rd.q;
    if (q) { b.a = { texto: `A: ${q.op[0]}`, resaltado: true }; b.b = { texto: `B: ${q.op[1]}`, resaltado: true }; b.c = { texto: `C: ${q.op[2]}`, resaltado: true }; }
    b.d = { texto: '¡ALERTA!' };
    pista = 'Joystick ◀ ▶: sintonizar';
  } else if (p.has('artillero') || p.has('artillero2')) {
    const m = nave && nave.mun && nave.mun[p.has('artillero2') ? 1 : 0];
    b.a = { texto: 'FUEGO', apagado: !!(m && m.s) };
    if (m && m.s) { b.b = { texto: SIMBOLO.b, resaltado: m.s[m.p] === 'b' }; b.c = { texto: SIMBOLO.c, resaltado: m.s[m.p] === 'c' }; b.d = { texto: SIMBOLO.d, resaltado: m.s[m.p] === 'd' }; }
    pista = 'Joystick: apuntar';
  } else if (p.has('escudos')) { b.a = { texto: 'CARGAR' }; pista = 'Joystick: escudo hacia ese lado'; }
  else if (p.has('ingeniero')) {
    b.a = { texto: '+MOTOR' }; b.b = { texto: '+ARMAS' }; b.c = { texto: '+ESCUDOS' };
    b.d = { texto: 'VENTILAR', resaltado: !!(nave && nave.pr > 75) };
    pista = 'Joystick: flechas de reparación';
  }
  return { ...b, pista };
}

export const margenLado = 45;
