// ============================================================
//  objetos3d.js — Los objetos del BATTLE ROYALE en 3D
// ------------------------------------------------------------
//    · modeloObjeto(id): lo que se lleva en la mano o está en el suelo
//      (curas, granadas, objetos raros…). Mira hacia +x, mide ~0,25 m
//    · cofres (normal, dorado y caja del cielo) con la tapa que se abre
//    · trampas puestas, propulsor en la espalda, gallina, burbuja…
//    · iconos(): una foto de cada cosa para los botones del inventario
//  Todo está hecho a mano con formas sencillas: no hay archivos 3D.
// ============================================================
import * as M from './motor3d.js';
import { RAREZAS } from './compartido/royale.mjs';

const { THREE } = M, PI = Math.PI;
const L = (color, mas = {}) => new THREE.MeshLambertMaterial({ color, ...mas }), P = (color, mas = {}) => new THREE.MeshPhongMaterial({ color, shininess: 90, specular: 0xffffff, ...mas }), B = (color, mas = {}) => new THREE.MeshBasicMaterial({ color, ...mas });
const caja = (w, h, d) => new THREE.BoxGeometry(w, h, d), cil = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s), esf = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), toro = (r, t, s = 18) => new THREE.TorusGeometry(r, t, 6, s), cono = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);
function grupo() { const g = new THREE.Group(); g.pon = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); g.add(o); return o; }; return g; }

const HACER = {
  // ---------- curas ----------
  hierbas(g) { const v = [L(0x4fae4a), L(0x7ccf5a), L(0x35853a)]; for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.03 + (k % 3) * 0.022; g.pon(esf(0.05, 7, 5), v[k % 3], Math.cos(a) * r, 0.05 + (k % 4) * 0.03, Math.sin(a) * r, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5, [0.5, 1.7, 0.18]); } g.pon(cil(0.022, 0.03, 0.12, 8), L(0x5b8f3a), 0, -0.05, 0); g.pon(toro(0.03, 0.009), L(0xe9d8a6), 0, -0.03, 0, PI / 2); for (let k = 0; k < 3; k++) g.pon(esf(0.016, 8, 6), L([0xff6b8a, 0xffffff, 0xffd23f][k]), Math.cos(k * 2) * 0.07, 0.14, Math.sin(k * 2) * 0.07); },
  vendas(g) { g.pon(cil(0.085, 0.085, 0.11, 20), L(0xfdf7ea), 0, 0, 0, PI / 2); for (const r of [0.066, 0.046, 0.026]) for (const s of [-1, 1]) g.pon(toro(r, 0.004, 20), L(0xd9cdb4), 0, 0, s * 0.056); g.pon(caja(0.14, 0.012, 0.108), L(0xf4ecd8), 0.07, -0.082, 0, 0, 0, -0.12); g.pon(caja(0.075, 0.024, 0.004), B(0xff3b5c), 0, 0, 0.0585); g.pon(caja(0.024, 0.075, 0.004), B(0xff3b5c), 0, 0, 0.0585); },
  botiquin(g) { g.pon(caja(0.3, 0.2, 0.12), L(0xf23d4f), 0, 0, 0); g.pon(caja(0.31, 0.02, 0.126), L(0xb3202f), 0, 0.03, 0); for (const s of [-1, 1]) { g.pon(cil(0.07, 0.07, 0.006, 22), B(0xffffff), 0, -0.012, s * 0.061, PI / 2); g.pon(caja(0.09, 0.028, 0.005), B(0xf23d4f), 0, -0.012, s * 0.066); g.pon(caja(0.028, 0.09, 0.005), B(0xf23d4f), 0, -0.012, s * 0.066); } g.pon(toro(0.045, 0.01), L(0x3a3f4a), 0, 0.11, 0); for (const s of [-1, 1]) g.pon(caja(0.03, 0.035, 0.13), P(0xe6e9ee), s * 0.1, 0.035, 0); g.userData.agarre = [0, 0.13, 0]; },
  pocima(g) { g.pon(cil(0.052, 0.052, 0.2, 18), P(0x2f8bff), 0, 0, 0); g.pon(cil(0.053, 0.053, 0.07, 18), P(0xffffff), 0, 0.005, 0); for (const y of [-0.1, 0.1]) g.pon(cil(0.045, 0.052, 0.014, 18), P(0xd5dbe3), 0, y, 0, y < 0 ? PI : 0); g.pon(cil(0.006, 0.006, 0.12, 6), L(0xff5a8a), 0.02, 0.15, 0, 0, 0, -0.3); const e = new THREE.Shape(); [[0, 0.03], [0.026, 0.02], [0.022, -0.012], [0, -0.032], [-0.022, -0.012], [-0.026, 0.02]].forEach(([a, b], k) => e[k ? 'lineTo' : 'moveTo'](a, b)); g.pon(new THREE.ShapeGeometry(e), B(0x2f8bff, { side: THREE.DoubleSide }), 0, 0.005, 0.0545); g.pon(new THREE.ShapeGeometry(e), B(0x2f8bff, { side: THREE.DoubleSide }), 0, 0.005, -0.0545); },
  // ---------- granadas ----------
  granada(g) { g.pon(esf(0.075, 16, 12), P(0x4c6b34, { shininess: 30 }), 0, 0, 0, 0, 0, 0, [1, 1.18, 1]); for (let k = -1; k < 2; k++) g.pon(toro(0.074 * Math.cos(k * 0.6), 0.005), L(0x36501f), 0, k * 0.036, 0, PI / 2); for (let k = 0; k < 4; k++) g.pon(toro(0.077, 0.005), L(0x36501f), 0, 0, 0, 0, k * PI / 4, 0, [1, 1.18, 1]); g.pon(cil(0.024, 0.03, 0.05, 10), P(0x9aa4b2), 0, 0.1, 0); g.pon(caja(0.035, 0.012, 0.022), P(0xc9d1da), 0.02, 0.13, 0); g.pon(caja(0.012, 0.13, 0.02), P(0xc9d1da), 0.075, 0.07, 0, 0, 0, 0.25); g.pon(toro(0.026, 0.005), P(0xffd23f), -0.045, 0.12, 0, 0, 0.6); },
  humo(g) { g.pon(cil(0.048, 0.048, 0.19, 16), P(0x8d97a3), 0, 0, 0); g.pon(cil(0.05, 0.05, 0.05, 16), L(0xf3f5f7), 0, 0.02, 0); g.pon(cil(0.03, 0.045, 0.03, 12), P(0x4a525d), 0, 0.11, 0); g.pon(caja(0.012, 0.13, 0.02), P(0xc9d1da), 0.055, 0.06, 0, 0, 0, 0.12); g.pon(toro(0.022, 0.005), P(0xffd23f), -0.035, 0.12, 0); },
  molotov(g) { g.pon(cil(0.05, 0.055, 0.15, 14), P(0xd07a1e, { transparent: true, opacity: 0.88 }), 0, -0.02, 0); g.pon(cil(0.02, 0.05, 0.05, 14), P(0x7fb08a, { transparent: true, opacity: 0.8 }), 0, 0.08, 0); g.pon(cil(0.018, 0.02, 0.06, 12), P(0x7fb08a, { transparent: true, opacity: 0.8 }), 0, 0.13, 0); g.pon(caja(0.03, 0.09, 0.03), L(0xf3ead6), 0.01, 0.18, 0, 0.2, 0, -0.3); g.pon(cono(0.03, 0.09, 8), B(0xffa62b), 0.025, 0.25, 0); g.pon(cono(0.017, 0.06, 8), B(0xfff1a8), 0.025, 0.24, 0); },
  hielo(g) { const m = P(0x9fe8ff, { transparent: true, opacity: 0.9, emissive: 0x1a5f88, flatShading: true }); g.pon(new THREE.IcosahedronGeometry(0.075, 0), m, 0, 0, 0); for (let k = 0; k < 8; k++) { const a = k * 2.4, b = Math.asin(1 - (k + 0.5) / 4); g.pon(cono(0.018, 0.075, 5), m, Math.cos(a) * Math.cos(b) * 0.085, Math.sin(b) * 0.085, Math.sin(a) * Math.cos(b) * 0.085, 0, -a, b - PI / 2); } g.pon(toro(0.079, 0.007), P(0x5d6b7a), 0, 0, 0, PI / 2); },
  cegadora(g) { g.pon(cil(0.045, 0.045, 0.17, 6), P(0x2a2f38), 0, 0, 0); for (const y of [-0.05, 0, 0.05]) g.pon(cil(0.047, 0.047, 0.014, 6), B(0xfff3a0), 0, y, 0); g.pon(cil(0.03, 0.045, 0.025, 6), P(0x7d8894), 0, 0.1, 0); g.pon(caja(0.012, 0.13, 0.02), P(0xc9d1da), 0.055, 0.055, 0, 0, 0, 0.12); g.pon(toro(0.022, 0.005), P(0xffd23f), -0.035, 0.115, 0); },
  // ---------- trampas (en la mano, en pequeño) ----------
  cepo(g) { const t = modeloTrampa('cepo'); t.scale.setScalar(0.34); g.add(t); },
  mina(g) { const t = modeloTrampa('mina'); t.scale.setScalar(0.42); g.add(t); },
  muelle(g) { const t = modeloTrampa('muelle'); t.scale.setScalar(0.27); g.add(t); },
  falso(g) { const c = modeloCofre(0); c.scale.setScalar(0.24); c.position.y = -0.06; g.add(c); g.pon(cil(0.004, 0.004, 0.08, 5), L(0x333333), 0, 0.17, 0, 0, 0, 0.3); g.pon(esf(0.02, 8, 6), B(0xffa62b), -0.012, 0.215, 0); },
  // ---------- objetos raros ----------
  jetpack(g) { const j = modeloPropulsor(); j.scale.setScalar(0.5); j.rotation.y = PI; g.add(j); },
  gancho(g) { g.pon(caja(0.2, 0.07, 0.05), P(0x4a5568), 0, 0.01, 0); g.pon(caja(0.04, 0.12, 0.04), L(0x1f2430), -0.05, -0.07, 0, 0, 0, -0.2); g.pon(cil(0.05, 0.05, 0.06, 16), P(0xffb52e), -0.02, 0.055, 0, PI / 2); g.pon(cil(0.02, 0.02, 0.12, 10), P(0x9aa4b2), 0.14, 0.02, 0, 0, 0, PI / 2); for (let k = 0; k < 3; k++) { const a = k * 2.094; g.pon(cil(0.008, 0.008, 0.08, 6), P(0xe6e9ee), 0.2, 0.02 + Math.sin(a) * 0.03, Math.cos(a) * 0.03, Math.cos(a) * 0.7, 0, -PI / 2 + Math.sin(a) * 0.7); g.pon(cono(0.013, 0.05, 6), P(0xe6e9ee), 0.215, 0.02 + Math.sin(a) * 0.066, Math.cos(a) * 0.066, 0, 0, PI / 2 + 0.3); } },
  capa(g) { const m = P(0x7a5cff, { side: THREE.DoubleSide, emissive: 0x24107a, transparent: true, opacity: 0.86 }), geo = new THREE.PlaneGeometry(0.26, 0.3, 8, 6), q = geo.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, Math.sin(q.getX(k) * 34) * 0.02 * (0.6 - q.getY(k) * 2)); geo.computeVertexNormals(); g.pon(geo, m, 0, -0.03, 0, 0, PI / 4); g.pon(toro(0.035, 0.008), P(0xffd23f), 0, 0.12, 0, 0, PI / 2); for (const [y, z] of [[0, -0.07], [-0.08, 0.05], [0.05, 0.08], [-0.12, -0.05]]) g.pon(new THREE.OctahedronGeometry(0.014, 0), B(0xfff1a8), 0.03, y, z); },
  burbuja(g) { g.pon(cil(0.075, 0.09, 0.05, 18), P(0x4a5568), 0, -0.09, 0); g.pon(cil(0.06, 0.06, 0.014, 18), B(0x7ae7ff), 0, -0.06, 0); g.pon(esf(0.095, 20, 14), P(0x8ff0ff, { transparent: true, opacity: 0.42, emissive: 0x0a4a6a }), 0, 0.03, 0); g.pon(esf(0.022, 10, 8), B(0xffffff, { transparent: true, opacity: 0.85 }), 0.035, 0.075, 0.05); },
  meteoros(g) { g.pon(new THREE.IcosahedronGeometry(0.085, 1), L(0x4b3a36, { flatShading: true }), 0, 0, 0); for (let k = 0; k < 8; k++) { const a = k * 2.4, b = Math.asin(1 - (k + 0.5) / 4); g.pon(new THREE.IcosahedronGeometry(0.02 + (k % 3) * 0.007, 0), B(k % 2 ? 0xff7a1a : 0xffc23f), Math.cos(a) * Math.cos(b) * 0.074, Math.sin(b) * 0.074, Math.sin(a) * Math.cos(b) * 0.074); } g.pon(cono(0.06, 0.18, 9), B(0xff8a2b, { transparent: true, opacity: 0.8 }), -0.08, 0.1, 0, 0, 0, 0.75); g.pon(cono(0.035, 0.13, 9), B(0xffe27a, { transparent: true, opacity: 0.9 }), -0.07, 0.085, 0, 0, 0, 0.75); },
  varita(g) { g.pon(cil(0.011, 0.015, 0.3, 8), L(0x7a4a2a), 0.05, 0.02, 0, 0, 0, -PI / 2 + 0.35); g.pon(cil(0.017, 0.017, 0.05, 8), P(0xffd23f), -0.06, -0.02, 0, 0, 0, -PI / 2 + 0.35); const c = grupo(); c.pon(esf(0.045, 12, 9), L(0xffffff), 0, 0, 0); c.pon(cono(0.014, 0.035, 6), L(0xffa62b), 0.05, -0.004, 0, 0, 0, -PI / 2); for (const s of [-1, 1]) c.pon(esf(0.008, 6, 5), B(0x1b1b2f), 0.034, 0.012, s * 0.022); for (let k = 0; k < 3; k++) c.pon(esf(0.014, 7, 6), L(0xf23d4f), -0.012 + k * 0.014, 0.046 + (k === 1 ? 0.008 : 0), 0); c.pon(esf(0.009, 6, 5), L(0xf23d4f), 0.045, -0.028, 0); c.position.set(0.2, 0.08, 0); g.add(c); },
  botas(g) { for (const s of [-1, 1]) { g.pon(caja(0.17, 0.05, 0.07), L(0xff5a2b), 0.02, -0.06, s * 0.055); g.pon(cil(0.036, 0.04, 0.12, 10), L(0xff5a2b), -0.035, 0.02, s * 0.055); g.pon(cil(0.041, 0.041, 0.02, 10), L(0xfff3da), -0.035, 0.08, s * 0.055); for (let k = 0; k < 3; k++) g.pon(toro(0.026, 0.006, 12), P(0xd5dbe3), -0.02 + (k % 2) * 0.004, -0.1 - k * 0.017, s * 0.055, PI / 2 + 0.2); g.pon(caja(0.05, 0.012, 0.074), L(0xffffff), 0.05, -0.032, s * 0.055); } },
  dron(g) { g.pon(caja(0.12, 0.045, 0.09), P(0x2f3642), 0, 0, 0); g.pon(esf(0.022, 10, 8), B(0xff3b5c), 0.062, -0.005, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.pon(caja(0.12, 0.012, 0.016), P(0x6b7585), sx * 0.075, 0.012, sz * 0.065, 0, -sx * sz * 0.7); g.pon(cil(0.012, 0.012, 0.03, 8), P(0x9aa4b2), sx * 0.12, 0.025, sz * 0.1); g.pon(cil(0.055, 0.055, 0.004, 16), B(0x9fe8ff, { transparent: true, opacity: 0.45 }), sx * 0.12, 0.043, sz * 0.1); } },
  piedra(g) { const m = P(0x5dffb0, { emissive: 0x0f7a4a, flatShading: true, transparent: true, opacity: 0.95 }); g.pon(new THREE.OctahedronGeometry(0.085, 0), m, 0, 0, 0, 0, 0.3, 0, [0.8, 1.5, 0.8]); for (let k = 0; k < 4; k++) g.pon(new THREE.OctahedronGeometry(0.035, 0), m, Math.cos(k * 1.57 + 0.4) * 0.075, -0.075, Math.sin(k * 1.57 + 0.4) * 0.075, Math.sin(k * 1.57) * 0.4, 0, -Math.cos(k * 1.57) * 0.4, [0.8, 1.6, 0.8]); g.pon(cil(0.075, 0.09, 0.035, 10), L(0x6b7585), 0, -0.125, 0); },
  mun(g) { g.pon(caja(0.3, 0.17, 0.19), L(0x5f7a3c), 0, 0, 0); g.pon(caja(0.31, 0.03, 0.2), L(0x47602b), 0, 0.09, 0); g.pon(caja(0.1, 0.05, 0.196), L(0xffd23f), 0, 0.0, 0); g.pon(toro(0.04, 0.008), L(0x2a2f38), 0, 0.12, 0); for (let k = 0; k < 4; k++) g.pon(cil(0.012, 0.012, 0.09, 8), P(0xe0a93a), -0.11 + k * 0.073, 0.14, 0.05); },
};

const _hechos = new Map();      // cada modelo se hace una vez y luego se copia (comparten geometría y material)
export function modeloObjeto(id) {
  if (!_hechos.has(id)) { const g = grupo(), f = HACER[id] || HACER.mun; f(g); const a = g.userData.agarre; M.fusionar(g); g.userData = a ? { agarre: a } : {}; _hechos.set(id, g); }
  const o = _hechos.get(id), c = new THREE.Group(); for (const h of o.children) if (h.isMesh) c.add(new THREE.Mesh(h.geometry, h.material.clone())); c.userData = { ...o.userData }; return c;
}

// lo mismo, pero para el suelo: una sola pieza pintada (también las armas), que se comparte entre todas
const _suelo = new Map();
export function modeloSuelo(id, arma = false, eq = 'azul') { const k = arma ? `${id}|${eq}` : id; if (!_suelo.has(k)) _suelo.set(k, M.pintada(arma ? M.modeloArma(id, eq) : modeloObjeto(id))); return _suelo.get(k)(); }

// ------------------------------------------------------------
//  Cofres: 0 normal (madera), 1 dorado, 2 caja del cielo, 3 = igual que el 0 (cofre bomba)
//  La tapa es un grupo aparte (userData.tapa) que gira por la bisagra de atrás. Mira hacia +x
// ------------------------------------------------------------
const _cofres = {};
export function modeloCofre(c) {
  const t = c === 3 ? 0 : c; if (!_cofres[t]) {
    const b = grupo(), a = grupo();
    if (t === 2) {
      const v = L(0x3f7f5a), n = L(0xffa62b), f = P(0x39424f); b.pon(caja(0.86, 0.5, 1.2), v, 0, 0.27, 0); for (const s of [-1, 1]) { b.pon(caja(0.9, 0.52, 0.08), f, 0, 0.27, s * 0.42); b.pon(caja(0.3, 0.3, 0.02), n, 0, 0.27, s * 0.61); } b.pon(caja(0.02, 0.24, 0.5), n, 0.44, 0.27, 0); b.pon(caja(0.84, 0.02, 1.16), B(0x1b1b2f), 0, 0.515, 0);
      a.pon(caja(0.9, 0.16, 1.24), v, 0.43, 0.08, 0); for (const s of [-1, 1]) a.pon(caja(0.93, 0.18, 0.08), f, 0.43, 0.08, s * 0.42); a.pon(caja(0.08, 0.12, 0.2), P(0xd5dbe3), 0.9, 0.02, 0);
    } else {
      const m = t ? P(0xffc23f, { emissive: 0x5a3400, shininess: 120 }) : L(0xa8672f), m2 = t ? L(0xc7541f) : L(0x8a5226), f = t ? P(0xfff0b0, { emissive: 0x4a3000 }) : P(0xd9b13b, { shininess: 60 });
      b.pon(caja(0.6, 0.4, 0.92), m, 0, 0.21, 0); for (const y of [0.09, 0.22, 0.34]) b.pon(caja(0.61, 0.012, 0.93), m2, 0, y, 0); for (const s of [-1, 0, 1]) b.pon(caja(0.63, 0.42, 0.075), f, 0, 0.21, s * 0.41); b.pon(caja(0.62, 0.045, 0.94), f, 0, 0.022, 0); b.pon(caja(0.56, 0.02, 0.88), B(t ? 0xfff1a8 : 0x3a1d0a), 0, 0.412, 0);
      // tapa curva
      const media = (r, l) => new THREE.CylinderGeometry(r, r, l, 18, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2); a.pon(media(0.3, 0.92), m, 0.3, 0, 0, 0, 0, 0, [1, 0.8, 1]); for (const s of [-1, 0, 1]) a.pon(media(0.315, 0.075), f, 0.3, 0, s * 0.41, 0, 0, 0, [1, 0.8, 1]);
      a.pon(caja(0.57, 0.02, 0.9), B(t ? 0x9a5f10 : 0x4a2810), 0.3, 0.0, 0);
      a.pon(caja(0.05, 0.13, 0.14), P(0xe9edf2), 0.62, -0.02, 0); a.pon(cil(0.02, 0.02, 0.02, 10), B(0x1b1b2f), 0.65, -0.03, 0, 0, 0, PI / 2); if (t) for (let k = 0; k < 5; k++) a.pon(new THREE.OctahedronGeometry(0.035, 0), P([0xff3b5c, 0x4cc9f0, 0x5bd66b, 0xb264ff, 0xff3b5c][k], { flatShading: true }), 0.3, 0.255, (k - 2) * 0.13);
    }
    const br = t === 1 ? 110 : 45; _cofres[t] = { b: M.pintada(b, br), a: M.pintada(a, br), bis: t === 2 ? [-0.43, 0.52] : [-0.3, 0.42] };
  }
  const q = _cofres[t], g = new THREE.Group(), base = q.b(), tapa = q.a(); tapa.position.set(q.bis[0], q.bis[1], 0); g.add(base, tapa); g.userData = { tapa, abre: 0 }; return g;
}
// ------------------------------------------------------------
//  Trampas puestas en el suelo (a tamaño real)
// ------------------------------------------------------------
export function modeloTrampa(tipo) {
  const g = grupo();
  if (tipo === 'cepo') { const m = P(0x8d97a3), d = P(0xd5dbe3); g.pon(cil(0.16, 0.16, 0.03, 14), P(0x5d6773), 0, 0.03, 0); for (const s of [-1, 1]) { const q = g.pon(new THREE.TorusGeometry(0.36, 0.022, 6, 16, PI), m, 0, 0.05, 0, PI / 2 * s, 0, 0); q.rotation.x = s * (PI / 2 - 0.35); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * PI, c = Math.cos(a) * 0.36, r = Math.sin(a) * 0.36, i = 0.35; g.pon(cono(0.026, 0.12, 5), d, c, 0.05 + r * Math.sin(i) + 0.05, s * r * Math.cos(i), -s * 0.35); } } g.pon(caja(0.8, 0.02, 0.05), m, 0, 0.03, 0); }
  else if (tipo === 'mina') { g.pon(cil(0.24, 0.29, 0.09, 18), P(0x4f5a3c, { shininess: 30 }), 0, 0.045, 0); g.pon(cil(0.13, 0.14, 0.03, 16), P(0x2f3642), 0, 0.1, 0); const l = g.pon(esf(0.04, 10, 8), B(0xff3030), 0, 0.12, 0); for (let k = 0; k < 6; k++) g.pon(cil(0.02, 0.02, 0.05, 8), P(0x9aa4b2), Math.cos(k * 1.047) * 0.2, 0.1, Math.sin(k * 1.047) * 0.2); void l; }
  else { g.pon(cil(0.5, 0.52, 0.06, 26), P(0x39424f), 0, 0.03, 0); g.pon(cil(0.42, 0.42, 0.02, 26), B(0x5bf08a), 0, 0.14, 0); g.pon(cil(0.27, 0.27, 0.022, 22), B(0xffffff), 0, 0.142, 0); g.pon(cil(0.14, 0.14, 0.024, 18), B(0x5bf08a), 0, 0.144, 0); for (let k = 0; k < 3; k++) g.pon(toro(0.3, 0.016, 20), P(0xd5dbe3), 0, 0.07 + k * 0.025, 0, PI / 2); }
  return M.fusionar(g);
}

// el propulsor de la espalda (con sus llamas en userData.llamas). Mira hacia +x, como el muñeco
export function modeloPropulsor() {
  const g = grupo(), m = P(0xe9edf2), n = P(0xff5a2b), o = P(0x39424f); for (const s of [-1, 1]) { g.pon(cil(0.085, 0.085, 0.38, 16), m, 0, 0, s * 0.11); g.pon(esf(0.085, 14, 8), n, 0, 0.19, s * 0.11); g.pon(cil(0.05, 0.085, 0.07, 14), o, 0, -0.22, s * 0.11); g.pon(cil(0.087, 0.087, 0.05, 16), n, 0, 0.02, s * 0.11); } g.pon(caja(0.07, 0.24, 0.12), o, 0.03, 0, 0); g.pon(caja(0.02, 0.05, 0.05), B(0x7ae582), -0.09, 0.1, 0); M.fusionar(g);
  const l = [-1, 1].map((s) => { const q = new THREE.Mesh(cono(0.055, 0.42, 9), B(0xffa62b, { transparent: true, opacity: 0.85, depthWrite: false })), w = new THREE.Mesh(cono(0.03, 0.28, 8), B(0xfff3b0)); q.rotation.x = PI; w.rotation.x = 0; w.position.y = -0.06; q.add(w); q.position.set(0, -0.44, s * 0.11); q.visible = false; g.add(q); return q; }); g.userData = { llamas: l }; return g;
}

// la gallina en la que te convierte la varita (mide medio metro; userData.patas y alas se mueven)
export function modeloGallina(color = 0xffffff) {
  const g = new THREE.Group(), c = grupo(), m = L(0xffffff), na = L(0xffa62b), ro = L(0xf23d4f), cc = L(color); c.pon(esf(0.25, 16, 12), m, 0, 0.42, 0, 0, 0, 0.15, [1.2, 0.95, 0.95]); c.pon(cil(0.09, 0.14, 0.26, 12), m, 0.22, 0.6, 0, 0, 0, -0.35); c.pon(esf(0.115, 14, 10), m, 0.29, 0.76, 0); c.pon(cono(0.045, 0.12, 8), na, 0.43, 0.74, 0, 0, 0, -PI / 2);
  for (const s of [-1, 1]) { c.pon(esf(0.02, 8, 6), B(0x1b1b2f), 0.375, 0.79, s * 0.055); c.pon(esf(0.03, 8, 6), ro, 0.385, 0.67, s * 0.02, 0, 0, 0, [0.8, 1.3, 0.7]); } for (let k = 0; k < 4; k++) c.pon(esf(0.042, 8, 6), ro, 0.22 + k * 0.045, 0.875 + Math.sin(k) * 0.015, 0, 0, 0, 0, [0.8, 1.2, 0.5]); for (let k = 0; k < 5; k++) c.pon(esf(0.12, 9, 7), k % 2 ? cc : m, -0.32, 0.56 + (k - 2) * 0.025, (k - 2) * 0.06, 0, 0, 0.9, [0.45, 1.35, 0.3]); c.pon(toro(0.125, 0.022, 16), cc, 0.23, 0.58, 0, PI / 2 - 0.0, 0.35); M.fusionar(c); g.add(c);
  const alas = [-1, 1].map((s) => { const a = new THREE.Mesh(esf(0.17, 10, 8), m); a.scale.set(1.1, 0.75, 0.25); a.position.set(-0.04, 0.46, s * 0.24); g.add(a); return a; }), patas = [-1, 1].map((s) => { const p = grupo(); p.position.set(0, 0.24, s * 0.09); p.pon(cil(0.016, 0.016, 0.22, 6), na, 0, -0.11, 0); for (const a of [-0.5, 0, 0.5]) p.pon(caja(0.11, 0.014, 0.022), na, 0.045, -0.225, Math.sin(a) * 0.05, 0, -a); M.fusionar(p); g.add(p); return p; }); g.userData = { alas, patas, cuerpo: c }; return g;
}

// caja del cielo con su paracaídas (cuelga por encima)
export function modeloCajaCielo() {
  const g = new THREE.Group(), c = modeloCofre(2), t = new THREE.Group(); g.add(c, t); const n = 12, R = 2.3; for (let k = 0; k < n; k++) { const o = new THREE.Mesh(new THREE.SphereGeometry(R, 2, 7, k / n * PI * 2, PI * 2 / n, 0, 1.25), L(k % 2 ? 0xffffff : 0xff5a2b, { side: THREE.DoubleSide })); o.position.y = 2.6; t.add(o); }
  const pt = []; for (let k = 0; k < n; k++) { const a = k / n * PI * 2; pt.push(new THREE.Vector3(Math.cos(a) * 0.3, 0.7, Math.sin(a) * 0.4), new THREE.Vector3(Math.cos(a) * R * Math.sin(1.25), 2.6 + R * Math.cos(1.25), Math.sin(a) * R * Math.sin(1.25))); } t.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pt), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }))); g.userData = { tela: t, cofre: c }; return g;
}

// ------------------------------------------------------------
//  Fotos para el inventario: se dibuja cada cosa una vez con la misma
//  tarjeta gráfica del juego y se guarda como imagen
// ------------------------------------------------------------
const _iconos = new Map();
export function icono(E, id, tono = 'azul') {
  const clave = id === 'cuchillo' ? id + tono : id; if (_iconos.has(clave)) return _iconos.get(clave);
  const W = 176, H = 112, r = E.renderer, objetivo = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace }), sc = new THREE.Scene(), arma = ['cuchillo', 'rifle', 'subfusil', 'escopeta', 'pistolas', 'arco', 'ballesta', 'sniper', 'minigun'].includes(id), g = arma ? M.modeloArma(id, tono) : modeloObjeto(id);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 2.6)); const s = new THREE.DirectionalLight(0xffffff, 2.4); s.position.set(-1, 2, 3); sc.add(s); const v = new THREE.Group(); v.add(g); sc.add(v); if (id === 'arco') { g.rotation.z = 0.5; } if (id === 'cuchillo') g.rotation.z = 0.55; if (!arma) v.rotation.set(0.25, -0.5, 0); else if (id !== 'arco') v.rotation.set(0.1, -0.15, 0);
  v.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(v), c = bb.getCenter(new THREE.Vector3()), t = bb.getSize(new THREE.Vector3()), q = Math.max(t.x / W, t.y / H) * 0.56, cam = new THREE.OrthographicCamera(-W * q, W * q, H * q, -H * q, 0.01, 20); cam.position.set(c.x, c.y, c.z + 6);
  const antes = r.getRenderTarget(), col = new THREE.Color(), alfa = r.getClearAlpha(); r.getClearColor(col); const som = r.shadowMap.needsUpdate; r.setRenderTarget(objetivo); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam); const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(objetivo, 0, 0, W, H, px); r.setRenderTarget(antes); r.setClearColor(col, alfa); r.shadowMap.needsUpdate = som; objetivo.dispose();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose?.(); } });
  const url = cv.toDataURL(); _iconos.set(clave, url); return url;
}
export const colorRareza = (rz) => RAREZAS[Math.max(0, rz)].color;
