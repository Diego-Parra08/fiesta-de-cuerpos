// ============================================================
//  modos/lava.js — EL SUELO ES LAVA en 3D (tercera persona)
// ------------------------------------------------------------
//  Lo propio del modo (el 3D lo pone motor3d.js):
//    · el salón: paredes con papel pintado, lava que brilla y
//      sube, muebles hechos con cajas, sacos, barras y ventiladores
//    · tu personaje y los demás (los caídos, fantasmas)
//    · cámara detrás de ti; se gira arrastrando el dedo a la derecha
//    · predicción con la misma física que el servidor (lava.mjs)
// ============================================================

import * as M from '../motor3d.js';
import { girarEntrada } from '../compartido/fps.mjs';
import { LAVA, pasoLava, nivelLava, posSaco, angBarra, faltaSubida, fase, tObs, BOLA, sueloEn } from '../compartido/lava.mjs';
import { sonido, vibrar } from '../audio.js';

const { THREE } = M;
const m = M.m;

export function iniciar(vista) {
  const L = vista.lav = {
    E: M.escena3d(), foto: null, mira: { giro: 0, incl: -0.15 }, modelos: new Map(), giros: new Map(),
    avisos: [], primera: true, sacos: [], barras: [], aspas: [], lava: null, texLava: null,
  };
  construir(vista);
  M.controlMirar(vista, L.mira, { botonesMirar: [] });
}

// ------------------------------------------------------------
//  Construir el salón (al empezar y en cada ronda)
// ------------------------------------------------------------
function construir(vista) {
  const L = vista.lav, E = L.E, mapa = vista.init.mapa;
  M.limpiar(E);
  L.modelos.clear(); L.giros.clear();
  vista.mapa = mapa;
  const W = m(mapa.ancho), H = m(mapa.alto), ALTO = 7.5;
  E.scene.background = new THREE.Color('#2a120c');
  E.scene.fog = new THREE.Fog('#3a1a10', 22, 70);
  // lava (textura que se mueve)
  L.texLava = texturaLava();
  L.texLava.repeat.set(W / 6, H / 6);
  L.lava = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: L.texLava }));
  L.lava.rotation.x = -Math.PI / 2; L.lava.position.set(W / 2, 0, H / 2); E.mundo.add(L.lava);
  // paredes y techo
  const papel = texturaPapel();
  const pared = (x, z, w, rot) => {
    const t = papel.clone(); t.needsUpdate = true; t.repeat.set(w / 3, 1);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, ALTO), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
    p.position.set(x, ALTO / 2 - 0.5, z); p.rotation.y = rot; E.mundo.add(p);
  };
  pared(W / 2, 0, W, 0); pared(W / 2, H, W, Math.PI); pared(0, H / 2, H, Math.PI / 2); pared(W, H / 2, H, -Math.PI / 2);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ color: 0x3a2a24, side: THREE.DoubleSide }));
  techo.rotation.x = Math.PI / 2; techo.position.set(W / 2, ALTO - 0.5, H / 2); E.mundo.add(techo);
  // lámparas de techo
  const lamparas = new THREE.Group();
  for (let x = W / 4; x < W; x += W / 4) for (const z of [H / 3, 2 * H / 3]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), new THREE.MeshBasicMaterial({ color: 0x111111 })); cable.position.set(x, ALTO - 1.1, z); lamparas.add(cable);
    const pan = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.4, 14, 1, true), new THREE.MeshLambertMaterial({ color: 0xd4a017, side: THREE.DoubleSide })); pan.position.set(x, ALTO - 1.8, z); lamparas.add(pan);
    const bom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff1b8 })); bom.position.set(x, ALTO - 1.95, z); lamparas.add(bom);
  }
  E.mundo.add(M.fusionar(lamparas));
  // muebles
  const muebles = new THREE.Group();
  for (const p of mapa.plats) muebles.add(modeloMueble(p));
  E.mundo.add(M.fusionar(muebles));
  // sacos de boxeo
  L.sacos = mapa.sacos.map((s) => {
    const g = new THREE.Group();
    const largoCuerda = ALTO - 0.5 - m(s.zArriba);
    const cuerda = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, largoCuerda, 5), new THREE.MeshLambertMaterial({ color: 0x333333 }));
    cuerda.position.y = m(s.zArriba) + largoCuerda / 2; g.add(cuerda);
    const alto = m(s.zArriba - s.zAbajo);
    const saco = new THREE.Mesh(new THREE.CylinderGeometry(m(s.r), m(s.r), alto, 16), new THREE.MeshLambertMaterial({ color: 0xc1121f }));
    saco.position.y = m(s.zAbajo) + alto / 2; g.add(saco);
    for (const y of [0.2, 0.8]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(m(s.r) + 0.01, m(s.r) + 0.01, 0.12, 16), new THREE.MeshLambertMaterial({ color: 0xf1f1f1 })); b.position.y = m(s.zAbajo) + alto * y; g.add(b); }
    E.mundo.add(g);
    return g;
  });
  // barras giratorias (aguja de reloj): eje + barra de rayas
  L.barras = mapa.barras.map((b) => {
    const g = new THREE.Group();
    const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.6, 14), new THREE.MeshLambertMaterial({ color: 0x333333 }));
    eje.position.y = 0.3; g.add(eje);
    const texR = texturaRayas();
    texR.repeat.set(6, 1);
    const barra = new THREE.Mesh(new THREE.BoxGeometry(m(b.largo) * 2, 0.28, 0.32), new THREE.MeshLambertMaterial({ map: texR }));
    barra.position.y = 0.3; g.add(barra);
    for (const k of [-1, 1]) { const punta = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffd23f })); punta.position.set(k * m(b.largo), 0.3, 0); g.add(punta); }
    g.position.set(m(b.x), m(b.z), m(b.y));
    E.mundo.add(g);
    return g;
  });
  // ventiladores en las paredes
  L.aspas = [];
  for (const w of mapa.vientos || []) {
    const g = new THREE.Group();
    const aro = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.12, 8, 24), new THREE.MeshLambertMaterial({ color: 0x9aa3ad }));
    g.add(aro);
    const aspas = new THREE.Group();
    for (let k = 0; k < 4; k++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.35), new THREE.MeshLambertMaterial({ color: 0x4cc9f0 })); a.position.y = 0.55; const piv = new THREE.Group(); piv.rotation.x = k * Math.PI / 2; piv.add(a); aspas.add(piv); }
    g.add(aspas); L.aspas.push(aspas);
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8), new THREE.MeshLambertMaterial({ color: 0x555555 })); pie.position.y = -1.6; g.add(pie);
    g.position.set(m(w.dx > 0 ? 25 : mapa.ancho - 25), 3.4, m(w.y));
    g.rotation.y = w.dx > 0 ? 0 : Math.PI;
    E.mundo.add(g);
  }
}

// Bolas de fuego: círculo rojo donde va a caer y la bola bajando del techo
function bolasDeFuego(vista, lista, nivel) {
  const L = vista.lav, E = L.E;
  if (!L.bolas) L.bolas = [];
  while (L.bolas.length < lista.length) {
    const aro = new THREE.Mesh(new THREE.RingGeometry(m(BOLA.R) * 0.8, m(BOLA.R), 28), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    aro.rotation.x = -Math.PI / 2;
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffa62b }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff4500, transparent: true, opacity: 0.35, depthWrite: false }));
    bola.add(halo);
    E.mundo.add(aro, bola); L.bolas.push({ aro, bola });
  }
  L.bolas.forEach((b, i) => {
    const q = lista[i];
    b.aro.visible = b.bola.visible = !!q;
    if (!q) return;
    const [x, y, falta] = q;
    const suelo = Math.max(nivel, sueloEn(vista.init.mapa, x, y, 9999));
    b.aro.position.set(m(x), m(suelo) + 0.03, m(y));
    b.aro.material.opacity = 0.4 + 0.4 * Math.abs(Math.sin(falta * 12));
    b.aro.scale.setScalar(0.6 + 0.4 * (1 - Math.max(0, falta) / BOLA.AVISO));
    const k = Math.max(0, falta) / BOLA.AVISO;
    b.bola.position.set(m(x), m(suelo) + 0.4 + k * k * 9, m(y));
  });
}

// ------------------------------------------------------------
//  Texturas
// ------------------------------------------------------------
function texturaLava() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#ff4500'); g.addColorStop(0.5, '#ff8c00'); g.addColorStop(1, '#e63900');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  const az = (k) => { const x = Math.sin(k * 91.7) * 43758.5; return x - Math.floor(x); };
  for (let k = 0; k < 40; k++) {
    const x = az(k) * 256, y = az(k * 3) * 256, r = 10 + az(k * 7) * 30;
    const gg = c.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, 'rgba(255,240,120,0.9)'); gg.addColorStop(1, 'rgba(255,200,0,0)');
    c.fillStyle = gg; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(90,10,0,0.55)'; c.lineWidth = 5;
  for (let k = 0; k < 14; k++) { c.beginPath(); let x = az(k * 11) * 256, y = az(k * 13) * 256; c.moveTo(x, y); for (let n = 0; n < 6; n++) { x += (az(k + n * 3) - 0.5) * 70; y += (az(k * n + 5) - 0.5) * 70; c.lineTo(x, y); } c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function texturaPapel() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#7a4b3a'; c.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 32) { c.fillStyle = 'rgba(255,220,180,0.12)'; c.fillRect(x, 0, 14, 256); }
  c.fillStyle = 'rgba(255,230,190,0.18)';
  for (let y = 20; y < 200; y += 48) for (let x = 8; x < 128; x += 32) { c.beginPath(); c.arc(x + 8, y, 5, 0, 7); c.fill(); }
  c.fillStyle = '#3b2418'; c.fillRect(0, 205, 128, 51);      // zócalo
  c.fillStyle = '#c9a227'; c.fillRect(0, 203, 128, 3);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function texturaRayas() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 16;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffd23f'; c.fillRect(0, 0, 64, 16); c.fillStyle = '#111111';
  for (let x = -16; x < 64; x += 16) { c.beginPath(); c.moveTo(x, 16); c.lineTo(x + 8, 0); c.lineTo(x + 16, 0); c.lineTo(x + 8, 16); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------
//  Muebles (con cajas): ocupan su rectángulo y su altura exactos
// ------------------------------------------------------------
const L_ = (c) => new THREE.MeshLambertMaterial({ color: c });
function modeloMueble(p) {
  const g = new THREE.Group();
  const W = m(p.w), D = m(p.h), A = m(p.z);
  const largoX = W >= D;
  const caja = (w, h, d, c, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), L_(c)); o.position.set(x, y, z); g.add(o); return o; };
  const pata = (x, z, alto, c = 0x3a2a1a) => caja(0.08, alto, 0.08, c, x, alto / 2, z);
  switch (p.tipo) {
    case 'sofa': case 'sillon': {
      const col = p.tipo === 'sofa' ? 0x2a6f97 : 0x9b2226;
      caja(W, A * 0.75, D, col, 0, A * 0.375);
      caja(W * 0.96, A * 0.25, D * 0.96, 0xe9e2d0, 0, A * 0.875);          // cojines (lo que se pisa)
      if (largoX) { caja(W, 0.5, D * 0.22, col, 0, A + 0.25, -D * 0.39); } else { caja(W * 0.22, 0.5, D, col, -W * 0.39, A + 0.25, 0); }   // respaldo (decoración)
      break;
    }
    case 'mesa': case 'mesita': case 'mesaGrande': {
      const madera = p.tipo === 'mesaGrande' ? 0x6b4423 : 0x8b5a2b;
      if (p.tipo === 'mesaGrande') {
        const tapa = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, 0.12, 32), L_(madera)); tapa.position.y = A - 0.06; g.add(tapa);
        const borde = new THREE.Mesh(new THREE.TorusGeometry(W / 2, 0.06, 6, 32), L_(0xd4a017)); borde.rotation.x = Math.PI / 2; borde.position.y = A - 0.06; g.add(borde);
        const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.9, A - 0.1, 16), L_(0x3a2a1a)); pie.position.y = (A - 0.1) / 2; g.add(pie);
      } else {
        caja(W, 0.1, D, madera, 0, A - 0.05);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) pata(sx * (W / 2 - 0.08), sz * (D / 2 - 0.08), A - 0.1);
        if (p.tipo === 'mesa') caja(W * 0.3, 0.02, D * 0.5, 0xf1f1f1, 0, A + 0.01);   // mantelito
      }
      break;
    }
    case 'cama': {
      caja(W, A * 0.5, D, 0x5a3d25, 0, A * 0.25);
      caja(W * 0.97, A * 0.5, D * 0.97, 0xf4f1de, 0, A * 0.75);
      caja(W * 0.7, 0.03, D * 0.7, 0x2a9d8f, largoX ? W * 0.12 : 0, A + 0.015, largoX ? 0 : D * 0.12);   // manta
      if (largoX) caja(0.12, A + 0.6, D, 0x5a3d25, -W / 2 + 0.06, (A + 0.6) / 2); else caja(W, A + 0.6, 0.12, 0x5a3d25, 0, (A + 0.6) / 2, -D / 2 + 0.06);
      break;
    }
    case 'estanteria': case 'armario': {
      const col = p.tipo === 'armario' ? 0x6b4a2f : 0x8d6e63;
      caja(W, A, D, col, 0, A / 2);
      if (p.tipo === 'estanteria') {
        for (let k = 1; k < 5; k++) { caja(largoX ? W * 0.95 : W + 0.02, 0.05, largoX ? D + 0.02 : D * 0.95, 0x4e342e, 0, A * k / 5); }
        for (let k = 0; k < 8; k++) caja(0.1, 0.32, 0.1, [0xe63946, 0x2a9df4, 0xffd23f, 0x2ecc71][k % 4], (largoX ? (k / 8 - 0.45) * W : W / 2 + 0.03), A * (1 + (k % 4)) / 5 + 0.18, (largoX ? D / 2 + 0.03 : (k / 8 - 0.45) * D));
      } else {
        for (const k of [-1, 1]) caja(0.04, 0.35, 0.04, 0xd4a017, largoX ? k * 0.12 : W / 2 + 0.02, A * 0.55, largoX ? D / 2 + 0.02 : k * 0.12);
      }
      break;
    }
    case 'nevera': case 'lavadora': {
      caja(W, A, D, 0xeeeeee, 0, A / 2);
      if (p.tipo === 'lavadora') { const ojo = new THREE.Mesh(new THREE.CircleGeometry(Math.min(W, D) * 0.32, 20), L_(0x4a6fa5)); ojo.position.set(0, A * 0.45, D / 2 + 0.005); g.add(ojo); }
      else { caja(W + 0.01, 0.03, D + 0.01, 0xbbbbbb, 0, A * 0.62); caja(0.05, 0.5, 0.05, 0x999999, W / 2 - 0.12, A * 0.8, D / 2 + 0.03); }
      break;
    }
    case 'muebleTv': {
      caja(W, A, D, 0x2b2d42, 0, A / 2);
      const tv = largoX ? caja(W * 0.7, 0.9, 0.06, 0x111111, 0, A + 0.45, -D * 0.3) : caja(0.06, 0.9, D * 0.7, 0x111111, -W * 0.3, A + 0.45, 0);
      break;
    }
    case 'cojin': {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), L_(0xf72585)); c.scale.set(W, A * 1.6, D); c.position.y = A * 0.5; g.add(c);
      break;
    }
    case 'cajas': {
      caja(W, A * 0.55, D, 0xc19a6b, 0, A * 0.275);
      caja(W * 0.8, A * 0.45, D * 0.8, 0xb08a5a, 0.05, A * 0.775, -0.04);
      caja(W * 0.82, 0.02, 0.08, 0xd9c49a, 0, A * 0.55 + 0.01);
      break;
    }
    case 'piano': {
      caja(W, A * 0.7, D, 0x111111, 0, A * 0.55);
      caja(W, A * 0.2, D, 0x111111, 0, A * 0.1);
      if (largoX) caja(W * 0.9, 0.05, D * 0.3, 0xf4f4f4, 0, A * 0.55, D * 0.5); else caja(W * 0.3, 0.05, D * 0.9, 0xf4f4f4, W * 0.5, A * 0.55, 0);
      caja(W, 0.04, D, 0x222222, 0, A - 0.02);
      break;
    }
    case 'libros': default: {
      let y = 0; let k = 0;
      while (y < A - 0.01) { const h = Math.min(0.22, A - y); caja(W * (0.85 + (k % 3) * 0.06), h, D * (0.85 + ((k + 1) % 3) * 0.05), [0xe63946, 0x2a9df4, 0xffd23f, 0x2ecc71, 0x9b5de5][k % 5], (k % 2 ? 0.02 : -0.02), y + h / 2); y += h; k++; }
    }
  }
  g.position.set(m(p.x), 0, m(p.y));
  return g;
}

// ============================================================
//  Predicción (misma física que el servidor)
// ============================================================
export function crearPrediccion(vista, yo) {
  return {
    x: yo.x, y: yo.y, z: yo.z, vx: yo.vx * 60, vy: yo.vy * 60, vz: yo.vz || 0,
    suelo: yo.su < 0 ? null : yo.su, saltos: yo.sa || 0, antA: false, antB: false,
    aturdido: yo.at || 0, cdEmpujon: 0, empujando: 0, dir: { x: Math.cos(yo.r || 0), y: Math.sin(yo.r || 0) }, fantasma: !!yo.fa,
  };
}

export function pasoPropio(vista, p, entrada, dt) {
  const L = vista.lav;
  const mov = girarEntrada({ x: entrada.x, y: entrada.y }, L.mira.giro);
  const ev = pasoLava(p, { x: mov.x, y: mov.y, a: p.fantasma ? false : entrada.a, b: p.fantasma ? false : entrada.b }, vista.init.mapa, vista.tiempoJuegoAhora(), dt);
  for (const s of ev) {
    if (s === 'salto') sonido.boing(0.8);
    if (s === 'doble') { sonido.boing(1); L.dobleFx = 0.35; }
    if (s === 'empujon') sonido.fiu(0.8);
  }
}

export function reconciliar(vista, p, yo, h) {
  // pasar a fantasma (o volver a la vida en otra ronda): manda el servidor
  if (!!yo.fa !== !!p.fantasma) { Object.assign(p, crearPrediccion(vista, yo)); vista.historial = []; return; }
  const ex = yo.x - h.x, ey = yo.y - h.y, ez = yo.z - (h.z ?? p.z);
  const err = Math.hypot(ex, ey);
  // golpe que solo ve el servidor (empujón, soplido, saco…): adoptamos su velocidad
  const golpe = (yo.at || 0) > 0.05 && (p.aturdido || 0) < 0.05;
  if (err > 110 || Math.abs(ez) > 45 || golpe) {
    p.x = yo.x; p.y = yo.y; p.z = yo.z; p.vx = yo.vx * 60; p.vy = yo.vy * 60; p.vz = yo.vz || 0;
    p.suelo = yo.su < 0 ? null : yo.su; p.saltos = yo.sa || 0; p.aturdido = yo.at || 0;
    vista.historial = [];
    return;
  }
  const k = err > 30 ? 0.3 : 0.1;
  p.x += ex * k; p.y += ey * k;
  for (const q of vista.historial) { q.x += ex * k; q.y += ey * k; }
}

export function ocultarMandos(vista) { const f = vista.lav.foto; return !f || f.f !== 'juego'; }

export function alEstado(vista, foto) {
  const L = vista.lav;
  L.foto = foto;
  const yo = foto.j.find((q) => q.id === vista.miId);
  if (yo && L.primera) {
    // al empezar, mirando hacia el centro del salón
    L.primera = false;
    L.mira.giro = Math.atan2(vista.init.mapa.alto / 2 - yo.y, vista.init.mapa.ancho / 2 - yo.x);
    vista.extraEntrada = { r: L.mira.giro, p: 0 }; vista.enviarEntradaAhora?.();
  }
}

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const L = vista.lav, E = L.E, f = L.foto, I = vista.init;
  if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000;
  const tj = vista.tiempoJuegoAhora();
  const datos = new Map(f.j.map((q) => [q.id, q]));
  // lava: sube y se mueve
  const nivel = nivelLava(f.f === 'juego' ? tj : f.tj);
  L.lava.position.y = m(nivel) + 0.01;
  L.texLava.offset.set((t * 0.03) % 1, (t * 0.02) % 1);
  // obstáculos
  I.mapa.sacos.forEach((s, i) => { const q = posSaco(s, tj); L.sacos[i].position.set(m(q.x), 0, m(q.y)); L.sacos[i].rotation.z = Math.sin(tObs(tj) * s.w + s.fase) * 0.08; });
  bolasDeFuego(vista, f.bo || [], nivel);
  I.mapa.barras.forEach((b, i) => { L.barras[i].rotation.y = -angBarra(b, tj); });
  for (const a of L.aspas) a.rotation.x = t * 9;
  // personajes
  const vistos = new Set();
  let yo = null;
  for (const p of estado.jugadores) {
    const d = datos.get(p.id);
    if (!d) continue;
    vistos.add(p.id);
    if (p.id === vista.miId) yo = p;
    const fantasma = p.id === vista.miId && vista.pred && !vista.pred.siguiendoServidor ? !!vista.pred.fantasma : !!d.fa;
    const clave = `${p.id}:${fantasma ? 'f' : 'v'}`;
    let g = L.modelos.get(p.id);
    if (!g || g.userData.clave !== clave) {
      if (g) E.mundo.remove(g);
      const info = vista.jugadoresSala.get(p.id) || { color: '#ccc', nombre: '?' };
      g = M.crearPersonaje(info.color, fantasma ? `👻 ${info.nombre}` : info.nombre, p.id === vista.miId ? '#ffd23f' : '#ffffff', info.quien);
      if (info.traje) M.vestir(g, info.traje, { acento: info.color, tinte: 0.6 });   // su outfit del vestíbulo
      if (fantasma) {
        g.traverse((o) => { if (o.material && !o.isSprite) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.45; o.material.depthWrite = false; } });
        const sabana = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 14, 1, true), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
        sabana.position.y = 0.2; sabana.rotation.x = Math.PI; g.add(sabana);
      }
      g.userData.clave = clave;
      E.mundo.add(g); L.modelos.set(p.id, g);
    }
    g.position.set(m(p.x), m(p.z), m(p.y));
    // mira hacia donde se mueve
    const vel = Math.hypot(p.vx, p.vy);
    let a = L.giros.get(p.id) ?? 0;
    if (vel > 30) {
      const obj = Math.atan2(p.vy, p.vx);
      let dif = obj - a; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
      a += dif * Math.min(1, dt * 12); L.giros.set(p.id, a);
    }
    g.rotation.y = -a;
    // en el aire, encogido; aturdido, da vueltas
    const enAire = d.su < 0 && !fantasma;
    M.animarPersonaje(g, fantasma ? 0 : enAire ? 0 : vel / 40, dt);
    g.rotation.z = d.at > 0 ? Math.sin(t * 20) * 0.3 : 0;
  }
  for (const [id, g] of L.modelos) if (!vistos.has(id)) { E.mundo.remove(g); L.modelos.delete(id); }

  // cámara detrás de mí
  if (yo) M.camaraTercera(E, yo.x, yo.y, yo.z, L.mira.giro, L.mira.incl, 5.2, 2.6, { x0: 0, y0: 0, x1: I.mapa.ancho, y1: I.mapa.alto });
  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, datos.get(vista.miId), W, H, dt, t, nivel, tj);
  return true;
}

function hudPantalla(ctx, vista, f, yoD, W, H, dt, t, nivel, tj) {
  const L = vista.lav, base = Math.min(W, H);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const vivos = f.j.filter((q) => !q.fa).length;
  M.rotulo(ctx, `🔥 Quedan ${vivos} de ${f.j.length}`, W - 12, 70, 15, '#ffd23f', 1, 'right');
  M.rotulo(ctx, `⭐ ${f.pts[vista.miId] || 0} puntos`, W - 12, 90, 13, '#80ed99', 1, 'right');
  // termómetro de la lava
  const alt = Math.min(1, nivel / 200);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(12, H * 0.3, 14, H * 0.4);
  ctx.fillStyle = '#ff6b00'; ctx.fillRect(12, H * 0.3 + H * 0.4 * (1 - alt), 14, H * 0.4 * alt);
  M.rotulo(ctx, '🌋', 19, H * 0.27, 16);
  if (f.f === 'juego') {
    const fz = fase(tj);
    const NOMBRES = [['FÁCIL', '#80ed99'], ['NORMAL', '#ffd23f'], ['🔥 MUY DIFÍCIL', '#ff4d4d']];
    M.rotulo(ctx, `Dificultad: ${NOMBRES[fz][0]}`, W - 12, 110, 13, NOMBRES[fz][1], 1, 'right');
    const falta = faltaSubida(tj);
    if (falta === null) M.rotulo(ctx, '🌋 ¡La lava no para de subir!', W / 2, H * 0.2, base * 0.04, '#ff6b00', 0.6 + Math.sin(t * 6) * 0.3);
    else if (falta < 5) M.rotulo(ctx, fz === 1 && tj >= 42 ? `🔥 MUY DIFÍCIL en ${Math.ceil(falta)}…` : `🌋 La lava sube en ${Math.ceil(falta)}…`, W / 2, H * 0.2, base * 0.05, '#ff8c42', 0.7 + Math.sin(t * 10) * 0.3);
  }
  if (yoD) {
    if (yoD.fa) M.rotulo(ctx, '👻 Eres un fantasma: SOPLA (A) para tirar a los vivos', W / 2, H - 24, 14, '#cfe9ff');
    else if (yoD.su < 0 && yoD.sa === 1) M.rotulo(ctx, '¡Pulsa SALTAR otra vez para el DOBLE SALTO!', W / 2, H - 24, 13, '#ffffff', 0.8);
  }
  if (L.dobleFx > 0) { L.dobleFx -= dt; M.rotulo(ctx, '⤴ ¡DOBLE SALTO!', W / 2, H * 0.62, 16, '#ffd23f', L.dobleFx * 3); }
  // fases
  if (f.f === 'cuenta') {
    ctx.fillStyle = 'rgba(20,5,0,0.55)'; ctx.fillRect(0, H * 0.22, W, H * 0.4);
    M.rotulo(ctx, `Ronda ${f.rn}/${vista.init.rondas}`, W / 2, H * 0.3, base * 0.05, '#ffd23f');
    M.rotulo(ctx, '¡EL SUELO ES LAVA! Salta de mueble en mueble (doble salto en el aire)', W / 2, H * 0.42, base * 0.04);
    M.rotulo(ctx, String(Math.max(1, Math.ceil(3.5 - f.tf))), W / 2, H * 0.54, base * 0.08);
  }
  if (f.f === 'finRonda' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(20,5,0,0.8)'; ctx.fillRect(W * 0.2, H * 0.12, W * 0.6, H * 0.76);
    M.rotulo(ctx, f.f === 'fin' ? '🏆 Resultado final' : `Fin de la ronda ${f.rn}`, W / 2, H * 0.2, base * 0.055, '#ffd23f');
    Object.entries(f.pts).sort((a, b) => b[1] - a[1]).forEach(([id, p], i) => M.rotulo(ctx, `${i + 1}º ${nombre(id)} · ${p} pts`, W / 2, H * 0.3 + i * base * 0.065, base * 0.042, id === vista.miId ? '#ffd23f' : '#ffffff'));
  }
  L.avisos = L.avisos.filter((q) => (q.t += dt) < q.dur);
  L.avisos.slice(-3).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, H * 0.12 + i * 20, 14, q.color, Math.min(1, (q.dur - q.t) * 2)));
}

function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.lav.avisos.push({ txt, color, t: 0, dur }); }

export function efecto(vista, e) {
  const L = vista.lav, E = L.E;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const soyYo = e.id === vista.miId;
  switch (e.t) {
    case 'ronda':
      Object.assign(vista.init, e.datos);
      construir(vista); L.primera = true; vista.pred = null;
      return true;
    case 'ya': aviso(vista, '¡Que no te toque la lava!', '#ffd23f', 2); sonido.pitido?.(); return true;
    case 'cae':
      M.chispas(E, e.x, e.y, 0xff6b00, 18, 0.3);
      sonido.plof?.(1);
      if (soyYo) { vibrar(300); aviso(vista, '🔥 ¡Te has quemado! Ahora eres un fantasma: sopla para tirar a los demás', '#ff8c42', 3.5); }
      else aviso(vista, `🔥 ${nombre(e.id)} ha caído a la lava${e.por ? ` (por ${nombre(e.por)})` : ''} · quedan ${e.quedan}`, '#ffb37a', 2.5);
      return true;
    case 'saco': M.chispas(E, e.x, e.y, 0xffffff, 6, (e.z / 40) + 1); sonido.pum?.(0.8); if (soyYo) vibrar(120); return true;
    case 'barra': M.chispas(E, e.x, e.y, 0xffd23f, 8, (e.z / 40) + 0.5); sonido.pum?.(1); if (soyYo) { vibrar(150); aviso(vista, '¡Te ha barrido la barra! Sáltala cuando pase', '#ffd23f', 2); } return true;
    case 'golpe': M.chispas(E, e.x, e.y, 0xffffff, 6, (e.z / 40) + 1); sonido.toc?.(1); if (soyYo) vibrar(100); return true;
    case 'soplido': {
      for (let k = 0; k < 6; k++) M.chispas(E, e.x + Math.cos(e.a) * (60 + k * 40), e.y + Math.sin(e.a) * (60 + k * 40), 0xcfe9ff, 2, e.z / 40 + 1);
      sonido.fiu?.(0.6); return true;
    }
    case 'subeLava': aviso(vista, '🌋 ¡La lava sube otra vez! Busca un mueble más alto', '#ff6b00', 3); sonido.alarma?.(); vibrar(200); return true;
    case 'dificultad':
      if (e.n === 1) { aviso(vista, '⚠️ NIVEL NORMAL: la lava empieza a subir y todo va más rápido', '#ffd23f', 3.5); sonido.alarma?.(); }
      else { aviso(vista, '🔥 ¡MUY DIFÍCIL! La lava no para de subir y caen bolas de fuego', '#ff4d4d', 4); sonido.alarma?.(); setTimeout(() => sonido.alarma?.(), 400); vibrar(300); }
      return true;
    case 'impacto': M.chispas(E, e.x, e.y, 0xff6b00, 14, 1); sonido.boom?.(0.6); return true;
    case 'finRonda': {
      const g = (e.ganadores || []).map(nombre).join(', ');
      aviso(vista, g ? `🏆 ¡${g} gana la ronda!` : '¡Nadie ha sobrevivido!', '#ffd23f', 4); sonido.gol?.();
      return true;
    }
    case 'empujon': return true;
    default: return false;
  }
}

export function hud(vista) {
  const f = vista.lav.foto;
  if (!f) return '';
  return `<span>🌋 Ronda ${f.rn}/${vista.init.rondas}</span>`;
}

export function estadoBotones(vista) {
  const f = vista.lav.foto;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  if (yo.fa) return { a: { texto: '💨 SOPLAR', recarga: yo.cs, resaltado: !yo.cs }, b: { texto: '👻', apagado: true } };
  const p = vista.pred;
  const enAire = p && !p.siguiendoServidor ? p.suelo === null || p.suelo === undefined : yo.su < 0;
  const saltos = p && !p.siguiendoServidor ? p.saltos : yo.sa;
  return {
    a: { texto: enAire ? (saltos < 2 ? 'DOBLE SALTO' : 'SALTAR') : 'SALTAR', resaltado: enAire && saltos < 2, apagado: enAire && saltos >= 2 },
    b: { texto: 'EMPUJAR', recarga: yo.ce },
  };
}
