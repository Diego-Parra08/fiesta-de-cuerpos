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
export function ponerCamara(E, x, y, giro, incl, alto = OJOS) {
  E.camera.position.set(m(x), alto, m(y));
  E.camera.rotation.y = -giro - Math.PI / 2;
  E.camera.rotation.x = incl;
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
    const mat = new THREE.MeshLambertMaterial({ color, transparent: !!est.transparente, opacity: est.transparente ? 0.45 : 1 });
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
export function crearPersonaje(color, nombre, colorNombre = '#ffffff') {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });
  const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 4, 10), mat);
  cuerpo.position.y = 1.0;
  g.add(cuerpo);
  const blanco = new THREE.MeshBasicMaterial({ color: 0xffffff }), negro = new THREE.MeshBasicMaterial({ color: 0x1b1b2f });
  for (const s of [-1, 1]) {
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), blanco);
    ojo.position.set(0.36, 1.28, s * 0.15);
    const pupila = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), negro);
    pupila.position.set(0.46, 1.28, s * 0.15);
    g.add(ojo, pupila);
  }
  const boca = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), negro);
  boca.position.set(0.41, 1.06, 0); boca.rotation.set(0, Math.PI / 2, Math.PI);
  g.add(boca);
  const piel = new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(0.8) });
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
  g.userData = { cuerpo, brazos, piernas, mano, nombreSp, extra, mat, fase: 0, color };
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
  a.scale.setScalar(0.62);
  a.position.set(0.24, -0.24, -0.5);
  E.mano.add(a);
  if (tipo === 'pistolas') { const b = modeloArma('pistolas'); b.rotation.y = Math.PI / 2; b.scale.setScalar(0.62); b.position.set(-0.24, -0.24, -0.5); E.mano.add(b); }
  E.mano.userData = { retroceso: 0, tipo };
}

export function retroceso(E, fuerza = 1) { if (E.mano.userData) E.mano.userData.retroceso = Math.min(1.5, (E.mano.userData.retroceso || 0) + fuerza); }

export function animarMano(E, dt, andando) {
  const u = E.mano.userData || {};
  u.retroceso = Math.max(0, (u.retroceso || 0) - dt * 6);
  u.paso = (u.paso || 0) + dt * (andando ? 9 : 2);
  E.mano.position.set(Math.sin(u.paso) * (andando ? 0.012 : 0.003), Math.abs(Math.cos(u.paso)) * (andando ? 0.015 : 0.004), u.retroceso * 0.08);
  E.mano.rotation.x = u.retroceso * 0.12;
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
