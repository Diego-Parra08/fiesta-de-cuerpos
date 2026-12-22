// ============================================================
//  modos/atraco.js — ATRACO AL MUSEO en primera persona (3D)
// ------------------------------------------------------------
//  Lo propio del modo (el 3D lo pone motor3d.js):
//    · el museo, las obras (parodias dibujadas con código), puertas,
//      cámaras, nubes de humo
//    · ladrones (antifaz) y policías (gorra), con disfraz incluido
//    · HUD: dinero, lo que llevas, "pulsa COGER", tablet de cámaras
// ============================================================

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
  });
}

// Construye el museo de la ronda (se llama al empezar y en cada ronda)
function construir(vista) {
  const A = vista.atr, E = A.E, I = vista.init;
  M.limpiar(E);
  A.modelos.clear(); A.giros.clear(); A.humos.clear();
  vista.mapa = I.mapa;
  M.construirMapa(E, I.mapa, I.mapa.tema);
  // techo oscuro con lámparas (da sensación de interior)
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(M.m(I.mapa.ancho), M.m(I.mapa.alto)), new THREE.MeshBasicMaterial({ color: 0x1c2233, side: THREE.DoubleSide }));
  techo.rotation.x = Math.PI / 2; techo.position.set(M.m(I.mapa.ancho) / 2, 3.8, M.m(I.mapa.alto) / 2);
  E.mundo.add(techo);
  for (const s of I.salas) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }));
    l.position.set(M.m(s.x), 3.75, M.m(s.y)); E.mundo.add(l);
  }
  // alfombra roja en la entrada y la furgoneta
  const alf = new THREE.Mesh(new THREE.PlaneGeometry(M.m(500), M.m(260)), new THREE.MeshLambertMaterial({ color: 0x9b2226 }));
  alf.rotation.x = -Math.PI / 2; alf.position.set(M.m(I.furgo.x + 80), 0.02, M.m(I.furgo.y)); E.mundo.add(alf);
  const zona = new THREE.Mesh(new THREE.CircleGeometry(M.m(220), 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.25 }));
  zona.rotation.x = -Math.PI / 2; zona.position.set(M.m(I.furgo.x), 0.03, M.m(I.furgo.y)); E.mundo.add(zona);
  // obras
  A.obras = I.obras.map((o) => { const g = modeloObra(o); g.position.set(M.m(o.x), 0, M.m(o.y)); E.mundo.add(g); return g; });
  // puertas
  A.puertas = I.puertas.map((p) => {
    const g = new THREE.Group();
    const hoja = new THREE.Mesh(new THREE.BoxGeometry(M.m(p.w), 3, M.m(p.h)), new THREE.MeshLambertMaterial({ color: 0x7a4e2d, transparent: true }));
    hoja.position.y = 1.5; g.add(hoja);
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    luz.position.set(0, 2.2, 0); g.add(luz);
    g.position.set(M.m(p.x), 0, M.m(p.y)); E.mundo.add(g); return g;
  });
  // cámaras de vigilancia
  for (const c of I.camaras) {
    const g = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.25), new THREE.MeshLambertMaterial({ color: 0xeeeeee }));
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    led.position.set(0.26, 0.05, 0); g.add(cuerpo, led);
    g.position.set(M.m(c.x), 3.3, M.m(c.y)); g.rotation.y = -c.a; g.rotation.z = -0.4;
    E.mundo.add(g);
  }
}

// ------------------------------------------------------------
//  Obras de arte (parodias dibujadas con código)
// ------------------------------------------------------------
function lienzo(dibujar) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 320;
  const c = cv.getContext('2d');
  c.save(); c.scale(2, 2); dibujar(c, 128, 160); c.restore();
  // pinceladas: manchitas de luz y sombra por encima
  const az = (k) => { const x = Math.sin(k * 91.7) * 43758.5; return x - Math.floor(x); };
  for (let k = 0; k < 900; k++) {
    c.fillStyle = `rgba(${az(k) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + az(k * 3) * 0.05})`;
    c.save(); c.translate(az(k * 7) * 256, az(k * 11) * 320); c.rotate(az(k * 13) * 3);
    c.fillRect(-5, -1.5, 10 + az(k * 17) * 8, 3); c.restore();
  }
  // barniz amarillento en los bordes (cuadro antiguo)
  const g = c.createRadialGradient(128, 160, 60, 128, 160, 220);
  g.addColorStop(0, 'rgba(255,220,150,0)'); g.addColorStop(1, 'rgba(90,60,20,0.35)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 320);
  // craquelado
  c.strokeStyle = 'rgba(40,25,10,0.12)'; c.lineWidth = 1;
  for (let k = 0; k < 30; k++) { c.beginPath(); let x = az(k * 5) * 256, y = az(k * 9) * 320; c.moveTo(x, y); for (let n = 0; n < 5; n++) { x += (az(k + n) - 0.5) * 30; y += (az(k * n + 3) - 0.5) * 30; c.lineTo(x, y); } c.stroke(); }
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  return tex;
}

// Placa con el nombre y el precio (debajo de cada obra)
function placa(o) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
  const c = cv.getContext('2d');
  c.fillStyle = '#c9a227'; c.fillRect(0, 0, 256, 96);
  c.fillStyle = '#1b1b2f'; c.fillRect(6, 6, 244, 84);
  c.fillStyle = '#f1e3c8'; c.textAlign = 'center';
  c.font = 'bold 19px Georgia, serif';
  const palabras = o.nombre.split(' '); let l1 = '', l2 = '';
  for (const p of palabras) { if ((l1 + ' ' + p).length < 24 && !l2) l1 = (l1 + ' ' + p).trim(); else l2 = (l2 + ' ' + p).trim(); }
  c.fillText(l1, 128, 32); c.fillText(l2, 128, 56);
  c.fillStyle = '#ffd23f'; c.font = 'bold 18px Georgia, serif';
  c.fillText(`${o.valor.toLocaleString('es-ES')} €`, 128, 82);
  return new THREE.CanvasTexture(cv);
}

const CUADROS = {
  caballero: (c, w, h) => {
    c.fillStyle = '#7a8b99'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,0.15)'; for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = '#f1f1f1'; c.beginPath(); c.ellipse(w / 2, h * 0.82, 30, 14, 0, 0, 7); c.fill(); c.fillRect(w / 2 - 22, h * 0.82, 44, 22); // váter
    c.fillStyle = '#e9ecef'; c.fillRect(w / 2 + 18, h * 0.55, 18, 34);
    c.fillStyle = '#9aa3ad'; c.beginPath(); c.roundRect(w / 2 - 22, h * 0.42, 44, 52, 10); c.fill(); // armadura
    c.beginPath(); c.arc(w / 2, h * 0.33, 18, 0, 7); c.fill(); // yelmo
    c.fillStyle = '#222'; c.fillRect(w / 2 - 12, h * 0.32, 24, 4); c.fillRect(w / 2 - 1, h * 0.3, 2, 14);
    c.fillStyle = '#d62828'; c.beginPath(); c.moveTo(w / 2, h * 0.21); c.quadraticCurveTo(w / 2 + 22, h * 0.15, w / 2 + 14, h * 0.28); c.fill(); // pluma
    c.fillStyle = '#111'; c.fillRect(w / 2 - 6, h * 0.5, 12, 18); c.fillStyle = '#4cc9f0'; c.fillRect(w / 2 - 4, h * 0.51, 8, 14); // móvil
  },
  perla: (c, w, h) => {
    c.fillStyle = '#14140f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8c39e'; c.beginPath(); c.ellipse(w / 2 + 4, h * 0.48, 26, 33, 0.1, 0, 7); c.fill();
    c.fillStyle = '#2a4d9b'; c.beginPath(); c.ellipse(w / 2 - 8, h * 0.3, 30, 20, -0.3, 0, 7); c.fill(); // turbante
    c.fillStyle = '#e9c46a'; c.beginPath(); c.moveTo(w / 2 - 20, h * 0.3); c.lineTo(w / 2 - 36, h * 0.6); c.lineTo(w / 2 - 26, h * 0.6); c.fill();
    c.fillStyle = '#222'; c.beginPath(); c.arc(w / 2 + 2, h * 0.45, 3, 0, 7); c.arc(w / 2 + 18, h * 0.45, 3, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.fillRect(w / 2 + 2, h * 0.57, 16, 5); c.strokeStyle = '#999'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.strokeRect(w / 2 + 2 + k * 4, h * 0.57, 4, 5); } // brackets
    c.fillStyle = '#f8f9fa'; c.beginPath(); c.arc(w / 2 - 18, h * 0.56, 5, 0, 7); c.fill(); // perla
    c.fillStyle = '#7a5c3a'; c.fillRect(w / 2 - 28, h * 0.75, 60, 40);
  },
  napoleon: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5c6b7a'); g.addColorStop(1, '#2f2a25'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ddd'; c.beginPath(); c.moveTo(0, h * 0.55); c.lineTo(30, h * 0.35); c.lineTo(60, h * 0.55); c.fill();
    c.strokeStyle = '#111'; c.lineWidth = 4; c.beginPath(); c.moveTo(30, h * 0.9); c.lineTo(100, h * 0.9); c.moveTo(92, h * 0.9); c.lineTo(84, h * 0.55); c.stroke(); // patinete
    c.fillStyle = '#111'; c.beginPath(); c.arc(32, h * 0.92, 6, 0, 7); c.arc(98, h * 0.92, 6, 0, 7); c.fill();
    c.fillStyle = '#1d3557'; c.fillRect(52, h * 0.5, 22, 34); // abrigo
    c.fillStyle = '#d62828'; c.beginPath(); c.moveTo(52, h * 0.52); c.quadraticCurveTo(20, h * 0.4, 10, h * 0.55); c.lineTo(52, h * 0.62); c.fill(); // capa al viento
    c.fillStyle = '#e8c39e'; c.beginPath(); c.arc(63, h * 0.44, 9, 0, 7); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.moveTo(48, h * 0.42); c.quadraticCurveTo(63, h * 0.3, 78, h * 0.42); c.fill(); // bicornio
    c.strokeStyle = '#e8c39e'; c.lineWidth = 4; c.beginPath(); c.moveTo(70, h * 0.53); c.lineTo(86, h * 0.45); c.stroke(); // brazo señalando
  },
  mona: (c, w, h) => {
    c.fillStyle = '#6b5b3e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#4a6b4a'; c.fillRect(0, h * 0.55, w, h * 0.45);
    c.fillStyle = '#2b1d14'; c.beginPath(); c.ellipse(w / 2, h * 0.42, 34, 46, 0, 0, 7); c.fill();
    c.fillStyle = '#e0b48a'; c.beginPath(); c.ellipse(w / 2, h * 0.38, 22, 28, 0, 0, 7); c.fill();
    c.fillStyle = '#111'; c.fillRect(w / 2 - 22, h * 0.34, 44, 9); // gafas de sol
    c.strokeStyle = '#8b5a2b'; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, h * 0.43, 7, 0.2, Math.PI - 0.2); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(w / 2 + 5, h * 0.445, 18, 3); c.fillStyle = '#ff6a00'; c.fillRect(w / 2 + 22, h * 0.445, 3, 3);
    c.fillStyle = 'rgba(220,220,220,0.7)'; c.beginPath(); c.arc(w / 2 + 30, h * 0.4, 5, 0, 7); c.arc(w / 2 + 36, h * 0.35, 6, 0, 7); c.fill();
    c.fillStyle = '#2b1d14'; c.fillRect(w / 2 - 30, h * 0.6, 60, h * 0.4);
  },
  grito: (c, w, h) => {
    for (let i = 0; i < 10; i++) { c.strokeStyle = i % 2 ? '#e76f51' : '#f4a261'; c.lineWidth = 8; c.beginPath(); c.moveTo(0, i * 9); c.bezierCurveTo(40, i * 9 + 15, 80, i * 9 - 15, w, i * 9 + 5); c.stroke(); }
    c.fillStyle = '#264653'; c.fillRect(0, h * 0.55, w, h * 0.45);
    c.fillStyle = '#e9e5cf'; c.beginPath(); c.ellipse(w / 2, h * 0.55, 16, 24, 0, 0, 7); c.fill();
    c.fillStyle = '#222'; c.beginPath(); c.ellipse(w / 2 - 6, h * 0.52, 3, 5, 0, 0, 7); c.ellipse(w / 2 + 6, h * 0.52, 3, 5, 0, 0, 7); c.ellipse(w / 2, h * 0.6, 4, 7, 0, 0, 7); c.fill();
    c.strokeStyle = '#ff3b3b'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h * 0.52, 20, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); // auriculares
    c.fillStyle = '#ff3b3b'; c.fillRect(w / 2 - 22, h * 0.5, 6, 10); c.fillRect(w / 2 + 16, h * 0.5, 6, 10);
  },
  noche: (c, w, h) => {
    c.fillStyle = '#1d3557'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#457b9d'; c.lineWidth = 5; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(30 + i * 22, 40 + (i % 2) * 20, 14, 0, 5); c.stroke(); }
    c.fillStyle = '#ffd23f'; for (const [x, y] of [[20, 20], [100, 30], [70, 70], [110, 80]]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
    c.fillStyle = '#ffe66d'; c.beginPath(); c.arc(105, 18, 10, 0, 7); c.fill();
    c.fillStyle = '#aaa'; c.beginPath(); c.ellipse(50, 95, 26, 8, 0, 0, 7); c.fill(); c.fillStyle = '#80ed99'; c.beginPath(); c.arc(50, 90, 9, Math.PI, 0); c.fill(); // ovni
    c.fillStyle = '#0b2027'; c.beginPath(); c.moveTo(10, h); c.lineTo(22, h * 0.6); c.lineTo(32, h); c.fill();
  },
  gato: (c, w, h) => {
    c.fillStyle = '#5e3a29'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f4a261'; c.beginPath(); c.arc(w / 2, h * 0.5, 34, 0, 7); c.fill();
    c.beginPath(); c.moveTo(w / 2 - 30, h * 0.36); c.lineTo(w / 2 - 22, h * 0.2); c.lineTo(w / 2 - 10, h * 0.32); c.fill();
    c.beginPath(); c.moveTo(w / 2 + 30, h * 0.36); c.lineTo(w / 2 + 22, h * 0.2); c.lineTo(w / 2 + 10, h * 0.32); c.fill();
    c.fillStyle = '#222'; c.beginPath(); c.arc(w / 2 - 12, h * 0.47, 4, 0, 7); c.arc(w / 2 + 12, h * 0.47, 4, 0, 7); c.fill();
    c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.arc(w / 2 + 12, h * 0.47, 9, 0, 7); c.stroke(); // monóculo
    c.fillStyle = '#e63946'; c.beginPath(); c.moveTo(w / 2 - 12, h * 0.68); c.lineTo(w / 2, h * 0.64); c.lineTo(w / 2 + 12, h * 0.68); c.lineTo(w / 2, h * 0.72); c.fill(); // pajarita
  },
  girasoles: (c, w, h) => {
    c.fillStyle = '#e9c46a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a9d8f'; c.fillRect(w / 2 - 20, h * 0.65, 40, h * 0.3);
    for (const [x, y] of [[40, 50], [70, 40], [95, 65], [55, 80]]) {
      c.fillStyle = '#f4a100'; for (let k = 0; k < 10; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 0.63) * 12, y + Math.sin(k * 0.63) * 12, 6, 3, k * 0.63, 0, 7); c.fill(); }
      c.fillStyle = '#6b3e1f'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill();
      c.fillStyle = '#111'; c.fillRect(x - 9, y - 3, 18, 4);
    }
  },
};

export function modeloObra(o) {
  const g = new THREE.Group();
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const marmol = L(0xf1f1f1);
  // peana o vitrina (ya hay una caja que choca; aquí solo el objeto encima)
  if (o.tipo === 'cuadro') {
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.95, 8), L(0x3a2a1a)); pie.position.y = 0.47; g.add(pie);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.06, 16), L(0x3a2a1a)); base.position.y = 0.03; g.add(base);
    const oro = new THREE.MeshLambertMaterial({ color: 0xd4a017, emissive: 0x2a1c00 });
    const marco = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.42, 1.18), oro); marco.position.set(0, 1.55, 0); g.add(marco);
    const moldura = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 1.06), L(0x7a5a10)); moldura.position.set(0, 1.55, 0); g.add(moldura);
    for (const [y, z] of [[0.71, 0.59], [0.71, -0.59], [-0.71, 0.59], [-0.71, -0.59]]) { const bola = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), oro); bola.position.set(0, 1.55 + y, z); g.add(bola); }
    const tex = lienzo(CUADROS[o.id] || CUADROS.gato);
    for (const s of [-1, 1]) {
      const cuadro = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.18), new THREE.MeshBasicMaterial({ map: tex }));
      cuadro.position.set(s * 0.063, 1.55, 0); cuadro.rotation.y = s * Math.PI / 2; g.add(cuadro);
    }
    // foco que lo ilumina
    const foco = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    foco.position.set(0, 2.9, 0); g.add(foco);
  } else if (o.tipo === 'estatua') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.6), marmol); base.position.y = 0.45; g.add(base);
    const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 8), o.id === 'momia' ? L(0xe8dcc0) : marmol); cuerpo.position.y = 1.35; g.add(cuerpo);
    const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), o.id === 'momia' ? L(0xe8dcc0) : marmol); cabeza.position.y = 1.85; g.add(cabeza);
    if (o.id === 'pensador') { const movil = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.09), L(0x111111)); movil.position.set(0.2, 1.65, 0); g.add(movil); cabeza.position.x = 0.08; }
    if (o.id === 'dab') { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.45, 3, 6), marmol); b.position.set(0.1, 1.85, 0.25); b.rotation.x = -1.1; g.add(b); const b2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.4, 3, 6), marmol); b2.position.set(0.15, 1.78, -0.25); b2.rotation.x = 0.6; g.add(b2); }
    if (o.id === 'momia') { const chandal = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 10), L(0x3a86ff)); chandal.position.y = 1.2; g.add(chandal); }
    if (o.id === 'venus') { const rin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), L(0xff006e)); rin.position.set(0.2, 1.2, 0); g.add(rin); }
    if (o.id === 'busto') { cuerpo.scale.set(1.3, 0.6, 1.3); const gorra = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10), L(0xe63946)); gorra.position.y = 1.98; g.add(gorra); const visera = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.16), L(0xe63946)); visera.position.set(0.17, 1.94, 0); g.add(visera); }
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
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshBasicMaterial({ map: tex }));
      p.position.set(s * 0.32, 0.62, 0); p.rotation.y = s * Math.PI / 2; p.rotation.x = 0; g.add(p);
    }
  }
  // cordón de terciopelo alrededor (postes dorados)
  const poste = new THREE.CylinderGeometry(0.035, 0.05, 0.9, 8), dorado = new THREE.MeshLambertMaterial({ color: 0xd4a017 });
  const puntos = [[0.85, 0.85], [0.85, -0.85], [-0.85, -0.85], [-0.85, 0.85]];
  for (const [x, z] of puntos) { const ps = new THREE.Mesh(poste, dorado); ps.position.set(x, 0.45, z); g.add(ps); }
  const terciopelo = new THREE.MeshLambertMaterial({ color: 0x9b2226 });
  for (let k = 0; k < 4; k++) {
    const [x1, z1] = puntos[k], [x2, z2] = puntos[(k + 1) % 4];
    if (k === 1) continue;   // un lado abierto (por ahí se roba)
    const cuerda = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 6), terciopelo);
    cuerda.position.set((x1 + x2) / 2, 0.75, (z1 + z2) / 2);
    cuerda.rotation.set(x1 === x2 ? Math.PI / 2 : 0, 0, x1 === x2 ? 0 : Math.PI / 2);
    g.add(cuerda);
  }
  return g;
}

// ============================================================
//  Estado y predicción
// ============================================================
export function alEstado(vista, foto) {
  const A = vista.atr;
  A.foto = foto;
  const yo = foto.j.find((q) => q.id === vista.miId);
  if (!yo) return;
  if (A.primera || yo.rol !== A.rolAnterior) {
    A.primera = false; A.rolAnterior = yo.rol;
    A.mira.giro = yo.rol === 'p' ? Math.PI * 0.75 : Math.atan2((yo.y < 900 ? 500 : 1300) - yo.y, 520 - yo.x); A.mira.incl = 0;
    vista.extraEntrada = { r: A.mira.giro, p: 0 }; vista.enviarEntradaAhora?.();
  }
  // los ladrones chocan con las puertas cerradas (los policías tienen llave)
  vista.extrasChoque = yo.rol === 'l' ? vista.init.puertas.filter((p, i) => foto.pu[i]) : [];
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
      g = M.crearPersonaje(pareceP ? AZUL_POLI : info.color, pareceP && d.rol !== 'p' ? 'Policía' : info.nombre, pareceP ? '#8fb8ff' : '#ffffff');
      disfrazar(g, pareceP);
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
      if (d.ll.length) { const saco = new THREE.Mesh(new THREE.SphereGeometry(0.25 + d.ll.length * 0.06, 10, 8), new THREE.MeshLambertMaterial({ color: 0x8d6e63 })); saco.position.set(-0.45, 1.1, 0); u.extra.add(saco); }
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

function disfrazar(g, poli) {
  const u = g.userData;
  if (poli) {
    const gorra = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.2, 12), new THREE.MeshLambertMaterial({ color: 0x14213d }));
    gorra.position.y = 1.55; g.add(gorra);
    const visera = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.4), new THREE.MeshLambertMaterial({ color: 0x0b0f1f }));
    visera.position.set(0.3, 1.47, 0); g.add(visera);
    const placa = new THREE.Mesh(new THREE.CircleGeometry(0.07, 6), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
    placa.position.set(0.43, 0.95, 0.12); placa.rotation.y = Math.PI / 2; g.add(placa);
  } else {
    const antifaz = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.07, 6, 20), new THREE.MeshLambertMaterial({ color: 0x111111 }));
    antifaz.rotation.x = Math.PI / 2; antifaz.position.y = 1.28; g.add(antifaz);
    u.cuerpo.material = u.cuerpo.material.clone();
  }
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
      const k = f.ob.findIndex(([est, x, y]) => (est === 0 || est === 2) && Math.hypot(x - yo.x, y - yo.y) < 110);
      if (k >= 0 && yoD.ll.length < I.maxObras) { const o = I.obras[k]; M.rotulo(ctx, `Pulsa COGER: ${o.nombre} (${euros(o.valor)})${o.tipo === 'joya' ? ' ⚠️ ¡alarma!' : o.tipo === 'estatua' ? ' (pesa)' : ''}`, W / 2, H * 0.62, 14, '#ffffff'); }
      else if (I.puertas.some((p, i) => f.pu[i] && Math.hypot(p.x - yo.x, p.y - yo.y) < 130)) M.rotulo(ctx, 'Mantén ABRIR para forzar la cerradura', W / 2, H * 0.62, 14, '#ffffff');
    }
    if (yoD.fz > 0) M.barra(ctx, W / 2 - 80, H * 0.66, 160, 12, yoD.fz, '#ffd23f');
    if (yoD.di) M.rotulo(ctx, '🥸 Disfrazado de policía', W / 2, H * 0.2, 15, '#8fb8ff');
    if (yoD.rv) M.rotulo(ctx, '🚨 ¡La policía sabe dónde estás!', W / 2, H * 0.25, 16, '#ff4d6d', 0.7 + Math.sin(t * 8) * 0.3);
    if (yoD.en) M.rotulo(ctx, '📷 Te está viendo una cámara', W / 2, H * 0.3, 13, '#ff8080');
  }
  // aturdido
  if (yoD.m) { ctx.fillStyle = 'rgba(255,240,120,0.35)'; ctx.fillRect(0, 0, W, H); M.rotulo(ctx, '⚡ ¡TASER! Vuelves a la furgoneta…', W / 2, H * 0.4, base * 0.06, '#ffd23f'); }
  // fases
  if (f.f === 'cuenta') {
    ctx.fillStyle = 'rgba(10,10,30,0.55)'; ctx.fillRect(0, H * 0.22, W, H * 0.4);
    M.rotulo(ctx, `Ronda ${f.rn}/${I.totalRondas}`, W / 2, H * 0.3, base * 0.05, '#ffd23f');
    M.rotulo(ctx, soyPoli ? '👮 Eres POLICÍA: caza a los ladrones con el taser' : '🦹 Eres LADRÓN: roba obras y llévalas a la furgoneta', W / 2, H * 0.42, base * 0.045);
    M.rotulo(ctx, String(Math.max(1, Math.ceil(4 - f.tf))), W / 2, H * 0.54, base * 0.08);
  }
  if (f.f === 'finRonda' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,10,30,0.8)'; ctx.fillRect(W * 0.2, H * 0.12, W * 0.6, H * 0.76);
    M.rotulo(ctx, f.f === 'fin' ? '🏆 Botín final' : `Fin de la ronda ${f.rn}`, W / 2, H * 0.2, base * 0.055, '#ffd23f');
    Object.entries(f.din).sort((a, b) => b[1] - a[1]).forEach(([id, d], i) => M.rotulo(ctx, `${i + 1}º ${nombre(id)} · ${euros(d)}`, W / 2, H * 0.3 + i * base * 0.065, base * 0.042, id === vista.miId ? '#ffd23f' : '#ffffff'));
  }
  A.avisos = A.avisos.filter((q) => (q.t += dt) < q.dur);
  A.avisos.slice(-3).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, H * 0.14 + i * 20, 14, q.color, Math.min(1, (q.dur - q.t) * 2)));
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
  ctx.fillStyle = '#ffd23f'; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(I.furgo.x, I.furgo.y, 220, 0, 7); ctx.fill(); ctx.globalAlpha = 0.9;
  // obras que quedan
  f.ob.forEach(([est, x, y], i) => { if (est === 0 || est === 2) { ctx.fillStyle = I.obras[i].tipo === 'joya' ? '#7df9ff' : I.obras[i].tipo === 'estatua' ? '#ffffff' : '#ffd23f'; ctx.beginPath(); ctx.arc(x, y, 45, 0, 7); ctx.fill(); } });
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
  for (const c of I.camaras) {
    ctx.fillStyle = 'rgba(128,237,153,0.12)'; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.arc(c.x, c.y, c.rango, c.a - c.abre, c.a + c.abre); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#80ed99'; ctx.beginPath(); ctx.arc(c.x, c.y, 40, 0, 7); ctx.fill();
  }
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
    case 'ronda':
      Object.assign(vista.init, e.museo);
      construir(vista); A.primera = true; A.rolAnterior = null; vista.pred = null;
      return true;
    case 'ya': aviso(vista, soyPoli ? '¡A por ellos!' : '¡Que empiece el atraco!', '#ffd23f', 2); sonido.pitido?.(); return true;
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
