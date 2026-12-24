// ============================================================
//  modos/atraco.js — ATRACO AL MUSEO en primera persona (3D)
// ------------------------------------------------------------
//  Lo propio del modo (el 3D lo pone motor3d.js):
//    · el museo, las obras (fotos del grupo enmarcadas y estatuas), puertas,
//      cámaras, nubes de humo
//    · ladrones (antifaz) y policías (gorra), con disfraz incluido
//    · HUD: dinero, lo que llevas, "pulsa COGER", tablet de cámaras
// ============================================================

import { escenario, botin, nombreGolpe } from '../mapas-atraco3d.js';
import * as M from '../motor3d.js';
import { girarEntrada } from '../compartido/fps.mjs';
import { sonido, vibrar } from '../audio.js';

const { THREE } = M;
const AZUL_POLI = '#2a4d9b';
const euros = (n) => `${Math.round(n).toLocaleString('es-ES')} €`;

export function iniciar(vista) {
  const A = vista.atr = {
    E: M.escena3d(), foto: null, mira: { giro: 0, incl: 0 }, modelos: new Map(), giros: new Map(),
    avisos: [], mapaGrande: false, primera: true, rolAnterior: null, humos: new Map(),
  };
  construir(vista);
  M.controlMirar(vista, A.mira, {
    zonaMapa: (x, y) => x < 250 && y > 28 && y < 200,
    alTocarMapa: () => { A.mapaGrande = !A.mapaGrande; },
    raton: true, botonesMirar: ['a', 'b'],       // también se apunta arrastrando desde TASER o ACCIÓN
  });
}

// Construye el museo de la ronda (se llama al empezar y en cada ronda)
function construir(vista) {
  const A = vista.atr, E = A.E, I = vista.init;
  M.limpiar(E);
  A.modelos.clear(); A.giros.clear(); A.humos.clear();
  vista.mapa = I.mapa;
  const Lm = I.limites || { x0: 520, x1: I.mapa.ancho - 80, y0: 100, y1: I.mapa.alto - 100 }, museo = !I.golpe || I.golpe === 'museo';
  escenario(E, I, Lm);
  // alfombra roja en la entrada y la furgoneta
  const alf = new THREE.Mesh(new THREE.PlaneGeometry(M.m(500), M.m(260)), new THREE.MeshLambertMaterial({ color: 0x9b2226 }));
  alf.rotation.x = -Math.PI / 2; alf.position.set(M.m(I.furgo.x + 80), 0.02, M.m(I.furgo.y)); E.mundo.add(alf);
  const zona = new THREE.Mesh(new THREE.CircleGeometry(M.m(220), 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.25 }));
  zona.rotation.x = -Math.PI / 2; zona.position.set(M.m(I.furgo.x), 0.03, M.m(I.furgo.y)); E.mundo.add(zona);
  // zona segura de los ladrones: suelo rayado amarillo, borde y carteles (la policía no puede entrar)
  if (I.zona) {
    const Z = I.zona;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    c.fillStyle = 'rgba(255,210,63,0.18)'; c.fillRect(0, 0, 64, 64); c.strokeStyle = 'rgba(255,210,63,0.45)'; c.lineWidth = 10;
    for (let k = -64; k < 128; k += 32) { c.beginPath(); c.moveTo(k, 64); c.lineTo(k + 64, 0); c.stroke(); }
    const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(M.m(Z.w) / 2, M.m(Z.h) / 2);
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(M.m(Z.w), M.m(Z.h)), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
    suelo.rotation.x = -Math.PI / 2; suelo.position.set(M.m(Z.x), 0.025, M.m(Z.y)); E.mundo.add(suelo);
    const borde = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    for (const [x, y, w, h] of [[Z.x, Z.y - Z.h / 2, Z.w, 0], [Z.x, Z.y + Z.h / 2, Z.w, 0], [Z.x + Z.w / 2, Z.y, 0, Z.h]]) {
      const pared = new THREE.Mesh(new THREE.PlaneGeometry(M.m(w || h), 1.2), borde);
      pared.position.set(M.m(x), 0.6, M.m(y)); if (!w) pared.rotation.y = Math.PI / 2; E.mundo.add(pared);
    }
    for (const sy of [-1, 1]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaCartel('ZONA SEGURA', '#b8860b') })); sp.scale.set(1.6, 0.55, 1); sp.position.set(M.m(Z.x + Z.w / 2), 1.6, M.m(Z.y + sy * Z.h * 0.35)); E.mundo.add(sp); }
  }
  // suelo de parqué dentro del museo y zócalo oscuro
  if (museo) { const parq = new THREE.Mesh(new THREE.PlaneGeometry(M.m(Lm.x1 - Lm.x0), M.m(Lm.y1 - Lm.y0)), new THREE.MeshLambertMaterial({ map: texturaParquet(M.m(Lm.x1 - Lm.x0), M.m(Lm.y1 - Lm.y0)) }));
  parq.rotation.x = -Math.PI / 2; parq.position.set(M.m((Lm.x0 + Lm.x1) / 2), 0.03, M.m((Lm.y0 + Lm.y1) / 2)); parq.receiveShadow = true; E.mundo.add(parq); }
  // plantas en las esquinas de cada galería
  for (const q of I.salas) for (const sy of [-1, 1]) {
    const pl = modeloPlanta(); pl.position.set(M.m(q.x + q.w / 2 - 55), 0, M.m(q.y + sy * (q.h / 2 - 55))); E.mundo.add(pl);
  }
  // el dinosaurio del centro
  if (I.dino && museo) { const d = modeloDino(); d.position.set(M.m(I.dino.x), 0, M.m(I.dino.y)); E.mundo.add(d); }
  // obras (las de pared, mirando a la sala)
  A.obras = I.obras.map((o) => {
    const g = modeloObra(o); g.position.set(M.m(o.x), 0, M.m(o.y));
    if (o.pared !== undefined && o.pared !== null) g.rotation.y = Math.atan2(-Math.sin(o.pared), Math.cos(o.pared));
    E.mundo.add(g); return g;
  });
  // puertas
  A.puertas = I.puertas.map((p) => {
    const g = new THREE.Group();
    const hoja = new THREE.Mesh(new THREE.BoxGeometry(M.m(p.w), 3, M.m(p.h)), new THREE.MeshLambertMaterial({ color: 0x7a4e2d, transparent: true }));
    hoja.position.y = 1.5; g.add(hoja);
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    luz.position.set(0, 2.2, 0); g.add(luz);
    g.position.set(M.m(p.x), 0, M.m(p.y)); E.mundo.add(g);
    // puertas que dan a la calle: cartel verde de SALIDA (se ve aunque esté abierta)
    const fuera = Math.abs(p.y - Lm.y0) < 5 || Math.abs(p.y - Lm.y1) < 5 || Math.abs(p.x - Lm.x1) < 5;
    if (fuera) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaCartel('SALIDA', '#1f9d55') })); sp.scale.set(1.1, 0.38, 1); sp.position.set(M.m(p.x), 3.25, M.m(p.y)); E.mundo.add(sp); }
    return g;
  });
  // cámaras de vigilancia (las de fuera, en un poste)
  A.camaras = I.camaras.map((c) => {
    const g = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.25), new THREE.MeshLambertMaterial({ color: 0xeeeeee }));
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    led.position.set(0.26, 0.05, 0); g.add(cuerpo, led);
    const alto = c.fuera ? 3.0 : 3.3;
    g.position.set(M.m(c.x), alto, M.m(c.y)); g.rotation.y = -c.a; g.rotation.z = -0.4;
    E.mundo.add(g);
    if (c.fuera) { const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3, 8), new THREE.MeshLambertMaterial({ color: 0x444a55 })); poste.position.set(M.m(c.x), 1.5, M.m(c.y)); E.mundo.add(poste); }
    return { g, led, rota: false };
  });
}

// Cartel con texto (SALIDA…)
const carteles = new Map();
function texturaCartel(txt, fondo) {
  const k = txt + fondo;
  if (carteles.has(k)) return carteles.get(k);
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = fondo; c.fillRect(0, 0, 192, 64); c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.strokeRect(4, 4, 184, 56);
  c.fillStyle = '#ffffff'; c.font = 'bold 30px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${txt === 'SALIDA' ? '🏃' : '🛡️'} ${txt}`, 96, 34); if (txt.length > 8) { c.clearRect(8, 8, 176, 48); c.fillStyle = fondo; c.fillRect(8, 8, 176, 48); c.fillStyle = '#ffffff'; c.font = 'bold 22px "Trebuchet MS", sans-serif'; c.fillText(`🛡️ ${txt}`, 96, 34); }
  const t = new THREE.CanvasTexture(cv); carteles.set(k, t); return t;
}

// ------------------------------------------------------------
//  Obras de arte: fotos del grupo (public/museo/)
// ------------------------------------------------------------
const cargador = new THREE.TextureLoader();
const texturas = new Map();
function foto(img) {
  if (!texturas.has(img)) {
    const t = cargador.load(`museo/${img}`);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    texturas.set(img, t);
  }
  return texturas.get(img);
}

// "$" pintado en el saco del botín
let texDolar = null;
function texturaDolar() {
  if (texDolar) return texDolar;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'); c.font = 'bold 52px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 6; c.strokeStyle = '#3e2723'; c.strokeText('$', 32, 34); c.fillStyle = '#fff3c4'; c.fillText('$', 32, 34);
  texDolar = new THREE.CanvasTexture(cv); return texDolar;
}

// Suelo de parqué (tablas de madera) que se repite
let texParquet = null;
function texturaParquet(ancho, largo) {
  if (!texParquet) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const c = cv.getContext('2d');
    const az = (k) => { const x = Math.sin(k * 127.1) * 43758.5; return x - Math.floor(x); };
    for (let f = 0; f < 8; f++) for (let k = 0; k < 4; k++) {
      const off = (f % 2) * 64, x = k * 128 + off, y = f * 64;
      const l = 110 + az(f * 9 + k) * 30;
      c.fillStyle = `rgb(${l + 40},${l - 5},${l - 50})`; c.fillRect(x, y, 128, 64); c.fillRect(x - 512, y, 128, 64);
      c.strokeStyle = 'rgba(60,30,10,0.18)'; for (let v = 0; v < 6; v++) { c.beginPath(); c.moveTo(x, y + 8 + v * 9 + az(v + f) * 4); c.bezierCurveTo(x + 40, y + 4 + v * 9, x + 80, y + 14 + v * 9, x + 128, y + 8 + v * 9); c.stroke(); }
    }
    c.strokeStyle = 'rgba(40,20,5,0.55)'; c.lineWidth = 2;
    for (let f = 0; f <= 8; f++) { c.beginPath(); c.moveTo(0, f * 64); c.lineTo(512, f * 64); c.stroke(); }
    for (let f = 0; f < 8; f++) for (let k = 0; k <= 4; k++) { const x = k * 128 + (f % 2) * 64; c.beginPath(); c.moveTo(x % 512, f * 64); c.lineTo(x % 512, f * 64 + 64); c.stroke(); }
    texParquet = new THREE.CanvasTexture(cv);
    texParquet.wrapS = texParquet.wrapT = THREE.RepeatWrapping; texParquet.colorSpace = THREE.SRGBColorSpace; texParquet.anisotropy = 4;
  }
  const t = texParquet.clone(); t.needsUpdate = true; t.repeat.set(ancho / 4, largo / 4);
  return t;
}

function modeloPlanta() {
  const g = new THREE.Group();
  const maceta = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.5, 12), new THREE.MeshLambertMaterial({ color: 0x8d4b2a }));
  maceta.position.y = 0.25; g.add(maceta);
  const hoja = new THREE.MeshLambertMaterial({ color: 0x2d6a4f });
  for (let k = 0; k < 7; k++) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 6), hoja);
    const a = k * 0.9;
    h.position.set(Math.cos(a) * 0.15, 0.85, Math.sin(a) * 0.15); h.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5); g.add(h);
  }
  return M.fusionar(g);
}

// El T-rex de la pandilla (con el gorro amarillo de Millergo)
function modeloDino() {
  const g = new THREE.Group(), cuerpo = new THREE.Group();
  const hueso = new THREE.MeshLambertMaterial({ color: 0xd9cfb8 }), negro = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const pieza = (geo, x, y, z = 0, rz = 0, mat = hueso, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.z = rz; o.scale.set(sx, sy, sz); cuerpo.add(o); return o; };
  pieza(new THREE.SphereGeometry(1, 18, 12), 0, 2.0, 0, -0.25, hueso, 1.3, 0.75, 0.6);
  pieza(new THREE.CapsuleGeometry(0.3, 0.6, 4, 10), 0.95, 2.55, 0, -0.9);
  pieza(new THREE.BoxGeometry(0.95, 0.45, 0.48), 1.5, 2.98);
  pieza(new THREE.BoxGeometry(0.8, 0.14, 0.42), 1.48, 2.66, 0, 0.18);
  for (let k = 0; k < 6; k++) for (const sz of [-1, 1]) pieza(new THREE.ConeGeometry(0.035, 0.12, 5), 1.15 + k * 0.12, 2.72, sz * 0.2, Math.PI, new THREE.MeshLambertMaterial({ color: 0xffffff }));
  for (const sz of [-1, 1]) pieza(new THREE.SphereGeometry(0.06, 8, 6), 1.62, 3.08, sz * 0.24, 0, negro);
  pieza(new THREE.ConeGeometry(0.45, 2.3, 12), -1.75, 1.75, 0, Math.PI / 2 + 0.18);
  for (const sz of [-1, 1]) {
    pieza(new THREE.CapsuleGeometry(0.3, 0.7, 4, 8), -0.1, 1.4, sz * 0.38, 0.4);
    pieza(new THREE.CapsuleGeometry(0.16, 0.75, 4, 8), 0.05, 0.62, sz * 0.38, -0.3);
    pieza(new THREE.BoxGeometry(0.55, 0.12, 0.28), 0.28, 0.08, sz * 0.38);
    pieza(new THREE.CapsuleGeometry(0.06, 0.3, 3, 6), 0.78, 1.95, sz * 0.3, -1.2);
  }
  // el gorro amarillo
  pieza(new THREE.CylinderGeometry(0.2, 0.27, 0.55, 14), 1.42, 3.45, 0, 0.15, new THREE.MeshLambertMaterial({ color: 0xd4a017 }));
  cuerpo.scale.setScalar(0.82); cuerpo.position.y = 0.3;
  g.add(cuerpo);
  const base = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 2), new THREE.MeshLambertMaterial({ color: 0xeeeeee })); base.position.y = 0.15; g.add(base);
  const tex = placa({ nombre: 'Rex, el dinosaurio de la pandilla', valor: 0 }, 'No se vende');
  for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: tex })); p.position.set(0, 0.2, sz * 1.01); p.rotation.y = sz > 0 ? 0 : Math.PI; g.add(p); }
  return M.fusionar(g);
}

// Placa con el nombre y el precio (debajo de cada obra)
function placa(o, abajo = null) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
  const c = cv.getContext('2d');
  c.fillStyle = o.estrella ? '#e63946' : '#c9a227'; c.fillRect(0, 0, 256, 96);
  c.fillStyle = '#1b1b2f'; c.fillRect(6, 6, 244, 84);
  c.fillStyle = '#f1e3c8'; c.textAlign = 'center';
  c.font = 'bold 19px Georgia, serif';
  const palabras = o.nombre.split(' '); let l1 = '', l2 = '';
  for (const p of palabras) { if ((l1 + ' ' + p).length < 24 && !l2) l1 = (l1 + ' ' + p).trim(); else l2 = (l2 + ' ' + p).trim(); }
  c.fillText(l1, 128, 32); c.fillText(l2, 128, 56);
  c.fillStyle = '#ffd23f'; c.font = 'bold 18px Georgia, serif';
  c.fillText(abajo || `${o.estrella ? '★ ' : ''}${o.valor.toLocaleString('es-ES')} €${o.estrella ? ' ★' : ''}`, 128, 82);
  return new THREE.CanvasTexture(cv);
}

export function modeloObra(o) {
  if (o.modelo) return botin(o);
  const g = new THREE.Group();
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const marmol = L(0xf1f1f1);
  const enPared = o.pared !== undefined && o.pared !== null;
  // ---------------- cuadros ----------------
  if (o.tipo === 'cuadro') {
    // tamaño del lienzo según la forma de la foto (los de pared, más grandes)
    const ar = o.ar || 0.8, k = enPared ? 1.3 : 1;
    const ch = (ar < 0.92 ? 1.25 : 1.15 / ar) * k, cw = ch * ar, yc = enPared ? 1.8 : 1.6;
    const oro = new THREE.MeshLambertMaterial({ color: o.estrella ? 0xe63946 : 0xd4a017, emissive: o.estrella ? 0x400000 : 0x2a1c00 });
    const mat = o.img ? new THREE.MeshBasicMaterial({ map: foto(o.img) }) : new THREE.MeshBasicMaterial({ color: 0x6b5b3e });
    const marco = new THREE.Group();
    const grosorX = enPared ? 0.08 : 0.1;
    // marco dorado con listones (más bonito que una caja)
    for (const [w, h, y, z] of [[cw + 0.3, 0.15, ch / 2 + 0.075, 0], [cw + 0.3, 0.15, -ch / 2 - 0.075, 0], [0.15, ch, 0, cw / 2 + 0.075], [0.15, ch, 0, -cw / 2 - 0.075]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(grosorX + 0.04, h, w === 0.15 ? 0.15 : w), oro);
      l.position.set(enPared ? grosorX / 2 : 0, y, z); marco.add(l);
    }
    const fondo = new THREE.Mesh(new THREE.BoxGeometry(grosorX, ch + 0.02, cw + 0.02), L(0x5a3d10)); fondo.position.x = enPared ? grosorX / 2 - 0.01 : 0; marco.add(fondo);
    for (const s of (enPared ? [1] : [-1, 1])) {
      const lienzo = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), mat);
      lienzo.position.set(enPared ? grosorX + 0.005 : s * 0.056, 0, 0); lienzo.rotation.y = s * Math.PI / 2; marco.add(lienzo);
    }
    marco.position.y = yc; g.add(marco);
    if (enPared) {
      // lámpara de latón encima del cuadro, con su haz de luz
      const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), L(0xb08d57)); brazo.rotation.z = Math.PI / 2; brazo.position.set(0.17, yc + ch / 2 + 0.3, 0); g.add(brazo);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, Math.min(0.9, cw * 0.7), 10), L(0xb08d57)); lamp.rotation.x = Math.PI / 2; lamp.position.set(0.34, yc + ch / 2 + 0.28, 0); g.add(lamp);
      const haz = new THREE.Mesh(new THREE.PlaneGeometry(cw + 0.2, ch * 0.9), new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0.07, depthWrite: false }));
      haz.position.set(grosorX + 0.02, yc + ch * 0.05, 0); haz.rotation.y = Math.PI / 2; g.add(haz);
    } else {
      // caballete de madera de tres patas
      const madera = L(0x7a4e2d);
      for (const [x, z, rx, rz] of [[0.18, 0.32, 0.12, -0.08], [0.18, -0.32, -0.12, -0.08], [-0.32, 0, 0, 0.22]]) {
        const pata = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.06), madera);
        pata.position.set(x * 0.5, 1.02, z * 0.85); pata.rotation.set(rx, 0, rz); g.add(pata);
      }
      const repisa = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, cw + 0.3), madera); repisa.position.set(0.02, yc - ch / 2 - 0.18, 0); g.add(repisa);
      const foco = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
      foco.position.set(0, 3.1, 0); g.add(foco);
    }
  // ---------------- estatuas (recorte con volumen, en peana giratoria) ----------------
  } else if (o.tipo === 'estatua') {
    const bronce = o.mat === 'bronce';
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.8), marmol); base.position.y = 0.375; g.add(base);
    const zocalo = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.92), L(0xd0d0d0)); zocalo.position.y = 0.05; g.add(zocalo);
    const gira = new THREE.Group(); gira.position.y = 0.75; g.add(gira);
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24), bronce ? L(0x6b4a1f) : L(0xdadada)); disco.position.y = 0.04; gira.add(disco);
    const ar = o.ar || 0.6, alto = Math.min(1.8, 1.15 / ar), ancho = alto * ar;
    const tex = o.img ? foto(o.img) : null;
    const CAPAS = 6, GROSOR = 0.2;
    for (let k = 0; k < CAPAS; k++) {
      const f = k / (CAPAS - 1), borde = k === 0 || k === CAPAS - 1;
      const sombra = borde ? 0xffffff : bronce ? 0x8a6a40 : 0xb8b8b8;
      const capa = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map: tex, color: sombra, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide }));
      capa.position.set(0, 0.08 + alto / 2, (f - 0.5) * GROSOR);
      gira.add(capa);
    }
    M.fusionar(gira, [disco]);
    g.userData.gira = gira;
  // ---------------- joyas ----------------
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.6), L(0x333344)); base.position.y = 0.5; g.add(base);
    const vidrio = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshLambertMaterial({ color: 0xaaddff, transparent: true, opacity: 0.3 })); vidrio.position.y = 1.3; g.add(vidrio);
    const oro = new THREE.MeshLambertMaterial({ color: 0xffc300, emissive: 0x332200 });
    let joya;
    if (o.id === 'diamante') joya = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshLambertMaterial({ color: 0x7df9ff, emissive: 0x114455 }));
    else if (o.id === 'corona') joya = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12), oro);
    else if (o.id === 'huevo') { joya = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), oro); joya.scale.y = 1.35; }
    else joya = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe0fbfc, transparent: true, opacity: 0.85 }));
    joya.position.y = 1.25; g.add(joya);
    g.userData.joya = joya;
  }
  // placa con el nombre y el precio
  if (o.nombre) {
    const tex = placa(o);
    if (enPared) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshBasicMaterial({ map: tex }));
      p.position.set(0.02, 0.95, 0); p.rotation.y = Math.PI / 2; g.add(p);
    } else {
      const y = o.tipo === 'estatua' ? 0.4 : o.tipo === 'cuadro' ? 0.55 : 0.62;
      const r = o.tipo === 'estatua' ? 0.405 : 0.32;
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshBasicMaterial({ map: tex }));
        p.position.set(s * r, y, 0); p.rotation.y = s * Math.PI / 2; g.add(p);
      }
    }
  }
  // OBRA ESTRELLA: aro rojo en el suelo y estrella flotando encima
  if (o.estrella) {
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    aro.rotation.x = -Math.PI / 2; aro.position.set(enPared ? 0.9 : 0, 0.03, 0); g.add(aro);
    const forma = new THREE.Shape();
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.09 : 0.22, a = -Math.PI / 2 + k * Math.PI / 5; forma[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const est = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    est.position.set(enPared ? 0.5 : 0, 3.25, 0); g.add(est);
    g.userData.estrella = { aro, est };
  }
  // cordón de terciopelo alrededor (postes dorados); en la pared, por delante
  const poste = new THREE.CylinderGeometry(0.035, 0.05, 0.9, 8), dorado = new THREE.MeshLambertMaterial({ color: 0xd4a017 });
  const terciopelo = new THREE.MeshLambertMaterial({ color: 0x9b2226 });
  const puntos = enPared ? [[0.75, 0.9], [0.75, -0.9]] : [[0.85, 0.85], [0.85, -0.85], [-0.85, -0.85], [-0.85, 0.85]];
  for (const [x, z] of puntos) { const ps = new THREE.Mesh(poste, dorado); ps.position.set(x, 0.45, z); g.add(ps); }
  const tramos = enPared ? [[0, 1]] : [[0, 1], [2, 3], [3, 0]];   // un lado abierto (por ahí se roba)
  for (const [i1, i2] of tramos) {
    const [x1, z1] = puntos[i1], [x2, z2] = puntos[i2];
    const cuerda = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(x2 - x1, z2 - z1), 6), terciopelo);
    cuerda.position.set((x1 + x2) / 2, 0.75, (z1 + z2) / 2);
    cuerda.rotation.set(x1 === x2 ? Math.PI / 2 : 0, 0, x1 === x2 ? 0 : Math.PI / 2);
    g.add(cuerda);
  }
  const u = g.userData;
  return M.fusionar(g, [u.gira, u.joya, u.estrella?.aro, u.estrella?.est].filter(Boolean));
}

// ============================================================
//  Estado y predicción
// ============================================================
export function alEstado(vista, foto) {
  if (foto.f !== 'plan' && vista.atr?.capaPlan) { vista.atr.capaPlan.remove(); vista.atr.capaPlan = null; }
  const A = vista.atr;
  A.foto = foto;
  const yo = foto.j.find((q) => q.id === vista.miId);
  if (!yo) return;
  if (A.primera || yo.rol !== A.rolAnterior) {
    A.primera = false; A.rolAnterior = yo.rol;
    const en = (vista.init.entradas || [{ x: 520, y: 500 }, { x: 520, y: 1300 }])[yo.y < vista.init.mapa.alto / 2 ? 0 : 1];
    A.mira.giro = yo.rol === 'p' ? Math.PI * 0.75 : Math.atan2(en.y - yo.y, en.x - yo.x); A.mira.incl = 0;
    vista.extraEntrada = { r: A.mira.giro, p: 0 }; vista.enviarEntradaAhora?.();
  }
  // los ladrones chocan con las puertas cerradas (los policías tienen llave)
  vista.extrasChoque = yo.rol === 'l' ? vista.init.puertas.filter((p, i) => foto.pu[i]) : (vista.init.zona ? [vista.init.zona] : []);
}

export function antesDePredecir(vista, p, entrada) {
  const A = vista.atr;
  const r = girarEntrada(entrada, A.mira.giro);
  entrada.x = r.x; entrada.y = r.y; entrada.a = false; entrada.b = false; entrada.c = false;
  const yo = A.foto && A.foto.j.find((q) => q.id === vista.miId);
  if (yo) p.mult = yo.mul;
}

export function ocultarMandos(vista) {
  const f = vista.atr.foto;
  return !f || f.f !== 'juego';
}

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const A = vista.atr, E = A.E, f = A.foto, I = vista.init;
  if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000;
  const datos = new Map(f.j.map((q) => [q.id, q]));
  const yoD = datos.get(vista.miId);
  const yo = estado.jugadores.find((q) => q.id === vista.miId);
  const soyPoli = yoD && yoD.rol === 'p';

  if (yo) M.ponerCamara(E, yo.x, yo.y, A.mira.giro, A.mira.incl);
  const armaQuiero = soyPoli ? 'taser' : null;
  if (armaQuiero !== A.arma) { A.arma = armaQuiero; M.ponerArmaMano(E, armaQuiero); }
  E.mano.visible = !!soyPoli && !(yoD && yoD.tb);
  M.animarMano(E, dt, yo && Math.hypot(yo.vx, yo.vy) > 60);

  // ---------- jugadores ----------
  const vistos = new Set();
  for (const p of estado.jugadores) {
    if (p.id === vista.miId) continue;
    const d = datos.get(p.id);
    if (!d) continue;
    vistos.add(p.id);
    // ¿cómo lo veo? (un ladrón disfrazado parece policía a los policías)
    const pareceP = d.rol === 'p' || (soyPoli && d.di);
    const clave = `${p.id}:${pareceP ? 'p' : 'l'}`;
    let g = A.modelos.get(p.id);
    if (!g || g.userData.clave !== clave) {
      if (g) E.mundo.remove(g);
      const info = vista.jugadoresSala.get(p.id) || { color: '#ccc', nombre: '?' };
      const disfrazado = pareceP && d.rol !== 'p';
      g = M.crearPersonaje(pareceP ? AZUL_POLI : info.color, disfrazado ? 'Policía' : info.nombre, pareceP ? '#8fb8ff' : '#ffffff', disfrazado ? null : info.quien);
      M.vestir(g, pareceP ? 'policia' : 'ladron', { acento: info.color });
      g.userData.clave = clave;
      E.mundo.add(g); A.modelos.set(p.id, g);
    }
    g.visible = !d.m;
    g.position.set(M.m(p.x), 0, M.m(p.y));
    let a = A.giros.get(p.id) ?? d.r;
    let dif = d.r - a; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
    a += dif * Math.min(1, dt * 15); A.giros.set(p.id, a);
    g.rotation.y = -a;
    M.animarPersonaje(g, Math.hypot(p.vx, p.vy) / 40, dt);
    // botín a la espalda
    const u = g.userData;
    if (u.botin !== d.ll.length) {
      u.extra.clear(); u.botin = d.ll.length;
      if (d.ll.length) {
        const r = 0.25 + d.ll.length * 0.06;
        const saco = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshLambertMaterial({ color: 0x8d6e63 })); saco.position.set(-0.5, 1.1, 0); u.extra.add(saco);
        const nudo = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 8), new THREE.MeshLambertMaterial({ color: 0x6d4c41 })); nudo.position.set(-0.5, 1.1 + r + 0.05, 0); u.extra.add(nudo);
        const dolar = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDolar(), depthWrite: false })); dolar.scale.setScalar(r * 1.1); dolar.position.set(-0.5 - r * 0.95, 1.1, 0); u.extra.add(dolar);
      }
    }
    // revelado por la alarma: los policías lo ven a través de las paredes
    const atraves = soyPoli && d.rol === 'l' && (d.rv || (yoD.tb && d.en));
    g.traverse((o) => { if (o.material && !o.isSprite) { o.material.depthTest = !atraves; o.material.transparent = atraves; o.material.opacity = atraves ? 0.75 : 1; } });
    u.mat.emissive?.setHex(atraves ? 0x660000 : 0x000000);
  }
  for (const [id, g] of A.modelos) if (!vistos.has(id)) { E.mundo.remove(g); A.modelos.delete(id); }

  // ---------- obras ----------
  A.obras.forEach((g, i) => {
    const [est, x, y] = f.ob[i];
    g.visible = est === 0 || est === 2;
    if (est === 2) { g.position.set(M.m(x), 0, M.m(y)); g.scale.setScalar(0.6); g.rotation.z = 0; }
    else { g.position.set(M.m(I.obras[i].x), 0, M.m(I.obras[i].y)); g.scale.setScalar(1); }
    if (g.userData.joya) g.userData.joya.rotation.y = t * 1.5;
    if (g.userData.gira) g.userData.gira.rotation.y = t * 0.45 + i;
    const es = g.userData.estrella;
    if (es) { es.est.rotation.y = t * 2; es.est.position.y = 3.25 + Math.sin(t * 3) * 0.08; es.aro.material.opacity = 0.45 + Math.sin(t * 6) * 0.3; es.aro.visible = est === 0; }
  });
  // ---------- cámaras (rotas: LED apagado, cabeza caída y chispas) ----------
  (A.camaras || []).forEach((c, i) => {
    const rota = !!(f.cr && f.cr[i]);
    if (rota !== c.rota) { c.rota = rota; c.led.material.color.setHex(rota ? 0x222222 : 0xff0000); c.g.rotation.z = rota ? -1.1 : -0.4; }
    else if (!rota) c.led.visible = Math.sin(t * 4 + i) > -0.6;
    if (rota && Math.random() < dt * 1.5) M.chispas(E, I.camaras[i].x, I.camaras[i].y, 0xffe066, 4, 3.0);
  });
  // ---------- puertas ----------
  A.puertas.forEach((g, i) => { g.visible = !!f.pu[i]; if (g.visible && soyPoli) g.children[0].material.opacity = 0.6; });
  // ---------- humo ----------
  const humos = new Set();
  for (const [x, y, vida] of f.hm) {
    const clave = `${Math.round(x)},${Math.round(y)}`;
    humos.add(clave);
    let o = A.humos.get(clave);
    if (!o) { o = new THREE.Mesh(new THREE.SphereGeometry(M.m(170), 14, 10), new THREE.MeshLambertMaterial({ color: 0xbfc4cc, transparent: true, opacity: 0.9 })); o.position.set(M.m(x), 1.2, M.m(y)); E.mundo.add(o); A.humos.set(clave, o); }
    o.material.opacity = Math.min(0.92, vida / 2);
    o.rotation.y = t * 0.2;
  }
  for (const [k, o] of A.humos) if (!humos.has(k)) { E.mundo.remove(o); A.humos.delete(k); }

  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, yoD, yo, W, H, dt, t);
  return true;
}

// ------------------------------------------------------------
//  HUD 2D
// ------------------------------------------------------------
function hudPantalla(ctx, vista, f, yoD, yo, W, H, dt, t) {
  const A = vista.atr, I = vista.init, base = Math.min(W, H);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  if (!yoD) return;
  const soyPoli = yoD.rol === 'p';
  // tablet de cámaras: mapa grande con lo que ven las cámaras
  if (f.f === 'plan') { plano(ctx, vista, f, yoD, W, H, t); return; }
  if (soyPoli && yoD.tb) { tablet(ctx, vista, f, yo, W, H, t); }
  else {
    if (soyPoli) M.mirilla(ctx, W, H, yoD.ct > 0 ? '#888' : '#ffd23f', 6);
    else { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(W / 2, H / 2, 3, 0, 7); ctx.fill(); }
    minimapa(ctx, vista, f, yoD, yo, W, H, t);
  }
  // rol
  M.rotulo(ctx, soyPoli ? '👮 POLICÍA' : '🦹 LADRÓN', W - 12, 70, 15, soyPoli ? '#8fb8ff' : '#ffd23f', 1, 'right');
  M.rotulo(ctx, `💰 ${euros(f.din[vista.miId] || 0)}`, W - 12, 90, 14, '#80ed99', 1, 'right');
  if (!soyPoli) {
    // lo que llevo
    yoD.ll.forEach((id, k) => { const o = I.obras.find((q) => q.id === id); if (o) M.rotulo(ctx, `🎒 ${o.nombre} · ${euros(o.valor)}`, W / 2, H - 22 - k * 18, 12, '#ffffff', 0.95); });
    if (yoD.ll.length) M.rotulo(ctx, `Lleva el botín a la furgoneta (${yoD.ll.length}/${I.maxObras})`, W / 2, H - 22 - yoD.ll.length * 18, 12, '#ffd23f');
    // ¿qué tengo delante?
    if (yo) {
      const k = f.ob.findIndex(([est, x, y], i) => { const pa = I.obras[i].pared; if (est === 0 && pa !== undefined && pa !== null && (yo.x - x) * Math.cos(pa) + (yo.y - y) * Math.sin(pa) < 0) return false; return (est === 0 || est === 2) && Math.hypot(x - yo.x, y - yo.y) < 110; });
      if (k >= 0 && yoD.ll.length < I.maxObras) { const o = I.obras[k]; M.rotulo(ctx, `Pulsa COGER: ${o.estrella ? '★ ' : ''}${o.nombre} (${euros(o.valor)})${o.estrella ? ' 🚨 ¡OBRA ESTRELLA!' : o.tipo === 'joya' ? ' ⚠️ ¡alarma!' : o.tipo === 'estatua' ? ' (pesa)' : ''}`, W / 2, H * 0.62, 14, '#ffffff'); }
      else if (I.puertas.some((p, i) => f.pu[i] && Math.hypot(p.x - yo.x, p.y - yo.y) < 130)) M.rotulo(ctx, 'Mantén ABRIR para forzar la cerradura', W / 2, H * 0.62, 14, '#ffffff');
      else if (I.camaras.some((c, i) => !(f.cr && f.cr[i]) && Math.hypot(c.x - yo.x, c.y - yo.y) < 140)) M.rotulo(ctx, '📷 Mantén el botón para ROMPER la cámara', W / 2, H * 0.62, 14, '#ffffff');
    }
    if (yoD.fz > 0) M.barra(ctx, W / 2 - 80, H * 0.66, 160, 12, yoD.fz, '#ffd23f');
    if (yoD.di) M.rotulo(ctx, '🥸 Disfrazado de policía', W / 2, H * 0.2, 15, '#8fb8ff');
    if (yoD.rv) M.rotulo(ctx, '🚨 ¡La policía sabe dónde estás!', W / 2, H * 0.25, 16, '#ff4d6d', 0.7 + Math.sin(t * 8) * 0.3);
    if (yoD.en) M.rotulo(ctx, '📷 Te está viendo una cámara', W / 2, H * 0.3, 13, '#ff8080');
  }
  if (soyPoli && yoD.rp > 0) { M.rotulo(ctx, '🔧 Arreglando la cámara…', W / 2, H * 0.6, 14, '#80ed99'); M.barra(ctx, W / 2 - 80, H * 0.64, 160, 12, yoD.rp, '#80ed99'); }
  // aturdido
  if (yoD.m) { ctx.fillStyle = 'rgba(255,240,120,0.35)'; ctx.fillRect(0, 0, W, H); M.rotulo(ctx, '⚡ ¡TASER! Vuelves a la furgoneta…', W / 2, H * 0.4, base * 0.06, '#ffd23f'); }
  // fases
  if (f.f === 'cuenta') {
    ctx.fillStyle = 'rgba(10,10,30,0.55)'; ctx.fillRect(0, H * 0.22, W, H * 0.4);
    M.rotulo(ctx, `Ronda ${f.rn}/${I.totalRondas}`, W / 2, H * 0.3, base * 0.05, '#ffd23f');
    M.rotulo(ctx, soyPoli ? '👮 Eres POLICÍA: caza a los ladrones con el taser' : '🦹 Eres LADRÓN: roba lo que puedas y llévalo a la furgoneta', W / 2, H * 0.42, base * 0.045);
    M.rotulo(ctx, String(Math.max(1, Math.ceil(4 - f.tf))), W / 2, H * 0.54, base * 0.08);
  }
  if (f.f === 'finRonda' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,10,30,0.8)'; ctx.fillRect(W * 0.2, H * 0.12, W * 0.6, H * 0.76);
    M.rotulo(ctx, f.f === 'fin' ? '🏆 Botín final' : `Fin de la ronda ${f.rn}`, W / 2, H * 0.2, base * 0.055, '#ffd23f');
    Object.entries(f.din).sort((a, b) => b[1] - a[1]).forEach(([id, d], i) => M.rotulo(ctx, `${i + 1}º ${nombre(id)} · ${euros(d)}`, W / 2, H * 0.3 + i * base * 0.065, base * 0.042, id === vista.miId ? '#ffd23f' : '#ffffff'));
  }
  A.avisos = A.avisos.filter((q) => (q.t += dt) < q.dur);
  A.avisos.slice(-3).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, Math.max(H * 0.14, 76) + i * 20, 14, q.color, Math.min(1, (q.dur - q.t) * 2)));
}

// la ruta de un ladrón: de la furgoneta a cada punto, numerados
function ruta(ctx, l, I, color, alfa, g) {
  if (!l.length) return; ctx.save(); ctx.globalAlpha = alfa; ctx.strokeStyle = color; ctx.lineWidth = g; ctx.lineJoin = ctx.lineCap = 'round'; ctx.setLineDash([g * 2.2, g * 1.9]); ctx.beginPath(); ctx.moveTo(I.furgo.x, I.furgo.y); for (const [x, y] of l) ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
  l.forEach(([x, y], k) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, g * 2.4, 0, 7); ctx.fill(); ctx.fillStyle = '#1b1b2f'; ctx.font = `bold ${g * 3}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(k + 1), x, y + 3); }); ctx.restore();
}
// EL PLAN: el plano del sitio, antes de empezar. Se toca para marcar
function plano(ctx, vista, f, yoD, W, H, t) {
  const A = vista.atr, I = vista.init, map = I.mapa, poli = yoD.rol === 'p', alto = H * 0.7, k = Math.min(alto / map.alto, W * 0.94 / map.ancho), an = map.ancho * k, al = map.alto * k, x0 = (W - an) / 2, y0 = H * 0.17; A.plano = { x0, y0, k };
  ctx.fillStyle = 'rgba(8,20,46,0.96)'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(x0, y0); ctx.scale(k, k); ctx.fillStyle = '#12356b'; ctx.fillRect(0, 0, map.ancho, map.alto); ctx.strokeStyle = 'rgba(150,190,255,0.16)'; ctx.lineWidth = 4; for (let x = 0; x < map.ancho; x += 200) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, map.alto); ctx.stroke(); } for (let y = 0; y < map.alto; y += 200) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(map.ancho, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,210,63,0.3)'; ctx.fillRect(I.zona.x - I.zona.w / 2, I.zona.y - I.zona.h / 2, I.zona.w, I.zona.h); for (const r of map.cajas) { ctx.fillStyle = r.t === 'museo' ? '#dbe8ff' : 'rgba(170,200,255,0.4)'; ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); }
  I.puertas.forEach((p, i) => { ctx.fillStyle = f.pu[i] ? '#ff9f4a' : '#7dffb0'; ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); }); ctx.font = '150px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🚐', I.furgo.x, I.furgo.y); ctx.fillText('👮', I.seguridad.x, I.seguridad.y);
  for (const c of I.camaras) { ctx.fillStyle = 'rgba(255,90,110,0.13)'; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.arc(c.x, c.y, c.rango * 0.7, c.a - c.abre, c.a + c.abre); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff5a6e'; ctx.beginPath(); ctx.arc(c.x, c.y, 34, 0, 7); ctx.fill(); }
  for (const o of I.obras) { const r = o.estrella ? 78 : o.tipo === 'cuadro' ? 34 : 54; ctx.fillStyle = o.estrella ? '#ff3b3b' : o.tipo === 'joya' ? '#7df9ff' : o.tipo === 'estatua' ? '#ffffff' : '#ffd23f'; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 7); ctx.fill(); if (o.estrella || o.tipo === 'joya') { ctx.font = '84px sans-serif'; ctx.fillText(o.estrella ? '⭐' : '💎', o.x, o.y + 6); } }
  if (poli) for (const [x, y] of f.se || []) { ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 20; ctx.beginPath(); ctx.arc(x, y, 95 + Math.sin(t * 5) * 12, 0, 7); ctx.stroke(); ctx.font = '100px sans-serif'; ctx.fillText('🔴', x, y + 6); }
  else for (const [id, l] of f.ru || []) ruta(ctx, l, I, vista.jugadoresSala.get(id)?.color || '#fff', id === vista.miId ? 1 : 0.5, 24);
  ctx.restore();
  M.rotulo(ctx, `${nombreGolpe(I.golpe)} · El plan`, W / 2, H * 0.055, Math.min(24, H * 0.062), '#ffd23f'); M.rotulo(ctx, poli ? '👮 Toca el plano para esconder un SENSOR: quien lo cruce saldrá en el mapa' : '🦹 Toca el plano para marcar tu ruta (6 puntos). Tu equipo también la ve', W / 2, H * 0.122, Math.min(15, H * 0.042), '#ffffff');
  M.rotulo(ctx, poli ? '🔴 cámaras · ⭐ lo más valioso' : '💎 salta la alarma · ⚪ pesa · 🟡 ligero · ⭐ vale el triple · 🟧 puerta cerrada', W / 2, H * 0.965, Math.min(13, H * 0.036), '#bcd2ff'); M.rotulo(ctx, `${f.tp ?? ''}`, W * 0.955, H * 0.62, H * 0.13, f.tp <= 5 ? '#ff6a7a' : '#ffffff');
  if (!A.capaPlan) {      // la capa que recoge los toques, con sus dos botones
    const d = document.createElement('div'); d.id = 'atraco-plan'; d.innerHTML = '<button data-q="borrar">Borrar</button><button data-q="listo" class="si">¡Listo!</button>'; document.getElementById('pantalla-juego').appendChild(d); A.capaPlan = d;
    d.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const b = e.target.closest('[data-q]'); if (b) { sonido.clic(); vista.enviarAccion(b.dataset.q === 'listo' ? { listo: 1 } : { borrar: 1 }); if (b.dataset.q === 'listo') b.textContent = 'Esperando…'; return; } const P = A.plano; vista.enviarAccion({ p: [(e.clientX - P.x0) / P.k, (e.clientY - P.y0) / P.k] }); sonido.toc(0.5); });
  }
}

function minimapa(ctx, vista, f, yoD, yo, W, H, t) {
  const A = vista.atr, I = vista.init, map = I.mapa;
  const grande = A.mapaGrande;
  const ancho = grande ? Math.min(W * 0.8, H * 0.8 * (map.ancho / map.alto)) : Math.min(230, W * 0.26);
  const k = ancho / map.ancho, alto = map.alto * k;
  const x0 = grande ? (W - ancho) / 2 : 10, y0 = grande ? (H - alto) / 2 : 34;
  const soyPoli = yoD.rol === 'p';
  ctx.save(); ctx.globalAlpha = 0.88;
  ctx.fillStyle = 'rgba(25,28,40,0.92)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, ancho + 8, alto + 8, 8); ctx.fill(); ctx.stroke();
  ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.fillStyle = '#9aa3b8'; for (const r of map.cajas) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  I.puertas.forEach((p, i) => { if (f.pu[i]) { ctx.fillStyle = '#c77d3a'; ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); } });
  ctx.fillStyle = '#ffd23f'; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(I.furgo.x, I.furgo.y, 220, 0, 7); ctx.fill();
  if (I.zona) { ctx.globalAlpha = 0.2; ctx.fillRect(I.zona.x - I.zona.w / 2, I.zona.y - I.zona.h / 2, I.zona.w, I.zona.h); }
  ctx.globalAlpha = 0.9;
  // la ruta que marqué en el plan (y mis sensores, si soy policía)
  if (f.ru && !soyPoli) for (const [id, l] of f.ru) { const mia = id === vista.miId; ruta(ctx, l, I, vista.jugadoresSala.get(id)?.color || '#fff', mia ? 0.95 : 0.35, 26); }
  if (f.se && soyPoli) for (const [x, y, on] of f.se) { ctx.strokeStyle = on ? '#7dffb0' : '#ff4d6d'; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(x, y, 95, 0, 7); ctx.stroke(); }
  // obras que quedan
  f.ob.forEach(([est, x, y], i) => { if (est === 0 || est === 2) { ctx.fillStyle = I.obras[i].tipo === 'joya' ? '#7df9ff' : I.obras[i].tipo === 'estatua' ? '#ffffff' : '#ffd23f'; ctx.beginPath(); ctx.arc(x, y, 45, 0, 7); ctx.fill(); } });
  // la obra estrella: en rojo y latiendo (también si alguien la lleva)
  const ie = I.obras.findIndex((o) => o.estrella);
  if (ie >= 0 && f.ob[ie][0] !== 3) {
    const [, x, y] = f.ob[ie], r = 95 + Math.sin(t * 6) * 25;
    ctx.fillStyle = '#ff2a2a'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 16;
    ctx.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, a = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (soyPoli) I.camaras.forEach((c, i) => { if (f.cr && f.cr[i]) { ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(c.x - 60, c.y - 60); ctx.lineTo(c.x + 60, c.y + 60); ctx.moveTo(c.x + 60, c.y - 60); ctx.lineTo(c.x - 60, c.y + 60); ctx.stroke(); } });
  const punto = (x, y, c, r = 60) => { ctx.fillStyle = c; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); };
  for (const q of f.j) {
    if (q.id === vista.miId || q.m) continue;
    if (soyPoli && q.rol === 'p') punto(q.x, q.y, '#8fb8ff');
    else if (soyPoli && q.rol === 'l' && q.rv) punto(q.x, q.y, Math.sin(t * 10) > 0 ? '#ff4d6d' : '#ffffff', 80);
    else if (!soyPoli && q.rol === 'l') punto(q.x, q.y, '#ffd23f');
  }
  if (yo) { const a = A.mira.giro; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(yo.x + Math.cos(a) * 110, yo.y + Math.sin(a) * 110); ctx.lineTo(yo.x + Math.cos(a + 2.5) * 70, yo.y + Math.sin(a + 2.5) * 70); ctx.lineTo(yo.x + Math.cos(a - 2.5) * 70, yo.y + Math.sin(a - 2.5) * 70); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  if (!grande) M.rotulo(ctx, 'tocar = ampliar', x0 + ancho / 2, y0 + alto + 12, 10, '#ffffff', 0.6);
}

// La tablet de las cámaras (policía)
function tablet(ctx, vista, f, yo, W, H, t) {
  const I = vista.init, map = I.mapa;
  const ancho = Math.min(W * 0.84, H * 0.84 * (map.ancho / map.alto)), k = ancho / map.ancho, alto = map.alto * k;
  const x0 = (W - ancho) / 2, y0 = (H - alto) / 2 + 10;
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect(x0 - 16, y0 - 26, ancho + 32, alto + 42, 16); ctx.fill();
  M.rotulo(ctx, '📷 CÁMARAS DE SEGURIDAD', W / 2, y0 - 12, 13, '#80ed99');
  ctx.save(); ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.fillStyle = '#0b2b1a'; ctx.fillRect(0, 0, map.ancho, map.alto);
  ctx.fillStyle = '#2f6b4a'; for (const r of map.cajas) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  I.camaras.forEach((c, i) => {
    const rota = f.cr && f.cr[i];
    if (!rota) { ctx.fillStyle = 'rgba(128,237,153,0.12)'; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.arc(c.x, c.y, c.rango, c.a - c.abre, c.a + c.abre); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = rota ? '#ff4d6d' : '#80ed99'; ctx.beginPath(); ctx.arc(c.x, c.y, rota ? 60 : 40, 0, 7); ctx.fill();
    if (rota) { ctx.fillStyle = '#ffffff'; ctx.font = 'bold 90px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✕', c.x, c.y + 4); }
  });
  for (const q of f.j) {
    if (q.rol === 'p') { ctx.fillStyle = '#8fb8ff'; ctx.beginPath(); ctx.arc(q.x, q.y, 55, 0, 7); ctx.fill(); continue; }
    if (f.vc.includes(q.id) || q.rv) { ctx.fillStyle = Math.sin(t * 10) > 0 ? '#ff4d6d' : '#ffffff'; ctx.beginPath(); ctx.arc(q.x, q.y, 80, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  M.rotulo(ctx, 'Pulsa CÁMARAS para salir', W / 2, y0 + alto + 8, 11, '#cccccc');
}

// ============================================================
//  Efectos
// ============================================================
function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.atr.avisos.push({ txt, color, t: 0, dur }); }

export function efecto(vista, e) {
  const A = vista.atr, E = A.E, f = A.foto, I = vista.init;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const yo = f && f.j.find((q) => q.id === vista.miId);
  const soyPoli = yo && yo.rol === 'p';
  const soyYo = e.id === vista.miId;
  switch (e.t) {
    case 'sensor': if (soyPoli) { aviso(vista, `🔴 ¡${nombre(e.id)} ha cruzado tu sensor!`, '#7dffb0', 3.5); sonido.pitido?.(); } else if (soyYo) { aviso(vista, '🔴 ¡Has cruzado un sensor! Saben dónde estás', '#ff6a7a', 3.5); sonido.toc?.(1); vibrar?.(80); } return true;
    case 'ronda':
      Object.assign(vista.init, e.museo);
      construir(vista); A.primera = true; A.rolAnterior = null; vista.pred = null;
      return true;
    case 'ya': {
      aviso(vista, soyPoli ? '¡A por ellos!' : '¡Que empiece el atraco!', '#ffd23f', 2); sonido.pitido?.();
      const est = I.obras.find((o) => o.estrella);
      if (soyPoli) aviso(vista, '🛡️ La zona amarilla de la furgoneta es de los ladrones: ahí no puedes entrar ni usar el taser', '#ffd23f', 4);
      if (est) aviso(vista, `★ Obra estrella: ${est.nombre} (vale el triple, está en rojo en el mapa)`, '#ff8080', 5);
      return true;
    }
    case 'coge': {
      const o = I.obras.find((q) => q.id === e.obra);
      if (soyYo && o) { aviso(vista, `🎒 ${o.nombre} (+${euros(o.valor)})`, '#80ed99', 2); sonido.caja?.(); }
      return true;
    }
    case 'alarmaJoya': {
      const o = I.obras.find((q) => q.id === e.obra);
      if (soyPoli) aviso(vista, `🚨 ¡Han robado ${o ? o.nombre : 'una joya'}!`, '#ff4d6d', 3);
      else if (soyYo) aviso(vista, '🚨 ¡Ha saltado la alarma de la vitrina! Huye', '#ff4d6d', 3);
      sonido.alarma?.(); return true;
    }
    case 'alarmaEstrella': {
      const o = I.obras.find((q) => q.id === e.obra);
      aviso(vista, soyYo ? '🚨 ¡Tienes la OBRA ESTRELLA! Todos saben dónde estás: corre a la furgoneta' : `🚨 ¡${nombre(e.id)} ha robado la OBRA ESTRELLA${o ? ` (${o.nombre})` : ''}!`, '#ff4d6d', 4);
      sonido.alarma?.(); setTimeout(() => sonido.alarma?.(), 450); vibrar(200);
      return true;
    }
    case 'vende': if (soyYo) { aviso(vista, `💰 ¡Vendido! +${euros(e.total)}`, '#80ed99', 2.5); sonido.gol?.(); vibrar(150); } else aviso(vista, `💰 ${nombre(e.id)} ha vendido ${euros(e.total)}`, '#ffd23f', 2); return true;
    case 'taser': {
      const x2 = e.x + Math.cos(e.a) * e.d, y2 = e.y + Math.sin(e.a) * e.d;
      M.trazadora(E, e.x + Math.cos(e.a) * 30, e.y + Math.sin(e.a) * 30, x2, y2, 0x7df9ff, soyYo ? 1.25 : 1.15, 1.1);
      M.chispas(E, x2, y2, 0x7df9ff, 6, 1.1);
      sonido.zap?.(); if (soyYo) M.retroceso(E, 0.8);
      return true;
    }
    case 'taseado':
      M.chispas(E, e.x, e.y, 0xffff66, 16, 1.2);
      if (soyYo) { vibrar(300); aviso(vista, `⚡ ${nombre(e.de)} te ha dado con el taser: ¡has perdido el botín!`, '#ff8080', 3); }
      if (e.de === vista.miId) aviso(vista, `⚡ ¡Has cazado a ${nombre(e.id)}!`, '#80ed99', 2);
      return true;
    case 'humo': M.chispas(E, e.x, e.y, 0xbbbbbb, 10, 1); sonido.fiu(0.6); return true;
    case 'disfraz': if (soyYo) aviso(vista, '🥸 Disfrazado 8 s: los policías te ven como uno de ellos', '#8fb8ff', 2.5); return true;
    case 'alarma': aviso(vista, soyPoli ? '🚨 ¡Alarma! Ves a todos los ladrones 4 s' : '🚨 ¡La policía ha activado la alarma!', '#ff4d6d', 3); sonido.alarma?.(); return true;
    case 'camara': if (soyPoli) aviso(vista, `📷 Cámara ${e.cam + 1}: ¡hay alguien!`, '#80ed99', 1.6); return true;
    case 'camaraRota':
      if (soyPoli) { aviso(vista, `📷 ¡Han roto la cámara ${e.cam + 1}! Ve a arreglarla (sale con ✕ en el mapa)`, '#ff8080', 3); sonido.alarma?.(); }
      else if (soyYo) aviso(vista, '📷 ¡Cámara rota! La policía no ve esta zona hasta que la arregle', '#ffd23f', 2.5);
      sonido.crack?.(); return true;
    case 'camaraArreglada':
      if (soyPoli) aviso(vista, `🔧 ${e.id === vista.miId ? 'Has arreglado' : `${nombre(e.id)} ha arreglado`} la cámara ${e.cam + 1}`, '#80ed99', 2);
      return true;
    case 'puertaForzada': if (soyYo) aviso(vista, '🔓 ¡Puerta abierta!', '#ffd23f', 1.5); sonido.crack?.(); return true;
    case 'aFurgo': return true;
    case 'finRonda': sonido.gol?.(); return true;
    default: return false;
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.atr.foto;
  if (!f) return '';
  return `<span>🏛️ Ronda ${f.rn}/${vista.init.totalRondas}</span>`;
}

export function estadoBotones(vista) {
  const f = vista.atr.foto;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  if (yo.rol === 'p') {
    return {
      a: { texto: 'TASER', recarga: yo.ct, resaltado: !yo.ct },
      b: { texto: 'ALARMA', recarga: yo.ca },
      c: { texto: yo.tb ? 'SALIR' : 'CÁMARAS', resaltado: !!yo.tb },
    };
  }
  return {
    a: { texto: yo.ll.length >= vista.init.maxObras ? 'LLENO' : 'COGER / ABRIR', apagado: yo.ll.length >= vista.init.maxObras },
    b: { texto: `HUMO (${yo.hu})`, apagado: !yo.hu },
    c: { texto: yo.di ? 'DISFRAZADO' : 'DISFRAZ', recarga: yo.cd },
  };
}
