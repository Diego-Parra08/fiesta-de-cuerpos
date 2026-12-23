// ============================================================
//  munecos.js — Los personajes del vestíbulo en los modos que se
//  dibujan en 2D (fútbol, zona de pruebas, podio…)
// ------------------------------------------------------------
//  Cada fotograma se pinta el muñeco 3D de cada jugador (con su
//  outfit, su sombrero y su cara) en una casilla de un lienzo 3D
//  escondido, y después el modo copia su casilla donde toque:
//     1) prepararMunecos([{ clave, info, vx, vy, ... }], dt)
//     2) dibujarMuneco(ctx, clave)   -> con los PIES en (0, 0)
//  Así van todos de una vez y se ordenan con lo demás del dibujo.
//  Para un dibujo suelto (ayudas, premios, portada): figura(ctx, {...})
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { crearAvatar, vestirAvatar, animarAndar, animarAvatar, liberarAvatar, BAILES } from './avatar3d.js';
import { mano, expresion } from './avatar3d-gestos.js';

let R = null, escena, camara, roto = false;
const figuras = new Map();               // clave -> { g, firma, ang, celda… }
const G = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
// casilla en metros: ancho, alto y a qué altura quedan los pies
const CAJA = { an: 2.7, al: 2.95, pie: 0.42 };

function empezar() {
  if (R || roto) return !roto;
  try {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.setPixelRatio(1); R.setClearColor(0x000000, 0); R.autoClear = false;
    escena = new THREE.Scene();
    escena.add(new THREE.HemisphereLight(0xffffff, 0x8a8fa8, 2.1));
    const sol = new THREE.DirectionalLight(0xfff4e0, 2.2); sol.position.set(-2.5, 5, 4); escena.add(sol);
    camara = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
    cv.addEventListener('webglcontextlost', () => { roto = true; });
  } catch { roto = true; }
  return !roto;
}
export const hayMunecos = () => empezar();

const firmaDe = (i) => [i.color, i.quien || '', i.nombre || '', i.traje || '', i.acento || '', i.sombrero || '', i.cara || ''].join('|');
function crear(p) {
  const i = p.info, g = crearAvatar({ calidad: 'juego', color: i.color || '#ff5a5f', nombre: i.nombre || '', semilla: i.nombre || p.clave, quien: i.quien, conNombre: false });
  vestirAvatar(g, i.traje || null, { acento: i.acento || i.color, tinte: 0.6, sombrero: i.sombrero, cara: i.cara });
  if (i.alCrear) i.alCrear(g, THREE);
  escena.add(g);
  return { g, firma: firmaDe(i), ang: null, visto: 0, patada: 0, z: 0, t: Math.random() * 5 };
}

// el que acaba de darle al balón mueve la pierna
export function patada(clave) { const f = figuras.get(clave); if (f) f.patada = 0.34; }

const girar = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };

/**
 * lista: [{ clave, info (jugador), vx, vy (px/s), z (altura del salto), mirar {x,y}, expr, emote {id, edad},
 *   ppm (píxeles REALES por metro), incl (grados: 0 = de frente, 90 = desde arriba), ang (hacia dónde mira, fijo; en la pantalla: 0 derecha, 90º abajo),
 *   baile, pose: 'estirada' | 'segada' | 'roto', yeso, guantes, tam }]
 */
export function prepararMunecos(lista, dt, marca = '') {
  if (!empezar()) return false;
  const ahora = performance.now();
  // casillas: en filas dentro del lienzo escondido
  let x = 0, y = 0, fila = 0, W = 64, H = 64; const max = Math.min(4096, R.capabilities.maxTextureSize);
  for (const p of lista) {
    let f = figuras.get(p.clave);
    if (f && f.firma !== firmaDe(p.info)) { escena.remove(f.g); liberarAvatar(f.g); f = null; }
    if (!f) { f = crear(p); figuras.set(p.clave, f); }
    f.visto = ahora; f.marca = marca;
    const w = Math.max(16, Math.min(1024, Math.ceil(CAJA.an * p.ppm))), h = Math.max(16, Math.min(1120, Math.ceil(CAJA.al * p.ppm)));
    if (x + w > max) { x = 0; y += fila; fila = 0; }
    f.celda = { x, y, w, h }; x += w; fila = Math.max(fila, h); W = Math.max(W, x); H = Math.max(H, y + h);
    animar(f, p, dt);
  }
  const cv = R.domElement;
  if (cv.width < W || cv.height < H) R.setSize(Math.max(cv.width, Math.min(max, W + 64)), Math.max(cv.height, Math.min(max, H + 32)), false);
  R.setScissorTest(false); R.clear(); R.setScissorTest(true);
  for (const f of figuras.values()) f.g.visible = false;
  for (const p of lista) {
    const f = figuras.get(p.clave), c = f.celda, inc = (p.incl ?? 27) * G, tam = p.tam || 1;
    // cámara sin perspectiva, inclinada: los pies siempre caen en el mismo punto de la casilla
    camara.left = -CAJA.an / 2; camara.right = CAJA.an / 2; camara.bottom = -CAJA.pie; camara.top = CAJA.al - CAJA.pie; camara.updateProjectionMatrix();
    camara.position.set(0, Math.sin(inc) * 12, Math.cos(inc) * 12); camara.up.set(0, 1, 0); camara.lookAt(0, 0, 0);
    f.g.visible = true; f.g.scale.set(tam * 1.1, tam, tam * 1.1);          // un pelín más anchos: de lejos se ven mejor
    R.setViewport(c.x, cv.height - c.y - c.h, c.w, c.h); R.setScissor(c.x, cv.height - c.y - c.h, c.w, c.h);
    R.render(escena, camara); f.g.visible = false;
  }
  // los que hace rato que no salen, fuera
  for (const [k, f] of figuras) if (ahora - f.visto > 9000) { escena.remove(f.g); liberarAvatar(f.g); figuras.delete(k); }
  return true;
}

function animar(f, p, dt) {
  const u = f.g.userData, J = u.J, v = Math.hypot(p.vx || 0, p.vy || 0), z = p.z || 0, M = 76;
  f.t += dt;
  // ---- hacia dónde mira ----
  let quiero;
  if (p.ang !== undefined) quiero = p.ang;
  else if (v > 45) quiero = Math.atan2(p.vy, p.vx);
  else quiero = Math.PI / 2 - Math.max(-1, Math.min(1, p.mirar ? p.mirar.x : 0.35)) * 0.95;      // quieto: medio de frente, para que se le vea la cara
  f.ang = f.ang === null || p.ang !== undefined ? quiero : girar(f.ang, quiero, Math.min(1, dt * (v > 45 ? 12 : 6)));
  f.g.rotation.set(0, -f.ang, 0);
  const em = p.emote, baile = p.baile || (p.expr === 'celebra' ? bailePara(p) : null);
  if ((em && em.id) || (baile && v < 60 && z < 5)) {
    animarAvatar(f.g, dt, { emote: em ? em.id : null, tEmote: em ? em.edad : 9, baile: em ? null : baile });
  } else {
    u.claveAnim = undefined; if (u.expr) expresion(u, null);
    animarAndar(f.g, z > 4 ? 0 : v / M * 1.35, dt);
    J.raiz.rotation.set(0, 0, 0);
    if (z > 4) enElAire(J, Math.min(1, z / 40), f.t);
    else if (p.expr === 'esfuerzo' && v < 200) { J.pecho.rotation.z -= 0.14; brazoA(J, 0, 0.9, 0.5, 1.1); brazoA(J, 1, 0.9, 0.5, 1.1); }
    else if (p.expr === 'susto') { for (let i = 0; i < 2; i++) mano(J, i, V(0.12, 0.62 + Math.sin(f.t * 32 + i) * 0.015, i ? 0.27 : -0.27), V(0, 0, i ? 1 : -1)); }
    else if (p.expr === 'mareo') { const q = f.t * 5; J.raiz.rotation.x = Math.sin(q) * 0.13; J.raiz.rotation.z = Math.cos(q * 0.8) * 0.12; J.cabeza.rotation.x += Math.sin(q + 1) * 0.35; J.cabeza.rotation.z += Math.cos(q) * 0.22; brazoA(J, 0, Math.sin(q) * 0.4, 0.7, 0.5); brazoA(J, 1, Math.cos(q) * 0.4, 0.7, 0.5); }
  }
  if (p.pose === 'segada') {          // tumbado con los pies por delante (el modo gira la casilla)
    J.musloD.rotation.set(0, 0, 0.5); J.rodillaD.rotation.z = -0.05; J.musloI.rotation.set(0, 0, 1.0); J.rodillaI.rotation.z = -1.5; J.pecho.rotation.z = -0.25; J.cabeza.rotation.z = -0.35; brazoA(J, 0, -0.9, 0.5, 0.2); brazoA(J, 1, 0.4, 1.0, 0.3);
  } else if (p.pose === 'estirada') { // portero volando: los brazos por encima de la cabeza
    for (let i = 0; i < 2; i++) mano(J, i, V(0.14, 0.78, i ? 0.12 : -0.12), V(0, 0, i ? 1 : -1)); J.musloI.rotation.z = 0.25; J.rodillaI.rotation.z = -0.8; J.musloD.rotation.z = -0.12;
  } else if (p.pose === 'roto') {     // ¡las piernas en zigzag! (dibujos animados)
    J.raiz.position.y = -0.42; for (const [L, s] of [['I', -1], ['D', 1]]) { J['muslo' + L].rotation.set(-s * 0.95, 0, 0.2); J['rodilla' + L].rotation.set(s * 1.75, 0, 0); J['tobillo' + L].rotation.set(-s * 0.8, 0, 0); }
    for (let i = 0; i < 2; i++) mano(J, i, V(0.16, 0.3, i ? 0.13 : -0.13), V(0, -0.2, i ? 1 : -1)); J.cabeza.rotation.z = 0.25 + Math.sin(f.t * 20) * 0.04;
  } else if (p.pose === 'portero' && v < 60) { const q = f.t * 6; J.raiz.position.y = -0.1 + Math.abs(Math.sin(q)) * 0.05; for (let i = 0; i < 2; i++) { mano(J, i, V(0.26, 0.12 + Math.sin(q) * 0.03, i ? 0.42 : -0.42), V(-0.3, -1, i ? 0.6 : -0.6)); } for (const [L, s] of [['I', -1], ['D', 1]]) { J['muslo' + L].rotation.set(-s * 0.2, 0, 0.5); J['rodilla' + L].rotation.z = -0.8; J['tobillo' + L].rotation.z = 0.3; } }
  if (f.patada > 0) {                 // chut con la derecha
    f.patada -= dt; const k = 1 - Math.max(0, f.patada) / 0.34, q = k < 0.35 ? -0.8 * (k / 0.35) : -0.8 + 2.1 * Math.sin((k - 0.35) / 0.65 * Math.PI * 0.62);
    J.musloD.rotation.set(0, 0, q); J.rodillaD.rotation.z = k < 0.45 ? -1.3 : -0.12; J.tobilloD.rotation.z = -0.35; J.pecho.rotation.z -= q * 0.16; brazoA(J, 0, q * 0.8, 0.5, 0.3); brazoA(J, 1, -q * 0.7, 0.45, 0.3);
  }
  extras(f, p, u, J);
  if (u.real) u.real.actualizar();
}
const brazoA = (J, i, ad, fu, codo) => { const L = i ? 'D' : 'I', s = i ? 1 : -1; J['hombro' + L].rotation.set(-s * fu, 0, ad); J['codo' + L].rotation.set(0, 0, codo); };
function enElAire(J, k, t) {
  J.musloI.rotation.set(0, 0, 0.75 * k); J.rodillaI.rotation.z = -1.2 * k; J.musloD.rotation.set(0, 0, -0.15 * k); J.rodillaD.rotation.z = -0.9 * k;
  for (let i = 0; i < 2; i++) brazoA(J, i, 0.3, 1.2 * k + Math.sin(t * 16 + i) * 0.12, 0.5);
}
const LISTA = BAILES.filter((b) => b.id && !['gusano', 'moonwalk', 'rana'].includes(b.id)).map((b) => b.id);
const bailePara = (p) => { const b = p.info.baileElegido || p.info.baile; if (b) return b; let h = 0; for (const c of String(p.info.nombre || p.clave)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return LISTA[h % LISTA.length]; };

// guantes de portero y piernas escayoladas
let gGuante, gYeso, mGuante, mYeso, mRaya;
function extras(f, p, u, J) {
  if (p.guantes && !f.guantes) {
    gGuante = gGuante || new THREE.SphereGeometry(0.085, 10, 8); mGuante = mGuante || new THREE.MeshLambertMaterial({ color: 0xc0ff3e }); mRaya = mRaya || new THREE.MeshLambertMaterial({ color: 0xff9f1c });
    f.guantes = [J.munecaI, J.munecaD].map((m) => { const o = new THREE.Group(), a = new THREE.Mesh(gGuante, mGuante), b = new THREE.Mesh(gGuante, mRaya); a.scale.set(0.75, 1.25, 1.05); a.position.y = -0.09; b.scale.set(0.62, 0.35, 0.7); b.position.y = 0.0; o.add(a, b); m.add(o); return o; });
  }
  if (f.guantes) for (const o of f.guantes) o.visible = !!p.guantes;
  if (p.yeso && !f.yeso) {
    gYeso = gYeso || new THREE.CylinderGeometry(0.095, 0.088, 0.36, 12); mYeso = mYeso || new THREE.MeshLambertMaterial({ color: 0xffffff });
    f.yeso = [J.rodillaI, J.rodillaD].map((m) => { const o = new THREE.Mesh(gYeso, mYeso); o.position.y = -0.2; m.add(o); return o; });
  }
  if (f.yeso) for (const o of f.yeso) o.visible = !!p.yeso;
}

/** Copia el muñeco ya preparado: los pies en (0,0) del contexto. ppu = unidades del dibujo por metro. */
export function dibujarMuneco(ctx, clave, ppu, alfa = 1) {
  const f = figuras.get(clave); if (!f || !f.celda || roto) return false;
  const c = f.celda, w = CAJA.an * ppu, h = CAJA.al * ppu;
  if (alfa < 1) { ctx.save(); ctx.globalAlpha *= alfa; }
  ctx.drawImage(R.domElement, c.x, c.y, c.w, c.h, -w / 2, -(CAJA.al - CAJA.pie) * ppu, w, h);
  if (alfa < 1) ctx.restore();
  return true;
}

/** Un muñeco suelto, con los pies en (0,0). d = { color, sombrero, cara, traje, quien, nombre, anim, z, expr, escala, baile } (como dibujarPersonaje) */
const claves = new WeakMap(); let nClave = 0;
export function figura(ctx, d) {
  if (!empezar()) return false;
  if (d.anim && !claves.has(d.anim)) claves.set(d.anim, 'fig' + (++nClave));
  const clave = d.clave || claves.get(d.anim) || 'fig', q = (d.anim && d.anim.ultimo) || {}, esc = d.escala || 1, m = ctx.getTransform(), k = Math.hypot(m.a, m.b) || 1, ppu = 76 * esc;
  prepararMunecos([{ clave, info: { color: d.color, sombrero: d.sombrero, cara: d.cara, traje: d.traje, acento: d.acento, quien: d.quien, nombre: d.nombre || clave, baileElegido: d.baile },
    vx: q.vx || 0, vy: q.vy || 0, z: d.z || 0, mirar: q.mirar, expr: d.expr, ppm: Math.max(24, ppu * k), incl: d.incl ?? 12, ang: d.ang }], q.dt || 0.016, 'figura');
  ctx.save(); ctx.translate(0, -(d.z || 0) * esc); dibujarMuneco(ctx, clave, ppu); ctx.restore();
  return true;
}
/** Retratos que bailan en canvas pequeños (premios). Cada jugador se dibuja UNA vez aunque salga en varias tarjetas. */
const retratos = new Set(); let bucle = false, antR = 0, nR = 0;
export function retrato3d(canvas, j) {
  if (!empezar()) return false;
  retratos.add({ canvas, j, clave: 'retrato' + (j.id || j.nombre || '') });
  if (!bucle) { bucle = true; antR = performance.now(); requestAnimationFrame(pasoRetratos); }
  return true;
}
function pasoRetratos(t) {
  for (const r of retratos) if (!r.canvas.isConnected) retratos.delete(r);
  if (!retratos.size) { bucle = false; return; }
  requestAnimationFrame(pasoRetratos);
  if (++nR % 2) return;                                          // 30 veces por segundo sobra
  const dt = Math.min(0.06, (t - antR) / 1000), dpr = Math.min(window.devicePixelRatio || 1, 2); antR = t;
  const ven = [...retratos].filter((r) => { const q = r.canvas.getBoundingClientRect(); return q.width && q.bottom > 0 && q.top < innerHeight; }); if (!ven.length) return;
  const ppu = (r) => r.canvas.clientHeight / 2.12, unicos = new Map(ven.map((r) => [r.clave, r]));
  prepararMunecos([...unicos.values()].map((r) => ({ clave: r.clave, info: r.j, expr: 'celebra', ppm: ppu(r) * dpr, incl: 10 })), dt, 'retrato');
  for (const r of ven) {
    const c = r.canvas, w = c.clientWidth, h = c.clientHeight, W = Math.round(w * dpr), H = Math.round(h * dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.translate(w / 2, h - 0.08 * ppu(r)); dibujarMuneco(ctx, r.clave, ppu(r));
  }
}
