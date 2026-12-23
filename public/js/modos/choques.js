// ============================================================
//  modos/choques.js — COCHES DE CHOQUE en 3D (tercera persona)
// ------------------------------------------------------------
//  · la pista: suelo de chapa, vallas acolchadas, techo de rejilla
//    eléctrica (las pértigas de los coches echan chispas), luces
//    de feria, columnas, flechas de turbo y manchas de aceite
//  · coches: el de cada uno con su color y su cara al volante;
//    los de la policía, blancos y azules con sirena
//  · cámara detrás de tu coche, que gira con él
//  · predicción con la misma física que el servidor (choques.mjs)
// ============================================================

import * as M from '../motor3d.js';
import { COCHE, pasoCoche, angMolino, posBarrera } from '../compartido/choques.mjs';
import { mano } from '../avatar3d-gestos.js';
import { sonido, vibrar } from '../audio.js';

const { THREE } = M;
const m = M.m;
const ALTO_TECHO = 5;

export function iniciar(vista) {
  vista.cho = { E: M.escena3d(), foto: null, modelos: new Map(), angs: new Map(), avisos: [], camAng: null, roles: new Map() };
  construir(vista);
}

export function construir(vista) {
  const C = vista.cho, E = C.E, mapa = vista.init.mapa;
  M.limpiar(E);
  C.modelos.clear(); C.angs.clear();
  vista.mapa = mapa;
  const W = m(mapa.ancho), H = m(mapa.alto);
  E.scene.background = new THREE.Color('#120c24');
  E.scene.fog = new THREE.Fog('#120c24', 30, 90);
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
  // techo de rejilla eléctrica
  const cvr = document.createElement('canvas'); cvr.width = cvr.height = 64; const cr = cvr.getContext('2d');
  cr.strokeStyle = 'rgba(180,190,210,0.9)'; cr.lineWidth = 3; cr.strokeRect(0, 0, 64, 64);
  const texR = new THREE.CanvasTexture(cvr); texR.wrapS = texR.wrapT = THREE.RepeatWrapping; texR.repeat.set(W / 1.5, H / 1.5);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: texR, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  techo.rotation.x = Math.PI / 2; techo.position.set(W / 2, ALTO_TECHO, H / 2); E.mundo.add(techo);
  // columnas con rayas
  const deco = new THREE.Group();
  for (const col of mapa.columnas) {
    const r = m(col.r);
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

// ------------------------------------------------------------
//  El coche (con su conductor y la pértiga al techo)
// ------------------------------------------------------------
export function modeloCoche(vista, id, poli) {
  const info = vista.jugadoresSala.get(id) || { color: '#ccc', nombre: '?' };
  const g = new THREE.Group();
  const col = poli ? 0xf4f4f4 : new THREE.Color(info.color).getHex();
  const L = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e });
  const carro = new THREE.Group(); g.add(carro);
  // base y goma
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 0.35, 28), L(col)); base.scale.set(1.15, 1, 0.9); base.position.y = 0.32; carro.add(base);
  const goma = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.16, 10, 32), L(0x151515)); goma.rotation.x = Math.PI / 2; goma.scale.set(1.15, 0.9, 1); goma.position.y = 0.3; carro.add(goma);
  // carrocería: morro delante, respaldo detrás
  const morro = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), L(col)); morro.scale.set(1.1, 0.7, 1.1); morro.position.set(0.55, 0.48, 0); carro.add(morro);
  const resp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 1.3), L(col)); resp.position.set(-0.78, 0.68, 0); carro.add(resp);
  const asiento = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, 0.9), L(0x222222)); asiento.position.set(-0.35, 0.55, 0); carro.add(asiento);
  // volante: gira de verdad y el piloto lo lleva cogido con las dos manos
  const columna = new THREE.Group(); columna.position.set(0.24, 1.0, 0); columna.rotation.z = 0.95; carro.add(columna);
  const volante = new THREE.Group(); columna.add(volante); const aro = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 8, 20), L(0x111111)); aro.rotation.x = Math.PI / 2; const ra = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.4), L(0x9aa3ad)); volante.add(aro, ra);
  // pértiga y chispa
  const pertiga = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, ALTO_TECHO - 1.1, 6), L(0xbfc4cc)); pertiga.position.set(-0.85, 1.1 + (ALTO_TECHO - 1.1) / 2, 0); carro.add(pertiga);
  const chispa = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9be7ff })); chispa.position.set(-0.85, ALTO_TECHO - 0.05, 0); carro.add(chispa);
  if (poli) {
    for (const z of [-0.5, 0.5]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.12), L(0x1d4ed8)); r.position.set(0.3, 0.5, z * 1.6); carro.add(r); }
    const sirR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); sirR.position.set(-0.75, 1.32, 0.18); carro.add(sirR);
    const sirA = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0x2a5bff })); sirA.position.set(-0.75, 1.32, -0.18); carro.add(sirA);
    g.userData.sirena = [sirR, sirA];
  } else {
    const num = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: 0xffffff })); num.position.set(0.95, 0.62, 0); num.rotation.y = Math.PI / 2; carro.add(num);
  }
  // el conductor (con su cara) sentado
  const piloto = M.crearPersonaje(info.color, info.nombre, poli ? '#8fb8ff' : '#ffffff', info.quien);
  M.vestirJugador(piloto, info);   // su outfit del vestíbulo
  piloto.scale.setScalar(0.9); piloto.position.set(-0.34, -0.03, 0);
  carro.add(piloto);
  g.userData.carro = carro; g.userData.chispa = chispa; g.userData.piloto = piloto; g.userData.volante = volante;
  return g;
}

// El piloto sentado, con las manos en el volante y los pies en los pedales
const _p = new THREE.Vector3();
function sentar(u, giro, dt, t, mareo) {
  const p = u.piloto, J = p.userData.J;
  u.volante.rotation.y = -giro * 1.3;
  M.animarPersonaje(p, 0, dt); J.raiz.rotation.set(0, 0, 0); J.raiz.position.y = 0;
  if (p.userData.arma) { p.userData.arma.mano.visible = false; p.userData.arma.funda.visible = false; }
  for (const L of ['I', 'D']) { J['muslo' + L].rotation.set(L === 'I' ? 0.12 : -0.12, 0, 1.45); J['rodilla' + L].rotation.set(0, 0, -0.75); J['tobillo' + L].rotation.z = 0.15; }
  J.torso.rotation.x = giro * 0.12;
  u.carro.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) { _p.set(0, 0, i ? 0.21 : -0.21); u.volante.localToWorld(_p); J.pecho.worldToLocal(_p); mano(J, i, _p.clone(), new THREE.Vector3(-0.3, -1, i ? 0.8 : -0.8)); }
  J.cabeza.rotation.y -= giro * 0.4;
  if (mareo) { J.cabeza.rotation.x = Math.sin(t * 9) * 0.4; J.cabeza.rotation.z = Math.cos(t * 9) * 0.35; J.torso.rotation.x = Math.sin(t * 9) * 0.2; }
  if (p.userData.real) p.userData.real.actualizar();
}

// ============================================================
//  Predicción
// ============================================================
export function crearPrediccion(vista, yo) {
  return {
    x: yo.x, y: yo.y, z: yo.z || 0, vx: yo.vx * 60, vy: yo.vy * 60, vz: yo.vz || 0, ang: yo.an || 0, vel: yo.ve || 0,
    turbo: yo.tu ? 0.5 : 0, cdTurbo: (yo.ct || 0) * COCHE.CD_TURBO, cdSalto: (yo.cs || 0) * COCHE.CD_SALTO,
    antA: false, antB: false, girando: 0, vmax: yo.rol === 'p' ? COCHE.VMAX * 1.06 : COCHE.VMAX,
  };
}

export function pasoPropio(vista, p, entrada, dt) {
  const yo = vista.cho.foto?.j.find((q) => q.id === vista.miId);
  p.lento = yo && yo.le ? 0.2 : 0;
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

export function ocultarMandos(vista) { const f = vista.cho.foto; return !f || f.f !== 'juego'; }

export function alEstado(vista, foto) {
  vista.cho.foto = foto;
  vista.init.mapa.aceiteDin = (foto.ad || []).map(([x, y, r]) => ({ x, y, r }));
}

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const C = vista.cho, E = C.E, f = C.foto, I = vista.init;
  if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000;
  const datos = new Map(f.j.map((q) => [q.id, q]));
  const vistos = new Set();
  let yoPos = null, yoAng = 0;
  for (const p of estado.jugadores) {
    const d = datos.get(p.id);
    if (!d) continue;
    vistos.add(p.id);
    const poli = d.rol === 'p';
    const clave = `${p.id}:${d.rol}`;
    let g = C.modelos.get(p.id);
    if (!g || g.userData.clave !== clave) {
      if (g) E.mundo.remove(g);
      g = modeloCoche(vista, p.id, poli); g.userData.clave = clave;
      E.mundo.add(g); C.modelos.set(p.id, g);
    }
    // ángulo: el mío, el de la predicción; los demás, suavizado
    const mio = p.id === vista.miId;
    let a;
    if (mio && vista.pred && !vista.pred.siguiendoServidor) a = vista.pred.ang;
    else {
      a = C.angs.get(p.id) ?? d.an;
      let dif = d.an - a; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
      a += dif * Math.min(1, dt * 14); C.angs.set(p.id, a);
    }
    if (mio) { yoPos = p; yoAng = a; }
    g.position.set(m(p.x), m(p.z || 0), m(p.y));
    g.rotation.y = -a;
    const u = g.userData;
    u.carro.rotation.z = d.tu ? -0.06 : 0;
    // escudo (parpadea) y sirena
    g.visible = !d.es || Math.floor(t * 10) % 2 === 0 || d.gi;
    if (u.sirena) { const on = Math.floor(t * 6) % 2; u.sirena[0].visible = !!on; u.sirena[1].visible = !on; }
    u.chispa.visible = Math.random() < 0.6; u.chispa.scale.setScalar(0.6 + Math.random() * 0.8);
    // el volante gira con el mío; en los demás, según cómo tuerce el coche
    let gv = 0; if (mio) gv = vista.entrada?.x || 0; else { let da = a - (u.antA ?? a); while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; gv = Math.max(-1, Math.min(1, da / Math.max(dt, 0.008) / COCHE.GIRO)); }
    u.antA = a; u.gv = (u.gv || 0) + (gv - (u.gv || 0)) * Math.min(1, dt * 10);
    sentar(u, u.gv, dt, t, d.gi);
    if (d.tu && Math.random() < 0.5) M.chispas(E, p.x - Math.cos(a) * 50, p.y - Math.sin(a) * 50, 0xff9f1c, 1, 0.4);
  }
  for (const [id, g] of C.modelos) if (!vistos.has(id)) { E.mundo.remove(g); C.modelos.delete(id); }
  C.flechas.forEach((o, i) => { o.material.opacity = 0.6 + Math.sin(t * 6 + i) * 0.35; });
  const tj = vista.tiempoJuegoAhora();
  (I.mapa.molinos || []).forEach((mo, i) => { C.molinos[i].rotation.y = -angMolino(mo, f.f === 'juego' ? tj : f.tj); });
  (I.mapa.barreras || []).forEach((b, i) => { const q = posBarrera(b, f.f === 'juego' ? tj : f.tj); C.barreras[i].position.x = m(q.x); C.barreras[i].position.z = m(q.y); });
  C.cajas.forEach((o, i) => { o.visible = !f.cj || !!f.cj[i]; o.rotation.y = t * 1.5 + i; o.position.y = 0.9 + Math.sin(t * 3 + i) * 0.12; });
  C.setas.forEach((st) => { st.luz = Math.max(0, st.luz - dt * 3); st.tapa.material.color.setHex(st.luz > 0 ? 0xffffff : 0xffd6ff); st.g.scale.setScalar(1 + st.luz * 0.12); });
  // aceite que sueltan los ladrones
  const ad = f.ad || [];
  while (C.aceiteDin.length < ad.length) { const o = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshLambertMaterial({ color: 0x0b0b10, emissive: 0x050508 })); o.rotation.x = -Math.PI / 2; E.mundo.add(o); C.aceiteDin.push(o); }
  C.aceiteDin.forEach((o, i) => { const q = ad[i]; o.visible = !!q; if (q) { o.position.set(m(q[0]), 0.018, m(q[1])); o.scale.setScalar(m(q[2])); } });
  // cámara detrás de mi coche (gira con él, con un poco de retraso)
  if (yoPos) {
    if (C.camAng === null) C.camAng = yoAng;
    let dif = yoAng - C.camAng; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
    C.camAng += dif * Math.min(1, dt * 5);
    M.camaraTercera(E, yoPos.x, yoPos.y, yoPos.z || 0, C.camAng, -0.18, 6.4, 3.1, { x0: -20, y0: -20, x1: I.mapa.ancho + 20, y1: I.mapa.alto + 20 });
  }
  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, datos.get(vista.miId), yoPos, yoAng, W, H, dt, t);
  return true;
}

function hudPantalla(ctx, vista, f, yoD, yo, ang, W, H, dt, t) {
  const C = vista.cho, I = vista.init, base = Math.min(W, H);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  if (yoD) {
    const poli = yoD.rol === 'p';
    M.rotulo(ctx, poli ? '🚓 POLICÍA: ¡choca contra los ladrones!' : '🏃 LADRÓN: ¡que no te pillen!', W - 12, 70, 14, poli ? '#8fb8ff' : '#ffd23f', 1, 'right');
    M.rotulo(ctx, `⭐ ${f.pts[vista.miId] || 0} puntos`, W - 12, 90, 13, '#80ed99', 1, 'right');
    if (yoD.gi) M.rotulo(ctx, '💫 ¡Te han pillado! Dando vueltas…', W / 2, H * 0.3, base * 0.055, '#ff8080');
    else if (yoD.es && !poli) M.rotulo(ctx, '🛡️ Escudo: ¡escapa!', W / 2, H * 0.3, base * 0.045, '#80ed99', 0.7 + Math.sin(t * 10) * 0.3);
    if (yoD.le) M.rotulo(ctx, '📡 ¡Vas lento!', W / 2, H * 0.36, base * 0.04, '#ff8080');
  }
  radar(ctx, vista, f, yo, ang, W, H, t);
  if (f.f === 'cuenta') {
    ctx.fillStyle = 'rgba(10,5,30,0.55)'; ctx.fillRect(0, H * 0.22, W, H * 0.4);
    M.rotulo(ctx, `Ronda ${f.rn}/${I.totalRondas}`, W / 2, H * 0.3, base * 0.05, '#ffd23f');
    M.rotulo(ctx, yoD && yoD.rol === 'p' ? '🚓 Eres POLICÍA: choca contra todos los ladrones que puedas' : '🏃 Eres LADRÓN: escapa de la policía (cada segundo libre suma)', W / 2, H * 0.42, base * 0.04);
    M.rotulo(ctx, 'Pulgar en el volante: el coche acelera y lo giras. El botón de encima cambia entre adelante y marcha atrás', W / 2, H * 0.49, base * 0.032, '#cccccc');
    M.rotulo(ctx, String(Math.max(1, Math.ceil(3.5 - f.tf))), W / 2, H * 0.58, base * 0.08);
  }
  if (f.f === 'finRonda' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,5,30,0.8)'; ctx.fillRect(W * 0.2, H * 0.12, W * 0.6, H * 0.76);
    M.rotulo(ctx, f.f === 'fin' ? '🏆 Resultado final' : `Fin de la ronda ${f.rn}`, W / 2, H * 0.2, base * 0.055, '#ffd23f');
    Object.entries(f.pts).sort((a, b) => b[1] - a[1]).forEach(([id, p], i) => M.rotulo(ctx, `${i + 1}º ${nombre(id)} · ${p} pts`, W / 2, H * 0.3 + i * base * 0.06, base * 0.04, id === vista.miId ? '#ffd23f' : '#ffffff'));
  }
  C.avisos = C.avisos.filter((q) => (q.t += dt) < q.dur);
  C.avisos.slice(-3).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, H * 0.14 + i * 20, 14, q.color, Math.min(1, (q.dur - q.t) * 2)));
}

// Radar arriba a la izquierda: toda la pista con los coches
function radar(ctx, vista, f, yo, ang, W, H, t) {
  const map = vista.init.mapa, ancho = Math.min(148, W * 0.17), k = ancho / map.ancho, alto = map.alto * k, x0 = 10, y0 = 34;
  ctx.save(); ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(20,15,40,0.9)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, ancho + 8, alto + 8, 8); ctx.fill(); ctx.stroke();
  ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.fillStyle = '#5c6070'; for (const c of map.columnas) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f72585'; for (const c of map.setas || []) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill(); }
  const tj = vista.tiempoJuegoAhora();
  ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 40; for (const mo of map.molinos || []) { const a = angMolino(mo, tj); ctx.beginPath(); ctx.moveTo(mo.x - Math.cos(a) * mo.largo, mo.y - Math.sin(a) * mo.largo); ctx.lineTo(mo.x + Math.cos(a) * mo.largo, mo.y + Math.sin(a) * mo.largo); ctx.stroke(); }
  ctx.fillStyle = '#ff9f1c'; for (const b of map.barreras || []) { const q = posBarrera(b, tj); ctx.fillRect(q.x - b.w / 2, q.y - b.h / 2, b.w, b.h); }
  ctx.fillStyle = '#ffd23f'; (map.cajas || []).forEach((c, i) => { if (!f.cj || f.cj[i]) ctx.fillRect(c.x - 40, c.y - 40, 80, 80); });
  ctx.fillStyle = '#3a86ff'; for (const r of map.rampas || []) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  ctx.fillStyle = '#0b0b10'; for (const a of map.aceite) { ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffd23f'; for (const fl of map.flechas) ctx.fillRect(fl.x - fl.w / 2, fl.y - fl.h / 2, fl.w, fl.h);
  for (const q of f.j) {
    if (q.id === vista.miId) continue;
    const info = vista.jugadoresSala.get(q.id) || { color: '#ccc' };
    ctx.fillStyle = q.rol === 'p' ? (Math.floor(t * 6) % 2 ? '#ff2a2a' : '#2a5bff') : info.color;
    ctx.globalAlpha = q.gi ? 0.4 : 0.95;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.rol === 'p' ? 75 : 60, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (yo) { ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(yo.x + Math.cos(ang) * 110, yo.y + Math.sin(ang) * 110); ctx.lineTo(yo.x + Math.cos(ang + 2.5) * 70, yo.y + Math.sin(ang + 2.5) * 70); ctx.lineTo(yo.x + Math.cos(ang - 2.5) * 70, yo.y + Math.sin(ang - 2.5) * 70); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.cho.avisos.push({ txt, color, t: 0, dur }); }

export function efecto(vista, e) {
  const C = vista.cho, E = C.E;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const soyYo = e.id === vista.miId;
  switch (e.t) {
    case 'ronda': {
      vista.pred = null; C.camAng = null;
      const soyPoli = (e.polis || []).includes(vista.miId);
      aviso(vista, soyPoli ? '🚓 ¡Esta ronda eres POLICÍA!' : `🚓 Policías: ${(e.polis || []).map(nombre).join(', ')}`, '#8fb8ff', 4);
      return true;
    }
    case 'ya': aviso(vista, '¡Arranca!', '#ffd23f', 1.5); sonido.pitido?.(); return true;
    case 'pillado':
      M.chispas(E, e.x, e.y, 0xffd23f, 18, 1);
      if (soyYo) { vibrar(350); aviso(vista, `🚓 ¡${nombre(e.de)} te ha pillado!`, '#ff8080', 2.5); }
      else if (e.de === vista.miId) { vibrar(150); aviso(vista, `💥 ¡Has pillado a ${nombre(e.id)}! +25`, '#80ed99', 2); }
      else aviso(vista, `💥 ${nombre(e.de)} ha pillado a ${nombre(e.id)}`, '#ffffff', 2);
      sonido.crack?.();
      return true;
    case 'choque': M.chispas(E, e.x, e.y, 0xffffff, Math.round(3 + e.f * 8), 0.6); sonido.pum?.(0.4 + e.f * 0.6); return true;
    case 'turbo': return true;
    case 'seta': {
      const mapa = vista.init.mapa;
      let mejor = null, dm = 1e9; (mapa.setas || []).forEach((st, i) => { const d = Math.hypot(st.x - e.x, st.y - e.y); if (d < dm) { dm = d; mejor = i; } });
      if (mejor !== null) C.setas[mejor].luz = 1;
      M.chispas(E, e.x, e.y, 0xf72585, 8, 0.8); if (!soyYo) sonido.boing?.(0.5);
      return true;
    }
    case 'molino': M.chispas(E, e.x, e.y, 0xff6b00, 10, 0.8); sonido.pum?.(0.8); if (soyYo) { vibrar(150); aviso(vista, '🌀 ¡Te ha barrido el molino!', '#ff9f1c', 1.5); } return true;
    case 'rampa': return true;
    case 'caja': {
      sonido.poder?.('caja', 1);
      const TXT = { escudo: '🛡️ ¡Escudo de 4 s!', aceite: '🛢️ ¡Has soltado aceite detrás!', turbo: '🔥 ¡Turbo!', superturbo: '🚀 ¡SÚPER TURBO!', pulso: '📡 ¡Pulso! Los ladrones de cerca van lentos' };
      if (soyYo) aviso(vista, TXT[e.premio] || '¡Caja sorpresa!', '#ffd23f', 2);
      else if (e.premio === 'pulso' && vista.cho.foto?.j.find((q) => q.id === vista.miId)?.rol === 'l') aviso(vista, `📡 ¡${nombre(e.id)} ha lanzado un pulso! Vas más lento`, '#ff8080', 2);
      return true;
    }
    case 'finRonda': sonido.gol?.(); return true;
    default: return false;
  }
}

export function hud(vista) {
  const f = vista.cho.foto;
  if (!f) return '';
  return `<span>🚗 Ronda ${f.rn}/${vista.init.totalRondas}</span>`;
}

export function estadoBotones(vista) {
  const f = vista.cho.foto;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  return { a: { texto: '🔥 TURBO', recarga: yo.ct, resaltado: !yo.ct }, b: { texto: 'SALTO', recarga: yo.cs } };
}
