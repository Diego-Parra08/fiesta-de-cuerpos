// ============================================================
//  obra3d.js — Herramientas para construir escenarios 3D bonitos
// ------------------------------------------------------------
//    · texturas pintadas con código (ladrillo, piedra, asfalto…)
//    · Obra: junta miles de piezas en muy pocas mallas (una por
//      material) para que en el móvil vaya fluido
//    · suelo pintado, horizonte con colinas, cielo y sombras fijas
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { ESCALA } from './compartido/fps.mjs';
import { calidad } from './calidad.js';

const m = (px) => px / ESCALA;
export function azarDe(semilla) { let s = (semilla * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ruido suave que se puede repetir (para que las texturas no tengan costuras)
export function ruidoCiclico(n, celdas, semilla) {
  const az = azarDe(semilla), G = new Float32Array(celdas * celdas).map(() => az()), out = new Float32Array(n * n), s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / n * celdas, fy = y / n * celdas, x0 = Math.floor(fx), y0 = Math.floor(fy), u = s(fx - x0), v = s(fy - y0), x1 = (x0 + 1) % celdas, y1 = (y0 + 1) % celdas;
    const a = G[y0 * celdas + x0], b = G[y0 * celdas + x1], c = G[y1 * celdas + x0], d = G[y1 * celdas + x1];
    out[y * n + x] = (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  return out;
}

const cache = new Map();
function lienzo(n, pinta) { const cv = document.createElement('canvas'); cv.width = cv.height = n; pinta(cv.getContext('2d'), n); return cv; }
// mancha una textura con ruido a varias escalas (así no parece plástico)
function ensuciar(c, n, fuerza, semilla, tonos = [4, 16, 64]) {
  const im = c.getImageData(0, 0, n, n), R = tonos.map((k, i) => ruidoCiclico(n, k, semilla + i)), az = azarDe(semilla + 99);
  for (let k = 0; k < n * n; k++) { let v = 0; R.forEach((r, i) => { v += (r[k] - 0.5) * [1, 0.6, 0.45][i]; }); v = v * fuerza + (az() - 0.5) * fuerza * 0.35; for (let q = 0; q < 3; q++) im.data[k * 4 + q] = Math.max(0, Math.min(255, im.data[k * 4 + q] + v)); }
  c.putImageData(im, 0, 0);
}
const grietas = (c, n, cuantas, semilla, color = 'rgba(0,0,0,0.45)') => { const az = azarDe(semilla); c.strokeStyle = color; for (let k = 0; k < cuantas; k++) { let x = az() * n, y = az() * n, a = az() * 6.28; c.lineWidth = 0.6 + az() * 1.4; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 9; q++) { a += (az() - 0.5) * 1.3; x += Math.cos(a) * n * 0.035; y += Math.sin(a) * n * 0.035; c.lineTo(x, y); } c.stroke(); } };

const PINTAR = {
  ladrillo(c, n) {
    const az = azarDe(3), F = 16, A = n / 8, H = n / F; c.fillStyle = '#b9aa98'; c.fillRect(0, 0, n, n);
    for (let f = 0; f < F; f++) for (let k = -1; k < 9; k++) { const t = 0.72 + az() * 0.42, x = k * A + (f % 2 ? A / 2 : 0); c.fillStyle = `rgb(${158 * t | 0},${84 * t | 0},${64 * t | 0})`; c.fillRect(x + 1.5, f * H + 1.5, A - 3, H - 3); c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(x + 1.5, f * H + 1.5, A - 3, 1.6); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + 1.5, f * H + H - 3, A - 3, 1.6); }
    ensuciar(c, n, 46, 5);
  },
  revoco(c, n) {            // pared enlucida y desconchada: se ve el ladrillo por debajo
    c.drawImage(textura('ladrillo').image, 0, 0, n, n); const im = c.getImageData(0, 0, n, n), R = ruidoCiclico(n, 5, 21), Q = ruidoCiclico(n, 22, 22), S = ruidoCiclico(n, 60, 23);
    for (let k = 0; k < n * n; k++) { const v = R[k] * 0.62 + Q[k] * 0.28 + S[k] * 0.1; if (v < 0.585) { const l = 0.86 + (Q[k] - 0.5) * 0.22 + (S[k] - 0.5) * 0.16 - (v > 0.565 ? 0.22 : 0); im.data[k * 4] = 205 * l; im.data[k * 4 + 1] = 196 * l; im.data[k * 4 + 2] = 178 * l; } else if (v < 0.6) for (let q = 0; q < 3; q++) im.data[k * 4 + q] *= 0.55; }
    c.putImageData(im, 0, 0); grietas(c, n, 9, 31, 'rgba(40,30,20,0.35)');
  },
  sillar(c, n) {
    const az = azarDe(8), F = 6, H = n / F; c.fillStyle = '#6e675c'; c.fillRect(0, 0, n, n);
    for (let f = 0; f < F; f++) { let x = -(az() * n * 0.2); const ini = x; while (x < n) { const w = n * (0.13 + az() * 0.13), t = 0.82 + az() * 0.3; const fin = x + w > n - 14 ? n + ini - x : w; c.fillStyle = `rgb(${190 * t | 0},${178 * t | 0},${156 * t | 0})`; c.beginPath(); c.roundRect(x + 2, f * H + 2, fin - 4, H - 4, 5); c.fill(); c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(x + 4, f * H + 3, fin - 8, 3); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + 4, f * H + H - 6, fin - 8, 3); if (fin !== w) break; x += w; } }
    ensuciar(c, n, 52, 9); grietas(c, n, 6, 12);
  },
  hormigon(c, n) { c.fillStyle = '#a5a19a'; c.fillRect(0, 0, n, n); ensuciar(c, n, 62, 14, [3, 12, 90]); c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 2; for (const y of [0.33, 0.66, 0.995]) { c.beginPath(); c.moveTo(0, n * y); c.lineTo(n, n * y); c.stroke(); } grietas(c, n, 12, 15); },
  roca(c, n) { c.fillStyle = '#8d8a85'; c.fillRect(0, 0, n, n); ensuciar(c, n, 95, 17, [5, 18, 70]); grietas(c, n, 16, 18, 'rgba(20,20,25,0.4)'); },
  madera(c, n) { const az = azarDe(23), T = 6; for (let k = 0; k < T; k++) { const t = 0.8 + az() * 0.35; c.fillStyle = `rgb(${156 * t | 0},${108 * t | 0},${66 * t | 0})`; c.fillRect(0, k * n / T, n, n / T); c.strokeStyle = 'rgba(60,34,12,0.32)'; c.lineWidth = 1; for (let q = 0; q < 9; q++) { const y = (k + az()) * n / T; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(n * 0.3, y + (az() - 0.5) * 9, n * 0.7, y + (az() - 0.5) * 9, n, y); c.stroke(); } c.fillStyle = 'rgba(30,16,6,0.7)'; c.fillRect(0, k * n / T, n, 2.4); for (const x of [0.04, 0.96]) { c.fillStyle = 'rgba(30,25,22,0.75)'; c.beginPath(); c.arc(x * n, (k + 0.5) * n / T, 2.6, 0, 7); c.fill(); } } ensuciar(c, n, 26, 24); },
  corteza(c, n) { c.fillStyle = '#6d5138'; c.fillRect(0, 0, n, n); const az = azarDe(26); for (let k = 0; k < 70; k++) { c.strokeStyle = az() > 0.5 ? 'rgba(30,18,8,0.55)' : 'rgba(190,150,110,0.28)'; c.lineWidth = 1 + az() * 4; let x = az() * n; c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= n; y += n / 8) { c.lineTo(x + (az() - 0.5) * 9 * (y % n ? 1 : 0), y); } c.stroke(); } ensuciar(c, n, 40, 27); },
  hojas(c, n) { c.fillStyle = '#a9c890'; c.fillRect(0, 0, n, n); const az = azarDe(33); for (let k = 0; k < 1500; k++) { const x = az() * n, y = az() * n, r = 3 + az() * 6, t = az(); c.fillStyle = t > 0.62 ? `rgba(236,250,200,${0.25 + az() * 0.5})` : `rgba(58,92,50,${0.25 + az() * 0.35})`; for (const dx of [0, -n, n]) for (const dy of [0, -n, n]) { if (x + dx < -9 || x + dx > n + 9 || y + dy < -9 || y + dy > n + 9) continue; c.beginPath(); c.ellipse(x + dx, y + dy, r, r * 0.5, az() * 3.14, 0, 7); c.fill(); } } },
  tela(c, n) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n); for (let k = 0; k < n; k += 4) { c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(k, 0, 2, n); c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(0, k, n, 2); } ensuciar(c, n, 22, 81); },
  alfombra(c, n) { const az = azarDe(83); c.fillStyle = '#8e1f3a'; c.fillRect(0, 0, n, n); c.strokeStyle = '#f2c14e'; c.lineWidth = n * 0.03; c.strokeRect(n * 0.06, n * 0.06, n * 0.88, n * 0.88); c.strokeStyle = '#2b6f77'; c.lineWidth = n * 0.045; c.strokeRect(n * 0.12, n * 0.12, n * 0.76, n * 0.76); c.save(); c.translate(n / 2, n / 2); for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.fillStyle = k % 2 ? '#f2c14e' : '#f6e7c8'; c.beginPath(); c.ellipse(0, -n * 0.17, n * 0.045, n * 0.12, 0, 0, 7); c.fill(); } c.fillStyle = '#2b6f77'; c.beginPath(); c.arc(0, 0, n * 0.08, 0, 7); c.fill(); c.restore(); for (const [x, y] of [[0.24, 0.24], [0.76, 0.24], [0.24, 0.76], [0.76, 0.76]]) { c.fillStyle = '#f6e7c8'; c.beginPath(); c.arc(x * n, y * n, n * 0.05, 0, 7); c.fill(); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(x * n, y * n, n * 0.025, 0, 7); c.fill(); } ensuciar(c, n, 26, 84); },
  papel(c, n) { c.fillStyle = '#b8664f'; c.fillRect(0, 0, n, n); for (let k = 0; k < 8; k++) { c.fillStyle = 'rgba(255,225,190,0.16)'; c.fillRect(k * n / 8, 0, n / 16, n); } for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) { const x = (k + 0.5 + (f % 2) * 0.5) * n / 4 % n, y = (f + 0.5) * n / 4; c.fillStyle = 'rgba(255,214,140,0.55)'; for (let q = 0; q < 5; q++) { const a = q * 1.257; c.beginPath(); c.arc(x + Math.cos(a) * n * 0.028, y + Math.sin(a) * n * 0.028, n * 0.02, 0, 7); c.fill(); } } ensuciar(c, n, 40, 86); },
  nieve(c, n) { c.fillStyle = '#f6faff'; c.fillRect(0, 0, n, n); ensuciar(c, n, 20, 95, [3, 9, 40]); const az = azarDe(96); for (let k = 0; k < 90; k++) { const x = az() * n, y = az() * n, r = 5 + az() * 18, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, az() < 0.5 ? 'rgba(170,200,238,0.28)' : 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } for (let k = 0; k < 160; k++) { c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillRect(az() * n, az() * n, 1.4, 1.4); } },
  volcan(c, n) { c.fillStyle = '#5b4a4c'; c.fillRect(0, 0, n, n); ensuciar(c, n, 90, 88, [6, 20, 60]); grietas(c, n, 20, 89); },
  hierba(c, n) { c.fillStyle = '#c9d6b8'; c.fillRect(0, 0, n, n); ensuciar(c, n, 60, 41, [3, 14, 60]); const az = azarDe(42); for (let k = 0; k < 2600; k++) { const x = az() * n, y = az() * n, l = 4 + az() * 8; c.strokeStyle = az() > 0.5 ? 'rgba(255,255,225,0.34)' : 'rgba(50,80,30,0.3)'; c.lineWidth = 1 + az(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (az() - 0.5) * 6, y - l); c.stroke(); } },
  tierra(c, n) { c.fillStyle = '#cdc3b2'; c.fillRect(0, 0, n, n); ensuciar(c, n, 74, 44, [4, 20, 90]); const az = azarDe(45); for (let k = 0; k < 260; k++) { const t = az(); c.fillStyle = `rgba(${t > 0.5 ? '255,255,255' : '40,30,20'},${0.12 + az() * 0.25})`; c.beginPath(); c.ellipse(az() * n, az() * n, 1 + az() * 4, 1 + az() * 3, az() * 3, 0, 7); c.fill(); } },
  asfalto(c, n) { c.fillStyle = '#b4b2b0'; c.fillRect(0, 0, n, n); ensuciar(c, n, 58, 47, [3, 30, 128]); grietas(c, n, 14, 48, 'rgba(20,20,20,0.5)'); },
  adoquin(c, n) { const az = azarDe(51), K = 8, T = n / K; c.fillStyle = '#8f8678'; c.fillRect(0, 0, n, n); for (let f = 0; f < K; f++) for (let k = -1; k < K; k++) { const t = 0.86 + az() * 0.26, x = k * T + (f % 2 ? T / 2 : 0); for (const dx of k === K - 1 && f % 2 ? [0, -n] : [0]) { c.fillStyle = `rgb(${212 * t | 0},${202 * t | 0},${184 * t | 0})`; c.beginPath(); c.roundRect(x + dx + 2, f * T + 2, T - 4, T - 4, 7); c.fill(); } } ensuciar(c, n, 40, 52); },
  metal(c, n) { c.fillStyle = '#c4c1bd'; c.fillRect(0, 0, n, n); const im = c.getImageData(0, 0, n, n), R = ruidoCiclico(n, 6, 61), Q = ruidoCiclico(n, 30, 62); for (let k = 0; k < n * n; k++) { const v = R[k] * 0.65 + Q[k] * 0.35, o = Math.max(0, Math.min(1, (v - 0.46) * 5)); im.data[k * 4] = im.data[k * 4] * (1 - o) + 142 * o; im.data[k * 4 + 1] = im.data[k * 4 + 1] * (1 - o) + 80 * o; im.data[k * 4 + 2] = im.data[k * 4 + 2] * (1 - o) + 46 * o; } c.putImageData(im, 0, 0); ensuciar(c, n, 34, 63); },
  paja(c, n) { c.fillStyle = '#d9b968'; c.fillRect(0, 0, n, n); const az = azarDe(71); for (let k = 0; k < 1300; k++) { c.strokeStyle = az() > 0.5 ? 'rgba(255,236,170,0.7)' : 'rgba(120,84,30,0.45)'; c.lineWidth = 1.2; const x = az() * n, y = az() * n; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (az() - 0.5) * 40, y + (az() - 0.5) * 12); c.stroke(); } },
  tejas(c, n) { const az = azarDe(75), F = 8; for (let f = 0; f < F; f++) for (let k = -1; k < 8; k++) { const t = 0.8 + az() * 0.35; c.fillStyle = `rgb(${225 * t | 0},${225 * t | 0},${225 * t | 0})`; c.fillRect(k * n / 8 + (f % 2 ? n / 16 : 0), f * n / F, n / 8 - 1.5, n / F); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(k * n / 8 + (f % 2 ? n / 16 : 0), (f + 1) * n / F - 4, n / 8, 4); } },
  liso(c, n) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n); },
  azulejo(c, n) { const az = azarDe(151), k = 4, w = n / k; c.fillStyle = '#c9c4ba'; c.fillRect(0, 0, n, n); for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) { const t = 238 + az() * 17 | 0; c.fillStyle = `rgb(${t},${t},${t})`; c.fillRect(x * w + 1.5, y * w + 1.5, w - 3, w - 3); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x * w + 4, y * w + 4, w - 8, 3); c.fillStyle = 'rgba(90,90,110,0.12)'; c.fillRect(x * w + 1.5, y * w + w - 5, w - 3, 3.5); } },
  // enlucido limpio (casas del battle royale), chapa pintada sin óxido
  pared(c, n) { c.fillStyle = '#f1ede6'; c.fillRect(0, 0, n, n); ensuciar(c, n, 16, 141, [3, 12, 60]); const az = azarDe(142); for (let k = 0; k < 240; k++) { c.strokeStyle = az() > 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(120,100,80,0.1)'; c.lineWidth = 1 + az() * 2; const x = az() * n, y = az() * n, a = az() * 6.28, l = 6 + az() * 16; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); c.stroke(); } },
  // madera clara (tarimas, casas y muebles)
  tabla(c, n) { PINTAR.madera(c, n); c.globalCompositeOperation = 'screen'; c.fillStyle = '#8f7f6a'; c.fillRect(0, 0, n, n); c.globalCompositeOperation = 'source-over'; },
  chapa(c, n) { c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, n, n); ensuciar(c, n, 10, 151, [24, 80]); },
};
export function textura(tipo, n = 256) {
  if (cache.has(tipo)) return cache.get(tipo);
  const t = new THREE.CanvasTexture(lienzo(tipo === 'liso' ? 4 : n, PINTAR[tipo]));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.eterna = true; cache.set(tipo, t); return t;
}

// ============================================================
//  Obra: acumula piezas y al final hace una malla por material
// ============================================================
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export class Obra {
  constructor() { this.lotes = new Map(); }
  lote(mat) { if (!this.lotes.has(mat)) this.lotes.set(mat, { pos: [], nor: [], uv: [], col: [], idx: [] }); return this.lotes.get(mat); }

  // cualquier geometría, colocada en (x, y, z). El UV se pone en metros (o el suyo si uv: true)
  malla(mat, g, x, y, z, { sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, color = 0xffffff, tam = 2, uv = false, ao = 0, orden = 'YXZ', variar = 0, az = null } = {}) {
    const L = this.lote(mat), n0 = L.pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, orden)), _s.set(sx, sy, sz)); _nm.getNormalMatrix(_m); _c.set(color);
    if (variar && az) _c.multiplyScalar(1 + (az() - 0.5) * variar);
    const { r, g: gg, b } = _c;
    for (let k = 0; k < P.count; k++) {
      const lx = P.getX(k) * sx, ly = P.getY(k) * sy, lz = P.getZ(k) * sz;
      _v.fromBufferAttribute(P, k).applyMatrix4(_m); L.pos.push(_v.x, _v.y, _v.z);
      const ax = Math.abs(N.getX(k)), ay = Math.abs(N.getY(k)), az2 = Math.abs(N.getZ(k));
      _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize(); L.nor.push(_n.x, _n.y, _n.z);
      if (uv && U) L.uv.push(U.getX(k), U.getY(k));
      else if (ay >= ax && ay >= az2) L.uv.push((lx + x) / tam, (lz + z) / tam); else if (ax > az2) L.uv.push((lz + z) / tam, (ly + y) / tam); else L.uv.push((lx + x) / tam, (ly + y) / tam);
      const som = ao ? 1 - ao * Math.max(0, 1 - _v.y / 0.9) : 1;
      if (C) L.col.push(r * som * C.getX(k), gg * som * C.getY(k), b * som * C.getZ(k)); else L.col.push(r * som, gg * som, b * som);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) L.idx.push(g.index.getX(k) + n0); else for (let k = 0; k < P.count; k++) L.idx.push(k + n0);
    return this;
  }
  // caja apoyada en y (su base), con el dibujo a escala real y la base un poco oscura
  caja(mat, x, y, z, w, h, d, op = {}) { const g = y < 0.06 && !op.rx && !op.rz ? (h > 1.1 && op.ao !== 0 ? CAJA2S : CAJAS) : (h > 1.1 && op.ao !== 0 ? CAJA2 : CAJA); return this.malla(mat, g, x, y + h / 2, z, { sx: w, sy: h, sz: d, ao: y < 0.05 ? 0.4 : 0, ...op }); }
  cil(mat, x, y, z, r1, r2, h, op = {}) { const k = `${op.seg || 12}|${(r1 / (r2 || 1e-3)).toFixed(3)}|${op.abierto ? 1 : 0}`; let g = CILS.get(k); if (!g) { const mx = Math.max(r1, r2); g = new THREE.CylinderGeometry(r1 / mx, r2 / mx, 1, op.seg || 12, 1, !!op.abierto); CILS.set(k, g); } const mx = Math.max(r1, r2); return this.malla(mat, g, x, y + (op.centro ? 0 : h / 2), z, { ao: y < 0.05 && !op.centro ? 0.35 : 0, ...op, sx: mx, sy: h, sz: mx }); }

  // trozos: [ancho, alto, columnas, filas] parte cada malla por zonas (comparten los vértices):
  // así lo que queda a la espalda no se dibuja. adorno: se puede quitar si el móvil va justo.
  terminar(E, { sombra = true, trozos = null, adorno = 0, pila = false } = {}) {
    const out = []; if (pila) this.apilar();
    for (const [mat, L] of this.lotes) {
      if (!L.idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(L.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.col, 3));
      g.setIndex(L.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(L.idx, 1) : new THREE.Uint16BufferAttribute(L.idx, 1));
      const [tipo, modo] = mat.split(':'); if (L.capa) g.setAttribute('capa', new THREE.Float32BufferAttribute(L.capa, 1));
      const M = L.capa ? materialPila(L.tipos, modo) : modo === 'luz' ? new THREE.MeshBasicMaterial({ map: textura(tipo), vertexColors: true, fog: false }) : new THREE.MeshLambertMaterial({ map: textura(tipo), vertexColors: true, side: modo === 'doble' ? THREE.DoubleSide : THREE.FrontSide });
      const mete = (geo) => { const o = new THREE.Mesh(geo, M); o.castShadow = sombra && modo !== 'luz'; o.receiveShadow = modo !== 'luz'; if (adorno && E.adornos) { o.userData.desde = adorno; E.adornos.push(o); } E.mundo.add(o); out.push(o); };
      if (!trozos || L.idx.length < 1500) { mete(g); continue; }
      const [W, H, nx, ny] = trozos, celdas = new Map(), P = L.pos;
      for (let k = 0; k < L.idx.length; k += 3) {
        const a = L.idx[k] * 3, b = L.idx[k + 1] * 3, c = L.idx[k + 2] * 3, x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
        const q = Math.max(0, Math.min(nx - 1, Math.floor(x / W * nx))) + nx * Math.max(0, Math.min(ny - 1, Math.floor(z / H * ny)));
        let l = celdas.get(q); if (!l) { l = { i: [], b: new THREE.Box3() }; celdas.set(q, l); }
        for (const v of [L.idx[k], L.idx[k + 1], L.idx[k + 2]]) { l.i.push(v); l.b.expandByPoint(_v.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])); }
      }
      for (const l of celdas.values()) {
        const s = new THREE.BufferGeometry(); for (const n of Object.keys(g.attributes)) s.setAttribute(n, g.attributes[n]);
        s.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(l.i, 1) : new THREE.Uint16BufferAttribute(l.i, 1)); s.boundingBox = l.b; s.boundingSphere = l.b.getBoundingSphere(new THREE.Sphere()); mete(s);
      }
    }
    this.lotes.clear(); return out;
  }
  // junta los lotes que solo se diferencian en la textura: cada vértice lleva el número de su textura
  apilar() {
    const juntos = new Map(), tipos = [...new Set([...this.lotes.keys()].map((k) => k.split(':')[0]))].sort();
    for (const [mat, L] of this.lotes) {
      if (!L.idx.length) continue; const [tipo, modo = ''] = mat.split(':'), k = `*:${modo}`; let J = juntos.get(k); if (!J) { J = { pos: [], nor: [], uv: [], col: [], idx: [], capa: [], tipos }; juntos.set(k, J); }
      const n0 = J.pos.length / 3, c = tipos.indexOf(tipo); for (const q of ['pos', 'nor', 'uv', 'col']) { const A = J[q], D = L[q]; for (let i = 0; i < D.length; i++) A.push(D[i]); }
      for (let i = L.pos.length / 3; i > 0; i--) J.capa.push(c); for (let i = 0; i < L.idx.length; i++) J.idx.push(L.idx[i] + n0);
    }
    this.lotes = juntos;
  }
}
// una textura con varias capas (una por dibujo) y el material que elige la capa de cada vértice
const _pilas = new Map();
function pilaTexturas(tipos) {
  const k = tipos.join('|'); if (_pilas.has(k)) return _pilas.get(k); const n = 256, D = new Uint8Array(n * n * 4 * tipos.length);
  tipos.forEach((t, c) => { const o = c * n * n * 4; if (t === 'liso') { D.fill(255, o, o + n * n * 4); return; } const im = textura(t).image.getContext('2d').getImageData(0, 0, n, n).data; for (let f = 0; f < n; f++) D.set(im.subarray((n - 1 - f) * n * 4, (n - f) * n * 4), o + f * n * 4); });
  const T = new THREE.DataArrayTexture(D, n, n, tipos.length); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.eterna = true; T.needsUpdate = true; _pilas.set(k, T); return T;
}
function materialPila(tipos, modo) {
  const map = pilaTexturas(tipos), M = modo === 'luz' ? new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false }) : new THREE.MeshLambertMaterial({ map, vertexColors: true, side: modo === 'doble' ? THREE.DoubleSide : THREE.FrontSide });
  M.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float capa;\nvarying float vCapa;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCapa = capa;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCapa;').replace('#include <map_pars_fragment>', 'uniform highp sampler2DArray map;').replace('#include <map_fragment>', 'diffuseColor *= texture(map, vec3(vMapUv, floor(vCapa + 0.5)));');
  };
  M.customProgramCacheKey = () => 'pila'; return M;
}
const CAJA = new THREE.BoxGeometry(1, 1, 1), CAJA2 = new THREE.BoxGeometry(1, 1, 1, 1, 2, 1), CILS = new Map();
// las que están en el suelo, sin la cara de abajo (no se ve nunca)
const sinFondo = (g) => { const q = g.clone(), N = q.attributes.normal, ix = [...q.index.array].filter((_, k, a) => N.getY(a[k - k % 3]) > -0.9); q.setIndex(ix); return q; };
const CAJAS = sinFondo(CAJA), CAJA2S = sinFondo(CAJA2);

// roca / montón de escombros: bloque irregular con la parte de arriba plana (se puede pisar)
export function geoRoca(az, { aplana = 0.9, irregular = 0.16, seg = 4 } = {}) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg).toNonIndexed(), P = g.attributes.position, mapa = new Map();
  for (let k = 0; k < P.count; k++) {
    const kx = `${P.getX(k).toFixed(2)},${P.getY(k).toFixed(2)},${P.getZ(k).toFixed(2)}`;
    if (!mapa.has(kx)) {
      let x = P.getX(k), y = P.getY(k), z = P.getZ(k); const f = y + 0.5;                    // 0 abajo … 1 arriba
      const r = Math.hypot(x, z) || 1, cua = Math.max(Math.abs(x), Math.abs(z)); const red = 0.72 + 0.28 * (cua / r);      // esquinas redondeadas
      const est = (1.1 - f * 0.26) * (0.55 * red + 0.45); x *= est; z *= est;
      x += (az() - 0.5) * irregular; z += (az() - 0.5) * irregular; if (f < 0.99) y += (az() - 0.5) * irregular * 0.7; else y = 0.5 - az() * (1 - aplana) * 0.5;
      if (f < 0.01) y = -0.5;
      mapa.set(kx, [x, y, z]);
    }
    P.setXYZ(k, ...mapa.get(kx));
  }
  g.computeVertexNormals(); return g;
}
// caja con los bordes redondeados (cojines, colchones, bañeras…); medidas en metros
const BLANDAS = new Map();
export function geoBlanda(w, h, d, r = 0.08, seg = 3) {
  const k = [w, h, d, r, seg].map((v) => v.toFixed(2)).join('|'); if (BLANDAS.has(k)) return BLANDAS.get(k);
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3(); r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const f = (t, L) => { const s = Math.sign(t), a = Math.abs(t) * 2; const paso = 1 / seg * 2; return a >= 0.999 ? s * L / 2 : a > 1 - paso - 0.001 ? s * (L / 2 - r) * 1 : t * (L - 2 * r) * (1 / (1 - paso || 1)); };
  for (let i = 0; i < P.count; i++) { v.set(f(P.getX(i), w), f(P.getY(i), h), f(P.getZ(i), d)); q.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); v.sub(q); const l = v.length(); if (l > 1e-5) { v.multiplyScalar(1 / l); N.setXYZ(i, v.x, v.y, v.z); q.addScaledVector(v, r); } else q.add(v); P.setXYZ(i, q.x, q.y, q.z); }
  BLANDAS.set(k, g); return g;
}
// copa de árbol: bola deformada con sombra por debajo
export function geoCopa(az, det = 1) {
  const g = new THREE.IcosahedronGeometry(1, det), P = g.attributes.position, mapa = new Map(), col = [];
  for (let k = 0; k < P.count; k++) { const kx = `${P.getX(k).toFixed(3)},${P.getY(k).toFixed(3)},${P.getZ(k).toFixed(3)}`; if (!mapa.has(kx)) mapa.set(kx, 0.82 + az() * 0.36); const f = mapa.get(kx), y = P.getY(k); P.setXYZ(k, P.getX(k) * f, y * f * (y < 0 ? 0.7 : 1), P.getZ(k) * f); const s = 0.62 + 0.38 * (y * 0.5 + 0.5) + (f - 1) * 0.5; col.push(s, s, s); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

// ============================================================
//  Suelo: textura repetida + una capa pintada a mano (caminos,
//  carreteras, manchas y la sombra de contacto de cada caja)
// ============================================================
export function suelo(E, mapa, { tipo = 'hierba', color = 0x6aa84f, tam = 3, pinta = null, fuera = 140, hundido = false }) {
  const W = m(mapa.ancho), H = m(mapa.alto);
  const t = textura(tipo).clone(); t.needsUpdate = true; t.repeat.set((W + fuera * 2) / tam, (H + fuera * 2) / tam);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(W + fuera * 2, H + fuera * 2), new THREE.MeshLambertMaterial({ map: t, color }));
  o.rotation.x = -Math.PI / 2; o.position.set(W / 2, hundido ? -0.05 : 0, H / 2); o.receiveShadow = true; E.mundo.add(o);
  const K = 2048 / mapa.ancho, cv = document.createElement('canvas'); cv.width = 2048; cv.height = Math.round(mapa.alto * K);
  const c = cv.getContext('2d'); c.scale(K, K);
  if (pinta) pinta(c, mapa);
  // sombra de contacto alrededor de lo que toca el suelo
  c.save(); c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = 26 * K; c.fillStyle = 'rgba(0,0,0,0.4)';
  for (const r of mapa.cajas) if (!(r.z0 > 4) && r.t !== 'puente' && !r.ob) { c.beginPath(); if (r.t === 'arbol') c.arc(r.x, r.y, r.w * 0.6, 0, 7); else c.rect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); c.fill(); }
  c.restore();
  const tc = new THREE.CanvasTexture(cv); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 8;
  const capa = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: tc, transparent: true, depthWrite: false, polygonOffset: !hundido, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  capa.rotation.x = -Math.PI / 2; capa.position.set(W / 2, hundido ? 0 : 0.006, H / 2); capa.receiveShadow = true; capa.renderOrder = -1; E.mundo.add(capa);
  return capa;
}

// ============================================================
//  Horizonte: el terreno sigue por fuera del mapa y se levanta en
//  colinas. Empieza SIEMPRE por fuera del borde: nada se mete dentro.
// ============================================================
export function horizonte(E, mapa, { color = 0x6aa84f, color2 = 0x5f7a66, alto = 16, llano = 9, tam = 5, tipo = 'hierba', semilla = 5 }) {
  const W = m(mapa.ancho), H = m(mapa.alto), NA = 84, NR = 11, az = azarDe(semilla), fases = [1, 2, 3, 5, 8].map((k) => [k, az() * 6.28, az() * 0.6 + 0.4]);
  const g = new THREE.BufferGeometry(), pos = [], col = [], uv = [], ix = [], a1 = new THREE.Color(color), a2 = new THREE.Color(color2), cc = new THREE.Color();
  for (let r = 0; r <= NR; r++) for (let k = 0; k <= NA; k++) {
    const a = k / NA * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), borde = Math.min((W / 2) / Math.max(1e-6, Math.abs(ca)), (H / 2) / Math.max(1e-6, Math.abs(sa)));
    const f = r / NR, dist = llano * 0.2 + f * f * 120, R = borde + dist;
    let h = 0; for (const [q, fa, am] of fases) h += Math.sin(a * q + fa + f * q * 0.7) * am; h = (h / 3 + 0.75);
    const sube = Math.max(0, dist - llano) / (120 - llano), y = Math.max(0, h) * alto * Math.pow(sube, 0.75) * 1.5 + (r === 0 ? -0.05 : 0.0);
    pos.push(W / 2 + ca * R, y, H / 2 + sa * R); uv.push((W / 2 + ca * R) / tam, (H / 2 + sa * R) / tam);
    cc.copy(a1).lerp(a2, Math.min(1, y / alto + f * 0.35)); col.push(cc.r, cc.g, cc.b);
    if (r < NR && k < NA) { const A = r * (NA + 1) + k, B = A + 1, C = A + NA + 1, D = C + 1; ix.push(A, B, C, B, D, C); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: textura(tipo), vertexColors: true, side: THREE.DoubleSide })); E.mundo.add(o);
  // altura del terreno en un punto (para plantar árboles encima)
  const rc = new THREE.Raycaster(); o.updateMatrixWorld(true);
  return (x, z) => { rc.set(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObject(o)[0]; return h ? h.point.y : 0; };
}

// cielo: degradado, sol con halo y nubes de algodón
export function cielo(E, tema, W, H) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, tema.cieloArriba || '#4a7ec2'); g.addColorStop(0.34, tema.cielo); g.addColorStop(0.5, tema.horizonte || tema.cielo); g.addColorStop(1, tema.horizonte || tema.cielo); c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
  const dir = new THREE.Vector3(...(tema.sol || [0.5, 0.7, 0.4])).normalize();
  const az = azarDe(tema.cielo.length * 31 + (tema.montes || 1));
  // sol (de noche no hay)
  if (!tema.noche) {
  const u = (Math.atan2(dir.z, -dir.x) / (2 * Math.PI) + 0.5) * 1024, v = Math.acos(dir.y) / Math.PI * 512;
  for (const du of [0, -1024, 1024]) { const s = c.createRadialGradient(u + du, v, 2, u + du, v, 170); s.addColorStop(0, 'rgba(255,255,240,1)'); s.addColorStop(0.07, 'rgba(255,248,215,0.95)'); s.addColorStop(0.16, 'rgba(255,235,180,0.4)'); s.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = s; c.fillRect(0, 0, 1024, 330); }
  } else for (let k = 0; k < 420; k++) { const y = az() * az() * 230; c.fillStyle = `rgba(255,${225 + az() * 30 | 0},${200 + az() * 55 | 0},${(0.25 + az() * 0.7) * (1 - y / 260)})`; const s = az() < 0.08 ? 2 : 1; c.fillRect(az() * 1024, y, s, s); }
  // nubes
  for (let k = 0; k < (tema.nubes ?? 26); k++) {
    const x = az() * 1024, y = 95 + Math.pow(az(), 0.7) * 128, w = 30 + az() * 90 * (0.5 + (y - 80) / 200);
    for (let q = 0; q < 16; q++) { const a = (az() - 0.5) * 2, px = x + a * w, py = y - (1 - a * a) * w * 0.16 * az() * 1.6, rr = w * (0.1 + az() * 0.16) * (1.1 - Math.abs(a) * 0.6); for (const dx of [0, -1024, 1024]) { const s = c.createRadialGradient(px + dx, py, 0, px + dx, py, rr); const cl = tema.nube || '255,255,255'; s.addColorStop(0, `rgba(${cl},0.42)`); s.addColorStop(1, `rgba(${cl},0)`); c.fillStyle = s; c.fillRect(px + dx - rr, py - rr, rr * 2, rr * 2); } }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const o = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); o.position.set(W / 2, 0, H / 2); o.renderOrder = -10; E.mundo.add(o);
  E.scene.background = new THREE.Color(tema.horizonte || tema.cielo); E.scene.fog = new THREE.Fog(tema.horizonte || tema.cielo, tema.nieblaCerca ?? 30, tema.nieblaLejos ?? 120);
  return dir;
}

// Sombras del sol: se calculan UNA vez (lo que no se mueve), así no cuestan casi nada
export function sombrasFijas(E, W, H, dir, { fuerza = 2.1, color = 0xfff3d6, ambiente = 1.15, cieloC = 0xdfeaff, sueloC = 0x6b6152 } = {}) {
  const tam = calidad.cfg.sombras || 1024; E.quiereSombras = true;
  const s = E.sol; E.hemi.intensity = ambiente; E.hemi.color.set(cieloC); E.hemi.groundColor.set(sueloC);
  s.color.set(color); s.intensity = fuerza; s.position.set(W / 2 + dir.x * 90, dir.y * 90, H / 2 + dir.z * 90); s.target.position.set(W / 2, 0, H / 2); if (!s.target.parent) E.scene.add(s.target); s.target.updateMatrixWorld();
  s.castShadow = calidad.cfg.sombras > 0; const c = s.shadow.camera, R = Math.hypot(W, H) / 2 + 3; c.left = -R; c.right = R; c.top = R * 0.8; c.bottom = -R * 0.8; c.near = 5; c.far = 190; c.updateProjectionMatrix();
  s.shadow.mapSize.set(tam, tam); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.06; s.shadow.radius = 2; s.shadow.map?.dispose(); s.shadow.map = null;
  E.renderer.shadowMap.enabled = true; E.renderer.shadowMap.type = THREE.PCFShadowMap; E.renderer.shadowMap.autoUpdate = false; E.renderer.shadowMap.needsUpdate = true;
}

// fuego y humo (planos que miran a la cámara y se mueven): E.vivos = [fn(t, camara)]
let texFuego = null, texHumo = null;
export function llama(E, x, y, z, s = 1) {
  if (!texFuego) { texFuego = new THREE.CanvasTexture(lienzo(64, (c) => { const g = c.createRadialGradient(32, 42, 2, 32, 38, 28); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.35, 'rgba(255,190,60,0.95)'); g.addColorStop(0.7, 'rgba(255,90,20,0.55)'); g.addColorStop(1, 'rgba(200,30,0,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(32, 0); c.bezierCurveTo(56, 26, 60, 40, 32, 62); c.bezierCurveTo(4, 40, 8, 26, 32, 0); c.fill(); })); texFuego.eterna = true; }
  const g = new THREE.Group(), L = []; g.position.set(x, y, z);
  for (let k = 0; k < 4; k++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFuego, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); g.add(o); L.push(o); }
  E.mundo.add(g); const f0 = (x * 7 + z * 13) % 6;
  E.vivos.push((t) => L.forEach((o, k) => { const f = (t * 1.5 + k / 4 + f0) % 1; o.position.set(Math.sin(t * 5 + k * 2 + f0) * 0.08 * s, f * 0.75 * s, Math.cos(t * 4 + k * 3) * 0.08 * s); const e = (1 - f) * 0.85 * s + 0.1; o.scale.set(e * 0.75, e * 1.15, 1); o.material.opacity = Math.min(1, (1 - f) * 1.6); }));
}
export function humo(E, x, y, z, s = 1, color = 0x4a4540, alto = 12) {
  if (!texHumo) { texHumo = new THREE.CanvasTexture(lienzo(64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); })); texHumo.eterna = true; }
  const L = []; for (let k = 0; k < 7; k++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHumo, color, depthWrite: false, transparent: true })); E.mundo.add(o); L.push(o); }
  E.vivos.push((t) => L.forEach((o, k) => { const f = (t * 0.07 + k / 7) % 1; o.position.set(x + f * f * 5 * s + Math.sin(t * 0.4 + k) * 0.4, y + f * alto, z + Math.sin(t * 0.3 + k * 2) * 0.4); o.scale.setScalar((0.8 + f * 4.5) * s); o.material.opacity = Math.min(1, f * 5) * (1 - f) * 0.9; o.material.rotation = k + t * 0.1; }));
}
// bandera/estandarte que ondea
export function estandarte(E, x, y, z, w, h, color, ry = 0) {
  const g = new THREE.PlaneGeometry(w, h, 6, 8); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, map: textura('liso') })); o.position.set(x, y, z); o.rotation.y = ry; E.mundo.add(o);
  const P = g.attributes.position, b = P.array.slice(); let n = 0;
  E.vivos.push((t) => { if (++n % 2) return; for (let k = 0; k < P.count; k++) { const yy = b[k * 3 + 1], q = (h / 2 - yy) / h; P.array[k * 3 + 2] = Math.sin(t * 2.4 + yy * 2.5 + x) * 0.14 * q + Math.sin(t * 3.7 + b[k * 3] * 3) * 0.05 * q; } P.needsUpdate = true; });
  return o;
}
