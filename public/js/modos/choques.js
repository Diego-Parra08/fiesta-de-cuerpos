// ============================================================
//  modos/choques.js — COCHES DE CHOQUE en 3D (tercera persona)
// ------------------------------------------------------------
//  · la pista: suelo de chapa, vallas acolchadas, techo de rejilla
//    eléctrica (las pértigas echan chispas) y una feria alrededor
//  · coches: cada uno con su color y su piloto. Se ABOLLAN donde les
//    dan, van perdiendo piezas, echan humo y fuego… y explotan
//  · el rey (más vida) lleva una corona que flota y brilla
//  · cámara detrás de tu coche; si te eliminan, detrás del rey
//  · predicción con la misma física que el servidor (choques.mjs)
// ============================================================

import * as M from '../motor3d.js';
import { COCHE, pasoCoche, angMolino, posBarrera } from '../compartido/choques.mjs';
import { mano } from '../avatar3d-gestos.js';
import { Obra, geoBlanda, geoRoca, azarDe, cielo, humo, sombrasFijas } from '../obra3d.js';
import { sonido, vibrar } from '../audio.js';

const { THREE } = M;
const m = M.m;
const ALTO_TECHO = 5;

export function iniciar(vista) {
  vista.cho = { E: M.escena3d(), foto: null, modelos: new Map(), angs: new Map(), avisos: [], camAng: null, restos: [], numeros: [], golpeVida: 0, vidaVista: 100, seguido: null };
  construir(vista);
}

export function construir(vista) {
  const C = vista.cho, E = C.E, mapa = vista.init.mapa;
  M.limpiar(E);
  C.modelos.clear(); C.angs.clear(); C.restos = []; C.numeros = [];
  vista.mapa = mapa;
  const W = m(mapa.ancho), H = m(mapa.alto);
  const tema = C.tema = mapa.tema || 'feria'; C.sinTecho = tema !== 'feria';
  if (tema === 'feria') pistaFeria(C, E, W, H); else SITIOS[tema](E, W, H, mapa);
  corona(C, E);
  // columnas con rayas
  const deco = new THREE.Group();
  for (const col of tema === 'desguace' ? [] : mapa.columnas) {
    const r = m(col.r); if (tema === 'hielo') { const bo = (q, y) => { const o = new THREE.Mesh(new THREE.SphereGeometry(q, 18, 14), new THREE.MeshLambertMaterial({ color: 0xffffff })); o.position.set(m(col.x), y, m(col.y)); deco.add(o); return o; }; bo(r, r * 0.8); bo(r * 0.7, r * 2.05); bo(r * 0.48, r * 2.95); const na = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 8), new THREE.MeshLambertMaterial({ color: 0xff8c2a })); na.rotation.x = Math.PI / 2; na.position.set(m(col.x), r * 2.95, m(col.y) + r * 0.6); deco.add(na); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshLambertMaterial({ color: 0x1b1b2f })); o.position.set(m(col.x) + s * r * 0.17, r * 3.08, m(col.y) + r * 0.42); deco.add(o); } const g = new THREE.Mesh(new THREE.TorusGeometry(r * 0.52, 0.12, 8, 20), new THREE.MeshLambertMaterial({ color: 0xe63946 })); g.rotation.x = Math.PI / 2; g.position.set(m(col.x), r * 2.55, m(col.y)); deco.add(g); continue; }
    if (tema === 'azotea') { const o = new THREE.Mesh(new THREE.BoxGeometry(r * 1.7, 1.5, r * 1.7), new THREE.MeshLambertMaterial({ color: 0xd3d8df })); o.position.set(m(col.x), 0.75, m(col.y)); deco.add(o); const v = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.7, 0.12, 24), new THREE.MeshLambertMaterial({ color: 0x353a46 })); v.position.set(m(col.x), 1.55, m(col.y)); deco.add(v); for (let q = 0; q < 6; q++) { const l = new THREE.Mesh(new THREE.BoxGeometry(r * 1.72, 0.05, r * 1.72), new THREE.MeshLambertMaterial({ color: 0x9aa3af })); l.position.set(m(col.x), 0.3 + q * 0.18, m(col.y)); deco.add(l); } continue; }
    for (let s = 0; s < 6; s++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ALTO_TECHO / 6, 20), new THREE.MeshLambertMaterial({ color: s % 2 ? 0xffffff : 0x3a86ff })); t.position.set(m(col.x), ALTO_TECHO / 12 + s * ALTO_TECHO / 6, m(col.y)); deco.add(t); }
    const goma = new THREE.Mesh(new THREE.TorusGeometry(r + 0.1, 0.15, 8, 24), new THREE.MeshLambertMaterial({ color: 0x111111 })); goma.rotation.x = Math.PI / 2; goma.position.set(m(col.x), 0.35, m(col.y)); deco.add(goma);
  }
  // manchas de aceite
  for (const a of mapa.aceite) { const o = new THREE.Mesh(new THREE.CircleGeometry(m(a.r), 24), new THREE.MeshLambertMaterial({ color: 0x0d0d12, emissive: 0x05060a })); o.rotation.x = -Math.PI / 2; o.position.set(m(a.x), 0.015, m(a.y)); o.scale.set(1, 0.8, 1); deco.add(o); }
  E.mundo.add(M.fusionar(deco));
  // setas de pinball (se encienden al rebotar)
  C.setas = (mapa.setas || []).map((st) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(m(st.r), m(st.r) * 1.1, 0.5, 24), new THREE.MeshLambertMaterial({ color: 0x7209b7 })); base.position.y = 0.25; g.add(base);
    const goma = new THREE.Mesh(new THREE.TorusGeometry(m(st.r), 0.14, 8, 24), new THREE.MeshLambertMaterial({ color: 0xf72585 })); goma.rotation.x = Math.PI / 2; goma.position.y = 0.45; g.add(goma);
    const tapa = new THREE.Mesh(new THREE.SphereGeometry(m(st.r) * 0.9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd6ff })); tapa.position.y = 0.5; tapa.scale.y = 0.6; g.add(tapa);
    g.position.set(m(st.x), 0, m(st.y)); E.mundo.add(g);
    return { g, tapa, luz: 0 };
  });
  // molino del centro: torre y dos brazos de rayas
  C.molinos = (mapa.molinos || []).map((mo) => {
    const torre = new THREE.Group();
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(m(mo.r), m(mo.r) * 1.15, ALTO_TECHO, 20), new THREE.MeshLambertMaterial({ color: 0xffd23f })); t1.position.y = ALTO_TECHO / 2; torre.add(t1);
    for (let k = 0; k < 5; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(m(mo.r) + 0.03, 0.06, 6, 20), new THREE.MeshLambertMaterial({ color: 0xe63946 })); r.rotation.x = Math.PI / 2; r.position.y = 0.6 + k * 0.9; torre.add(r); }
    torre.position.set(m(mo.x), 0, m(mo.y)); E.mundo.add(torre);
    const brazos = new THREE.Group();
    const cvb = document.createElement('canvas'); cvb.width = 64; cvb.height = 16; const cb = cvb.getContext('2d');
    cb.fillStyle = '#ff6b00'; cb.fillRect(0, 0, 64, 16); cb.fillStyle = '#111111'; for (let x = -16; x < 64; x += 16) { cb.beginPath(); cb.moveTo(x, 16); cb.lineTo(x + 8, 0); cb.lineTo(x + 16, 0); cb.lineTo(x + 8, 16); cb.fill(); }
    const tb = new THREE.CanvasTexture(cvb); tb.wrapS = THREE.RepeatWrapping; tb.repeat.set(10, 1); tb.colorSpace = THREE.SRGBColorSpace;
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(m(mo.largo) * 2, 0.45, 0.4), new THREE.MeshLambertMaterial({ map: tb })); brazo.position.y = 0.6; brazos.add(brazo);
    for (const k of [-1, 1]) { const rueda = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 12), new THREE.MeshLambertMaterial({ color: 0x111111 })); rueda.rotation.x = Math.PI / 2; rueda.position.set(k * m(mo.largo), 0.3, 0); brazos.add(rueda); }
    brazos.position.set(m(mo.x), 0, m(mo.y)); E.mundo.add(brazos);
    return brazos;
  });
  // barreras que se deslizan
  C.barreras = (mapa.barreras || []).map((b) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(m(b.w), 1.0, m(b.h)), new THREE.MeshLambertMaterial({ color: 0xff9f1c }));
    const franja = new THREE.Mesh(new THREE.BoxGeometry(m(b.w) + 0.02, 0.2, m(b.h) + 0.02), new THREE.MeshLambertMaterial({ color: 0x111111 })); franja.position.y = 0.2; o.add(franja);
    o.position.y = 0.5; E.mundo.add(o); return o;
  });
  // rampas (cuña con flechas)
  for (const r of mapa.rampas || []) {
    const forma = new THREE.Shape(); forma.moveTo(-m(r.w) / 2, 0); forma.lineTo(m(r.w) / 2, 0); forma.lineTo(m(r.w) / 2, 0.55); forma.lineTo(-m(r.w) / 2, 0);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: m(r.h) * 0.9, bevelEnabled: false }); geo.translate(0, 0, -m(r.h) * 0.45);
    const cuña = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x3a86ff }));
    cuña.position.set(m(r.x) + Math.cos(r.ang) * 0.2, 0, m(r.y)); cuña.rotation.y = -r.ang; cuña.scale.set(0.5, 1, 1); E.mundo.add(cuña);
  }
  // cajas sorpresa
  const cvq = document.createElement('canvas'); cvq.width = cvq.height = 64; const cq = cvq.getContext('2d');
  cq.fillStyle = '#ffd23f'; cq.fillRect(0, 0, 64, 64); cq.strokeStyle = '#b8860b'; cq.lineWidth = 6; cq.strokeRect(3, 3, 58, 58);
  cq.fillStyle = '#ffffff'; cq.font = 'bold 44px sans-serif'; cq.textAlign = 'center'; cq.textBaseline = 'middle'; cq.lineWidth = 5; cq.strokeStyle = '#7a4b00'; cq.strokeText('?', 32, 35); cq.fillText('?', 32, 35);
  const tq = new THREE.CanvasTexture(cvq); tq.colorSpace = THREE.SRGBColorSpace;
  C.cajas = (mapa.cajas || []).map((c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshLambertMaterial({ map: tq, emissive: 0x332200 })); o.position.set(m(c.x), 0.9, m(c.y)); E.mundo.add(o); return o; });
  C.aceiteDin = [];
  // flechas de turbo
  C.flechas = mapa.flechas.map((f) => {
    const cvf = document.createElement('canvas'); cvf.width = 128; cvf.height = 64; const cf = cvf.getContext('2d');
    cf.fillStyle = 'rgba(255,210,63,0.25)'; cf.fillRect(0, 0, 128, 64); cf.fillStyle = '#ffd23f';
    for (let x = 4; x < 128; x += 40) { cf.beginPath(); cf.moveTo(x, 8); cf.lineTo(x + 22, 32); cf.lineTo(x, 56); cf.lineTo(x + 12, 56); cf.lineTo(x + 34, 32); cf.lineTo(x + 12, 8); cf.fill(); }
    const tf = new THREE.CanvasTexture(cvf);
    const vertical = f.h > f.w;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(m(vertical ? f.h : f.w), m(vertical ? f.w : f.h)), new THREE.MeshBasicMaterial({ map: tf, transparent: true, depthWrite: false }));
    o.rotation.x = -Math.PI / 2; o.rotation.z = -f.ang; o.position.set(m(f.x), 0.02, m(f.y)); E.mundo.add(o);
    return o;
  });
}

function pistaFeria(C, E, W, H) {
  E.scene.background = new THREE.Color('#120c24');
  E.scene.fog = new THREE.Fog('#120c24', 34, 120);
  E.hemi.color.set(0xbfc8ff); E.hemi.groundColor.set(0x5a3a70); E.hemi.intensity = 1.5; E.sol.intensity = 1.5; E.sol.color.set(0xfff0dc);
  // suelo de chapa con rejilla
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  c.fillStyle = '#4a4f5c'; c.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.04})`; c.fillRect(Math.random() * 128, Math.random() * 128, 6, 2); }
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128);
  c.fillStyle = 'rgba(0,0,0,0.35)'; for (const [x, y] of [[8, 8], [120, 8], [8, 120], [120, 120]]) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(W / 2.5, H / 2.5); tex.colorSpace = THREE.SRGBColorSpace;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: tex }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.set(W / 2, 0, H / 2); E.mundo.add(suelo);
  const fuera = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, H + 40), new THREE.MeshLambertMaterial({ color: 0x1d1530 }));
  fuera.rotation.x = -Math.PI / 2; fuera.position.set(W / 2, -0.01, H / 2); E.mundo.add(fuera);
  // vallas acolchadas (rayas rojas y blancas) + luces de feria encima
  const valla = new THREE.Group();
  const tramo = (x, z, largo, rot) => {
    const n = Math.max(1, Math.round(largo / 1.2));
    for (let k = 0; k < n; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(largo / n, 0.9, 0.5), new THREE.MeshLambertMaterial({ color: k % 2 ? 0xffffff : 0xe63946 }));
      const off = -largo / 2 + (k + 0.5) * largo / n;
      p.position.set(x + Math.cos(rot) * off, 0.45, z + Math.sin(rot) * off); p.rotation.y = -rot; valla.add(p);
    }
  };
  tramo(W / 2, -0.25, W + 1, 0); tramo(W / 2, H + 0.25, W + 1, 0); tramo(-0.25, H / 2, H, Math.PI / 2); tramo(W + 0.25, H / 2, H, Math.PI / 2);
  const colores = [0xff3b3b, 0xffd23f, 0x4cc9f0, 0x80ed99, 0xf72585];
  let k = 0;
  const bombilla = (x, z) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: colores[k++ % colores.length] })); b.position.set(x, 2.6, z); valla.add(b); };
  for (let x = 0; x <= W; x += 1.6) { bombilla(x, -0.8); bombilla(x, H + 0.8); }
  for (let z = 0; z <= H; z += 1.6) { bombilla(-0.8, z); bombilla(W + 0.8, z); }
  for (const [x, z] of [[-0.8, -0.8], [W + 0.8, -0.8], [-0.8, H + 0.8], [W + 0.8, H + 0.8]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, ALTO_TECHO, 8), new THREE.MeshLambertMaterial({ color: 0xd4a017 })); p.position.set(x, ALTO_TECHO / 2, z); valla.add(p); }
  E.mundo.add(M.fusionar(valla));
  feria(E, W, H);
  // techo de rejilla eléctrica
  const cvr = document.createElement('canvas'); cvr.width = cvr.height = 64; const cr = cvr.getContext('2d');
  cr.strokeStyle = 'rgba(180,190,210,0.9)'; cr.lineWidth = 3; cr.strokeRect(0, 0, 64, 64);
  const texR = new THREE.CanvasTexture(cvr); texR.wrapS = texR.wrapT = THREE.RepeatWrapping; texR.repeat.set(W / 1.5, H / 1.5);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: texR, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  techo.rotation.x = Math.PI / 2; techo.position.set(W / 2, ALTO_TECHO, H / 2); E.mundo.add(techo);
}

// ------------------------------------------------------------
//  Las otras pistas: lago helado, azotea y desguace
// ------------------------------------------------------------
function sueloPista(E, W, H, pinta, rep, mas = 0) { const cv = document.createElement('canvas'); cv.width = cv.height = 512; pinta(cv.getContext('2d'), 512); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set((W + mas) / rep, (H + mas) / rep); const o = new THREE.Mesh(new THREE.PlaneGeometry(W + mas, H + mas), new THREE.MeshLambertMaterial({ map: t })); o.rotation.x = -Math.PI / 2; o.position.set(W / 2, 0, H / 2); o.receiveShadow = true; E.mundo.add(o); return o; }
const SITIOS = {
  hielo(E, W, H) {
    const az = azarDe(17), dir = cielo(E, { noche: true, cieloArriba: '#071437', cielo: '#16386b', horizonte: '#6fb7d6', nubes: 14, nube: '150,190,220', sol: [-0.4, 0.6, -0.6], nieblaCerca: 40, nieblaLejos: 230 }, W, H); E.resplandor = 0.9;
    sueloPista(E, W, H, (c, n) => { const g = c.createLinearGradient(0, 0, n, n); g.addColorStop(0, '#a9dcf2'); g.addColorStop(0.5, '#c6ecfa'); g.addColorStop(1, '#9fd3ec'); c.fillStyle = g; c.fillRect(0, 0, n, n); for (let k = 0; k < 26; k++) { c.strokeStyle = `rgba(255,255,255,${0.25 + az() * 0.45})`; c.lineWidth = 1 + az() * 2.4; let x = az() * n, y = az() * n, q = az() * 6; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 6; i++) { q += (az() - 0.5) * 1.1; x += Math.cos(q) * 34; y += Math.sin(q) * 34; c.lineTo(x, y); } c.stroke(); } for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(255,255,255,${az() * 0.16})`; c.beginPath(); c.arc(az() * n, az() * n, 4 + az() * 30, 0, 7); c.fill(); } }, 13);
    const O = new Obra(); O.caja('nieve', W / 2, -1.04, H / 2, W + 260, 1, H + 260, { tam: 6, ao: 0 });
    const monton = (x, z, L, ry) => { const n = Math.round(L / 1.5); for (let k = 0; k < n; k++) { const f = (k + 0.5) * L / n - L / 2, cx = x + f * Math.cos(ry), cz = z - f * Math.sin(ry); O.malla('nieve', geoBlanda(1.75, 1.05, 1.25, 0.36), cx, 0.32, cz, { ry: ry + (az() - 0.5) * 0.3, tam: 2 }); if (k % 5 === 0) { O.cil('madera', cx, 0, cz, 0.07, 0.07, 2.5, { seg: 8, color: 0x8a5c3a, ao: 0 }); O.malla('liso:luz', new THREE.SphereGeometry(0.2, 10, 8), cx, 2.55, cz, { color: 0xffe2a0 }); } } };
    monton(W / 2, -0.5, W + 1.5, 0); monton(W / 2, H + 0.5, W + 1.5, 0); monton(-0.5, H / 2, H + 1.5, Math.PI / 2); monton(W + 0.5, H / 2, H + 1.5, Math.PI / 2);
    for (let k = 0; k < 90; k++) { const a = az() * 6.283, d = 0.62 + az() * 0.9, x = W / 2 + Math.cos(a) * (W * d + 4), z = H / 2 + Math.sin(a) * (H * d + 5), e = 0.8 + az() * 0.9; if (x > -4 && x < W + 4 && z > -4 && z < H + 4) continue; O.cil('corteza', x, 0, z, 0.16 * e, 0.24 * e, 1.3 * e, { seg: 7, ao: 0 }); for (let q = 0; q < 4; q++) O.malla(q > 1 || az() < 0.4 ? 'nieve' : 'hojas', new THREE.ConeGeometry((1.7 - q * 0.36) * e, 1.5 * e, 9), x, (1.5 + q * 0.92) * e, z, { color: q > 1 ? 0xffffff : 0x4f8f6a, ry: az() * 6, tam: 1.5 }); }
    for (let k = 0; k < 5; k++) { const x = W * (0.05 + k * 0.23), z = -7 - (k % 2) * 3, col = [0xe63946, 0x3a86c8, 0xf4b942, 0x3fa66a, 0x9b5de5][k]; O.caja('madera', x, 0, z, 3.4, 2.3, 2.8, { color: col, tam: 1.4 }); O.caja('nieve', x - 0.95, 2.95, z, 2.4, 0.3, 3.3, { rz: 0.62 }); O.caja('nieve', x + 0.95, 2.95, z, 2.4, 0.3, 3.3, { rz: -0.62 }); O.caja('liso:luz', x, 0.9, z + 1.42, 0.9, 0.8, 0.03, { color: 0xffd98a, ao: 0 }); O.caja('madera', x + 1.1, 0, z + 1.42, 0.6, 1.5, 0.05, { color: 0x6b4024, ao: 0 }); }
    for (const [x, z] of [[-4.5, H * 0.3], [W + 4.5, H * 0.65]]) { O.malla('nieve', new THREE.SphereGeometry(2.3, 18, 10, 0, 6.3, 0, 1.6), x, 0, z, { tam: 1 }); O.cil('nieve', x + (x < 0 ? 2 : -2), 0, z, 0.8, 0.8, 1.2, { seg: 14 }); }
    sombrasFijas(E, W + 8, H + 8, dir.clone().set(-0.4, 1, -0.45).normalize(), { color: 0xbcd8ff, cieloC: 0x9fc4ff, sueloC: 0x9fb8d8, fuerza: 1.5, ambiente: 1.9 }); O.terminar(E, { sombra: true });
    // aurora y copos
    for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(150, 26, 40, 1), P = g.attributes.position, b = P.array.slice(), cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(80,255,190,0)'); gr.addColorStop(0.3, ['rgba(80,255,190,0.55)', 'rgba(90,200,255,0.45)', 'rgba(190,120,255,0.4)'][k]); gr.addColorStop(1, 'rgba(120,120,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); o.position.set(W / 2, 46 + k * 7, -78 - k * 10); E.mundo.add(o); E.vivos.push((t) => { for (let q = 0; q < P.count; q++) P.array[q * 3 + 2] = Math.sin(b[q * 3] * 0.07 + t * 0.35 + k) * 9; P.needsUpdate = true; }); }
    const n = 420, geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3), se = Array.from({ length: n }, () => [az() * (W + 20) - 10, az(), az() * (H + 20) - 10, 0.5 + az()]); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); const pt = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, transparent: true, opacity: 0.85, depthWrite: false })); pt.frustumCulled = false; E.mundo.add(pt); E.vivos.push((t) => { se.forEach(([x, f, z, v], k) => { P[k * 3] = x + Math.sin(t * 0.6 + k) * 0.6; P[k * 3 + 1] = 11 - ((t * 0.09 * v + f) % 1) * 11; P[k * 3 + 2] = z; }); geo.attributes.position.needsUpdate = true; });
  },
  azotea(E, W, H) {
    const az = azarDe(29), dir = cielo(E, { cieloArriba: '#2b3f8f', cielo: '#f08a5d', horizonte: '#ffd6a0', nubes: 26, nube: '255,190,150', sol: [-0.55, 0.22, -0.8], nieblaCerca: 70, nieblaLejos: 330 }, W, H);
    sueloPista(E, W, H, (c, n) => { c.fillStyle = '#8d9099'; c.fillRect(0, 0, n, n); for (let k = 0; k < 1500; k++) { c.fillStyle = `rgba(${az() > 0.5 ? '255,255,255' : '20,20,30'},${az() * 0.07})`; c.fillRect(az() * n, az() * n, 3, 3); } c.strokeStyle = 'rgba(40,40,55,0.35)'; c.lineWidth = 3; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * n / 4, 0); c.lineTo(k * n / 4, n); c.moveTo(0, k * n / 4); c.lineTo(n, k * n / 4); c.stroke(); } }, 12);
    // helipuerto y borde de rayas: ¡de ahí no se pasa!
    const pi = (geo, col, x, z, y = 0.012) => { const o = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); E.mundo.add(o); }; const R = Math.min(W, H) * 0.31; pi(new THREE.RingGeometry(R, R + 0.5, 60), 0xffd23f, W / 2, H / 2);
    const O = new Obra(), n1 = Math.round(W / 1.4), n2 = Math.round(H / 1.4); for (let k = 0; k < n1; k++) for (const z of [0.35, H - 0.35]) O.caja('liso', (k + 0.5) * W / n1, 0.005, z, W / n1, 0.02, 0.7, { color: k % 2 ? 0xffffff : 0xe63946, ao: 0 }); for (let k = 0; k < n2; k++) for (const x of [0.35, W - 0.35]) O.caja('liso', x, 0.006, (k + 0.5) * H / n2, 0.7, 0.02, H / n2, { color: k % 2 ? 0xffffff : 0xe63946, ao: 0 });
    // el edificio por debajo, con ventanas, y la ciudad
    O.caja('hormigon', W / 2, -44, H / 2, W, 43.98, H, { tam: 4, color: 0xb8bcc8, ao: 0 }); for (let f = 0; f < 9; f++) { for (let k = 0; k < Math.floor(W / 2.4); k++) for (const z of [-0.02, H + 0.02]) O.caja(az() < 0.45 ? 'liso:luz' : 'liso', (k + 0.5) * 2.4, -3 - f * 4.2, z, 1.5, 2, 0.05, { color: az() < 0.5 ? 0xffdf9a : 0x3b4a6b, ao: 0 }); for (let k = 0; k < Math.floor(H / 2.4); k++) for (const x of [-0.02, W + 0.02]) O.caja(az() < 0.45 ? 'liso:luz' : 'liso', x, -3 - f * 4.2, (k + 0.5) * 2.4, 0.05, 2, 1.5, { color: az() < 0.5 ? 0xffdf9a : 0x3b4a6b, ao: 0 }); }
    O.caja('asfalto', W / 2, -45, H / 2, 420, 0.6, 420, { tam: 12, color: 0x5a5f70, ao: 0 });
    for (let k = 0; k < 74; k++) { const a = k / 74 * 6.283 + az() * 0.1, d = 1 + az() * 1.7, x = W / 2 + Math.cos(a) * (W / 2 + 13 + d * 20), z = H / 2 + Math.sin(a) * (H / 2 + 13 + d * 20), w = 9 + az() * 9, h = 24 + az() * 46, dd = 9 + az() * 8, c = [0x8b93ad, 0xa58c94, 0x7f97a8, 0xb5a08c, 0x6e7698][az() * 5 | 0]; O.caja('hormigon', x, -45, z, w, h, dd, { color: c, tam: 5, ao: 0 }); for (let f = 0; f < h / 3.4 - 1; f++) for (let q = 0; q < 3; q++) if (az() < 0.62) { const luz = az() < 0.5; for (const s of [-1, 1]) { O.caja(luz ? 'liso:luz' : 'liso', x + (q - 1) * w * 0.29, -42.5 + f * 3.4, z + s * (dd / 2 + 0.03), w * 0.2, 1.8, 0.05, { color: luz ? 0xffd98a : 0x39435f, ao: 0 }); } } if (az() < 0.35) O.cil('metal', x, h - 45, z, 0.1, 0.16, 6, { seg: 6, color: 0x555b6b, ao: 0 }); }
    E.camera.far = 460; E.camera.updateProjectionMatrix(); sombrasFijas(E, W + 6, H + 6, dir.clone().set(-0.55, 0.75, -0.5).normalize(), { color: 0xffd0a0, cieloC: 0xffd9c4, sueloC: 0x7a7088, fuerza: 2.6, ambiente: 1.6 }); O.terminar(E, { sombra: true });
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#ffffff'; c.font = 'bold 120px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', 64, 70); const t = new THREE.CanvasTexture(cv), o = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.1, R * 1.1), new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.8 })); o.rotation.x = -Math.PI / 2; o.position.set(W / 2, 0.013, H / 2 + R * 0.02); E.mundo.add(o);
  },
  desguace(E, W, H, mapa) {
    const az = azarDe(43), dir = cielo(E, { cieloArriba: '#4c78b8', cielo: '#cfd9dc', horizonte: '#f4dcb4', nubes: 34, sol: [0.5, 0.4, -0.75], nieblaCerca: 55, nieblaLejos: 260 }, W, H), COL = [0xb5442f, 0x3f6f9a, 0xc99a2e, 0x5d7d52, 0x8d8f96, 0xa65a2a, 0xe0e0dc];
    sueloPista(E, W, H, (c, n) => { c.fillStyle = '#9a7f5f'; c.fillRect(0, 0, n, n); for (let k = 0; k < 420; k++) { c.fillStyle = `rgba(${az() > 0.5 ? '70,50,32' : '200,175,135'},${az() * 0.14})`; c.beginPath(); c.ellipse(az() * n, az() * n, 6 + az() * 46, 4 + az() * 22, az() * 3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(50,34,22,0.35)'; for (let k = 0; k < 9; k++) { c.lineWidth = 9; c.setLineDash([5, 5]); c.beginPath(); c.arc(az() * n, az() * n, 90 + az() * 160, az() * 6, az() * 6 + 1.6); c.stroke(); } c.setLineDash([]); }, 15);
    const O = new Obra(); O.caja('tierra', W / 2, -1.03, H / 2, W + 240, 1, H + 240, { tam: 8, color: 0xc7a57a, ao: 0 });
    const chatarra = (x, y, z, ry, c) => { O.malla('chapa', geoBlanda(2.6, 0.5, 1.4, 0.16), x, y + 0.3, z, { ry, color: c, rz: (az() - 0.5) * 0.14 }); O.malla('chapa', geoBlanda(1.35, 0.42, 1.22, 0.16), x - 0.1 * Math.cos(ry), y + 0.66, z, { ry, color: c, rz: (az() - 0.5) * 0.14 }); O.caja('liso', x, y + 0.5, z, 1.2, 0.24, 1.25, { ry, color: 0x28303c, ao: 0 }); for (const a of [-0.85, 0.85]) for (const b of [-0.66, 0.66]) if (az() < 0.7) O.cil('liso', x + a * Math.cos(ry) + b * Math.sin(ry), y + 0.2, z - a * Math.sin(ry) + b * Math.cos(ry), 0.26, 0.26, 0.18, { seg: 12, rx: Math.PI / 2, ry, centro: true, color: 0x1c1c20, ao: 0 }); };
    // vallas de chapa ondulada con parches
    const valla = (x, z, L, ry) => { const n = Math.round(L / 1.25); for (let k = 0; k < n; k++) { const f = (k + 0.5) * L / n - L / 2; O.caja('metal', x + f * Math.cos(ry), 0, z - f * Math.sin(ry), L / n - 0.02, 1.7 + az() * 0.7, 0.14, { ry, rz: (az() - 0.5) * 0.05, color: [0xd8c4b0, 0xb98a68, 0xa8b0b4, 0xc7785a][az() * 4 | 0], ao: 0 }); if (k % 2) O.malla('liso', new THREE.TorusGeometry(0.34, 0.15, 8, 16), x + f * Math.cos(ry) + Math.sin(ry) * 0.3, 0.45, z - f * Math.sin(ry) + Math.cos(ry) * 0.3, { ry, color: 0x232327 }); } };
    valla(W / 2, -0.35, W + 1, 0); valla(W / 2, H + 0.35, W + 1, Math.PI); valla(-0.35, H / 2, H, Math.PI / 2); valla(W + 0.35, H / 2, H, -Math.PI / 2);
    for (let k = 0; k < 46; k++) { const a = k / 46 * 6.283, x = W / 2 + Math.cos(a) * (W / 2 + 5.5 + az() * 7), z = H / 2 + Math.sin(a) * (H / 2 + 5.5 + az() * 7), n = 1 + (az() * 5 | 0); if (x > -2.6 && x < W + 2.6 && z > -2.6 && z < H + 2.6) continue; for (let q = 0; q < n; q++) chatarra(x + (az() - 0.5) * 0.4, q * 0.86, z + (az() - 0.5) * 0.4, az() * 6, COL[az() * 7 | 0]); }
    // en las columnas del circuito: torres de coches o de neumáticos
    for (const q of mapa.columnas) { const r = m(q.r), x = m(q.x), z = m(q.y); if (q.r > 45) for (let k = 0; k < 4; k++) chatarra(x, k * 0.86, z, k * 1.3, COL[(k + q.r) % 7]); else for (let k = 0; k < 5; k++) O.malla('liso', new THREE.TorusGeometry(r * 0.72, r * 0.3, 9, 20), x, 0.24 + k * 0.5, z, { rx: Math.PI / 2, color: k % 2 ? 0x2a2a30 : 0x1d1d22 }); }
    // la grúa con el imán y las montañas del fondo
    const gx = W * 0.82, gz = -13; O.caja('metal', gx, 0, gz, 3.4, 1.6, 3.4, { color: 0xffc23f, ao: 0 }); for (let k = 0; k < 9; k++) { O.caja('metal', gx, 1.6 + k * 1.5, gz, 0.9, 0.1, 0.9, { color: 0xffc23f, ao: 0 }); for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) O.caja('metal', gx + a, 1.6 + k * 1.5, gz + b, 0.1, 1.5, 0.1, { color: 0xffc23f, ao: 0 }); } O.caja('metal', gx - 5, 15.2, gz, 17, 0.5, 0.7, { color: 0xffc23f, ao: 0 });
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, d = Math.max(W, H) * 0.6 + 60 + az() * 30, s = 12 + az() * 12; O.malla('tierra', geoRoca(az, { irregular: 0.2, aplana: 0.3 }), W / 2 + Math.cos(a) * d, 0, H / 2 + Math.sin(a) * d, { sx: s * 2, sy: s * 0.8, sz: s * 2, tam: 9, color: 0xc4a27a }); }
    sombrasFijas(E, W + 12, H + 12, dir.clone().set(0.45, 0.9, -0.5).normalize(), { color: 0xffe4bc, cieloC: 0xe4eeff, sueloC: 0xa08a6c, fuerza: 2.5, ambiente: 1.75 }); O.terminar(E, { sombra: true });
    const iman = new THREE.Group(); const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 8, 5), new THREE.MeshLambertMaterial({ color: 0x333333 })); cab.position.y = 4; const dis = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 0.35, 20), new THREE.MeshLambertMaterial({ color: 0xe63946 })); iman.add(cab, dis); iman.position.set(gx - 11, 7, gz); E.mundo.add(iman); E.vivos.push((t) => { iman.rotation.z = Math.sin(t * 0.9) * 0.06; iman.position.y = 7 + Math.sin(t * 0.5) * 0.7; });
    humo(E, -8, 1, H * 0.2, 1.4, 0x6a625a, 14);
  },
};

// ------------------------------------------------------------
//  El coche (con su conductor y la pértiga al techo)
// ------------------------------------------------------------
const L = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e });
export function modeloCoche(vista, id) {
  const info = vista.jugadoresSala.get(id) || { color: '#cccccc', nombre: '?' };
  const g = new THREE.Group(), carro = new THREE.Group(); g.add(carro);
  const col = new THREE.Color(info.color), claro = col.clone().lerp(new THREE.Color(0xffffff), 0.55), osc = col.clone().multiplyScalar(0.55), cromo = 0xd9dfe6;
  const pon = (geo, mat, x, y, z, padre = carro) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); padre.add(o); return o; };
  const mCol = L(col);
  // bajos, carrocería (con bastantes vértices: se abolla de verdad) y aro de goma
  pon(new THREE.CylinderGeometry(0.98, 0.9, 0.16, 28), L(0x23252d), 0, 0.14, 0).scale.set(1.18, 1, 0.92);
  const caja = pon(new THREE.CylinderGeometry(1.0, 1.08, 0.42, 36, 4), mCol, 0, 0.42, 0); caja.scale.set(1.17, 1, 0.91);
  const goma = pon(new THREE.TorusGeometry(1.12, 0.17, 12, 40), L(0x15161b), 0, 0.3, 0); goma.rotation.x = Math.PI / 2; goma.scale.set(1.15, 0.9, 1);
  const filo = pon(new THREE.TorusGeometry(1.03, 0.035, 8, 40), L(cromo, 0x333333), 0, 0.6, 0); filo.rotation.x = Math.PI / 2; filo.scale.set(1.17, 0.91, 1);
  // hueco del asiento, capó con franja, faros y rejilla
  pon(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 24), L(0x1a1b22), -0.32, 0.64, 0).scale.set(1, 1, 1.05);
  const capo = new THREE.Group(); capo.position.set(0.28, 0.56, 0); carro.add(capo);
  const morro = pon(new THREE.SphereGeometry(0.74, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mCol, 0.2, 0, 0, capo); morro.scale.set(0.92, 0.56, 1.0);
  const franja = pon(new THREE.SphereGeometry(0.75, 10, 12, -0.17, 0.34, 0, Math.PI / 2), L(claro), 0.2, 0.006, 0, capo); franja.scale.set(0.92, 0.565, 1.0); franja.rotation.y = Math.PI;
  const faros = [-0.4, 0.4].map((z) => { const f = new THREE.Group(); f.position.set(0.92, 0.08, z); capo.add(f); pon(new THREE.CylinderGeometry(0.14, 0.11, 0.16, 14), L(cromo), 0, 0, 0, f).rotation.z = -Math.PI / 2; pon(new THREE.CircleGeometry(0.115, 14), new THREE.MeshBasicMaterial({ color: 0xfff4c2 }), 0.085, 0, 0, f).rotation.y = Math.PI / 2; return f; });
  // respaldo acolchado con reposacabezas y aletas
  const resp = new THREE.Group(); resp.position.set(-0.86, 0.6, 0); carro.add(resp);
  pon(new THREE.BoxGeometry(0.22, 0.62, 1.16), mCol, 0, 0.26, 0, resp); pon(new THREE.BoxGeometry(0.1, 0.46, 0.94), L(claro), 0.13, 0.26, 0, resp); pon(new THREE.BoxGeometry(0.18, 0.2, 0.5), L(osc), 0.02, 0.66, 0, resp);
  const aletas = [-0.62, 0.62].map((z) => { const o = pon(new THREE.BoxGeometry(0.55, 0.26, 0.09), L(osc), -0.72, 0.76, z); o.rotation.z = 0.28; return o; });
  pon(new THREE.BoxGeometry(0.6, 0.14, 0.9), L(0x2b2d38), -0.42, 0.55, 0);
  // número en la puerta
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.fillStyle = '#1b1b2f'; c.font = 'bold 38px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String([...vista.jugadoresSala.keys()].indexOf(id) + 1), 32, 35);
  const tn = new THREE.CanvasTexture(cv); tn.colorSpace = THREE.SRGBColorSpace; const placas = [1, -1].map((z) => { const o = pon(new THREE.CircleGeometry(0.19, 18), new THREE.MeshBasicMaterial({ map: tn, transparent: true }), 0.05, 0.43, z * 0.985); if (z < 0) o.rotation.y = Math.PI; return o; });
  // volante: gira de verdad y el piloto lo lleva cogido con las dos manos
  const columna = new THREE.Group(); columna.position.set(0.24, 1.0, 0); columna.rotation.z = 0.95; carro.add(columna);
  const volante = new THREE.Group(); columna.add(volante); const aro = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 8, 20), L(0x111111)); aro.rotation.x = Math.PI / 2; volante.add(aro, new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.4), L(0x9aa3ad)));
  // pértiga y chispa
  const pertiga = pon(new THREE.CylinderGeometry(0.03, 0.035, ALTO_TECHO - 1.1, 6), L(0xbfc4cc), -0.98, 1.1 + (ALTO_TECHO - 1.1) / 2, 0);
  const chispa = pon(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9be7ff }), -0.98, ALTO_TECHO - 0.05, 0);
  // ariete (solo con la caja sorpresa): pinchos de acero delante
  const ariete = new THREE.Group(); carro.add(ariete); ariete.visible = false; for (let k = -2; k <= 2; k++) { const a = k * 0.3, o = pon(new THREE.ConeGeometry(0.11, 0.42, 10), L(0xe3e8ee, 0x334455), Math.cos(a) * 1.42, 0.34, Math.sin(a) * 1.12, ariete); o.rotation.order = 'YXZ'; o.rotation.set(0, -a, -Math.PI / 2); }
  // escudo
  const burbuja = pon(new THREE.SphereGeometry(1.75, 24, 14), new THREE.MeshLambertMaterial({ color: 0x7ae0ff, emissive: 0x225577, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.7, 0); burbuja.visible = false;
  // el conductor (con su cara y su outfit) sentado
  const piloto = M.crearPersonaje(info.color, info.nombre, id === vista.miId ? '#ffd23f' : '#ffffff', info.quien);
  M.vestirJugador(piloto, info); piloto.scale.setScalar(0.9); piloto.position.set(-0.34, -0.03, 0); carro.add(piloto);
  // barrita de vida encima del nombre
  const cb = document.createElement('canvas'); cb.width = 128; cb.height = 20; const tb = new THREE.CanvasTexture(cb); tb.colorSpace = THREE.SRGBColorSpace; const barra = new THREE.Sprite(new THREE.SpriteMaterial({ map: tb, transparent: true, depthWrite: false })); barra.scale.set(1.7, 0.27, 1); barra.position.set(0, 2.62, 0); g.add(barra);
  if (vista.cho && vista.cho.sinTecho) { pertiga.visible = false; chispa.scale.setScalar(0); }
  // por equipos: una franja del color del equipo alrededor
  if (vista.init.porEquipos) { const eq = info.equipo === 'azul' ? 0x4cc9f0 : 0xff4d6d, fa = pon(new THREE.TorusGeometry(1.2, 0.07, 8, 44), new THREE.MeshBasicMaterial({ color: eq }), 0, 0.42, 0); fa.rotation.x = Math.PI / 2; fa.scale.set(1.15, 0.9, 1); const re = pon(new THREE.RingGeometry(1.5, 1.75, 36), new THREE.MeshBasicMaterial({ color: eq, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), 0, 0.03, 0); re.rotation.x = -Math.PI / 2; }
  Object.assign(g.userData, { carro, chispa, piloto, volante, ariete, burbuja, pertiga, barra: { cv: cb, tex: tb, sp: barra, v: -1 }, chapa: [caja, morro], mCol, col,
    piezas: [[80, placas[0], 'placa'], [68, faros[1], 'faro'], [55, aletas[0], 'aleta'], [45, faros[0], 'faro'], [36, aletas[1], 'aleta'], [26, capo, 'capó'], [16, resp, 'respaldo']], goma, filo, humo: 0 });
  return g;
}

// ------------------------------------------------------------
//  Abolladuras, piezas que saltan, humo, fuego y ¡BUM!
// ------------------------------------------------------------
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
// hunde la chapa por el lado del golpe (ang: de dónde viene, en el mundo)
function abollar(g, angCoche, ang, d) {
  const u = g.userData, a = ang - angCoche, px = Math.cos(a) * 1.15, pz = Math.sin(a) * 0.92, hondo = Math.min(0.3, 0.08 + d * 0.014);
  for (const o of u.chapa) {
    const P = o.geometry.attributes.position; o.updateMatrix(); const M4 = o.matrix, inv = M4.clone().invert(), base = o.parent === u.carro ? null : o.parent.position;
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(M4); if (base) _v.add(base);
      const q = Math.hypot(_v.x - px, _v.z - pz); if (q > 0.62) continue;
      const f = (1 - q / 0.62) ** 1.4 * hondo * (0.75 + Math.random() * 0.5); _v.x -= Math.cos(a) * f; _v.z -= Math.sin(a) * f; _v.y -= f * 0.25; if (base) _v.sub(base);
      _v.applyMatrix4(inv); P.setXYZ(k, _v.x, _v.y, _v.z);
    }
    P.needsUpdate = true; o.geometry.computeVertexNormals();
  }
  u.goma.rotation.z += (Math.random() - 0.5) * 0.05; u.goma.position.y = 0.3 - Math.random() * 0.04;
}
// suelta un objeto del coche y lo lanza por los aires
function saltar(C, o, fuerza, dur = 2.6) {
  const E = C.E; o.updateWorldMatrix(true, true); E.mundo.attach(o); o.traverse((q) => { if (q.isSprite) q.visible = false; });
  C.restos.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * fuerza, fuerza * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * fuerza), w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6), t: dur, dur });
}
function perderPiezas(C, g, vida) {
  const u = g.userData; while (u.piezas.length && vida <= u.piezas[0][0]) { const [, o] = u.piezas.shift(); if (o.parent) saltar(C, o, 4.2); }
}
function moverRestos(C, dt) {
  C.restos = C.restos.filter((q) => {
    q.t -= dt; q.v.y -= 11 * dt * (q.pesa ?? 1); q.o.position.addScaledVector(q.v, dt); q.o.rotation.x += q.w.x * dt; q.o.rotation.y += q.w.y * dt; q.o.rotation.z += q.w.z * dt;
    if (!q.vuela && q.o.position.y < 0.12) { q.o.position.y = 0.12; q.v.y = Math.abs(q.v.y) * 0.35; q.v.x *= 0.6; q.v.z *= 0.6; q.w.multiplyScalar(0.5); }
    if (q.fn) q.fn(q); if (q.t < 0.4 && !q.fn) q.o.scale.multiplyScalar(0.86);
    if (q.t <= 0) { q.o.parent?.remove(q.o); return false; } return true;
  });
}
// bolas de humo o de fuego (sprites redondos que crecen y se apagan)
let tBola = null;
function texBola() { if (tBola) return tBola; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.65)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); tBola = new THREE.CanvasTexture(cv); tBola.eterna = true; return tBola; }
function bola(C, x, y, z, { color = 0x555555, tam = 0.5, crece = 2, dur = 1, sube = 1.4, luz = false, op = 0.7, vx = 0, vz = 0 } = {}) {
  const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBola(), color, transparent: true, opacity: op, depthWrite: false, blending: luz ? THREE.AdditiveBlending : THREE.NormalBlending })); o.position.set(x, y, z); o.scale.setScalar(tam); C.E.mundo.add(o);
  C.restos.push({ o, v: new THREE.Vector3(vx, sube, vz), w: new THREE.Vector3(), t: dur, dur, pesa: 0, vuela: true, fn: (q) => { const k = 1 - q.t / q.dur; o.scale.setScalar(tam * (1 + k * crece)); o.material.opacity = op * (1 - k) * Math.min(1, k * 8 + 0.3); } });
}
function humear(C, g, vida, dt) {
  if (vida > 60) return; const u = g.userData; u.humo -= dt; if (u.humo > 0) return;
  const mal = vida < 28; u.humo = mal ? 0.07 : vida < 45 ? 0.14 : 0.26; _w.set(0.7, 0.85, (Math.random() - 0.5) * 0.7); u.carro.localToWorld(_w);
  if (mal && Math.random() < 0.6) bola(C, _w.x, _w.y, _w.z, { color: Math.random() < 0.5 ? 0xff8c1a : 0xffd23f, tam: 0.45, crece: 0.8, dur: 0.45, sube: 1.8, luz: true, op: 0.9 });
  bola(C, _w.x, _w.y + 0.1, _w.z, { color: mal ? 0x1c1c20 : vida < 45 ? 0x3a3a42 : 0x9a9aa6, tam: 0.4, crece: 2.4, dur: mal ? 1.5 : 1.1, sube: 1.6, op: mal ? 0.75 : 0.5 });
}
function explotar(vista, g, x, z) {
  const C = vista.cho, E = C.E, u = g.userData;
  // destello, bola de fuego, humo negro y onda
  bola(C, x, 1.0, z, { color: 0xffffff, tam: 3, crece: 3, dur: 0.22, sube: 0, luz: true, op: 1 });
  for (let k = 0; k < 16; k++) { const a = Math.random() * 6.28, f = 1 + Math.random() * 3.4; bola(C, x + Math.cos(a) * 0.4, 0.6 + Math.random() * 0.9, z + Math.sin(a) * 0.4, { color: [0xff5a00, 0xffa21a, 0xffe15a][k % 3], tam: 0.9 + Math.random() * 0.8, crece: 1.6, dur: 0.5 + Math.random() * 0.45, sube: 1.5 + Math.random() * 2.6, luz: true, op: 0.95, vx: Math.cos(a) * f, vz: Math.sin(a) * f }); }
  for (let k = 0; k < 10; k++) bola(C, x + (Math.random() - 0.5), 0.9 + Math.random(), z + (Math.random() - 0.5), { color: k % 2 ? 0x18181c : 0x33333a, tam: 1.1, crece: 2.6, dur: 1.8 + Math.random() * 1.2, sube: 1.3 + Math.random() * 1.2, op: 0.8, vx: (Math.random() - 0.5) * 1.4, vz: (Math.random() - 0.5) * 1.4 });
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, depthWrite: false, side: THREE.DoubleSide })); aro.position.set(x, 0.1, z); E.mundo.add(aro);
  C.restos.push({ o: aro, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0.5, dur: 0.5, pesa: 0, vuela: true, fn: (q) => { const k = 1 - q.t / q.dur; aro.scale.setScalar(1 + k * 6); aro.material.opacity = 1 - k; } });
  // marca de quemado en el suelo
  const m1 = new THREE.Mesh(new THREE.CircleGeometry(1.7, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texBola(), color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false })); m1.position.set(x, 0.022, z); E.mundo.add(m1);
  // ¡el piloto sale volando y agita los brazos!
  const pi = u.piloto; pi.userData.nombreSp && (pi.userData.nombreSp.visible = false); pi.updateWorldMatrix(true, true); E.mundo.attach(pi);
  C.restos.push({ o: pi, v: new THREE.Vector3((Math.random() - 0.5) * 4, 13, (Math.random() - 0.5) * 4), w: new THREE.Vector3(5, 2, 6), t: 3, dur: 3, vuela: true, fn: (q) => { const J = pi.userData.J, t = q.t * 22; if (J) { J.hombroI.rotation.set(-2.2 + Math.sin(t) * 0.6, 0, 0.3); J.hombroD.rotation.set(2.2 + Math.cos(t) * 0.6, 0, 0.3); J.musloI.rotation.z = 0.5 + Math.sin(t) * 0.5; J.musloD.rotation.z = 0.5 - Math.sin(t) * 0.5; } } });
  // y el coche se deshace en trozos
  u.barra.sp.visible = false; u.burbuja.visible = u.ariete.visible = false; for (const [, o] of u.piezas) if (o.parent) saltar(C, o, 8, 3.4); u.piezas = [];
  for (const o of [...u.carro.children]) if (o.visible && o !== u.chispa) saltar(C, o, 5 + Math.random() * 4, 3 + Math.random());
  E.mundo.remove(g);
}

// ------------------------------------------------------------
//  La corona del rey: flota, gira y brilla
// ------------------------------------------------------------
function corona(C, E) {
  const g = new THREE.Group(), oro = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0xb87a00, emissiveIntensity: 0.9 }), joya = [0xff3b5c, 0x3bd1ff, 0x7dff6a];
  const aro = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.2, 24, 1, true), oro); aro.material.side = THREE.DoubleSide; g.add(aro);
  for (const y of [-0.1, 0.1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(y > 0 ? 0.42 : 0.38, 0.03, 8, 26), oro); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, p = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 4), oro); p.position.set(Math.cos(a) * 0.4, 0.26, Math.sin(a) * 0.4); g.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), oro); b.position.set(Math.cos(a) * 0.4, 0.45, Math.sin(a) * 0.4); g.add(b); const q = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: joya[k % 3] })); q.position.set(Math.cos(a) * 0.43, 0, Math.sin(a) * 0.43); g.add(q); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBola(), color: 0xffc933, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(2.6); g.add(halo);
  // rayos que giran alrededor
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.translate(64, 64); for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); const gr = c.createLinearGradient(0, 0, 60, 0); gr.addColorStop(0, 'rgba(255,240,170,0.9)'); gr.addColorStop(1, 'rgba(255,220,90,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(6, -1); c.lineTo(62, -5); c.lineTo(62, 5); c.lineTo(6, 1); c.fill(); }
  const rayos = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); rayos.scale.setScalar(2.7); g.add(rayos);
  g.visible = false; E.mundo.add(g);
  const luz = new THREE.PointLight(0xffc64a, 0, 9, 1.6); E.mundo.add(luz);
  C.corona = { g, halo, rayos, luz, de: null, k: 0 };
}
function moverCorona(vista, f, dt, t) {
  const C = vista.cho, K = C.corona, g = f.rey && C.modelos.get(f.rey); if (!g) { K.g.visible = false; K.luz.intensity = 0; K.de = null; return; }
  const y = 3.12 + Math.sin(t * 2.6) * 0.09; _v.set(g.position.x, g.position.y + y, g.position.z);
  if (K.de !== f.rey) { K.de = f.rey; K.k = 0; if (!K.g.visible) { K.g.position.copy(_v); K.g.position.y += 3; } } K.k = Math.min(1, K.k + dt * 2.2);
  K.g.visible = true; K.g.position.lerp(_v, Math.min(1, dt * (4 + K.k * 22))); K.g.rotation.y = t * 1.6; K.g.scale.setScalar(1.05 + Math.sin(t * 5) * 0.04);
  K.halo.material.opacity = 0.55 + Math.sin(t * 6) * 0.2; K.rayos.material.rotation = t * 0.8; K.luz.position.copy(K.g.position); K.luz.intensity = 16 + Math.sin(t * 6) * 4;
  if (Math.random() < dt * 9) bola(C, K.g.position.x + (Math.random() - 0.5) * 1.1, K.g.position.y + (Math.random() - 0.3) * 0.7, K.g.position.z + (Math.random() - 0.5) * 1.1, { color: 0xffe98a, tam: 0.16, crece: 0.6, dur: 0.7, sube: 0.5, luz: true, op: 1 });
}

// ------------------------------------------------------------
//  La feria de alrededor: noria, carpas, gradas con gente y cadenetas
// ------------------------------------------------------------
function feria(E, W, H) {
  const g = new THREE.Group(), col = [0xff3b5c, 0xffd23f, 0x4cc9f0, 0x80ed99, 0xf72585, 0xff9f1c], pon = (geo, c, x, y, z, basico = false) => { const o = new THREE.Mesh(geo, basico ? new THREE.MeshBasicMaterial({ color: c }) : L(c)); o.position.set(x, y, z); g.add(o); return o; };
  // gradas con público a los lados largos
  const gPer = new THREE.CapsuleGeometry(0.2, 0.42, 3, 8), gCab = new THREE.SphereGeometry(0.17, 8, 6), piel = [0xf2c9a4, 0xd9a07a, 0x8d5a3b, 0xffd9b8], n = Math.floor(W / 0.95) * 6, cu = new THREE.InstancedMesh(gPer, new THREE.MeshLambertMaterial(), n), ca = new THREE.InstancedMesh(gCab, new THREE.MeshLambertMaterial(), n), pos = [], M4 = new THREE.Matrix4(), Cc = new THREE.Color();
  for (const lado of [-1, 1]) for (let f = 0; f < 3; f++) { const z = lado < 0 ? -2.3 - f * 1.1 : H + 2.3 + f * 1.1, y = 0.35 + f * 0.55; pon(new THREE.BoxGeometry(W * 0.94, 0.55 * (f + 1) + 0.1, 1.08), f % 2 ? 0x3a2d5c : 0x4b3a75, W / 2, (0.55 * (f + 1)) / 2 - 0.25, z); for (let x = W * 0.05; x < W * 0.95; x += 0.95) if (pos.length < n && Math.random() < 0.86) pos.push([x + Math.random() * 0.25, y + 0.35, z, Math.random() * 6]); }
  pos.forEach((p, i) => { cu.setColorAt(i, Cc.setHex(col[(Math.random() * 6) | 0]).multiplyScalar(0.8)); ca.setColorAt(i, Cc.setHex(piel[(Math.random() * 4) | 0])); }); cu.count = ca.count = pos.length; cu.frustumCulled = ca.frustumCulled = false; E.mundo.add(cu, ca);
  const mover = (t) => { pos.forEach(([x, y, z, q], i) => { const s = Math.max(0, Math.sin(t * 5 + q)) * 0.13; M4.makeTranslation(x, y + s, z); cu.setMatrixAt(i, M4); M4.makeTranslation(x, y + 0.5 + s, z); ca.setMatrixAt(i, M4); }); cu.instanceMatrix.needsUpdate = ca.instanceMatrix.needsUpdate = true; }; mover(0); E.vivos.push(mover);
  // carpas a rayas y puestos detrás
  for (let k = 0; k < 9; k++) { const x = -6 + k * (W + 12) / 8, z = k % 2 ? -9.5 : -11, c = col[k % 6]; const t = pon(new THREE.ConeGeometry(2.7, 2.1, 10), c, x, 4.1, z); t.rotation.y = k; pon(new THREE.CylinderGeometry(2.3, 2.3, 3, 10), k % 2 ? 0xf6f1e4 : 0xe9dcc3, x, 1.5, z); pon(new THREE.SphereGeometry(0.18, 8, 6), 0xffe98a, x, 5.25, z, true); }
  for (let k = 0; k < 8; k++) { const x = -5 + k * (W + 10) / 7, c = col[(k + 3) % 6]; pon(new THREE.ConeGeometry(2.6, 2, 10), c, x, 4, H + 10.5); pon(new THREE.CylinderGeometry(2.2, 2.2, 3, 10), 0xf1e8d6, x, 1.5, H + 10.5); }
  E.mundo.add(M.fusionar(g));
  // la noria, girando detrás
  const N = new THREE.Group(), R = 9.5; N.position.set(W * 0.72, 11.2, -21); const rueda = new THREE.Group(), fijo = new THREE.Group(); N.add(rueda, fijo); E.mundo.add(N);
  const pf = (p, geo, c, x, y, z, b = true) => { const o = new THREE.Mesh(geo, b ? new THREE.MeshBasicMaterial({ color: c, fog: false }) : new THREE.MeshLambertMaterial({ color: c, fog: false })); o.position.set(x, y, z); p.add(o); return o; };
  for (const z of [-0.7, 0.7]) { pf(rueda, new THREE.TorusGeometry(R, 0.13, 6, 48), 0xff5a8a, 0, 0, z); for (let k = 0; k < 6; k++) pf(rueda, new THREE.BoxGeometry(R * 2, 0.09, 0.09), 0x9aa6ff, 0, 0, z).rotation.z = k * Math.PI / 6; for (const s of [-1, 1]) { const q = pf(fijo, new THREE.CylinderGeometry(0.16, 0.2, 13, 8), 0x7a6ab0, s * 2.9, -5.6, z * 1.6, false); q.rotation.z = s * 0.46; } }
  const luces = []; for (let k = 0; k < 36; k++) { const a = k * Math.PI / 18; luces.push(pf(rueda, new THREE.SphereGeometry(0.17, 6, 5), 0xffffff, Math.cos(a) * R, Math.sin(a) * R, 0.85)); }
  const cab = []; for (let k = 0; k < 12; k++) { const q = new THREE.Group(); pf(q, new THREE.BoxGeometry(1.15, 0.75, 1.0), col[k % 6], 0, -0.75, 0, false); pf(q, new THREE.ConeGeometry(0.85, 0.5, 8), 0xf6f1e4, 0, 0.05, 0, false); N.add(q); cab.push(q); }
  E.vivos.push((t) => { rueda.rotation.z = t * 0.16; cab.forEach((q, k) => { const a = t * 0.16 + k * Math.PI / 6; q.position.set(Math.cos(a) * R, Math.sin(a) * R - 0.2, 0); }); luces.forEach((o, k) => o.material.color.setHex((k + Math.floor(t * 6)) % 3 ? 0x5a4a8a : [0xffe98a, 0xff7ab0, 0x8ae6ff][Math.floor(t * 0.8) % 3])); });
}

// El piloto sentado, con las manos en el volante y los pies en los pedales
const _p = new THREE.Vector3();
function sentar(u, giro, dt, t) {
  const p = u.piloto, J = p.userData.J;
  u.volante.rotation.y = -giro * 1.3;
  M.animarPersonaje(p, 0, dt); J.raiz.rotation.set(0, 0, 0); J.raiz.position.y = 0;
  if (p.userData.arma) { p.userData.arma.mano.visible = false; p.userData.arma.funda.visible = false; }
  for (const L of ['I', 'D']) { J['muslo' + L].rotation.set(L === 'I' ? 0.12 : -0.12, 0, 1.45); J['rodilla' + L].rotation.set(0, 0, -0.75); J['tobillo' + L].rotation.z = 0.15; }
  J.torso.rotation.x = giro * 0.12;
  u.carro.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) { _p.set(0, 0, i ? 0.21 : -0.21); u.volante.localToWorld(_p); J.pecho.worldToLocal(_p); mano(J, i, _p.clone(), new THREE.Vector3(-0.3, -1, i ? 0.8 : -0.8)); }
  J.cabeza.rotation.y -= giro * 0.4;
  // latigazo al recibir un golpe
  if (u.golpe > 0) { u.golpe = Math.max(0, u.golpe - dt * 2.4); J.cabeza.rotation.x += Math.sin(u.golpe * 14) * u.golpe * 0.6; J.torso.rotation.x += Math.sin(u.golpe * 12) * u.golpe * 0.25; J.cabeza.rotation.z += u.golpe * 0.4; }
  if (p.userData.real) p.userData.real.actualizar();
}

// ============================================================
//  Predicción
// ============================================================
export function crearPrediccion(vista, yo) {
  return {
    x: yo.x, y: yo.y, z: yo.z || 0, vx: yo.vx * 60, vy: yo.vy * 60, vz: yo.vz || 0, ang: yo.an || 0, vel: yo.ve || 0,
    turbo: yo.tu ? 0.5 : 0, cdTurbo: (yo.ct || 0) * COCHE.CD_TURBO, cdSalto: (yo.cs || 0) * COCHE.CD_SALTO,
    antA: false, antB: false, girando: 0, golpe: 0,
  };
}

export function pasoPropio(vista, p, entrada, dt) {
  const ev = pasoCoche(p, entrada, vista.init.mapa, dt, vista.tiempoJuegoAhora());
  for (const s of ev) {
    if (s === 'turbo') { sonido.fiu?.(1); vibrar(60); }
    if (s === 'salto') sonido.boing?.(0.7);
    if (s === 'pared') sonido.toc?.(0.5);
    if (s === 'seta') sonido.boing?.(1);
    if (s === 'rampa') { sonido.fiu?.(1); vibrar(80); }
  }
}

export function reconciliar(vista, p, yo, h) {
  const ex = yo.x - h.x, ey = yo.y - h.y, err = Math.hypot(ex, ey);
  let da = (yo.an || 0) - p.ang; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  if (err > 150 || Math.abs(da) > 1.2) { Object.assign(p, crearPrediccion(vista, yo)); vista.historial = []; return; }
  const k = err > 40 ? 0.3 : 0.12;
  p.x += ex * k; p.y += ey * k;
  p.ang += da * 0.15;
  // los choques con otros coches solo los ve el servidor: cogemos un poco de su velocidad
  p.vx += (yo.vx * 60 - h.vx) * k * 0.5; p.vy += (yo.vy * 60 - h.vy) * k * 0.5;
  p.vel += ((yo.ve || 0) - p.vel) * 0.1;
  for (const q of vista.historial) { q.x += ex * k; q.y += ey * k; }
}

const miFicha = (vista) => vista.cho.foto?.j.find((q) => q.id === vista.miId);
export function ocultarMandos(vista) { const f = vista.cho.foto; return !f || f.f !== 'juego' || !!miFicha(vista)?.mu; }

export function alEstado(vista, foto) {
  vista.cho.foto = foto;
  vista.init.mapa.aceiteDin = (foto.ad || []).map(([x, y, r]) => ({ x, y, r }));
}

// ============================================================
//  Dibujo
// ============================================================
const colorVida = (v) => (v > 60 ? '#5fe08a' : v > 30 ? '#ffd23f' : '#ff4d5e');
const corto = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
function pintarBarra(b, v) {
  if (b.v === v) return; b.v = v; const c = b.cv.getContext('2d'); c.clearRect(0, 0, 128, 20);
  c.fillStyle = '#14121f'; c.beginPath(); c.roundRect(0, 0, 128, 20, 9); c.fill(); c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.roundRect(4, 4, 120, 12, 6); c.fill();
  c.fillStyle = colorVida(v); c.beginPath(); c.roundRect(4, 4, Math.max(8, 120 * v / 100), 12, 6); c.fill(); b.tex.needsUpdate = true;
}

export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const C = vista.cho, E = C.E, f = C.foto, I = vista.init;
  if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000;
  const datos = new Map(f.j.map((q) => [q.id, q])), yoD = datos.get(vista.miId), muerto = !!(yoD && yoD.mu);
  const vistos = new Set(), donde = new Map();
  for (const p of estado.jugadores) {
    const d = datos.get(p.id);
    if (!d) continue;
    if (d.mu) continue;                         // ya ha explotado (lo quita el efecto "explota")
    vistos.add(p.id);
    let g = C.modelos.get(p.id);
    if (!g) { g = modeloCoche(vista, p.id); E.mundo.add(g); C.modelos.set(p.id, g); g.userData.vidaPiezas = 100; if (d.vi < 100) perderPiezas(C, g, d.vi); }
    // ángulo: el mío, el de la predicción; los demás, suavizado
    const mio = p.id === vista.miId, u = g.userData;
    let a;
    if (mio && vista.pred && !vista.pred.siguiendoServidor) a = vista.pred.ang;
    else { a = C.angs.get(p.id) ?? d.an; a += corto(d.an - a) * Math.min(1, dt * 14); }
    C.angs.set(p.id, a); donde.set(p.id, { x: p.x, y: p.y, z: p.z || 0, a });
    g.position.set(m(p.x), m(p.z || 0), m(p.y)); g.rotation.y = -a;
    u.carro.rotation.z = d.tu ? 0.05 : 0; u.carro.rotation.x = u.golpe > 0 ? Math.sin(u.golpe * 20) * u.golpe * 0.09 : 0;
    // escudo, ariete, vida y chispa de la pértiga
    u.burbuja.visible = !!d.es; if (d.es) u.burbuja.scale.setScalar(1 + Math.sin(t * 7) * 0.03); u.ariete.visible = !!d.ar; if (d.ar) u.ariete.position.x = Math.sin(t * 24) * 0.02;
    pintarBarra(u.barra, d.vi); u.barra.sp.visible = !mio; u.chispa.visible = !C.sinTecho && Math.random() < 0.6; u.chispa.scale.setScalar(0.6 + Math.random() * 0.8);
    if (d.vi < u.vidaPiezas) { u.vidaPiezas = d.vi; perderPiezas(C, g, d.vi); const k = 1 - (1 - d.vi / 100) * 0.45; u.mCol.color.copy(u.col).multiplyScalar(k); }
    humear(C, g, d.vi, dt);
    // el volante gira con el mío; en los demás, según cómo tuerce el coche
    let gv = 0; if (mio && !muerto) gv = vista.entrada?.x || 0; else gv = Math.max(-1, Math.min(1, corto(a - (u.antA ?? a)) / Math.max(dt, 0.008) / COCHE.GIRO));
    u.antA = a; u.gv = (u.gv || 0) + (gv - (u.gv || 0)) * Math.min(1, dt * 10);
    sentar(u, u.gv, dt, t);
    if (d.tu && Math.random() < 0.6) bola(C, m(p.x) - Math.cos(a) * 1.35, 0.4, m(p.y) - Math.sin(a) * 1.35, { color: Math.random() < 0.5 ? 0xff7a1a : 0xffe15a, tam: 0.45, crece: 0.7, dur: 0.3, sube: 0.3, luz: true, op: 0.9 });
  }
  for (const [id, g] of C.modelos) if (!vistos.has(id)) { E.mundo.remove(g); C.modelos.delete(id); }
  C.flechas.forEach((o, i) => { o.material.opacity = 0.6 + Math.sin(t * 6 + i) * 0.35; });
  const tj = f.f === 'juego' ? vista.tiempoJuegoAhora() : f.tj;
  (I.mapa.molinos || []).forEach((mo, i) => { C.molinos[i].rotation.y = -angMolino(mo, tj); });
  (I.mapa.barreras || []).forEach((b, i) => { const q = posBarrera(b, tj); C.barreras[i].position.x = m(q.x); C.barreras[i].position.z = m(q.y); });
  C.cajas.forEach((o, i) => { o.visible = !f.cj || !!f.cj[i]; o.rotation.y = t * 1.5 + i; o.position.y = 0.9 + Math.sin(t * 3 + i) * 0.12; });
  C.setas.forEach((st) => { st.luz = Math.max(0, st.luz - dt * 3); st.tapa.material.color.setHex(st.luz > 0 ? 0xffffff : 0xffd6ff); st.g.scale.setScalar(1 + st.luz * 0.12); });
  const ad = f.ad || [];
  while (C.aceiteDin.length < ad.length) { const o = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshLambertMaterial({ color: 0x0b0b10, emissive: 0x050508 })); o.rotation.x = -Math.PI / 2; E.mundo.add(o); C.aceiteDin.push(o); }
  C.aceiteDin.forEach((o, i) => { const q = ad[i]; o.visible = !!q; if (q) { o.position.set(m(q[0]), 0.018, m(q[1])); o.scale.setScalar(m(q[2])); } });
  moverRestos(C, dt); moverCorona(vista, f, dt, t);

  // ---- cámara: detrás de mi coche; si he explotado, detrás del rey ----
  let sigo = vista.miId; C.tMuerto = muerto ? (C.tMuerto || 0) + dt : 0;
  if (muerto && C.tMuerto > 2.2) { const vivos = f.j.filter((q) => !q.mu).sort((p, q) => q.vi - p.vi); sigo = f.rey && donde.has(f.rey) ? f.rey : donde.has(C.seguido) ? C.seguido : vivos[0] ? vivos[0].id : null; }
  if (sigo !== C.seguido) { C.seguido = sigo; if (muerto && donde.has(sigo)) C.camAng = donde.get(sigo).a; }
  const q = donde.get(sigo) || (C.ultima && sigo === vista.miId ? C.ultima : donde.get([...donde.keys()][0]));
  if (q) {
    if (sigo === vista.miId) C.ultima = { ...q };
    if (C.camAng === null) C.camAng = q.a;
    C.camAng += corto(q.a - C.camAng) * Math.min(1, dt * 4.2) + (muerto && sigo === vista.miId ? dt * 0.35 : 0);
    M.camaraTercera(E, q.x, q.y, q.z, C.camAng, -0.18, 6.2, 3.1, { x0: -20, y0: -20, x1: I.mapa.ancho + 20, y1: I.mapa.alto + 20 });
    if (C.temblor > 0) { C.temblor = Math.max(0, C.temblor - dt * 2.4); E.camera.position.x += (Math.random() - 0.5) * C.temblor * 0.5; E.camera.position.y += (Math.random() - 0.5) * C.temblor * 0.5; }
  }
  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, yoD, donde.get(vista.miId), sigo, W, H, dt, t);
  return true;
}

const pv = new THREE.Vector3();
function hudPantalla(ctx, vista, f, yoD, yo, sigo, W, H, dt, t) {
  const C = vista.cho, I = vista.init, base = Math.min(W, H), sala = vista.jugadoresSala;
  const nombre = (id) => (sala.get(id) || {}).nombre || '?';
  // al recibir un golpe, los bordes en rojo
  if (C.golpeVida > 0) { C.golpeVida = Math.max(0, C.golpeVida - dt * 1.8); const g = ctx.createRadialGradient(W / 2, H / 2, base * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62); g.addColorStop(0, 'rgba(255,30,40,0)'); g.addColorStop(1, `rgba(255,30,40,${Math.min(0.6, C.golpeVida * 0.6)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  // números de daño encima de los coches
  C.numeros = C.numeros.filter((q) => (q.t += dt) < 1.1);
  for (const q of C.numeros) { pv.set(q.x, 2.5 + q.t * 1.3, q.z).project(C.E.camera); if (pv.z < 1) M.rotulo(ctx, q.txt, (pv.x + 1) / 2 * W, (1 - pv.y) / 2 * H, (q.mio ? 25 : 18) * (1 + Math.max(0, 0.25 - q.t) * 2), q.color, Math.min(1, (1.1 - q.t) * 2)); }
  // ---- mi vida, arriba y en grande ----
  if (yoD && !yoD.mu) {
    C.vidaVista += (yoD.vi - C.vidaVista) * Math.min(1, dt * 5);
    const w = Math.min(330, W * 0.36), h = 20, x = (W - w) / 2, y = 40, soyRey = f.rey === vista.miId;
    ctx.save(); ctx.fillStyle = '#14121f'; ctx.beginPath(); ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 14); ctx.fill(); if (soyRey) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12 + Math.sin(t * 6) * 6; ctx.stroke(); ctx.shadowBlur = 0; }
    ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.roundRect(x, y, Math.max(20, w * C.vidaVista / 100), h, 10); ctx.fill(); ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, y, 0, y + h), cv = colorVida(yoD.vi); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, cv); g.addColorStop(1, cv); ctx.fillStyle = g; ctx.globalAlpha = yoD.vi <= 30 ? 0.7 + Math.sin(t * 12) * 0.3 : 1; ctx.beginPath(); ctx.roundRect(x, y, Math.max(20, w * yoD.vi / 100), h, 10); ctx.fill(); ctx.restore();
    M.rotulo(ctx, `${soyRey ? '👑' : '🔧'} ${yoD.vi}`, W / 2, y + h / 2 + 1, 16);
    if (soyRey) M.rotulo(ctx, '¡ERES EL REY! Van a por ti', W / 2, y + 36, 13, '#ffd23f');
    if (yoD.ar) M.rotulo(ctx, '🔩 ARIETE: tus golpes duelen casi el doble', W / 2, H - 22, 14, '#e3e8ee'); else if (yoD.es && f.f === 'juego') M.rotulo(ctx, '🛡️ Escudo: no te pueden hacer daño', W / 2, H - 22, 14, '#7ae0ff');
  } else if (yoD && yoD.mu && f.f === 'juego') {
    if (C.tMuerto <= 2.2) { M.rotulo(ctx, '💥 ¡TU COCHE HA EXPLOTADO!', W / 2, H * 0.3, base * 0.09, '#ff7a3c'); }
    else { const d = f.j.find((q) => q.id === sigo); M.rotulo(ctx, sigo === f.rey ? `👑 Viendo al rey: ${nombre(sigo)}` : `🎥 Viendo a ${nombre(sigo)}`, W / 2, 48, 17, '#ffd23f'); if (d) M.barra(ctx, W / 2 - 90, 62, 180, 12, d.vi / 100, colorVida(d.vi)); M.rotulo(ctx, 'Estás eliminado: ves la partida desde detrás de quien tiene más vida', W / 2, H - 22, 13, '#cfd2ff'); }
  }
  // ---- lista de vidas (derecha) ----
  const l = [...f.j].sort((a, b) => b.vi - a.vi || (f.pts[b.id] || 0) - (f.pts[a.id] || 0)), al = Math.min(17, (H * 0.5) / Math.max(1, l.length));
  l.forEach((q, i) => {
    const y = 66 + i * al, x = W - 132, mio = q.id === vista.miId; ctx.globalAlpha = q.mu ? 0.45 : 1;
    ctx.fillStyle = 'rgba(15,12,30,0.55)'; ctx.beginPath(); ctx.roundRect(x - 8, y - al / 2 + 0.5, 134, al - 1, 6); ctx.fill();
    ctx.fillStyle = (sala.get(q.id) || {}).color || '#ccc'; ctx.beginPath(); ctx.arc(x + 3, y, 4.5, 0, 7); ctx.fill();
    M.rotulo(ctx, `${q.mu ? '💥 ' : q.id === f.rey ? '👑 ' : ''}${nombre(q.id)}`.slice(0, 12), x + 12, y, Math.min(12, al - 3), mio ? '#ffd23f' : '#ffffff', q.mu ? 0.5 : 1, 'left');
    if (!q.mu) M.barra(ctx, x + 84, y - 3.5, 38, 7, q.vi / 100, colorVida(q.vi)); ctx.globalAlpha = 1;
  });
  radar(ctx, vista, f, yo, W, H, t);
  // ---- avisos ----
  if (f.f === 'juego' && !f.rey && f.tj > 1 && f.tj < 4) M.rotulo(ctx, 'Todavía no hay rey: todos a tope', W / 2, 78, 13, '#cfd2ff', 0.8);
  if (f.f === 'juego' && !f.su && f.tj > (I.subita || 80) - 6) M.rotulo(ctx, `⚡ MUERTE SÚBITA en ${Math.max(1, Math.ceil((I.subita || 80) - f.tj))}…`, W / 2, H * 0.24, base * 0.055, '#ff9f1c', 0.7 + Math.sin(t * 10) * 0.3);
  if (f.su && f.f === 'juego') M.rotulo(ctx, '⚡ MUERTE SÚBITA', W - 12, H * 0.5 + 84, 13, '#ff6b5e', 0.6 + Math.sin(t * 8) * 0.4, 'right');
  if (f.f === 'cuenta') {
    ctx.fillStyle = 'rgba(10,5,30,0.62)'; ctx.fillRect(0, H * 0.22, W, H * 0.46);
    M.rotulo(ctx, `Ronda ${f.rn}/${I.totalRondas}`, W / 2, H * 0.29, base * 0.05, '#ffd23f');
    M.rotulo(ctx, '¡GANA EL ÚLTIMO COCHE QUE NO EXPLOTE!', W / 2, H * 0.375, base * 0.056);
    M.rotulo(ctx, 'Dale a los demás con el MORRO de tu coche. Por detrás y por los lados no haces daño', W / 2, H * 0.445, base * 0.037, '#ffd9a0');
    M.rotulo(ctx, 'Las paredes y los obstáculos también te quitan vida', W / 2, H * 0.5, base * 0.034, '#cccccc');
    M.rotulo(ctx, String(Math.max(1, Math.ceil(3.5 - f.tf))), W / 2, H * 0.6, base * 0.1);
  }
  if ((f.f === 'finRonda' && f.tf > 1.6) || f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,5,30,0.82)'; ctx.beginPath(); ctx.roundRect(W * 0.24, H * 0.1, W * 0.52, H * 0.8, 18); ctx.fill();
    M.rotulo(ctx, f.gana && vista.init.porEquipos ? `🏆 ¡Ronda para los ${vista.jugadoresSala.get(f.gana)?.equipo === 'azul' ? 'AZULES' : 'ROJOS'}!` : f.gana ? `🏆 ¡${nombre(f.gana)} es el último en pie!` : '¡Han explotado todos!', W / 2, H * 0.18, base * 0.055, '#ffd23f');
    M.rotulo(ctx, f.f === 'fin' ? 'Resultado final' : `Ronda ${f.rn} de ${I.totalRondas}`, W / 2, H * 0.245, base * 0.036, '#cfd2ff');
    const e = Object.entries(f.pts).sort((a, b) => b[1] - a[1]), al2 = Math.min(base * 0.065, (H * 0.58) / e.length); e.forEach(([id, p], i) => M.rotulo(ctx, `${i + 1}º ${nombre(id)} · ${p} pts`, W / 2, H * 0.32 + i * al2, Math.min(base * 0.044, al2 * 0.75), id === vista.miId ? '#ffd23f' : '#ffffff'));
  }
  C.avisos = C.avisos.filter((q) => (q.t += dt) < q.dur);
  if (f.f === 'juego') C.avisos.slice(-3).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, (C.tMuerto > 0 && C.tMuerto <= 2.2 ? H * 0.42 : 98) + i * 20, 15, q.color, Math.min(1, (q.dur - q.t) * 2)));
}

// Radar arriba a la izquierda: toda la pista con los coches
function radar(ctx, vista, f, yo, W, H, t) {
  const map = vista.init.mapa, ancho = Math.min(148, W * 0.17), k = ancho / map.ancho, alto = map.alto * k, x0 = 10, y0 = 34;
  ctx.save(); ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(20,15,40,0.9)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, ancho + 8, alto + 8, 8); ctx.fill(); ctx.stroke();
  ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.fillStyle = '#f72585'; for (const c of map.setas || []) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill(); }
  const tj = vista.tiempoJuegoAhora();
  ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 30; for (const mo of map.molinos || []) { const a = angMolino(mo, tj); ctx.beginPath(); ctx.moveTo(mo.x - Math.cos(a) * mo.largo, mo.y - Math.sin(a) * mo.largo); ctx.lineTo(mo.x + Math.cos(a) * mo.largo, mo.y + Math.sin(a) * mo.largo); ctx.stroke(); }
  ctx.fillStyle = '#ff9f1c'; for (const b of map.barreras || []) { const q = posBarrera(b, tj); ctx.fillRect(q.x - b.w / 2, q.y - b.h / 2, b.w, b.h); }
  ctx.fillStyle = '#ffd23f'; (map.cajas || []).forEach((c, i) => { if (!f.cj || f.cj[i]) ctx.fillRect(c.x - 32, c.y - 32, 64, 64); });
  ctx.fillStyle = '#3a86ff'; for (const r of map.rampas || []) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  ctx.fillStyle = '#0b0b10'; for (const a of map.aceite) { ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffd23f'; for (const fl of map.flechas) ctx.fillRect(fl.x - fl.w / 2, fl.y - fl.h / 2, fl.w, fl.h);
  for (const q of f.j) {
    if (q.mu) continue; const info = vista.jugadoresSala.get(q.id) || { color: '#ccc' };
    if (q.id === f.rey) { ctx.fillStyle = `rgba(255,210,63,${0.45 + Math.sin(t * 6) * 0.2})`; ctx.beginPath(); ctx.arc(q.x, q.y, 100, 0, 7); ctx.fill(); }
    if (q.id !== vista.miId) { ctx.fillStyle = info.color; ctx.globalAlpha = 0.95; ctx.beginPath(); ctx.arc(q.x, q.y, 54, 0, 7); ctx.fill(); }
    if (q.id === f.rey) { ctx.font = '110px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👑', q.x, q.y - 70); }
  }
  ctx.globalAlpha = 1;
  if (yo) { const ang = yo.a; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(yo.x + Math.cos(ang) * 90, yo.y + Math.sin(ang) * 90); ctx.lineTo(yo.x + Math.cos(ang + 2.5) * 58, yo.y + Math.sin(ang + 2.5) * 58); ctx.lineTo(yo.x + Math.cos(ang - 2.5) * 58, yo.y + Math.sin(ang - 2.5) * 58); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.cho.avisos.push({ txt, color, t: 0, dur }); }

export function efecto(vista, e) {
  const C = vista.cho, E = C.E;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const soyYo = e.id === vista.miId;
  switch (e.t) {
    case 'ronda': {
      vista.pred = null; C.camAng = null; C.ultima = null; C.seguido = null; C.vidaVista = 100; C.avisos = [];
      for (const g of C.modelos.values()) E.mundo.remove(g); C.modelos.clear(); C.angs.clear(); for (const q of C.restos) q.o.parent?.remove(q.o); C.restos = [];
      if (e.mapa && e.mapa.tema !== vista.init.mapa.tema) { vista.init.mapa = e.mapa; construir(vista); }
      return true;
    }
    case 'ya': aviso(vista, '¡A chocar!', '#ffd23f', 1.5); sonido.pitido?.(); return true;
    case 'seCae': C.avisos.push({ txt: e.id === vista.miId ? '¡Te has caído por el borde!' : `${vista.jugadoresSala.get(e.id)?.nombre || '?'} se ha caído de la azotea`, color: '#ffb0a0', t: 0, dur: 2.4 }); sonido.fiu?.(0.9); return true;
    case 'choque': M.chispas(E, e.x, e.y, 0xffe9a8, Math.round(4 + e.f * 12), 0.6); sonido.pum?.(0.35 + e.f * 0.65); return true;
    case 'dano': {
      const g = C.modelos.get(e.id), mia = e.de === vista.miId;
      if (g) { abollar(g, C.angs.get(e.id) ?? 0, e.a, e.d); g.userData.golpe = 1; }
      C.numeros.push({ x: m(e.x), z: m(e.y), t: 0, txt: `-${e.d}`, color: soyYo ? '#ff5a5a' : mia ? '#ffe15a' : '#ffffff', mio: soyYo || mia });
      M.chispas(E, e.x + Math.cos(e.a) * 40, e.y + Math.sin(e.a) * 40, 0xff9f1c, 5, 0.7);
      if (soyYo) { C.golpeVida = Math.min(1, 0.45 + e.d / 22); C.temblor = Math.min(0.8, 0.25 + e.d / 30); vibrar(e.d > 8 ? 140 : 60); if (e.p) sonido.pum?.(0.5); } else if (mia) { C.temblor = Math.max(C.temblor || 0, 0.25); vibrar(50); }
      return true;
    }
    case 'escudo': M.chispas(E, e.x, e.y, 0x7ae0ff, 10, 0.9); sonido.boing?.(0.4); return true;
    case 'explota': {
      const g = C.modelos.get(e.id); if (g) { explotar(vista, g, m(e.x), m(e.y)); C.modelos.delete(e.id); }
      sonido.boom?.(1); C.temblor = Math.max(C.temblor || 0, soyYo ? 1.3 : 0.7); if (soyYo) vibrar([200, 60, 300]);
      const q = e.rey ? '👑 ¡EL REY HA CAÍDO!' : '💥';
      if (soyYo) aviso(vista, e.de ? `💥 ${nombre(e.de)} te ha reventado el coche` : '💥 Has reventado tú solo', '#ff8080', 3);
      else if (e.de === vista.miId) aviso(vista, `${q} Has reventado a ${nombre(e.id)}: +${e.rey ? 3 : 1}`, '#80ed99', 3);
      else aviso(vista, `${q} ${e.de ? `${nombre(e.de)} ha reventado a ${nombre(e.id)}` : `${nombre(e.id)} ha explotado`} · quedan ${e.quedan}`, e.rey ? '#ffd23f' : '#ffffff', 3);
      return true;
    }
    case 'rey': aviso(vista, soyYo ? '👑 ¡Ahora el rey eres tú!' : `👑 ${nombre(e.id)} es el rey: tiene más vida que nadie`, '#ffd23f', 2.4); sonido.poder?.('rey', 0.7); return true;
    case 'subita': aviso(vista, '⚡ ¡MUERTE SÚBITA! Los golpes duelen más', '#ff6b5e', 4); sonido.alarma?.(); vibrar(250); return true;
    case 'turbo': if (!soyYo) sonido.fiu?.(0.4); return true;
    case 'seta': {
      let mejor = null, dm = 1e9; (vista.init.mapa.setas || []).forEach((st, i) => { const d = Math.hypot(st.x - e.x, st.y - e.y); if (d < dm) { dm = d; mejor = i; } });
      if (mejor !== null) C.setas[mejor].luz = 1;
      M.chispas(E, e.x, e.y, 0xf72585, 8, 0.8); if (!soyYo) sonido.boing?.(0.5);
      return true;
    }
    case 'molino': M.chispas(E, e.x, e.y, 0xff6b00, 10, 0.8); sonido.pum?.(0.8); if (soyYo) vibrar(150); return true;
    case 'caja': {
      sonido.poder?.('caja', 1);
      const TXT = { reparar: '🔧 ¡Reparado! +25 de vida', escudo: '🛡️ ¡Escudo durante 5 s!', ariete: '🔩 ¡ARIETE! Tus golpes duelen casi el doble', aceite: '🛢️ ¡Has soltado aceite detrás!', turbo: '🔥 ¡Turbo!' };
      if (soyYo) aviso(vista, TXT[e.premio] || '¡Caja sorpresa!', '#ffd23f', 2);
      if (e.premio === 'reparar') C.numeros.push({ x: m(e.x), z: m(e.y), t: 0, txt: '+25', color: '#5fe08a', mio: soyYo });
      return true;
    }
    case 'finRonda': sonido.gol?.(); return true;
    default: return false;
  }
}

export function hud(vista) {
  const f = vista.cho.foto;
  if (!f) return '';
  return `<span>🚗 Ronda ${f.rn}/${vista.init.totalRondas}</span><span class="guion">·</span><span>Quedan ${f.j.filter((q) => !q.mu).length}</span>`;
}

export function estadoBotones(vista) {
  const yo = miFicha(vista);
  if (!yo || yo.mu) return null;
  return { a: { texto: '🔥 TURBO', recarga: yo.ct, resaltado: !yo.ct }, b: { texto: 'SALTO', recarga: yo.cs } };
}
