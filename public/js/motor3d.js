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
import { mandos } from './mandos.js';
import { renderizarConAcabado } from './post3d.js';
import { ESCALA, ALTO_PARED, OJOS } from './compartido/fps.mjs';
import { calidad } from './calidad.js';
import { crearAvatar, vestirAvatar, animarAndar, cartelNombre, moverFalda, OUTFITS } from './avatar3d.js';
import { modeloEspada, colorEspada, enClave, TUYA, CORTE, Estela } from './espada3d.js';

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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: calidad.cfg.px > 0.6, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, calidad.cfg.px));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 2, 0.05, 220);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x556070, 1.25); scene.add(hemi);
  const sol = new THREE.DirectionalLight(0xffffff, 1.3);
  sol.position.set(30, 60, 20);
  scene.add(sol);
  const mundo = new THREE.Group();
  scene.add(mundo);
  const mano = new THREE.Group();     // arma en primera persona (va pegada a la cámara)
  camera.add(mano);
  unica = { canvas, renderer, scene, camera, mundo, mano, sol, hemi, vivos: [], adornos: [], quiereSombras: false, efectos: [], ancho: 0, alto: 0 };
  calidad.aplicar = () => aplicarCalidad(unica); canvas.style.filter = calidad.cfg.color ? 'contrast(1.05) saturate(1.13)' : '';
  window.__escena3d = unica;   // (para las pruebas automáticas y las fotos de los mapas)
  return unica;
}

function liberar(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => { if (mt.map && !mt.map.eterna) mt.map.dispose(); mt.dispose(); });
  });
}

export function limpiar(E) {
  E.camSuave = null; E.resplandor = 1; E.contacto = 1; E.vineta = 0.42; E.vivos = []; E.adornos = []; E.quiereSombras = false; calidad.reiniciar(); if (E.camera.far !== 220) { E.camera.far = 220; E.camera.updateProjectionMatrix(); }
  // luz normal y sin sombras (los mapas que las quieren las encienden después)
  E.sol.castShadow = false; E.sol.color.set(0xffffff); E.sol.intensity = 1.3; E.sol.position.set(30, 60, 20); E.sol.target.position.set(0, 0, 0); E.sol.target.updateMatrixWorld();
  E.hemi.color.set(0xffffff); E.hemi.groundColor.set(0x556070); E.hemi.intensity = 1.25;
  for (const h of [...E.mundo.children]) { E.mundo.remove(h); liberar(h); }
  for (const h of [...E.mano.children]) { E.mano.remove(h); liberar(h); }
  E.efectos = [];
}

// aplica el escalón de calidad: resolución, sombras y adornos (ver calidad.js)
export function aplicarCalidad(E) {
  const c = calidad.cfg, px = Math.min(window.devicePixelRatio || 1, c.px);
  if (E.renderer.getPixelRatio() !== px) { E.renderer.setPixelRatio(px); E.ancho = 0; }
  if (E.quiereSombras) {
    const s = E.sol, on = c.sombras > 0; s.castShadow = on;
    if (on && s.shadow.mapSize.x !== c.sombras) { s.shadow.mapSize.set(c.sombras, c.sombras); s.shadow.map?.dispose(); s.shadow.map = null; }
    E.renderer.shadowMap.needsUpdate = true;
  }
  E.canvas.style.filter = c.color ? 'contrast(1.05) saturate(1.13)' : '';
  for (const o of E.adornos) { if (o.isInstancedMesh) { o.count = Math.round(o.userData.total * c.adornos); o.visible = o.count > 0; } else o.visible = c.adornos >= (o.userData.desde ?? 0.5); }
}

export function renderizar(E, W, H) {
  if (calidad.medir()) aplicarCalidad(E);
  E.nf = (E.nf || 0) + 1;
  if (E.vivos.length && E.nf % calidad.cfg.vivos === 0) { const t = performance.now() / 1000; for (const f of E.vivos) f(t); }   // agua, banderas, fuego…
  if (W !== E.ancho || H !== E.alto) {
    E.ancho = W; E.alto = H;
    E.renderer.setSize(W, H, false);
    E.camera.aspect = W / Math.max(1, H);
    E.camera.updateProjectionMatrix();
  }
  if (!(calidad.cfg.acabado && renderizarConAcabado(E, calidad.cfg))) { E.renderer.setRenderTarget(null); E.renderer.render(E.scene, E.camera); }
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
//  Personaje 3D: el muñeco articulado de avatar3d.js (el mismo
//  que en el vestíbulo, con materiales más ligeros para la partida)
// ============================================================
export { cartelNombre, moverFalda };
export function crearPersonaje(color, nombre, colorNombre = '#ffffff', quien = null) {
  return crearAvatar({ calidad: 'juego', color, nombre, colorNombre, quien, semilla: nombre });
}

// Anima piernas y brazos según la velocidad (m/s)
export function animarPersonaje(g, vel, dt) { animarAndar(g, vel, dt); }

// ============================================================
//  Armas (modelos sencillos con cajas y cilindros)
// ============================================================
const METAL = 0x33373d, NEGRO = 0x1c1e22, ACERO = 0x8d959e, NOGAL = 0x7a4a28, TAN = 0xb79a68;
export function modeloArma(tipo, eq = 'azul') {
  if (tipo === 'cuchillo') { const e = modeloEspada(eq); return fusionarArma(e, e.userData.quedan); }
  const g = new THREE.Group();
  const mats = new Map(), M = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
  const pon = (geo, c, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, M(c)); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const caja = (w, h, d, c, x = 0, y = 0, z = 0, rz = 0) => pon(new THREE.BoxGeometry(w, h, d), c, x, y, z, 0, 0, rz);
  const tubo = (r, l, c, x = 0, y = 0, z = 0, r2 = r, seg = 10) => pon(new THREE.CylinderGeometry(r, r2, l, seg), c, x, y, z, 0, 0, Math.PI / 2);
  // silueta recortada (culatas, empuñaduras, cargadores curvos)
  const forma = (pts, d, c, x = 0, y = 0, z = 0) => { const s = new THREE.Shape(); pts.forEach(([a, b], k) => s[k ? 'lineTo' : 'moveTo'](a, b)); return pon(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }).translate(0, 0, -d / 2), c, x, y, z); };
  const EMP = [[-0.03, 0], [0.035, 0], [0.01, -0.16], [-0.065, -0.15]];
  let quedan = [];
  switch (tipo) {
    case 'minigun': {
      caja(0.34, 0.17, 0.19, METAL); caja(0.16, 0.12, 0.24, 0x4a5058, -0.08, 0.02); tubo(0.1, 0.05, ACERO, 0.2, 0, 0, 0.1, 16);
      const giro = new THREE.Group(); giro.position.set(0, 0, 0); g.add(giro); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const o = tubo(0.022, 0.62, ACERO, 0.5, Math.cos(a) * 0.06, Math.sin(a) * 0.06); g.remove(o); giro.add(o); } for (const x of [0.42, 0.76]) { const o = tubo(0.092, 0.03, NEGRO, x, 0, 0, 0.092, 16); g.remove(o); giro.add(o); }
      forma(EMP, 0.04, NEGRO, -0.1, -0.08); caja(0.3, 0.03, 0.03, NEGRO, 0.02, 0.17); caja(0.03, 0.08, 0.03, NEGRO, -0.12, 0.13); caja(0.03, 0.08, 0.03, NEGRO, 0.16, 0.13); caja(0.2, 0.16, 0.12, 0x5a6b3a, -0.02, -0.12, 0.14);
      g.userData.giro = giro; quedan = [giro]; break; }
    case 'sniper':
      forma([[-0.5, -0.1], [-0.5, 0.03], [-0.16, 0.045], [0.34, 0.035], [0.34, -0.02], [0.02, -0.03], [-0.08, -0.13], [-0.13, -0.13], [-0.16, -0.03]], 0.05, 0x4a5a3c); tubo(0.017, 0.62, NEGRO, 0.62, 0.02, 0, 0.022); tubo(0.03, 0.1, NEGRO, 0.95, 0.02);
      tubo(0.032, 0.22, NEGRO, 0.02, 0.105); tubo(0.042, 0.07, NEGRO, 0.15, 0.105, 0, 0.034); tubo(0.036, 0.05, NEGRO, -0.11, 0.105, 0, 0.032); tubo(0.036, 0.004, 0x7ec8ff, 0.187, 0.105); for (const x of [-0.04, 0.08]) caja(0.02, 0.05, 0.04, METAL, x, 0.06);
      caja(0.09, 0.1, 0.035, NEGRO, 0.1, -0.07); caja(0.05, 0.012, 0.09, ACERO, -0.06, 0.03, 0.04); for (const s of [-1, 1]) pon(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), NEGRO, 0.36, -0.1, s * 0.05, s * 0.35, 0, 0.1); break;
    case 'escopeta':
      forma([[-0.42, -0.15], [-0.42, -0.02], [-0.12, 0.035], [0.02, 0.035], [0.02, -0.035], [-0.1, -0.05]], 0.045, NOGAL); caja(0.24, 0.085, 0.055, METAL, 0.08, 0.005); for (const s of [-1, 1]) tubo(0.021, 0.62, NEGRO, 0.48, 0.022, s * 0.022); forma([[-0.1, -0.03], [-0.1, 0.02], [0.12, 0.02], [0.1, -0.035]], 0.06, NOGAL, 0.36, -0.01); caja(0.012, 0.018, 0.012, 0xffd23f, 0.77, 0.05); break;
    case 'pistolas':
      caja(0.24, 0.055, 0.042, ACERO, 0.04, 0.015); caja(0.2, 0.03, 0.036, NEGRO, 0.03, -0.022); forma(EMP, 0.034, NOGAL, -0.035, -0.02); tubo(0.012, 0.04, NEGRO, 0.17, 0.018); caja(0.01, 0.014, 0.01, 0xffd23f, 0.145, 0.05); caja(0.015, 0.014, 0.03, NEGRO, -0.07, 0.05); pon(new THREE.TorusGeometry(0.025, 0.005, 6, 12), NEGRO, 0.025, -0.05, 0); break;
    case 'subfusil':
      caja(0.32, 0.09, 0.055, 0x3b4152, 0, 0.005); tubo(0.03, 0.14, NEGRO, 0.23, 0.01); tubo(0.012, 0.06, ACERO, 0.32, 0.01); forma(EMP, 0.036, NEGRO, -0.05, -0.03); forma([[0, 0], [0.055, 0], [0.075, -0.2], [0.02, -0.2]], 0.03, NEGRO, 0.06, -0.03); caja(0.2, 0.014, 0.03, NEGRO, 0, 0.06); caja(0.02, 0.03, 0.02, 0xff5a5a, 0.09, 0.08); for (const s of [-1, 1]) tubo(0.007, 0.2, ACERO, -0.25, 0.0, s * 0.022); caja(0.02, 0.11, 0.05, NEGRO, -0.35, -0.02); break;
    case 'ballesta': {
      // cureña de madera con su carril, estribo, palas de acero que se doblan, cuerda que se tensa y el virote
      forma([[-0.4, -0.13], [-0.4, 0.0], [-0.14, 0.032], [0.35, 0.032], [0.35, -0.022], [0.0, -0.034], [-0.1, -0.11]], 0.05, NOGAL); caja(0.5, 0.012, 0.03, ACERO, 0.1, 0.036); for (const s of [-1, 1]) caja(0.46, 0.01, 0.006, METAL, 0.1, 0.045, s * 0.013);
      caja(0.05, 0.05, 0.075, METAL, 0.32, 0.02); pon(new THREE.TorusGeometry(0.052, 0.007, 6, 16), METAL, 0.4, 0.005, 0, 0, Math.PI / 2); caja(0.045, 0.03, 0.04, METAL, -0.13, 0.05); forma(EMP, 0.036, NOGAL, -0.07, -0.03); pon(new THREE.TorusGeometry(0.03, 0.0045, 6, 12), METAL, -0.005, -0.055, 0); caja(0.012, 0.035, 0.012, METAL, -0.005, -0.05);
      const palas = [-1, 1].map((s) => { const q = new THREE.Group(); q.position.set(0.32, 0.035, s * 0.03); const c = new THREE.CatmullRomCurve3([[0, 0], [-0.012, 0.1], [-0.05, 0.21], [-0.095, 0.29], [-0.09, 0.325]].map(([x, z]) => new THREE.Vector3(x, 0, s * z))); const o = new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.0135, 7), M(METAL)); o.scale.y = 1.7; q.add(o); const p = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), M(ACERO)); p.position.set(-0.092, 0, s * 0.322); q.add(p); g.add(q); return q; });
      const cu = new THREE.Group(), gc = new THREE.CylinderGeometry(0.0042, 0.0042, 1, 6), ts = [0, 1].map(() => { const o = new THREE.Mesh(gc, M(0xf4efe0)); cu.add(o); return o; }), centro = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.05, 6), M(0xa33b2a)); centro.rotation.x = Math.PI / 2; cu.add(centro); g.add(cu);
      const vi = viroteModelo(); g.add(vi);
      const A = new THREE.Vector3(), P = new THREE.Vector3(), d = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0), REP = 0.2, LISTA = -0.118;
      g.userData.nuez = (k) => REP + (LISTA - REP) * k;
      // k: 0 = cuerda suelta, 1 = enganchada atrás. Cuanto más atrás, más se doblan las palas
      g.userData.tensar = (k, conVirote = true) => {
        P.set(g.userData.nuez(k), 0.053, 0);
        palas.forEach((q, n) => { const s = n ? 1 : -1; q.rotation.y = -s * Math.max(-0.05, k) * 0.42; q.updateMatrix(); A.set(-0.092, 0.012, s * 0.322).applyMatrix4(q.matrix); d.copy(A).sub(P); const l = d.length(), o = ts[n]; o.position.copy(P).addScaledVector(d, 0.5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(U, d.normalize()); });
        centro.position.copy(P); vi.position.set(LISTA + 0.215, 0.056, 0); vi.visible = conVirote;
      };
      g.userData.virote = vi; g.userData.tensar(1); quedan = [cu, vi, ...palas]; break; }
    case 'arco': {
      // arco recurvo: palas de madera, empuñadura de cuero, cuerda (se tensa) y la flecha puesta
      const pal = (s) => { const c = new THREE.CatmullRomCurve3([[0.03, 0.05], [0.055, 0.16], [0.03, 0.34], [-0.055, 0.5], [-0.095, 0.58], [-0.07, 0.64]].map(([x, y]) => new THREE.Vector3(x, y * s, 0))); const q = new THREE.TubeGeometry(c, 16, 0.017, 7); return pon(q, 0x9a5a2c, 0, 0, 0); }; pal(1); pal(-1);
      pon(new THREE.CylinderGeometry(0.023, 0.023, 0.14, 10), 0x3b2417, 0.03, 0, 0); for (const s of [-1, 1]) { pon(new THREE.TorusGeometry(0.024, 0.005, 6, 12), 0xd4a017, 0.03, s * 0.075, 0, Math.PI / 2); pon(new THREE.SphereGeometry(0.012, 8, 6), 0xd4a017, -0.07, s * 0.64, 0); }
      const cu = new THREE.Group(); g.add(cu); const gc = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5), t1 = new THREE.Mesh(gc, M(0xf4efe0)), t2 = new THREE.Mesh(gc, M(0xf4efe0)); cu.add(t1, t2);
      const fl = flechaModelo(); g.add(fl);
      const A = new THREE.Vector3(-0.075, 0.635, 0), B = new THREE.Vector3(-0.075, -0.635, 0), P = new THREE.Vector3(), d = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0);
      g.userData.flecha = fl; g.userData.tensar = (k, conFlecha = true, lado = 1) => { P.set(-0.075 - k * 0.33, lado < 0 ? 0.05 : 0, lado < 0 ? -0.03 : 0); for (const [o, X] of [[t1, A], [t2, B]]) { d.copy(X).sub(P); const l = d.length(); o.position.copy(P).addScaledVector(d, 0.5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(U, d.normalize()); } fl.position.set(P.x + 0.36, lado < 0 ? P.y : 0.012, lado < 0 ? P.z : 0.02); fl.visible = conFlecha; };
      g.userData.tensar(0); quedan = [cu, fl]; break; }
    case 'taser':
      caja(0.24, 0.1, 0.06, 0xffd23f); forma(EMP, 0.045, 0x222222, -0.05, -0.04); caja(0.05, 0.05, 0.07, 0x222222, 0.13, 0.005); for (const s of [-1, 1]) caja(0.03, 0.012, 0.012, 0x3ec1ff, 0.165, 0.005, s * 0.02); caja(0.1, 0.012, 0.03, 0x222222, 0, 0.056); break;
    default: // rifle
      caja(0.3, 0.085, 0.055, METAL, 0, 0.005); caja(0.24, 0.06, 0.05, TAN, 0.26, 0.008); tubo(0.013, 0.24, NEGRO, 0.46, 0.012); tubo(0.02, 0.06, NEGRO, 0.59, 0.012); forma(EMP, 0.036, NEGRO, -0.08, -0.03); forma([[0, 0], [0.065, 0], [0.11, -0.17], [0.05, -0.185]], 0.032, NEGRO, 0.02, -0.03); forma([[-0.24, -0.1], [-0.24, 0.035], [-0.06, 0.03], [0, 0], [-0.06, -0.03]], 0.04, TAN, -0.15, 0); caja(0.34, 0.012, 0.028, NEGRO, 0.12, 0.052);
      caja(0.02, 0.05, 0.012, NEGRO, 0.36, 0.075); tubo(0.02, 0.05, NEGRO, -0.02, 0.085); tubo(0.0165, 0.003, 0xff6b6b, 0.007, 0.085); break;
  }
  return fusionarArma(g, quedan);
}
function fusionarArma(g, quedan) { const u = g.userData; fusionar(g, quedan); g.userData = u; return g; }
export function flechaModelo(g = 1) {            // g = grosor (las que vuelan van más gordas: si no, de lejos ni se ven)
  const f = new THREE.Group(), L = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: g > 1 ? c : 0, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.0065 * g, 0.0065 * g, 0.72, 6), L(g > 1 ? 0xf0d9a8 : 0xd9b98a)); a.rotation.z = Math.PI / 2; f.add(a);
  const p = new THREE.Mesh(new THREE.ConeGeometry(0.017 * g, 0.06 * g, 6), L(0xb9c2cc)); p.rotation.z = -Math.PI / 2; p.position.x = 0.385; f.add(p);
  for (let k = 0; k < 3; k++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.035 * g), L(k ? 0xffffff : 0xff2f55)), h = new THREE.Group(); h.rotation.x = k * 2.094; q.position.set(-0.28, 0.02 * g, 0); h.add(q); f.add(h); }
  return f;
}

// Virote de ballesta: corto, gordito y con dos plumas a los lados
export function viroteModelo(g = 1) {
  const f = new THREE.Group(), L = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: g > 1 ? c : 0, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.0075 * g, 0.0075 * g, 0.4, 7), L(g > 1 ? 0xf0d9a8 : 0xc9a06a)); a.rotation.z = Math.PI / 2; f.add(a);
  const p = new THREE.Mesh(new THREE.ConeGeometry(0.0155 * g, 0.065, 4), L(0xb9c2cc)); p.rotation.z = -Math.PI / 2; p.position.x = 0.23; f.add(p);
  for (const [k, c] of [[0.35, 0xff2f55], [Math.PI - 0.35, 0xff2f55], [Math.PI / 2, 0xffffff]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.03 * g), L(c)), h = new THREE.Group(); h.rotation.x = k - Math.PI / 2; q.position.set(-0.14, 0.018 * g, 0); h.add(q); f.add(h); }
  return f;
}

// Arma en tu mano (primera persona): se coloca abajo a la derecha de la cámara
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), ABAJO = new THREE.Vector3(0, -1, 0);
const tramo = (x, a, b) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mezcla = (a, b, k) => a + (b - a) * k;
// objeto: (opcional) un modelo cualquiera —botiquín, granada…— que se sujeta con una mano
export function ponerArmaMano(E, tipo, eq, objeto = null) {
  E.mano.userData.estela?.quitar();
  for (const h of [...E.mano.children]) { E.mano.remove(h); liberar(h); }
  E.mano.position.set(0, 0, 0); E.mano.rotation.set(0, 0, 0);
  if (!tipo) return;
  const arma = new THREE.Group(); E.mano.add(arma);
  // las manos que la sujetan (guantes), con su antebrazo hacia (bx, by, bz)
  const piel = new THREE.MeshLambertMaterial({ color: 0x3a3f4a }), manga = new THREE.MeshLambertMaterial({ color: E.colorManga || 0x4b5563 });
  const manoEn = (x, y, z, bx, by, bz) => { const h = new THREE.Group(); h.position.set(x, y, z); const p = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), piel); p.scale.set(0.95, 1.05, 1.2); h.add(p); for (let k = 0; k < 4; k++) { const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.032, 3, 6), piel); d.position.set(-0.03, 0.018 - k * 0.021, -0.014); d.rotation.set(0.2, 0, Math.PI / 2); h.add(d); } const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.043, 0.42, 9), manga); h.add(b); h.userData.brazo = b; brazoHacia(h, bx, by, bz); arma.add(h); return h; };
  if (objeto) {
    arma.add(objeto); objeto.scale.setScalar(0.62); objeto.position.set(0.19, -0.19, -0.5); objeto.rotation.y = Math.PI / 2; const h = manoEn(0.19, -0.27, -0.44, 0.3, -0.5, 0.9), h2 = manoEn(-0.3, -0.62, -0.3, -0.3, -0.6, 0.9); const b = objeto.userData.agarre || [0, -0.07, 0]; h.position.set(0.19 + b[2] * 0.62, -0.215 + b[1] * 0.62, -0.5 - b[0] * 0.62);
    E.mano.userData = { retroceso: 0, tipo: 'objeto', flashes: [], tFlash: 0, arma, modelo: objeto, mano1: h, mano2: h2, apunta: 0, tension: 0, recarga: 0, q: 0, usa: 0, carga: 0 }; return;
  }
  const cu = tipo === 'cuchillo', ar = tipo === 'arco', ba = tipo === 'ballesta', a = modeloArma(tipo, eq);
  a.scale.setScalar(cu ? 0.92 : ar ? 0.8 : 0.72);
  const u = { retroceso: 0, tipo, flashes: [], tFlash: 0, arma, modelo: a, apunta: 0, tension: 0, recarga: 0, q: 0 };
  if (cu) {
    arma.add(a); const h = manoEn(-0.015, 0, 0, 0, 0, 1); h.userData.brazo.removeFromParent(); a.add(h); h.scale.setScalar(1.08); h.rotation.set(Math.PI, 0, Math.PI / 2);
    u.brazo = h.userData.brazo; arma.add(u.brazo); u.estela = new Estela(E.mano, colorEspada(eq));
  } else if (ar) {
    // el arco un poco inclinado hacia la derecha (como se sujeta de verdad) y la flecha recta hacia la mira
    const pv = new THREE.Group(); pv.position.set(0.165, -0.165, -0.56); pv.rotation.z = -0.36; pv.add(a); a.rotation.y = Math.PI / 2; arma.add(pv); u.pivote = pv;
    manoEn(0.16, -0.185, -0.575, -0.5, -0.5, 0.9); u.mano2 = manoEn(0.12, -0.1, -0.5, 0.6, -0.45, 0.9); u.mano2.scale.setScalar(0.86); a.userData.flecha.scale.set(1, 1.45, 1.45);
  } else {
    a.rotation.y = Math.PI / 2; a.position.set(0.2, -0.2, -0.5); arma.add(a);    // el modelo apunta a +x; la cámara mira a -z
    if (tipo === 'pistolas') { manoEn(0.2, -0.27, -0.46, 0.25, -0.5, 0.9); const b = modeloArma('pistolas'); b.rotation.y = Math.PI / 2; b.scale.setScalar(0.72); b.position.set(-0.2, -0.2, -0.5); arma.add(b); manoEn(-0.2, -0.27, -0.46, -0.25, -0.5, 0.9); }
    else { u.mano2 = manoEn(0.2, -0.28, -0.44, 0.3, -0.5, 0.9); manoEn(0.185, -0.235, tipo === 'subfusil' ? -0.62 : ba ? -0.68 : -0.74, -0.65, -0.55, 0.9); }
  }
  // fogonazo en la boca del cañón (se enciende un instante al disparar)
  if (!cu && !ar && !ba) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const forma = new THREE.Shape();
    for (let k = 0; k < 16; k++) { const r = k % 2 ? 0.045 : 0.13, a = k * Math.PI / 8; forma[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    for (const x of tipo === 'pistolas' ? [0.2, -0.2] : [0.2]) {
      const f = new THREE.Mesh(new THREE.ShapeGeometry(forma), mat);
      f.position.set(x, -0.19, tipo === 'pistolas' ? -0.68 : tipo === 'sniper' ? -1.25 : tipo === 'subfusil' ? -0.78 : -1.02); f.visible = false;
      arma.add(f); u.flashes.push(f);
    }
  }
  E.mano.userData = u;
}
// antebrazo de una mano: sale de la muñeca hacia (x, y, z)
// (si se da "arma", la dirección es la de la cámara aunque el arma esté girada)
function brazoHacia(h, x, y, z, largo = 0.42, arma = null) { const b = h.userData.brazo; _v.set(x, y, z).normalize(); if (arma) _v.applyQuaternion(_q.copy(arma.quaternion).multiply(h.quaternion).invert()); b.position.copy(_v).multiplyScalar(largo / 2 + 0.02); b.scale.y = largo / 0.42; b.quaternion.setFromUnitVectors(ABAJO, _v); }

// Empieza un corte con la espada (n = 0 o 1: de derecha a izquierda o al revés)
export function estocada(E, n = 0) { const u = E.mano.userData; if (u && u.tipo === 'cuchillo') { u.atq = 0; u.nAtq = n % 2; } }
export const enCorte = (E) => E.mano.userData?.atq != null && E.mano.userData.atq < 0.7;
// la cámara acompaña el corte: se inclina hacia el lado y se agacha un poco, como las piernas
export function camaraCorte(E) {
  const u = E.mano.userData, t = u && u.atq; if (t == null) return;
  const s = u.nAtq ? -1 : 1, ida = tramo(t, 0.02, 0.13) * (1 - tramo(t, 0.14, 0.3)), pega = tramo(t, 0.14, 0.3) * (1 - tramo(t, 0.42, 0.95));
  E.camera.rotation.z += s * (pega * 0.075 - ida * 0.035); E.camera.rotation.y += s * (pega * 0.03 - ida * 0.02); E.camera.rotation.x -= pega * 0.02; E.camera.position.y -= pega * 0.13 + ida * 0.06;
}

export function retroceso(E, fuerza = 1) { const u = E.mano.userData; if (!u) return; u.retroceso = Math.min(1.5, (u.retroceso || 0) + fuerza); u.tFlash = 0.055; for (const f of u.flashes || []) { f.rotation.z = Math.random() * 6; f.scale.setScalar(0.8 + Math.random() * 0.6 + fuerza * 0.3); } }

// op: { apunta (0/1, lleva el arma al centro), tension (0..1, arco), recarga (0/1), prog (0..1, por dónde va la recarga),
//       dur (s que dura la recarga), flecha (¿queda flecha puesta?), gira }
export function animarMano(E, dt, andando, op = {}) {
  const u = E.mano.userData || {}, propia = u.tipo === 'arco' || u.tipo === 'ballesta' || u.tipo === 'cuchillo';
  u.retroceso = Math.max(0, (u.retroceso || 0) - dt * 6);
  u.tFlash = Math.max(0, (u.tFlash || 0) - dt);
  for (const f of u.flashes || []) f.visible = u.tFlash > 0;
  u.paso = (u.paso || 0) + dt * (andando ? 9 : 2);
  const ap = u.apunta = (u.apunta || 0) + ((op.apunta ? 1 : 0) - (u.apunta || 0)) * Math.min(1, dt * 14), q = 1 - ap * 0.85;
  const rec = u.recarga = (u.recarga || 0) + ((op.recarga > 0 && !propia ? 1 : 0) - (u.recarga || 0)) * Math.min(1, dt * 9);
  E.mano.position.set((Math.sin(u.paso) * (andando ? 0.012 : 0.003)) * q, (Math.abs(Math.cos(u.paso)) * (andando ? 0.015 : 0.004)) * q - rec * 0.13, u.retroceso * 0.08);
  E.mano.rotation.set(u.retroceso * 0.12 * (1 - ap * 0.6) - rec * 0.5, 0, rec * 0.35);
  if (!u.arma) return;
  const dobles = u.tipo === 'pistolas';
  u.arma.position.set(dobles || u.tipo === 'arco' || u.tipo === 'cuchillo' ? 0 : -0.2 * ap, (dobles ? 0.05 : u.tipo === 'arco' ? 0.03 : 0.118) * ap, (dobles ? 0.02 : 0.08) * ap); u.arma.rotation.set(0, 0, 0);
  if (u.modelo.userData.giro) { u.vgiro = (u.vgiro || 0) + ((op.gira ? 34 : 0) - (u.vgiro || 0)) * Math.min(1, dt * 4); u.modelo.userData.giro.rotation.x += u.vgiro * dt; }
  // la recarga avanza sola, sin saltos, y se va ajustando a lo que dice el servidor
  if (op.recarga > 0 && op.prog !== undefined) { u.q = u.q > 0 ? u.q + dt / (op.dur || 1) : 0.001; u.q = Math.min(1, u.q + (op.prog - u.q) * Math.min(1, dt * 6)); } else u.q = 0;
  if (u.tipo === 'objeto') manoObjeto(u, dt, op); else if (u.tipo === 'arco') manoArco(E, u, dt, op); else if (u.tipo === 'ballesta') manoBallesta(E, u, dt, op); else if (u.tipo === 'cuchillo') manoEspada(u, dt);
}

// Un objeto: se queda quieto en la mano; al usarlo se lleva al centro (curarse) o hacia atrás (coger impulso para lanzar)
//   op.usa: 0..1 (por dónde va la cura) · op.carga: 0..1 (fuerza del lanzamiento)
function manoObjeto(u, dt, op) {
  const k = u.usa += ((op.usa > 0 ? 1 : 0) - u.usa) * Math.min(1, dt * 8), c = u.carga += ((op.carga || 0) - u.carga) * Math.min(1, dt * 16), t = performance.now() / 1000, a = u.arma;
  u.lanza = Math.max(0, (u.lanza || 0) - dt * 4.5); const l = u.lanza > 0 ? Math.sin((1 - u.lanza) * Math.PI) : 0;
  a.position.set(-0.15 * k + 0.03 * c, 0.02 * k + Math.sin(t * 9) * 0.012 * k + 0.07 * c + l * 0.12, 0.06 * k + 0.07 * c - l * 0.34); a.rotation.set(0.25 * k + 0.1 * c - l * 0.5, 0.35 * k, 0.18 * Math.sin(t * 7) * k);
  u.mano2.position.set(mezcla(-0.34, -0.02 + Math.sin(t * 9) * 0.05, k), mezcla(-0.66, -0.24 + Math.cos(t * 9) * 0.03, k), mezcla(-0.3, -0.44, k)); brazoHacia(u.mano2, -0.45, -0.55, 0.9);
}
export function lanzamiento(E) { const u = E.mano.userData; if (u && u.tipo === 'objeto') { u.lanza = 1; u.carga = 0; } }

// El arco: la mano derecha va siempre en la cuerda; al recargar baja a por otra flecha y la coloca
function manoArco(E, u, dt, op) {
  const te = u.tension += ((op.tension || 0) - u.tension) * Math.min(1, dt * 22), T = u.modelo.userData, h = u.mano2, q = u.q, rec = q > 0;
  const fuera = rec ? tramo(q, 0, 0.35) * (1 - tramo(q, 0.42, 0.9)) : 0;
  T.tensar(te, rec ? q > 0.38 : op.flecha !== false, -1);
  _p.set(-0.075 - te * 0.33, 0.05, -0.03).multiplyScalar(0.8); _p.set(_p.z, _p.y, -_p.x).applyAxisAngle(_v.set(0, 0, 1), u.pivote.rotation.z).add(u.pivote.position);   // donde se coge la cuerda
  const ox = fuera * 0.2, oy = -fuera * 0.36, oz = fuera * 0.14;
  h.position.set(_p.x + 0.03 + ox, _p.y - 0.026 + oy, _p.z + 0.03 + oz); brazoHacia(h, 0.62, -0.42 - te * 0.1, 0.85 - te * 0.25);
  if (rec && q > 0.38) { T.flecha.position.x -= oz / 0.8; T.flecha.position.y += oy / 0.8; T.flecha.position.z += ox / 0.8; T.flecha.rotation.set(0, 0, fuera * 0.5); } else T.flecha.rotation.set(0, 0, 0);
  if (te > 0.95) E.mano.position.x += Math.sin(performance.now() / 18) * 0.0015;
}

// La ballesta. Recarga: la baja, engancha la cuerda con la mano, tira hasta el «clac», pone un virote y vuelve a apuntar
function manoBallesta(E, u, dt, op) {
  const q = u.q, rec = q > 0, T = u.modelo.userData, h = u.mano2, baja = rec ? tramo(q, 0, 0.16) * (1 - tramo(q, 0.86, 1)) : 0;
  const tira = tramo(q, 0.25, 0.52), quiere = rec ? tira * tira * 0.35 + tira * 0.65 : op.flecha === false ? 0 : 1;
  u.tension += (quiere - u.tension) * Math.min(1, dt * (quiere < u.tension ? 60 : 30));
  const vibra = rec && q < 0.09 ? Math.sin(q * 520) * 0.05 * (1 - q / 0.09) : 0, clac = rec ? tramo(q, 0.51, 0.53) * (1 - tramo(q, 0.53, 0.6)) : 0, esfuerzo = tira > 0.05 && tira < 1 ? Math.sin(performance.now() / 22) * 0.0022 * tira : 0;
  T.tensar(u.tension + vibra, rec ? q > 0.6 : op.flecha !== false);
  // gira sobre sí misma (no sobre tus ojos): se tumba hacia el centro para que se vean bien el carril y la cuerda
  const arma = u.arma, tr = tira * (1 - tramo(q, 0.52, 0.6)); arma.rotation.set(0.1 * baja - tr * 0.05, 0.34 * baja, 0.72 * baja + esfuerzo * 2);
  _v.set(0.2, -0.2, -0.5); _p.copy(_v).applyEuler(arma.rotation); arma.position.add(_v).sub(_p); arma.position.x += -0.05 * baja + esfuerzo; arma.position.y += 0.05 * baja - clac * 0.014 - tr * 0.012; arma.position.z += tr * 0.05 - 0.05 * baja;
  // la mano derecha: empuñadura -> cuerda -> atrás -> a por el virote -> carril -> empuñadura
  const E3 = 0.72, enArma = (x, y, z) => _p.set(0.2 + z * E3, -0.2 + y * E3, -0.5 - x * E3);
  const nuez = T.nuez(u.tension), aCuerda = tramo(q, 0.12, 0.24), suelta = tramo(q, 0.53, 0.64), vuelve = tramo(q, 0.64, 0.78), fin = tramo(q, 0.82, 0.93);
  let x = 0.2, y = -0.28, z = -0.44; const va = (k) => { x = mezcla(x, _p.x, k); y = mezcla(y, _p.y, k); z = mezcla(z, _p.z, k); };
  if (rec) { enArma(nuez - 0.03, 0.115, 0.03); va(aCuerda); _p.set(0.46, -0.52, -0.22); va(suelta); enArma(-0.02, 0.125, 0.03); va(vuelve); _p.set(0.2, -0.28, -0.44); va(fin); }
  h.position.set(x, y, z); h.rotation.set(0, 0, 0); const fu = rec ? aCuerda * (1 - fin) : 0; brazoHacia(h, mezcla(0.3, 0.95, fu), mezcla(-0.5, -0.2, fu), mezcla(0.9, 0.5, fu), rec ? 0.75 : 0.42, arma);
  // el virote viene en la mano hasta que se queda en el carril
  const lleva = rec ? 1 - vuelve : 0, vi = T.virote; vi.rotation.set(0, -0.35 * lleva, 0.3 * lleva);
  if (lleva > 0) { _v.set(-(z + 0.5) / E3 + 0.1, (y + 0.2) / E3 - 0.05, (x - 0.2) / E3 - 0.05); vi.position.lerp(_v, lleva); }
}

// La espada: quieta delante, o en mitad de un corte (con su estela)
function manoEspada(u, dt) {
  const a = u.modelo, t = u.t = (u.t || 0) + dt, K = TUYA[u.nAtq || 0];
  if (u.atq != null) {
    const antes = u.atq, ahora = Math.min(1, antes + dt / CORTE);
    for (let k = 1; k <= 6; k++) { const f = antes + (ahora - antes) * k / 6; if (f > 0.13 && f < 0.42) { enClave(K, f, _p, _q); u.estela.apunta(_p, _q, t - dt * (1 - k / 6), 0.92); } }
    u.atq = ahora >= 1 ? null : ahora;
  }
  enClave(K, u.atq ?? 0, a.position, a.quaternion); u.estela.pinta(t);
  // el antebrazo viene siempre de abajo a la derecha, donde está tu hombro
  _v.set(-0.03, 0, 0).applyQuaternion(a.quaternion).add(a.position); _p.set(0.42, -0.66, -0.02).sub(_v); const L = _p.length(); _p.divideScalar(L);
  u.brazo.position.copy(_v).addScaledVector(_p, L / 2 + 0.02); u.brazo.scale.set(1, L / 0.42, 1); u.brazo.quaternion.setFromUnitVectors(ABAJO, _p);
}

// ============================================================
//  Efectos: trazadoras de bala y chispas
// ============================================================
export function trazadora(E, x1, y1, x2, y2, color = 0xffe066, alto1 = 1.3, alto2 = 1.2) {     // alturas en metros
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
    if (e.tipo === 'gota') { e.v.y -= 14 * dt; e.obj.position.addScaledVector(e.v, dt); }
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
  const LIM = opciones.limite || 0.55;
  // sensibilidad: la del modo x la que ha elegido el jugador x la ayuda del momento (mirilla, rival a tiro…)
  const sens = (raton) => (opciones.sensibilidad || 0.0062) * (raton ? 0.36 : 1) * (opciones.factor ? opciones.factor(raton) : 1);
  const mandar = () => { vista.extraEntrada = { r: mira.giro, p: mira.incl, ...(opciones.extra ? opciones.extra() : {}) }; vista.enviarEntradaAhora?.(); };
  const girar = (dx, dy, raton) => { const s = sens(raton); mira.giro += dx * s; mira.incl = Math.max(-LIM, Math.min(LIM, mira.incl - dy * s * (raton ? 1 : 0.85))); mandar(); };
  const abajo = (e) => {
    const boton = e.target.closest && e.target.closest('[data-boton]');
    const puedeMirarDesdeBoton = boton && (opciones.botonesMirar || ['a']).includes(boton.dataset.boton);
    if (boton && !puedeMirarDesdeBoton) return;
    if (opciones.raton && e.pointerType === 'mouse' && !boton) return;            // con ratón: ver más abajo
    if (!boton && mandos.ladoMover(e.clientX)) return;   // ahí va el joystick
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const mover = (e) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    girar(dx, dy, false);
  };
  // ordenador: un clic captura el ratón; mover = apuntar, clic izquierdo = disparar, derecho = mirilla
  const capturado = () => document.pointerLockElement === raiz;
  const rBaja = (e) => { if (e.pointerType !== 'mouse' && e.type !== 'mousedown') return; if (e.target.closest && e.target.closest('[data-boton]')) return; if (!capturado()) { if (opciones.zonaMapa && opciones.zonaMapa(e.clientX, e.clientY)) return; try { const q = raiz.requestPointerLock?.(); q?.catch?.(() => {}); } catch {} return; } vista.pulsar?.(e.button === 2 ? 'd' : 'a', true); };
  const rSube = (e) => { if (capturado() || e.button === 0 || e.button === 2) vista.pulsar?.(e.button === 2 ? 'd' : 'a', false); };
  const rMueve = (e) => { if (capturado()) girar(e.movementX || 0, e.movementY || 0, true); };
  const rRueda = (e) => { if (!capturado()) return; const a = performance.now(); if (a - (rRueda.t || 0) < 250) return; rRueda.t = a; if (opciones.rueda) { opciones.rueda(e.deltaY > 0 ? 1 : -1); return; } vista.pulsar?.('c', true); setTimeout(() => vista.pulsar?.('c', false), 60); };
  if (opciones.raton) { raiz.addEventListener('mousedown', rBaja); window.addEventListener('mouseup', rSube); window.addEventListener('mousemove', rMueve); window.addEventListener('wheel', rRueda, { passive: true }); }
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
  mira.mandar = mandar;
  mandar();
  quitarMirar = () => {
    raiz.removeEventListener('mousedown', rBaja); window.removeEventListener('mouseup', rSube); window.removeEventListener('mousemove', rMueve); window.removeEventListener('wheel', rRueda); if (capturado()) document.exitPointerLock();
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


// Todo un grupo en UNA sola malla: el color de cada pieza va pintado en los vértices, así se dibuja de
// un golpe. Lo transparente y lo que lleva dibujo queda aparte. No toca el grupo original.
const _pintura = {};
export function pintada(grupo, brillo = 45) {
  grupo.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert(), pos = [], nor = [], col = [], idx = [], sueltas = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
  grupo.traverse((o) => {
    if (!o.isMesh || !o.visible) return; const M = o.material, mt = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    if (Array.isArray(M) || M.transparent || M.map) { sueltas.push({ g: o.geometry, M, mt }); return; }
    c.copy(M.color); if (M.emissive) c.add(M.emissive); if (M.isMeshBasicMaterial) c.multiplyScalar(1.25); const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, n0 = pos.length / 3; nm.getNormalMatrix(mt);
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(mt); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    const I = o.geometry.index; if (I) for (let k = 0; k < I.count; k++) idx.push(I.getX(k) + n0); else for (let k = 0; k < P.count; k++) idx.push(k + n0);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere();
  const mat = _pintura[brillo] || (_pintura[brillo] = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: brillo, specular: brillo > 60 ? 0x9a8f70 : 0x3a3a3a }));
  return () => { const q = new THREE.Group(); if (idx.length) q.add(new THREE.Mesh(g, mat)); for (const w of sueltas) { const o = new THREE.Mesh(w.g, w.M); o.applyMatrix4(w.mt); q.add(o); } return q; };      // cada llamada da una copia (comparten geometría y material)
}

// ============================================================
//  TRAJES (outfits) de los personajes 3D: están en avatar3d-trajes.js
//  vestir(g, traje, { acento, tinte }) — acento = color del equipo o del
//  jugador; tinte = cuánto se tiñe la ropa con ese color (0 = original)
// ============================================================
export const TRAJES = OUTFITS.filter((o) => o.id).map((o) => o.id);

// El personaje tal como lo ha dejado cada uno en el vestíbulo: outfit, sombrero y complemento de la cara
export function vestirJugador(g, info, acento = info.color) {
  return vestirAvatar(g, TRAJES.includes(info.traje) ? info.traje : null, { acento, tinte: 0.6, sombrero: info.sombrero, cara: info.cara });
}
// Luchador de sumo: gordo y con el mawashi de su color (conserva la cara, el sombrero y el complemento)
export const CUERPO_SUMO = { culazo: 'sumo', rafaga: 'sumoAvispa', roca: 'sumoRoca', tifon: 'sumoTifon', zarpas: 'sumoZarpas' };
export function vestirSumo(g, info, tipo = 'culazo') { return vestirAvatar(g, CUERPO_SUMO[tipo] || 'sumo', { acento: info.color, tinte: 1, sombrero: info.sombrero, cara: info.cara }); }
// Infectado: su cara, pero de zombi, con la ropa hecha jirones de su color
export function vestirZombi(g, info) { return vestirAvatar(g, 'zombi', { acento: info.color, tinte: 0.75, sombrero: info.sombrero, cara: info.cara }); }
export function vestir(g, traje, { acento = 0xffd23f, tinte = 0 } = {}) {
  return vestirAvatar(g, traje, { acento, tinte });
}
