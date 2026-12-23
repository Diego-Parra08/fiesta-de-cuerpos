// ============================================================
//  estadio.js — Los campos (fútbol y zona de pruebas) con buen aspecto
// ------------------------------------------------------------
//  La vista es la de siempre (desde arriba), pero lo que no se mueve
//  —gradas, público, vallas, porterías, setas, cajas, muros…— se
//  construye en 3D y se "hornea": se fotografía UNA vez y después solo
//  se copia la foto. Así queda como un estadio de verdad y el móvil no
//  tiene que dibujar miles de cosas en cada fotograma.
//  Perspectiva: el suelo va a escala 1:1 (x, y del mapa) y lo que tiene
//  altura sube en la pantalla K veces lo que mide.
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { hornear, hayMunecos } from './munecos.js';

const K = 0.85, FI = 52 * Math.PI / 180, PI = Math.PI;
const azarDe = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const cl = (v) => Math.max(0, Math.min(1, v));

export const TEMAS = {
  champinon: { a: '#3d9650', b: '#49a75d', linea: 'rgba(255,255,255,0.92)', fuera: '#2f4a35', valla: '#e63946', hierba: 1, asiento: 0x35506b, arbol: 'bosque' },
  hielo: { a: '#4d9c86', b: '#5bad97', linea: 'rgba(255,255,255,0.95)', fuera: '#c9dcec', valla: '#2f7fd6', hierba: 1, asiento: 0x4d6f96, arbol: 'nieve', nieve: true },
  laberinto: { a: '#232c5c', b: '#2a356c', linea: '#7df9ff', fuera: '#120d28', valla: '#7a2fd0', hierba: 0.5, asiento: 0x3a2a6a, arbol: 'neon', neon: true },
  parque: { a: '#58ad57', b: '#64ba62', linea: 'rgba(255,255,255,0.55)', fuera: '#7dc46a', valla: '#c98a4b', hierba: 1, arbol: 'parque', parque: true },
};
const PIEL = [0xf2c9a4, 0xd9a07a, 0x8d5a3b, 0xffd9b8, 0x6b4429], PELO = [0x2b1a10, 0x5a3a1e, 0xd9b45a, 0x111111, 0x9a3b1e, 0xdadada];

// ------------------------------------------------------------
//  Escena de horno: unidades del mapa (x, altura, y)
// ------------------------------------------------------------
function escena(noche = false) {
  const s = new THREE.Scene(), g = new THREE.Group(); g.scale.set(1, K / Math.cos(FI), 1 / Math.sin(FI)); s.add(g);
  s.add(new THREE.HemisphereLight(noche ? 0xb9b4ff : 0xffffff, noche ? 0x3a2a6a : 0x7d8a7a, noche ? 1.7 : 2.1)); const sol = new THREE.DirectionalLight(noche ? 0xd6ccff : 0xfff1d6, noche ? 1.6 : 2.3); sol.position.set(-0.55, 1.2, 0.75); s.add(sol);
  return { s, g };
}
// fotografía el rectángulo del mapa (x0, y0) - (x1, y1) a k píxeles por unidad
function foto(E, x0, y0, x1, y1, k) {
  const cam = new THREE.OrthographicCamera(x0, x1, -y0, -y1, 1, 12000); cam.position.set(0, Math.sin(FI) * 5000, Math.cos(FI) * 5000); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0);
  const cv = hornear(E.s, cam, Math.ceil((x1 - x0) * k), Math.ceil((y1 - y0) * k));
  E.s.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((q) => { q.map?.dispose(); q.dispose(); }); });
  return cv;
}
const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const pon = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
const caja = (g, m, x, y, z, w, h, d) => pon(g, new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
function textura(w, h, fn, rep = null) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }

// ------------------------------------------------------------
//  El público: muñequitos sentados y de pie, en dos fotogramas (y con los brazos arriba si hay gol)
// ------------------------------------------------------------
function publico(g, sitios, fotograma, euforia) {
  const n = sitios.length; if (!n) return;
  const G = { c: new THREE.CapsuleGeometry(10, 18, 3, 8), h: new THREE.SphereGeometry(8.6, 10, 8), p: new THREE.SphereGeometry(9.2, 10, 7, 0, PI * 2, 0, PI * 0.55), b: new THREE.CapsuleGeometry(3.4, 20, 2, 6) };
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
  const I = { c: new THREE.InstancedMesh(G.c, mat(0xffffff), n), h: new THREE.InstancedMesh(G.h, mat(0xffffff), n), p: new THREE.InstancedMesh(G.p, mat(0xffffff), n), b: new THREE.InstancedMesh(G.b, mat(0xffffff), n * 2) };
  sitios.forEach((s, i) => {
    const sube = ((i * 7 + fotograma) % 2 ? 1 : 0) * (euforia ? 15 : 4), y = s.h + 22 + sube, inc = Math.sin(i * 3.7 + fotograma * 2) * 0.12;
    q.setFromEuler(e.set(0, 0, inc)); I.c.setMatrixAt(i, M4.compose(v.set(s.x, y, s.y), q, uno)); I.c.setColorAt(i, C.setHex(s.ropa));
    I.h.setMatrixAt(i, M4.compose(v.set(s.x - inc * 26, y + 26, s.y), q, uno)); I.h.setColorAt(i, C.setHex(s.piel)); I.p.setMatrixAt(i, M4.compose(v.set(s.x - inc * 27, y + 27.5, s.y - 1.5), q, uno)); I.p.setColorAt(i, C.setHex(s.pelo));
    const arriba = euforia || s.anima; for (const k of [-1, 1]) { q.setFromEuler(e.set(arriba ? 0 : -0.7, 0, arriba ? -k * (0.35 + 0.3 * ((i + fotograma) % 2)) : k * 0.25)); I.b.setMatrixAt(i * 2 + (k > 0 ? 1 : 0), M4.compose(v.set(s.x + k * (arriba ? 14 : 11.5), y + (arriba ? 22 : 0), s.y + (arriba ? 0 : 6)), q, uno)); I.b.setColorAt(i * 2 + (k > 0 ? 1 : 0), C.setHex(s.ropa)); }
  });
  for (const o of Object.values(I)) { o.frustumCulled = false; g.add(o); }
}

// ------------------------------------------------------------
//  EL ESTADIO ENTERO
//  op: { tema, W, H, F (fondo de las porterías), gI, gD, x0, y0, x1, y1 (lo que se ve), k }
// ------------------------------------------------------------
export function hornearEstadio(op) {
  const T = TEMAS[op.tema] || TEMAS.champinon, { W, H, F, x0, y0, x1, y1, k } = op, az = azarDe(77 + op.tema.length * 13), an = x1 - x0, al = y1 - y0;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(an * k); cv.height = Math.ceil(al * k); const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  suelo2d(c, T, op, az);
  const sitios = [], capas = [];
  if (hayMunecos()) {
    const E = escena(T.neon || T.nieve); (T.parque ? parque : gradas)(E.g, T, op, az, sitios); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(foto(E, x0, y0, x1, y1, k), 0, 0, cv.width, cv.height);
    for (const euf of [0, 1]) for (const ft of [0, 1]) { if (!sitios.length) break; const P = escena(T.neon || T.nieve); publico(P.g, sitios, ft, euf); capas.push(foto(P, x0, y0, x1, y1, k)); }
  }
  // luz de los focos y sombra hacia los bordes
  c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(an, al) * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, T.parque ? 'rgba(10,30,10,0.28)' : 'rgba(5,5,25,0.55)'); c.fillStyle = v; c.fillRect(x0, y0, an, al);
  return { cv, capas, x0, y0, an, al, k };
}

// ---------- el césped y las líneas ----------
let ruidoH = null;
function ruidoHierba() {
  if (ruidoH) return ruidoH; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), az = azarDe(5);
  for (let i = 0; i < 5200; i++) { const x = az() * 256, y = az() * 256, l = 3 + az() * 6, cl2 = az() > 0.5; c.strokeStyle = cl2 ? `rgba(255,255,220,${0.03 + az() * 0.09})` : `rgba(0,30,0,${0.05 + az() * 0.13})`; c.lineWidth = 1; for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx + (az() - 0.5) * 2, y + dy - l); c.stroke(); } }
  return (ruidoH = cv);
}
function suelo2d(c, T, op, az) {
  const { W, H, F, gI, gD, x0, y0, x1, y1 } = op, cy = H / 2;
  c.fillStyle = T.fuera; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  // lo de fuera: hormigón, nieve o césped del parque
  for (let i = 0; i < 260; i++) { const r = 20 + az() * 90; c.fillStyle = az() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'; c.beginPath(); c.ellipse(x0 + az() * (x1 - x0), y0 + az() * (y1 - y0), r, r * 0.6, az() * 3, 0, 7); c.fill(); }
  const marco = (m, col, r = 16) => { c.fillStyle = col; c.beginPath(); c.roundRect(-m, -m, W + 2 * m, H + 2 * m, r); c.fill(); };
  if (!T.parque) { // pista de alrededor
    c.fillStyle = T.neon ? '#1a1338' : T.nieve ? '#b04a3c' : '#a4492f'; c.beginPath(); c.roundRect(-F - 34, -52, W + 2 * F + 68, H + 104, 30); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2.5; for (const m of [12, 26]) { c.beginPath(); c.roundRect(-F - 34 + m, -52 + m, W + 2 * F + 68 - 2 * m, H + 104 - 2 * m, 26); c.stroke(); }
  }
  marco(12, T.neon ? '#171c40' : '#2f6b3b', 10);
  // césped cortado a franjas (en los dos sentidos, como en los campos buenos)
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  const n = 14; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? T.a : T.b; c.fillRect(W / n * i, 0, W / n + 1, H); }
  const mh = 8; for (let i = 0; i < mh; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)'; c.fillRect(0, H / mh * i, W, H / mh + 1); }
  c.save(); c.globalAlpha = T.hierba; const pat = c.createPattern(ruidoHierba(), 'repeat'); c.fillStyle = pat; c.fillRect(0, 0, W, H); c.restore();
  // hierba gastada delante de las porterías y en el centro
  if (!T.neon && !T.parque) for (const [x, y, rx, ry] of [[70, cy, 110, gI * 1.1], [W - 70, cy, 110, gD * 1.1], [W / 2, cy, 90, 70]]) for (let i = 0; i < 26; i++) { const a = az() * 6.28, q = Math.sqrt(az()); c.fillStyle = T.nieve ? `rgba(240,250,255,${0.05 + az() * 0.07})` : `rgba(150,130,70,${0.04 + az() * 0.07})`; c.beginPath(); c.ellipse(x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, 14 + az() * 30, 8 + az() * 16, az() * 3, 0, 7); c.fill(); }
  if (T.nieve) for (let i = 0; i < 90; i++) { const b = az() < 0.5, x = b ? az() * W : (az() < 0.5 ? az() * 40 : W - az() * 40), y = b ? (az() < 0.5 ? az() * 34 : H - az() * 34) : az() * H; c.fillStyle = `rgba(250,253,255,${0.25 + az() * 0.35})`; c.beginPath(); c.ellipse(x, y, 20 + az() * 46, 9 + az() * 16, 0, 0, 7); c.fill(); }
  if (T.neon) { c.strokeStyle = 'rgba(125,249,255,0.10)'; c.lineWidth = 2; for (let x = 0; x <= W; x += 50) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y <= H; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } }
  // luz de los cuatro focos
  if (!T.parque) for (const [fx, fy] of [[0.18, 0.2], [0.82, 0.2], [0.18, 0.8], [0.82, 0.8]]) { const g = c.createRadialGradient(W * fx, H * fy, 0, W * fx, H * fy, H * 0.62); g.addColorStop(0, T.neon ? 'rgba(170,120,255,0.20)' : 'rgba(255,255,225,0.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  // líneas de cal
  c.strokeStyle = c.fillStyle = T.linea; c.lineWidth = 6; if (T.neon) { c.shadowColor = '#38e8ff'; c.shadowBlur = 18 * op.k; }
  const lin = (f) => { c.beginPath(); f(); c.stroke(); }, punto = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  lin(() => c.rect(3, 3, W - 6, H - 6)); lin(() => { c.moveTo(W / 2, 0); c.lineTo(W / 2, H); }); const rc = Math.min(110, H * 0.15); lin(() => c.arc(W / 2, cy, rc, 0, 7)); punto(W / 2, cy, 9);
  if (!T.parque) {
    const area = Math.min(W * 0.13, 220);
    for (const [x, d, g] of [[0, 1, gI], [W, -1, gD]]) {
      const r = (a, m) => lin(() => c.rect(Math.min(x, x + d * a), cy - g - m, a, 2 * g + 2 * m)); r(area, 90); r(area * 0.42, 34); punto(x + d * area * 0.7, cy, 7);
      const ra = area * 0.48, co = Math.acos(cl(area * 0.3 / ra)); lin(() => (d > 0 ? c.arc(x + area * 0.7, cy, ra, -co, co) : c.arc(x - area * 0.7, cy, ra, PI - co, PI + co)));
    }
    for (const [x, y, a] of [[0, 0, 0], [W, 0, PI / 2], [W, H, PI], [0, H, -PI / 2]]) lin(() => c.arc(x, y, 26, a, a + PI / 2));
  }
  c.restore();
}

// ---------- gradas, vallas y lo que hay detrás ----------
function gradas(g, T, op, az, sitios) {
  const { W, H, F, x0, y0, x1, y1 } = op, R = 0xff4d6d, A = 0x4cc9f0, otros = [0xffffff, 0xffd23f, 0x8d99ae, 0xb388ff], osc = mat(T.neon ? 0x1d1540 : 0x2b3346), hor = mat(T.neon ? 0x2c2158 : T.nieve ? 0x9fb4c8 : 0x7d8597), as = mat(T.asiento), va = mat(new THREE.Color(T.valla).getHex()), bl = mat(0xf4f6f8), nie = mat(0xffffff);
  const X = F + 34;                                      // borde de la pista
  const gente = (x, y, h, lado) => { if (az() > 0.93) return; const mio = lado < 0 ? R : lado > 0 ? A : az() < 0.5 ? R : A; sitios.push({ x: x + (az() - 0.5) * 8, y: y + (az() - 0.5) * 3, h, ropa: az() < 0.72 ? mio : otros[(az() * 4) | 0], piel: PIEL[(az() * 5) | 0], pelo: az() < 0.18 ? mio : PELO[(az() * 6) | 0], anima: az() < 0.16 }); };
  // fila de arriba: las vallas publicitarias van delante (la publicidad se mueve: la pinta anuncios())
  caja(g, osc, W / 2, 0, -62, W + 2 * X, 36, 10); caja(g, bl, W / 2, 36, -62, W + 2 * X, 3, 12);
  const filas = Math.max(1, Math.ceil((-y0 - 90) / 34) + 2);
  for (let f = 0; f < filas; f++) { const z = -104 - f * 40, h = 12 + f * 22; caja(g, f % 2 ? hor : mat(T.neon ? 0x342768 : 0x8b93a6), W / 2, 0, z, x1 - x0 + 400, h, 40); caja(g, T.nieve && f === 0 ? nie : as, W / 2, h, z - 13, x1 - x0 + 400, 12, 8); for (let x = x0 - 20; x < x1 + 20; x += 34) { const p = (x + 17 * (f % 2)) / W; gente(x + 17 * (f % 2), z + 4, h, p < 0.42 ? -1 : p > 0.58 ? 1 : 0); } }
  // lados: detrás de las porterías, cada afición con su color
  for (const s of [-1, 1]) {
    const base = s < 0 ? -X : W + X, m2 = s < 0 ? va : va;
    caja(g, osc, base + s * 6, 0, H / 2, 10, 36, H + 104); caja(g, m2, base + s * 6, 36, H / 2, 13, 4, H + 104);
    const cols = Math.ceil((s < 0 ? base - x0 : x1 - base) / 44) + 1;
    for (let k = 0; k < cols; k++) { const x = base + s * (40 + k * 44), h = 8 + k * 16; caja(g, k % 2 ? hor : mat(T.neon ? 0x342768 : 0x8b93a6), x, 0, H / 2, 44, h, H + 700); caja(g, as, x + s * 14, h, H / 2, 7, 10, H + 700); for (let y = -90; y < H + 120; y += 38) if (Math.abs(((y + 90) % 304) - 152) > 20) gente(x, y + 19 * (k % 2), h, s); }
    // escaleras de la grada
  }
  // abajo: la valla vista por detrás y las cabezas de los de la primera fila
  caja(g, osc, W / 2, 0, H + 58, W + 2 * X, 30, 8); caja(g, va, W / 2, 30, H + 58, W + 2 * X, 4, 10);
  if (y1 > H + 70) for (let f = 0; f < Math.ceil((y1 - H - 70) / 40) + 1; f++) for (let x = x0; x < x1; x += 34) { const p = x / W; gente(x + 17 * (f % 2), H + 100 + f * 40, 0, p < 0.42 ? -1 : p > 0.58 ? 1 : 0); }
  // pancartas y torres de luz en las esquinas
  for (const [x, z] of [[-X - 6, -66], [W + X + 6, -66], [-X - 6, H + 62], [W + X + 6, H + 62]]) { pon(g, new THREE.CylinderGeometry(7, 10, 210, 10), bl, x, 105, z); const t = new THREE.Group(); t.position.set(x, 212, z); g.add(t); caja(t, osc, 0, 0, 0, 70, 44, 10); for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) pon(t, new THREE.SphereGeometry(8.5, 10, 8), new THREE.MeshBasicMaterial({ color: T.neon ? 0xe4c8ff : 0xfffbe0 }), -22 + a * 22, 12 + b * 21, 7); }
  if (T.arbol === 'bosque') for (const [x, z, r] of [[-X - 70, -40, 40], [W + X + 80, H * 0.9, 46]]) seta3d(g, x, z, r, 0xe63946);
}
// el parque de la zona de pruebas: valla de madera, árboles, flores y bancos
function parque(g, T, op, az) {
  const { W, H, x0, y0, x1, y1 } = op, ma = mat(0xc98a4b), mo = mat(0x8a5a2e);
  const valla = (x, z, w, d) => { const largo = Math.max(w, d), n = Math.round(largo / 46); for (let k = 0; k <= n; k++) { const q = -largo / 2 + k * largo / n; caja(g, ma, x + (w > d ? q : 0), 0, z + (w > d ? 0 : q), 11, 42, 11); pon(g, new THREE.ConeGeometry(8, 10, 4), ma, x + (w > d ? q : 0), 47, z + (w > d ? 0 : q), 0, PI / 4); } for (const y of [12, 28]) caja(g, mo, x, y, z, w || 6, 7, d || 6); };
  valla(W / 2, -30, W + 60, 0); valla(W / 2, H + 34, W + 60, 0); valla(-30, H / 2, 0, H + 60); valla(W + 30, H / 2, 0, H + 60);
  for (let i = 0; i < 90; i++) {
    const x = x0 + az() * (x1 - x0), z = y0 - 40 + az() * (y1 - y0 + 80); if (x > -75 && x < W + 75 && z > -64 && z < H + 78) continue;
    const q = az(); if (q < 0.42) arbol3d(g, x, z, 0.8 + az() * 0.6, 'parque', az); else if (q < 0.6) { for (let k = 0; k < 7; k++) pon(g, new THREE.SphereGeometry(5, 7, 6), mat([0xff5a8a, 0xffd23f, 0xffffff, 0xb388ff][(az() * 4) | 0]), x + (az() - 0.5) * 60, 9, z + (az() - 0.5) * 40); } else if (q < 0.7) { const p = pon(g, new THREE.DodecahedronGeometry(18, 0), mat(0x9aa3a8), x, 7, z); p.scale.y = 0.7; }
  }
}
function arbol3d(g, x, z, k, tipo, az) {
  const o = new THREE.Group(); o.position.set(x, 0, z); o.scale.setScalar(k); g.add(o); pon(o, new THREE.CylinderGeometry(8, 12, 44, 8), mat(0x7a4b26), 0, 22, 0); const v = [0x3f8f45, 0x4ea355, 0x357c3c];
  for (let i = 0; i < 6; i++) { const a = i * 1.05; pon(o, new THREE.IcosahedronGeometry(27 + az() * 9, 1), mat(v[i % 3]), Math.cos(a) * 21 * (i ? 1 : 0), 66 + (i % 2) * 18 + (i ? 0 : 20), Math.sin(a) * 17 * (i ? 1 : 0)); }
}

// ------------------------------------------------------------
//  Cosas sueltas (setas, cajas, muros, porterías…): una foto de cada y a copiar
// ------------------------------------------------------------
const fotos = new Map();
function sprite(clave, k, caja4, crear, noche = false) {
  const kk = Math.max(0.25, Math.min(4, Math.round(k * 8) / 8)), id = clave + '|' + kk; let s = fotos.get(id);
  if (!s) { const E = escena(noche); crear(E.g); const [x0, y0, x1, y1] = caja4; s = { cv: foto(E, x0, y0, x1, y1, kk), x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; if (fotos.size > 90) fotos.clear(); fotos.set(id, s); }
  return s;
}
const escalaDe = (ctx) => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) || 1; };
const pegar = (ctx, s, x, y, sx = 1, sy = 1) => ctx.drawImage(s.cv, x + s.x * sx, y + s.y * sy, s.w * sx, s.h * sy);

function seta3d(g, x, z, r, color) {
  const o = new THREE.Group(); o.position.set(x, 0, z); g.add(o); const cr = mat(0xfff1d8), P = [[0.62, 0], [0.5, 0.25], [0.44, 0.6], [0.5, 1.0], [0.36, 1.12]].map(([a, b]) => new THREE.Vector2(a * r, b * r));
  pon(o, new THREE.LatheGeometry(P, 26), cr, 0, 0, 0); const som = pon(o, new THREE.CylinderGeometry(1.12 * r, 0.55 * r, 0.2 * r, 32), mat(0xe9cfae), 0, 0.98 * r, 0);
  const s = pon(o, new THREE.SphereGeometry(r * 1.2, 36, 18, 0, PI * 2, 0, PI / 2), mat(color), 0, 1.05 * r, 0); s.scale.y = 0.78; som.scale.y = 1;
  for (const [a, e, t] of [[0.6, 0.55, 0.24], [2.2, 0.7, 0.2], [1.4, 1.0, 0.17], [3.6, 0.6, 0.22], [5.2, 0.62, 0.2], [0, 0.05, 0.27], [4.4, 1.05, 0.15], [0.3, 1.15, 0.14]]) { const ph = e, q = pon(o, new THREE.SphereGeometry(r * t, 14, 10), mat(0xffffff), Math.cos(a) * Math.sin(ph) * r * 1.17, 1.05 * r + Math.cos(ph) * r * 0.78 * 1.17, Math.sin(a) * Math.sin(ph) * r * 1.17); q.scale.set(1, 0.35, 1); q.lookAt(Math.cos(a) * Math.sin(ph) * 900 + x, 900 * Math.cos(ph) * 1.6, Math.sin(a) * Math.sin(ph) * 900 + z); q.rotateX(PI / 2); q.scale.set(1, 0.28, 1); }
  for (const k of [-1, 1]) { const ojo = pon(o, new THREE.SphereGeometry(r * 0.095, 12, 10), mat(0x1b1b2f), k * r * 0.17, 0.55 * r, r * 0.41); ojo.scale.set(1, 1.9, 0.6); pon(o, new THREE.SphereGeometry(r * 0.03, 8, 6), mat(0xffffff), k * r * 0.17 - r * 0.02, 0.63 * r, r * 0.47); pon(o, new THREE.SphereGeometry(r * 0.07, 10, 8), mat(0xffb3a0), k * r * 0.33, 0.42 * r, r * 0.34).scale.set(1, 0.7, 0.5); }
}
export function seta(ctx, s, t) {
  if (!hayMunecos()) return false; const r = s.r, q = sprite(`seta${r}`, escalaDe(ctx), [-r * 1.4, -r * 2.1, r * 1.4, r * 0.75], (g) => seta3d(g, 0, 0, r, 0xe5323f)), b = Math.sin(t * 3 + s.x) * 0.025; pegar(ctx, q, s.x, s.y, 1 - b, 1 + b); return true;
}
const texMadera = () => textura(128, 128, (c) => { c.fillStyle = '#c8894f'; c.fillRect(0, 0, 128, 128); const az = azarDe(9); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,235,200,0.10)'; c.fillRect(0, k * 32, 128, 32); c.fillStyle = 'rgba(60,30,10,0.55)'; c.fillRect(0, k * 32, 128, 2.5); for (let i = 0; i < 9; i++) { c.strokeStyle = `rgba(80,42,15,${0.12 + az() * 0.2})`; c.lineWidth = 1; const y = k * 32 + 4 + az() * 26; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(40, y + az() * 6 - 3, 80, y + az() * 6 - 3, 128, y); c.stroke(); } } });
export function cajaMadera(ctx, k) {
  if (!hayMunecos()) return false; const { w, h } = k, A = 58;
  const q = sprite(`caja${w}x${h}`, escalaDe(ctx), [-w / 2 - 8, -h / 2 - A - 8, w / 2 + 8, h / 2 + 8], (g) => {
    const t = texMadera(), m = mat(0xffffff, { map: t }), r = mat(0xa66a35, { map: t }), me = mat(0x9aa4ae); caja(g, m, 0, 0, 0, w - 4, A - 2, h - 4); const b = 9;
    for (const x of [-1, 1]) for (const z of [-1, 1]) caja(g, r, x * (w / 2 - b / 2), 0, z * (h / 2 - b / 2), b, A, b); for (const y of [0, A - b]) { for (const z of [-1, 1]) caja(g, r, 0, y, z * (h / 2 - b / 2), w - 2 * b, b, b); for (const x of [-1, 1]) caja(g, r, x * (w / 2 - b / 2), y, 0, b, b, h - 2 * b); }
    const d = pon(g, new THREE.BoxGeometry(Math.hypot(w - 14, A - 14), 8, 4), r, 0, A / 2, h / 2 - 1.5); d.rotation.z = Math.atan2(A - 14, w - 14); const e = pon(g, new THREE.BoxGeometry(Math.hypot(w - 14, h - 14), 3, 8), r, 0, A - 1, 0); e.rotation.y = Math.atan2(h - 14, w - 14);
    for (const x of [-1, 1]) for (const z of [-1, 1]) caja(g, me, x * (w / 2 - 6), A - 9, z * (h / 2 - 6), 15, 10, 15);
  }); pegar(ctx, q, k.x, k.y); return true;
}
export function muro(ctx, x, y, m, color = null) {
  if (!hayMunecos()) return false; const { w, h } = m, A = 46, col = color || '#c3cad3';
  const q = sprite(`muro${Math.round(w)}x${Math.round(h)}${col}`, escalaDe(ctx), [-w / 2 - 8, -h / 2 - A - 8, w / 2 + 8, h / 2 + 8], (g) => {
    const raya = (l) => textura(128, 32, (c) => { c.fillStyle = '#1f2230'; c.fillRect(0, 0, 128, 32); c.fillStyle = '#ffc82e'; for (let k = -1; k < 5; k++) { c.beginPath(); c.moveTo(k * 32, 32); c.lineTo(k * 32 + 16, 32); c.lineTo(k * 32 + 32, 0); c.lineTo(k * 32 + 16, 0); c.fill(); } }, [l / 70, 1]);
    const rx = mat(0xffffff, { map: raya(w) }), rz = mat(0xffffff, { map: raya(h) }), top = mat(new THREE.Color(col).getHex()), os = mat(0x343a4a);
    caja(g, os, 0, 0, 0, w, 10, h); const c1 = pon(g, new THREE.BoxGeometry(w - 4, 26, h - 4), [rz, rz, top, top, rx, rx], 0, 23, 0); c1.name = 'r'; caja(g, top, 0, 36, 0, w, 10, h);
    const l = Math.max(w, h), v = h > w; for (let k = 0; k < Math.floor(l / 40); k++) { const p = -l / 2 + 20 + k * (l - 40) / Math.max(1, Math.floor(l / 40) - 1); pon(g, new THREE.CylinderGeometry(4, 4, 3, 10), new THREE.MeshBasicMaterial({ color: 0xffe98a }), v ? 0 : p, 47, v ? p : 0); }
  }); pegar(ctx, q, x, y); return true;
}
export function trampolin(ctx, tr, t) {
  if (!hayMunecos()) return false; const r = tr.r + 4;
  const q = sprite(`tramp${r}`, escalaDe(ctx), [-r - 8, -r - 24, r + 8, r + 10], (g) => {
    const patas = mat(0x59606e); for (let k = 0; k < 6; k++) { const a = k * PI / 3 + 0.3; pon(g, new THREE.CylinderGeometry(3, 3, 14, 8), patas, Math.cos(a) * r * 0.86, 7, Math.sin(a) * r * 0.86); }
    pon(g, new THREE.TorusGeometry(r * 0.88, 7, 10, 44), mat(0xff4f86), 0, 15, 0, PI / 2); pon(g, new THREE.CylinderGeometry(r * 0.72, r * 0.72, 2, 40), mat(0x23263a), 0, 12, 0); for (let k = 0; k < 24; k++) { const a = k * PI / 12; const m = pon(g, new THREE.CylinderGeometry(1.3, 1.3, r * 0.16, 5), mat(0xdfe5ec), Math.cos(a) * r * 0.79, 14, Math.sin(a) * r * 0.79, 0, 0, PI / 2); m.rotation.set(0, -a, PI / 2); }
    pon(g, new THREE.TorusGeometry(r * 0.3, 2.4, 6, 30), mat(0xffd23f), 0, 13.4, 0, PI / 2);
  }); const b = Math.abs(Math.sin(t * 4)) * 0.02; pegar(ctx, q, tr.x, tr.y, 1 + b, 1 - b); return true;
}
// portería con postes redondos y red de verdad. lado: -1 izquierda, 1 derecha
export function porteria(ctx, x, cy, g0, lado, F, color, neon = false) {
  if (!hayMunecos()) return false; const g2 = Math.round(g0 / 2) * 2, A = 96;
  const q = sprite(`port${lado}${g2}${F}${color}${neon}`, escalaDe(ctx), [lado < 0 ? -F - 22 : -14, -g2 - A * K - 20, lado < 0 ? 14 : F + 22, g2 + 22], (g) => {
    const p = mat(0xffffff, neon ? { emissive: 0x3ac8e0, emissiveIntensity: 0.5 } : {}), eq = mat(new THREE.Color(color).getHex()), f = lado * F, cil = (a, b, m, r) => { const A1 = new THREE.Vector3(...a), B1 = new THREE.Vector3(...b), d = B1.clone().sub(A1), o = pon(g, new THREE.CylinderGeometry(r, r, d.length(), 12), m, 0, 0, 0); o.position.copy(A1).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
    // suelo de la portería y red (malla con transparencia)
    const s = pon(g, new THREE.PlaneGeometry(F, g2 * 2), new THREE.MeshBasicMaterial({ color: neon ? 0x0d1030 : 0x24502f, transparent: true, opacity: 0.75 }), f / 2, 1, 0, -PI / 2); s.renderOrder = -1;
    const red = (w, h) => new THREE.MeshBasicMaterial({ map: textura(64, 64, (c) => { c.strokeStyle = neon ? 'rgba(160,240,255,0.95)' : 'rgba(255,255,255,0.95)'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 64); c.moveTo(64, 0); c.lineTo(0, 64); c.stroke(); }, [w / 17, h / 17]), transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const B = A * 0.72, inc = Math.atan2(A - B, F), lt = Math.hypot(F, A - B);
    pon(g, new THREE.PlaneGeometry(g2 * 2, B), red(g2 * 2, B), f, B / 2, 0, 0, PI / 2); const te = new THREE.Group(); te.position.set(f / 2, (A + B) / 2, 0); te.rotation.z = -lado * inc; g.add(te); pon(te, new THREE.PlaneGeometry(lt, g2 * 2), red(lt, g2 * 2), 0, 0, 0, -PI / 2);
    for (const z of [-g2, g2]) { const fo = new THREE.Shape(); fo.moveTo(0, 0); fo.lineTo(f, 0); fo.lineTo(f, B); fo.lineTo(0, A); const ge = new THREE.ShapeGeometry(fo), uv = ge.attributes.uv, P = ge.attributes.position; for (let k = 0; k < uv.count; k++) uv.setXY(k, P.getX(k) / 17, P.getY(k) / 17); const m = red(17, 17); m.map.repeat.set(1, 1); pon(g, ge, m, 0, 0, z); }
    for (const z of [-g2, g2]) { cil([0, 0, z], [0, A, z], p, 6.5); cil([0, A, z], [f, B, z], p, 3.4); cil([f, B, z], [f, 0, z], p, 3.4); for (const y of [12, 40, 68]) { const o = pon(g, new THREE.CylinderGeometry(7, 7, 12, 14), eq, 0, y, z); o.name = 'raya'; } }
    cil([0, A, -g2 - 5], [0, A, g2 + 5], p, 6.5); cil([f, B, -g2], [f, B, g2], p, 3.4); cil([f, 3, -g2], [f, 3, g2], p, 3.4);
  }, neon); pegar(ctx, q, x, cy); return true;
}

// ------------------------------------------------------------
//  Lo que se mueve en el estadio: publicidad, banderines, banderas y nieve
// ------------------------------------------------------------
const ANUNCIOS = ['FIESTA DE CUERPOS', '⚽ CERVEZAS DON PEPE', 'BAR MANOLO: MENÚ 9 €', 'CHAPA Y PINTURA PACO', '🍕 PIZZA FRÍA', 'SE VENDE OPEL CORSA', 'PANADERÍA LA MIGA', '¡EL ÁRBITRO ES CIEGO!', 'DENTISTA DR. CARIES', 'FC PESOLES'];
export function anuncios(ctx, W, F, t, tema, gol = 0, colorGol = '#ffd23f') {
  const X = F + 34, x0 = -X, an = W + 2 * X, y = -57 - 34 * K, h = 33 * K, T = TEMAS[tema] || TEMAS.champinon;
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y, an, h); ctx.clip();
  const tramo = 460, vel = 46; ctx.font = `bold ${h * 0.66}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (gol > 0) { ctx.fillStyle = Math.floor(t * 8) % 2 ? colorGol : '#15152b'; ctx.fillRect(x0, y, an, h); ctx.fillStyle = Math.floor(t * 8) % 2 ? '#15152b' : colorGol; for (let k = 0; k * 190 < an + 200; k++) ctx.fillText('¡GOOOL!', x0 + ((k * 190 + t * 260) % (an + 200)) - 60, y + h * 0.55); }
  else {
    const n = Math.ceil(an / tramo) + 1, d = (t * vel) % (tramo * ANUNCIOS.length), prim = Math.floor(d / tramo);
    for (let k = 0; k <= n; k++) { const i = prim + k, x = x0 + i * tramo - d, q = i % ANUNCIOS.length; ctx.fillStyle = T.neon ? ['#24105a', '#0d3a52'][q % 2] : ['#12264d', '#7a1230', '#0e4d3a', '#e9b949', '#33206b'][q % 5]; ctx.fillRect(x, y, tramo + 1, h); ctx.fillStyle = !T.neon && q % 5 === 3 ? '#1b1b2f' : ['#ffffff', '#ffe98a', '#9be7ff'][q % 3]; ctx.fillText(ANUNCIOS[q], x + tramo / 2, y + h * 0.55); }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fillRect(x0, y, an, h * 0.28); ctx.restore();
}
export function banderin(ctx, x, y, t, color) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(8, 2, 14, 4, 0.2, 0, 7); ctx.fill(); ctx.strokeStyle = '#f6f6f6'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(1, -62); for (let k = 0; k <= 6; k++) ctx.lineTo(1 + k * 6, -62 + k * 1.6 + Math.sin(t * 7 - k * 0.7 + x) * k * 0.6); for (let k = 6; k >= 0; k--) ctx.lineTo(1 + k * 6, -36 - k * 1.6 + Math.sin(t * 7 - k * 0.7 + x) * k * 0.6); ctx.fill(); ctx.restore();
}
// banderas grandes que ondean entre el público
export function banderas(ctx, W, H, F, t, colores, euforia = 0) {
  const X = F + 34; for (const [x, y, c, q] of [[-X - 90, H * 0.24, colores[0], 0], [-X - 150, H * 0.72, colores[0], 2], [W + X + 90, H * 0.3, colores[1], 1], [W + X + 150, H * 0.78, colores[1], 3]]) {
    const a = Math.sin(t * (2 + euforia * 3) + q) * (0.28 + euforia * 0.3); ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = '#d8c39a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -120); ctx.stroke();
    for (let k = 0; k < 12; k++) { const w = 9, f = (i) => Math.sin(t * 6 - i * 0.55 + q) * i * 0.9; ctx.fillStyle = k % 6 < 3 ? c : '#ffffff'; ctx.beginPath(); ctx.moveTo(k * w, -120 + f(k)); ctx.lineTo((k + 1) * w + 0.6, -120 + f(k + 1)); ctx.lineTo((k + 1) * w + 0.6, -56 + f(k + 1)); ctx.lineTo(k * w, -56 + f(k)); ctx.fill(); if (Math.cos(t * 6 - k * 0.55 + q) > 0) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fill(); } } ctx.restore();
  }
}
export function nieve(ctx, x0, y0, an, al, t) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 110; k++) { const v = 34 + (k % 7) * 9, x = x0 + ((k * 173.3 + Math.sin(t * 0.9 + k) * 26 + t * 14) % an + an) % an, y = y0 + (k * 97.7 + t * v) % al; ctx.beginPath(); ctx.arc(x, y, 2 + (k % 3) * 1.4, 0, 7); ctx.fill(); } }

// ------------------------------------------------------------
//  La grada vista de frente (cámara del penalti): una tira que se repite, con dos fotogramas y otros dos de euforia
// ------------------------------------------------------------
const frentes = new Map();
export function gradaDeFrente(ctx, tema, x0, x1, base, alto, t, euforia) {
  if (!hayMunecos()) return false; const T = TEMAS[tema] || TEMAS.champinon, AN = 1200, AL = 330; let q = frentes.get(tema);
  if (!q) {
    q = [0, 1, 2, 3].map((n) => { const E = escena(T.neon), az = azarDe(91), sitios = [], R = 0xff4d6d, A = 0x4cc9f0, otros = [0xffffff, 0xffd23f, 0xb388ff, 0x7ae582]; E.g.scale.set(1, 1, 1); for (let f = 0; f < 6; f++) { caja(E.g, mat(f % 2 ? T.asiento : new THREE.Color(T.asiento).multiplyScalar(0.8).getHex()), AN / 2, f * 40 - 30, -f * 46, AN + 200, 42, 50); for (let k = 0; k < 30; k++) { if (az() > 0.95) continue; const mio = k < 15 ? R : A; sitios.push({ x: k * 40 + 20 + (az() - 0.5) * 10, y: -f * 46 + 6, h: f * 40 + 8, ropa: az() < 0.7 ? mio : otros[(az() * 4) | 0], piel: PIEL[(az() * 5) | 0], pelo: PELO[(az() * 6) | 0], anima: az() < 0.3 }); } } publico(E.g, sitios, n % 2, n > 1);
      const cam = new THREE.OrthographicCamera(0, AN, AL, 0, 1, 6000), a = 0.14; cam.position.set(0, Math.sin(a) * 3000, Math.cos(a) * 3000); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); return hornear(E.s, cam, AN * 1.3, AL * 1.3); }); frentes.clear(); frentes.set(tema, q);
  }
  const im = q[(euforia > 0 ? 2 : 0) + Math.floor(t * (euforia ? 7 : 2.4)) % 2], an = AN * alto / AL, c = (x0 + x1) / 2; for (let k = Math.floor((x0 - c) / an - 0.5); k * an + c - an / 2 < x1; k++) ctx.drawImage(im, c - an / 2 + k * an, base - alto, an + 0.5, alto); return true;
}
