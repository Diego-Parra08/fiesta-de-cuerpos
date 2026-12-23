// ============================================================
//  avatar3d.js — El personaje 3D (vestíbulo y modos en 3D)
// ------------------------------------------------------------
//  Un muñeco ARTICULADO de verdad: cadera, tronco, pecho, cuello,
//  cabeza, hombros, codos, muñecas, muslos, rodillas y tobillos.
//  Así puede andar, bailar y hacer emotes moviendo cada parte.
//
//  Convenio (el mismo que el resto del 3D del juego):
//    · mira hacia +x, arriba es +y, su DERECHA es +z
//    · mide ~1,88 m (los pies en y = 0)
//
//  calidad 'alta'  -> materiales con brillo y relieve (vestíbulo)
//  calidad 'juego' -> materiales sencillos (más fluido en partida)
//
//  Los outfits están en avatar3d-trajes.js
// ============================================================

import * as THREE from './lib/three.module.min.js';
import { ponerTraje } from './avatar3d-trajes.js';

export { THREE };

// ------------------------------------------------------------
//  Listas que ve el jugador
// ------------------------------------------------------------
export const OUTFITS = [
  { id: null, nombre: 'Ropa normal' },
  { id: 'policia', nombre: 'Policía' }, { id: 'ladron', nombre: 'Ladrón' },
  { id: 'pirata', nombre: 'Pirata' }, { id: 'papanoel', nombre: 'Papá Noel' },
  { id: 'samurai', nombre: 'Samurái' }, { id: 'rey', nombre: 'Rey' },
  { id: 'vikingo', nombre: 'Vikingo' }, { id: 'ninja', nombre: 'Ninja' },
  { id: 'astronauta', nombre: 'Astronauta' }, { id: 'mago', nombre: 'Mago' },
  { id: 'vaquero', nombre: 'Vaquero' }, { id: 'gladiador', nombre: 'Gladiador' },
  { id: 'chef', nombre: 'Chef' }, { id: 'esqueleto', nombre: 'Esqueleto' },
  { id: 'dinosaurio', nombre: 'Disfraz de dino' }, { id: 'gigante', nombre: 'Gigante verde' },
  { id: 'superheroe', nombre: 'Superhéroe' }, { id: 'monje', nombre: 'Monje galáctico' },
  { id: 'fantasma', nombre: 'Fantasma' }, { id: 'futbolista', nombre: 'Futbolista' },
  { id: 'chica', nombre: 'Chica de fiesta' }, { id: 'hombrelobo', nombre: 'Hombre lobo' },
  { id: 'payaso', nombre: 'Payaso' }, { id: 'robot', nombre: 'Robot' },
  { id: 'zombi', nombre: 'Zombi' }, { id: 'bombero', nombre: 'Bombero' },
];
export const BAILES = [
  { id: null, nombre: 'Ninguno' },
  { id: 'robot', nombre: 'El robot' }, { id: 'gallina', nombre: 'La gallina' },
  { id: 'gusano', nombre: 'El gusano' }, { id: 'rana', nombre: 'Saltos de rana' },
  { id: 'lateral', nombre: 'Pasito lateral' }, { id: 'molinillo', nombre: 'El molinillo' },
  { id: 'aspersor', nombre: 'El aspersor' }, { id: 'fideo', nombre: 'Brazos de fideo' },
  { id: 'conga', nombre: 'La conga' }, { id: 'mareo', nombre: 'El mareo' },
  { id: 'macarena', nombre: 'La Macarena' }, { id: 'disco', nombre: 'Fiebre del sábado noche' },
  { id: 'griddy', nombre: 'El Griddy' }, { id: 'floss', nombre: 'El Floss' },
  { id: 'caballito', nombre: 'El caballito' }, { id: 'dab', nombre: 'El Dab' },
  { id: 'ymca', nombre: 'Y.M.C.A.' }, { id: 'twist', nombre: 'El Twist' },
  { id: 'moonwalk', nombre: 'El Moonwalk' },
];

// ------------------------------------------------------------
//  Materiales y texturas
// ------------------------------------------------------------
let texTela = null;
function texturaTela() {
  // ruido fino: da relieve de tela a la ropa (solo en calidad alta)
  if (texTela) return texTela;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'); const im = c.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    const x = i % 128, y = (i / 128) | 0;
    const v = 128 + (Math.random() - 0.5) * 70 + Math.sin(x * 1.6) * 18 + Math.sin(y * 1.6) * 18;
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  texTela = new THREE.CanvasTexture(cv);
  texTela.wrapS = texTela.wrapT = THREE.RepeatWrapping; texTela.repeat.set(6, 6);
  return texTela;
}

export function hacerMaterial(calidad, color, o = {}) {
  if (calidad === 'alta') {
    const m = new THREE.MeshStandardMaterial({
      color, roughness: o.rugoso ?? 0.78, metalness: o.metal ?? 0,
      emissive: o.brillo ?? 0x000000, emissiveIntensity: o.brilloInt ?? 1,
      transparent: !!o.transp, opacity: o.opacidad ?? 1, map: o.map || null,
    });
    if (o.tela) { m.bumpMap = texturaTela(); m.bumpScale = 0.6; }
    if (o.transp) m.depthWrite = false;
    if (o.doble) m.side = THREE.DoubleSide;
    return m;
  }
  const m = new THREE.MeshLambertMaterial({ color, emissive: o.brillo ?? 0x000000, transparent: !!o.transp, opacity: o.opacidad ?? 1, map: o.map || null });
  if (o.transp) m.depthWrite = false;
  if (o.doble) m.side = THREE.DoubleSide;
  return m;
}

// ------------------------------------------------------------
//  Geometrías compartidas (se crean una vez)
// ------------------------------------------------------------
const GEO = new Map();
export function geo(clave, crear) {
  if (!GEO.has(clave)) { const g = crear(); g.userData.compartida = true; GEO.set(clave, g); }
  return GEO.get(clave);
}
// En calidad 'juego' las piezas llevan menos caras (más fluido en el móvil)
let FACTOR = 1;
export const S = (n) => Math.max(5, Math.round(n * FACTOR));
function ponerCalidad(c) { FACTOR = c === 'alta' ? 1 : 0.6; }
export const esfera = (seg = 16) => { seg = S(seg); return geo('esf' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.7)))); };
// Torno: perfil (radio, altura). Los puntos tienen que ir de abajo arriba para que la
// luz caiga bien (si van al revés, se dan la vuelta solos).
export const torno = (clave, puntos, seg = 18) => { seg = S(seg); return geo('torno:' + clave + seg, () => {
  const pts = puntos[0][1] > puntos[puntos.length - 1][1] ? [...puntos].reverse() : puntos;
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}); };
// La cabeza tiene forma de huevo (más estrecha en la barbilla)
export const CABEZA = [[0.0, -0.172], [0.05, -0.166], [0.1, -0.142], [0.135, -0.095], [0.153, -0.035], [0.158, 0.03], [0.152, 0.085], [0.135, 0.125], [0.09, 0.156], [0.0, 0.17]];
export function radioCabeza(y) {
  for (let k = 0; k < CABEZA.length - 1; k++) {
    const [r0, y0] = CABEZA[k], [r1, y1] = CABEZA[k + 1];
    if (y >= y0 && y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  }
  return 0;
}

// Pone una malla dentro de "padre"
export function pieza(padre, g, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, mat);
  o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz);
  padre.add(o);
  return o;
}

// Ensanchado del cuerpo: sección elíptica (más ancho que profundo)
const EX = 0.82, EZ = 1.14;

// Tonos de piel y de pelo
const PIELES = [0xf2c9a5, 0xe8b48c, 0xd99e74, 0xc68654, 0xa86b41, 0x8a5533, 0xf5d3b8];
const PELOS = [0x2b1d14, 0x3d2817, 0x5a3a1f, 0x111111, 0x8a5a2b, 0xc89b4b, 0x6b2f1a];
const ESTILOS_PELO = ['corto', 'rizado', 'tupe', 'largo', 'rapado', 'cresta'];

function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// ------------------------------------------------------------
//  Caras de la pandilla para el 3D (caras/<id>.png, la foto con su pelo): la cara de cada
//  uno colocada siempre igual (ojos y boca en el mismo sitio) con los
//  bordes difuminados, y su tono de piel y de pelo (caras3d/tonos.json)
// ------------------------------------------------------------
const texCaras = new Map();
let mascara = null;
function mascaraCara() {
  if (mascara) return mascara;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'); const im = c.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const dx = (x / 128 - 0.5) / 0.37, dy = (y / 128 - (y < 60 ? 0.5 : 0.47)) / (y < 60 ? 0.5 : 0.45), d = Math.sqrt(dx * dx + dy * dy);
    const a = Math.max(0, Math.min(1, (1 - d) / 0.22)) * 255;
    const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = a; im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  mascara = new THREE.CanvasTexture(cv);
  return mascara;
}
let TONOS = null;
const tonosListos = fetch('caras3d/tonos.json').then((r) => r.json()).then((d) => { TONOS = d; }).catch(() => { TONOS = {}; });
function texturaCara(id) {
  if (!texCaras.has(id)) {
    const t = new THREE.TextureLoader().load(`caras/${id}.png`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texCaras.set(id, t);
  }
  return texCaras.get(id);
}

// ------------------------------------------------------------
//  Nombre encima de la cabeza (en los modos de juego)
// ------------------------------------------------------------
export function cartelNombre(texto, color = '#ffffff', ancho = 2.2) {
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
//  CREAR EL PERSONAJE
//  op: { color, nombre, colorNombre, quien, sombrero, cara, traje,
//        acento, tinte, calidad, conNombre }
// ============================================================
export function crearAvatar(op = {}) {
  const calidad = op.calidad || 'juego';
  ponerCalidad(calidad);
  const color = new THREE.Color(op.color || '#ff5a5f').getHex();
  const semilla = hash(op.semilla ?? op.nombre ?? 'x');
  const g = new THREE.Group();
  const MAT = (c, o) => hacerMaterial(calidad, c, o);

  // ---- materiales del cuerpo (los outfits los recolorean) ----
  const tonoPiel = PIELES[semilla % PIELES.length];
  const m = {
    piel: MAT(tonoPiel, { rugoso: 0.6 }),
    camiseta: MAT(color, { tela: true }),
    manga: MAT(color, { tela: true }),
    antebrazo: MAT(tonoPiel, { rugoso: 0.6 }),
    pantalon: MAT(0x2f4a7a, { tela: true, rugoso: 0.9 }),
    pantInf: MAT(0x2f4a7a, { tela: true, rugoso: 0.9 }),
    zapatos: MAT(0xf1f1f1, { rugoso: 0.5 }),
    suela: MAT(0x2a2a2a, { rugoso: 0.9 }),
    cint: MAT(0x3a2a1a, { rugoso: 0.5 }),
    pelo: MAT(PELOS[(semilla >>> 3) % PELOS.length], { rugoso: 0.55 }),
    manos: MAT(tonoPiel, { rugoso: 0.6 }),
    blanco: MAT(0xffffff, { rugoso: 0.2 }),
    iris: MAT([0x3b2a1a, 0x2a4a6a, 0x3a5a2a, 0x1a1a1a][(semilla >>> 5) % 4], { rugoso: 0.2 }),
    negro: MAT(0x111111, { rugoso: 0.3 }),
    boca: MAT(0x8a3434, { rugoso: 0.6 }),
  };
  // lo que tenía cada material al nacer (para quitar un outfit)
  const base = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.color.getHex()]));
  const baseMetal = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.metalness ?? 0]));
  const baseRug = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.roughness ?? 1]));

  // ---- esqueleto (grupos que se giran) ----
  const J = {};
  const junta = (nombre, padre, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); padre.add(o); J[nombre] = o; return o; };
  const raiz = junta('raiz', g, 0, 0, 0);
  const cadera = junta('cadera', raiz, 0, 0.9, 0);
  const torso = junta('torso', cadera, 0, 0.06, 0);
  const pecho = junta('pecho', torso, 0, 0.24, 0);
  const cuello = junta('cuello', pecho, 0, 0.3, 0);
  const cabeza = junta('cabeza', cuello, 0, 0.06, 0);
  const lado = ['I', 'D'];      // izquierda (-z) / derecha (+z)
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, L = lado[i];
    const h = junta('hombro' + L, pecho, 0, 0.225, s * 0.225);
    const c = junta('codo' + L, h, 0, -0.285, 0);
    junta('muneca' + L, c, 0, -0.25, 0);
    const mu = junta('muslo' + L, cadera, 0, -0.035, s * 0.092);
    const ro = junta('rodilla' + L, mu, 0, -0.4, 0);
    junta('tobillo' + L, ro, 0, -0.39, 0);
  }

  // ---- cuerpo ----
  const seg = calidad === 'alta' ? 22 : 14;
  pieza(cadera, torno('cadera', [[0.152, 0.075], [0.156, 0.0], [0.15, -0.05], [0.13, -0.09], [0.085, -0.115], [0.0, -0.125]], seg), m.pantalon, 0, 0, 0, EX, 1, EZ);
  pieza(cadera, torno('tripa', [[0.150, -0.03], [0.148, 0.06], [0.153, 0.14], [0.165, 0.22], [0.17, 0.27]], seg), m.camiseta, 0, 0.06, 0, EX, 1, EZ);
  const cinturon = pieza(cadera, geo('cint', () => new THREE.TorusGeometry(0.157, 0.02, 6, 26)), m.cint, 0, 0.065, 0, EX * 1.02, EZ * 1.0, 1, Math.PI / 2);
  cinturon.scale.set(EX * 1.03, EZ * 1.02, 1);
  pieza(cadera, geo('hebilla', () => new THREE.BoxGeometry(0.02, 0.035, 0.05)), MAT(0xd4af37, { metal: 0.8, rugoso: 0.3 }), 0.13, 0.065, 0);
  pieza(pecho, torno('pecho', [[0.168, -0.02], [0.182, 0.05], [0.196, 0.13], [0.198, 0.19], [0.185, 0.24], [0.15, 0.28], [0.09, 0.305], [0.0, 0.315]], seg), m.camiseta, 0, 0, 0, EX, 1, EZ);
  for (const s of [-1, 1]) pieza(pecho, esfera(seg), m.camiseta, -0.005, 0.228, s * 0.212, 0.064, 0.066, 0.066);
  pieza(pecho, geo('cuello', () => new THREE.CylinderGeometry(0.052, 0.06, 0.12, 12)), m.piel, 0.005, 0.33, 0);

  // ---- brazos y piernas ----
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, L = lado[i];
    pieza(J['hombro' + L], torno('brazo', [[0.062, 0.02], [0.064, -0.03], [0.058, -0.15], [0.05, -0.27], [0.046, -0.29]], 12), m.manga);
    pieza(J['codo' + L], esfera(10), m.antebrazo, 0, 0, 0, 0.044);
    pieza(J['codo' + L], torno('antebrazo', [[0.047, 0.01], [0.05, -0.06], [0.043, -0.17], [0.034, -0.25]], 12), m.antebrazo);
    const mn = J['muneca' + L];
    pieza(mn, esfera(12), m.manos, 0, -0.048, 0, 0.049, 0.06, 0.026);              // palma
    pieza(mn, esfera(10), m.manos, 0.004, -0.105, 0, 0.045, 0.042, 0.023);         // dedos
    pieza(mn, geo('pulgar', () => new THREE.CapsuleGeometry(0.016, 0.032, 3, 6)), m.manos, 0.036, -0.045, -s * 0.006, 1, 1, 1, 0, 0, 0.6);
    pieza(J['muslo' + L], torno('muslo', [[0.088, 0.03], [0.092, -0.04], [0.083, -0.2], [0.066, -0.37], [0.062, -0.41]], 14), m.pantalon);
    pieza(J['rodilla' + L], esfera(10), m.pantInf, 0, 0, 0, 0.06);
    pieza(J['rodilla' + L], torno('espinilla', [[0.06, 0.02], [0.066, -0.08], [0.058, -0.2], [0.046, -0.34], [0.044, -0.38]], 14), m.pantInf);
    const tb = J['tobillo' + L];
    pieza(tb, esfera(14), m.zapatos, 0.05, -0.02, 0, 0.13, 0.062, 0.062);
    pieza(tb, geo('suela', () => new THREE.BoxGeometry(0.25, 0.022, 0.105)), m.suela, 0.052, -0.066, 0);
    pieza(tb, geo('tobi', () => new THREE.CylinderGeometry(0.05, 0.055, 0.06, 10)), m.zapatos, 0, 0.0, 0);
  }

  // ---- cabeza ----
  const craneo = new THREE.Group(); craneo.position.set(0, 0.15, 0); craneo.scale.set(0.97, 1.0, 0.93); cabeza.add(craneo);
  pieza(craneo, torno('cabeza', CABEZA, calidad === 'alta' ? 30 : 18), m.piel, 0, 0, 0, 1, 1, 1);
  for (const s of [-1, 1]) pieza(craneo, esfera(10), m.piel, -0.005, 0.0, s * 0.15, 0.018, 0.036, 0.013);   // orejas
  const cara = new THREE.Group(); craneo.add(cara);        // todo lo de la cara (se quita si hay foto)
  const u = {
    J, m, base, baseMetal, baseRug, calidad, semilla, color, cara, craneo, cinturon,
    conFoto: !!op.quien, quien: op.quien || null, fase: 0, t: Math.random() * 10,
    parpados: [], boca: null, cejas: [], estiloPelo: ESTILOS_PELO[(semilla >>> 7) % ESTILOS_PELO.length],
  };
  g.userData = u;

  if (op.quien) { u.estiloPelo = (TONOS && TONOS[op.quien] && TONOS[op.quien].estilo) || 'corto'; ponerFoto(g, op.quien); }
  else hacerCara(g);
  hacerPelo(g);

  // ---- grupos que usan los modos ----
  u.mano = new THREE.Group(); u.mano.position.set(0.42, 1.18, 0.2); g.add(u.mano);   // arma
  u.extra = new THREE.Group(); g.add(u.extra);                                      // bandera, botín…
  if (op.conNombre !== false) {
    u.nombreSp = cartelNombre(op.nombre || '', op.colorNombre || '#ffffff');
    u.nombreSp.position.y = 2.18; g.add(u.nombreSp);
  } else u.nombreSp = new THREE.Object3D();
  // compatibilidad con el código de los modos
  u.cuerpo = raiz; u.mat = m.camiseta; u.piel = m.piel; u.zapMat = m.zapatos; u.cint = cinturon;
  u.brazos = [J.hombroI, J.hombroD]; u.piernas = [J.musloI, J.musloD];

  if (op.traje || op.sombrero || op.cara) vestirAvatar(g, op.traje, { acento: op.acento ?? color, tinte: op.tinte ?? 0.6, sombrero: op.sombrero, cara: op.cara });
  else fusionarTodo(g);
  posturaReposo(g);
  return g;
}

// ---------- cara dibujada (sin foto) ----------
function hacerCara(g) {
  const u = g.userData, m = u.m, c = u.cara;
  if (u.calidad !== 'alta') {
    // en partida, una cara más sencilla (se ve de lejos): ojos, cejas, nariz y boca fijos
    for (const s of [-1, 1]) {
      pieza(c, esfera(10), m.blanco, 0.124, 0.03, s * 0.054, 0.033);
      pieza(c, esfera(8), m.negro, 0.151, 0.03, s * 0.054, 0.01, 0.017, 0.017);
      pieza(c, geo('ceja', () => new THREE.BoxGeometry(0.018, 0.011, 0.05)), m.pelo, 0.142, 0.075, s * 0.054, 1, 1, 1, s * 0.12, 0, 0);
    }
    pieza(c, esfera(10), m.piel, 0.158, -0.012, 0, 0.022, 0.028, 0.02);
    pieza(c, geo('boca', () => new THREE.TorusGeometry(0.028, 0.0055, 6, 14, Math.PI * 0.85)), m.boca, 0.142, -0.07, 0, 1, 1, 1, 0, Math.PI / 2, Math.PI * 1.075);
    return;
  }
  for (const s of [-1, 1]) {
    const ojo = new THREE.Group(); ojo.position.set(0.124, 0.03, s * 0.054); c.add(ojo);
    pieza(ojo, esfera(14), m.blanco, 0, 0, 0, 0.033, 0.033, 0.033);
    pieza(ojo, esfera(12), m.iris, 0.024, 0, 0, 0.012, 0.021, 0.021);
    pieza(ojo, esfera(8), m.negro, 0.032, 0, 0, 0.006, 0.01, 0.01);
    pieza(ojo, esfera(6), m.blanco, 0.036, 0.008, -0.006, 0.0035);
    const parpado = pieza(ojo, esfera(12), m.piel, 0.002, 0, 0, 0.036, 0.036, 0.036);
    parpado.visible = false; u.parpados.push(parpado);
    u.cejas.push(pieza(c, geo('ceja', () => new THREE.BoxGeometry(0.018, 0.011, 0.05)), m.pelo, 0.142, 0.075, s * 0.054, 1, 1, 1, s * 0.12, 0, 0));
  }
  pieza(c, esfera(10), m.piel, 0.158, -0.012, 0, 0.022, 0.028, 0.02);                   // nariz
  u.boca = pieza(c, geo('boca', () => new THREE.TorusGeometry(0.028, 0.0055, 6, 14, Math.PI * 0.85)), m.boca, 0.142, -0.07, 0, 1, 1, 1, 0, Math.PI / 2, Math.PI * 1.075);
}

// ---------- la cara real de la pandilla ----------
// La foto se pone sobre una "máscara" con la forma de la cara (frente, nariz,
// pómulos, barbilla) que sigue la curva de la cabeza: así la iluminación le da
// volumen y parece su cara, no una pegatina. Los ojos y la boca de la foto
// caen justo donde estarían los del muñeco.
export function ponerFoto(g, quien) {
  const u = g.userData;
  const tex = texturaCara(quien);
  const alta = u.calidad === 'alta';
  // la foto entera de la cara (con su pelo y su frente), fundida con la piel por los bordes
  const mat = alta
    ? new THREE.MeshStandardMaterial({ map: tex, alphaMap: mascaraCara(), transparent: true, roughness: 0.8, metalness: 0, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.12, envMapIntensity: 0.25, depthWrite: false })
    : new THREE.MeshLambertMaterial({ map: tex, alphaMap: mascaraCara(), transparent: true, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.2, depthWrite: false });
  // malla pegada a la cabeza, con un poco de relieve (nariz, cejas, pómulos, barbilla)
  const decal = new THREE.Mesh(geo('caraFoto' + (alta ? 'A' : 'J'), () => {
    const NU = alta ? 36 : 20, NV = alta ? 34 : 18, A = 1.05, yA = 0.14, yB = -0.168;
    const pos = [], uv = [], idx = [];
    const relieve = (uu, vv) => {
      const g2 = (x, y, sx, sy) => Math.exp(-(((uu - x) / sx) ** 2) - (((vv - y) / sy) ** 2));
      return 0.012 * g2(0.5, 0.6, 0.05, 0.1)                                    // nariz
        + 0.004 * g2(0.5, 0.36, 0.28, 0.05)                                     // cejas
        + 0.003 * (g2(0.32, 0.62, 0.08, 0.08) + g2(0.68, 0.62, 0.08, 0.08))     // pómulos
        + 0.003 * g2(0.5, 0.95, 0.12, 0.06)                                     // barbilla
        - 0.003 * (g2(0.36, 0.46, 0.06, 0.04) + g2(0.64, 0.46, 0.06, 0.04));    // cuencas
    };
    for (let j = 0; j <= NV; j++) {
      const v = j / NV, y = yA + (yB - yA) * v;
      for (let i = 0; i <= NU; i++) {
        const uu = i / NU, a = (uu - 0.5) * 2 * A;
        const r = radioCabeza(y) * 1.012 + 0.0015 + relieve(uu, v);
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uv.push(0.13 + 0.74 * (1 - uu), 1 - (0.07 + 0.86 * v));
      }
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    gg.setIndex(idx); gg.computeVertexNormals();
    return gg;
  }), mat);
  decal.renderOrder = 1; decal.userData.noFusionar = true;
  u.craneo.add(decal); u.decal = decal;
  // tono de piel y de pelo de la propia persona
  const aplicar = () => {
    const tono = TONOS && TONOS[quien];
    if (!tono) return;
    if (tono.estilo && tono.estilo !== u.estiloPelo) { u.estiloPelo = tono.estilo; if (u.pelo) { hacerPelo(g); fusionarTodo(g); } }
    for (const k of ['piel', 'manos', 'antebrazo']) if (u.m[k].color.getHex() === u.base[k]) { u.m[k].color.set(tono.piel); u.base[k] = u.m[k].color.getHex(); }
    if (u.m.pelo.color.getHex() === u.base.pelo) { u.m.pelo.color.set(tono.pelo); u.base.pelo = u.m.pelo.color.getHex(); }
  };
  if (TONOS) aplicar(); else tonosListos.then(aplicar);
}

// ---------- pelo ----------
// Un casquete inclinado hacia atrás (deja la frente por delante y baja por la
// nuca) y encima el peinado: corto, flequillo, rizos, tupé, melena, rapado o cresta.
function hacerPelo(g) {
  const u = g.userData, m = u.m;
  if (u.pelo) { u.craneo.remove(u.pelo); }
  const p = new THREE.Group(); u.craneo.add(p); u.pelo = p;
  // "arriba" se esconde cuando lleva sombrero o casco; "abajo" (nuca, melena) se queda
  const arriba = new THREE.Group(), abajo = new THREE.Group(); p.add(arriba, abajo); u.peloArriba = arriba;
  const est = u.estiloPelo;
  const foto = u.conFoto;
  // casquete con la forma de la cabeza: por delante llega hasta la frente, por
  // los lados hasta encima de las orejas y por detrás baja hasta la nuca
  const grosor = est === 'rapado' || est === 'cresta' ? 0.004 : 0.011;
  const yDelante = foto ? 0.118 : 0.1, yDetras = -0.075;
  pieza(arriba, geo(`casco${grosor}|${foto}|${S(28)}`, () => {
    const NP = S(30), NT = S(12), pos = [], idx = [];
    const yTop = 0.17;
    for (let j = 0; j <= NT; j++) {
      const tt = j / NT;
      for (let i = 0; i <= NP; i++) {
        const ph = i / NP * Math.PI * 2;
        const delante = Math.pow((Math.cos(ph) + 1) / 2, 1.6);
        const yLim = yDetras + (yDelante - yDetras) * delante;
        const y = yTop - tt * (yTop - yLim);
        const r = Math.max(0.0, radioCabeza(Math.min(0.169, y))) + grosor * (1 - 0.6 * tt) + (tt < 0.5 ? 0.006 * (1 - tt * 2) : 0);
        pos.push(Math.cos(ph) * r, y + (j === 0 ? grosor : 0), Math.sin(ph) * r);
      }
    }
    for (let j = 0; j < NT; j++) for (let i = 0; i < NP; i++) { const a = j * (NP + 1) + i, b = a + NP + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    gg.setIndex(idx); gg.computeVertexNormals();
    return gg;
  }), m.pelo).material.side = THREE.DoubleSide;
  // nuca y patillas
  pieza(abajo, esfera(14), m.pelo, -0.065, -0.05, 0, 0.1, 0.09, 0.13);
  if (!foto) for (const s of [-1, 1]) pieza(abajo, esfera(8), m.pelo, 0.03, -0.01, s * 0.145, 0.03, 0.05, 0.015);
  const sobre = (x, y, z, r, grupo = arriba) => pieza(grupo, esfera(8), m.pelo, x, y, z, r);
  if (est === 'rizado') {
    for (let k = 0; k < 40; k++) {
      const a = k * 2.399, b = 0.12 + (k / 40) * 1.55;
      const x = Math.cos(a) * Math.sin(b), y = Math.cos(b), z = Math.sin(a) * Math.sin(b);
      if (x > 0.35 && y < 0.6) continue;             // la frente libre
      if (x > 0 && y < 0.2) continue;
      const yy = y * 0.16, rr = radioCabeza(yy) + 0.014, h = Math.hypot(x, z) || 1;
      sobre(x / h * rr, yy + 0.008, z / h * rr, 0.034 + (k % 3) * 0.006, y > 0.25 ? arriba : abajo);
    }
  } else if (est === 'tupe') {
    pieza(arriba, esfera(14), m.pelo, 0.085, 0.135, 0, 0.09, 0.06, 0.12, 0, 0, -0.45);
  } else if (est === 'largo') {
    pieza(abajo, esfera(14), m.pelo, -0.075, -0.11, 0, 0.1, 0.17, 0.16);
    for (const s of [-1, 1]) pieza(abajo, esfera(12), m.pelo, -0.035, -0.08, s * 0.125, 0.07, 0.13, 0.05);
  } else if (est === 'cresta') {
    for (let k = 0; k < 6; k++) { const a = -0.9 + k * 0.38; pieza(arriba, geo('pincho', () => new THREE.ConeGeometry(0.03, 0.1, 6)), m.pelo, Math.cos(a + Math.PI / 2) * 0.15, Math.sin(a + Math.PI / 2) * 0.15 + 0.01, 0, 1, 1, 1, 0, 0, a); }
  } else if (est !== 'rapado') {
    // corto: un poco de volumen arriba y, sin foto, flequillo
    pieza(arriba, esfera(14), m.pelo, 0.0, 0.12, 0, 0.13, 0.06, 0.135);
    if (!foto) pieza(arriba, esfera(12), m.pelo, 0.1, 0.11, 0.03, 0.07, 0.04, 0.1, 0.3, 0, -0.5);
  }
}

// ============================================================
//  VESTIR: outfit + sombrero + complemento de la cara
// ============================================================
export function vestirAvatar(g, traje, op = {}) {
  const u = g.userData;
  ponerCalidad(u.calidad);
  if (u.unificado) return g;   // en partida ya se juntaron los materiales: no se vuelve a vestir
  // quitar lo que llevaba
  for (const o of u.ropa || []) o.parent && o.parent.remove(o);
  u.ropa = [];
  for (const [k, v] of Object.entries(u.base)) u.m[k].color.setHex(v);
  for (const k of Object.keys(u.m)) if (u.m[k].isMeshStandardMaterial) { u.m[k].metalness = u.baseMetal?.[k] ?? 0; u.m[k].roughness = u.baseRug?.[k] ?? u.m[k].roughness; }
  if (u.decal) { u.decal.material.color.setHex(0xffffff); u.decal.position.x = 0; u.decal.scale.setScalar(1); }
  for (const k of Object.keys(u.m)) { const mt = u.m[k]; if (mt.map && mt.userData.mapaTraje) { mt.map = null; mt.needsUpdate = true; } }
  if (u.cara) u.cara.visible = !u.conFoto;
  if (u.pelo) { u.pelo.visible = true; u.peloArriba.visible = true; }
  u.escalas && u.escalas.forEach(([o, s]) => o.scale.copy(s));
  u.escalas = [];
  u.traje = traje || null;
  const acento = new THREE.Color(op.acento ?? u.color).getHex();
  const conSombrero = op.sombrero && op.sombrero !== 'ninguno';
  ponerTraje(g, traje || null, { acento, tinte: op.tinte ?? 0.6, sinCabeza: conSombrero });
  if (conSombrero) ponerSombrero(g, op.sombrero, acento);
  if (op.cara && op.cara !== 'ninguno') ponerComplemento(g, op.cara);
  fusionarTodo(g);
  return g;
}

// Para los outfits y sombreros: añade una pieza "de ropa" (se quita al cambiar)
export function ropa(g, padre, geom, mat, x, y, z, sx, sy, sz, rx, ry, rz) {
  const o = pieza(padre, geom, mat, x, y, z, sx, sy, sz, rx, ry, rz);
  g.userData.ropa.push(o);
  return o;
}
export function grupoRopa(g, padre, x = 0, y = 0, z = 0) {
  const o = new THREE.Group(); o.position.set(x, y, z); padre.add(o); g.userData.ropa.push(o); return o;
}
// cambia el tamaño de una parte del cuerpo (gigante…) y lo recuerda para deshacerlo
export function escalar(g, o, x, y = x, z = x) {
  g.userData.escalas.push([o, o.scale.clone()]);
  o.scale.set(o.scale.x * x, o.scale.y * y, o.scale.z * z);
}

// ---------- sombreros (los mismos que en 2D) ----------
export const SOMBREROS_3D = ['copa', 'gorra', 'corona', 'fiesta', 'peluca', 'vikingo', 'pirata', 'chef', 'helice', 'cresta', 'mago'];
function ponerSombrero(g, id, acento) {
  const u = g.userData, cab = u.J.cabeza, M = (c, o) => hacerMaterial(u.calidad, c, o);
  const top = 0.305;   // altura de la coronilla dentro de la junta "cabeza"
  const R = (geom, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => ropa(g, cab, geom, mat, x, y, z, sx, sy, sz, rx, ry, rz);
  const cil = (rt, rb, h, n = 20) => geo(`cil${rt}|${rb}|${h}|${n}`, () => new THREE.CylinderGeometry(rt, rb, h, n));
  const oro = M(0xe9b824, { metal: 0.85, rugoso: 0.3 }), negro = M(0x161616, { rugoso: 0.5 }), blanco = M(0xf7f7f7, { tela: true });
  u.peloArriba.visible = false;   // el sombrero tapa el pelo de arriba
  const cupula = (clave) => geo(clave, () => new THREE.SphereGeometry(0.174, 24, 12, 0, Math.PI * 2, 0, 1.2));
  switch (id) {
    case 'copa':
      R(cil(0.25, 0.25, 0.012, 28), negro, 0, top - 0.035, 0);
      R(cil(0.13, 0.125, 0.25, 24), negro, 0, top + 0.09, 0);
      R(cil(0.128, 0.128, 0.04, 24), M(acento), 0, top + 0.0, 0);
      break;
    case 'gorra':
      R(cupula('cup'), M(acento, { tela: true }), 0, 0.15, 0, 1, 1.02, 1);
      R(geo('visera', () => new THREE.CylinderGeometry(0.13, 0.13, 0.012, 20, 1, false, Math.PI / 2 - 1.2, 2.4)), M(acento, { tela: true }), 0.1, 0.17, 0, 1, 1, 1, 0, 0, -0.12);
      R(esfera(8), M(acento), 0, 0.33, 0, 0.018);
      break;
    case 'corona':
      R(cil(0.13, 0.13, 0.08, 20), oro, 0, top - 0.02, 0);
      for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; R(geo('pico', () => new THREE.ConeGeometry(0.025, 0.07, 6)), oro, Math.cos(a) * 0.125, top + 0.05, Math.sin(a) * 0.125); R(esfera(8), M([0xe63946, 0x2a9df4, 0x2ecc71][k % 3], { rugoso: 0.1, brillo: 0x220000 }), Math.cos(a) * 0.132, top - 0.02, Math.sin(a) * 0.132, 0.015); }
      break;
    case 'fiesta': {
      const cono = R(geo('fiestaC', () => new THREE.ConeGeometry(0.1, 0.26, 18)), M(acento), 0, top + 0.09, 0, 1, 1, 1, 0, 0, 0.15);
      R(esfera(10), M(0xffd23f), -0.02, top + 0.23, 0, 0.03);
      R(geo('fiestaR', () => new THREE.TorusGeometry(0.075, 0.008, 6, 18)), M(0xffffff), 0.005, top + 0.04, 0, 1, 1, 1, Math.PI / 2, 0, 0.15);
      void cono; break;
    }
    case 'peluca':
      for (let k = 0; k < 34; k++) { const a = (k * 2.4) % (Math.PI * 2), b = 0.1 + (k % 7) * 0.2; const x = Math.cos(a) * Math.sin(b), y = Math.cos(b), z = Math.sin(a) * Math.sin(b); if (x > 0.5 && y < 0.6) continue; R(esfera(8), M(acento, { rugoso: 0.9 }), x * 0.2, 0.15 + y * 0.2, z * 0.22, 0.07); }
      u.pelo.visible = false; break;
    case 'vikingo':
      R(cupula('cup'), M(0x9aa3ad, { metal: 0.8, rugoso: 0.35 }), 0, 0.15, 0, 1, 1.04, 1);
      R(geo('aroV', () => new THREE.TorusGeometry(0.168, 0.015, 6, 24)), M(0x6b4a1f), 0, 0.22, 0, 1, 1, 1, Math.PI / 2);
      for (const s of [-1, 1]) R(geo('cuerno', () => new THREE.ConeGeometry(0.035, 0.18, 10)), M(0xf4eedd, { rugoso: 0.4 }), 0, 0.27, s * 0.19, 1, 1, 1, s * 0.9, 0, 0);
      break;
    case 'pirata': {
      const sombr = grupoRopa(g, cab, 0, top - 0.01, 0);
      for (let k = 0; k < 3; k++) pieza(sombr, geo('ala3', () => new THREE.BoxGeometry(0.03, 0.12, 0.34)), negro, Math.cos(k * 2.094) * 0.14, 0.02, Math.sin(k * 2.094) * 0.14, 0.1, -k * 2.094, 0);
      pieza(sombr, cil(0.14, 0.16, 0.1, 18), negro, 0, 0.03, 0);
      pieza(sombr, esfera(10), blanco, 0.155, 0.05, 0, 0.012, 0.03, 0.03);
      break;
    }
    case 'chef':
      R(cil(0.15, 0.15, 0.08, 20), blanco, 0, top - 0.02, 0);
      R(esfera(16), blanco, 0, top + 0.12, 0, 0.18, 0.13, 0.18);
      break;
    case 'helice': {
      R(cupula('cup'), M(acento), 0, 0.15, 0, 1, 1.02, 1);
      const rotor = grupoRopa(g, cab, 0, 0.35, 0);
      pieza(rotor, cil(0.008, 0.008, 0.05, 6), M(0x888888), 0, -0.02, 0);
      for (const s of [-1, 1]) pieza(rotor, geo('aspa', () => new THREE.BoxGeometry(0.16, 0.006, 0.04)), M(s > 0 ? 0xe63946 : 0x2a9df4), s * 0.08, 0.005, 0, 1, 1, 1, s * 0.25, 0, 0);
      u.rotor = rotor; break;
    }
    case 'cresta':
      u.pelo.visible = false;
      for (let k = 0; k < 7; k++) { const a = -1.0 + k * 0.33; R(geo('crestaP', () => new THREE.ConeGeometry(0.035, 0.16, 6)), M(acento, { rugoso: 0.6 }), Math.cos(a + Math.PI / 2) * 0.16, 0.15 + Math.sin(a + Math.PI / 2) * 0.17, 0, 1, 1, 1, 0, 0, a); }
      break;
    case 'mago':
      R(cil(0.27, 0.27, 0.012, 26), M(0x23307a, { tela: true }), 0, top - 0.035, 0);
      R(geo('magoC', () => new THREE.ConeGeometry(0.15, 0.36, 18)), M(0x23307a, { tela: true }), -0.02, top + 0.14, 0, 1, 1, 1, 0, 0, 0.22);
      R(geo('magoR', () => new THREE.TorusGeometry(0.15, 0.015, 6, 22)), M(acento), 0, top - 0.02, 0, 1, 1, 1, Math.PI / 2);
      for (let k = 0; k < 5; k++) R(esfera(6), M(0xffd23f, { brillo: 0x664400 }), Math.cos(k * 1.3) * 0.1, top + 0.03 + k * 0.05, Math.sin(k * 1.3) * 0.1, 0.012);
      break;
  }
}

// ---------- complementos de la cara ----------
function ponerComplemento(g, id) {
  const u = g.userData, cr = u.craneo, M = (c, o) => hacerMaterial(u.calidad, c, o);
  const R = (geom, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => ropa(g, cr, geom, mat, x, y, z, sx, sy, sz, rx, ry, rz);
  const negro = M(0x151515, { rugoso: 0.3 });
  const marco = (lente, x = 0.158) => {
    for (const s of [-1, 1]) {
      R(geo('lente', () => new THREE.CylinderGeometry(0.032, 0.032, 0.008, 18)), lente(s), x, 0.028, s * 0.055, 1, 1, 1, 0, 0, Math.PI / 2);
      R(geo('aro', () => new THREE.TorusGeometry(0.033, 0.005, 6, 18)), negro, x + 0.002, 0.028, s * 0.055, 1, 1, 1, 0, Math.PI / 2, 0);
      R(geo('patilla', () => new THREE.BoxGeometry(0.15, 0.006, 0.006)), negro, x - 0.075, 0.03, s * 0.098);
    }
    R(geo('puente', () => new THREE.BoxGeometry(0.006, 0.006, 0.04)), negro, x + 0.004, 0.034, 0);
  };
  switch (id) {
    case 'bigote': for (const s of [-1, 1]) R(esfera(10), M(0x3a2414, { rugoso: 0.9 }), 0.158, -0.042, s * 0.028, 0.012, 0.012, 0.035, 0, 0, s * 0.15); break;
    case 'gafas': marco(() => M(0x111111, { rugoso: 0.05, metal: 0.4 })); break;
    case 'gafas3d': marco((s) => M(s < 0 ? 0xff2a2a : 0x2a8bff, { transp: true, opacidad: 0.75, rugoso: 0.1 })); break;
    case 'nariz': R(esfera(14), M(0xe01818, { rugoso: 0.2 }), 0.175, -0.012, 0, 0.032); break;
    case 'barba': R(esfera(14), M(0x4a2e1a, { rugoso: 0.95 }), 0.07, -0.1, 0, 0.1, 0.085, 0.12); break;
    case 'monoculo':
      R(geo('aroM', () => new THREE.TorusGeometry(0.035, 0.005, 6, 18)), M(0xd4af37, { metal: 0.9, rugoso: 0.3 }), 0.162, 0.028, 0.055, 1, 1, 1, 0, Math.PI / 2, 0);
      R(geo('cadena', () => new THREE.CylinderGeometry(0.002, 0.002, 0.15, 4)), M(0xd4af37, { metal: 0.9 }), 0.15, -0.045, 0.075, 1, 1, 1, 0.2, 0, 0);
      break;
    case 'parche':
      R(geo('parcheP', () => new THREE.CylinderGeometry(0.036, 0.036, 0.008, 16)), negro, 0.156, 0.03, -0.055, 1, 1, 1, 0, 0, Math.PI / 2);
      R(geo('cinta', () => new THREE.TorusGeometry(0.16, 0.005, 4, 30)), negro, 0, 0.05, 0, 1, 1, 1, 0.35, 0, 0);
      break;
  }
}

// ============================================================
//  Fusionar: junta las piezas de cada articulación que comparten
//  material (muchas menos llamadas de dibujo = más fluido)
// ============================================================
function fusionarGrupo(grupo) {
  const lotes = new Map();
  for (const o of [...grupo.children]) {
    if (!o.isMesh || o.userData.noFusionar || Array.isArray(o.material)) continue;
    if (!lotes.has(o.material)) lotes.set(o.material, []);
    lotes.get(o.material).push(o);
  }
  for (const [mat, mallas] of lotes) {
    if (mallas.length < 2) continue;
    let nv = 0, ni = 0;
    for (const o of mallas) { const p = o.geometry.attributes.position; nv += p.count; ni += o.geometry.index ? o.geometry.index.count : p.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const o of mallas) {
      o.updateMatrix();
      nm.getNormalMatrix(o.matrix);
      const G = o.geometry, P = G.attributes.position, N = G.attributes.normal, U = G.attributes.uv;
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).applyMatrix4(o.matrix); pos[(ov + k) * 3] = v.x; pos[(ov + k) * 3 + 1] = v.y; pos[(ov + k) * 3 + 2] = v.z;
        if (N) { v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nor[(ov + k) * 3] = v.x; nor[(ov + k) * 3 + 1] = v.y; nor[(ov + k) * 3 + 2] = v.z; }
        if (U) { uv[(ov + k) * 2] = U.getX(k); uv[(ov + k) * 2 + 1] = U.getY(k); }
      }
      if (G.index) for (let k = 0; k < G.index.count; k++) idx[oi + k] = G.index.getX(k) + ov;
      else for (let k = 0; k < P.count; k++) idx[oi + k] = ov + k;
      oi += G.index ? G.index.count : P.count; ov += P.count;
      grupo.remove(o);
      if (!G.userData.compartida) G.dispose();
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    bg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    bg.setIndex(new THREE.BufferAttribute(idx, 1));
    bg.computeBoundingSphere();
    const malla = new THREE.Mesh(bg, mat);
    malla.userData.fusion = true;
    grupo.add(malla);
    // las piezas de ropa fusionadas se quitan como un todo al cambiar de outfit
    const u = grupo.userData.avatar;
    if (u && mallas.some((o) => u.ropa.includes(o))) u.ropa.push(malla);
  }
}

// Solo se fusionan las piezas que no se mueven por separado
function fusionarTodo(g) {
  const u = g.userData;
  u.ropa = u.ropa || [];
  // la ropa fusionada con el cuerpo no se puede quitar por separado:
  // por eso se fusiona ropa con ropa y cuerpo con cuerpo
  // todos los grupos del muñeco menos los que se mueven por su cuenta (cola, capa, hélice…)
  const grupos = new Set();
  const fuera = new Set([u.mano, u.extra, u.nombreSp]);
  const recorrer = (o) => { if (fuera.has(o) || o.userData.vivo) return; if (o.isGroup) grupos.add(o); for (const h of o.children) recorrer(h); };
  for (const h of g.children) recorrer(h);
  for (const gr of grupos) {
    gr.userData.avatar = null;
    // 1) separar ropa y cuerpo en grupos temporales
    const ropaHijos = gr.children.filter((o) => o.isMesh && u.ropa.includes(o));
    const cuerpoHijos = gr.children.filter((o) => o.isMesh && !u.ropa.includes(o) && !o.userData.fusionCuerpoHecha && !o.userData.noFusionar && !u.parpados.includes(o) && o !== u.boca && !u.cejas.includes(o));
    if (cuerpoHijos.length > 1) {
      const tmp = new THREE.Group(); for (const o of cuerpoHijos) { gr.remove(o); tmp.add(o); }
      fusionarGrupo(tmp);
      for (const o of [...tmp.children]) { tmp.remove(o); o.userData.fusionCuerpoHecha = true; gr.add(o); }
    }
    if (ropaHijos.length > 1) {
      const tmp = new THREE.Group(); tmp.userData.avatar = { ropa: u.ropa };
      for (const o of ropaHijos) { gr.remove(o); tmp.add(o); }
      fusionarGrupo(tmp);
      for (const o of [...tmp.children]) { tmp.remove(o); gr.add(o); if (!u.ropa.includes(o)) u.ropa.push(o); }
    }
  }
  u.ropa = u.ropa.filter((o) => o.parent);
}

// ============================================================
//  POSTURAS Y ANIMACIONES
// ============================================================
const lerp = (a, b, k) => a + (b - a) * k;
function posturaReposo(g) {
  const J = g.userData.J;
  for (const o of Object.values(J)) o.rotation.set(0, 0, 0);
  J.raiz.position.set(0, 0, 0);
  J.hombroI.rotation.x = 0.1; J.hombroD.rotation.x = -0.1;
  J.codoI.rotation.z = 0.12; J.codoD.rotation.z = 0.12;
  J.munecaI.rotation.y = 0.0; J.munecaD.rotation.y = 0.0;
}

// brazo: adelante (flexión, + = hacia delante), fuera (separarlo del cuerpo), codo (doblar)
function brazo(J, i, adelante, fuera, codo = 0.12, giro = 0) {
  const L = i ? 'D' : 'I', s = i ? 1 : -1;
  const h = J['hombro' + L]; h.rotation.set(-s * fuera, giro, adelante);
  J['codo' + L].rotation.set(0, 0, codo);
}
function pierna(J, i, adelante, fuera = 0, rodilla = 0, tobillo = 0) {
  const L = i ? 'D' : 'I', s = i ? 1 : -1;
  J['muslo' + L].rotation.set(-s * fuera, 0, adelante);
  J['rodilla' + L].rotation.set(0, 0, -rodilla);
  J['tobillo' + L].rotation.set(0, 0, tobillo);
}

// ---------- andar (los modos de juego) ----------
export function animarAndar(g, vel, dt) {
  const u = g.userData, J = u.J;
  if (!u.unificado && u.calidad !== 'alta') unificarMateriales(g);
  u.t += dt;
  u.fase += dt * Math.min(14, vel * 2.6);
  const a = Math.min(1, vel / 3);
  const f = u.fase;
  posturaReposo(g);
  for (let i = 0; i < 2; i++) {
    const fi = f + i * Math.PI, sw = Math.sin(fi);
    pierna(J, i, sw * 0.55 * a, 0.02, (0.12 + 0.9 * Math.max(0, Math.cos(fi))) * a, -0.15 * sw * a);
  }
  const armado = u.mano && u.mano.children.length > 0;
  if (armado) {
    // sujeta el arma con las dos manos
    brazo(J, 1, 1.25, 0.15, 0.55); brazo(J, 0, 1.15, -0.35, 0.95);
  } else {
    for (let i = 0; i < 2; i++) { const sw = Math.sin(f + i * Math.PI); brazo(J, i, -sw * 0.5 * a, 0.1, 0.2 + 0.35 * a); }
  }
  J.raiz.position.y = Math.abs(Math.sin(f)) * 0.045 * a - 0.02 * a;
  J.torso.rotation.y = Math.sin(f) * 0.08 * a;
  J.pecho.rotation.z = -0.05 * a;
  // respirar cuando está quieto
  const resp = Math.sin(u.t * 2.2) * 0.012 * (1 - a);
  J.pecho.rotation.z += resp; J.cabeza.rotation.z = -resp;
  parpadear(u, dt);
  if (u.rotor) u.rotor.rotation.y += dt * 18;
  if (u.cola) moverCola(u, a);
  if (u.capa) u.capa.rotation.z = 0.08 + a * 0.35 + Math.sin(u.t * 6) * 0.04 * a;
}

// En partida: las piezas del mismo color usan el mismo material y se vuelven a fusionar
// (camiseta + mangas, piel + manos…): muchas menos llamadas de dibujo.
function unificarMateriales(g) {
  const u = g.userData;
  u.unificado = true;
  const canon = new Map();
  g.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || u.parpados.includes(o)) return;
    const m = o.material;
    const k = [m.type, m.color?.getHex(), m.emissive?.getHex(), m.map?.uuid, m.transparent, m.opacity, m.side].join('|');
    if (!canon.has(k)) canon.set(k, m); else o.material = canon.get(k);
  });
  g.traverse((o) => { o.userData.fusionCuerpoHecha = false; });
  u.ropa = [];   // ya no se quita la ropa: todo se puede fusionar junto
  fusionarTodo(g);
  // el "material de la camiseta" (para el brillo rojo de los modos) es el que lleva el pecho
  const pechoM = u.J.pecho.children.find((o) => o.isMesh);
  if (pechoM) { pechoM.material = pechoM.material.clone(); u.mat = pechoM.material; }
}

function parpadear(u, dt) {
  if (!u.parpados.length) return;
  u.tParp = (u.tParp ?? 2) - dt;
  const cerrado = u.tParp < 0.12 && u.tParp > 0;
  for (const p of u.parpados) p.visible = cerrado;
  if (u.tParp <= 0) u.tParp = 2 + Math.random() * 3;
}
function moverCola(u, a) { u.cola.forEach((c, k) => { c.rotation.y = Math.sin(u.t * (3 + a * 5) - k * 0.7) * (0.18 + a * 0.12); }); }

// ---------- vestíbulo: quieto / baile / emote ----------
//  est = { baile, emote, tEmote (s desde que empezó), salto (0..1) }
export function animarAvatar(g, dt, est = {}) {
  const u = g.userData, J = u.J;
  u.t += dt;
  const t = u.t;
  posturaReposo(g);
  J.raiz.rotation.set(0, 0, 0);
  if (est.emote && est.tEmote < 2.6) poseEmote(J, est.emote, est.tEmote, t, u);
  else if (est.baile && BAILAR[est.baile]) BAILAR[est.baile](J, t, u);
  else poseQuieto(J, t, u);
  if (est.salto) J.raiz.position.y += Math.sin(Math.min(1, est.salto) * Math.PI) * 0.35;
  parpadear(u, dt);
  if (u.rotor) u.rotor.rotation.y += dt * 18;
  if (u.cola) moverCola(u, est.baile ? 1 : 0.2);
  if (u.capa) u.capa.rotation.z = 0.08 + Math.sin(t * 2) * 0.03 + (est.baile ? Math.abs(Math.sin(t * 4)) * 0.25 : 0);
}

function poseQuieto(J, t) {
  const r = Math.sin(t * 2.0);
  J.pecho.rotation.z = r * 0.015; J.pecho.scale.setScalar(1);
  J.cabeza.rotation.y = Math.sin(t * 0.45) * 0.25 + Math.sin(t * 1.3) * 0.04;
  J.cabeza.rotation.z = -r * 0.02 + Math.sin(t * 0.7) * 0.03;
  J.cadera.rotation.x = Math.sin(t * 0.6) * 0.02;
  brazo(J, 0, r * 0.03, 0.1, 0.14); brazo(J, 1, r * 0.03, 0.1, 0.14);
  pierna(J, 0, 0, 0.03); pierna(J, 1, 0, 0.03);
}

// Cada baile mueve las articulaciones con el tiempo (t en segundos)
const P2 = Math.PI * 2;
const BAILAR = {
  // EL ROBOT: movimientos secos, a golpes, con los codos a 90º
  robot(J, t) {
    const paso = Math.floor(t * 4), q = paso % 8, f = (t * 4) % 1, golpe = f < 0.25 ? f / 0.25 : 1;
    const A = [[1.5, 0.2], [0.2, 1.5], [1.5, 1.5], [0.8, 0.2], [0.2, 0.8], [1.5, 0.2], [0.6, 1.5], [1.2, 1.2]][q];
    const B = [[1.5, 0.2], [0.2, 1.5], [1.5, 1.5], [0.8, 0.2], [0.2, 0.8], [1.5, 0.2], [0.6, 1.5], [1.2, 1.2]][(q + 7) % 8];
    for (let i = 0; i < 2; i++) brazo(J, i, lerp(B[i], A[i], golpe), 0.12, 1.57);
    J.cabeza.rotation.y = [0.5, 0.5, -0.5, -0.5, 0, 0, 0.5, -0.5][q] * golpe;
    J.torso.rotation.y = [0.2, -0.2, 0.2, -0.2, 0, 0.3, -0.3, 0][q];
    J.raiz.position.y = (q % 2 ? -0.05 : 0);
    pierna(J, 0, 0, 0.05, q % 2 ? 0.15 : 0); pierna(J, 1, 0, 0.05, q % 2 ? 0.15 : 0);
    for (const L of ['I', 'D']) J['muneca' + L].rotation.x = q % 2 ? 0.6 : -0.6;
  },
  // LA GALLINA: manos en los sobacos aleteando y la cabeza picoteando
  gallina(J, t) {
    const ala = Math.abs(Math.sin(t * 11)) * 0.7;
    for (let i = 0; i < 2; i++) { brazo(J, i, -0.3, 0.35 + ala, 2.3); J['muneca' + (i ? 'D' : 'I')].rotation.z = -0.8; }
    const pic = Math.sin(t * 6);
    J.cuello.position.x = Math.max(0, pic) * 0.06;
    J.cabeza.rotation.z = -Math.max(0, pic) * 0.35;
    J.pecho.rotation.z = -0.25;
    J.cadera.rotation.z = 0.1;
    const paso = Math.sin(t * 6);
    pierna(J, 0, 0.15 + Math.max(0, paso) * 0.5, 0.12, 0.45 + Math.max(0, paso) * 0.6);
    pierna(J, 1, 0.15 + Math.max(0, -paso) * 0.5, 0.12, 0.45 + Math.max(0, -paso) * 0.6);
    J.raiz.position.y = -0.07 + Math.abs(paso) * 0.03;
    J.raiz.rotation.y = Math.sin(t * 1.5) * 0.4;
  },
  // EL GUSANO: tumbado boca abajo, una ola recorre el cuerpo
  gusano(J, t) {
    const w = t * 5;
    // tumbado de lado respecto a la cámara (boca abajo, la cabeza hacia -z)
    J.raiz.rotation.set(0, Math.PI / 2, -Math.PI / 2);
    J.raiz.position.set(0, 0.2 + Math.max(0, Math.sin(w)) * 0.12, 0.9);
    J.cadera.rotation.z = Math.sin(w - 2.0) * 0.35;
    J.torso.rotation.z = Math.sin(w - 1.2) * 0.4;
    J.pecho.rotation.z = Math.sin(w - 0.4) * 0.4;
    J.cabeza.rotation.z = 0.9 + Math.sin(w) * 0.3;
    for (let i = 0; i < 2; i++) brazo(J, i, Math.PI - 0.3, 0.55, 1.6 + Math.sin(w) * 0.3);
    pierna(J, 0, Math.sin(w - 2.8) * 0.4, 0.05, 0.4 + Math.sin(w - 3) * 0.4);
    pierna(J, 1, Math.sin(w - 2.8) * 0.4, 0.05, 0.4 + Math.sin(w - 3) * 0.4);
  },
  // SALTOS DE RANA: en cuclillas y ¡salto con los brazos arriba!
  rana(J, t) {
    const c = (t % 1.1) / 1.1;
    const enAire = c > 0.45 && c < 0.85, k = enAire ? Math.sin((c - 0.45) / 0.4 * Math.PI) : 0;
    const agach = enAire ? 0.1 : c < 0.45 ? Math.min(1, c / 0.3) : 1 - (c - 0.85) / 0.15;
    J.raiz.position.y = -0.38 * agach + k * 0.55;
    pierna(J, 0, 1.2 * agach, 0.35, 2.2 * agach, -0.9 * agach); pierna(J, 1, 1.2 * agach, 0.35, 2.2 * agach, -0.9 * agach);
    J.cadera.rotation.z = -0.5 * agach;
    J.pecho.rotation.z = -0.25 * agach;
    J.cabeza.rotation.z = 0.5 * agach;
    if (enAire) { brazo(J, 0, 0.3, 2.6, 0.2); brazo(J, 1, 0.3, 2.6, 0.2); }
    else { brazo(J, 0, 0.9 * agach, 0.35, 0.3); brazo(J, 1, 0.9 * agach, 0.35, 0.3); }
  },
  // PASITO LATERAL: paso a un lado, junta, paso al otro, chasqueando los dedos
  lateral(J, t) {
    const b = t * 2.4, x = Math.sin(b * Math.PI / 2);
    J.raiz.position.z = x * 0.22;
    const sube = Math.abs(Math.cos(b * Math.PI / 2));
    J.raiz.position.y = -0.04 * sube;
    pierna(J, 0, 0, 0.12 + Math.max(0, -Math.cos(b * Math.PI)) * 0.2, 0.2 * sube); pierna(J, 1, 0, 0.12 + Math.max(0, Math.cos(b * Math.PI)) * 0.2, 0.2 * sube);
    J.cadera.rotation.x = x * 0.15; J.pecho.rotation.x = -x * 0.2;
    const ch = Math.sin(b * Math.PI) > 0;
    brazo(J, 0, 0.7, 0.4, 1.9); brazo(J, 1, 0.7, 0.4, 1.9);
    J.munecaI.rotation.z = ch ? 0.5 : 0; J.munecaD.rotation.z = ch ? 0 : 0.5;
    J.cabeza.rotation.x = -x * 0.15; J.cabeza.rotation.z = Math.abs(Math.sin(b * Math.PI)) * 0.15;
  },
  // EL MOLINILLO: un brazo da vueltas enteras, el otro en la cintura
  molinillo(J, t) {
    const a = t * 7;
    J.hombroD.rotation.set(-a, 0, 0.15);
    J.codoD.rotation.z = 0.05;
    brazo(J, 0, -0.3, 0.6, 2.0);
    J.torso.rotation.x = Math.sin(a) * 0.08;
    J.raiz.position.y = -0.03 + Math.abs(Math.sin(a)) * 0.03;
    pierna(J, 0, 0, 0.18, 0.15); pierna(J, 1, 0, 0.18, 0.15);
    J.cabeza.rotation.x = -Math.sin(a) * 0.1;
  },
  // EL ASPERSOR: mano en la nuca, el otro brazo estirado y el cuerpo gira a golpecitos
  aspersor(J, t) {
    const c = t % 2.4;
    const giro = c < 1.8 ? -0.8 + Math.floor(c * 6) / 6 * (1.6 / 1.8) * 1.0 : 0.8 - (c - 1.8) / 0.6 * 1.6;
    J.raiz.rotation.y = giro;
    J.hombroI.rotation.set(1.9, 0, 2.6); J.codoI.rotation.z = 2.4;
    brazo(J, 1, 1.55, 0.15, 0.05);
    const tic = (c * 6) % 1 < 0.3 && c < 1.8;
    J.raiz.position.y = tic ? -0.03 : 0;
    pierna(J, 0, -0.35, 0.05, 0.5); pierna(J, 1, 0.25, 0.05, 0.35);
    J.cabeza.rotation.y = 0.25;
  },
  // BRAZOS DE FIDEO: todo blandito, con ondas por los brazos
  fideo(J, t) {
    for (let i = 0; i < 2; i++) {
      const ph = i * 1.4, L = i ? 'D' : 'I';
      brazo(J, i, Math.sin(t * 3 + ph) * 0.9, 0.5 + Math.sin(t * 2.3 + ph) * 0.4, 0.8 + Math.sin(t * 3 + ph - 0.9) * 0.8);
      J['muneca' + L].rotation.z = Math.sin(t * 3 + ph - 1.8) * 0.9;
    }
    J.torso.rotation.x = Math.sin(t * 1.5) * 0.15; J.pecho.rotation.x = Math.sin(t * 1.5 - 0.6) * 0.15;
    J.cabeza.rotation.x = Math.sin(t * 1.5 - 1.2) * 0.3; J.cabeza.rotation.z = Math.sin(t * 2.6) * 0.15;
    J.raiz.position.y = -0.06 + Math.sin(t * 3) * 0.03;
    pierna(J, 0, 0.15, 0.1, 0.35 + Math.sin(t * 3) * 0.15); pierna(J, 1, 0.15, 0.1, 0.35 + Math.sin(t * 3 + Math.PI) * 0.15);
    J.raiz.position.z = Math.sin(t * 1.5) * 0.06;
  },
  // LA CONGA: un, dos, tres… ¡patada! (con las manos en los hombros del de delante)
  conga(J, t) {
    const b = t * 3.2, q = Math.floor(b) % 4, f = b % 1;
    brazo(J, 0, 1.35, 0.05, 0.6); brazo(J, 1, 1.35, 0.05, 0.6);
    J.cadera.rotation.x = Math.sin(b * Math.PI) * 0.18;
    J.pecho.rotation.x = -Math.sin(b * Math.PI) * 0.12;
    J.raiz.position.x = ((t * 0.4) % 1) * 0.0;
    if (q === 3) {
      const s = Math.floor(b / 4) % 2 ? 1 : 0, k = Math.sin(f * Math.PI);
      pierna(J, s, 0.2, 0.8 * k, 0.1); pierna(J, 1 - s, 0, 0.04, 0.12);
      J.raiz.position.y = 0.02;
    } else {
      const s = q % 2;
      pierna(J, s, 0.35 * Math.sin(f * Math.PI), 0.05, 0.5 * Math.sin(f * Math.PI)); pierna(J, 1 - s, 0, 0.05, 0.1);
      J.raiz.position.y = -0.02 * Math.sin(f * Math.PI);
    }
    J.cabeza.rotation.z = Math.sin(b * Math.PI / 2) * 0.12;
  },
  // EL MAREO: da vueltas, se tambalea, se cae de espaldas… y se levanta
  mareo(J, t, u) {
    const c = t % 6.5;
    if (c < 3) {
      u.giroMareo = (u.giroMareo || 0) + 0.016 * (2 + c * 4);
      J.raiz.rotation.y = u.giroMareo;
      brazo(J, 0, 0.1, 1.45, 0.1); brazo(J, 1, 0.1, 1.45, 0.1);
      J.cabeza.rotation.z = Math.sin(t * 9) * 0.25; J.torso.rotation.x = Math.sin(t * 5) * 0.1;
      pierna(J, 0, 0, 0.1, 0.1); pierna(J, 1, 0, 0.1, 0.1);
    } else if (c < 4.3) {
      const k = (c - 3) / 1.3;
      J.raiz.rotation.y = u.giroMareo || 0;
      J.raiz.rotation.x = Math.sin(k * 10) * 0.18; J.raiz.position.z = Math.sin(k * 7) * 0.12;
      J.cabeza.rotation.z = Math.sin(k * 14) * 0.35; J.cabeza.rotation.x = Math.sin(k * 9) * 0.3;
      brazo(J, 0, 0.8 + Math.sin(k * 11) * 0.6, 0.9, 0.5); brazo(J, 1, 0.8 + Math.cos(k * 11) * 0.6, 0.9, 0.5);
      pierna(J, 0, Math.sin(k * 12) * 0.25, 0.15, 0.2); pierna(J, 1, -Math.sin(k * 12) * 0.25, 0.15, 0.2);
    } else if (c < 5.2) {
      const k = Math.min(1, (c - 4.3) / 0.35), r = Math.max(0, (c - 4.65) / 0.55);
      // se cae hacia un lado (así se le ve entero)
      J.raiz.rotation.y = u.giroMareo || 0;
      J.raiz.rotation.x = (Math.PI / 2) * k;
      J.raiz.position.set(0, 0.16 * k + Math.sin(r * 12) * 0.02 * (1 - r), -0.9 * k);
      brazo(J, 0, 2.6 * k, 0.7, 0.3); brazo(J, 1, 2.6 * k, 0.7, 0.3);
      pierna(J, 0, 0.6 * k, 0.15, 0.2); pierna(J, 1, 0.9 * k, 0.15, 0.6);
      J.cabeza.rotation.z = -0.3 * k;
    } else {
      const k = 1 - (c - 5.2) / 1.3;
      J.raiz.rotation.y = u.giroMareo || 0;
      J.raiz.rotation.x = (Math.PI / 2) * k * k;
      J.raiz.position.set(0, 0.16 * k, -0.9 * k * k);
      brazo(J, 0, 1.5 * k, 0.4, 0.8 * k); brazo(J, 1, 1.5 * k, 0.4, 0.8 * k);
      pierna(J, 0, 1.4 * k, 0.1, 2.0 * k); pierna(J, 1, 0.3 * k, 0.1, 0.3 * k);
    }
  },

  // LA MACARENA: brazo a brazo, y al final cadera y salto de un cuarto de vuelta
  macarena(J, t, u) {
    const b = Math.floor(t * 2.2) % 16, f = (t * 2.2) % 1, ciclo = Math.floor(t * 2.2 / 16);
    // posturas de cada brazo: [adelante, fuera, codo, giro]
    const P = [[1.5, 0.1, 0.05, 0], [1.5, 0.1, 0.05, 1.6], [1.2, -0.55, 2.1, 0], [2.7, 0.7, 2.5, 0], [0.45, -0.25, 1.7, 0], [-0.4, 0.25, 1.8, 0]];
    const pos = (i) => { let k = -1; for (let n = i; n <= Math.min(b, 11); n += 2) k++; return k; };
    for (let i = 0; i < 2; i++) {
      const k = b >= 12 ? 5 : pos(i === 1 ? 0 : 1);
      if (k < 0) brazo(J, i, 0.05, 0.1, 0.15);
      else { const [a, fu, c, gi] = P[k]; brazo(J, i, a, fu, c, (i ? 1 : -1) * gi); }
    }
    const meneo = b >= 12 ? Math.sin(t * 2.2 * Math.PI) * 0.22 : Math.sin(t * 2.2 * Math.PI) * 0.06;
    J.cadera.rotation.x = meneo; J.pecho.rotation.x = -meneo * 0.6;
    J.raiz.rotation.y = ciclo * Math.PI / 2 + (b === 15 ? f * Math.PI / 2 : 0);
    J.raiz.position.y = b === 15 ? Math.sin(f * Math.PI) * 0.12 : -0.02 * Math.abs(Math.sin(t * 4.4 * Math.PI / 2));
    pierna(J, 0, 0, 0.06, 0.12 + Math.max(0, meneo) * 0.6); pierna(J, 1, 0, 0.06, 0.12 + Math.max(0, -meneo) * 0.6);
  },
  // FIEBRE DEL SÁBADO NOCHE: el dedo arriba en diagonal y abajo cruzando el cuerpo
  disco(J, t) {
    const k = (Math.sin(t * Math.PI * 2.2) + 1) / 2;
    brazo(J, 1, lerp(0.4, 2.55, k), lerp(-0.25, 0.75, k), 0.08);
    J.munecaD.rotation.z = 0.3;
    brazo(J, 0, -0.3, 0.55, 1.9);
    J.cadera.rotation.x = (k - 0.5) * 0.3; J.pecho.rotation.x = -(k - 0.5) * 0.35;
    J.cabeza.rotation.x = -(k - 0.5) * 0.25; J.cabeza.rotation.z = 0.1 + k * 0.1;
    pierna(J, 0, 0.05, 0.12, 0.15 + (1 - k) * 0.35); pierna(J, 1, 0.05, 0.12, 0.15 + k * 0.35);
    J.raiz.position.y = -0.03 * Math.abs(Math.sin(t * Math.PI * 2.2));
  },
  // EL GRIDDY: rodillas arriba a saltitos y los brazos como gafas
  griddy(J, t) {
    const b = t * 3.4, fase = b % 1, lado = Math.floor(b) % 2, k = Math.sin(fase * Math.PI);
    pierna(J, lado, 1.25 * k, 0.05, 1.7 * k, -0.3 * k); pierna(J, 1 - lado, -0.15, 0.05, 0.25);
    J.raiz.position.y = 0.05 * k - 0.04;
    const gafas = Math.floor(b / 8) % 2 === 1;
    if (gafas) { brazo(J, 0, 2.2, -0.45, 2.6); brazo(J, 1, 2.2, -0.45, 2.6); J.cabeza.rotation.y = Math.sin(t * 6) * 0.3; }
    else { const s = Math.sin(b * Math.PI); brazo(J, 0, s * 0.9, 0.15, 1.3); brazo(J, 1, -s * 0.9, 0.15, 1.3); }
    J.pecho.rotation.z = -0.15; J.torso.rotation.y = Math.sin(b * Math.PI) * 0.15;
  },
  // EL FLOSS: brazos estirados de un lado a otro, delante y detrás, y la cadera al revés
  floss(J, t) {
    const b = t * 3.6, s = Math.sin(b * Math.PI), delante = Math.cos(b * Math.PI / 2) > 0 ? 1 : -1;
    brazo(J, 0, 0.35 * delante, 0.15 - s * 0.45, 0.05);
    brazo(J, 1, -0.35 * delante, 0.15 + s * 0.45, 0.05);
    J.cadera.rotation.x = s * 0.22; J.raiz.position.z = -s * 0.07;
    J.pecho.rotation.x = -s * 0.12;
    pierna(J, 0, 0, 0.08 + Math.max(0, -s) * 0.1, 0.1); pierna(J, 1, 0, 0.08 + Math.max(0, s) * 0.1, 0.1);
  },
  // EL CABALLITO: saltitos como si montara a caballo, con las riendas (y a veces el lazo)
  caballito(J, t) {
    const b = t * 3.6, fase = b % 1, lado = Math.floor(b) % 2, k = Math.sin(fase * Math.PI);
    pierna(J, lado, 0.5 * k, 0.12, 0.8 * k); pierna(J, 1 - lado, 0.0, 0.12, 0.25);
    J.raiz.position.y = 0.06 * k - 0.05;
    const lazo = Math.floor(b / 8) % 2 === 1;
    brazo(J, 0, 1.15 + k * 0.15, -0.3, 1.4);
    if (lazo) { J.hombroD.rotation.set(-0.3, t * 9, 2.7); J.codoD.rotation.z = 0.4; }
    else brazo(J, 1, 1.15 + k * 0.15, -0.3, 1.4);
    J.cabeza.rotation.z = k * 0.08; J.pecho.rotation.z = -0.1;
  },
  // EL DAB: la cara en un codo y el otro brazo estirado hacia arriba (a un lado y al otro)
  dab(J, t) {
    const c = t % 3, lado = c < 1.5 ? 1 : 0, k = Math.min(1, (c % 1.5) / 0.2) * Math.min(1, (1.5 - c % 1.5) / 0.2);
    const otro = 1 - lado;
    brazo(J, otro, 1.35 * k, -0.75 * k, 2.4 * k);
    brazo(J, lado, 2.15 * k, 1.0 * k, 0.05);
    J.cabeza.rotation.set(-(otro ? -1 : 1) * 0.4 * k, 0, -0.45 * k);
    J.pecho.rotation.z = -0.15 * k;
    J.raiz.position.y = -0.03 * k;
    pierna(J, 0, 0, 0.1, 0.15 * k); pierna(J, 1, 0, 0.1, 0.15 * k);
  },
  // Y.M.C.A.: las cuatro letras con los brazos y dos palmadas
  ymca(J, t) {
    const b = Math.floor(t * 1.8) % 6, f = Math.min(1, ((t * 1.8) % 1) / 0.25);
    const P = {
      0: [[0.25, 2.5, 0.05], [0.25, 2.5, 0.05]],        // Y
      1: [[1.6, 1.4, 2.5], [1.6, 1.4, 2.5]],            // M (manos en la cabeza)
      2: [[1.9, -0.1, 1.0], [0.6, 1.0, 1.2]],           // C (los dos hacia un lado)
      3: [[2.75, 0.35, 0.2], [2.75, 0.35, 0.2]],        // A (manos juntas arriba)
    };
    if (b < 4) {
      for (let i = 0; i < 2; i++) { const [a, fu, c] = P[b][i]; brazo(J, i, a * f + 0.05 * (1 - f), fu * f + 0.1 * (1 - f), c * f + 0.15 * (1 - f)); }
      J.pecho.rotation.x = b === 2 ? 0.25 * f : 0;
    } else {
      const s = Math.abs(Math.sin(t * 1.8 * Math.PI * 2));
      brazo(J, 0, 2.4, -0.1 - s * 0.35, 0.5); brazo(J, 1, 2.4, -0.1 - s * 0.35, 0.5);
    }
    const m = Math.sin(t * 1.8 * Math.PI);
    J.raiz.position.y = -0.03 * Math.abs(m); pierna(J, 0, 0, 0.12, 0.15 + Math.abs(m) * 0.15); pierna(J, 1, 0, 0.12, 0.15 + Math.abs(m) * 0.15);
  },
  // EL TWIST: rodillas dobladas y la cadera girando a un lado y al otro
  twist(J, t) {
    const s = Math.sin(t * Math.PI * 3), baja = (Math.sin(t * 0.9) + 1) / 2;
    J.raiz.position.y = -0.08 - baja * 0.18;
    pierna(J, 0, 0.35 + baja * 0.4, 0.15, 0.7 + baja * 0.8, -0.2); pierna(J, 1, 0.35 + baja * 0.4, 0.15, 0.7 + baja * 0.8, -0.2);
    J.cadera.rotation.y = s * 0.5; J.torso.rotation.y = -s * 0.35; J.pecho.rotation.y = -s * 0.25;
    J.cadera.rotation.z = -0.35 - baja * 0.3; J.pecho.rotation.z = 0.25 + baja * 0.2;
    brazo(J, 0, 0.7 + s * 0.35, 0.45, 1.6); brazo(J, 1, 0.7 - s * 0.35, 0.45, 1.6);
  },
  // EL MOONWALK: parece que anda hacia delante… pero se desliza hacia atrás
  moonwalk(J, t, u) {
    const c = t % 5;
    if (c < 3.6) {
      const p = c / 3.6;
      J.raiz.position.x = 0.5 - p * 1.0;
      const paso = (c * 1.9) % 1, lado = Math.floor(c * 1.9) % 2;
      // un pie plano que resbala hacia atrás, el otro de puntillas
      pierna(J, lado, -0.25 * paso, 0.05, 0.05);
      pierna(J, 1 - lado, 0.1, 0.05, 0.75, 0.7);
      J.raiz.position.y = -0.04;
      brazo(J, 1, 0.5, 0.15, 1.4); brazo(J, 0, -0.2, 0.15, 0.4);
      J.cabeza.rotation.x = Math.sin(c * 6) * 0.06;
      J.pecho.rotation.z = -0.05;
    } else {
      const p = (c - 3.6) / 1.4, e = p * p * (3 - 2 * p);
      J.raiz.position.x = -0.5 + e * 1.0;
      J.raiz.rotation.y = e * Math.PI * 2;
      J.raiz.position.y = Math.sin(p * Math.PI) * 0.05;
      brazo(J, 1, 2.4 * Math.sin(p * Math.PI), 0.4, 0.4); brazo(J, 0, 0.1, 0.5, 0.3);
      pierna(J, 0, 0, 0.05, 0.1); pierna(J, 1, 0.2 * Math.sin(p * Math.PI), 0.05, 0.6 * Math.sin(p * Math.PI), 0.5);
    }
  },
};

// Emotes del vestíbulo: un gesto con el cuerpo (el bocadillo lo pone el vestíbulo)
function poseEmote(J, id, te, t) {
  const k = Math.min(1, te / 0.25) * Math.min(1, (2.6 - te) / 0.3);
  switch (id) {
    case 'contento': {
      const s = Math.abs(Math.sin(te * 6));
      J.raiz.position.y = s * 0.18 * k; brazo(J, 0, 0.3 * k, 2.5 * k, 0.3); brazo(J, 1, 0.3 * k, 2.5 * k, 0.3);
      J.cabeza.rotation.z = 0.25 * k; pierna(J, 0, 0, 0.05, 0.3 * s * k); pierna(J, 1, 0, 0.05, 0.3 * s * k);
      break;
    }
    case 'enfadado':
      brazo(J, 0, 1.0 * k, -0.4 * k, 2.2 * k); brazo(J, 1, 1.0 * k, -0.4 * k, 2.2 * k);
      J.pecho.rotation.z = -0.12 * k; J.cabeza.rotation.z = -0.2 * k;
      pierna(J, te * 8 % 2 < 1 ? 0 : 1, 0.4 * k * Math.abs(Math.sin(te * 8 * Math.PI / 2)), 0.05, 0.5 * k);
      break;
    case 'triste':
      J.cabeza.rotation.z = -0.55 * k; J.pecho.rotation.z = -0.25 * k;
      brazo(J, 0, 0.05, 0.02, 0.05); brazo(J, 1, 0.05, 0.02, 0.05);
      J.raiz.position.y = -0.04 * k; J.cabeza.rotation.y = Math.sin(te * 3) * 0.15 * k;
      break;
    case 'peineta':
      brazo(J, 1, 1.5 * k, 0.2, 1.3 * k); J.munecaD.rotation.y = 1.2 * k;
      J.cabeza.rotation.z = 0.1 * k; J.torso.rotation.y = -0.25 * k;
      break;
    case '67': {
      const s = Math.sin(te * 9);
      brazo(J, 0, 0.9, 0.3, 1.6 + s * 0.5 * k); brazo(J, 1, 0.9, 0.3, 1.6 - s * 0.5 * k);
      J.munecaI.rotation.x = 0.8; J.munecaD.rotation.x = -0.8;
      J.cabeza.rotation.y = s * 0.15;
      break;
    }
    case 'risa':
      J.pecho.rotation.z = (0.35 + Math.sin(te * 22) * 0.06) * k; J.cabeza.rotation.z = 0.4 * k;
      brazo(J, 0, 0.6 * k, 0.15, 1.8 * k); brazo(J, 1, 0.6 * k, 0.15, 1.8 * k);
      J.raiz.position.y = Math.abs(Math.sin(te * 22)) * 0.015;
      break;
    case 'sorpresa':
      brazo(J, 0, 2.2 * k, 0.6 * k, 2.4 * k); brazo(J, 1, 2.2 * k, 0.6 * k, 2.4 * k);
      J.pecho.rotation.z = 0.18 * k; J.raiz.position.y = te < 0.25 ? Math.sin(te / 0.25 * Math.PI) * 0.1 : 0;
      break;
    case 'aplauso': {
      const s = Math.abs(Math.sin(te * 12));
      brazo(J, 0, 1.25 * k, -0.15 - s * 0.35, 1.2); brazo(J, 1, 1.25 * k, -0.15 - s * 0.35, 1.2);
      J.munecaI.rotation.x = -1.2; J.munecaD.rotation.x = 1.2;
      break;
    }
    case 'pulgar':
      brazo(J, 1, 1.4 * k, 0.1, 1.2 * k); J.munecaD.rotation.y = -1.4 * k; J.cabeza.rotation.z = 0.1 * k;
      J.cabeza.rotation.x = -0.15 * k;
      break;
    case 'burla': {
      const s = Math.sin(te * 14);
      brazo(J, 0, 1.6 * k, 1.4 * k, 2.6 * k); brazo(J, 1, 1.6 * k, 1.4 * k, 2.6 * k);
      J.munecaI.rotation.z = s * 0.6; J.munecaD.rotation.z = -s * 0.6; J.cabeza.rotation.x = s * 0.2 * k;
      break;
    }
    case 'dormido':
      J.cabeza.rotation.x = 0.45 * k; J.cabeza.rotation.z = -0.25 * k; J.pecho.rotation.z = -0.1 * k + Math.sin(te * 2) * 0.03;
      brazo(J, 0, 0.1, 0.05, 0.3); brazo(J, 1, 0.1, 0.05, 0.3);
      J.raiz.position.y = -0.02 * k;
      break;
    case 'baile':
    default:
      BAILAR.lateral(J, t);
  }
}

// ============================================================
//  Ver si un avatar está "visible" (para pararlo si no lo está)
// ============================================================
export function liberarAvatar(g) {
  g.traverse((o) => {
    if (o.geometry && !o.geometry.userData.compartida) o.geometry.dispose();
    if (o.material && !Array.isArray(o.material)) { o.material.dispose(); }
  });
}
