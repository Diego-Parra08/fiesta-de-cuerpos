// ============================================================
//  cuerpos3d.js — Impactos, sangre y cuerpos en el suelo
//                 (modo «Captura la bandera»)
// ------------------------------------------------------------
//    · al recibir un golpe: el cuerpo da un latigazo hacia donde
//      empuja el golpe, salta sangre y la flecha se queda clavada
//    · al morir: cae de una forma u otra según de dónde venga el
//      golpe y con qué (hay muchas, y además se varían un poco), y
//      el cuerpo se queda 18 segundos con su charco
//    · con la espada: se parte por la mitad por la cintura
//  Todo es dibujo: el servidor solo dice quién, desde dónde y un
//  número al azar (así todos los móviles ven la misma caída).
//  Ejes del muñeco: mira hacia +x, arriba +y, su derecha +z.
// ============================================================
import * as M from './motor3d.js';
import { mano } from './avatar3d-gestos.js';
import { soltar } from './empunar.js';
import { calidad } from './calidad.js';
import { sueloBan, rayoMapa } from './compartido/bandera.mjs';

const { THREE } = M, m = M.m, PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cl = (x) => Math.max(0, Math.min(1, x)), suave = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
export const DURA = 18;                                     // segundos que se queda el cuerpo
const maximo = () => [16, 15, 14, 10, 7, 5, 3][calidad.paso] ?? 10;   // cuántos a la vez, según el móvil
const JUNTAS = ['torso', 'pecho', 'cuello', 'cabeza', 'hombroI', 'codoI', 'munecaI', 'hombroD', 'codoD', 'munecaD', 'musloI', 'rodillaI', 'tobilloI', 'musloD', 'rodillaD', 'tobilloD', 'cadera'];
const ROJO = 0x8e0b14, ROJO_OSCURO = 0x5c060c;

// ============================================================
//  Texturas (se dibujan una vez): salpicadura, charco y corte
// ============================================================
const TEX = {};
function textura(id, tam, dibujar) {
  if (TEX[id]) return TEX[id];
  const cv = document.createElement('canvas'); cv.width = cv.height = tam; const c = cv.getContext('2d'); dibujar(c, tam);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.eterna = true; return (TEX[id] = t);
}
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const texMancha = () => textura('mancha', 128, (c, T) => {
  const r = rnd(77), g = (x, y, q) => { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); }; c.fillStyle = '#fff';
  c.beginPath(); for (let k = 0; k <= 26; k++) { const a = k / 26 * PI * 2, q = T * (0.17 + r() * 0.09); c[k ? 'lineTo' : 'moveTo'](T / 2 + Math.cos(a) * q, T / 2 + Math.sin(a) * q); } c.fill();
  for (let k = 0; k < 11; k++) { const a = r() * 7, d = T * (0.2 + r() * 0.24), w = T * (0.012 + r() * 0.026); c.save(); c.translate(T / 2, T / 2); c.rotate(a); c.beginPath(); c.moveTo(T * 0.14, -w); c.quadraticCurveTo(d, -w * 0.3, d, 0); c.quadraticCurveTo(d, w * 0.3, T * 0.14, w); c.fill(); g(d, 0, w * 1.25); c.restore(); }
  for (let k = 0; k < 9; k++) { const a = r() * 7, d = T * (0.33 + r() * 0.13); g(T / 2 + Math.cos(a) * d, T / 2 + Math.sin(a) * d, T * (0.008 + r() * 0.016)); }
});
const texCharco = () => textura('charco', 256, (c, T) => {
  const r = rnd(31); c.filter = 'blur(2px)';
  const forma = (esc, color) => { c.fillStyle = color; c.beginPath(); const N = 9, P = []; const q = rnd(5); for (let k = 0; k < N; k++) { const a = k / N * PI * 2, d = T * esc * (0.33 + q() * 0.13); P.push([T / 2 + Math.cos(a) * d, T / 2 + Math.sin(a) * d]); } for (let k = 0; k < N; k++) { const a = P[k], b = P[(k + 1) % N]; if (!k) c.moveTo((a[0] + P[N - 1][0]) / 2, (a[1] + P[N - 1][1]) / 2); c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } c.fill(); };
  forma(1, '#6d0810'); forma(0.9, '#8a0c16'); forma(0.62, '#78090f');
  c.filter = 'blur(5px)'; c.fillStyle = 'rgba(255,190,190,0.28)'; c.beginPath(); c.ellipse(T * 0.41, T * 0.38, T * 0.1, T * 0.035, -0.6, 0, 7); c.fill(); c.beginPath(); c.ellipse(T * 0.6, T * 0.62, T * 0.05, T * 0.02, -0.4, 0, 7); c.fill(); r();
});
const texCorte = () => textura('corte', 128, (c, T) => {
  const d = (q, col) => { c.fillStyle = col; c.beginPath(); c.arc(T / 2, T / 2, T * q, 0, 7); c.fill(); };
  d(0.5, '#6b0a12'); d(0.445, '#b3121f'); d(0.36, '#9a0e1a'); const r = rnd(9); c.fillStyle = 'rgba(214,40,54,0.75)'; for (let k = 0; k < 16; k++) { const a = r() * 7, q = T * r() * 0.33; c.beginPath(); c.arc(T / 2 + Math.cos(a) * q, T / 2 + Math.sin(a) * q, T * (0.02 + r() * 0.035), 0, 7); c.fill(); }
  c.save(); c.translate(-T * 0.13, 0); d(0.085, '#d9c9b4'); d(0.05, '#a99a86'); c.restore();
});

// ============================================================
//  Sangre: gotas que vuelan y manchas donde caen
// ============================================================
const N_GOTAS = 380, N_MANCHAS = 170;
const _o = new THREE.Object3D(), _c = new THREE.Color(), _a = V(), _b = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), X = V(1, 0, 0), Y = V(0, 1, 0);
export function iniciar(vista) {
  const B = vista.ban, E = B.E;
  const gotas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xc0121f, emissive: 0x3a0206 }), N_GOTAS); gotas.count = 0; gotas.frustumCulled = false;
  const pl = new THREE.PlaneGeometry(1, 1); pl.rotateX(-PI / 2);
  const manchas = new THREE.InstancedMesh(pl, new THREE.MeshBasicMaterial({ color: 0xffffff, map: texMancha(), transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), N_MANCHAS); manchas.count = 0; manchas.frustumCulled = false; manchas.renderOrder = 1;
  manchas.setColorAt(0, _c.setHex(ROJO)); E.mundo.add(gotas, manchas);
  B.C = { gotas, manchas, g: [], mn: [], nM: 0, charcos: [], cuerpos: [], ultimo: new Map(), mio: null, sucio: false };
}
const calidadSangre = () => [1, 1, 1, 0.75, 0.55, 0.4, 0.2][calidad.paso] ?? 0.75;

// x, y, z en metros · ang: hacia dónde sale (rad, en el mapa) · abre: cuánto se abre el chorro
export function sangrar(vista, x, y, z, ang, { n = 14, v = 3.2, abre = 0.7, sube = 1.6, gordo = 1, retardo = 0 } = {}) {
  const C = vista.ban.C; n = Math.max(3, Math.round(n * 1.5 * calidadSangre()));
  for (let k = 0; k < n; k++) {
    const a = ang + (Math.random() - 0.5) * 2 * abre, w = v * (0.25 + Math.random() * 0.95);
    C.g.push({ p: V(x, y, z), v: V(Math.cos(a) * w, sube * (Math.random() * 1.3 - 0.15), Math.sin(a) * w), r: (0.008 + Math.random() * Math.random() * 0.02) * gordo, t: -retardo * Math.random() });
  }
  if (C.g.length > N_GOTAS) C.g.splice(0, C.g.length - N_GOTAS);
}
function manchar(vista, x, y, z, tam, giro = Math.random() * 7, largo = 1) {
  const C = vista.ban.C, k = C.nM++ % N_MANCHAS; C.mn[k] = { x, y: y + 0.03 + (C.nM % 24) * 0.0007, z, tam, giro, largo, t: 0 };
  C.manchas.setColorAt(k, _c.setHex(ROJO).lerp(_a2.setHex(ROJO_OSCURO), Math.random())); C.manchas.instanceColor.needsUpdate = true; C.manchas.count = C.mn.length;
}
const _a2 = new THREE.Color();
const suelo = (vista, x, y, z) => m(sueloBan(vista.init.mapa, x * 40, y * 40, z * 40 + 14));   // en metros
function moverSangre(vista, dt) {
  const C = vista.ban.C; let n = 0;
  C.g = C.g.filter((g) => {
    g.t += dt; if (g.t < 0) return true; if (g.t > 2.5) return false;
    g.v.y -= 11 * dt; g.p.addScaledVector(g.v, dt);
    const s = g.v.y < 0 ? suelo(vista, g.p.x, g.p.z, g.p.y + 0.2) : -9;
    if (g.p.y <= s + 0.02) { if (Math.random() < 0.5) { const w = Math.hypot(g.v.x, g.v.z); manchar(vista, g.p.x, s, g.p.z, g.r * (9 + Math.random() * 12), -Math.atan2(g.v.z, g.v.x), 1 + Math.min(1.1, w * 0.22)); } return false; }
    if (n < N_GOTAS) { const L = g.v.length(); _o.position.copy(g.p); _o.quaternion.setFromUnitVectors(X, _a.copy(g.v).divideScalar(L || 1)); _o.scale.set(g.r * (1 + L * 0.22), g.r, g.r); _o.updateMatrix(); C.gotas.setMatrixAt(n++, _o.matrix); }
    return true;
  });
  C.gotas.count = n; if (n) C.gotas.instanceMatrix.needsUpdate = true;
  // manchas: aparecen de golpe y al cabo de un rato encogen y desaparecen
  let mueve = false;
  C.mn.forEach((q, k) => {
    q.t += dt; if (q.t > DURA + 1 && q.fin) return;
    const e = Math.min(1, 0.35 + q.t * 7) * (q.t > DURA - 1 ? Math.max(0, 1 - (q.t - DURA + 1) / 2) : 1); if (q.e === e) return; q.e = e; q.fin = e === 0; mueve = true;
    _o.position.set(q.x, q.y, q.z); _o.rotation.set(0, q.giro, 0); _o.scale.set(Math.max(0.0001, q.tam * e * q.largo), 1, Math.max(0.0001, q.tam * e)); _o.updateMatrix(); C.manchas.setMatrixAt(k, _o.matrix);
  });
  if (mueve) C.manchas.instanceMatrix.needsUpdate = true;
  C.charcos = C.charcos.filter((c) => {
    c.t += dt; if (c.t < 0) return true; if (c.t > c.dura) { vista.ban.E.mundo.remove(c.o); c.o.geometry.dispose(); c.o.material.dispose(); return false; }
    const e = 1 - Math.pow(1 - cl(c.t / c.crece), 2.2); c.o.visible = true; c.o.scale.setScalar(c.r * (0.12 + e * 0.88)); c.o.material.opacity = 0.93 * cl((c.dura - c.t) / 1.5); return true;
  });
}
function charco(vista, x, z, y, r, retardo = 0.5, crece = 5) {
  // si está al borde de algo (una muralla, una caja), el charco se hace pequeño para no quedar colgando
  let ok = r; for (let k = 0; k < 8; k++) { const a = k * PI / 4; while (ok > 0.16 && Math.abs(suelo(vista, x + Math.cos(a) * ok * 0.8, z + Math.sin(a) * ok * 0.8, y + 0.2) - y) > 0.06) ok -= 0.08; }
  const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-PI / 2); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: texCharco(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  o.position.set(x, y + 0.026 + Math.random() * 0.004, z); o.rotation.y = Math.random() * 7; o.visible = false; o.renderOrder = 2; vista.ban.E.mundo.add(o); vista.ban.C.charcos.push({ o, t: -retardo, crece, r: ok, dura: DURA - retardo + 0.4 });
}

// ============================================================
//  Impactos sobre alguien que sigue en pie
// ============================================================
// el muñeco de alguien: el que está vivo o, si acaba de caer, su cuerpo
export function muneco(vista, id) { const C = vista.ban.C, c = C.ultimo.get(id); return c && c.g ? c.g : vista.ban.modelos.get(id) || null; }

// Por dónde entra en el cuerpo algo que viene en la dirección "dir" (mundo) y pasa cerca del punto p
function entrada(g, p, dir) {
  const J = g.userData.J, h = p.y - g.position.y, cab = h > 1.42, bajo = h < 0.82;
  let j = cab ? J.cabeza : bajo ? null : J.pecho, r = cab ? 0.15 : 0.155, cen;
  if (bajo) { const l = _a.set(p.x, 0, p.z).sub(g.position).applyAxisAngle(Y, -g.rotation.y).z >= 0 ? 'D' : 'I'; j = h < 0.45 ? J['rodilla' + l] : J['muslo' + l]; r = 0.075; cen = j.localToWorld(V(0, -0.12, 0)); } else cen = j.localToWorld(cab ? V(0, 0.2, 0) : V(0, 0.1, 0));
  const d = V(dir.x, 0, dir.z).normalize(), rel = V(p.x - cen.x, 0, p.z - cen.z), lado = V(-d.z, 0, d.x); let s = Math.max(-r * 0.7, Math.min(r * 0.7, rel.dot(lado) * 0.35));
  if (cab && Math.abs(s) < 0.08) s = s < 0 ? -0.08 : 0.08;            // en la cabeza, a un lado (que no tape la cara)
  const y = cab ? Math.max(cen.y - 0.02, Math.min(cen.y + 0.08, p.y)) : bajo ? cen.y : Math.max(cen.y - 0.14, Math.min(cen.y + 0.14, p.y));
  return { j, p: V(cen.x, y, cen.z).addScaledVector(lado, s).addScaledVector(d, -Math.sqrt(Math.max(0, r * r - s * s))) };
}
function pegar(g, j, o, tope = 7) { const u = g.userData; j.attach(o); (u.pegado = u.pegado || []).push(o); if (u.pegado.length > tope) { const v = u.pegado.shift(); v.parent?.remove(v); } }
export function despegar(u) { for (const o of u.pegado || []) o.parent?.remove(o); u.pegado = []; }

// Una flecha o un virote que se queda clavado en alguien (se mueve con él, y se queda en el cuerpo si muere)
export function clavar(vista, obj, fin, dir, id, larga = 0.4) {
  const g = muneco(vista, id); if (!g || !g.visible || g.userData.horneado) { obj.parent?.remove(obj); return; }
  g.updateMatrixWorld(true); const e = entrada(g, fin, dir);
  obj.scale.setScalar(1); obj.position.copy(e.p).addScaledVector(dir, 0.13 - larga); obj.quaternion.setFromUnitVectors(X, dir); vista.ban.E.mundo.add(obj); obj.updateMatrixWorld(true); pegar(g, e.j, obj);
}
const geoHerida = new THREE.SphereGeometry(1, 8, 6);
function herida(g, e, dir, tam) { const o = new THREE.Mesh(geoHerida, matHerida()); o.position.copy(e.p); o.quaternion.setFromUnitVectors(X, dir); o.scale.set(0.012, tam, tam * (0.8 + Math.random() * 0.5)); g.parent.add(o); o.updateMatrixWorld(true); pegar(g, e.j, o); }
let _mh = null; const matHerida = () => _mh || (_mh = new THREE.MeshLambertMaterial({ color: 0x7d0a13 }));

export function herir(vista, e) {
  const C = vista.ban.C, soyYo = e.id === vista.miId, g = soyYo ? null : vista.ban.modelos.get(e.id), a = e.a ?? 0, f = cl(e.d / 70), z = m(e.z || 0) + (e.cb ? 1.62 : 1.18), x = m(e.x), y = m(e.y), tajo = e.como === 'cuchillo';
  if (soyYo) { C.golpe = { t: 0, a, f: 0.35 + f * 0.65 }; if (e.d > 8) sangrar(vista, x + Math.cos(a) * 0.3, z - 0.35, y + Math.sin(a) * 0.3, a, { n: 5 + f * 10, v: 2.6 }); return; }
  // sale por donde ha entrado (poco) y por detrás (el chorro)
  sangrar(vista, x + Math.cos(a) * 0.14, z, y + Math.sin(a) * 0.14, a, { n: 5 + f * 18, v: 2 + f * 2.8, abre: tajo ? 1.1 : 0.45, sube: 1.4, gordo: 0.9 + f * 0.4 });
  if (f > 0.25) sangrar(vista, x - Math.cos(a) * 0.16, z, y - Math.sin(a) * 0.16, a + PI, { n: 3 + f * 5, v: 1.4, abre: 0.8, sube: 1.2 });
  if (!g || !g.visible) return;
  const u = g.userData, r = u.reac; u.reac = { t: 0, a, f: Math.min(1.1, (0.3 + f * 0.8) + (r && r.t < 0.2 ? r.f * 0.35 : 0)), cab: !!e.cb, giro: tajo ? 1 : (Math.random() - 0.5) };
  g.updateMatrixWorld(true); const dir = V(Math.cos(a), 0, Math.sin(a)); herida(g, entrada(g, V(x + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.3), dir), dir, 0.022 + f * 0.03);
}
// El latigazo: se llama antes de colocar los brazos (así las manos no sueltan el arma)
export function reaccionar(g, dt) {
  const u = g.userData, r = u.reac; if (!r) return 0;
  r.t += dt; if (r.t > 0.5) { u.reac = null; return 0; }
  const k = r.f * (r.t < 0.07 ? Math.sin(r.t / 0.07 * PI / 2) : 1 - suave((r.t - 0.07) / 0.4)), rel = r.a + g.rotation.y, c = Math.cos(rel), s = Math.sin(rel), J = u.J, h = r.cab ? 1.5 : 1;
  J.raiz.position.x += c * 0.09 * k; J.raiz.position.z = s * 0.09 * k; J.raiz.position.y -= 0.06 * k;
  J.torso.rotation.z -= c * 0.3 * k; J.torso.rotation.x += s * 0.3 * k; J.pecho.rotation.z -= c * 0.2 * k; J.pecho.rotation.x += s * 0.2 * k; J.pecho.rotation.y += r.giro * 0.35 * k;
  // la cabeza va con retraso: primero se queda y luego sigue
  const kc = r.f * (r.t < 0.05 ? -0.4 * r.t / 0.05 : Math.sin(cl((r.t - 0.05) / 0.3) * PI)) * h; J.cabeza.rotation.z -= c * 0.42 * kc; J.cabeza.rotation.x += s * 0.42 * kc;
  J.musloI.rotation.z += 0.24 * k; J.rodillaI.rotation.z -= 0.34 * k; J.musloD.rotation.z -= 0.1 * k * c; J.rodillaD.rotation.z -= 0.26 * k;
  return r.t < 0.13 ? 1 : 0;       // el destello rojo del cuerpo
}
// si el golpe me lo dan a mí, la cámara da un tirón
export function sacudirCamara(vista, dt) {
  const C = vista.ban.C, q = C.golpe, E = vista.ban.E; if (!q) return; q.t += dt; if (q.t > 0.45) { C.golpe = null; return; }
  const k = q.f * (q.t < 0.05 ? q.t / 0.05 : 1 - suave((q.t - 0.05) / 0.4)), rel = q.a - vista.ban.mira.giro; E.camera.rotation.z -= Math.sin(rel) * 0.09 * k; E.camera.rotation.x += Math.cos(rel) * 0.055 * k;
}

// ============================================================
//  FORMAS DE CAER
//  Cada una es una lista de momentos: { t, pel: dónde está la cadera,
//  rot: [de lado, hacia delante/atrás, sobre sí mismo], P: postura }
//  Hacia dónde cae cada una: atrás (π), delante (0) o a su derecha (π/2).
// ============================================================
// P: piernas pi/pd [adelante, fuera, rodilla, tobillo, punta fuera] · manos mi/md [x, y, z del pecho, codo hacia x, y, z]
//    o brazos bi/bd [adelante, fuera, codo] · to, pe, cu, ca: giros de torso, pecho, cuello y cabeza
const EXT = 1.2;    // pie estirado (tumbado boca abajo)
const CAIDAS = {
  // --- hacia atrás ---
  espalda: { hacia: PI, k: [
    { t: 0.26, pel: [0.16, 0.76, 0], rot: [0, 0.5, 0], P: { pi: [0.6, 0.12, 0.6], pd: [0.25, 0.1, 0.5], bi: [1.5, 0.7, 0.5], bd: [1.15, 0.95, 0.35], pe: [0, 0, 0.2], ca: [0, 0, -0.35] } },
    { t: 0.66, cae: 1, pel: [0.62, 0.14, 0], rot: [0, 1.57, 0], P: { pi: [0.08, 0.26, 0.12, -0.35, 0.7], pd: [0.72, 0.42, 1.28, 0, 0.5], mi: [-0.1, 0.34, -0.66, 0, 1, 0], md: [-0.1, -0.02, 0.6, 0, 1, 0.3], cu: [0, 0.35, 0], ca: [0, 0.4, 0] } }] },
  pecho: { hacia: PI, k: [       // con una mano en la herida
    { t: 0.3, pel: [0.12, 0.74, 0], rot: [0.12, 0.3, 0], P: { pi: [0.7, 0.1, 0.9], pd: [0.2, 0.1, 0.6], md: [0.2, 0.08, 0.02, 0.1, -1, 0.7], bi: [1.0, 0.8, 0.6], pe: [0, 0, -0.35], ca: [0, 0, -0.35] } },
    { t: 0.86, cae: 1, pel: [0.5, 0.14, 0], rot: [0, 1.57, 0], P: { pi: [0.06, 0.16, 0.1, -0.35, 0.8], pd: [0.1, 0.34, 0.2, -0.35, 0.9], md: [0.2, 0.06, 0.03, 0, -0.5, 1], mi: [-0.1, 0.66, -0.42, 0, 0.4, -1], cu: [0, -0.3, 0], ca: [0, -0.55, 0] } }] },
  sentado: { hacia: PI, k: [     // se queda sentado y luego se desploma
    { t: 0.36, cae: 1, pel: [0.3, 0.17, 0], rot: [0, 0.28, 0], P: { pi: [1.35, 0.25, 0.5], pd: [1.45, 0.3, 0.35], bi: [0.5, 0.6, 0.3], bd: [0.4, 0.7, 0.4], pe: [0, 0, -0.35], ca: [0, 0, -0.5] } },
    { t: 0.72, pel: [0.31, 0.16, 0], rot: [0, 0.4, 0], P: { pi: [1.3, 0.25, 0.4], pd: [1.3, 0.3, 0.3], bi: [0.3, 0.4, 0.2], bd: [0.3, 0.4, 0.2], pe: [0, 0, -0.3], ca: [0, 0, -0.65] } },
    { t: 1.12, cae: 1, pel: [0.33, 0.14, 0], rot: [0, 1.57, 0], P: { pi: [0.12, 0.3, 0.1, -0.35, 0.8], pd: [0.95, 0.75, 1.65, 0, 0.8], mi: [-0.1, 0.6, -0.5, 0, 0.3, -1], md: [-0.1, 0.52, 0.56, 0, 0.3, 1], cu: [0, 0.2, 0], ca: [0, 0.65, 0] } }] },
  giro: { hacia: PI, k: [        // el golpe le da la vuelta y cae de bruces
    { t: 0.3, pel: [0.25, 0.8, 0], rot: [0.1, 0.2, 1.7], P: { pi: [0.7, 0.05, 0.9], pd: [-0.3, 0.1, 0.7], bi: [0.4, 1.4, 0.3], bd: [0.6, 1.3, 0.4], ca: [0, 0, -0.2] } },
    { t: 0.76, cae: 1, pel: [0.72, 0.14, 0], rot: [0, 1.57, 3.14], P: { pi: [-0.06, 0.16, 0.05, -EXT], pd: [0.35, 0.85, 1.1, -EXT], mi: [0.1, 0.62, -0.42, 0, 0.3, -1], md: [0.12, -0.12, 0.42, 0, 0.5, 1], cu: [0, 0.5, 0], ca: [0, 0.75, 0] } }] },
  // --- hacia delante ---
  bruces: { hacia: 0, k: [
    { t: 0.24, pel: [0.14, 0.78, 0], rot: [0, -0.42, 0], P: { pi: [0.75, 0.05, 0.8], pd: [-0.1, 0.05, 0.6], bi: [-0.5, 0.6, 0.3], bd: [-0.4, 0.7, 0.3], pe: [0, 0, 0.25], ca: [0, 0, 0.35] } },
    { t: 0.6, cae: 1, pel: [0.62, 0.14, 0], rot: [0, -1.57, 0], P: { pi: [-0.05, 0.14, 0.06, -EXT], pd: [0.4, 0.95, 1.25, -EXT], mi: [0.1, 0.66, -0.4, 0, 0.2, -1], md: [0.12, 0.1, 0.52, 0, 0.6, 1], cu: [0, -0.5, 0], ca: [0, -0.75, 0] } }] },
  plancha: { hacia: 0, k: [      // tieso, con los brazos pegados al cuerpo
    { t: 0.62, cae: 1, pel: [0.86, 0.14, 0], rot: [0, -1.57, 0], P: { pi: [-0.04, 0.05, 0.03, -EXT], pd: [-0.03, 0.12, 0.05, -EXT], mi: [0.02, -0.28, -0.34, 0, 0.2, -1], md: [0.02, -0.3, 0.3, 0, 0.2, 1], cu: [0, 0.45, 0], ca: [0, 0.7, 0] } }] },
  rodillas: { hacia: 0, k: [     // cae de rodillas, se queda un momento y se va de boca
    { t: 0.3, cae: 1, pel: [0.02, 0.5, 0], rot: [0, 0.06, 0], P: { pi: [0.1, 0.12, 1.62, -0.9], pd: [0.1, 0.16, 1.62, -0.9], bi: [0.3, 0.25, 0.3], bd: [0.2, 0.3, 0.3], pe: [0, 0, -0.1], ca: [0, 0, 0.2] } },
    { t: 0.8, pel: [0.02, 0.49, 0], rot: [0.05, -0.08, 0], P: { pi: [0.1, 0.12, 1.62, -0.9], pd: [0.1, 0.16, 1.62, -0.9], bi: [0.12, 0.12, 0.15], bd: [0.12, 0.12, 0.15], pe: [0, 0, -0.35], ca: [0, 0, -0.55] } },
    { t: 1.28, cae: 1, pel: [0.34, 0.2, 0.04], rot: [0.12, -1.42, 0], P: { pi: [0.55, 0.12, 1.5, -EXT], pd: [0.2, 0.3, 0.7, -EXT], mi: [0.1, -0.1, -0.4, 0, 0.5, -1], md: [0.12, 0.5, 0.5, 0, 0.2, 1], cu: [0, 0.4, 0], ca: [0, 0.8, 0] } }] },
  // --- de lado (a su derecha) ---
  lado: { hacia: PI / 2, k: [    // encogido
    { t: 0.28, pel: [0.14, 0.7, 0], rot: [0.45, 0, 0], P: { pi: [0.7, 0.1, 1.1], pd: [0.5, 0.05, 1.0], md: [0.24, 0.0, 0.02, 0, -1, 0.6], mi: [0.24, 0.05, -0.02, 0, -1, -0.6], pe: [0, 0, -0.35], ca: [0, 0, -0.3] } },
    { t: 0.74, cae: 1, pel: [0.5, 0.19, 0], rot: [1.57, 0, 0], P: { pi: [1.2, -0.12, 1.5, -0.3], pd: [0.8, 0.0, 1.3, -0.3], md: [0.34, 0.12, 0.12, 0.6, -0.6, 0], mi: [0.32, 0.02, 0.02, 0.2, -1, -0.4], to: [0, 0, -0.2], pe: [0.05, 0, -0.35], cu: [0.2, 0, -0.2], ca: [0.2, 0, -0.2] } }] },
  costado: { hacia: PI / 2, k: [  // estirado, con el brazo bajo la cabeza
    { t: 0.24, pel: [0.16, 0.78, 0], rot: [0.5, -0.1, 0], P: { pi: [0.2, 0.7, 0.3], pd: [0.3, -0.05, 0.6], bi: [0.5, 1.5, 0.3], bd: [0.2, 0.3, 0.5], ca: [-0.35, 0, 0] } },
    { t: 0.66, cae: 1, pel: [0.64, 0.19, 0], rot: [1.57, 0, 0], P: { pi: [0.6, 0.02, 0.75, -0.4], pd: [-0.12, 0.05, 0.25, -0.5], md: [0.06, 0.74, 0.3, 1, 0, 0.3], mi: [0.4, 0.1, 0.05, 0.3, -1, -0.5], cu: [0.12, 0.15, 0], ca: [0.1, 0.25, 0.1] } }] },
  // --- contra una pared: resbala hasta quedarse sentado ---
  pared: { hacia: PI, k: [
    { t: 0.16, pel: [0, 0.86, 0], rot: [0, 0.1, 0], P: { pi: [0.35, 0.1, 0.4], pd: [0.4, 0.12, 0.4], bi: [0.5, 0.9, 0.3], bd: [0.4, 1.0, 0.3], ca: [0, 0, 0.35] } },
    { t: 0.34, pel: [0, 0.8, 0], rot: [0, 0.05, 0], P: { pi: [0.6, 0.12, 0.75], pd: [0.65, 0.16, 0.7], bi: [0.2, 0.4, 0.2], bd: [0.2, 0.4, 0.2], ca: [0, 0, -0.2] } },
    { t: 1.05, pel: [0, 0.15, 0], rot: [0.03, 0.02, 0], P: { pi: [1.38, 0.24, 0.12, 0, 0.4], pd: [1.62, 0.3, 0.95, 0, 0.2], mi: [0.1, -0.33, -0.36, -0.5, 0.2, -1], md: [0.2, -0.33, 0.33, -0.5, 0.2, 1], pe: [0.08, 0, -0.12], cu: [0.2, 0.1, -0.35], ca: [0.25, 0.15, -0.45] } }] },
  // --- por los aires (bombas y minas) ---
  vuela: { hacia: 0, aire: 1, k: [
    { t: 0.42, alto: 1, pel: [0.55, 1.75, 0], rot: [0.5, -2.4, 0], P: { pi: [0.9, 0.5, 0.8], pd: [-0.4, 0.4, 0.9], bi: [1.8, 1.2, 0.5], bd: [2.4, 0.9, 0.3], pe: [0, 0, 0.3], ca: [0, 0, 0.3] } },
    { t: 0.95, cae: 1, pel: [1.5, 0.15, 0], rot: [0, -4.71, 0], P: { pi: [0.1, 0.5, 0.2, -0.35, 0.8], pd: [0.55, 0.6, 1.0, 0, 0.8], mi: [-0.1, 0.62, -0.46, 0, 0.3, -1], md: [-0.1, 0.18, 0.7, 0, 1, 0], cu: [0, 0.3, 0], ca: [0, 0.5, 0] } }] },
  revuelca: { hacia: 0, aire: 1, k: [
    { t: 0.4, alto: 1, pel: [0.5, 1.45, 0], rot: [1.2, -1.2, 1.2], P: { pi: [0.7, 0.7, 0.5], pd: [0.2, 0.5, 1.2], bi: [0.6, 1.7, 0.6], bd: [1.6, 1.4, 0.3], ca: [0, 0, -0.3] } },
    { t: 0.84, cae: 1, pel: [1.15, 0.17, 0], rot: [0, -1.57, 0], P: { pi: [0.3, 0.7, 0.9, -EXT], pd: [-0.05, 0.3, 0.1, -EXT], mi: [0.1, 0.05, -0.56, 0, 0.8, -1], md: [0.12, 0.7, 0.3, 0, 0.2, 1], cu: [0, 0.4, 0], ca: [0, 0.75, 0] } },
    { t: 1.24, pel: [1.55, 0.16, 0], rot: [0, -1.57, 3.05], P: { pi: [0.55, 0.45, 1.1, 0, 0.5], pd: [0.08, 0.4, 0.1, -0.35, 0.8], mi: [-0.1, 0.3, -0.62, 0, 1, 0], md: [-0.1, 0.62, 0.44, 0, 0.3, 1], cu: [0, 0.25, 0], ca: [0, 0.5, 0] } }] },
};
const GRUPO = { atras: ['espalda', 'pecho', 'sentado', 'giro', 'espalda', 'rodillas'], delante: ['bruces', 'rodillas', 'plancha', 'bruces'], lado: ['lado', 'costado', 'giro', 'lado', 'costado', 'rodillas'], aire: ['vuela', 'revuelca'] };

// coloca las juntas según P (esp = en espejo: lo de la izquierda a la derecha)
function posar(J, P, esp, varia) {
  const E = esp ? -1 : 1, L = (i) => (i ? 'D' : 'I');
  for (const n of JUNTAS) J[n].rotation.set(0, 0, 0);
  const gir = (n, v) => { if (v) J[n].rotation.set(v[0] * E, v[1] * E, v[2]); }; gir('torso', P.to); gir('pecho', P.pe); gir('cuello', P.cu); gir('cabeza', P.ca);
  for (let i = 0; i < 2; i++) {
    const de = esp ? 1 - i : i, s = i ? 1 : -1, p = de ? P.pd : P.pi, b = de ? P.bd : P.bi, h = de ? P.md : P.mi;
    if (p) { J['muslo' + L(i)].rotation.set(-s * (p[1] + varia(0.1)), -s * (p[4] || 0), p[0] + varia(0.06), 'XZY'); J['rodilla' + L(i)].rotation.set(0, 0, -Math.max(0, p[2] + varia(0.18))); J['tobillo' + L(i)].rotation.set(0, 0, p[3] || 0); }
    if (b) { J['hombro' + L(i)].rotation.set(-s * (b[1] + varia(0.2)), 0, b[0] + varia(0.2)); J['codo' + L(i)].rotation.set(0, 0, b[2]); }
    if (h) mano(J, i, V(h[0], h[1] + varia(0.08), h[2] * E), V(h[3], h[4], h[5] * E));
  }
}
// puntos del cuerpo que no pueden atravesar el suelo: [junta, x, y, z, radio]
const ARRIBA = [['cabeza', 0, 0.16, 0, 0.165], ['pecho', 0, 0.12, 0.05, 0.15], ['pecho', 0, 0.12, -0.05, 0.15], ['pecho', 0, 0.21, 0.19, 0.07], ['pecho', 0, 0.21, -0.19, 0.07]], ABAJO = [['cadera', 0, 0, 0.06, 0.125], ['cadera', 0, 0, -0.06, 0.125]];
const EXTREMOS = []; for (const l of ['I', 'D']) EXTREMOS.push(['codo' + l, 0, 0, 0, 0.05], ['muneca' + l, 0, -0.07, 0, 0.04], ['rodilla' + l, 0, 0, 0, 0.062], ['tobillo' + l, 0, -0.02, 0, 0.055], ['tobillo' + l, 0.14, -0.04, 0, 0.04]);
function masBajo(g, lista) { const J = g.userData.J; let b = 9; for (const [n, x, y, z, r] of lista) { _a.set(x, y, z).applyMatrix4(J[n].matrixWorld); b = Math.min(b, _a.y - g.position.y - r); } return b; }
function ponerRaiz(J, pel, q) { J.raiz.quaternion.copy(q); J.raiz.position.copy(pel).sub(_b.set(0, 0.9, 0).applyQuaternion(q)); }

// ============================================================
//  Morir
// ============================================================
function fondo(vista, x, y, z, ang, d) { return rayoMapa(vista.init.mapa, x, y, z + 26, { x: Math.cos(ang), y: Math.sin(ang), z: 0 }, d); }

export function morir(vista, e) {
  const B = vista.ban, C = B.C, E = B.E, soyYo = e.id === vista.miId; let g = soyYo ? miCuerpo(vista) : B.modelos.get(e.id); if (!g) return;
  const u = g.userData, J = u.J, azar = rnd(1 + e.s * 97 + 13), ang = e.a, espada = e.como === 'cuchillo', bomba = e.como === 'bomba' || e.como === 'mina', x = e.x, y = e.y, z = e.z || 0;
  terminar(vista, C.ultimo.get(e.id));
  if (soyYo) {
    despegar(u); g.position.set(m(x), m(z), m(y)); g.rotation.y = -e.r; if (!g.parent) E.mundo.add(g); M.animarPersonaje(g, 0, 0.016); const f = B.foto && B.foto.j.find((q) => q.id === e.id);
    u.mano.clear(); u.mano.position.set(0.3, 1.2, 0.2); u.mano.add((f && B.enMano && B.enMano(f)) || M.modeloArma((f && f.ar) || 'rifle', f && (B.tono ? B.tono(f.eq) : f.eq))); u.enMano = null;
    if (e.como === 'arco' || e.como === 'ballesta') { const o = e.como === 'arco' ? M.flechaModelo(1.5) : M.viroteModelo(1.5); g.updateMatrixWorld(true); clavar2(vista, g, o, V(m(x), m(z) + (e.cb ? 1.62 : 1.2), m(y)), V(Math.cos(ang), -0.08, Math.sin(ang)).normalize(), e.como === 'arco' ? 0.4 : 0.25); }
  } else if (e.como === 'ballesta' || e.como === 'arco') u.flechaMortal = true;
  if (u.opacAnt !== undefined && u.opacAnt !== 1) { u.opacAnt = 1; g.traverse((o) => { if (o.material && !o.isSprite) { o.material.transparent = !!o.material.userData.transAnt; o.material.opacity = 1; } }); }      // si era invisible, se le ve al caer
  g.visible = true; g.position.set(m(x), m(z), m(y)); u.reac = null; u.atq = null; if (u.estela) { u.estela.quitar(); u.estela = null; }
  u.nombreSp.visible = false; if (u.sombra) u.sombra.visible = false; if (u.laser) u.laser.visible = false; u.mat.emissive?.setHex(0); soltar(u);
  const c = { id: e.id, g, t: 0, fase: 'cae', x, y, z, suelo: 0, yo: soyYo, arma: soltarArma(vista, g, ang, azar) };
  // ---- ¿cómo cae? según de dónde viene el golpe respecto a hacia dónde miraba ----
  const yaw = -g.rotation.y; let rel = ang - yaw; while (rel > PI) rel -= 2 * PI; while (rel < -PI) rel += 2 * PI;
  const esp = Math.abs(rel) > 0.75 && Math.abs(rel) < 2.4 ? rel < 0 : azar() < 0.5, varia = (k) => (azar() - 0.5) * 2 * k;
  let hacia = ang + varia(0.3), nombre;
  const libre = (a) => fondo(vista, x, y, z, a, 110), detras = libre(ang);
  if (bomba) nombre = GRUPO.aire[Math.floor(azar() * 2)];
  else if (Math.abs(rel) > 2.2 && detras < 58 && detras > 8 && !espada) { nombre = 'pared'; hacia = ang; }
  else { const L = GRUPO[Math.abs(rel) > 2.3 ? 'atras' : Math.abs(rel) < 0.85 ? 'delante' : 'lado']; nombre = L[Math.floor(azar() * L.length)]; if (e.cb && azar() < 0.4) nombre = Math.abs(rel) < 1.2 ? 'plancha' : 'espalda'; }
  if (nombre !== 'pared') { // que no caiga atravesando una pared ni en el aire al borde de algo
    const pide = bomba ? 95 : 76; let mejor = -1, h0 = hacia;
    for (const d of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6, PI]) { const a = h0 + d, L = libre(a), s = sueloBan(vista.init.mapa, x + Math.cos(a) * 48, y + Math.sin(a) * 48, z + 14), nota = Math.min(L, pide) - (Math.abs(s - sueloBan(vista.init.mapa, x, y, z + 14)) > 12 ? 30 : 0) - Math.abs(d) * 3; if (nota > mejor) { mejor = nota; hacia = a; } }
  }
  c.nombre = nombre; const F = CAIDAS[nombre], fuerza = (e.como === 'sniper' || e.como === 'escopeta' ? 1.25 : 1) * (bomba ? 0.85 + azar() * 0.5 : 1);
  // giro de la caída: la forma está pensada hacia F.hacia; se gira para que vaya hacia donde toca
  const base = (F.hacia === PI / 2 && esp ? -PI / 2 : F.hacia), th = -((hacia - yaw) - base), Rth = new THREE.Quaternion().setFromAxisAngle(Y, th), dx = Math.cos(hacia - yaw), dz = Math.sin(hacia - yaw), corto = nombre === 'pared' ? 1 : Math.min(1, Math.max(0.35, (libre(hacia) - 30) / 46));
  // ---- posturas de salida y clave ----
  const guarda = () => Object.fromEntries(JUNTAS.map((n) => [n, J[n].quaternion.clone()]));
  J.raiz.rotation.set(0, 0, 0); const raizY = J.raiz.position.y; const K = [{ t: 0, pel: V(J.raiz.position.x, 0.9 + raizY, J.raiz.position.z), q: new THREE.Quaternion(), J: guarda() }];
  g.updateMatrixWorld(true);
  if (espada) return partir(vista, e, c, K, azar, varia, guarda);
  const pasos = F.k, final = pasos.length - 1;
  pasos.forEach((k, n) => {
    posar(J, k.P, esp, n === final ? varia : () => 0);
    const s = esp ? -1 : 1, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(k.rot[0] * s, k.rot[2] * s, k.rot[1], 'XZY'));
    if (n === final) q.multiply(_q.setFromAxisAngle(Y, varia(0.12)));
    q.premultiply(Rth);
    const lejos = (nombre === 'pared' ? Math.max(0, m(detras) - 0.17) * suave(k.t / 0.16) : k.pel[0] * fuerza * corto), pel = V(dx * lejos, k.pel[1] * (k.alto ? 0.85 + azar() * 0.3 : 1), dz * lejos);
    if (n === final || k.pel[1] < 0.6) apoyar(g, pel, q, n === final && nombre !== 'pared');
    K.push({ t: k.t * (n === final || F.aire ? 1 : 0.92 + azar() * 0.2), cae: k.cae, pel, q, J: guarda(), aire: F.aire });
  });
  c.K = K; c.fin = K[K.length - 1].t; const f = K[K.length - 1].pel; prepararSuelo(vista, c, _a.copy(f).applyAxisAngle(Y, g.rotation.y));
  const px = g.position.x + _a.x, pz = g.position.z + _a.z; c.px = px; c.pz = pz;
  sangrar(vista, g.position.x + Math.cos(ang) * 0.15, m(z) + (e.cb ? 1.6 : 1.15), g.position.z + Math.sin(ang) * 0.15, ang, { n: bomba ? 40 : 26, v: bomba ? 5 : 4, abre: bomba ? 3 : 0.6, sube: bomba ? 4 : 2.2, gordo: 1.25 });
  const cab = V(0, 0.55, 0).applyQuaternion(K[K.length - 1].q).applyAxisAngle(Y, g.rotation.y); if (nombre !== 'pared') cab.multiplyScalar(0.55); else cab.set(0, 0, 0);
  charco(vista, px + cab.x, pz + cab.z, c.suelo, 0.5 + azar() * 0.25, c.fin + 0.1, 6);
  registrar(vista, c); colocar(c, 0);
}
const _ev = V(), _ej = V();
// sube o baja la cadera (y la inclina un poco) hasta que el cuerpo descansa en el suelo: pecho y cadera, los dos
function apoyar(g, pel, q, inclina) {
  const J = g.userData.J; ponerRaiz(J, pel, q); J.raiz.updateWorldMatrix(true, true);
  if (inclina) for (let v = 0; v < 4; v++) {
    const a = masBajo(g, ARRIBA), b = masBajo(g, ABAJO), dif = a - b; if (Math.abs(dif) < 0.008) break;
    _ev.set(0, 1, 0).applyQuaternion(q); _ej.set(_ev.x, 0, _ev.z); if (_ej.lengthSq() < 0.01) break; _ej.normalize(); _ej.crossVectors(_ej, Y).normalize();      // eje horizontal perpendicular al cuerpo
    q.premultiply(_q.setFromAxisAngle(_ej, -Math.max(-0.2, Math.min(0.2, dif / 0.42)))); ponerRaiz(J, pel, q); J.raiz.updateWorldMatrix(true, true);
  }
  pel.y -= Math.min(masBajo(g, ARRIBA), masBajo(g, ABAJO), masBajo(g, EXTREMOS)); ponerRaiz(J, pel, q);
}
function prepararSuelo(vista, c, off) { c.suelo = m(sueloBan(vista.init.mapa, c.x + off.x * 40, c.y + off.z * 40, c.z + 14)); c.vy = 0; }
function registrar(vista, c) {
  const C = vista.ban.C; C.cuerpos.push(c); C.ultimo.set(c.id, c); c.g.userData.cayendo = c;
  // si hay demasiados para este móvil, los más antiguos (con sus charcos) se van antes
  const quedan = C.cuerpos.filter((q) => q.fase === 'cae' || (q.fase === 'quieto' && q.edad < DURA - 1.3)); for (let k = 0; k < quedan.length - maximo(); k++) if (quedan[k].fase === 'quieto') quedan[k].edad = DURA - 1.3;
  const ch = C.charcos.filter((q) => q.t < q.dura - 1.5); for (let k = 0; k < ch.length - maximo() * 1.4; k++) ch[k].t = Math.max(ch[k].t, ch[k].dura - 1.5);
}
function clavar2(vista, g, o, p, dir, larga) { const e = entrada(g, p, dir); o.position.copy(e.p).addScaledVector(dir, 0.13 - larga); o.quaternion.setFromUnitVectors(X, dir); vista.ban.E.mundo.add(o); o.updateMatrixWorld(true); pegar(g, e.j, o); }

// El arma se le cae de las manos
function soltarArma(vista, g, ang, azar) {
  const u = g.userData, a = u.mano.children[0]; if (!a) return null; if (u.pistola2) { u.pistola2.parent?.remove(u.pistola2); u.pistola2 = null; }
  g.updateMatrixWorld(true); vista.ban.E.mundo.attach(a); u.enMano = null; const w = ang + (azar() - 0.5) * 2.4, v = 0.8 + azar() * 1.3;
  return { o: a, v: V(Math.cos(w) * v, 1.1 + azar() * 1.2, Math.sin(w) * v), w: V((azar() - 0.5) * 14, (azar() - 0.5) * 9, (azar() - 0.5) * 14), quieta: false, giro: azar() * 7 };
}
function moverArma(vista, a, dt) {
  if (!a || a.quieta) return; const o = a.o; a.v.y -= 10 * dt;
  const nx = o.position.x + a.v.x * dt, nz = o.position.z + a.v.z * dt; if (rayoMapa(vista.init.mapa, o.position.x * 40, o.position.z * 40, o.position.y * 40, { x: Math.sign(a.v.x), y: 0, z: 0 }, 8) > 7) o.position.x = nx; else a.v.x = 0; if (rayoMapa(vista.init.mapa, o.position.x * 40, o.position.z * 40, o.position.y * 40, { x: 0, y: Math.sign(a.v.z), z: 0 }, 8) > 7) o.position.z = nz; else a.v.z = 0;
  o.position.y += a.v.y * dt; _q.setFromEuler(new THREE.Euler(a.w.x * dt, a.w.y * dt, a.w.z * dt)); o.quaternion.premultiply(_q);
  const s = suelo(vista, o.position.x, o.position.z, o.position.y + 0.3) + 0.045;
  if (a.v.y < 0 && o.position.y < s + 0.25) { // acaba tumbada
    _q2.setFromEuler(new THREE.Euler(PI / 2, a.giro, 0, 'YXZ')); o.quaternion.slerp(_q2, Math.min(1, dt * 22)); }
  if (o.position.y <= s) { o.position.y = s; if (a.v.y < -1.2) { a.v.y *= -0.22; a.v.x *= 0.5; a.v.z *= 0.5; a.w.multiplyScalar(0.3); } else { a.quieta = true; o.quaternion.copy(_q2.setFromEuler(new THREE.Euler(PI / 2, a.giro, 0, 'YXZ'))); } }
}

// ------------------------------------------------------------
//  Colocar el cuerpo en el instante t de su caída
// ------------------------------------------------------------
const RETRASO = { cabeza: 0.05, cuello: 0.03, hombroI: 0.05, hombroD: 0.07, codoI: 0.09, codoD: 0.1, munecaI: 0.1, munecaD: 0.1, rodillaI: 0.03, rodillaD: 0.04, tobilloI: 0.06, tobilloD: 0.06 };
const facil = (k, b) => (b.cae ? k * k * (1.35 - 0.35 * k) : suave(k));
function colocar(c, t) {
  const g = c.g, J = g.userData.J, K = c.K; let n = 0; while (n < K.length - 2 && t > K[n + 1].t) n++;
  const a = K[n], b = K[n + 1], D = b.t - a.t, k = cl((t - a.t) / D), f = facil(k, b);
  _a.copy(a.pel).lerp(b.pel, b.aire ? k : f); if (b.aire) { if (b.cae) _a.y = a.pel.y + (b.pel.y - a.pel.y) * k * k; else _a.y = a.pel.y + (b.pel.y - a.pel.y) * (1 - (1 - k) * (1 - k)); }
  _q2.copy(a.q).slerp(b.q, b.aire ? k : f);
  // al dar contra el suelo rebota un poquito
  const tras = t - K[K.length - 1].t; if (tras > 0 && tras < 0.22) _a.y += Math.sin(tras / 0.22 * PI) * 0.035;
  ponerRaiz(J, _a, _q2);
  for (const j of JUNTAS) { // cada parte va un poco por detrás de la cadera: cabeza, brazos y manos llegan los últimos
    const r = RETRASO[j] || 0; let tt = t - r, i = 0; while (i < K.length - 2 && tt > K[i + 1].t) i++; const p = K[i], q = K[i + 1]; J[j].quaternion.copy(p.J[j]).slerp(q.J[j], facil(cl((tt - p.t) / (q.t - p.t)), q));
  }
  if (g.userData.falda) M.moverFalda?.(g.userData);
}

// ============================================================
//  PARTIDO POR LA MITAD (espada)
// ============================================================
function tapa(padre, y, rx, rz, arriba) { const g = new THREE.CircleGeometry(1, 22); g.rotateX(arriba ? -PI / 2 : PI / 2); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: texCorte(), emissive: 0x2a0204 })); o.scale.set(rx, 1, rz); o.position.y = y; padre.add(o); return o; }
function partir(vista, e, c, K, azar, varia, guarda) {
  const g = c.g, u = g.userData, J = u.J, ang = e.a, yaw = -g.rotation.y, s = azar() < 0.5 ? 1 : -1;
  c.partido = true; c.nombre = 'corte'; c.K = K;
  // la mitad de arriba pasa a ir por su cuenta
  const sup = c.sup = new THREE.Group(); g.add(sup); sup.position.copy(g.worldToLocal(J.torso.getWorldPosition(V()))); sup.quaternion.copy(J.torso.getWorldQuaternion(new THREE.Quaternion())).premultiply(g.getWorldQuaternion(new THREE.Quaternion()).invert());
  if (u.real && u.real.partir) u.real.partir(true);
  sup.add(J.torso); J.torso.position.set(0, 0, 0); J.torso.quaternion.identity(); K[0].J.torso = new THREE.Quaternion();
  c.tapas = [tapa(J.cadera, 0.33, 0.137, 0.19, true), tapa(J.pecho, -0.018, 0.137, 0.19, false)];
  if (u.real) { c.tapas[0].position.y = 0.17; c.tapas[1].position.y = -0.1; for (const o of c.tapas) o.scale.set(0.1, 1, 0.135); }
  // hacia dónde va cada mitad: arriba, con el tajo (de lado y hacia atrás); abajo, se queda y se derrumba hacia el otro lado
  const libre = (a) => fondo(vista, c.x, c.y, c.z, a, 90); let aS = ang + s * (0.7 + azar() * 0.5), aI = ang - s * (1.1 + azar() * 0.9);
  for (const d of [0, 0.6, -0.6, 1.2, -1.2, 2, -2, 3]) if (libre(aS + d) > 62) { aS += d; break; } for (const d of [0, 0.6, -0.6, 1.2, -1.2, 2, -2]) if (libre(aI + d) > 60) { aI += d; break; }
  const rS = aS - yaw, rI = aI - yaw, dS = V(Math.cos(rS), 0, Math.sin(rS)), dI = V(Math.cos(rI), 0, Math.sin(rI));
  // ---- arriba: de espaldas o de bruces ----
  const S0 = { t: 0, p: sup.position.clone(), q: sup.quaternion.clone(), J: K[0].J }, boca = azar() < 0.6, S = [S0];
  const eje = V(dS.z, 0, -dS.x);     // eje sobre el que vuelca hacia dS
  const vuelco = (q0, a) => new THREE.Quaternion().setFromAxisAngle(eje, a).multiply(q0);
  posar(J, { bi: [1.3, 1.1, 0.5], bd: [0.9, 1.3, 0.4], pe: [0, 0, 0.1], ca: [0, 0, -0.3] }, s < 0, varia); S.push({ t: 0.27, p: S0.p.clone().addScaledVector(dS, 0.2).add(V(0, 0.05, 0)), q: vuelco(S0.q, 0.45), J: guarda() });
  // orientación final: tumbado hacia dS, boca arriba (la espalda abajo) o boca abajo
  posar(J, boca ? { mi: [-0.1, 0.56, -0.52, 0, 0.3, -1], md: [-0.1, -0.02, 0.58, 0, 1, 0.3], cu: [0, 0.3, 0], ca: [0, 0.45, 0] } : { mi: [0.1, 0.64, -0.4, 0, 0.2, -1], md: [0.12, 0.02, 0.5, 0, 0.6, 1], cu: [0, 0.45, 0], ca: [0, 0.75, 0] }, s < 0, varia);
  const qf = new THREE.Quaternion().setFromAxisAngle(Y, -(rS - (boca ? PI : 0))).multiply(_q.setFromAxisAngle(V(0, 0, 1), boca ? PI / 2 : -PI / 2)), pf = S0.p.clone().addScaledVector(dS, 0.62 + azar() * 0.2); pf.y = 0.16;
  sup.position.copy(pf); sup.quaternion.copy(qf); sup.updateMatrixWorld(true);
  for (let v = 0; v < 3; v++) { const a = masBajo(g, [ARRIBA[0]]), b = masBajo(g, ARRIBA.slice(1, 3)); _ej.crossVectors(dS, Y).normalize(); const dif = a - b; if (Math.abs(dif) < 0.01) break; qf.premultiply(_q.setFromAxisAngle(_ej, -Math.max(-0.2, Math.min(0.2, dif / 0.35)))); sup.quaternion.copy(qf); sup.updateMatrixWorld(true); }
  pf.y -= Math.min(masBajo(g, ARRIBA), masBajo(g, EXTREMOS.filter(([n]) => /codo|muneca/.test(n)))); S.push({ t: 0.72, cae: 1, p: pf, q: qf, J: guarda() }); c.S = S;
  sup.position.copy(S0.p); sup.quaternion.copy(S0.q);
  // ---- abajo: aguanta de pie, dobla las rodillas y cae ----
  const Kf = (t, cae, pel, q, P) => { posar(J, P, s > 0, varia); if (pel.y < 0.6) { ponerRaiz(J, pel, q); J.raiz.updateWorldMatrix(true, true); pel.y -= Math.min(masBajo(g, ABAJO), masBajo(g, EXTREMOS.filter(([n]) => /rodilla|tobillo/.test(n)))); } K.push({ t, cae, pel, q, J: guarda() }); };
  Kf(0.3, 0, V(0, 0.86, 0), new THREE.Quaternion(), { pi: [0.12, 0.08, 0.25], pd: [0.05, 0.08, 0.2] });
  Kf(0.72, 1, V(0.02, 0.5, 0), new THREE.Quaternion().setFromAxisAngle(V(dI.z, 0, -dI.x), 0.12), { pi: [0.12, 0.14, 1.62, -0.9], pd: [0.1, 0.2, 1.6, -0.9] });
  const at = azar() < 0.5, qi = new THREE.Quaternion().setFromAxisAngle(Y, -(rI - (at ? PI : 0))).multiply(_q.setFromAxisAngle(V(0, 0, 1), at ? PI / 2 : -PI / 2)).multiply(_q2.setFromAxisAngle(Y, varia(0.5)));
  Kf(1.2, 1, dI.clone().multiplyScalar(0.36).add(V(0, 0.15, 0)), qi, at ? { pi: [0.5, 0.35, 1.2, 0, 0.5], pd: [0.1, 0.3, 0.2, -0.35, 0.8] } : { pi: [0.45, 0.5, 1.3, -EXT], pd: [0.0, 0.25, 0.35, -EXT] });
  c.fin = 1.2; prepararSuelo(vista, c, V(0, 0, 0)); const T = g.position, w = m(c.z) + 1.18;
  // ---- mucha sangre: el abanico del tajo, el chorro de la mitad de abajo y dos charcos ----
  sangrar(vista, T.x, w, T.z, aS, { n: 46, v: 5.2, abre: 0.55, sube: 1.8, gordo: 1.5 }); sangrar(vista, T.x, w, T.z, aS + PI, { n: 18, v: 2.6, abre: 0.9, sube: 1.6, gordo: 1.2 });
  c.chorro = 0.75; c.dS = aS;
  const a = V(pf.x, 0, pf.z).applyAxisAngle(Y, g.rotation.y), b = dI.clone().multiplyScalar(0.75).applyAxisAngle(Y, g.rotation.y);
  charco(vista, T.x + a.x * 0.8, T.z + a.z * 0.8, c.suelo, 0.72, 0.65, 5); charco(vista, T.x + b.x, T.z + b.z, c.suelo, 0.62, 1.1, 5);
  c.px = T.x + a.x * 0.5; c.pz = T.z + a.z * 0.5; registrar(vista, c); colocarPartido(c, 0);
}
const DE_ARRIBA = new Set(['torso', 'pecho', 'cuello', 'cabeza', 'hombroI', 'codoI', 'munecaI', 'hombroD', 'codoD', 'munecaD']);
function colocarPartido(c, t) {
  const J = c.g.userData.J, tramoDe = (K, t) => { let n = 0; while (n < K.length - 2 && t > K[n + 1].t) n++; const a = K[n], b = K[n + 1]; return [a, b, facil(cl((t - a.t) / (b.t - a.t)), b)]; };
  { const [a, b, f] = tramoDe(c.K, t); _a.copy(a.pel).lerp(b.pel, f); _q2.copy(a.q).slerp(b.q, f); const tr = t - c.fin; if (tr > 0 && tr < 0.2) _a.y += Math.sin(tr / 0.2 * PI) * 0.025; ponerRaiz(J, _a, _q2); }
  { const [a, b, f] = tramoDe(c.S, t); c.sup.position.copy(a.p).lerp(b.p, f); c.sup.quaternion.copy(a.q).slerp(b.q, f); const tr = t - 0.72; if (tr > 0 && tr < 0.22) c.sup.position.y += Math.sin(tr / 0.22 * PI) * 0.045; }
  for (const j of JUNTAS) { const [a, b, f] = tramoDe(DE_ARRIBA.has(j) ? c.S : c.K, t - (RETRASO[j] || 0)); J[j].quaternion.copy(a.J[j]).slerp(b.J[j], f); }
}

// ============================================================
//  Cada fotograma
// ============================================================
export function actualizar(vista, dt) {
  const B = vista.ban, C = B.C, E = B.E; moverSangre(vista, dt);
  for (const c of C.cuerpos) {
    moverArma(vista, c.arma, dt);
    if (c.fase === 'cae') {
      if (c.horno) { c.t += dt; hornear(vista, c); continue; }
      const antes = c.t; c.t += dt; (c.partido ? colocarPartido : colocar)(c, c.t);
      // si muere en alto (saltando, en una escalera, al borde), cae hasta el suelo de verdad
      if (c.g.position.y > c.suelo + 0.001 && (c.t > 0.12 || c.partido)) { c.vy -= 12 * dt; c.g.position.y = Math.max(c.suelo, c.g.position.y + c.vy * dt); }
      const u = c.g.userData; if (u.real) u.real.actualizar();
      if (!c.partido) { c.g.updateMatrixWorld(true); const b = Math.min(masBajo(c.g, ARRIBA), masBajo(c.g, ABAJO), masBajo(c.g, EXTREMOS)); if (b < 0) { u.J.raiz.position.y -= b; c.g.updateMatrixWorld(true); if (u.real) u.real.actualizar(); } }
      else if (c.chorro > 0) { c.chorro -= dt; const p = c.tapas[0].getWorldPosition(_a); if (Math.random() < 0.75) sangrar(vista, p.x, p.y + 0.03, p.z, Math.random() * 7, { n: 4, v: 0.9, abre: 3, sube: 2.7 * cl(c.chorro + 0.35), gordo: 1.1 }); }
      if (antes < c.fin && c.t >= c.fin) { vista.modo.alCaer?.(vista, c); if (!c.partido) sangrar(vista, c.px, c.suelo + 0.14, c.pz, Math.random() * 7, { n: 6, v: 1.3, abre: 3, sube: 0.9 }); }
      if (c.t > c.fin + 0.45 && c.g.position.y <= c.suelo + 0.001) hornear(vista, c);
    } else if (c.fase === 'quieto') {
      c.edad += dt; if (c.edad > DURA - 1.3) { const k = suave((c.edad - DURA + 1.3) / 1.3); c.obj.position.y = -0.42 * k; if (c.arma) c.arma.o.position.y -= dt * 0.12 * k; } if (c.edad >= DURA) quitar(E, c);
    }
  }
  C.cuerpos = C.cuerpos.filter((c) => c.fase !== 'fuera');
}
function quitar(E, c) { c.fase = 'fuera'; if (c.obj) { E.mundo.remove(c.obj); for (const o of c.obj.children) { o.geometry.dispose(); if (o.userData.propio) o.material.dispose(); } } if (c.arma) { E.mundo.remove(c.arma.o); c.arma.o.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); } }
// si reaparece antes de tiempo (o se va), se acaba la caída de golpe
export function terminar(vista, c) { if (c && c.fase === 'cae') { c.t = c.fin + 1; (c.partido ? colocarPartido : colocar)(c, c.t); c.g.position.y = c.suelo; if (c.g.userData.real) c.g.userData.real.actualizar(); hornear(vista, c, true); } }

// ------------------------------------------------------------
//  Cuando ya no se mueve: se convierte en una sola figura quieta
//  (3 o 4 piezas en vez de 40) y el muñeco queda libre para que su
//  dueño reaparezca con él
// ------------------------------------------------------------
function hornear(vista, c, deGolpe = false) {
  c.horno = c.horno || cocer(vista, c); const t = performance.now(); while (!c.horno.next().done) if (!deGolpe && performance.now() - t > 2.5) return;
  c.horno = null;
}
function* cocer(vista, c) {
  const g = c.g, u = g.userData, E = vista.ban.E; g.updateMatrixWorld(true);
  const lotes = new Map(), ver = (o) => { if (!o.visible || o.isSprite || o === u.nombreSp || o === u.extra || o === u.mano) return; if (o.isMesh && !Array.isArray(o.material) && o.geometry.attributes.position) { const mt = o.material, lam = (mt.isMeshLambertMaterial || (mt.isMeshStandardMaterial && !mt.map)) && !mt.alphaTest, k = lam ? ['L', mt.map?.uuid, mt.transparent && mt.opacity < 1 ? mt.opacity : 1, mt.side].join('|') : mt.uuid; if (!lotes.has(k)) lotes.set(k, { mt, lam, l: [] }); lotes.get(k).l.push(o); } for (const h of o.children) ver(h); };
  ver(g); const obj = new THREE.Group(), v = V(), nm = new THREE.Matrix3(); yield;
  for (const { mt, lam, l } of lotes.values()) {
    const pos = [], nor = [], uv = [], col = [], idx = []; let base = 0;
    for (const o of l) {
      const G = o.geometry, P = G.attributes.position, N = G.attributes.normal, U = G.attributes.uv, K = o.material.vertexColors && G.attributes.color, piel = o.isSkinnedMesh; nm.getNormalMatrix(o.matrixWorld);
      _c.setHex(0xffffff); if (lam) { _c.copy(o.material.color); if (o.material.emissive) { _c.r = Math.min(1, _c.r + o.material.emissive.r * 0.6); _c.g = Math.min(1, _c.g + o.material.emissive.g * 0.6); _c.b = Math.min(1, _c.b + o.material.emissive.b * 0.6); } }
      const tinte = _c.clone();
      for (let k = 0; k < P.count; k++) { if (piel) o.getVertexPosition(k, v); else v.fromBufferAttribute(P, k); v.applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); if (N && !piel) { v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); } else nor.push(0, 1, 0); uv.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); if (lam) { if (K) col.push(_c.r * K.getX(k), _c.g * K.getY(k), _c.b * K.getZ(k)); else col.push(_c.r, _c.g, _c.b); } if (k % 400 === 399) { yield; _c.copy(tinte); } }
      const I = G.index, a = Math.max(0, G.drawRange.start), z = Math.min(I ? I.count : P.count, a + G.drawRange.count); for (let k = a; k < z; k++) idx.push((I ? I.getX(k) : k) + base); base += P.count;
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (lam) q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(idx); if (l[0].isSkinnedMesh) q.computeVertexNormals(); q.computeBoundingSphere();
    const o = new THREE.Mesh(q, lam ? new THREE.MeshLambertMaterial({ vertexColors: true, map: mt.map || null, side: mt.side, transparent: mt.transparent && mt.opacity < 1, opacity: mt.opacity }) : mt); o.userData.propio = lam; obj.add(o);
  }
  E.mundo.add(obj); c.obj = obj; c.edad = c.t; c.fase = 'quieto'; c.g = null; c.K = c.S = null;
  // devolver el muñeco como estaba
  despegar(u); if (c.partido) { const J = u.J; J.cadera.add(J.torso); J.torso.position.set(0, 0.06, 0); g.remove(c.sup); for (const t of c.tapas) { t.parent?.remove(t); t.geometry.dispose(); t.material.dispose(); } if (u.real && u.real.partir) u.real.partir(false); c.sup = c.tapas = null; }
  const J = u.J; for (const n of JUNTAS) J[n].rotation.set(0, 0, 0, 'XYZ'); J.raiz.rotation.set(0, 0, 0); J.raiz.position.set(0, 0, 0); J.cuello.position.x = 0; g.visible = false; u.cayendo = null; if (c.yo) E.mundo.remove(g);
}

// ============================================================
//  Tu propio cuerpo (en primera persona no existe: se prepara
//  escondido para que esté listo cuando haga falta)
// ============================================================
export function miCuerpo(vista) {
  const B = vista.ban, C = B.C; if (C.mio) return C.mio; const info = vista.jugadoresSala.get(vista.miId), f = B.foto && B.foto.j.find((q) => q.id === vista.miId); if (!info || !f) return null;
  const color = B.color ? B.color(f.eq) : f.eq === 'rojo' ? '#ff4d6d' : '#4cc9f0'; C.mio = M.crearPersonaje(info.color, info.nombre, color, info.quien); M.vestirJugador(C.mio, info, color); M.animarPersonaje(C.mio, 0, 0.016); C.mio.visible = false; return C.mio;
}
// Cámara al morir: desde atrás y arriba, mirando tu cuerpo (se puede girar arrastrando)
export function camaraMuerte(vista, yo, dt) {
  const B = vista.ban, C = B.C, E = B.E, c = C.ultimo.get(vista.miId); if (!c || c.fase === 'fuera') return false;
  const x = c.px, z = c.pz, y = c.suelo + 0.35, a = B.mira.giro, quiere = 3.1, inc = Math.max(0.32, Math.min(1.1, 0.55 - B.mira.incl * 0.7)), L = m(rayoMapa(vista.init.mapa, x * 40, z * 40, c.suelo * 40 + 60, { x: -Math.cos(a), y: -Math.sin(a), z: 0 }, quiere * 40)) - 0.25, d = Math.max(0.5, Math.min(quiere * Math.cos(inc), L));
  _a.set(x - Math.cos(a) * d, y + quiere * Math.sin(inc), z - Math.sin(a) * d); C.cam = C.cam && c.camOk ? C.cam.lerp(_a, Math.min(1, dt * 6)) : V(E.camera.position.x, E.camera.position.y, E.camera.position.z).lerp(_a, 0.25); c.camOk = true;
  E.camera.position.copy(C.cam); E.camera.lookAt(x, y, z); return true;
}
