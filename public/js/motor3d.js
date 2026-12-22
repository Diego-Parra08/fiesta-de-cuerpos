// ============================================================
//  motor3d.js — Lo común de los modos en PRIMERA PERSONA
// ------------------------------------------------------------
//  Usa Three.js (public/js/lib) para dibujar en 3D lo que el
//  servidor simula en 2D (ver compartido/fps.mjs):
//    · una capa <canvas id="lienzo3d"> DEBAJO del lienzo normal
//      (el lienzo normal se deja transparente y sirve para el HUD:
//      mirilla, minimapa, vida, munición…)
//    · construir el mapa (paredes, árboles, torres…)
//    · personajes 3D con el color de cada jugador
//    · armas (en tu mano, vista en primera persona) y efectos
//    · mirar arrastrando el dedo por la mitad derecha
// ============================================================

import * as THREE from './lib/three.module.min.js';
import { ESCALA, ALTO_PARED, OJOS } from './compartido/fps.mjs';

export { THREE };
export const m = (px) => px / ESCALA;   // px del mundo -> metros

// ============================================================
//  Escena (una sola, se reutiliza)
// ============================================================
let unica = null;

export function escena3d() {
  if (unica) {
    unica.canvas.classList.remove('oculto');
    limpiar(unica);
    return unica;
  }
  const canvas = document.createElement('canvas');
  canvas.id = 'lienzo3d';
  const lienzo = document.getElementById('lienzo');
  lienzo.parentElement.insertBefore(canvas, lienzo);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 2, 0.05, 220);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.25));
  const sol = new THREE.DirectionalLight(0xffffff, 1.3);
  sol.position.set(30, 60, 20);
  scene.add(sol);
  const mundo = new THREE.Group();
  scene.add(mundo);
  const mano = new THREE.Group();     // arma en primera persona (va pegada a la cámara)
  camera.add(mano);
  unica = { canvas, renderer, scene, camera, mundo, mano, efectos: [], ancho: 0, alto: 0 };
  return unica;
}

function liberar(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => { mt.map?.dispose(); mt.dispose(); });
  });
}

export function limpiar(E) {
  E.camSuave = null;
  for (const h of [...E.mundo.children]) { E.mundo.remove(h); liberar(h); }
  for (const h of [...E.mano.children]) { E.mano.remove(h); liberar(h); }
  E.efectos = [];
}

export function renderizar(E, W, H) {
  if (W !== E.ancho || H !== E.alto) {
    E.ancho = W; E.alto = H;
    E.renderer.setSize(W, H, false);
    E.camera.aspect = W / Math.max(1, H);
    E.camera.updateProjectionMatrix();
  }
  E.renderer.render(E.scene, E.camera);
}

// Cámara en primera persona en (x,y) del mundo, mirando a "giro" e "incl"
export function ponerCamara(E, x, y, giro, incl, alto = OJOS, z = 0) {
  E.camera.position.set(m(x), alto + m(z), m(y));
  E.camera.rotation.set(incl, -giro - Math.PI / 2, 0);
}

// Cámara en TERCERA PERSONA: detrás del personaje (x, y, z en px del mundo),
// mirando hacia "giro", a "dist" metros y "alto" metros por encima.
// "limites" (opcional, en px) evita que la cámara se meta detrás de las paredes.
const _v3 = new THREE.Vector3();
export function camaraTercera(E, x, y, z, giro, incl = 0, dist = 4.6, alto = 2.4, limites = null) {
  const d = dist * Math.cos(incl * 0.8);
  let cx = m(x) - Math.cos(giro) * d, cz = m(y) - Math.sin(giro) * d;
  if (limites) { cx = Math.max(m(limites.x0) + 0.4, Math.min(m(limites.x1) - 0.4, cx)); cz = Math.max(m(limites.y0) + 0.4, Math.min(m(limites.y1) - 0.4, cz)); }
  const cy = m(z) + alto + Math.sin(-incl) * dist * 0.9;
  // suavizado: la cámara va un poco detrás (se nota menos el temblor de la red)
  if (!E.camSuave) E.camSuave = new THREE.Vector3(cx, cy, cz);
  _v3.set(cx, cy, cz);
  E.camSuave.lerp(_v3, 0.35);
  E.camera.position.copy(E.camSuave);
  E.camera.lookAt(m(x), m(z) + 1.2, m(y));
}

// ============================================================
//  Mapa: suelo, cielo y paredes (rectángulos del servidor)
// ============================================================
// Cada tipo de "caja" se dibuja de una forma
const ESTILOS = {
  pared:  { color: 0x8d99ae, alto: ALTO_PARED },
  muro:   { color: 0x9c8b7a, alto: 2.6 },
  roca:   { color: 0x7d7d85, alto: 1.6 },
  torre:  { color: 0xb5a58a, alto: 9 },
  almena: { color: 0xc9b99a, alto: 4.2 },
  ruina:  { color: 0x8a7f78, alto: 3.4 },
  ruinaB: { color: 0x6f6660, alto: 1.4 },
  coche:  { color: 0xc0392b, alto: 1.3 },
  caja:   { color: 0xb07a43, alto: 1.1 },
  seto:   { color: 0x2d6a4f, alto: 2.2 },
  vitrina:{ color: 0xa8dadc, alto: 1.1, transparente: true },
  peana:  { color: 0xe9ecef, alto: 0.9 },
  museo:  { color: 0xf1e3c8, alto: 3.8 },
  borde:  { color: 0x5c677d, alto: 3.5 },
};

// Texturas pintadas con código para las paredes (ladrillo, piedra, madera…)
const cacheTex = new Map();
function texturaMuro(tipo, colorHex) {
  const clave = tipo + colorHex;
  if (cacheTex.has(clave)) return cacheTex.get(clave);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const base = '#' + colorHex.toString(16).padStart(6, '0');
  c.fillStyle = base; c.fillRect(0, 0, 128, 128);
  const az = (k) => { const x = Math.sin(k * 127.1) * 43758.5; return x - Math.floor(x); };
  if (tipo === 'museo') {
    // pared de museo: yeso crema, zócalo de madera oscura, moldura dorada y cornisa
    // (solo franjas horizontales: así no se nota que la textura se estira a lo largo)
    const H = 128;
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#efe6d2'); g.addColorStop(1, '#e2d5bb');
    c.fillStyle = g; c.fillRect(0, 0, 128, H);
    c.fillStyle = '#6b4a2f'; c.fillRect(0, 0, 128, 7);          // cornisa
    c.fillStyle = '#c9a227'; c.fillRect(0, 7, 128, 2);
    c.fillStyle = '#c9a227'; c.fillRect(0, H * 0.3, 128, 2);    // moldura para colgar cuadros
    c.fillStyle = '#4a3020'; c.fillRect(0, H * 0.7, 128, H * 0.3);   // zócalo de madera
    c.fillStyle = '#5c3d28'; c.fillRect(0, H * 0.7, 128, 4);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, H * 0.7 + 4, 128, 2);
    c.fillStyle = '#c9a227'; c.fillRect(0, H * 0.7 - 2, 128, 2);
    c.fillStyle = '#2e1d12'; c.fillRect(0, H - 6, 128, 6);
  } else if (['pared', 'almena', 'torre', 'muro', 'borde'].includes(tipo)) {
    // ladrillos / sillares
    const alto = tipo === 'museo' ? 32 : 16, ancho = tipo === 'museo' ? 64 : 32;
    for (let f = 0; f < 128 / alto; f++) for (let k = -1; k < 128 / ancho; k++) {
      const x = k * ancho + (f % 2 ? ancho / 2 : 0), y = f * alto;
      c.fillStyle = `rgba(${az(f * 9 + k) > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + az(f * 3 + k * 7) * 0.08})`;
      c.fillRect(x + 1, y + 1, ancho - 2, alto - 2);
    }
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
    for (let f = 0; f <= 128 / alto; f++) { c.beginPath(); c.moveTo(0, f * alto); c.lineTo(128, f * alto); c.stroke(); for (let k = 0; k <= 128 / ancho; k++) { const x = k * ancho + (f % 2 ? ancho / 2 : 0); c.beginPath(); c.moveTo(x, f * alto); c.lineTo(x, f * alto + alto); c.stroke(); } }
  } else if (tipo === 'caja') {
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, k * 32); c.lineTo(128, k * 32); c.stroke(); }
    c.lineWidth = 8; c.strokeRect(4, 4, 120, 120); c.beginPath(); c.moveTo(4, 4); c.lineTo(124, 124); c.stroke();
  } else if (tipo === 'seto') {
    for (let k = 0; k < 400; k++) { c.fillStyle = `rgba(${az(k) > 0.5 ? '120,200,120' : '10,60,20'},0.35)`; c.beginPath(); c.arc(az(k * 3) * 128, az(k * 7) * 128, 3 + az(k * 11) * 4, 0, 7); c.fill(); }
  } else {
    // piedra / hormigón con manchas y grietas
    for (let k = 0; k < 160; k++) { c.fillStyle = `rgba(${az(k) > 0.5 ? '255,255,255' : '0,0,0'},${0.05 + az(k * 5) * 0.08})`; c.beginPath(); c.arc(az(k * 3) * 128, az(k * 7) * 128, 2 + az(k * 11) * 9, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2;
    for (let k = 0; k < 4; k++) { c.beginPath(); let x = az(k * 13) * 128, y = 0; c.moveTo(x, y); while (y < 128) { x += (az(x + y) - 0.5) * 20; y += 12; c.lineTo(x, y); } c.stroke(); }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cacheTex.set(clave, tex);
  return tex;
}

export function construirMapa(E, mapa, tema) {
  const W = m(mapa.ancho), H = m(mapa.alto);
  E.scene.background = new THREE.Color(tema.cielo);
  E.scene.fog = new THREE.Fog(tema.cielo, tema.nieblaCerca ?? 25, tema.nieblaLejos ?? 90);
  // suelo con cuadrícula pintada (textura de canvas)
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c2 = cv.getContext('2d');
  c2.fillStyle = tema.suelo; c2.fillRect(0, 0, 128, 128);
  c2.fillStyle = tema.suelo2 || 'rgba(0,0,0,0.08)';
  c2.fillRect(0, 0, 64, 64); c2.fillRect(64, 64, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(W / 4, H / 4);
  tex.magFilter = THREE.NearestFilter;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, H + 60), new THREE.MeshLambertMaterial({ map: tex }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.set(W / 2, 0, H / 2);
  tex.repeat.set((W + 60) / 4, (H + 60) / 4);
  E.mundo.add(suelo);

  // paredes agrupadas por tipo (una "InstancedMesh" por tipo: mucho más rápido)
  const grupos = new Map();
  const bordes = [
    { x: mapa.ancho / 2, y: -20, w: mapa.ancho + 80, h: 40, t: 'borde' },
    { x: mapa.ancho / 2, y: mapa.alto + 20, w: mapa.ancho + 80, h: 40, t: 'borde' },
    { x: -20, y: mapa.alto / 2, w: 40, h: mapa.alto, t: 'borde' },
    { x: mapa.ancho + 20, y: mapa.alto / 2, w: 40, h: mapa.alto, t: 'borde' },
  ];
  for (const r of [...mapa.cajas, ...bordes]) {
    const t = r.t || 'pared';
    if (t === 'arbol') continue;
    if (!grupos.has(t)) grupos.set(t, []);
    grupos.get(t).push(r);
  }
  const caja = new THREE.BoxGeometry(1, 1, 1);
  const mat4 = new THREE.Matrix4();
  for (const [t, lista] of grupos) {
    const est = ESTILOS[t] || ESTILOS.pared;
    const color = t === 'pared' && tema.pared ? tema.pared : est.color;
    const mat = new THREE.MeshLambertMaterial({
      color: est.transparente ? color : 0xffffff, map: est.transparente || t === 'coche' ? null : texturaMuro(t, color),
      transparent: !!est.transparente, opacity: est.transparente ? 0.45 : 1,
    });
    if (t === 'coche') mat.color.setHex(color);
    const im = new THREE.InstancedMesh(caja, mat, lista.length);
    lista.forEach((r, i) => {
      const alto = r.alto || est.alto;
      mat4.makeScale(m(r.w), alto, m(r.h));
      mat4.setPosition(m(r.x), alto / 2, m(r.y));
      im.setMatrixAt(i, mat4);
    });
    E.mundo.add(im);
  }
  // árboles: tronco + copa
  const arboles = mapa.cajas.filter((r) => r.t === 'arbol');
  if (arboles.length) {
    const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0x7a4e2d }), arboles.length);
    const copa = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 4, 7), new THREE.MeshLambertMaterial({ color: tema.copa || 0x2d6a4f }), arboles.length);
    arboles.forEach((r, i) => {
      const s = 0.8 + ((r.x * 7 + r.y * 13) % 40) / 100;
      mat4.makeScale(1, 1, 1); mat4.setPosition(m(r.x), 1.2, m(r.y)); tronco.setMatrixAt(i, mat4);
      mat4.makeScale(s, s, s); mat4.setPosition(m(r.x), 2.4 + 2 * s, m(r.y)); copa.setMatrixAt(i, mat4);
    });
    E.mundo.add(tronco, copa);
  }
}

// ============================================================
//  Textos flotantes (nombres)
// ============================================================
export function cartelito(texto, color = '#ffffff', ancho = 2.2) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d');
  c.font = 'bold 34px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 8; c.strokeStyle = '#1b1b2f'; c.strokeText(texto, 128, 34);
  c.fillStyle = color; c.fillText(texto, 128, 34);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: true, transparent: true }));
  sp.scale.set(ancho, ancho / 4, 1);
  return sp;
}

// ============================================================
//  Personaje 3D (versión "muñeco" del de 2D)
// ============================================================
// Caras de la pandilla (caras/<id>.png) como textura
const texCaras = new Map();
function texturaCara(id) {
  if (!texCaras.has(id)) {
    const t = new THREE.TextureLoader().load(`caras/${id}.png`);
    t.colorSpace = THREE.SRGBColorSpace;
    texCaras.set(id, t);
  }
  return texCaras.get(id);
}

export function crearPersonaje(color, nombre, colorNombre = '#ffffff', quien = null) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });
  const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 4, 10), mat);
  cuerpo.position.y = 1.0;
  g.add(cuerpo);
  // zapatillas y cinturón: le dan un poco más de forma
  const oscuroM = new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(0.45) });
  const cint = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 20), oscuroM);
  cint.rotation.x = Math.PI / 2; cint.position.y = 0.78; g.add(cint);
  const blanco = new THREE.MeshBasicMaterial({ color: 0xffffff }), negro = new THREE.MeshBasicMaterial({ color: 0x1b1b2f });
  if (quien) {
    // la foto de la cara, en un disco con borde, delante de la cabeza
    const cara = new THREE.Mesh(new THREE.CircleGeometry(0.36, 28), new THREE.MeshBasicMaterial({ map: texturaCara(quien), transparent: true, alphaTest: 0.3 }));
    cara.position.set(0.425, 1.22, 0); cara.rotation.y = Math.PI / 2; g.add(cara);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 28), negro);
    aro.position.copy(cara.position); aro.rotation.y = Math.PI / 2; g.add(aro);
  }
  for (const s of (quien ? [] : [-1, 1])) {
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), blanco);
    ojo.position.set(0.36, 1.28, s * 0.15);
    const pupila = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), negro);
    pupila.position.set(0.46, 1.28, s * 0.15);
    g.add(ojo, pupila);
  }
  const boca = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), negro);
  boca.position.set(0.41, 1.06, 0); boca.rotation.set(0, Math.PI / 2, Math.PI);
  if (!quien) g.add(boca);
  const piel = new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(0.8) });
  const zapMat = new THREE.MeshLambertMaterial({ color: 0xf1f1f1 });
  const brazos = [], piernas = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group();
    const bm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.35, 3, 6), piel);
    bm.position.y = -0.22; b.add(bm);
    b.position.set(0.05, 1.18, s * 0.46);
    g.add(b); brazos.push(b);
    const p = new THREE.Group();
    const pm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.25, 3, 6), piel);
    pm.position.y = -0.2; p.add(pm);
    const zap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.17), zapMat);
    zap.position.set(0.06, -0.4, 0); p.add(zap);
    p.position.set(0, 0.42, s * 0.2);
    g.add(p); piernas.push(p);
  }
  const mano = new THREE.Group();      // aquí se pone el arma
  mano.position.set(0.35, 0.95, 0.42);
  g.add(mano);
  const nombreSp = cartelito(nombre, colorNombre);
  nombreSp.position.y = 2.05;
  g.add(nombreSp);
  const extra = new THREE.Group();     // bandera a la espalda, bolsa de botín…
  g.add(extra);
  g.userData = { cuerpo, brazos, piernas, mano, nombreSp, extra, mat, piel, zapMat, cint, conFoto: !!quien, fase: 0, color };
  return g;
}

// Anima piernas y brazos según la velocidad
export function animarPersonaje(g, vel, dt) {
  const u = g.userData;
  u.fase += dt * Math.min(14, vel * 2.2);
  const a = Math.min(1, vel / 3) * 0.7;
  u.piernas[0].rotation.z = Math.sin(u.fase) * a;
  u.piernas[1].rotation.z = -Math.sin(u.fase) * a;
  u.brazos[0].rotation.z = -Math.sin(u.fase) * a * 0.8;
  u.cuerpo.position.y = 1.0 + Math.abs(Math.sin(u.fase)) * 0.05 * (vel > 0.3 ? 1 : 0);
}

// ============================================================
//  Armas (modelos sencillos con cajas y cilindros)
// ============================================================
export function modeloArma(tipo) {
  const g = new THREE.Group();
  const M = (c) => new THREE.MeshLambertMaterial({ color: c });
  const caja = (w, h, d, c, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); o.position.set(x, y, z); g.add(o); return o; };
  const tubo = (r, l, c, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8), M(c)); o.rotation.z = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; };
  switch (tipo) {
    case 'minigun':
      caja(0.35, 0.18, 0.2, 0x444444);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; tubo(0.025, 0.7, 0x777777, 0.45, Math.cos(a) * 0.06, Math.sin(a) * 0.06); }
      caja(0.1, 0.2, 0.1, 0x222222, -0.05, -0.15); break;
    case 'sniper':
      caja(0.6, 0.08, 0.06, 0x2d3a2d); tubo(0.02, 0.6, 0x222222, 0.55, 0.01);
      tubo(0.04, 0.22, 0x111111, 0.05, 0.09); caja(0.08, 0.14, 0.05, 0x2d3a2d, -0.2, -0.1); break;
    case 'escopeta':
      caja(0.35, 0.08, 0.07, 0x8a5a34); tubo(0.03, 0.55, 0x333333, 0.35, 0.03); tubo(0.03, 0.55, 0x333333, 0.35, -0.02); break;
    case 'pistolas':
      caja(0.2, 0.07, 0.05, 0x333333); caja(0.06, 0.12, 0.05, 0x553322, -0.05, -0.08); break;
    case 'subfusil':
      caja(0.32, 0.1, 0.06, 0x3a3a50); tubo(0.02, 0.18, 0x222222, 0.24, 0.02); caja(0.05, 0.16, 0.04, 0x222222, 0.03, -0.12); break;
    case 'ballesta':
      caja(0.45, 0.06, 0.06, 0x7a4e2d); caja(0.04, 0.04, 0.55, 0x5a3a1d, 0.18, 0.02); caja(0.3, 0.015, 0.015, 0xdddddd, 0.15, 0.06); break;
    case 'cuchillo':
      caja(0.12, 0.05, 0.04, 0x222222); caja(0.28, 0.06, 0.012, 0xdfe6e9, 0.2, 0.01); break;
    case 'taser':
      caja(0.24, 0.1, 0.06, 0xffd23f); caja(0.05, 0.14, 0.05, 0x222222, -0.06, -0.1); caja(0.04, 0.04, 0.07, 0x3ec1ff, 0.13, 0.02); break;
    default: // rifle
      caja(0.55, 0.09, 0.07, 0x3a3a3a); tubo(0.022, 0.3, 0x222222, 0.4, 0.02); caja(0.06, 0.16, 0.05, 0x222222, 0.02, -0.11); caja(0.16, 0.1, 0.06, 0x5a3a1d, -0.3, -0.02);
  }
  return g;
}

// Arma en tu mano (primera persona): se coloca abajo a la derecha de la cámara
export function ponerArmaMano(E, tipo) {
  for (const h of [...E.mano.children]) { E.mano.remove(h); liberar(h); }
  if (!tipo) return;
  const a = modeloArma(tipo);
  a.rotation.y = Math.PI / 2;         // el modelo apunta a +x; la cámara mira a -z
  a.scale.setScalar(tipo === 'cuchillo' ? 0.9 : 0.62);
  a.position.set(tipo === 'cuchillo' ? 0.2 : 0.24, tipo === 'cuchillo' ? -0.2 : -0.24, -0.5);
  if (tipo === 'cuchillo') a.rotation.z = 0.35;
  E.mano.add(a);
  if (tipo === 'pistolas') { const b = modeloArma('pistolas'); b.rotation.y = Math.PI / 2; b.scale.setScalar(0.62); b.position.set(-0.24, -0.24, -0.5); E.mano.add(b); }
  // fogonazo en la boca del cañón (se enciende un instante al disparar)
  const flashes = [];
  if (tipo !== 'cuchillo') {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const forma = new THREE.Shape();
    for (let k = 0; k < 16; k++) { const r = k % 2 ? 0.045 : 0.13, a = k * Math.PI / 8; forma[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    for (const x of tipo === 'pistolas' ? [0.24, -0.24] : [0.24]) {
      const f = new THREE.Mesh(new THREE.ShapeGeometry(forma), mat);
      f.position.set(x, -0.2, tipo === 'pistolas' ? -0.82 : -1.02); f.visible = false;
      E.mano.add(f); flashes.push(f);
    }
  }
  E.mano.userData = { retroceso: 0, tipo, flashes, tFlash: 0 };
}

export function estocada(E) { if (E.mano.userData) E.mano.userData.estocada = 1; }

export function retroceso(E, fuerza = 1) { const u = E.mano.userData; if (!u) return; u.retroceso = Math.min(1.5, (u.retroceso || 0) + fuerza); u.tFlash = 0.055; for (const f of u.flashes || []) { f.rotation.z = Math.random() * 6; f.scale.setScalar(0.8 + Math.random() * 0.6 + fuerza * 0.3); } }

export function animarMano(E, dt, andando) {
  const u = E.mano.userData || {};
  u.retroceso = Math.max(0, (u.retroceso || 0) - dt * 6);
  u.tFlash = Math.max(0, (u.tFlash || 0) - dt);
  for (const f of u.flashes || []) f.visible = u.tFlash > 0;
  u.estocada = Math.max(0, (u.estocada || 0) - dt * 4);
  const est = Math.sin(Math.min(1, u.estocada) * Math.PI);   // adelante y atrás
  u.paso = (u.paso || 0) + dt * (andando ? 9 : 2);
  E.mano.position.set(Math.sin(u.paso) * (andando ? 0.012 : 0.003) - est * 0.12, Math.abs(Math.cos(u.paso)) * (andando ? 0.015 : 0.004) + est * 0.05, u.retroceso * 0.08 - est * 0.3);
  E.mano.rotation.x = u.retroceso * 0.12;
  E.mano.rotation.y = est * 0.5;
}

// ============================================================
//  Efectos: trazadoras de bala y chispas
// ============================================================
export function trazadora(E, x1, y1, x2, y2, color = 0xffe066, alto1 = 1.3, alto2 = 1.2) {
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(m(x1), alto1, m(y1)), new THREE.Vector3(m(x2), alto2, m(y2))]);
  const linea = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  E.mundo.add(linea);
  E.efectos.push({ obj: linea, vida: 0.09, total: 0.09, tipo: 'linea' });
}

const geoChispa = new THREE.BoxGeometry(0.06, 0.06, 0.06);
export function chispas(E, x, y, color = 0xffd23f, n = 8, alto = 1.2) {
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let k = 0; k < n; k++) {
    const o = new THREE.Mesh(geoChispa, mat);
    o.position.set(m(x), alto, m(y));
    E.mundo.add(o);
    E.efectos.push({ obj: o, vida: 0.4, total: 0.4, tipo: 'chispa', v: new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5) });
  }
}

export function nube(E, x, y, radio, color = 0xcccccc, vida = 6) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(m(radio), 14, 10), new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.85 }));
  o.position.set(m(x), 1, m(y));
  E.mundo.add(o);
  E.efectos.push({ obj: o, vida, total: vida, tipo: 'nube' });
}

export function actualizarEfectos(E, dt) {
  E.efectos = E.efectos.filter((e) => {
    e.vida -= dt;
    if (e.vida <= 0) { E.mundo.remove(e.obj); if (e.tipo !== 'chispa') liberar(e.obj); return false; }
    if (e.tipo === 'linea') e.obj.material.opacity = e.vida / e.total;
    if (e.tipo === 'chispa') { e.v.y -= 12 * dt; e.obj.position.addScaledVector(e.v, dt); if (e.obj.position.y < 0.03) { e.obj.position.y = 0.03; e.v.multiplyScalar(0.5); } }
    if (e.tipo === 'nube') { const k = e.vida / e.total; e.obj.material.opacity = Math.min(0.9, k * 3); e.obj.scale.setScalar(1 + (1 - k) * 0.3); }
    return true;
  });
}

// ============================================================
//  Mirar: arrastrar el dedo por la mitad derecha (o con el ratón)
//  También se puede mirar arrastrando desde el botón de disparar.
// ============================================================
let quitarMirar = null;

export function controlMirar(vista, mira, opciones = {}) {
  if (quitarMirar) quitarMirar();
  const raiz = document.getElementById('controles');
  const pantalla = document.getElementById('pantalla-juego');
  const dedos = new Map();   // pointerId -> {x, y}
  const sens = opciones.sensibilidad || 0.0062;
  const mandar = () => { vista.extraEntrada = { r: mira.giro, p: mira.incl }; vista.enviarEntradaAhora?.(); };
  const abajo = (e) => {
    const boton = e.target.closest && e.target.closest('[data-boton]');
    const puedeMirarDesdeBoton = boton && (opciones.botonesMirar || ['a']).includes(boton.dataset.boton);
    if (boton && !puedeMirarDesdeBoton) return;
    if (!boton && e.clientX < window.innerWidth * 0.55) return;   // ahí va el joystick
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const mover = (e) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    mira.giro += dx * sens;
    mira.incl = Math.max(-0.55, Math.min(0.55, mira.incl - dy * sens * 0.8));
    mandar();
  };
  const arriba = (e) => dedos.delete(e.pointerId);
  // el minimapa se toca para ampliarlo (antes de que lo vea el joystick)
  const tocarMapa = (e) => {
    if (opciones.zonaMapa && opciones.zonaMapa(e.clientX, e.clientY)) { e.stopPropagation(); e.preventDefault(); opciones.alTocarMapa?.(); }
  };
  // teclado (para probar en el ordenador): flechas izquierda/derecha giran
  const teclas = new Set();
  const tecla = (e, si) => { if (['ArrowLeft', 'ArrowRight', 'KeyZ', 'KeyX'].includes(e.code)) { if (si) teclas.add(e.code); else teclas.delete(e.code); } };
  const kd = (e) => tecla(e, true), ku = (e) => tecla(e, false);
  let ultimo = performance.now();
  const giroTeclado = setInterval(() => {
    const ahora = performance.now(), dt = (ahora - ultimo) / 1000; ultimo = ahora;
    let g = 0;
    if (teclas.has('ArrowLeft') || teclas.has('KeyZ')) g -= 1;
    if (teclas.has('ArrowRight') || teclas.has('KeyX')) g += 1;
    if (g) { mira.giro += g * dt * 2.6; mandar(); }
  }, 16);
  raiz.addEventListener('pointerdown', abajo);
  raiz.addEventListener('pointermove', mover);
  raiz.addEventListener('pointerup', arriba);
  raiz.addEventListener('pointercancel', arriba);
  pantalla.addEventListener('pointerdown', tocarMapa, { capture: true });
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  mandar();
  quitarMirar = () => {
    raiz.removeEventListener('pointerdown', abajo);
    raiz.removeEventListener('pointermove', mover);
    raiz.removeEventListener('pointerup', arriba);
    raiz.removeEventListener('pointercancel', arriba);
    pantalla.removeEventListener('pointerdown', tocarMapa, { capture: true });
    window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
    clearInterval(giroTeclado);
    vista.extraEntrada = null;
    quitarMirar = null;
  };
  return quitarMirar;
}

export function soltarMirar() { if (quitarMirar) quitarMirar(); }
window.soltarMirar3d = soltarMirar;   // juego.js lo llama al empezar un modo que no es 3D

// ============================================================
//  HUD 2D comunes: mirilla, barra de vida, rótulos
// ============================================================
export function mirilla(ctx, W, H, color = '#ffffff', abierta = 8) {
  const x = W / 2, y = H / 2;
  ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - abierta - 8, y); ctx.lineTo(x - abierta, y);
  ctx.moveTo(x + abierta, y); ctx.lineTo(x + abierta + 8, y);
  ctx.moveTo(x, y - abierta - 8); ctx.lineTo(x, y - abierta);
  ctx.moveTo(x, y + abierta); ctx.lineTo(x, y + abierta + 8);
  ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill();
}

export function rotulo(ctx, txt, x, y, tam, color = '#ffffff', alfa = 1, alin = 'center') {
  ctx.save(); ctx.globalAlpha = alfa;
  ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.textAlign = alin; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = tam / 6; ctx.strokeStyle = '#1b1b2f'; ctx.strokeText(txt, x, y);
  ctx.fillStyle = color; ctx.fillText(txt, x, y); ctx.restore();
}

export function barra(ctx, x, y, w, h, frac, color, fondo = 'rgba(0,0,0,0.5)') {
  ctx.fillStyle = fondo; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * Math.max(0, Math.min(1, frac))), h, h / 2); ctx.fill();
  ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
}

// ============================================================
//  Decorado (solo para verse bonito: no choca con nada)
// ============================================================
function azar(semilla) { let s = semilla >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ¿Hay alguna pared cerca de (x,y)? (en px del mundo)
function ocupado(mapa, x, y, margen) { return mapa.cajas.some((r) => Math.abs(x - r.x) < r.w / 2 + margen && Math.abs(y - r.y) < r.h / 2 + margen); }

function instancias(E, geo, mat, puntos, transformar) {
  if (!puntos.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, puntos.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  puntos.forEach((pt, i) => { transformar(pt, p, e, sc); q.setFromEuler(e); m4.compose(p, q, sc); im.setMatrixAt(i, m4); });
  E.mundo.add(im);
  return im;
}

export function decorarMapa(E, mapa, id, tema, colores = {}) {
  const az = azar(id.length * 7919 + mapa.cajas.length);
  const W = m(mapa.ancho), H = m(mapa.alto);
  // cielo con degradado
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128;
  const c = cv.getContext('2d'); const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, tema.cieloArriba || '#4a7ec2'); g.addColorStop(0.55, tema.cielo); g.addColorStop(1, tema.cielo);
  c.fillStyle = g; c.fillRect(0, 0, 4, 128);
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(160, 16, 12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.BackSide, fog: false }));
  cielo.position.set(W / 2, 0, H / 2); E.mundo.add(cielo);
  // montañas lejanas alrededor
  const montes = [];
  for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2 + az() * 0.2; montes.push({ x: W / 2 + Math.cos(a) * (W * 0.75 + az() * 15), z: H / 2 + Math.sin(a) * (H * 0.95 + az() * 15), s: 10 + az() * 14 }); }
  instancias(E, new THREE.ConeGeometry(1, 1, 6), new THREE.MeshLambertMaterial({ color: tema.montes || 0x6b7a8f }), montes,
    (q, p, e, sc) => { p.set(q.x, q.s * 0.45, q.z); e.set(0, q.s, 0); sc.set(q.s * 1.4, q.s, q.s * 1.4); });
  // nubes
  const nubes = []; for (let k = 0; k < 14; k++) nubes.push({ x: az() * W, z: az() * H, y: 22 + az() * 10, s: 4 + az() * 5 });
  instancias(E, new THREE.SphereGeometry(1, 10, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false }), nubes,
    (q, p, e, sc) => { p.set(q.x, q.y, q.z); e.set(0, 0, 0); sc.set(q.s * 2, q.s * 0.5, q.s); });
  // hierba / piedrecitas por el suelo
  const brizna = [];
  for (let k = 0; k < 700; k++) { const x = az() * mapa.ancho, y = az() * mapa.alto; if (!ocupado(mapa, x, y, 20)) brizna.push({ x: m(x), z: m(y), s: 0.6 + az() * 0.8, r: az() * 6 }); }
  const verde = ['bosque', 'castillo'].includes(id);
  instancias(E, verde ? new THREE.ConeGeometry(0.07, 0.35, 4) : new THREE.DodecahedronGeometry(0.09, 0),
    new THREE.MeshLambertMaterial({ color: verde ? 0x3f8f3a : 0x8a8580 }), brizna,
    (q, p, e, sc) => { p.set(q.x, verde ? 0.15 : 0.04, q.z); e.set(0, q.r, 0); sc.setScalar(q.s); });
  // bases: carpa del color del equipo y cajas
  for (const [eq, b] of Object.entries(mapa.bases || {})) {
    const col = colores[eq] || 0xffffff, sx = b.x < mapa.ancho / 2 ? -1 : 1;
    const carpa = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 4), new THREE.MeshLambertMaterial({ color: col }));
    carpa.position.set(m(b.x) + sx * 2.5, 3.2, m(b.y)); carpa.rotation.y = Math.PI / 4; E.mundo.add(carpa);
    for (const dz of [-1.5, 1.5]) for (const dx of [-1.5, 1.5]) {
      const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0xdddddd }));
      palo.position.set(m(b.x) + sx * 2.5 + dx, 1.2, m(b.y) + dz); E.mundo.add(palo);
    }
    const franja = new THREE.Mesh(new THREE.RingGeometry(m(95), m(110), 40), new THREE.MeshBasicMaterial({ color: col }));
    franja.rotation.x = -Math.PI / 2; franja.position.set(m(b.x), 0.03, m(b.y)); E.mundo.add(franja);
  }
  if (id === 'bosque') {
    const arbustos = []; for (let k = 0; k < 160; k++) { const x = az() * mapa.ancho, y = az() * mapa.alto; if (!ocupado(mapa, x, y, 40)) arbustos.push({ x: m(x), z: m(y), s: 0.4 + az() * 0.5 }); }
    instancias(E, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x35803f }), arbustos, (q, p, e, sc) => { p.set(q.x, q.s * 0.6, q.z); e.set(0, q.s * 9, 0); sc.set(q.s * 1.3, q.s, q.s * 1.3); });
    const setas = arbustos.slice(0, 40);
    instancias(E, new THREE.SphereGeometry(0.18, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xd62828 }), setas, (q, p, e, sc) => { p.set(q.x + 1.2, 0.18, q.z + 0.6); e.set(0, 0, 0); sc.setScalar(1); });
    // bosque fuera del mapa (para que parezca que sigue)
    const fuera = []; for (let k = 0; k < 140; k++) { const a = az() * Math.PI * 2, d = 0.58 + az() * 0.25; fuera.push({ x: W / 2 + Math.cos(a) * W * d, z: H / 2 + Math.sin(a) * H * d * 1.3, s: 0.9 + az() * 0.7 }); }
    const ok = fuera.filter((q) => q.x < -1 || q.x > W + 1 || q.z < -1 || q.z > H + 1);
    instancias(E, new THREE.ConeGeometry(1.6, 4, 7), new THREE.MeshLambertMaterial({ color: 0x24573a }), ok, (q, p, e, sc) => { p.set(q.x, 2 * q.s + 1, q.z); e.set(0, 0, 0); sc.setScalar(q.s); });
  }
  if (id === 'castillo') {
    // almenas encima de las murallas
    const merlones = [];
    for (const r of mapa.cajas.filter((q) => q.t === 'almena')) {
      const largo = Math.max(r.w, r.h), n = Math.floor(m(largo) / 1.1);
      for (let k = 0; k < n; k++) { const f = (k + 0.5) / n - 0.5; merlones.push({ x: m(r.x + (r.w > r.h ? f * r.w : 0)), z: m(r.y + (r.h > r.w ? f * r.h : 0)), y: 4.2 }); }
    }
    for (const r of mapa.cajas.filter((q) => q.t === 'torre')) {
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; merlones.push({ x: m(r.x) + Math.cos(a) * m(r.w) * 0.45, z: m(r.y) + Math.sin(a) * m(r.h) * 0.45, y: r.alto || 9 }); }
      const col = r.x < mapa.ancho / 2 - 50 ? colores.rojo : r.x > mapa.ancho / 2 + 50 ? colores.azul : 0xcccccc;
      const tejado = new THREE.Mesh(new THREE.ConeGeometry(m(r.w) * 0.75, 3, 8), new THREE.MeshLambertMaterial({ color: col || 0xaa3333 }));
      tejado.position.set(m(r.x), (r.alto || 9) + 2.1, m(r.y)); E.mundo.add(tejado);
      const estandarte = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2), new THREE.MeshLambertMaterial({ color: col || 0xaa3333, side: THREE.DoubleSide }));
      estandarte.position.set(m(r.x) + m(r.w) / 2 + 0.02, (r.alto || 9) - 2.5, m(r.y)); estandarte.rotation.y = Math.PI / 2; E.mundo.add(estandarte);
    }
    instancias(E, new THREE.BoxGeometry(0.6, 0.7, 0.6), new THREE.MeshLambertMaterial({ map: texturaMuro('almena', 0xc9b99a) }), merlones, (q, p, e, sc) => { p.set(q.x, q.y + 0.35, q.z); e.set(0, 0, 0); sc.setScalar(1); });
    // antorchas
    const antorchas = mapa.cajas.filter((q) => q.t === 'torre').map((r) => ({ x: m(r.x) + m(r.w) / 2 + 0.2, z: m(r.y) }));
    instancias(E, new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb703 }), antorchas, (q, p, e, sc) => { p.set(q.x, 2.6, q.z); e.set(0, 0, 0); sc.setScalar(1); });
  }
  if (id === 'ruinas') {
    const escombros = [];
    for (let k = 0; k < 260; k++) { const x = az() * mapa.ancho, y = az() * mapa.alto; if (!ocupado(mapa, x, y, 15)) escombros.push({ x: m(x), z: m(y), s: 0.15 + az() * 0.35, r: az() * 6 }); }
    instancias(E, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: texturaMuro('ruina', 0x8a7f78) }), escombros, (q, p, e, sc) => { p.set(q.x, q.s * 0.4, q.z); e.set(q.r, q.r * 2, q.r * 3); sc.set(q.s * 1.6, q.s, q.s * 1.2); });
    // farolas
    const farolas = []; for (let k = 0; k < 16; k++) { const x = 300 + az() * (mapa.ancho - 600), y = 100 + az() * (mapa.alto - 200); if (!ocupado(mapa, x, y, 60)) farolas.push({ x: m(x), z: m(y), r: az() < 0.3 ? 0.4 : 0 }); }
    instancias(E, new THREE.CylinderGeometry(0.08, 0.1, 4, 6), new THREE.MeshLambertMaterial({ color: 0x333333 }), farolas, (q, p, e, sc) => { p.set(q.x, 2, q.z); e.set(q.r, 0, 0); sc.setScalar(1); });
    instancias(E, new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe8a3 }), farolas.filter((q) => !q.r), (q, p, e, sc) => { p.set(q.x, 4.05, q.z); e.set(0, 0, 0); sc.setScalar(1); });
    // ruedas de los coches
    const ruedas = [];
    for (const r of mapa.cajas.filter((q) => q.t === 'coche')) { const lw = r.w > r.h; for (const a of [-0.35, 0.35]) for (const b of [-0.5, 0.5]) ruedas.push({ x: m(r.x + (lw ? a * r.w : b * r.w)), z: m(r.y + (lw ? b * r.h : a * r.h)), lw }); }
    instancias(E, new THREE.CylinderGeometry(0.35, 0.35, 0.25, 12), new THREE.MeshLambertMaterial({ color: 0x111111 }), ruedas, (q, p, e, sc) => { p.set(q.x, 0.35, q.z); e.set(Math.PI / 2, q.lw ? 0 : Math.PI / 2, 0); sc.setScalar(1); });
  }
  if (id === 'laberinto') {
    // columnas con farolillos en las esquinas de las paredes
    const postes = mapa.cajas.filter((r, i) => i % 4 === 0).map((r) => ({ x: m(r.x - r.w / 2), z: m(r.y - r.h / 2) }));
    instancias(E, new THREE.CylinderGeometry(0.25, 0.3, 3.6, 8), new THREE.MeshLambertMaterial({ map: texturaMuro('pared', 0x6f7ea3) }), postes, (q, p, e, sc) => { p.set(q.x, 1.8, q.z); e.set(0, 0, 0); sc.setScalar(1); });
    instancias(E, new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc77dff }), postes, (q, p, e, sc) => { p.set(q.x, 3.75, q.z); e.set(0, 0, 0); sc.setScalar(1); });
  }
}

// ============================================================
//  Fusionar mallas estáticas: junta las piezas de un objeto que
//  comparten aspecto en una sola malla (muchas menos llamadas de
//  dibujo = más fluido en el móvil). "quedan" son las piezas que se
//  animan y no se tocan.
// ============================================================
export function fusionar(grupo, quedan = []) {
  const libres = new Set();
  for (const q of quedan) q.traverse((o) => libres.add(o));
  grupo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert();
  const lotes = new Map();
  const mallas = [];
  grupo.traverse((o) => { if (o.isMesh && !libres.has(o) && !o.isInstancedMesh) mallas.push(o); });
  for (const o of mallas) {
    const m = o.material;
    if (Array.isArray(m)) continue;
    const clave = [m.type, m.color?.getHex(), m.emissive?.getHex(), m.map?.uuid, m.transparent, m.opacity, m.alphaTest, m.side, m.depthWrite].join('|');
    if (!lotes.has(clave)) lotes.set(clave, { mat: m, piezas: [] });
    const mat = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    lotes.get(clave).piezas.push({ geo: o.geometry, mat });
  }
  for (const o of mallas) { if (!Array.isArray(o.material)) o.parent.remove(o); }
  for (const { mat, piezas } of lotes.values()) {
    let nv = 0, ni = 0;
    for (const p of piezas) { nv += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const { geo, mat: mt } of piezas) {
      nm.getNormalMatrix(mt);
      const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).applyMatrix4(mt); pos.set([v.x, v.y, v.z], (ov + k) * 3);
        if (N) { v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (ov + k) * 3); }
        if (U) uv.set([U.getX(k), U.getY(k)], (ov + k) * 2);
      }
      if (geo.index) for (let k = 0; k < geo.index.count; k++) idx[oi + k] = geo.index.getX(k) + ov;
      else for (let k = 0; k < P.count; k++) idx[oi + k] = ov + k;
      oi += geo.index ? geo.index.count : P.count; ov += P.count;
      geo.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    grupo.add(new THREE.Mesh(g, mat));
  }
  return grupo;
}


// ============================================================
//  TRAJES de los personajes 3D
//  vestir(g, traje, { acento }) cambia los colores del muñeco y le
//  pone ropa encima. La cara (foto u ojos) queda delante, arriba:
//  la ropa va del pecho para abajo, en la espalda y en la cabeza.
//  "acento" = color del equipo o del jugador (capa, fajín, cinta…)
// ============================================================
export const TRAJES = ['samurai', 'rey', 'superheroe', 'monje', 'vikingo', 'pirata', 'astronauta', 'ninja', 'mago', 'gladiador', 'vaquero'];

export function vestir(g, traje, { acento = 0xffd23f } = {}) {
  const u = g.userData, ropa = new THREE.Group();
  g.add(ropa); u.ropa = ropa;
  const L = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e });
  const B = (c) => new THREE.MeshBasicMaterial({ color: c });
  const pon = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, padre = ropa) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); padre.add(o); return o; };
  const colores = (cuerpo, brazos, zapatos, cinturon) => {
    u.mat.color.setHex(cuerpo); u.piel.color.setHex(brazos ?? cuerpo);
    if (zapatos !== undefined) u.zapMat.color.setHex(zapatos);
    if (cinturon !== undefined) u.cint.material.color.setHex(cinturon);
  };
  const ac = new THREE.Color(acento).getHex();
  const oro = L(0xe9b824, 0x3a2a00), negro = L(0x161616), blanco = L(0xf4f4f4), metal = L(0x9aa3ad);
  // anillo alrededor del cuerpo (faldones, fajines…): radio un pelín mayor que el cuerpo
  const aro = (y, alto, mat, r = 0.445) => pon(new THREE.CylinderGeometry(r, r + 0.02, alto, 20, 1, true), mat, 0, y, 0).material.side = THREE.DoubleSide;
  const chaleco = (mat, y0 = 0.38, y1 = 0.95) => { const c = pon(new THREE.CylinderGeometry(0.455, 0.47, y1 - y0, 22, 1, true, Math.PI / 2 + 0.55, Math.PI * 2 - 1.1), mat, 0, (y0 + y1) / 2, 0); c.material.side = THREE.DoubleSide; return c; };
  const capa = (mat, largo = 1.15) => { const c = pon(new THREE.BoxGeometry(0.05, largo, 0.82), mat, -0.47, 1.45 - largo / 2, 0, 0, 0, 0.08); return c; };
  const espadaEspalda = (hoja, puno = negro, brilla = false) => {
    const e = new THREE.Group(); e.position.set(-0.48, 1.05, 0); e.rotation.x = 0.75; ropa.add(e);
    pon(new THREE.BoxGeometry(0.04, 1.0, 0.07), brilla ? B(hoja) : L(hoja), 0, 0.25, 0, 0, 0, 0, e);
    pon(new THREE.BoxGeometry(0.07, 0.3, 0.09), puno, 0, -0.4, 0, 0, 0, 0, e);
    pon(new THREE.BoxGeometry(0.08, 0.04, 0.2), oro, 0, -0.24, 0, 0, 0, 0, e);
  };
  const sobreCabeza = 1.62;   // donde se apoyan los gorros
  switch (traje) {
    case 'samurai': {
      colores(0x7a1414, 0x3a0a0a, 0x111111, 0x111111);
      for (let k = 0; k < 3; k++) aro(0.42 + k * 0.13, 0.12, L(k % 2 ? 0x111111 : 0x7a1414));
      aro(0.83, 0.05, L(ac));
      for (const z of [-1, 1]) pon(new THREE.BoxGeometry(0.34, 0.08, 0.28), L(0x111111), 0, 1.0, z * 0.5, z * 0.5);
      pon(new THREE.SphereGeometry(0.44, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), L(0x1a1a1a), 0, sobreCabeza - 0.12, 0);
      pon(new THREE.CylinderGeometry(0.55, 0.6, 0.05, 20), L(0x1a1a1a), 0, sobreCabeza - 0.12, 0);
      pon(new THREE.TorusGeometry(0.2, 0.025, 6, 16, Math.PI), oro, 0.3, sobreCabeza + 0.18, 0, 0, Math.PI / 2, 0);
      pon(new THREE.SphereGeometry(0.04, 8, 6), L(ac), 0.38, sobreCabeza + 0.05, 0);
      espadaEspalda(0xdfe6ee);
      break;
    }
    case 'rey': {
      colores(0x4b1675, 0x3a1060, 0x3a2a12, 0xe9b824);
      capa(L(ac), 1.2);
      pon(new THREE.TorusGeometry(0.44, 0.07, 8, 24), blanco, 0, 0.86, 0, Math.PI / 2);
      for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; pon(new THREE.SphereGeometry(0.025, 6, 4), negro, Math.cos(a) * 0.47, 0.88, Math.sin(a) * 0.47); }
      pon(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 16, 1, true), oro, 0, sobreCabeza + 0.02, 0).material.side = THREE.DoubleSide;
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; pon(new THREE.ConeGeometry(0.06, 0.16, 6), oro, Math.cos(a) * 0.3, sobreCabeza + 0.17, Math.sin(a) * 0.3); }
      for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; pon(new THREE.SphereGeometry(0.04, 8, 6), L([0xe63946, 0x2a9df4, 0x2ecc71][k], 0x200000), Math.cos(a) * 0.31, sobreCabeza + 0.03, Math.sin(a) * 0.31); }
      break;
    }
    case 'superheroe': {
      colores(0x1d4ed8, 0x1d4ed8, ac, 0xffd23f);
      capa(L(ac), 1.25);
      const rayo = new THREE.Shape(); [[0, 0.16], [0.1, 0.16], [0.03, 0.03], [0.1, 0.03], [-0.06, -0.17], [0.0, -0.03], [-0.08, -0.03]].forEach(([y, z], i) => rayo[i ? 'lineTo' : 'moveTo'](z, y));
      pon(new THREE.ShapeGeometry(rayo), B(0xffd23f), 0.452, 0.62, 0, 0, Math.PI / 2, 0).scale.setScalar(1.3);
      pon(new THREE.CircleGeometry(0.15, 20), B(ac), 0.448, 0.62, 0, 0, Math.PI / 2, 0);
      if (!u.conFoto) pon(new THREE.TorusGeometry(0.38, 0.05, 6, 20, Math.PI * 0.6), negro, 0.05, 1.28, 0, Math.PI / 2, 0, -Math.PI * 0.3);
      break;
    }
    case 'monje': {   // monje galáctico: túnica marrón, capucha y espada de energía
      colores(0x6b4a2f, 0x5a3d25, 0x2a1d12, 0x2a1d12);
      aro(0.62, 0.48, L(0xc8b08a), 0.447);
      pon(new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), L(0x3e2a18), -0.06, 1.18, 0, 0, 0, 0.35).material.side = THREE.DoubleSide;
      pon(new THREE.TorusGeometry(0.4, 0.07, 8, 24), L(0x3e2a18), 0.38, 1.22, 0, 0, Math.PI / 2, 0);
      chaleco(L(0x4a3220), 0.33, 0.9);
      pon(new THREE.BoxGeometry(0.04, 0.5, 0.06), L(0xc8b08a), 0.455, 0.62, 0);
      espadaEspalda(ac, metal, true);
      break;
    }
    case 'vikingo': {
      colores(0x7a5230, 0x6b4426, 0x3a2a12, 0x3a2a12);
      aro(0.8, 0.14, L(0x9c8670), 0.47);
      pon(new THREE.SphereGeometry(0.44, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal, 0, sobreCabeza - 0.14, 0);
      pon(new THREE.TorusGeometry(0.44, 0.03, 6, 24), L(0x6b4a1f), 0, sobreCabeza - 0.14, 0, Math.PI / 2);
      for (const z of [-1, 1]) pon(new THREE.ConeGeometry(0.07, 0.38, 8), blanco, 0, sobreCabeza + 0.12, z * 0.42, z * 0.9);
      const esc = pon(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20), L(ac), -0.5, 1.0, 0, 0, 0, Math.PI / 2);
      pon(new THREE.SphereGeometry(0.1, 10, 8), metal, -0.54, 1.0, 0);
      pon(new THREE.TorusGeometry(0.42, 0.025, 6, 24), metal, -0.5, 1.0, 0, 0, Math.PI / 2, 0);
      if (!u.conFoto) pon(new THREE.ConeGeometry(0.2, 0.35, 10), L(0xd2691e), 0.36, 0.92, 0, Math.PI, 0, 0);
      break;
    }
    case 'pirata': {
      colores(0xfaf3e0, 0xfaf3e0, 0x111111, 0x111111);
      aro(0.7, 0.1, L(ac));
      chaleco(L(0x222222));
      pon(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 3), L(0x1b1b1b), 0, sobreCabeza + 0.0, 0, 0, Math.PI / 6, 0).scale.set(1.35, 1, 1.35);
      pon(new THREE.CylinderGeometry(0.28, 0.33, 0.22, 16), L(0x1b1b1b), 0, sobreCabeza + 0.1, 0);
      pon(new THREE.CircleGeometry(0.06, 12), B(0xf4f4f4), 0.36, sobreCabeza + 0.12, 0, 0, Math.PI / 2, 0);
      if (!u.conFoto) pon(new THREE.CircleGeometry(0.1, 12), B(0x111111), 0.47, 1.28, 0.15, 0, Math.PI / 2, 0);
      break;
    }
    case 'astronauta': {
      colores(0xeeeeee, 0xdddddd, 0x9aa3ad, 0x9aa3ad);
      aro(0.55, 0.06, L(ac)); aro(0.75, 0.06, L(ac));
      pon(new THREE.BoxGeometry(0.3, 0.7, 0.55), L(0xd0d0d0), -0.55, 1.0, 0);
      pon(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 8), L(ac), -0.72, 1.0, 0.16); pon(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 8), L(ac), -0.72, 1.0, -0.16);
      const casco = pon(new THREE.SphereGeometry(0.62, 22, 16), new THREE.MeshLambertMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, depthWrite: false }), 0.02, 1.25, 0);
      casco.renderOrder = 2;
      pon(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6), metal, -0.2, 1.95, 0.2);
      pon(new THREE.SphereGeometry(0.05, 8, 6), B(0xff3b3b), -0.2, 2.1, 0.2);
      break;
    }
    case 'ninja': {
      colores(0x141414, 0x141414, 0x141414, ac);
      pon(new THREE.TorusGeometry(0.42, 0.045, 6, 24), L(ac), 0, 1.6, 0, Math.PI / 2 + 0.1);
      for (const z of [-1, 1]) pon(new THREE.BoxGeometry(0.03, 0.4, 0.08), L(ac), -0.45, 1.42, z * 0.08, 0, 0, z * 0.4);
      espadaEspalda(0xdfe6ee, L(ac));
      if (!u.conFoto) pon(new THREE.CylinderGeometry(0.43, 0.43, 0.3, 20, 1, true, -Math.PI / 2, Math.PI), negro, 0, 1.06, 0).material.side = THREE.DoubleSide;
      break;
    }
    case 'mago': {
      colores(0x23307a, 0x1c2766, 0x3a2a12, 0xe9b824);
      for (let k = 0; k < 14; k++) { const a = k * 2.4, y = 0.4 + (k % 5) * 0.1; pon(new THREE.SphereGeometry(0.03, 6, 4), B(0xffd23f), Math.cos(a) * 0.445, y, Math.sin(a) * 0.445); }
      pon(new THREE.CylinderGeometry(0.62, 0.62, 0.04, 22), L(0x23307a), 0, sobreCabeza - 0.04, 0);
      const gorro = pon(new THREE.ConeGeometry(0.38, 0.85, 18), L(0x23307a), -0.05, sobreCabeza + 0.38, 0, 0, 0, 0.18);
      pon(new THREE.TorusGeometry(0.33, 0.04, 6, 20), L(ac), 0, sobreCabeza + 0.05, 0, Math.PI / 2);
      if (!u.conFoto) pon(new THREE.ConeGeometry(0.24, 0.55, 10), blanco, 0.36, 0.82, 0, Math.PI, 0, 0);
      break;
    }
    case 'gladiador': {
      colores(0xa8784a, 0x8d6038, 0x5a3d1f, 0x5a3d1f);
      for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; pon(new THREE.BoxGeometry(0.09, 0.3, 0.12), L(0x6b4a1f), Math.cos(a) * 0.45, 0.5, Math.sin(a) * 0.45, 0, -a, 0); }
      pon(new THREE.BoxGeometry(0.06, 0.6, 0.5), L(0x6b4a1f), 0.2, 0.85, 0.28, 0, 0, 0.9);
      pon(new THREE.SphereGeometry(0.45, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), L(0xc9a227, 0x221500), 0, sobreCabeza - 0.14, 0);
      pon(new THREE.BoxGeometry(0.7, 0.28, 0.08), L(ac), -0.02, sobreCabeza + 0.3, 0);
      break;
    }
    case 'vaquero':
    default: {
      colores(0xc9b18a, 0x2a4d9b, 0x4a2c12, 0x3a2a12);
      chaleco(L(0x5c3a1a));
      pon(new THREE.ConeGeometry(0.2, 0.2, 3), L(ac), 0.4, 0.82, 0, Math.PI, 0, 0);
      pon(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 24), L(0x7a4e2d), 0, sobreCabeza - 0.02, 0);
      pon(new THREE.CylinderGeometry(0.3, 0.34, 0.32, 18), L(0x7a4e2d), 0, sobreCabeza + 0.14, 0);
      pon(new THREE.TorusGeometry(0.33, 0.03, 6, 20), L(ac), 0, sobreCabeza + 0.03, 0, Math.PI / 2);
      pon(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), L(0xe9b824), 0.42, 0.6, 0.3);
      break;
    }
    // ---------------- ATRACO ----------------
    case 'policia': {
      colores(0x1f3a6e, 0x1f3a6e, 0x111111, 0x111111);
      for (const p of u.piernas) p.children[0].material = L(0x0e1a33);
      aro(0.7, 0.06, L(0x111111));
      pon(new THREE.BoxGeometry(0.1, 0.06, 0.12), oro, 0.45, 0.7, 0);
      pon(new THREE.BoxGeometry(0.14, 0.2, 0.1), L(0x222222), 0.1, 0.65, 0.44);          // funda
      pon(new THREE.BoxGeometry(0.03, 0.32, 0.09), L(0x7fb3ff), 0.448, 0.86 - 0.16, 0.0); // corbata
      const est = new THREE.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.035 : 0.08, a = -Math.PI / 2 + k * Math.PI / 5; est[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      pon(new THREE.ShapeGeometry(est), B(0xffd23f), 0.452, 0.8, 0.22, 0, Math.PI / 2, 0);   // placa
      for (const z of [-1, 1]) pon(new THREE.BoxGeometry(0.3, 0.05, 0.12), L(0x0e1a33), 0, 1.47, z * 0.36, z * 0.35);  // hombreras
      pon(new THREE.BoxGeometry(0.08, 0.16, 0.06), L(0x111111), 0.32, 1.05, -0.36);        // radio
      pon(new THREE.CylinderGeometry(0.4, 0.36, 0.2, 18), L(0x14213d), 0, sobreCabeza + 0.06, 0);
      pon(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), L(0x0b0f1f), 0, sobreCabeza + 0.16, 0);
      pon(new THREE.BoxGeometry(0.28, 0.035, 0.46), L(0x0b0f1f), 0.34, sobreCabeza - 0.03, 0, 0, 0, -0.18);   // visera
      pon(new THREE.CircleGeometry(0.06, 6), B(0xffd23f), 0.405, sobreCabeza + 0.07, 0, 0, Math.PI / 2, 0);
      pon(new THREE.CylinderGeometry(0.412, 0.412, 0.04, 18, 1, true), B(0xffffff), 0, sobreCabeza + 0.0, 0).material.side = THREE.DoubleSide;
      break;
    }
    case 'ladron': {
      colores(0x1a1a1a, 0x141414, 0x0e0e0e, 0x333333);
      for (const p of u.piernas) p.children[0].material = L(0x111111);
      aro(0.62, 0.08, L(0x333333));
      for (const z of [-1, 0, 1]) pon(new THREE.BoxGeometry(0.12, 0.14, 0.1), L(0x2b2b2b), Math.cos(z * 0.9) * 0.44, 0.62, Math.sin(z * 0.9) * 0.44, 0, -z * 0.9, 0);   // bolsillos
      pon(new THREE.SphereGeometry(0.43, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), L(0x111111), 0, sobreCabeza - 0.12, 0);   // gorro
      pon(new THREE.TorusGeometry(0.43, 0.05, 6, 22), L(0x222222), 0, sobreCabeza - 0.12, 0, Math.PI / 2);
      pon(new THREE.SphereGeometry(0.07, 8, 6), L(0x222222), 0, sobreCabeza + 0.32, 0);
      if (!u.conFoto) pon(new THREE.TorusGeometry(0.4, 0.06, 6, 20, Math.PI * 0.62), L(0x050505), 0.02, 1.28, 0, Math.PI / 2, 0, -Math.PI * 0.31);  // antifaz
      // brazalete del color del jugador (para distinguir a los ladrones)
      pon(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 10), L(ac), 0, -0.12, 0, 0, 0, 0, u.brazos[0]);
      pon(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 10), L(ac), 0, -0.12, 0, 0, 0, 0, u.brazos[1]);
      break;
    }
  }
  return g;
}
