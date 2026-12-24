// ============================================================
//  nave3d.js — El aspecto de LA NAVE A CIEGAS
// ------------------------------------------------------------
//  La nave, los enemigos, los asteroides y los planetas se modelan en
//  3D y se fotografían UNA vez desde muchos ángulos (con la luz siempre
//  en el mismo sitio); después cada fotograma solo copia la foto que toca.
//  También están aquí las cabinas: el marco de metal que rodea la
//  pantalla de cada puesto.
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { hornear, hayMunecos } from './munecos.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const azarDe = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const M = (c, o = {}) => new THREE.MeshPhongMaterial({ color: c, shininess: 55, specular: 0x555566, ...o });
const luzM = (c) => new THREE.MeshBasicMaterial({ color: c });
const pon = (g, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); g.add(o); return o; };
const E = (n = 24) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)), C = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
function pinta(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
// chapa de metal con juntas y remaches
const chapa = (base, junta = 'rgba(20,25,45,0.55)', n = 3) => pinta(256, 256, (c, w, h) => { const az = azarDe(n * 77 + 5); c.fillStyle = base; c.fillRect(0, 0, w, h); for (let k = 0; k < 26; k++) { c.fillStyle = az() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,30,0.09)'; c.fillRect(Math.floor(az() * 8) * 32, Math.floor(az() * 8) * 32, 32 * (1 + Math.floor(az() * 3)), 32 * (1 + Math.floor(az() * 2))); } c.strokeStyle = junta; c.lineWidth = 2; for (let k = 0; k <= 8; k++) { c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32, h); if (k % 2) { c.moveTo(0, k * 32); c.lineTo(w, k * 32); } c.stroke(); } c.fillStyle = junta; for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { c.beginPath(); c.arc(i * 16 + 4, j * 32 + 6, 1.4, 0, 7); c.fill(); } });
// ala: contorno plano con canto redondeado (puntos en x, z)
function ala(g, m, pts, grosor, y = 0) { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); const q = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: true, bevelSize: grosor * 0.45, bevelThickness: grosor * 0.4, bevelSegments: 2 }); q.rotateX(PI / 2); return pon(g, q, m, 0, y + grosor / 2, 0); }
// ojos de malo (miran hacia +x, vistos desde arriba)
function ojosMalos(g, x, y, sep, r, loco = false, ceja = 0x1b1b2f) { for (const s of [-1, 1]) { const q = r * (loco && s > 0 ? 1.45 : 1); pon(g, E(14), M(0xffffff, { shininess: 90 }), x, y, s * sep, q, q * 0.8, q); pon(g, E(10), luzM(0x14101f), x + q * 0.42, y + q * 0.62, s * (sep - q * 0.1), q * 0.42, q * 0.3, q * 0.42); pon(g, B(r * 0.6, r * 0.5, r * 2.3), M(ceja), x + q * 0.95, y + q * 0.7, s * sep, 1, 1, 1, 0, -s * 0.5, 0); } }

// ------------------------------------------------------------
//  Modelos (miran hacia +x; y = altura; unidades = píxeles del mapa)
// ------------------------------------------------------------
const MODELO = {
  nave(g) {
    const casco = M(0xffffff, { map: chapa('#e9edf5') }), rosa = M(0xff4f86), oscuro = M(0x2b3150), metal = M(0x9aa6c0, { shininess: 90, specular: 0xaaaabb }), blanco = M(0xffffff);
    pon(g, E(36), casco, 0, 0, 0, 62, 24, 38); pon(g, E(28), rosa, 34, -2, 0, 31, 17, 27); pon(g, E(28), casco, -26, 3, 0, 34, 22, 31);        // cuerpo, morro y joroba
    ala(g, rosa, [[8, 26], [-14, 58], [-52, 74], [-60, 70], [-46, 30], [-30, 18]], 7, -3); ala(g, rosa, [[8, -26], [-30, -18], [-46, -30], [-60, -70], [-52, -74], [-14, -58]], 7, -3);
    for (const s of [-1, 1]) {
      ala(g, blanco, s > 0 ? [[-12, 44], [-20, 54], [-50, 66], [-47, 56]] : [[-12, -44], [-47, -56], [-50, -66], [-20, -54]], 2.5, 3.5);
      pon(g, C(9, 11, 40), metal, -44, 0, s * 25, 1, 1, 1, 0, 0, PI / 2); pon(g, C(11, 8, 12), oscuro, -66, 0, s * 25, 1, 1, 1, 0, 0, PI / 2); pon(g, C(7, 7, 2), luzM(0x8ff0ff), -72, 0, s * 25, 1, 1, 1, 0, 0, PI / 2);  // motores
      pon(g, E(10), luzM(s > 0 ? 0x7dff8a : 0xff5a5a), -55, 3, s * 72, 4, 4, 4); pon(g, C(2.4, 2.4, 40, 10), metal, 6, -3, s * 40, 1, 1, 1, 0, 0, PI / 2); pon(g, C(3.4, 3.4, 10, 10), oscuro, 27, -3, s * 40, 1, 1, 1, 0, 0, PI / 2);  // luces y cañones
    }
    pon(g, B(34, 15, 4), rosa, -46, 25, 0, 1, 1, 1, 0, 0, -0.35); pon(g, B(16, 17, 3), blanco, -56, 28, 0, 1, 1, 1, 0, 0, -0.35); pon(g, new THREE.TorusGeometry(1, 0.07, 8, 40), metal, -14, 11, 0, 38, 26, 30, PI / 2);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) pon(g, B(5, 1.4, 1.6), oscuro, -8 + k * 7, 16 - k * 1.1, s * 27.5);
  },
  caza(g) {
    const rojo = M(0xe2354a, { map: chapa('#ffffff', 'rgba(60,0,10,0.6)', 5) }), osc = M(0x5a0f1e), negro = M(0x23202f), metal = M(0x9a93a8, { shininess: 90 });
    pon(g, new THREE.ConeGeometry(12, 46, 6), rojo, 16, 0, 0, 0.8, 1, 1, 0, 0, -PI / 2); pon(g, E(20), rojo, -4, 1, 0, 20, 9, 13); ala(g, osc, [[10, 9], [-10, 28], [-30, 33], [-20, 9]], 4, -2); ala(g, osc, [[10, -9], [-20, -9], [-30, -33], [-10, -28]], 4, -2);
    for (const s of [-1, 1]) { ala(g, rojo, s > 0 ? [[4, 12], [-8, 24], [-24, 28], [-18, 13]] : [[4, -12], [-18, -13], [-24, -28], [-8, -24]], 2, 1.5); pon(g, C(1.8, 1.8, 26, 8), metal, 0, -1, s * 29, 1, 1, 1, 0, 0, PI / 2); }
    pon(g, C(6.5, 5, 9), negro, -23, 0, 0, 1, 1, 1, 0, 0, PI / 2); pon(g, C(4.5, 4.5, 2), luzM(0xffb347), -28, 0, 0, 1, 1, 1, 0, 0, PI / 2); ojosMalos(g, 5, 7, 6.4, 5.6);
  },
  kamikaze(g) {
    const nar = M(0xff8a1f), punta = M(0xffd23f, { shininess: 100 }), q = new THREE.IcosahedronGeometry(1, 1).attributes.position, vis = new Set(); pon(g, E(24), nar, 0, 0, 0, 19, 17, 19);
    for (let k = 0; k < q.count; k++) { const v = V(q.getX(k), q.getY(k), q.getZ(k)).normalize(), id = v.toArray().map((a) => a.toFixed(2)).join(); if (vis.has(id) || (v.y > 0.35 && v.x > -0.3)) continue; vis.add(id); const c = pon(g, new THREE.ConeGeometry(4.2, 13, 8), punta, v.x * 22, v.y * 20, v.z * 22); c.quaternion.setFromUnitVectors(V(0, 1, 0), v); }
    ojosMalos(g, 2, 13, 7.4, 6, true); pon(g, C(1.4, 1.4, 14, 8), M(0x6b4a2a), -13, 15, 0, 1, 1, 1, 0, 0, 0.7); pon(g, E(10), luzM(0xfff2a8), -18, 21, 0, 4, 4, 4);
  },
  mina(g) {
    const hierro = M(0x4b5468, { map: chapa('#cfd6e6', 'rgba(0,0,0,0.5)', 9), shininess: 80 }), pin = M(0x8b93a8, { shininess: 100 }); pon(g, E(26), hierro, 0, 0, 0, 20, 18, 20); pon(g, new THREE.TorusGeometry(20.4, 2, 8, 36), pin, 0, 0, 0, 1, 1, 1, PI / 2);
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; pon(g, C(2.2, 3.6, 11, 10), pin, Math.cos(a) * 25, 0, Math.sin(a) * 25, 1, 1, 1, 0, -a, -PI / 2); pon(g, E(10), luzM(0xff3b50), Math.cos(a) * 31, 0, Math.sin(a) * 31, 3.2, 3.2, 3.2); } for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + 0.3; const c = pon(g, C(2, 3, 9, 10), pin, Math.cos(a) * 13, 15, Math.sin(a) * 13); c.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8).normalize()); }
    pon(g, C(8, 9, 5), M(0x20242f), 0, 17, 0);
  },
  torreta(g) {
    const mor = M(0x7b2cbf, { map: chapa('#ffffff', 'rgba(20,0,40,0.6)', 4) }), osc = M(0x34105a), metal = M(0xa79bc0, { shininess: 90 }); for (let k = 0; k < 4; k++) pon(g, B(16, 10, 16), osc, (k % 2 ? 1 : -1) * 22, -6, (k > 1 ? 1 : -1) * 22, 1, 1, 1, 0, PI / 4, 0);
    pon(g, C(27, 32, 14, 8), mor, 0, 0, 0, 1, 1, 1, 0, PI / 8, 0); pon(g, new THREE.TorusGeometry(24, 2, 6, 32), luzM(0xd58bff), 0, 7.5, 0, 1, 1, 1, PI / 2); pon(g, E(22), metal, 0, 7, 0, 15, 12, 15);
  },
  canon(g) { const osc = M(0x2b0d4a), metal = M(0xb7a9d6, { shininess: 100 }); pon(g, C(6, 7, 34), osc, 22, 12, 0, 1, 1, 1, 0, 0, PI / 2); for (const x of [12, 22, 32]) pon(g, C(7.6, 7.6, 3), metal, x, 12, 0, 1, 1, 1, 0, 0, PI / 2); pon(g, C(8, 7, 6), metal, 40, 12, 0, 1, 1, 1, 0, 0, PI / 2); pon(g, C(4.6, 4.6, 1), luzM(0xff5ad0), 43.5, 12, 0, 1, 1, 1, 0, 0, PI / 2); pon(g, E(22), osc, 0, 12, 0, 14, 11, 14); ojosMalos(g, 3, 20, 5.8, 4.8, false, 0x12041f); },
  jefe(g) {
    const mor = M(0x5b1fa6, { map: chapa('#ffffff', 'rgba(20,0,40,0.55)', 6) }), osc = M(0x2a0d4d), metal = M(0xa392c9, { shininess: 90 }), vid = M(0xb26bff, { shininess: 120, specular: 0xffffff, transparent: true, opacity: 0.92 });
    pon(g, new THREE.LatheGeometry([[0, -34], [46, -30], [92, -12], [128, 0], [130, 5], [112, 14], [74, 24], [0, 30]].map(([x, y]) => new THREE.Vector2(x, y)), 56), mor); pon(g, new THREE.TorusGeometry(128, 5, 10, 64), metal, 0, 2, 0, 1, 1, 1, PI / 2); pon(g, new THREE.TorusGeometry(74, 4, 8, 48), metal, 0, 24, 0, 1, 1, 1, PI / 2); pon(g, E(36), vid, 0, 26, 0, 66, 54, 66);
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * PI * 2; pon(g, C(7, 9, 26, 12), osc, Math.cos(a) * 112, -14, Math.sin(a) * 112); pon(g, new THREE.ConeGeometry(9, 24, 6), metal, Math.cos(a) * 131, 8, Math.sin(a) * 131, 1, 1, 1, 0, -a, -PI / 2); }
    // la cara mira hacia nosotros (+z)
    for (const s of [-1, 1]) { pon(g, E(22), M(0xffffff, { shininess: 100 }), s * 24, 56, 38, 19, 19, 14); pon(g, E(16), luzM(0xff2d4a), s * 22, 55, 50.5, 8, 8, 4); pon(g, E(12), luzM(0x12041f), s * 21.6, 55, 54, 3.6, 3.6, 2); pon(g, B(40, 10, 12), osc, s * 25, 74, 47, 1, 1, 1, 0.3, 0, s * 0.45); }
    pon(g, B(58, 13, 6), M(0x12041f), 0, 26, 62, 1, 1, 1, -0.35); for (let k = 0; k < 7; k++) pon(g, new THREE.ConeGeometry(4.6, 12, 4), M(0xffffff), -24 + k * 8, k % 2 ? 23 : 30, 66, 1, 1, 0.5, k % 2 ? -0.35 : PI - 0.35, 0, 0);
    pon(g, C(2, 2, 26, 8), metal, 0, 88, 0); pon(g, E(12), luzM(0xff3b50), 0, 104, 0, 7, 7, 7);
  },
  // --- jefes nuevos ---
  ojo(g) {
    const car = M(0xb83a5e, { shininess: 70 }), osc = M(0x5a1230), ten = M(0x8a2248, { shininess: 60 }); for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2, r = 84; for (let j = 0; j < 5; j++) pon(g, E(12), j % 2 ? ten : osc, Math.cos(a) * (r + j * 14), -10 - j * 3, Math.sin(a) * (r + j * 14), 15 - j * 2.3, 13 - j * 2, 15 - j * 2.3); }
    pon(g, E(40), car, 0, 0, 0, 96, 70, 96); for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 30 + (k % 5) * 12; pon(g, E(10), osc, Math.cos(a) * r, 58 - r * 0.3, Math.sin(a) * r, 9, 5, 9); }
  },
  fortaleza(g) {
    const ac = M(0x5c6b86, { map: chapa('#ffffff', 'rgba(10,20,40,0.6)', 5) }), osc = M(0x232c40), oro = M(0xe0a93a, { shininess: 110 }); pon(g, C(78, 92, 34, 8), ac, 0, 0, 0, 1, 1, 1, 0, PI / 8); pon(g, C(52, 74, 26, 8), ac, 0, 30, 0, 1, 1, 1, 0, PI / 8); pon(g, new THREE.TorusGeometry(70, 4, 8, 48), oro, 0, 18, 0, 1, 1, 1, PI / 2); pon(g, C(34, 40, 14, 24), osc, 0, 48, 0); pon(g, E(28), luzM(0xff4a3a), 0, 56, 0, 24, 15, 24);
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; pon(g, C(7, 8, 34, 12), osc, Math.cos(a) * 88, 4, Math.sin(a) * 88, 1, 1, 1, 0, -a, -PI / 2); pon(g, E(10), luzM(k % 2 ? 0xffd23f : 0xff6a3a), Math.cos(a) * 60, 34, Math.sin(a) * 60, 6, 5, 6); } for (const s of [-1, 1]) pon(g, B(30, 9, 9), osc, s * 17, 70, 26, 1, 1, 1, 0.4, 0, s * 0.4);
  },
  gusanoC(g) {
    const v = M(0x4fae4a, { shininess: 80, specular: 0xaaffaa }), osc = M(0x1f5a2c), hue = M(0xf4ead2); pon(g, E(34), v, 0, 0, 0, 74, 52, 64); pon(g, E(26), osc, 48, -6, 0, 34, 24, 40); for (let k = 0; k < 11; k++) { const a = (k / 10 - 0.5) * 2.5; pon(g, new THREE.ConeGeometry(6.5, 26, 6), hue, 62 + Math.cos(a) * 16, 4, Math.sin(a) * 42, 1, 1, 1, 0, 0, -PI / 2 - 0.2); } ojosMalos(g, 26, 36, 30, 17); for (const s of [-1, 1]) pon(g, new THREE.ConeGeometry(9, 44, 8), hue, -20, 40, s * 34, 1, 1, 1, s * 0.5, 0, 0.6);
  },
  gusanoS(g) { const v = M(0x4fae4a, { shininess: 80, specular: 0xaaffaa }), osc = M(0x2a7a3a), hue = M(0xf4ead2); pon(g, E(28), v, 0, 0, 0, 52, 42, 54); pon(g, new THREE.TorusGeometry(48, 7, 10, 30), osc, 0, 0, 0, 1, 1, 0.9, 0, PI / 2); for (const s of [-1, 1]) pon(g, new THREE.ConeGeometry(8, 34, 7), hue, 0, 6, s * 54, 1, 1, 1, s * PI / 2); pon(g, E(12), luzM(0xb6ff5a), 0, 40, 0, 10, 6, 10); },
  capCasco(g) { capsula(g, 0x46d07a, (h) => { const b = M(0xffffff); pon(h, B(17, 4, 5.5), b); pon(h, B(5.5, 4, 17), b); }); },
  capEnergia(g) { capsula(g, 0x35b4f5, (h) => { const s = new THREE.Shape(); [[2, 11], [-7, -2], [-1, -2], [-3, -11], [7, 3], [1, 3]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const q = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); q.rotateX(-PI / 2); pon(h, q, M(0xffe14d, { emissive: 0x7a5a00 })); }); },
};
function capsula(g, c, icono) { const m = M(c, { shininess: 110, specular: 0xffffff }), met = M(0xdfe6f2, { shininess: 110 }); pon(g, C(15, 15, 26, 28), m, 0, 0, 0, 1, 1, 1, 0, 0, PI / 2); for (const s of [-1, 1]) { pon(g, E(24), met, s * 13, 0, 0, 15, 15, 15); pon(g, new THREE.TorusGeometry(15.4, 1.8, 8, 30), met, s * 13, 0, 0, 1, 1, 1, 0, PI / 2, 0); } const h = new THREE.Group(); h.position.y = 14.6; g.add(h); icono(h); }
function roca(g, sem) {
  const az = azarDe(sem * 997 + 11), q = new THREE.IcosahedronGeometry(1, 5), P = q.attributes.position, v = V(0, 0, 0), cr = Array.from({ length: 9 }, () => ({ d: V(az() - 0.5, az() - 0.5, az() - 0.5).normalize(), r: 0.16 + az() * 0.26 })), f = Array.from({ length: 6 }, () => [V(az() * 2 - 1, az() * 2 - 1, az() * 2 - 1).multiplyScalar(2.2), az() * 6]), col = []; const C1 = new THREE.Color(0x9b7d6a), C2 = new THREE.Color(0x5a4236), C3 = new THREE.Color();
  for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).normalize(); let r = 0.95, b = 0; f.forEach(([d, o], n) => { r += Math.sin(v.dot(d) * (1 + n * 0.6) + o) * 0.075 / (1 + n * 0.5); }); for (const c of cr) { const a = v.angleTo(c.d) / c.r; if (a < 1.25) { const h = a < 0.85 ? -0.11 * (1 - (a / 0.85) ** 2) : 0.035 * Math.sin((a - 0.85) / 0.4 * PI); r += h * c.r * 3; b += a < 0.8 ? 0.6 : -0.25; } } P.setXYZ(k, v.x * r, v.y * r, v.z * r); C3.copy(C1).lerp(C2, Math.max(0, Math.min(1, 0.25 + b + Math.sin(v.x * 9 + sem) * Math.sin(v.z * 11) * 0.2))); col.push(C3.r, C3.g, C3.b); }
  q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.computeVertexNormals(); g.add(new THREE.Mesh(q, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: 0x222222, flatShading: true })));
}

// ------------------------------------------------------------
//  La cámara de fotos: N casillas, una por ángulo
// ------------------------------------------------------------
const INC = 24 * PI / 180;                 // la cámara mira casi desde arriba
const fotos = new Map();
function atlas(clave, construir, { n = 1, medio, px, inc = INC, sube = 0 }) {
  if (fotos.has(clave)) return fotos.get(clave); if (!hayMunecos()) return null;
  const s = new THREE.Scene(), cols = Math.ceil(Math.sqrt(n)), filas = Math.ceil(n / cols), S = medio * 2, up = V(0, Math.sin(inc), -Math.cos(inc)), base = new THREE.Group(); construir(base);
  s.add(new THREE.HemisphereLight(0xdfe8ff, 0x453a66, 1.7)); const a = new THREE.DirectionalLight(0xfff2dd, 2.9); a.position.set(-1.1, 1.7, -0.7); const b = new THREE.DirectionalLight(0x7fa8ff, 1.5); b.position.set(1.3, 0.3, 1); s.add(a, b);
  for (let k = 0; k < n; k++) { const g = new THREE.Group(), m = k ? base.clone() : base; g.add(m); g.rotation.y = -k / n * PI * 2; g.position.set((k % cols + 0.5) * S, 0, 0).addScaledVector(up, -(Math.floor(k / cols) + 0.5) * S - sube); s.add(g); }
  const cam = new THREE.OrthographicCamera(0, cols * S, 0, -filas * S, 1, 6000); cam.position.set(0, Math.cos(inc) * 2000, Math.sin(inc) * 2000); cam.up.copy(up); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  const cv = hornear(s, cam, cols * px, filas * px); s.traverse((o) => { o.geometry?.dispose?.(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  const f = { cv, n, cols, c: cv.width / cols, medio }; fotos.set(clave, f); return f;
}
/** Pinta la foto centrada en (0,0) del contexto, mirando hacia ang. false si no hay WebGL */
function sello(ctx, f, ang = 0, e = 1, k = null) { if (!f) return false; const i = k ?? (((Math.round(ang / (PI * 2) * f.n) % f.n) + f.n) % f.n), m = f.medio * e; ctx.drawImage(f.cv, (i % f.cols) * f.c, Math.floor(i / f.cols) * f.c, f.c, f.c, -m, -m, m * 2, m * 2); return true; }

const FICHA = { nave: { n: 48, medio: 100, px: 200 }, caza: { n: 32, medio: 46, px: 104 }, kamikaze: { n: 16, medio: 42, px: 100 }, mina: { n: 1, medio: 42, px: 150 }, torreta: { n: 1, medio: 48, px: 170 }, canon: { n: 32, medio: 52, px: 110 }, jefe: { n: 1, medio: 165, px: 520, inc: 50 * PI / 180, sube: 22 }, ojo: { n: 1, medio: 165, px: 460 }, fortaleza: { n: 1, medio: 130, px: 440 }, gusanoC: { n: 32, medio: 104, px: 170 }, gusanoS: { n: 16, medio: 80, px: 130 }, capCasco: { n: 1, medio: 34, px: 130 }, capEnergia: { n: 1, medio: 34, px: 130 } };
// va fotografiando los modelos de uno en uno durante la cuenta atrás, para que no haya tirones al salir cada enemigo
let porHacer = null, turno = 0;
export function calentar() { porHacer = porHacer || [...Object.keys(FICHA).map((id) => () => atlas(id, MODELO[id], FICHA[id])), ...[0, 1, 2, 3].map((v) => () => fotoRoca(v))]; if (porHacer.length && ++turno % 4 === 0) porHacer.shift()(); }
const fotoRoca = (v) => atlas('roca' + v, (g) => roca(g, v + 1), { n: 16, medio: 1.3, px: 128 });
export const cosa = (ctx, id, ang = 0, e = 1) => sello(ctx, atlas(id, MODELO[id], FICHA[id]), ang, e);
export function asteroide(ctx, a) { const v = Math.abs(a.id ?? 0) % 4; return sello(ctx, fotoRoca(v), a.rot || 0, a.r); }

// ------------------------------------------------------------
//  Luces ya pintadas (halos, balas, agujero negro…)
// ------------------------------------------------------------
const lienzos = new Map();
function lienzo(id, w, h, f) { let c = lienzos.get(id); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); lienzos.set(id, c); } return c; }
export function halo(ctx, x, y, r, color, alfa = 1) { const c = lienzo('halo' + color, 96, 96, (q) => { const g = q.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, color); g.addColorStop(0.25, color + 'aa'); g.addColorStop(1, color + '00'); q.fillStyle = g; q.fillRect(0, 0, 96, 96); }); const a = ctx.globalAlpha; ctx.globalAlpha = a * alfa; ctx.drawImage(c, x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = a; }
export function bala(ctx, b, propia) { const c = propia ? '#9dff3a' : '#ff3d5e', r = b.r + 2; ctx.save(); ctx.globalCompositeOperation = 'lighter'; halo(ctx, b.x, b.y, r * 4.2, c, 0.8); ctx.restore(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(b.x, b.y, r * 1.1, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.6, 0, 7); ctx.fill(); }
export function agujero(ctx, z, t, radio = 0) {
  const R = radio || Math.max(70, z.r * 0.75), disco = lienzo('disco', 512, 512, (c) => { const az = azarDe(5); c.translate(256, 256); for (let k = 0; k < 900; k++) { const a = az() * 6.28, r = 70 + Math.pow(az(), 1.6) * 180, l = 0.25 + az() * 0.7, f = 1 - (r - 70) / 185; c.strokeStyle = `hsla(${f > 0.7 ? 38 : 285 - f * 60},100%,${55 + f * 35}%,${0.05 + f * 0.3})`; c.lineWidth = 1 + az() * 5 * (1.2 - f); c.beginPath(); c.arc(0, 0, r, a, a + l); c.stroke(); } });
  ctx.save(); ctx.translate(z.x, z.y); halo(ctx, 0, 0, R * 1.6, '#7a2fd0', 0.7); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.rotate(t * 1.3); ctx.drawImage(disco, -R, -R, 2 * R, 2 * R); ctx.rotate(-t * 0.5); ctx.scale(1, 0.92); ctx.globalAlpha = 0.6; ctx.drawImage(disco, -R * 1.2, -R * 1.2, 2.4 * R, 2.4 * R); ctx.restore();
  const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 0.36); g.addColorStop(0, '#000'); g.addColorStop(0.8, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 0.36, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,225,170,0.95)'; ctx.lineWidth = R * 0.022; ctx.beginPath(); ctx.arc(0, 0, R * 0.285, 0, 7); ctx.stroke(); ctx.restore();
}
export function nube(ctx, z, t, alfa = 0.9, color = '#9fb0a8') { const c = lienzo('nube' + color, 256, 256, (q) => { const az = azarDe(9); for (let k = 0; k < 40; k++) { const a = az() * 6.28, d = Math.sqrt(az()) * 66, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 22 + az() * 34, g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color + '66'); g.addColorStop(1, color + '00'); q.fillStyle = g; q.fillRect(0, 0, 256, 256); } }); ctx.save(); ctx.translate(z.x, z.y); ctx.globalAlpha *= alfa; for (const v of [0.12, -0.09]) { ctx.save(); ctx.rotate(t * v); ctx.drawImage(c, -z.r * 1.25, -z.r * 1.25, z.r * 2.5, z.r * 2.5); ctx.restore(); } ctx.restore(); }
// burbuja del escudo: hexágonos de energía
export function escudo(ctx, R, desde, hasta, t) {
  const hx = lienzo('hex', 256, 256, (c) => { c.strokeStyle = 'rgba(150,235,255,0.85)'; c.lineWidth = 2; const r = 16; for (let j = -1; j < 12; j++) for (let i = -1; i < 11; i++) { const x = i * r * 1.732 + (j % 2 ? r * 0.866 : 0), y = j * r * 1.5; c.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * 6.283 + PI / 6; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); } });
  ctx.save(); const lat = 0.75 + Math.sin(t * 18) * 0.2; ctx.beginPath(); ctx.arc(0, 0, R * 1.05, desde, hasta); ctx.arc(0, 0, R * 0.6, hasta, desde, true); ctx.closePath(); ctx.save(); ctx.clip(); const g = ctx.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.05); g.addColorStop(0, 'rgba(60,190,255,0)'); g.addColorStop(0.85, 'rgba(60,190,255,0.5)'); g.addColorStop(1, 'rgba(190,245,255,0.9)'); ctx.fillStyle = g; ctx.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2); ctx.globalAlpha = lat; ctx.drawImage(hx, -R * 1.1, -R * 1.1, R * 2.2, R * 2.2); ctx.restore();
  ctx.lineCap = 'round'; for (const [w, c2] of [[R * 0.2, 'rgba(60,190,255,0.28)'], [R * 0.09, 'rgba(110,220,255,0.75)'], [R * 0.035, '#ffffff']]) { ctx.strokeStyle = c2; ctx.lineWidth = w * (0.9 + lat * 0.15); ctx.beginPath(); ctx.arc(0, 0, R, desde, hasta); ctx.stroke(); } ctx.restore();
}

// ------------------------------------------------------------
//  El espacio: nebulosa, planetas y estrellas (en capas, a distinta velocidad)
// ------------------------------------------------------------
const PLANETAS = [
  { id: 'gigante', x: 0.8, y: 0.3, r: 150, p: 0.22, anillo: 0xd9b98a }, { id: 'tierra', x: 0.16, y: 0.78, r: 84, p: 0.32 }, { id: 'luna', x: 0.4, y: 0.12, r: 40, p: 0.4 }, { id: 'lava', x: 0.96, y: 0.95, r: 66, p: 0.36 },
];
function planeta(q) {
  return atlas('pl' + q.id, (g) => {
    const az = azarDe(q.r * 7), tex = pinta(512, 256, (c, w, h) => {
      if (q.id === 'gigante') { for (let y = 0; y < h; y++) { const f = Math.sin(y * 0.09) * 0.5 + Math.sin(y * 0.23 + 1) * 0.3; c.fillStyle = `hsl(${26 + f * 12},${52 + f * 18}%,${60 + f * 15}%)`; c.fillRect(0, y, w, 1); } c.fillStyle = 'rgba(190,70,30,0.8)'; c.beginPath(); c.ellipse(140, 160, 34, 15, 0.05, 0, 7); c.fill(); for (let k = 0; k < 90; k++) { c.fillStyle = `rgba(255,240,220,${az() * 0.2})`; c.beginPath(); c.ellipse(az() * w, az() * h, 20 + az() * 50, 1.5 + az() * 3, 0, 0, 7); c.fill(); } }
      else if (q.id === 'tierra') { c.fillStyle = '#1f6fc4'; c.fillRect(0, 0, w, h); for (let k = 0; k < 46; k++) { c.fillStyle = ['#3f9a4f', '#5fb55a', '#b9a05a'][k % 3]; const x = az() * w, y = 40 + az() * (h - 80); for (let j = 0; j < 7; j++) { c.beginPath(); c.arc(x + (az() - 0.5) * 60, y + (az() - 0.5) * 40, 5 + az() * 17, 0, 7); c.fill(); } } c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14); for (let k = 0; k < 70; k++) { c.fillStyle = `rgba(255,255,255,${0.2 + az() * 0.4})`; c.beginPath(); c.ellipse(az() * w, az() * h, 14 + az() * 34, 2 + az() * 5, 0.2, 0, 7); c.fill(); } }
      else if (q.id === 'lava') { c.fillStyle = '#2a1318'; c.fillRect(0, 0, w, h); for (let k = 0; k < 90; k++) { let x = az() * w, y = az() * h, a = az() * 6.28; c.strokeStyle = az() > 0.4 ? '#ff6a1f' : '#ffc23f'; c.lineWidth = 1 + az() * 3; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 7; j++) { a += (az() - 0.5) * 1.6; x += Math.cos(a) * 14; y += Math.sin(a) * 9; c.lineTo(x, y); } c.stroke(); } }
      else { c.fillStyle = '#b9bcc9'; c.fillRect(0, 0, w, h); for (let k = 0; k < 90; k++) { const x = az() * w, y = az() * h, r = 3 + az() * 15; c.fillStyle = `rgba(90,92,110,${0.25 + az() * 0.3})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(240,240,250,0.35)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0.5, 3.4); c.stroke(); } }
    });
    pon(g, E(56), new THREE.MeshPhongMaterial({ map: tex, shininess: 6, specular: 0x111111, emissive: q.id === 'lava' ? 0x662200 : 0x000000, emissiveMap: q.id === 'lava' ? tex : null }), 0, 0, 0, 1, 1, 1, 0.5, 1, 0.35);
    if (q.anillo) { const r = new THREE.RingGeometry(1.35, 2.1, 90, 1), an = pinta(256, 8, (c) => { for (let x = 0; x < 256; x++) { c.fillStyle = `rgba(${225 - (x % 40)},${190 - (x % 30)},150,${0.35 + 0.5 * Math.abs(Math.sin(x * 0.12) * Math.cos(x * 0.031))})`; c.fillRect(x, 0, 1, 8); } }), U = r.attributes.uv, P = r.attributes.position; for (let k = 0; k < P.count; k++) U.setXY(k, (Math.hypot(P.getX(k), P.getY(k)) - 1.35) / 0.75, 0.5); pon(g, r, new THREE.MeshBasicMaterial({ map: an, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, 1, 1, 1, -PI / 2 + 0.75, 0.42, 0); }
  }, { n: 1, medio: q.anillo ? 2.2 : 1.05, px: q.r * 3 });
}
export function espacio(ctx, centro, mapa, W, H, z, t) {
  // nebulosa: un lienzo pequeño (es borrosa) estirado
  const neb = lienzo('neb', 640, 420, (c, w, h) => { const az = azarDe(21); const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#070a24'); g.addColorStop(0.5, '#0b0820'); g.addColorStop(1, '#0a1430'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 120; k++) { const f = k / 120, x = w * (0.1 + 0.8 * f) + (az() - 0.5) * 190, y = h * (0.75 - 0.5 * f) + Math.sin(f * 7) * 50 + (az() - 0.5) * 130, r = 30 + az() * 90, q = c.createRadialGradient(x, y, 0, x, y, r), col = [[120, 40, 170], [40, 90, 190], [190, 50, 110], [30, 140, 160]][Math.floor(az() * 4)]; q.addColorStop(0, `rgba(${col},${0.05 + az() * 0.09})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(0, 0, w, h); } for (let k = 0; k < 700; k++) { c.fillStyle = `rgba(255,255,255,${az() * 0.4})`; c.fillRect(az() * w, az() * h, 0.8, 0.8); } });
  const fx = centro.x / mapa.ancho, fy = centro.y / mapa.alto, e = Math.max((W * 1.25) / 640, (H * 1.25) / 420); ctx.drawImage(neb, -(640 * e - W) * fx, -(420 * e - H) * fy, 640 * e, 420 * e);
  for (const q of PLANETAS) { const x = W / 2 + (q.x * mapa.ancho - centro.x) * z * q.p * 1.6, y = H / 2 + (q.y * mapa.alto - centro.y) * z * q.p * 1.6, r = q.r * Math.min(W, H * 1.8) / 760, m = r * (q.anillo ? 2.3 : 1.2); if (x < -m || x > W + m || y < -m || y > H + m) continue; ctx.save(); ctx.translate(x, y); halo(ctx, 0, 0, r * 1.45, q.id === 'lava' ? '#ff7a2f' : q.id === 'tierra' ? '#4fa8ff' : '#b9a7d9', 0.5); sello(ctx, planeta(q), 0, r); ctx.restore(); }
  // tres capas de estrellas
  for (let c = 0; c < 3; c++) { const p = [0.35, 0.6, 0.95][c], n = [70, 46, 22][c], L = W + 60, A = H + 60; for (let k = 0; k < n; k++) { const sx = (((k * 379.7 + c * 111 - centro.x * z * p) % L) + L) % L - 30, sy = (((k * 211.3 + c * 77 - centro.y * z * p) % A) + A) % A - 30, b = 0.55 + 0.45 * Math.sin(t * (1 + (k % 5) * 0.6) + k), r = (0.6 + c * 0.45) * (k % 7 === 0 ? 1.7 : 1); if (k % 9 === 0) halo(ctx, sx, sy, r * 7, ['#9fc4ff', '#ffd9a0', '#ffffff'][k % 3], b * 0.7); ctx.fillStyle = `rgba(255,255,255,${b})`; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill(); } }
}

// ------------------------------------------------------------
//  Las cabinas: una plancha de metal con la ventana recortada
// ------------------------------------------------------------
const METAL = {
  piloto: { a: '#39456b', b: '#161c33', luz: '#8fb4ff', neon: '#58d3ff' }, artillero: { a: '#5a4326', b: '#1f160c', luz: '#ffd79a', neon: '#ffb52e' }, escudos: { a: '#1f5274', b: '#091c2e', luz: '#a8ecff', neon: '#3fd0ff' },
  radar: { a: '#2f5a44', b: '#0c2117', luz: '#b4ffd4', neon: '#2ee68c' }, ingeniero: { a: '#5b6270', b: '#23262d', luz: '#ffffff', neon: '#ffd23f' }, villano: { a: '#5a1620', b: '#1a0408', luz: '#ff9aa8', neon: '#ff3b50' },
};
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
/** Dibuja la cabina. v = ventanas [{x, y, w, h, r}] (o {cx, cy, R} si es redonda) */
export function cabina(ctx, tipo, W, H, dpr, v, extra = null) {
  const id = ['cab', tipo, W, H, dpr, JSON.stringify(v)].join(); let c = lienzos.get(id);
  if (!c) {
    for (const k of [...lienzos.keys()]) if (k.startsWith('cab,' + tipo)) lienzos.delete(k);          // solo guardamos la última medida
    c = document.createElement('canvas'); c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr); const q = c.getContext('2d'), T = METAL[tipo], az = azarDe(tipo.length * 31 + 7); q.scale(dpr, dpr);
    const g = q.createLinearGradient(0, 0, 0, H); g.addColorStop(0, T.a); g.addColorStop(0.55, T.b); g.addColorStop(1, T.a); q.fillStyle = g; q.fillRect(0, 0, W, H);
    // cepillado, planchas y remaches
    for (let k = 0; k < 420; k++) { q.fillStyle = az() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)'; q.fillRect(az() * W, az() * H, 30 + az() * 140, 1); }
    const px = 86; for (let x = 0; x < W; x += px) for (let y = 0; y < H; y += px) { q.strokeStyle = 'rgba(0,0,0,0.35)'; q.lineWidth = 1.5; rr(q, x + 1, y + 1, px - 2, px - 2, 7); q.stroke(); q.strokeStyle = 'rgba(255,255,255,0.07)'; rr(q, x + 2.5, y + 2.5, px - 3, px - 3, 7); q.stroke(); for (const [i, j] of [[9, 9], [px - 9, 9], [9, px - 9], [px - 9, px - 9]]) { q.fillStyle = 'rgba(0,0,0,0.5)'; q.beginPath(); q.arc(x + i, y + j + 0.8, 2.6, 0, 7); q.fill(); q.fillStyle = 'rgba(255,255,255,0.22)'; q.beginPath(); q.arc(x + i - 0.5, y + j - 0.4, 1.7, 0, 7); q.fill(); } }
    if (extra) extra(q, T, az);
    // las ventanas: recorte, bisel, junta de goma y luz de neón
    const forma = (o, m) => { q.beginPath(); if (o.R) q.arc(o.cx, o.cy, o.R + m, 0, 7); else q.roundRect(o.x - m, o.y - m, o.w + 2 * m, o.h + 2 * m, Math.max(2, (o.r ?? 14) + m)); };
    for (const o of v) { q.save(); q.shadowColor = 'rgba(0,0,0,0.8)'; q.shadowBlur = 16 * dpr; forma(o, 9); q.fillStyle = '#0b0c14'; q.fill(); q.restore(); const b = q.createLinearGradient(0, (o.y ?? o.cy - o.R) - 9, 0, (o.y ?? o.cy - o.R) + (o.h ?? 2 * o.R) + 9); b.addColorStop(0, T.luz); b.addColorStop(0.18, T.a); b.addColorStop(0.8, T.b); b.addColorStop(1, T.luz + '88'); q.strokeStyle = b; q.lineWidth = 6; forma(o, 7); q.stroke(); q.strokeStyle = '#05060c'; q.lineWidth = 4; forma(o, 2); q.stroke(); q.save(); q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; forma(o, 0); q.fill(); q.restore(); q.save(); q.shadowColor = T.neon; q.shadowBlur = 9 * dpr; q.strokeStyle = T.neon; q.lineWidth = 1.6; forma(o, 0.6); q.stroke(); q.restore(); }
    lienzos.set(id, c);
  }
  ctx.drawImage(c, 0, 0, W, H);
}
/** Cristal: reflejo en diagonal, líneas de pantalla y sombra en los bordes */
export function cristal(ctx, o, lineas = 0) {
  ctx.save(); ctx.beginPath(); if (o.R) ctx.arc(o.cx, o.cy, o.R, 0, 7); else ctx.roundRect(o.x, o.y, o.w, o.h, o.r ?? 14); ctx.clip(); const x = o.x ?? o.cx - o.R, y = o.y ?? o.cy - o.R, w = o.w ?? 2 * o.R, h = o.h ?? 2 * o.R;
  if (lineas) { ctx.fillStyle = `rgba(0,0,0,${lineas})`; for (let k = 0; k < h; k += 3) ctx.fillRect(x, y + k, w, 1); }
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.45, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.56); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.beginPath(); ctx.moveTo(x + w * 0.05, y); ctx.lineTo(x + w * 0.27, y); ctx.lineTo(x + w * 0.05, y + h); ctx.lineTo(x - w * 0.17, y + h); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + w * 0.31, y); ctx.lineTo(x + w * 0.35, y); ctx.lineTo(x + w * 0.13, y + h); ctx.lineTo(x + w * 0.09, y + h); ctx.fill(); ctx.restore();
}
// piezas sueltas de los paneles
export function piloto(ctx, x, y, r, color, on = true) { if (on) halo(ctx, x, y, r * 3, color, 0.7); ctx.fillStyle = on ? color : '#2a2d38'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = r * 0.3; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, 7); ctx.fill(); }
export function tubo(ctx, x, y, w, h, f, color, vertical = false) { const r = Math.min(w, h) / 2; ctx.fillStyle = '#07080e'; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, r + 2); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x, y, w, h); f = Math.max(0, Math.min(1, f)); ctx.fillStyle = color; if (vertical) ctx.fillRect(x, y + h * (1 - f), w, h * f); else ctx.fillRect(x, y, w * f, h); ctx.fillStyle = 'rgba(255,255,255,0.35)'; if (vertical) ctx.fillRect(x + w * 0.18, y, w * 0.16, h); else ctx.fillRect(x, y + h * 0.16, w, h * 0.2); ctx.fillStyle = 'rgba(0,0,0,0.22)'; if (vertical) ctx.fillRect(x + w * 0.7, y, w * 0.3, h); else ctx.fillRect(x, y + h * 0.68, w, h * 0.32); ctx.restore(); }
