// ============================================================
//  modos/infectado.js — EL INFECTADO en 3D
// ------------------------------------------------------------
//  Un laberinto a oscuras visto en tercera persona, por detrás:
//    · Humano: tu personaje del vestíbulo con una linterna. Solo
//      ves lo que alumbra y lo que no tapan las paredes.
//    · Infectado: ¡un zombi! Ve mejor a oscuras y oye a los humanos
//      cuando corren o abren puertas (sale una onda roja que se ve
//      a través de las paredes).
//  En el radar salen los jugadores CERCANOS: con su cara si están
//  sanos, con cara de zombi si están infectados.
// ============================================================

import * as M from '../motor3d.js';
import { rayoRect, girarEntrada } from '../compartido/fps.mjs';
import { Obra, textura, azarDe, geoBlanda } from '../obra3d.js';
import { mano } from '../avatar3d-gestos.js';
import { fotoCara } from '../personaje.js';
import { sonido, vibrar } from '../audio.js';

const THREE = M.THREE, m = (px) => px / 40, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const COLOR_INF = '#7cc576', ALTO = 3.1, CERCA = 620;       // CERCA: lo que alcanza el radar (px)
const corto = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };

export function iniciar(vista) {
  const I = vista.inf = {
    E: M.escena3d(), foto: null, cartel: null, letras: [], pings: [], explorado: null, anuncio: 0, mira: { giro: 0, incl: 0 }, primera: true,
    modelos: new Map(), dist: 3, ondas: [], abre: [], sube: [], luz: 1,
  };
  I.E.mano.visible = false;
  M.controlMirar(vista, I.mira, { botonesMirar: [], raton: false, limite: 0.6, sensibilidad: 0.0075 });
  prepararMapa(vista);
}

function prepararMapa(vista) {
  const mp = vista.init.mapa, I = vista.inf;
  vista.mapa = mp; I.explorado = new Uint8Array(mp.cols * mp.filas); I.anuncio = 4.5; I.primera = true; I.modelos.clear(); I.ondas = []; I.pings = [];
  construir(I.E, vista.init, I);
}

// Paredes que tapan ahora mismo: puertas cerradas + muros móviles cerrados
function paredesAhora(vista) {
  const f = vista.inf.foto, N = vista.init, extra = [];
  if (f) { N.puertas.forEach((p, i) => { if (Math.floor(f.pu[i] / 10) === 1) extra.push(p); }); N.muros.forEach((q, i) => { if (f.mu[i]) extra.push(q); }); }
  return extra;
}

function mandarMira(vista) { const g = vista.inf.mira; vista.extraEntrada = { r: g.giro, p: g.incl }; vista.enviarEntradaAhora?.(); }

export function alEstado(vista, foto) {
  const I = vista.inf; I.foto = foto;
  vista.extrasChoque = paredesAhora(vista);   // la predicción choca con ellas
  const yo = foto.j.find((q) => q.id === vista.miId);
  if (yo && I.primera) { I.primera = false; I.mira.giro = pasillo(vista, yo.x, yo.y); I.mira.incl = 0; mandarMira(vista); }
}
// al empezar, mirando hacia donde hay más pasillo
function pasillo(vista, x, y) { const L = vista.init.mapa.cajas; let mejor = 0, dm = -1; for (let k = 0; k < 4; k++) { const a = k * PI / 2, d = libre(L, x, y, a, 900); if (d > dm) { dm = d; mejor = a; } } return mejor; }
function libre(rects, x, y, a, max) { const dx = Math.cos(a), dy = Math.sin(a); let t = max; for (const r of rects) { if (Math.abs(r.x - x) > max + r.w || Math.abs(r.y - y) > max + r.h) continue; const q = rayoRect(x, y, dx, dy, r); if (q < t) t = q; } return t; }

export function antesDePredecir(vista, p, entrada) {
  const I = vista.inf, f = I.foto, w = girarEntrada(entrada, I.mira.giro); entrada.x = w.x; entrada.y = w.y;
  if (!f) return;
  const yo = f.j.find((q) => q.id === vista.miId); if (!yo) return;
  p.mult = yo.mu;
  if (yo.i && f.sal > 0) { entrada.x = 0; entrada.y = 0; }
}

export function ocultarMandos(vista) { const f = vista.inf.foto; return !f || f.f !== 'juego'; }

// ============================================================
//  El laberinto: un hospital abandonado
// ============================================================
const T3s = {};
function texturas(lugar = 'hospital') {
  let T3 = T3s[lugar]; if (T3) return T3;
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.eterna = true; return t; };
  const remolino = cv(128, 128, (c) => { c.translate(64, 64); const g = c.createRadialGradient(0, 0, 2, 0, 0, 62); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#c9a6ff'); g.addColorStop(0.8, 'rgba(110,60,220,0.75)'); g.addColorStop(1, 'rgba(90,40,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); for (let q = 0; q < 40; q++) { const a = k * 2.094 + q * 0.13, r = q * 1.5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); } });
  const huella = cv(128, 128, (c) => { c.fillStyle = 'rgba(150,220,70,0.85)'; c.beginPath(); c.ellipse(64, 82, 24, 26, 0, 0, 7); c.fill(); for (const [x, y, a, l] of [[34, 60, -0.7, 15], [50, 38, -0.2, 20], [66, 32, 0, 21], [83, 40, 0.25, 19], [98, 66, 0.9, 14]]) { c.beginPath(); c.ellipse(x, y, 7, l, a, 0, 7); c.fill(); } for (const x of [50, 62, 78]) { c.fillRect(x, 95, 4, 16 + x % 17); } });
  const cartel = (txt, fondo, col) => cv(256, 128, (c, w, h) => { c.fillStyle = fondo; c.fillRect(0, 0, w, h); c.strokeStyle = col; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = col; c.font = `bold ${txt.length > 9 ? 34 : 48}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2 + 4); });
  T3 = T3s[lugar] = { remolino, huella, carteles: TONOS[lugar].textos.map((q) => cartel(...q)) };
  return T3;
}
// cuatro sitios abandonados: mismo laberinto, distinto miedo
const TONOS = {
  hospital: { zocalo: 0x4f8f88, yeso: 0xcfd2c4, suelo: 0x9aa7a8, mold: 0x2f5a56, mz: 'hormigon', my: 'revoco', niebla: 0x05070c, hemi: 0x8fa6d8, luz: [0.75, 0.95, 0.85], textos: [['SALIDA →', '#0b5d3a', '#e8fff2'], ['SILENCIO', '#23314f', '#e6eeff'], ['¡CUIDADO!', '#f2c200', '#1b1b1b'], ['URGENCIAS', '#8f1420', '#ffe9ea'], ['NO CORRER', '#ffffff', '#c1121f']] },
  colegio: { zocalo: 0x3f7a52, yeso: 0xe6d9a8, suelo: 0xc2b08a, mold: 0xd9b45a, mz: 'tabla', my: 'revoco', niebla: 0x0a0906, hemi: 0xb0a078, luz: [1, 0.9, 0.6], textos: [['2.º B', '#1f4d3c', '#ffffff'], ['COMEDOR →', '#8a4b1f', '#fff0d0'], ['CASTIGADO', '#8f1420', '#ffe9ea'], ['¡NO CORRER!', '#ffffff', '#c1121f'], ['EXAMEN HOY', '#23314f', '#ffe27a']] },
  mansion: { zocalo: 0x9a643c, yeso: 0xc86a7c, suelo: 0xc89468, mold: 0xb98a3a, mz: 'tabla', my: 'papel', niebla: 0x0a0508, hemi: 0xc8a8c0, luz: [1, 0.62, 0.3], textos: [['VETE', '#2a0a10', '#ff5a5a'], ['CRIPTA ↓', '#2a2030', '#d8c8ff'], ['BIBLIOTECA', '#3a2414', '#ffe0a0'], ['1784', '#3a2414', '#e0c080'], ['NO MIRES', '#12080c', '#ffb0b0']] },
  barco: { zocalo: 0x8a3a2a, yeso: 0x5a7a8a, suelo: 0x7a8a90, mold: 0xd8dde4, mz: 'metal', my: 'metal', niebla: 0x03080c, hemi: 0x6fa0b8, luz: [0.6, 0.9, 1], textos: [['CUBIERTA 3', '#12354a', '#dff4ff'], ['SALVAVIDAS', '#c1121f', '#ffffff'], ['MÁQUINAS →', '#f2c200', '#1b1b1b'], ['S.O.S.', '#8f1420', '#ffe9ea'], ['CAPITÁN', '#12354a', '#ffe27a']] },
};
let TONO = TONOS.hospital;

export function construir(E, N, I) {
  M.limpiar(E); const lugar = TONOS[N.lugar] ? N.lugar : 'hospital'; TONO = TONOS[lugar];
  const mp = N.mapa, W = m(mp.ancho), H = m(mp.alto), az = azarDe(Math.round(mp.cajas.reduce((s, r) => s + r.x * 3 + r.y, 7)) % 99991 + 3), X = texturas(lugar), O = new Obra();
  E.scene.background = new THREE.Color(TONO.niebla); E.scene.fog = new THREE.Fog(TONO.niebla, 2.5, 11); E.camera.fov = 66; E.camera.far = 60; E.camera.updateProjectionMatrix();
  E.hemi.color.set(TONO.hemi); E.hemi.groundColor.set(0x2a2f3a); E.hemi.intensity = 0.42; E.sol.intensity = 0;
  // suelo de baldosas, con manchas y charcos de baba
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const l = 0.86 + az() * 0.14; c.fillStyle = (a + b) % 2 ? `rgb(${176 * l | 0},${190 * l | 0},${188 * l | 0})` : `rgb(${120 * l | 0},${140 * l | 0},${142 * l | 0})`; c.fillRect(a * 64 + 1, b * 64 + 1, 62, 62); } for (let k = 0; k < 50; k++) { c.fillStyle = `rgba(40,34,24,${0.05 + az() * 0.1})`; c.beginPath(); c.arc(az() * 256, az() * 256, 4 + az() * 24, 0, 7); c.fill(); }
  if (lugar === 'mansion' || lugar === 'colegio') { for (let f = 0; f < 8; f++) { const l = 0.8 + az() * 0.2; c.fillStyle = lugar === 'mansion' ? `rgb(${128 * l | 0},${84 * l | 0},${56 * l | 0})` : `rgb(${196 * l | 0},${168 * l | 0},${120 * l | 0})`; c.fillRect(0, f * 32, 256, 31); c.fillStyle = 'rgba(20,10,4,0.6)'; c.fillRect(0, f * 32 + 30, 256, 2); c.fillRect((f * 91) % 256, f * 32, 2, 31); } } if (lugar === 'barco') { c.fillStyle = '#8a969c'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(30,40,48,0.35)'; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { c.save(); c.translate(a * 32 + 16, b * 32 + 16); c.rotate((a + b) % 2 ? 0.8 : -0.8); c.fillRect(-9, -2, 18, 4); c.restore(); } c.fillStyle = 'rgba(120,60,20,0.35)'; for (let k = 0; k < 16; k++) { c.beginPath(); c.arc(az() * 256, az() * 256, 5 + az() * 20, 0, 7); c.fill(); } }
  const ts = new THREE.CanvasTexture(cv); ts.wrapS = ts.wrapT = THREE.RepeatWrapping; ts.repeat.set(W / 3.75, H / 3.75); ts.colorSpace = THREE.SRGBColorSpace; ts.anisotropy = 4;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: ts, color: TONO.suelo })); suelo.position.set(W / 2, 0, H / 2); E.mundo.add(suelo);
  // paredes: zócalo de azulejo, yeso desconchado y rodapié; y el borde de fuera
  const muro = (x, z, w, d) => { O.caja(TONO.mz, x, 0, z, w, 1.15, d, { color: TONO.zocalo, tam: 1.6 }); O.caja(TONO.my, x, 1.15, z, w - 0.03, ALTO - 1.15, d - 0.03, { color: TONO.yeso, tam: 3.2, ao: 0 }); O.caja('liso', x, 1.12, z, w + 0.04, 0.07, d + 0.04, { color: TONO.mold, ao: 0 }); O.caja('liso', x, 0, z, w + 0.05, 0.12, d + 0.05, { color: 0x20262b, ao: 0 }); };
  for (const r of mp.cajas) muro(m(r.x), m(r.y), m(r.w), m(r.h));
  for (const [x, z, w, d] of [[W / 2, -0.3, W + 1.2, 0.6], [W / 2, H + 0.3, W + 1.2, 0.6], [-0.3, H / 2, 0.6, H], [W + 0.3, H / 2, 0.6, H]]) muro(x, z, w, d);
  // cosas pegadas a las paredes (no chocan): carteles, huellas de baba, tuberías, camillas plegadas y luces rotas
  const pared = (k) => { const r = mp.cajas[k], vert = r.h > r.w, s = az() < 0.5 ? -1 : 1, l = (az() - 0.5) * (vert ? r.h : r.w) * 0.4; return vert ? { x: m(r.x + s * r.w / 2) + s * 0.025, z: m(r.y + l), ry: s > 0 ? PI / 2 : -PI / 2, nx: s, nz: 0 } : { x: m(r.x + l), z: m(r.y + s * r.h / 2) + s * 0.025, ry: s > 0 ? 0 : PI, nx: 0, nz: s }; };
  const plano = (t, w, h, p, y, luz = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, transparent: true, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: luz, depthWrite: false })); o.position.set(p.x, y, p.z); o.rotation.y = p.ry; E.mundo.add(o); return o; };
  const luces = [];
  for (let k = 0; k < mp.cajas.length; k++) {
    const q = az(), p = pared(k);
    if (q >= 0.24 && N.puertas.some((d) => Math.hypot(d.x - p.x * 40, d.y - p.z * 40) < 135)) continue;      // nada que sobresalga donde se abre una puerta
    if (q < 0.1) plano(X.carteles[az() * X.carteles.length | 0], 1.1, 0.55, p, 2.05, 0.22);
    else if (q < 0.24) for (let j = 0; j < 2 + az() * 2; j++) { const o = plano(X.huella, 0.36, 0.36, { ...p, x: p.x + (p.nz ? (az() - 0.5) * 1.1 : 0), z: p.z + (p.nx ? (az() - 0.5) * 1.1 : 0) }, 1.0 + az() * 0.8, 0.45); o.rotation.z = (az() - 0.5) * 1.4; }
    else if (q < 0.34 && lugar === 'colegio') { for (let j = -1; j <= 1; j++) O.caja('chapa', p.x + p.nx * 0.16 + (p.nz ? j * 0.42 : 0), 0, p.z + p.nz * 0.16 + (p.nx ? j * 0.42 : 0), p.nx ? 0.32 : 0.4, 1.9, p.nx ? 0.4 : 0.32, { color: [0x3a6ea5, 0xc1443a, 0x4a8a5a][j + 1], ao: 0 }); }
    else if (q < 0.34 && lugar === 'mansion') { O.caja('tabla', p.x + p.nx * 0.05, 1.35, p.z + p.nz * 0.05, p.nx ? 0.08 : 0.95, 1.15, p.nx ? 0.95 : 0.08, { color: 0xb98a3a, ao: 0 }); O.caja('liso', p.x + p.nx * 0.095, 1.44, p.z + p.nz * 0.095, p.nx ? 0.02 : 0.76, 0.96, p.nx ? 0.76 : 0.02, { color: 0x1c1418, ao: 0 }); O.malla('liso', new THREE.SphereGeometry(1, 12, 10), p.x + p.nx * 0.11, 2.0, p.z + p.nz * 0.11, { sx: p.nx ? 0.02 : 0.16, sy: 0.21, sz: p.nx ? 0.16 : 0.02, color: 0xd8c0a0 }); for (const s of [-0.06, 0.06]) O.malla('liso:luz', new THREE.SphereGeometry(0.022, 6, 5), p.x + p.nx * 0.13 + (p.nz ? s : 0), 2.03, p.z + p.nz * 0.13 + (p.nx ? s : 0), { color: 0xff3030 }); }
    else if (q < 0.34 && lugar === 'barco') { O.malla('liso', new THREE.TorusGeometry(0.34, 0.09, 8, 22), p.x + p.nx * 0.08, 1.7, p.z + p.nz * 0.08, { ry: p.nx ? PI / 2 : 0, color: 0xff5a2a }); }
    else if (q < 0.34) { O.caja('metal', p.x + p.nx * 0.1, 0, p.z + p.nz * 0.1, p.nx ? 0.2 : 0.75, 0.75, p.nx ? 0.75 : 0.2, { color: 0x9db0b5 }); O.caja('liso', p.x + p.nx * 0.21, 0.3, p.z + p.nz * 0.21, p.nx ? 0.02 : 0.16, 0.16, p.nx ? 0.16 : 0.02, { color: 0xc1121f, ao: 0 }); }
    else if (q < 0.42) { for (const s of [-0.12, 0.12]) O.cil('metal', p.x + p.nx * 0.07 + (p.nz ? s : 0), 0, p.z + p.nz * 0.07 + (p.nx ? s : 0), 0.05, 0.05, ALTO, { seg: 7, color: s < 0 ? 0xb0573a : 0x8f9aa0, ao: 0 }); }
    else if (q < 0.53) { const o = new THREE.Mesh(new THREE.BoxGeometry(p.nx ? 0.08 : 0.9, 0.12, p.nx ? 0.9 : 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true })); o.position.set(p.x + p.nx * 0.05, 2.62, p.z + p.nz * 0.05); E.mundo.add(o); luces.push({ o, f: az() * 20, tipo: az() }); }
  }
  O.terminar(E, { sombra: false, trozos: [W, H, 8, 5] });
  E.vivos.push((t) => { for (const l of luces) { const q = Math.sin(t * 9 + l.f * 7) * Math.sin(t * 23 + l.f) + Math.sin(t * 2.1 + l.f); const on = l.tipo < 0.35 ? 0.9 : q > 0.25 ? 1 : 0.12; l.o.material.color.setRGB(TONO.luz[0] * on, TONO.luz[1] * on, TONO.luz[2] * on); } });
  // trampillas y teletransportes
  for (const q of mp.trampillas || []) { const r = m(q.r), g = new Obra(), G = new THREE.Group(); G.position.set(m(q.x), 0, m(q.y)); g.caja('liso', 0, 0.006, 0, r * 2.2, 0.02, r * 2.2, { color: 0x15110c, ao: 0 }); for (let k = 0; k < 4; k++) g.caja('madera', (k - 1.5) * r * 0.5, 0.026, 0, r * 0.46, 0.03, r * 1.96, { color: 0xb98a56, tam: 1, ao: 0 }); for (const s of [-1, 1]) g.caja('metal', 0, 0.05, s * r * 0.62, r * 1.96, 0.025, 0.12, { color: 0x4a4f57, ao: 0 }); g.malla('liso', new THREE.TorusGeometry(0.12, 0.022, 6, 14).rotateX(PI / 2), 0, 0.075, 0, { color: 0xffd23f, ao: 0 }); g.terminar({ mundo: G }, { sombra: false }); E.mundo.add(G); }
  const giran = []; for (const p of mp.portales || []) for (const q of [p.a, p.b]) { const r = m(p.r), G = new THREE.Group(); G.position.set(m(q.x), 0.05, m(q.y)); const d = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.3, r * 2.3).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: X.remolino, transparent: true, depthWrite: false })); const c2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.8, 2.3, 24, 1, true).translate(0, 1.15, 0), new THREE.MeshBasicMaterial({ color: 0xa070ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); G.add(d, c2); E.mundo.add(G); giran.push([d, c2]); }
  E.vivos.push((t) => { giran.forEach(([d, c2], i) => { d.rotation.y = t * 2.2 + i; c2.material.opacity = 0.13 + Math.sin(t * 4 + i) * 0.05; }); });
  if (!I) return;
  // ---- puertas (hoja, marco y tirador), muros que suben del suelo, linterna y luz del que lleva la cámara ----
  I.puertas = N.puertas.map((p) => {
    const g = new THREE.Group(), v = p.eje === 'e', Lp = m(v ? p.h : p.w) + 0.2, L = Lp - 0.75, G = new Obra(), marco = new THREE.Group(); g.position.set(m(p.x), 0, m(p.y)); g.rotation.y = v ? PI / 2 : 0;
    for (const s of [-1, 1]) G.caja('madera', s * (L / 2 + 0.02), 0, 0, 0.14, 2.62, 0.62, { color: 0x7a5230, ao: 0 }); for (const s of [-1, 1]) G.caja(TONO.my, s * (L / 2 + 0.09 + (Lp - L) / 4 + 0.13), 0, 0, (Lp - L) / 2 + 0.26, ALTO, 0.6, { color: TONO.yeso, tam: 3.2, ao: 0 });
    G.caja('madera', 0, 2.5, 0, L + 0.2, 0.16, 0.62, { color: 0x7a5230, ao: 0 }); G.caja(TONO.my, 0, 2.66, 0, L + 0.3, ALTO - 2.66, 0.6, { color: TONO.yeso, tam: 3.2, ao: 0 }); G.terminar({ mundo: marco }, { sombra: false }); g.add(marco);
    const hojas = [-1, 1].map((s) => { const e = new THREE.Group(), H2 = new Obra(); e.position.x = s * L / 2; const w = L / 2 - 0.02; H2.caja('madera', -s * w / 2, 0.02, 0, w, 2.46, 0.09, { color: 0xc08a54, tam: 1.4, ao: 0 }); for (const y of [0.25, 1.35]) H2.caja('madera', -s * w / 2, y, 0, w * 0.72, 0.85, 0.12, { color: 0x9c6b3c, tam: 1.4, ao: 0 }); for (const z of [-0.09, 0.09]) H2.malla('metal', new THREE.SphereGeometry(0.06, 8, 6), -s * (w - 0.12), 1.12, z, { color: 0xffd23f }); H2.terminar({ mundo: e }, { sombra: false }); g.add(e); return e; });
    // tablas rotas en el suelo
    const rota = new THREE.Group(), R = new Obra(); for (let k = 0; k < 9; k++) R.caja('madera', (az() - 0.5) * L * 0.85, 0.02 + k * 0.004, (az() - 0.5) * 1.5, 0.5 + az() * 0.7, 0.05, 0.16, { ry: az() * 6, color: 0xb07a43, tam: 1, ao: 0 }); R.terminar({ mundo: rota }, { sombra: false }); rota.visible = false; g.add(rota);
    E.mundo.add(g); return { g, hojas, rota, abre: 1, va: 1, dir: 1, tiembla: 0, L };
  });
  I.muros = N.muros.map((r) => { const g = new THREE.Group(), G = new Obra(), w = m(r.w), d = m(r.h), v = d > w, L = Math.max(w, d); G.caja('metal', 0, 0, 0, w, ALTO - 0.15, d, { color: 0x8d86b5, tam: 1.5 }); for (let k = 0; k < 6; k++) { const l = (k - 2.5) * L / 6; G.caja('liso', v ? 0 : l, ALTO - 0.55, v ? l : 0, v ? w + 0.02 : L / 12, 0.3, v ? L / 12 : d + 0.02, { color: 0xffc400, ao: 0 }); } G.terminar({ mundo: g }, { sombra: false }); const luz = new THREE.Mesh(new THREE.BoxGeometry(v ? w + 0.05 : 0.5, 0.12, v ? 0.5 : d + 0.05), new THREE.MeshBasicMaterial({ color: 0x551010 })); luz.position.y = ALTO - 0.1; g.add(luz); const ranura = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.02, d * 1.02), new THREE.MeshLambertMaterial({ color: 0x2c2a3c })); ranura.position.set(m(r.x), 0.005, m(r.y)); g.position.set(m(r.x), 0, m(r.y)); E.mundo.add(g, ranura); return { g, luz, ranura, y: null }; });
  I.foco = new THREE.SpotLight(0xfff0cf, 60, 15, 0.62, 0.55, 1.25); I.foco.target = new THREE.Object3D(); E.mundo.add(I.foco, I.foco.target);
  I.aura = new THREE.PointLight(0xffe2b8, 5, 6.5, 1.4); E.mundo.add(I.aura);
}

// ============================================================
//  Los personajes
// ============================================================
function crear(vista, id, inf) {
  const info = vista.jugadoresSala.get(id) || { color: '#cccccc', nombre: '?' };
  const g = M.crearPersonaje(info.color, info.nombre, id === vista.miId ? '#ffd23f' : inf ? '#b6f09c' : '#ffffff', info.quien);
  if (inf) M.vestirZombi(g, info); else M.vestirJugador(g, info);
  g.userData.nombreSp.scale.multiplyScalar(0.55); g.userData.nombreSp.position.y = 2.12; if (id === vista.miId) g.userData.nombreSp.visible = false;
  const s = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false })); s.position.y = 0.012; g.add(s);
  // linterna en la mano (solo los humanos)
  if (!inf) { const l = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.17, 10), new THREE.MeshLambertMaterial({ color: 0x2b2f3a })), b = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.034, 0.07, 12), new THREE.MeshLambertMaterial({ color: 0xffb52e })), c = new THREE.Mesh(new THREE.CircleGeometry(0.047, 14), new THREE.MeshBasicMaterial({ color: 0xfff7d8 })), h = new THREE.Mesh(new THREE.ConeGeometry(0.62, 3.0, 20, 1, true).translate(0, -1.5, 0), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.075, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); a.rotation.z = b.rotation.z = -PI / 2; b.position.x = 0.11; c.position.x = 0.147; c.rotation.y = PI / 2; h.rotation.z = PI / 2; h.position.x = 0.15; l.add(a, b, c, h); g.add(l); g.userData.lint = l; g.userData.haz = h; g.userData.bomb = c; }
  return { g, inf, ang: null, emb: 0, trans: inf ? 1.2 : 0, fase: Math.random() * 6, firma: `${inf}|${info.color}|${info.traje}|${info.quien}|${info.sombrero}` };
}
// andar de zombi: brazos por delante, cojeando, la cabeza torcida
function posturaZombi(L, vel, dt, t, mareo) {
  const u = L.g.userData, J = u.J; M.animarPersonaje(L.g, 0, dt); J.raiz.rotation.set(0, 0, 0); J.raiz.position.set(0, 0, 0);
  if (u.arma) u.arma.mano.visible = false;
  L.paso = (L.paso || 0) + dt * (1.6 + vel * 1.25); const a = Math.min(1, vel / 3), s = Math.sin(L.paso), tt = t + L.fase;
  const pr = (i, ad, fu, ro, to = 0) => { const N = i ? 'D' : 'I', z = i ? 1 : -1; J['muslo' + N].rotation.set(-z * fu, 0, ad); J['rodilla' + N].rotation.set(0, 0, -ro); J['tobillo' + N].rotation.set(0, 0, to); };
  pr(0, s * 0.62 * a + 0.08, 0.07, 0.18 + Math.max(0, Math.cos(L.paso)) * 0.8 * a, 0); pr(1, -s * 0.36 * a - 0.05, 0.1, 0.08 + Math.max(0, -Math.cos(L.paso)) * 0.25 * a, 0.12 * a);   // la derecha la arrastra
  J.raiz.position.y = -0.03 - Math.abs(s) * 0.03; J.raiz.rotation.x = s * 0.09 * (0.4 + a); J.torso.rotation.z = -0.16 - a * 0.14; J.pecho.rotation.x = -s * 0.1 * (0.4 + a); J.pecho.rotation.y = s * 0.12 * a;
  J.cuello.rotation.z = 0.12; J.cabeza.rotation.x = 0.32 + Math.sin(tt * 1.3) * 0.14; J.cabeza.rotation.y = Math.sin(tt * 0.8) * 0.3; J.cabeza.rotation.z = Math.sin(tt * 2.1) * 0.06;
  const ext = L.emb > 0 ? 0.12 : 0; for (let i = 0; i < 2; i++) { const z = i ? 1 : -1; mano(J, i, V(0.47 + ext + Math.sin(tt * 2.4 + i * 2) * 0.03, (i ? 0.2 : 0.3) + Math.sin(tt * 3.1 + i * 1.7) * 0.05, z * 0.16), V(-0.1, -1, z * 0.5), V(1, i ? -0.5 : 0.15, 0), V(0, -1, 0)); }
  if (L.emb > 0) { const k = Math.sin(Math.min(1, L.emb / 0.32) * PI); J.raiz.position.y += 0.22 * k; J.torso.rotation.z = -0.55 * k - 0.16; J.cuello.rotation.z = 0.45 * k; pr(0, 0.9 * k, 0.1, 0.9 * k); pr(1, -0.8 * k, 0.1, 0.5 * k); }
  // recién contagiado: convulsiones
  if (L.trans > 0 || mareo) { const q = tt * 26; J.raiz.rotation.x += Math.sin(q) * 0.1; J.torso.rotation.x += Math.cos(q * 0.9) * 0.18; J.cabeza.rotation.x += Math.sin(q * 1.2) * 0.3; }
}
// humano: anda de puntillas si va despacio; con la linterna por delante
// mano al pomo: el brazo izquierdo sigue el tirador de la hoja más cercana mientras se mueve
const T_PUERTA = 0.62;
function manoPuerta(I, L, t) {
  const q = L.puerta, D = I.puertas[q.i]; if (!D) return; const J = L.g.userData.J, k = Math.min(1, q.t / 0.17) * Math.min(1, (T_PUERTA - q.t) / 0.16);
  J.torso.rotation.z = -0.24 * k; J.pecho.rotation.y = -0.35 * k; J.cabeza.rotation.z = -0.1 * k;
  L.g.updateMatrixWorld(true); D.g.updateMatrixWorld(true);
  const w = q.hoja === undefined ? D.hojas.map((h, n) => { const s = n ? 1 : -1; return [h.localToWorld(V(-s * (D.L / 2 - 0.14), 1.12, 0)).distanceTo(J.pecho.getWorldPosition(V(0, 0, 0))), n]; }).sort((a, b) => a[0] - b[0])[0][1] : q.hoja; q.hoja = w;
  const s = w ? 1 : -1, obj = J.pecho.worldToLocal(D.hojas[w].localToWorld(V(-s * (D.L / 2 - 0.14), 1.12, 0)));
  if (obj.length() > 0.86) obj.setLength(0.86); obj.x = Math.max(0.12, obj.x);
  mano(J, 0, V(0.2, -0.3, -0.28).lerp(obj, k), V(-0.2, -1, -0.5));
}
function posturaHumano(L, p, vel, dt, t, d, I) {
  const u = L.g.userData, J = u.J; M.animarPersonaje(L.g, vel, dt); if (u.arma) { u.arma.mano.visible = false; u.arma.funda.visible = true; }
  const sig = vel > 0.4 && !d.ru, tt = t + L.fase;
  if (sig) { J.torso.rotation.z = -0.26; J.cuello.rotation.z = 0.2; J.raiz.position.y -= 0.07; } else if (d.ru) { J.torso.rotation.z = -0.14; J.cabeza.rotation.y = Math.sin(tt * 5) * 0.35; }
  // brazo derecho estirado con la linterna; el izquierdo, encogido de miedo si corre
  mano(J, 1, V(0.44, 0.1 + Math.sin(tt * 2) * 0.012, 0.15), V(-0.3, -1, 0.5)); if (sig) mano(J, 0, V(0.34, 0.2, -0.12), V(-0.2, -1, -0.6));
  if (L.puerta) manoPuerta(I, L, t);
  if (d.m) { const q = tt * 9; J.raiz.rotation.x = Math.sin(q) * 0.18; J.cabeza.rotation.x = Math.cos(q) * 0.4; } else J.raiz.rotation.x = 0;
}

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const I = vista.inf, E = I.E, f = I.foto, N = vista.init;
  if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000, datos = new Map(f.j.map((q) => [q.id, q])), yoD = datos.get(vista.miId), soyInf = !!(yoD && yoD.i), yo = estado.jugadores.find((q) => q.id === vista.miId) || { x: vista.mapa.ancho / 2, y: vista.mapa.alto / 2, vx: 0, vy: 0 };
  // ---------- puertas y muros ----------
  I.puertas.forEach((p, i) => {
    const e = Math.floor(f.pu[i] / 10), vida = f.pu[i] % 10; p.tiembla = Math.max(0, p.tiembla - dt); // la hoja gira en 0,35 s (y al cerrar da un golpecito)
    const quiere = e === 1 ? 0 : 1; if (p.va !== quiere) { p.va += Math.sign(quiere - p.va) * Math.min(Math.abs(quiere - p.va), dt / 0.35); if (p.va === 0) p.tiembla = 0.22; } p.abre = p.va * p.va * (3 - 2 * p.va); p.rota.visible = e === 2;
    const gol = p.tiembla > 0 ? Math.sin(t * 60) * p.tiembla * 0.25 : 0; p.hojas.forEach((h, k) => { const s = k ? 1 : -1; h.visible = e !== 2; h.rotation.y = s * p.abre * 1.54 * p.dir + gol; h.rotation.z = e === 1 ? (3 - vida) * 0.035 * s : 0; });
  });
  I.muros.forEach((q, i) => { const y = f.mu[i] ? 0 : -ALTO - 0.1; q.y = q.y === null ? y : q.y + (y - q.y) * Math.min(1, dt * 6); q.g.position.y = q.y; q.g.visible = q.y > -ALTO; const av = f.am && Math.floor(t * 6) % 2; q.luz.material.color.setHex(av ? 0xff3030 : 0x5a1414); q.ranura.material.color.setHex(av ? 0xb03030 : 0x2c2a3c); });

  // ---------- personajes ----------
  const vistos = new Set(), tapan = [...vista.mapa.cajas, ...paredesAhora(vista)];
  for (const p of estado.jugadores) {
    const d = datos.get(p.id); if (!d) continue; vistos.add(p.id);
    const info = vista.jugadoresSala.get(p.id) || {}, inf = !!d.i, firma = `${inf}|${info.color}|${info.traje}|${info.quien}|${info.sombrero}`; let L = I.modelos.get(p.id);
    if (!L || L.firma !== firma) { const ang = L ? L.ang : null; if (L) E.mundo.remove(L.g); L = crear(vista, p.id, inf); L.ang = ang; E.mundo.add(L.g); I.modelos.set(p.id, L); }
    const mio = p.id === vista.miId, vel = Math.hypot(p.vx, p.vy) / 40; let q = L.ang ?? (mio ? I.mira.giro : 0); if (vel > 0.5) q = Math.atan2(p.vy, p.vx); else if (mio && !inf) q = I.mira.giro;
    // abriendo o cerrando: se gira hacia la puerta y da un paso hacia ella (solo se ve; no cambia dónde estás)
    let px = 0, py = 0; if (L.puerta) { const w = L.puerta; w.t += dt; if (w.t >= T_PUERTA) L.puerta = null; else { const P = N.puertas[w.i], dx = P.x - p.x, dy = P.y - p.y, D = Math.hypot(dx, dy) || 1, a = Math.min(34, Math.max(0, D - 26)) * Math.sin(Math.min(1, w.t / T_PUERTA) * PI); q = Math.atan2(dy, dx); px = dx / D * a; py = dy / D * a; } }
    L.ang = L.ang === null ? q : L.ang + corto(q - L.ang) * Math.min(1, dt * (L.puerta ? 20 : 11)); L.emb = Math.max(0, L.emb - dt); L.trans = Math.max(0, L.trans - dt);
    L.g.position.set(m(p.x + px), 0, m(p.y + py)); L.g.rotation.set(0, -L.ang, 0);
    if (inf) posturaZombi(L, vel, dt, t, d.m); else posturaHumano(L, p, vel, dt, t, d, I);
    const u = L.g.userData; if (u.real) u.real.actualizar();
    if (u.lint) { L.g.updateMatrixWorld(true); const w = u.J.munecaD.localToWorld(V(0, -0.08, 0)); L.g.worldToLocal(w); u.lint.position.copy(w); const on = !f.ap || Math.random() < 0.06; u.haz.visible = on; const lar = Math.min(3, m(libre(tapan, p.x, p.y, L.ang, 130)) - 0.55); u.haz.scale.set(Math.max(0.15, lar / 3), Math.max(0.05, lar / 3), Math.max(0.15, lar / 3)); u.bomb.material.color.setHex(on ? 0xfff7d8 : 0x3a3a30); }
    // el que oye: ruido de los humanos (solo lo notan los infectados)
    if (soyInf && !inf && d.ru && Math.hypot(p.x - yo.x, p.y - yo.y) > 160) ping(I, E, p.id, p.x, p.y);
  }
  for (const [id, L] of I.modelos) if (!vistos.has(id)) { E.mundo.remove(L.g); I.modelos.delete(id); }

  // ---------- cámara: detrás, sin atravesar paredes ----------
  const ex = vista.entrada?.x || 0, ey = vista.entrada?.y || 0;
  if (f.f === 'juego' && !vista.pausa && Math.abs(ex) > 0.15) { I.mira.giro += ex * Math.min(1, 0.5 + Math.abs(ey)) * 1.9 * dt; I.tMira = (I.tMira || 0) + dt; if (I.tMira > 0.03) { I.tMira = 0; mandarMira(vista); } }
  const gi = I.mira.giro, borde = (a) => { const dx = Math.cos(a), dy = Math.sin(a); return Math.min(dx > 0 ? (vista.mapa.ancho - yo.x) / dx : dx < 0 ? -yo.x / dx : 1e9, dy > 0 ? (vista.mapa.alto - yo.y) / dy : dy < 0 ? -yo.y / dy : 1e9); };
  // tres rayos hacia atrás (centro y lados) para que la esquina de una pared no tape la vista
  let quiere = 3.3; for (const o of [-0.16, 0, 0.16]) quiere = Math.min(quiere, m(Math.min(libre(tapan, yo.x, yo.y, gi + PI + o, 150), borde(gi + PI + o))) - 0.24); quiere = Math.max(0.55, quiere);
  I.dist += (quiere - I.dist) * Math.min(1, dt * (quiere < I.dist ? 16 : 4));
  const cerca = 1 - Math.min(1, (I.dist - 0.55) / 2.2), inc = I.mira.incl, x = m(yo.x), z = m(yo.y), cx = x - Math.cos(gi) * I.dist, cz = z - Math.sin(gi) * I.dist, cy = 2.12 + cerca * 0.45 - inc * 1.2;
  if (!I.cam) I.cam = V(cx, cy, cz); if (I.cam.distanceTo(V(cx, cy, cz)) > 6) I.cam.set(cx, cy, cz); I.cam.lerp(V(cx, cy, cz), Math.min(1, dt * 16));
  const tm = vista.temblor > 0 ? vista.temblor * 0.008 : 0; vista.temblor = Math.max(0, vista.temblor - dt * 40);
  E.camera.position.copy(I.cam); E.camera.position.x += (Math.random() - 0.5) * tm; E.camera.position.y = Math.min(ALTO - 0.25, E.camera.position.y + (Math.random() - 0.5) * tm); E.camera.lookAt(x + Math.cos(gi) * 1.7, 1.28 + inc * 2.4, z + Math.sin(gi) * 1.7);
  const mL = I.modelos.get(vista.miId); if (mL) mL.g.visible = I.dist > 1.05;

  // ---------- luces: la linterna, el apagón y la vista de zombi ----------
  const on = f.ap && !soyInf ? (Math.random() < 0.05 ? 0.4 : 0) : 1; I.luz += (on - I.luz) * Math.min(1, dt * 14);
  if (soyInf) { I.foco.intensity = 0; I.aura.color.setHex(0xd2f5b4); I.aura.intensity = 8; I.aura.distance = 12; E.hemi.color.set(0xb9d8a6); E.hemi.intensity = 1.0; E.scene.fog.color.set(0x0c1c0e); E.scene.fog.near = 3; E.scene.fog.far = 15; E.scene.background.set(0x0c1c0e); }
  else { I.foco.color.setHex(0xfff0cf); I.foco.intensity = 80 * I.luz * Math.min(1, 0.22 + m(libre(tapan, yo.x, yo.y, gi, 200)) / 5); I.aura.color.setHex(0xffe2b8); I.aura.intensity = 1.2 + 4.2 * I.luz; I.aura.distance = 6.5; E.hemi.color.set(0x8fa6d8); E.hemi.intensity = 0.14 + 0.3 * I.luz; E.scene.fog.color.set(0x05070c); E.scene.fog.near = 2; E.scene.fog.far = 5 + 6.5 * I.luz; E.scene.background.set(0x05070c); }
  const a = mL && !soyInf ? gi : gi; I.foco.position.set(x + Math.cos(a) * 0.6 - Math.sin(a) * 0.15, 1.5, z + Math.sin(a) * 0.6 + Math.cos(a) * 0.15); I.foco.target.position.set(x + Math.cos(a) * 6, 0.95 + inc * 3, z + Math.sin(a) * 6); I.aura.position.set(x + Math.cos(gi) * 0.4, 2.0, z + Math.sin(gi) * 0.4);

  // ---------- ondas (ruido, contagio…) ----------
  I.ondas = I.ondas.filter((o) => { o.t += dt; const k = o.t / o.dur; if (k >= 1) { E.mundo.remove(o.o); return false; } o.o.scale.setScalar(o.r * (0.2 + k * 0.8)); o.o.material.opacity = (1 - k) * 0.9; return true; });
  I.pings = I.pings.filter((q) => (q.t += dt) < 1.4);
  M.actualizarEfectos(E, dt); M.renderizar(E, W, H); ctx.clearRect(0, 0, W, H);

  // exploración (para el radar)
  const S = vista.mapa.celda, c0 = Math.floor(yo.x / S), r0 = Math.floor(yo.y / S); for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { const c = c0 + dc, r = r0 + dr; if (c < 0 || r < 0 || c >= vista.mapa.cols || r >= vista.mapa.filas) continue; const X = c * S + S / 2 - yo.x, Y = r * S + S / 2 - yo.y, D = Math.hypot(X, Y); if (D < 10 || libre(tapan, yo.x, yo.y, Math.atan2(Y, X), D) > D - 25) I.explorado[r * vista.mapa.cols + c] = 1; }
  if (soyInf) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62); g.addColorStop(0, 'rgba(20,60,10,0)'); g.addColorStop(1, 'rgba(10,45,5,0.5)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  letreros(ctx, I, W, H, dt); radar(ctx, vista, f, soyInf, yo, W, H, t); carteles(ctx, vista, f, soyInf, W, H, dt);
  return true;
}
function anillo(I, x, y, z, r, color, dur, atraviesa = false, vertical = false) { const o = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(vertical ? 0 : -PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, depthTest: !atraviesa, side: THREE.DoubleSide, fog: !atraviesa })); o.renderOrder = atraviesa ? 20 : 0; o.position.set(m(x), z, m(y)); I.E.mundo.add(o); I.ondas.push({ o, t: 0, dur, r }); return o; }
function ping(I, E, id, x, y) {
  const ult = I.pings.find((q) => q.id === id); if (ult && ult.t < 0.7) return;
  const px = x + (Math.random() - 0.5) * 60, py = y + (Math.random() - 0.5) * 60; I.pings.push({ id, x: px, y: py, t: 0 });
  // se ve a través de las paredes: un anillo que crece mirando a la cámara
  const o = anillo(I, px, py, 1.2, 1.7, 0xff3b3b, 1.2, true, true); o.quaternion.copy(E.camera.quaternion); anillo(I, px, py, 0.06, 2.6, 0xff3b3b, 1.2, true);
}

// ------------------------------------------------------------
//  Radar redondo: los jugadores cercanos, con su cara o de zombi
// ------------------------------------------------------------
const iconos = new Map();
function icono(info, inf) {
  const im = !inf && fotoCara(info.quien), clave = inf ? 'zombi' : `${info.color}|${info.quien || ''}|${im ? 1 : 0}`; if (iconos.has(clave)) return iconos.get(clave);
  const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'); c.lineWidth = 7; c.strokeStyle = inf ? '#24401c' : '#ffffff'; c.fillStyle = inf ? '#86c55f' : info.color || '#cccccc'; c.beginPath(); c.arc(48, 48, 43, 0, 7); c.fill(); c.stroke();
  if (inf) { // carita de zombi
    c.fillStyle = '#2c3d22'; c.beginPath(); c.ellipse(31, 42, 12, 13, 0, 0, 7); c.ellipse(65, 42, 12, 13, 0, 0, 7); c.fill(); c.fillStyle = '#f6f7cf'; c.beginPath(); c.arc(31, 42, 9, 0, 7); c.arc(65, 42, 7, 0, 7); c.fill(); c.fillStyle = '#a01818'; c.beginPath(); c.arc(33, 43, 3, 0, 7); c.arc(64, 41, 2.6, 0, 7); c.fill();
    c.strokeStyle = '#2c3d22'; c.lineWidth = 5; c.beginPath(); c.moveTo(29, 68); c.quadraticCurveTo(48, 60, 68, 70); c.stroke(); c.lineWidth = 3; for (const x of [38, 48, 58]) { c.beginPath(); c.moveTo(x, 60); c.lineTo(x, 71); c.stroke(); } c.strokeStyle = '#7a1f2c'; c.beginPath(); c.moveTo(56, 12); c.lineTo(70, 28); c.moveTo(58, 21); c.lineTo(66, 15); c.moveTo(63, 28); c.lineTo(71, 21); c.stroke();
  } else if (im) { c.save(); c.beginPath(); c.arc(48, 48, 38, 0, 7); c.clip(); const k = 88 / Math.min(im.width, im.height); c.drawImage(im, 48 - im.width * k / 2, 45 - im.height * k / 2, im.width * k, im.height * k); c.restore(); }
  else { c.fillStyle = '#1b1b2f'; c.beginPath(); c.arc(34, 42, 6, 0, 7); c.arc(62, 42, 6, 0, 7); c.fill(); c.strokeStyle = '#1b1b2f'; c.lineWidth = 5; c.beginPath(); c.arc(48, 54, 14, 0.25, PI - 0.25); c.stroke(); }
  iconos.set(clave, cv); return cv;
}
function radar(ctx, vista, f, soyInf, yo, W, H, t) {
  const I = vista.inf, mp = vista.mapa, R = Math.min(74, H * 0.2), cx = R + 12, cy = R + 36, k = R / CERCA, S = mp.celda; ctx.save();
  ctx.globalAlpha = 0.94; ctx.fillStyle = soyInf ? '#13230f' : '#0c0f18'; ctx.strokeStyle = soyInf ? COLOR_INF : '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); ctx.stroke(); ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R - 1.5, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-I.mira.giro - PI / 2); ctx.scale(k, k); ctx.translate(-yo.x, -yo.y); const ve = (r) => Math.abs(r.x - yo.x) < CERCA + 90 && Math.abs(r.y - yo.y) < CERCA + 90;
  // pasillos ya explorados, más claros
  for (let r = 0; r < mp.filas; r++) for (let c = 0; c < mp.cols; c++) { if (Math.abs(c * S + S / 2 - yo.x) > CERCA + S || Math.abs(r * S + S / 2 - yo.y) > CERCA + S) continue; ctx.fillStyle = soyInf || I.explorado[r * mp.cols + c] ? (soyInf ? '#2f4a2a' : '#39425a') : '#1a2031'; ctx.fillRect(c * S - 1, r * S - 1, S + 2, S + 2); }
  ctx.fillStyle = soyInf ? '#9fc58f' : '#aeb7d4'; for (const r of mp.cajas) if (ve(r)) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 26; ctx.strokeRect(-13, -13, mp.ancho + 26, mp.alto + 26);
  vista.init.muros.forEach((r, i) => { if (f.mu[i] && ve(r)) { ctx.fillStyle = f.am && Math.floor(t * 6) % 2 ? '#ff6b6b' : '#a98be8'; ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); } });
  vista.init.puertas.forEach((p, i) => { const e = Math.floor(f.pu[i] / 10); if (e !== 2 && ve(p)) { ctx.fillStyle = e === 1 ? '#ffb35c' : 'rgba(255,179,92,0.35)'; ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); } });
  for (const q of mp.portales) for (const z of [q.a, q.b]) if (ve(z)) { ctx.fillStyle = '#b388ff'; ctx.beginPath(); ctx.arc(z.x, z.y, 34, 0, 7); ctx.fill(); }
  if (soyInf) for (const q of I.pings) { ctx.fillStyle = `rgba(255,60,60,${0.8 * (1 - q.t / 1.4)})`; ctx.beginPath(); ctx.arc(q.x, q.y, 60 + q.t * 70, 0, 7); ctx.fill(); }
  ctx.restore();
  // jugadores: derechos (sin girar), con su cara
  const g = -I.mira.giro - PI / 2, tam = Math.max(17, R * 0.3), en = (x, y) => { const dx = (x - yo.x) * k, dy = (y - yo.y) * k; return [cx + dx * Math.cos(g) - dy * Math.sin(g), cy + dx * Math.sin(g) + dy * Math.cos(g), Math.hypot(dx, dy)]; };
  for (const q of f.j) {
    if (q.id === vista.miId) continue; let [x, y, d] = en(q.x, q.y); const lejos = d > R - tam * 0.4;
    if (lejos && !(soyInf && q.i)) continue;                 // solo los cercanos (los zombis entre ellos sí se notan siempre, en el borde)
    if (lejos) { const e = (R - 2) / d; x = cx + (x - cx) * e; y = cy + (y - cy) * e; }
    const s = lejos ? tam * 0.7 : tam; ctx.drawImage(icono(vista.jugadoresSala.get(q.id) || {}, !!q.i), x - s / 2, y - s / 2, s, s);
  }
  ctx.translate(cx, cy); ctx.fillStyle = soyInf ? COLOR_INF : '#ffd23f'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 7); ctx.lineTo(0, 3); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}

// ------------------------------------------------------------
//  Carteles
// ------------------------------------------------------------
const _v = new THREE.Vector3();
function letra(I, txt, x, y, z, color, tam = 1, dur = 1.1) { I.letras.push({ txt, x: m(x), y: z, z: m(y), color, tam, t: 0, dur }); }
function letreros(ctx, I, W, H, dt) { I.letras = I.letras.filter((l) => (l.t += dt / l.dur) < 1); for (const l of I.letras) { _v.set(l.x, l.y + l.t * 0.6, l.z).project(I.E.camera); if (_v.z > 1) continue; M.rotulo(ctx, l.txt, (_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H, Math.min(W, H) * 0.06 * l.tam, l.color, l.t > 0.7 ? (1 - l.t) / 0.3 : 1); } }
function carteles(ctx, vista, f, soyInf, W, H, dt) {
  const I = vista.inf, base = Math.min(W, H), nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  if (I.anuncio > 0 && f.f === 'juego') {
    I.anuncio -= dt; const a = Math.min(1, I.anuncio);
    M.rotulo(ctx, soyInf ? '🧟 ¡ERES UN ZOMBI!' : '🏃 ¡HUYE DE LOS ZOMBIS!', W / 2, H * 0.27, base * 0.075, soyInf ? COLOR_INF : '#ffd23f', a);
    M.rotulo(ctx, soyInf ? 'Toca a los humanos para contagiarlos (ondas rojas = ruido)' : 'Laberinto nuevo: anda despacio para no hacer ruido y cierra puertas', W / 2, H * 0.37, base * 0.036, '#ffffff', a);
  }
  if (f.sal > 0 && f.f === 'juego') M.rotulo(ctx, soyInf ? `Sales en ${Math.ceil(f.sal)}…` : `El zombi sale en ${Math.ceil(f.sal)}…`, W / 2, H * 0.5, base * 0.06, '#ff5a5f');
  if (f.ap && !soyInf) M.rotulo(ctx, '💡 ¡APAGÓN!', W / 2, H * 0.17, base * 0.05, '#ffd23f', 0.7 + Math.sin(performance.now() / 120) * 0.3);
  if (I.cartel) { I.cartel.t += dt; if (I.cartel.t > I.cartel.dur) I.cartel = null; else M.rotulo(ctx, I.cartel.txt, W / 2, H * 0.22, base * 0.065, I.cartel.color, Math.min(1, (I.cartel.dur - I.cartel.t) * 2)); }
  if (f.f !== 'juego' && f.gana) {
    ctx.fillStyle = 'rgba(5,5,15,0.6)'; ctx.fillRect(0, H * 0.3, W, H * 0.3); M.rotulo(ctx, f.gana === 'humanos' ? '🧍 ¡GANAN LOS HUMANOS!' : '🧟 ¡GANAN LOS ZOMBIS!', W / 2, H * 0.4, base * 0.08, f.gana === 'humanos' ? '#4cc9f0' : COLOR_INF);
    const quedan = f.j.filter((q) => !q.i).map((q) => nombre(q.id)); if (quedan.length) M.rotulo(ctx, `Sobreviven: ${quedan.join(', ')}`, W / 2, H * 0.51, base * 0.04);
  }
  if (soyInf || f.f !== 'juego') return;
  const yo = f.j.find((q) => q.id === vista.miId); if (yo && yo.ru) M.rotulo(ctx, '🔊 ¡Haces ruido!', W / 2, H - base * 0.07, base * 0.042, '#ff8080');
}
function cartel(vista, txt, color = '#ffffff', dur = 2) { vista.inf.cartel = { txt, color, t: 0, dur }; }

// ============================================================
//  Efectos
// ============================================================
export function efecto(vista, e) {
  const I = vista.inf, E = I.E, soyYo = e.id === vista.miId, ch = (c, n, h = 1.2) => M.chispas(E, e.x, e.y, c, n, h), pu = () => { let b = null, d = 90; vista.init.puertas.forEach((p, i) => { const q = Math.hypot(p.x - e.x, p.y - e.y); if (q < d) { d = q; b = I.puertas[i]; } }); return b; };
  // lo que pasa lejos se oye más flojo
  const yo = I.foto?.j.find((q) => q.id === vista.miId), vol = yo && e.x !== undefined ? Math.max(0.15, 1 - Math.hypot(e.x - yo.x, e.y - yo.y) / 1300) : 1;
  switch (e.t) {
    case 'ronda': vista.init = { ...vista.init, ...e.datos }; prepararMapa(vista); vista.pred = null; I.cam = null; return true;
    case 'contagio': ch(0x7cc576, 26); ch(0xd4ffb0, 10, 0.6); anillo(I, e.x, e.y, 0.08, 2.6, 0x9dff7a, 0.7); letra(I, soyYo ? '¡TE HAN PILLADO!' : '¡CONTAGIADO!', e.x, e.y, 2.2, COLOR_INF, 1.1, 1.4); sonido.zap?.(); sonido.plof(0.8 * vol); if (soyYo) { vibrar(300); I.anuncio = 3.5; vista.temblor = 16; } if (e.por === vista.miId) { vibrar(80); cartel(vista, '🧟 ¡Uno más!', COLOR_INF, 1.4); } return true;
    case 'empujon': { const L = I.modelos.get(e.id); if (L) L.emb = 0.32; sonido.fiu(soyYo ? 0.9 : 0.5 * vol); return true; }
    case 'mano': { const L = I.modelos.get(e.id); if (L) L.puerta = { i: e.i, t: 0 }; sonido.clic?.(); return true; }
    case 'puerta': { const p = pu(); if (p && e.l) p.dir = -e.l; if (e.cerrada) setTimeout(() => sonido.pum(0.55 * vol), 300); else { sonido.toc(0.6 * vol); sonido.fiu(0.35 * vol); } return true; }
    case 'golpePuerta': { const p = pu(), Z = I.modelos.get(e.id); if (p) p.tiembla = 0.4; if (Z) { Z.emb = 0.32; Z.ang = Math.atan2(e.y / 40 - Z.g.position.z, e.x / 40 - Z.g.position.x); } ch(0xb07a43, 10); sonido.pum(0.8 * vol); if (vol > 0.7) vista.temblor = Math.max(vista.temblor, 6); return true; }
    case 'puertaRota': ch(0xb07a43, 22); ch(0x5c3a1e, 12, 0.7); letra(I, '¡CRAC!', e.x, e.y, 2, '#ffd23f'); sonido.crack?.(); if (vol > 0.6) vista.temblor = Math.max(vista.temblor, 12); return true;
    case 'trampilla': letra(I, '¡TOBOGÁN!', e.x, e.y, 1.8, '#e0b878', 0.9); sonido.fiu(vol); if (soyYo) { vibrar(150); I.cam = null; } return true;
    case 'portal': ch(0xb388ff, 12); anillo(I, e.x2, e.y2, 0.08, 1.8, 0xb388ff, 0.6); sonido.portal(); if (soyYo) I.cam = null; return true;
    case 'apagon': sonido.alarma?.(); return true;
    case 'avisoMuros': cartel(vista, '¡Las paredes se van a mover!', '#ff8080', 2); return true;
    case 'muros': sonido.boom?.(); vista.temblor = Math.max(vista.temblor, 10); return true;
    case 'finRonda': sonido.gol?.(); return true;
    default: return true;
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.inf.foto;
  if (!f) return '';
  const inf = f.j.filter((q) => q.i).length, hum = f.j.length - inf;
  return `<span style="color:#4cc9f0">🧍 ${hum}</span><span class="guion">·</span><span style="color:${COLOR_INF}">🧟 ${inf}</span>`
    + `<span class="meta">Ronda ${f.rn}</span>`;
}

export function estadoBotones(vista) {
  const f = vista.inf.foto;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  if (yo.i) return { a: { texto: 'GOLPE', recarga: yo.cd, apagado: f.sal > 0 || yo.cd > 0 } };
  // ¿Hay una puerta cerca? (lo mismo que mira el servidor)
  let cerca = false;
  vista.init.puertas.forEach((p, i) => { if (Math.floor(f.pu[i] / 10) !== 2 && Math.hypot(p.x - yo.x, p.y - yo.y) < 100) cerca = true; });
  return { a: { texto: 'PUERTA', apagado: !cerca, resaltado: cerca } };
}
