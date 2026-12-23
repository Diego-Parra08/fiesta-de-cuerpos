// ============================================================
//  vehiculos3d.js — Los 11 vehículos de las carreras en 3D, con el
//  personaje que cada uno ha elegido en el vestíbulo conduciendo.
//  Medidas en metros; miran hacia +x. Cada vehículo dice cómo va
//  montado el piloto (sentado, de pie, tumbado…) y qué se mueve.
// ============================================================
import * as M from './motor3d.js';
import { mano, pie, expresion } from './avatar3d-gestos.js';
const THREE = M.THREE, V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;

const G = new Map(), geo = (k, f) => { if (!G.has(k)) G.set(k, f()); return G.get(k); };
const caja = () => geo('caja', () => new THREE.BoxGeometry(1, 1, 1)), cil = (n = 16) => geo('cil' + n, () => new THREE.CylinderGeometry(1, 1, 1, n)), bola = () => geo('bola', () => new THREE.SphereGeometry(1, 16, 11));
const toro = (g) => geo('toro' + g, () => new THREE.TorusGeometry(1, g, 8, 22));
// caja con las esquinas redondeadas (silueta redonda vista desde arriba, extruida hacia arriba)
const blanda = (r = 0.25) => geo('bl' + r, () => { const s = new THREE.Shape(), a = 0.5; s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a); return new THREE.ExtrudeGeometry(s, { depth: 0.84, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelOffset: -0.06, bevelSegments: 2, curveSegments: 5 }).rotateX(-PI / 2).translate(0, -0.42, 0); });

export function modeloVehiculo(tipo, color) {
  const g = new THREE.Group(), u = g.userData, mats = new Map();
  const L = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color: c, ...o })); return mats.get(k); };
  const pon = (padre, ge, c, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(ge, c.isMaterial ? c : L(c)); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); padre.add(o); return o; };
  const C = new THREE.Color(color).getHex(), cl = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45).getHex(), os = new THREE.Color(color).multiplyScalar(0.6).getHex(), NE = 0x1b1c22, GR = 0x9aa3ad, BL = 0xf6f7f9;
  u.ruedas = []; u.giran = [];
  // rueda de verdad: goma, llanta y tapacubos; las de delante giran con el volante
  const rueda = (x, z, r, an = 0.16, dir = false, llanta = 0xd8dde3) => {
    const eje = new THREE.Group(), ro = new THREE.Group(); eje.position.set(x, r, z); eje.add(ro); g.add(eje);
    pon(ro, cil(18), NE, 0, 0, 0, r, an, r, PI / 2); pon(ro, cil(12), llanta, 0, 0, 0, r * 0.58, an + 0.02, r * 0.58, PI / 2); for (let k = 0; k < 3; k++) pon(ro, caja(), NE, 0, 0, 0, r * 1.05, r * 0.1, an + 0.04, 0, 0, k * PI / 3);
    u.ruedas.push([ro, r]); if (dir) u.giran.push(eje); return eje;
  };
  const volante = (x, y, z, r = 0.17, inc = -0.6) => { const e = new THREE.Group(); e.position.set(x, y, z); e.rotation.z = inc; const v = new THREE.Group(); e.add(v); pon(v, toro(0.16), NE, 0, 0, 0, r, r, r, PI / 2); pon(v, caja(), GR, 0, 0, 0, 0.03, 0.02, r * 1.9); pon(v, caja(), GR, 0, 0, 0, r * 1.9, 0.02, 0.03); g.add(e); u.volante = v; u.manos = { obj: v, p: [[0, 0, -r], [0, 0, r]] }; return e; };
  const manillar = (x, y, an = 0.3) => { const e = new THREE.Group(); e.position.set(x, y, 0); g.add(e); pon(e, cil(8), GR, 0, 0, 0, 0.02, an * 2, 0.02, PI / 2); for (const s of [-1, 1]) pon(e, cil(8), NE, 0, 0, s * (an - 0.06), 0.032, 0.14, 0.032, PI / 2); u.giran.push(e); u.manos = { obj: e, p: [[0, 0.02, -an + 0.06], [0, 0.02, an - 0.06]] }; return e; };
  const faros = (x, y, z, r = 0.07) => { for (const s of [-1, 1]) pon(g, bola(), L(0xfff6c8, { emissive: 0x887a40 }), x, y, s * z, r * 0.5, r, r); };
  u.monta = { x: -0.15, y: 0.3, pose: 'sentado', esc: 0.82 }; u.escape = [-0.85, 0.3];
  switch (tipo) {
    case 'moto': {
      rueda(-0.62, 0, 0.3, 0.17); const del = rueda(0.68, 0, 0.3, 0.14, true); for (const s of [-1, 1]) pon(del, cil(8), GR, -0.1, 0.3, s * 0.1, 0.025, 0.65, 0.025, 0, 0, 0.32);
      pon(g, bola(), C, 0.12, 0.72, 0, 0.36, 0.17, 0.17); pon(g, blanda(0.3), C, 0.55, 0.78, 0, 0.32, 0.28, 0.3, 0, 0, -0.35); pon(g, blanda(0.3), NE, -0.42, 0.68, 0, 0.72, 0.11, 0.26); pon(g, blanda(0.3), os, -0.78, 0.76, 0, 0.3, 0.12, 0.2, 0, 0, 0.35);
      pon(g, blanda(0.2), GR, 0, 0.42, 0, 0.5, 0.32, 0.26); for (const s of [-1, 1]) pon(g, cil(10), 0xc9d1d9, -0.5, 0.34, s * 0.17, 0.05, 0.7, 0.05, 0, 0, PI / 2); pon(g, bola(), L(0xfff6c8, { emissive: 0x998a50 }), 0.74, 0.78, 0, 0.05, 0.08, 0.1); pon(g, caja(), L(0xbfe6ff, { transparent: true, opacity: 0.6 }), 0.55, 1.0, 0, 0.02, 0.24, 0.26, 0, 0, 0.5);
      manillar(0.42, 0.98, 0.32); u.monta = { x: -0.32, y: 0.7, pose: 'moto', esc: 0.82 }; u.pies = [0.02, 0.3, 0.2]; u.escape = [-0.95, 0.34]; u.tumba = 0.5; break; }
    case 'camion': {
      for (const [x, d] of [[-0.95, 0], [-0.4, 0], [0.85, 1]]) for (const s of [-1, 1]) rueda(x, s * 0.62, 0.26, 0.2, !!d);
      pon(g, blanda(0.05), 0x3a3f4a, -0.05, 0.38, 0, 2.6, 0.16, 1.1); pon(g, blanda(0.06), BL, -0.68, 1.02, 0, 1.35, 1.1, 1.32); pon(g, caja(), C, -0.68, 1.05, 0, 1.37, 0.24, 1.34); pon(g, caja(), 0xd9dde3, -1.37, 1.0, 0, 0.02, 0.95, 1.15);
      pon(g, blanda(0.14), C, 0.72, 0.74, 0, 1.0, 0.62, 1.22); pon(g, blanda(0.14), os, 1.02, 0.9, 0, 0.42, 0.34, 1.12); pon(g, caja(), L(0xa8dcff, { transparent: true, opacity: 0.55 }), 0.86, 1.22, 0, 0.03, 0.34, 1.05, 0, 0, 0.25); for (const s of [-1, 1]) { pon(g, caja(), C, 0.42, 1.08, s * 0.59, 0.5, 0.14, 0.05); pon(g, cil(10), GR, 0.05, 1.15, s * 0.66, 0.05, 1.0, 0.05); pon(g, caja(), NE, 0.98, 1.18, s * 0.72, 0.03, 0.2, 0.14); }
      pon(g, caja(), GR, 1.24, 0.5, 0, 0.08, 0.2, 1.25); pon(g, caja(), NE, 1.24, 0.76, 0, 0.02, 0.22, 0.62); faros(1.24, 0.76, 0.48, 0.1); volante(0.62, 1.08, 0); u.monta = { x: 0.32, y: 0.6, pose: 'sentado', esc: 0.86 }; u.pies = [0.42, 0.45, 0.14]; u.escape = [-1.4, 0.35]; break; }
    case 'patinete': {
      rueda(-0.52, 0, 0.12, 0.08); rueda(0.55, 0, 0.12, 0.08, true); pon(g, blanda(0.3), C, -0.05, 0.17, 0, 1.0, 0.07, 0.28); pon(g, caja(), NE, -0.08, 0.21, 0, 0.7, 0.02, 0.2); pon(g, cil(10), GR, 0.47, 0.62, 0, 0.03, 0.95, 0.03, 0, 0, 0.16); manillar(0.4, 1.08, 0.3); pon(g, bola(), L(0xfff6c8, { emissive: 0x998a50 }), 0.47, 0.98, 0, 0.05, 0.06, 0.06);
      u.monta = { x: -0.05, y: 0.2, pose: 'patinete', esc: 0.82 }; u.escape = [-0.7, 0.2]; u.tumba = 0.3; break; }
    case 'monociclo': {
      const r = rueda(0, 0, 0.42, 0.11, false, 0xd8dde3); void r; for (const s of [-1, 1]) { pon(g, caja(), GR, 0, 0.62, s * 0.09, 0.05, 0.5, 0.03); }
      pon(g, cil(10), GR, 0, 0.95, 0, 0.035, 0.25, 0.035); pon(g, blanda(0.35), C, -0.02, 1.08, 0, 0.46, 0.1, 0.24); u.pedal = true; u.monta = { x: -0.02, y: 1.08, pose: 'monociclo', esc: 0.82 }; u.escape = [-0.5, 0.4]; u.tumba = 0.35; break; }
    case 'carrito': {
      for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) rueda(x, s * 0.36, 0.09, 0.06, x > 0);
      const AL = 0xcfd6de; pon(g, caja(), AL, 0, 0.24, 0, 1.15, 0.03, 0.7); for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) pon(g, caja(), AL, 0.03, 0.42 + k * 0.115, s * (0.36 + k * 0.014), 1.2 + k * 0.05, 0.018, 0.018); for (let k = 0; k < 8; k++) pon(g, caja(), AL, -0.56 + k * 0.17, 0.65, s * 0.385, 0.014, 0.5, 0.014); }
      for (const x of [-0.6, 0.68]) { for (let k = 0; k < 5; k++) pon(g, caja(), AL, x, 0.42 + k * 0.115, 0, 0.018, 0.018, 0.76); for (let k = 0; k < 5; k++) pon(g, caja(), AL, x, 0.65, -0.32 + k * 0.16, 0.014, 0.5, 0.014); }
      pon(g, cil(10), C, -0.78, 0.98, 0, 0.035, 0.78, 0.035, PI / 2); for (const s of [-1, 1]) pon(g, caja(), C, -0.7, 0.93, s * 0.36, 0.2, 0.03, 0.03, 0, 0, -0.4); pon(g, bola(), 0xe63946, 0.42, 0.42, 0.2, 0.1, 0.1, 0.1); pon(g, caja(), 0xffd23f, 0.42, 0.42, -0.18, 0.18, 0.3, 0.1); pon(g, cil(10), 0x7ae582, 0.5, 0.46, 0, 0.06, 0.32, 0.06);
      u.monta = { x: -0.22, y: 0.28, pose: 'carrito', esc: 0.8 }; u.escape = [-0.8, 0.3]; break; }
    case 'sofa': {
      for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) rueda(x, s * 0.7, 0.11, 0.09, x > 0, 0xffd23f);
      pon(g, blanda(0.12), os, 0.02, 0.36, 0, 1.15, 0.32, 1.85); pon(g, blanda(0.14), C, -0.5, 0.78, 0, 0.32, 0.85, 1.85, 0, 0, 0.12); for (const s of [-1, 1]) { pon(g, blanda(0.25), C, 0.05, 0.58, s * 0.84, 1.15, 0.5, 0.28); pon(g, blanda(0.18), cl, 0.12, 0.56, s * 0.34, 0.86, 0.16, 0.66); pon(g, blanda(0.18), cl, -0.33, 0.86, s * 0.34, 0.18, 0.46, 0.62, 0, 0, 0.14); }
      pon(g, blanda(0.3), 0xffd23f, -0.1, 0.8, 0.62, 0.14, 0.34, 0.36, 0.3, 0.4, 0.3); u.monta = { x: -0.12, y: 0.6, pose: 'sofa', esc: 0.86 }; u.escape = [-0.8, 0.4]; break; }
    case 'inodoro': {
      for (const s of [-1, 1]) { rueda(-0.4, s * 0.3, 0.13, 0.1); rueda(0.42, s * 0.26, 0.11, 0.09, true); } const BR = L(BL, { emissive: 0x15161a });
      pon(g, blanda(0.1), GR, 0, 0.2, 0, 1.0, 0.07, 0.5); pon(g, cil(18), BR, 0.02, 0.4, 0, 0.2, 0.36, 0.17); pon(g, bola(), BR, 0.1, 0.56, 0, 0.4, 0.17, 0.3); pon(g, toro(0.24), BR, 0.12, 0.64, 0, 0.29, 0.22, 0.22, PI / 2); pon(g, cil(18), L(0x7fd4f5, { emissive: 0x113344 }), 0.12, 0.6, 0, 0.24, 0.02, 0.18); pon(g, blanda(0.2), BR, -0.46, 0.86, 0, 0.3, 0.56, 0.7); pon(g, blanda(0.2), cl, -0.46, 1.16, 0, 0.34, 0.07, 0.76); pon(g, caja(), GR, -0.3, 1.0, 0.24, 0.03, 0.03, 0.12); pon(g, blanda(0.3), C, -0.24, 0.92, 0, 0.05, 0.52, 0.44, 0, 0, 0.1);
      for (const s of [-1, 1]) { pon(g, cil(12), GR, -0.62, 0.42, s * 0.34, 0.11, 0.5, 0.11, 0, 0, PI / 2); pon(g, cil(12), 0xe63946, -0.34, 0.42, s * 0.34, 0.11, 0.08, 0.11, 0, 0, PI / 2); pon(g, geo('cono', () => new THREE.ConeGeometry(1, 1, 12)), 0xe63946, -0.24, 0.42, s * 0.34, 0.11, 0.18, 0.11, 0, 0, -PI / 2); }
      u.monta = { x: 0.08, y: 0.66, pose: 'inodoro', esc: 0.82 }; u.escape = [-0.92, 0.42, 0.34]; break; }
    case 'cama': {
      for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) rueda(x, s * 0.52, 0.13, 0.09, x > 0, 0xffd23f);
      pon(g, blanda(0.06), 0xa0673a, 0, 0.32, 0, 2.25, 0.16, 1.2); pon(g, blanda(0.08), BL, 0, 0.5, 0, 2.15, 0.24, 1.12); pon(g, blanda(0.12), 0x8a5528, -1.12, 0.72, 0, 0.12, 0.95, 1.26); pon(g, blanda(0.12), 0x8a5528, 1.12, 0.5, 0, 0.12, 0.55, 1.26); for (const s of [-1, 1]) for (const [x, h] of [[-1.12, 1.24], [1.12, 0.82]]) pon(g, bola(), 0xffd23f, x, h, s * 0.55, 0.08, 0.08, 0.08);
      pon(g, blanda(0.25), 0xffffff, -0.78, 0.7, 0, 0.42, 0.18, 0.8, 0, 0, 0.12); const man = pon(g, blanda(0.12), C, 0.36, 0.72, 0, 1.42, 0.3, 1.18); void man; pon(g, blanda(0.12), cl, -0.34, 0.78, 0, 0.26, 0.24, 1.2); for (let k = 0; k < 3; k++) pon(g, caja(), cl, 0.12 + k * 0.38, 0.86, 0, 0.08, 0.02, 1.1); pon(g, bola(), C, 0.93, 0.9, 0, 0.14, 0.16, 0.24);
      u.monta = { x: 0.1, y: 0.8, pose: 'cama', esc: 0.84 }; u.escape = [-1.25, 0.4]; break; }
    case 'pato': {
      const AM = L(0xffd23f, { emissive: 0x2a1f00 }); pon(g, toro(0.42), AM, -0.05, 0.36, 0, 0.62, 0.56, 0.72, PI / 2); pon(g, bola(), AM, -0.72, 0.62, 0, 0.26, 0.3, 0.24, 0, 0, 0.5); for (const s of [-1, 1]) { pon(g, bola(), 0xffc21a, -0.1, 0.55, s * 0.76, 0.34, 0.18, 0.12, s * 0.2, 0, 0.2); pon(g, bola(), 0x15161c, 0.92, 1.3, s * 0.17, 0.045, 0.06, 0.04); }
      pon(g, cil(14), AM, 0.62, 0.8, 0, 0.17, 0.6, 0.17, 0, 0, -0.15); pon(g, bola(), AM, 0.72, 1.2, 0, 0.27, 0.27, 0.25); pon(g, bola(), 0xff8c42, 1.02, 1.14, 0, 0.19, 0.06, 0.15); pon(g, toro(0.22), C, 0.65, 0.93, 0, 0.17, 0.17, 0.22, PI / 2); pon(g, blanda(0.3), C, -0.1, 0.3, 0, 0.7, 0.08, 0.6);
      u.manos = { obj: g, p: [[0.52, 0.86, -0.18], [0.52, 0.86, 0.18]] }; u.monta = { x: -0.18, y: 0.36, pose: 'pato', esc: 0.84 }; u.escape = [-0.95, 0.35]; u.bota = true; break; }
    case 'cesped': {
      for (const s of [-1, 1]) { rueda(-0.45, s * 0.42, 0.27, 0.2); rueda(0.55, s * 0.36, 0.18, 0.14, true); }
      pon(g, blanda(0.15), 0x2d6a4f, 0.42, 0.58, 0, 0.72, 0.36, 0.56); pon(g, blanda(0.15), C, 0.42, 0.8, 0, 0.7, 0.1, 0.5); pon(g, blanda(0.1), 0x2d6a4f, -0.35, 0.44, 0, 0.8, 0.2, 0.62); pon(g, blanda(0.4), 0xffd23f, 0.02, 0.16, 0, 0.72, 0.14, 1.05); pon(g, blanda(0.2), NE, -0.38, 0.62, 0, 0.44, 0.13, 0.5); pon(g, blanda(0.2), NE, -0.62, 0.86, 0, 0.12, 0.46, 0.48, 0, 0, 0.15); faros(0.79, 0.62, 0.18); pon(g, cil(8), GR, 0.66, 0.98, 0.18, 0.035, 0.34, 0.035);
      const cu = new THREE.Group(); cu.position.set(0.02, 0.08, 0); g.add(cu); for (let k = 0; k < 2; k++) pon(cu, caja(), 0xdfe5ea, 0, 0, 0, 0.6, 0.015, 0.06, 0, k * PI / 2); u.cuchilla = cu; volante(0.12, 0.98, 0); u.monta = { x: -0.36, y: 0.64, pose: 'sentado', esc: 0.82 }; u.pies = [0.16, 0.5, 0.2]; u.escape = [-0.85, 0.3]; break; }
    default: { // kart
      for (const s of [-1, 1]) { rueda(-0.55, s * 0.5, 0.2, 0.24); rueda(0.58, s * 0.48, 0.17, 0.18, true); }
      pon(g, blanda(0.1), 0x2b2e38, 0, 0.17, 0, 1.55, 0.08, 0.62); pon(g, blanda(0.35), C, 0.66, 0.3, 0, 0.5, 0.2, 0.56); pon(g, blanda(0.3), C, 0.92, 0.18, 0, 0.18, 0.12, 0.95); for (const s of [-1, 1]) pon(g, blanda(0.3), C, 0, 0.26, s * 0.42, 0.78, 0.22, 0.2); pon(g, blanda(0.25), NE, -0.36, 0.42, 0, 0.16, 0.5, 0.44, 0, 0, 0.25); pon(g, blanda(0.2), GR, -0.66, 0.36, 0, 0.3, 0.3, 0.5); pon(g, caja(), C, -0.84, 0.72, 0, 0.24, 0.03, 0.95, 0, 0, 0.15); for (const s of [-1, 1]) pon(g, caja(), os, -0.8, 0.56, s * 0.3, 0.05, 0.32, 0.03);
      pon(g, cil(16), 0xffffff, 0.68, 0.415, 0, 0.15, 0.01, 0.15); pon(g, caja(), NE, 0.68, 0.425, 0, 0.16, 0.01, 0.035); volante(0.2, 0.55, 0); u.monta = { x: -0.24, y: 0.24, pose: 'sentado', esc: 0.82 }; u.pies = [0.52, 0.22, 0.12]; u.escape = [-0.9, 0.36]; }
  }
  // menos llamadas de dibujo: se juntan las piezas quietas del mismo color
  M.fusionar(g, g.children.filter((o) => !o.isMesh || o.material.transparent));
  return g;
}

// ------------------------------------------------------------
//  El piloto: sentarlo y ponerle las manos y los pies donde toca
// ------------------------------------------------------------
const _q = new THREE.Vector3(), _w = new THREE.Vector3();
export function montar(veh, piloto) { const m = veh.userData.monta; piloto.scale.setScalar(m.esc); veh.add(piloto); veh.userData.piloto = piloto; }

/** st: { vel 0..1, giro -1..1 (volante), t, dt, mareo, turbo } */
export function animarVehiculo(veh, st) {
  const u = veh.userData, m = u.monta, p = u.piloto, { t, dt, vel, giro } = st;
  for (const [r, rad] of u.ruedas) r.rotation.z -= vel * 9 * dt / rad;
  for (const e of u.giran) e.rotation.y = -giro * 0.5;
  if (u.volante) u.volante.rotation.y = -giro * 1.2;
  if (u.cuchilla) u.cuchilla.rotation.y += dt * 30;
  veh.position.y = u.bota ? Math.abs(Math.sin(t * 9)) * 0.06 * vel : Math.sin(t * 31) * 0.008 * vel;
  veh.rotation.set(giro * vel * (u.tumba || 0.06), 0, 0);
  if (!p) return;
  const U = p.userData, J = U.J;
  M.animarPersonaje(p, 0, dt);                       // postura en reposo, respirar y parpadear
  if (U.arma) { U.arma.mano.visible = false; U.arma.funda.visible = true; if (U.arma.izq) for (const o of [U.arma.izq]) if (o && o.visible !== undefined) o.visible = true; }
  const alto = 0.9;                                   // la cadera del muñeco está a 0,9 m
  p.position.set(m.x, m.y - (alto - 0.12) * m.esc, 0); p.rotation.set(0, 0, 0); J.raiz.rotation.set(0, 0, 0); J.raiz.position.y = 0;
  const pierna = (i, ad, fu, ro, to = 0) => { const L = i ? 'D' : 'I', s = i ? 1 : -1; J['muslo' + L].rotation.set(-s * fu, 0, ad); J['rodilla' + L].rotation.set(0, 0, -ro); J['tobillo' + L].rotation.set(0, 0, to); };
  const brazo = (i, ad, fu, co) => { const L = i ? 'D' : 'I', s = i ? 1 : -1; J['hombro' + L].rotation.set(-s * fu, 0, ad); J['codo' + L].rotation.set(0, 0, co); };
  const bote = Math.sin(t * 17) * 0.02 * vel;
  switch (m.pose) {
    case 'moto': J.pecho.rotation.z = -0.3; J.torso.rotation.z = -0.35; J.cabeza.rotation.z = 0.5; for (let i = 0; i < 2; i++) pierna(i, 1.05, 0.38, 1.35, 0.3); break;
    case 'patinete': { const e = Math.max(0, Math.sin(t * 6)) * (vel > 0.15 && vel < 0.75 ? 1 : 0); p.position.y = m.y; pierna(1, 0.12, 0.02, 0.18, 0.05); pierna(0, 0.1 - e * 1.0, 0.1, 0.25 + e * 0.35, 0); J.torso.rotation.z = -0.12; J.cabeza.rotation.z = 0.12; break; }
    case 'monociclo': { const q = -u.ruedas[0][0].rotation.z; J.torso.rotation.x = Math.sin(t * 5) * 0.12; J.pecho.rotation.x = -Math.sin(t * 5) * 0.16; for (let i = 0; i < 2; i++) { const a = q + i * PI; pie(J, i, 0.05 + Math.cos(a) * 0.13, 0.13 + Math.sin(a) * 0.13, 0); brazo(i, 0.1 + Math.sin(t * 4 + i * 2) * 0.35, 1.25 + Math.sin(t * 5 + i * PI) * 0.3, 0.35); } break; }
    case 'carrito': for (let i = 0; i < 2; i++) { pierna(i, 1.75, 0.12, 2.0, 0.25); if (st.turbo) brazo(i, 2.7 + Math.sin(t * 14 + i) * 0.2, 0.35, 0.2); else mano(J, i, V(0.42, 0.1 + bote, i ? 0.24 : -0.24), V(-0.2, -1, i ? 0.5 : -0.5)); } J.pecho.rotation.z = 0.05; break;
    case 'sofa': for (let i = 0; i < 2; i++) pierna(i, 1.45, 0.16, i ? 1.35 : 1.45, 0); J.musloD.rotation.set(-0.05, 0, 1.75); J.rodillaD.rotation.z = -0.9; J.torso.rotation.z = 0.16; brazo(0, 0.1, 1.35, 0.35); brazo(1, 0.9, 0.35, 0.9); break;
    case 'inodoro': for (let i = 0; i < 2; i++) { pierna(i, 1.4, 0.2, 1.5, 0.08); mano(J, i, V(0.34, -0.2 + bote, i ? 0.2 : -0.2), V(-0.4, -0.6, i ? 1 : -1)); } J.torso.rotation.z = -0.24; J.cabeza.rotation.z = 0.2; break;
    case 'cama': { p.position.set(m.x + 0.02, m.y - 0.03, 0); J.raiz.rotation.z = PI / 2; J.raiz.position.set(0.86, 0, 0); for (let i = 0; i < 2; i++) { pierna(i, 0.04, 0.04, 0.06); brazo(i, 0.35, 0.18, 0.5); } J.cabeza.rotation.z = -0.35 + Math.sin(t * 1.6) * 0.03; J.cabeza.rotation.y = Math.sin(t * 0.4) * 0.3; if (U.parpados) U.parpados.forEach((q) => { q.visible = true; }); U.ojosCerrados = true; break; }
    case 'pato': for (let i = 0; i < 2; i++) pierna(i, 1.5, 0.5, 1.2, 0.1); J.torso.rotation.z = -0.1; break;
    default: for (let i = 0; i < 2; i++) pierna(i, 1.35, 0.12, 0.9, 0.2); J.torso.rotation.z = 0.02;
  }
  J.raiz.position.y += m.pose === 'cama' ? 0 : bote;
  // los pies, en los estribos o pedales
  if (u.pies && m.pose !== 'moto') for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; pie(J, i, (u.pies[0] - p.position.x) / m.esc, (u.pies[1] - p.position.y) / m.esc - 0.02, s * (u.pies[2] / m.esc - 0.092)); }
  // las manos, en el volante o el manillar (que gira)
  if (u.manos) {
    veh.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) { const q = u.manos.p[i]; _q.set(q[0], q[1], q[2]); u.manos.obj.localToWorld(_q); _w.copy(_q); J.pecho.worldToLocal(_w); mano(J, i, _w.clone(), V(-0.3, -1, i ? 0.7 : -0.7)); }
  }
  J.cabeza.rotation.y += -giro * 0.35;
  if (st.mareo) { J.cabeza.rotation.x = Math.sin(t * 9) * 0.4; J.cabeza.rotation.z = Math.cos(t * 9) * 0.3; }
  if (U.real) U.real.actualizar();
}
