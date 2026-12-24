// ============================================================
//  modos/prisionero.js — Balón prisionero (lo que ve cada móvil)
// ============================================================
import * as D from '../mundo3d.js';
import { mapaPrisionero } from '../mapas-mini3d.js';
import { mano, pie } from '../avatar3d-gestos.js';
import { sonido, vibrar } from '../audio.js';
import { Panel } from '../elegir.js';
import { CANONES, CANON, TIRO, salida } from '../compartido/prisionero.mjs';
import { rayoMapa, direccion } from '../compartido/bandera.mjs';

const { THREE, M, m, R3 } = D, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const { alEstado, crearPrediccion, pasoPropio, reconciliar, dibujarEspecial } = D;
const COL = { azul: '#4aa3ff', rojo: '#ff5a5f' }, HEX = { azul: 0x4aa3ff, rojo: 0xff5a5f }, NOM = { azul: 'Azules', rojo: 'Rojos' };
const TIPO = { normal: ['🏐', '', 0xffffff], fuego: ['🔥', 'Balón de fuego', 0xff7a1a], bomba: ['💣', 'Balón bomba', 0x33333d], iman: ['🎯', 'Teledirigido', 0xb06bf0], rebote: ['🪀', 'Rebotón', 0x5fe08a] }, AYU = { rayo: ['⚡', 0xffd23f, 'Rapidez'], escudo: ['🛡️', 0x5fc8ff, 'Escudo'], llave: ['🔑', 0xffb02e, 'Llave: sale uno de los tuyos'] };

// ---------- balones ----------
const geoB = new THREE.SphereGeometry(0.33, 22, 16); let texs = {};
function texBalon(t) { if (texs[t]) return texs[t]; const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d'), k = { normal: ['#fff6e2', '#ff8c2a'], fuego: ['#ff7a1a', '#ffe066'], bomba: ['#2c2c36', '#ff4d4d'], iman: ['#b06bf0', '#ffffff'], rebote: ['#5fe08a', '#fff36b'] }[t]; c.fillStyle = k[0]; c.fillRect(0, 0, 256, 128); c.strokeStyle = k[1]; c.lineWidth = 15; if (t === 'iman') { for (const x of [64, 192]) for (const r of [44, 18]) { c.beginPath(); c.arc(x, 64, r, 0, 7); c.stroke(); } } else { for (const x of [0, 85, 170, 256]) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 34, 64, x, 128); c.stroke(); } c.beginPath(); c.moveTo(0, 64); c.lineTo(256, 64); c.stroke(); } const q = new THREE.CanvasTexture(cv); q.colorSpace = THREE.SRGBColorSpace; q.eterna = true; return (texs[t] = q); }
export function modeloBalon(tipo) { const g = new THREE.Group(), b = new THREE.Mesh(geoB, new THREE.MeshLambertMaterial({ map: texBalon(tipo), emissive: tipo === 'fuego' ? 0x7a2a00 : 0x000000 })); g.add(b); const h = R3.sprite(R3.texturas().luz, TIPO[tipo][2], { blending: THREE.AdditiveBlending }); h.scale.setScalar(1.5); h.material.opacity = tipo === 'normal' ? 0 : 0.55; g.add(h); g.userData = { b, h, x: null }; return g; }

// ---------- los cañones de mano (apuntan a +x; el origen, donde van las manos) ----------
const _can = {};
export function modeloCanon(id, eq = 'azul') {
  const k = id + eq; if (!_can[k]) {
    const g = new THREE.Group(), T = HEX[eq], L = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), P = (geo, c, x, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, L(c)); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
    // (las bocas abiertas llevan también la cara de dentro)
    const vuelta = (q) => { const I = q.index.array, N = q.attributes.normal; for (let k = 0; k < I.length; k += 3) { const w = I[k]; I[k] = I[k + 1]; I[k + 1] = w; } for (let k = 0; k < N.count; k++) N.setXYZ(k, -N.getX(k), -N.getY(k), -N.getZ(k)); return q; };
    const tubo = (r1, r2, l, x, c, abierto = false) => { if (abierto) P(vuelta(new THREE.CylinderGeometry(r1 * 0.97, r2 * 0.97, l, 22, 1, true)), new THREE.Color(c).multiplyScalar(0.55).getHex(), x, 0, 0, 0, 0, -Math.PI / 2); return P(new THREE.CylinderGeometry(r1, r2, l, 22, 1, abierto), c, x, 0, 0, 0, 0, -Math.PI / 2); }, aro = (r, t, x, c) => P(new THREE.TorusGeometry(r, t, 8, 24), c, x, 0, 0, 0, Math.PI / 2, 0), esf = (r, x, c, y = 0, z = 0) => P(new THREE.SphereGeometry(r, 18, 12), c, x, y, z), caja = (w, h, d, x, y, z, c, rz = 0) => P(new THREE.BoxGeometry(w, h, d), c, x, y, z, 0, 0, rz);
    // dos asas, una a cada lado
    for (const s of [-1, 1]) { P(new THREE.TorusGeometry(0.085, 0.024, 8, 16, Math.PI), 0x2a2f38, 0.02, 0, s * 0.21, s * Math.PI / 2, 0, 0); }
    if (id === 'clasico') { esf(0.215, -0.24, 0x4a525e); tubo(0.25, 0.215, 0.5, 0.0, 0x5d6774); tubo(0.36, 0.25, 0.22, 0.36, 0x5d6774, true); aro(0.36, 0.04, 0.47, T); aro(0.235, 0.034, 0.06, T); aro(0.22, 0.03, -0.2, 0xffd23f); tubo(0.3, 0.24, 0.01, 0.26, 0x1a1d24); esf(0.05, -0.47, 0xffd23f); }
    else if (id === 'largo') { tubo(0.16, 0.19, 0.34, -0.26, 0x2f3b52); tubo(0.19, 0.17, 0.62, 0.16, 0xe8edf4); tubo(0.34, 0.2, 0.18, 0.55, 0x2f3b52, true); aro(0.34, 0.032, 0.64, T); for (const x of [-0.08, 0.1, 0.28]) aro(0.195, 0.024, x, T); tubo(0.055, 0.055, 0.34, 0.04, 0x1f2633).position.y = 0.27; P(new THREE.CylinderGeometry(0.075, 0.06, 0.06, 16), 0x7ae0ff, 0.23, 0.27, 0, 0, 0, -Math.PI / 2); caja(0.05, 0.1, 0.05, 0.04, 0.21, 0, 0x1f2633); tubo(0.29, 0.2, 0.01, 0.48, 0x12151c); }
    else if (id === 'trabuco') { esf(0.2, -0.24, 0x8a5a32); tubo(0.21, 0.2, 0.34, -0.06, 0x9a6438); tubo(0.42, 0.21, 0.42, 0.3, 0xd9a441, true); aro(0.42, 0.036, 0.5, T); aro(0.215, 0.032, 0.1, 0xffe08a); aro(0.205, 0.03, -0.18, 0xffe08a); tubo(0.35, 0.21, 0.01, 0.3, 0x2a1a0e); caja(0.12, 0.13, 0.05, -0.12, 0.23, 0, 0x5a3a1e, 0.4); }
    else if (id === 'mortero') { esf(0.26, -0.16, 0x4f7a4a); tubo(0.31, 0.26, 0.42, 0.06, 0x5f8f58); tubo(0.36, 0.31, 0.16, 0.34, 0x4f7a4a, true); aro(0.37, 0.046, 0.42, T); aro(0.305, 0.034, 0.12, T); tubo(0.32, 0.3, 0.01, 0.29, 0x141a12); for (const a of [0.5, 1.57, 2.64]) esf(0.045, -0.02, 0xffd23f, Math.sin(a) * 0.27, Math.cos(a) * 0.27); caja(0.1, 0.18, 0.04, -0.02, 0.32, 0, 0xffd23f); }
    else { esf(0.2, -0.26, 0x7a3fd0); for (let q = 0; q < 6; q++) aro(0.2 + (q % 2) * 0.035, 0.05, -0.16 + q * 0.085, q % 2 ? 0xffd23f : 0x9b5de5); tubo(0.36, 0.23, 0.2, 0.38, 0x7a3fd0, true); aro(0.36, 0.042, 0.48, T); tubo(0.3, 0.22, 0.01, 0.3, 0x1c0f30); for (const s of [-1, 1]) esf(0.06, 0.3, 0x5fe08a, 0.27, s * 0.12); }
    _can[k] = M.pintada(g);
  }
  return _can[k]();
}
const BOCA_X = 0.5;

export function iniciar(vista) {
  const eq = (d) => COL[d.eq], z = (vista.init.mapa);
  const B = D.iniciar(vista, {
    construir: (E, mapa) => mapaPrisionero(E, mapa), dist: 4.1, alto: TIRO.ALTO, lado: TIRO.LADO, incl: -0.08, limite: 0.85, fov: 66, dash: 'c', botonesMirar: ['a'], raton: true, yAvisos: 0.37, sens: 0.0062,
    // con zoom se gira más despacio, y con el dedo también al pasar por encima de un rival
    factor: (raton) => (vista.ban && vista.ban.zoomOn ? 0.48 : 1) * (!raton && vista.ban && vista.ban.sobreRival ? 0.55 : 1),
    fisica: { cdDash: 2 }, clave: (d) => `${d.eq}|${d.cn}`, color: eq, vestir: (g, i, d) => { M.vestirJugador(g, i, COL[d.eq]); const c = modeloCanon(d.cn, d.eq); g.userData.J.pecho.add(c); g.userData.canon = c; },
    antesDePaso: (v, p, e, yo) => { const a = yo.eq === 'azul', C = z.carcel, W = z.ancho, md = z.medio, q = 32; p.zona = yo.pr ? (a ? [W - C + q, W - q] : [q, C - q]) : a ? [C + q, md - q] : [md + q, W - C - q]; },
    mira: (d, yo, B2) => (yo ? B2.mira.giro : d.r), postura, despues, hud: pintarHud, zoom: (v, yo) => (v.ban.zoomOn && yo ? CANON[yo.cn].zoom : 0) + (yo && yo.ca > 0 ? 4 * yo.ca : 0),
  });
  B.balones = new Map(); B.ayudas = new Map(); B.escudos = new Map(); B.miCarga = 0; B.zoomOn = false; B.marcas = []; void pie; B.guia = null;
  B.panel = new Panel({ titulo: 'Elige tu cañón', cambiar: 'Cambiar de cañón', lista: CANONES, nombresBarras: ['Potencia', 'Alcance', 'Rapidez'], foto: (id) => { const yo = D.mio(vista); return D.fotoModelo(B.E, 'canon' + id + (yo ? yo.eq : ''), () => modeloCanon(id, yo ? yo.eq : 'azul')); }, elegir: (id) => vista.enviarAccion({ t: 'canon', v: id }) });
}

// ---------- posturas: el cañón apoyado en la barriga, cogido por las dos asas ----------
const lado = (i) => (i ? 1 : -1), suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export function postura(vista, g, p, d, dt, t, soyYo) {
  const u = g.userData, J = u.J, c = u.canon; if (!J || !c) return; const inc = Math.max(-0.7, Math.min(0.6, soyYo ? vista.ban.mira.incl : d.p));
  if (d.ko) { u.tKo = (u.tKo || 0) + dt; J.raiz.rotation.z = Math.min(1.5, u.tKo * 5); J.raiz.position.y = Math.max(-0.72, -u.tKo * 2.4); J.hombroI.rotation.set(1.6, 0, 0.6); J.hombroD.rotation.set(-1.6, 0, 0.6); c.visible = u.tKo < 0.15; return; } u.tKo = 0; J.raiz.rotation.z = 0; J.cadera.rotation.z = 0; c.visible = true;
  const ca = soyYo ? Math.max(d.ca, vista.ban.miCarga || 0) : d.ca; u.ret = d.ti ? 1 : Math.max(0, (u.ret || 0) - dt * 5); const te = ca > 0 ? Math.sin(t * 60) * 0.008 * ca : 0, X = 0.42 - ca * 0.07 - u.ret * 0.15 + te, Y = -0.2;
  J.torso.rotation.y = 0; J.torso.rotation.z = 0.06 + ca * 0.1 + u.ret * 0.14; let ag = 0, D0 = null;
  // recoger del suelo: agacharse, coger la bola con la derecha y meterla por la boca
  if (d.rc > 0) { const q = 1 - d.rc / TIRO.RECOGE; ag = q < 0.4 ? suave(q / 0.34) : 1 - suave((q - 0.4) / 0.3); J.raiz.position.y = -0.36 * ag; J.cadera.rotation.z = -0.62 * ag; J.torso.rotation.z = -0.16 * ag + 0.05; J.pecho.rotation.z = -0.1 * ag; J.cuello.rotation.z = 0.35 * ag; for (let i = 0; i < 2; i++) pie(J, i, 0.02 + (i ? -0.12 : 0.16) * ag, 0, lado(i) * 0.24, 0); const a = suave((q - 0.4) / 0.32), b = suave((q - 0.74) / 0.2); D0 = V(0.6 + (X + BOCA_X + 0.3 - 0.6) * a - 0.26 * b, -0.52 + (Y + 0.52 + 0.02) * a, 0.16 * (1 - a) + 0.02); }
  u.dedos = D0; const gi = inc - J.torso.rotation.z - (D0 ? J.pecho.rotation.z + J.cadera.rotation.z : 0); c.position.set(X, Y, 0); c.rotation.set(0, 0, D0 ? gi * 0.4 : gi); const as = d.at ? 1 : 0; c.scale.set(1, 1 + as * 0.12 * (0.6 + 0.4 * Math.sin(t * 40)), 1 + as * 0.12 * (0.6 + 0.4 * Math.sin(t * 40)));
  for (let i = 0; i < 2; i++) { if (i === 1 && D0) { mano(J, 1, D0, V(-0.3, -0.4, 1), V(0.8, -0.6, 0), V(0, -0.4, -1)); continue; } const a = c.rotation.z; mano(J, i, V(X + Math.cos(a) * 0.02 - 0.05, Y + Math.sin(a) * 0.02 + 0.03, lado(i) * 0.235), V(-0.7, -0.6, lado(i)), V(1, -0.15, 0), V(0, 0, -lado(i))); }
}

const _h = new THREE.Vector3(), _b = new THREE.Vector3();
function despues(vista, f, yo, yoD, dt, t, estado) {
  const B = vista.ban, E = B.E, pos = new Map(estado.jugadores.map((q) => [q.id, q])), hay = new Set(); if (E.euforia > 0) E.euforia -= dt;
  // mi carga, sin esperar a la red
  const a = !!(vista.entrada?.b || {}).a; B.miCarga = yoD && yoD.ba && !yoD.rc && f.f === 'juego' && a && !B.sinSoltar ? Math.min(1, B.miCarga + dt / CANON[yoD.cn].carga) : 0; if (yoD && (!yoD.ba || yoD.rc)) B.sinSoltar = a; else if (!a) B.sinSoltar = false;
  for (const [id, tipo, x, y, z, vx, vy, vz, est, eq, mini] of f.b) {
    hay.add(id); let o = B.balones.get(id); if (!o) { o = modeloBalon(tipo); E.mundo.add(o); B.balones.set(id, o); } const u = o.userData;
    if (typeof est === 'string') { // en la mano de alguien
      const g = B.modelos.get(est), gu = g && g.userData, q = f.mapa.get(est); o.visible = !!(g && g.visible) && !(est === vista.miId && B.enPrimera); u.x = null; if (!gu || !gu.canon || !q) continue; gu.canon.updateWorldMatrix(true, false); _b.set(BOCA_X - 0.12, 0, 0); gu.canon.localToWorld(_b);
      if (q.rc > 0) { const k = 1 - q.rc / TIRO.RECOGE; gu.J.munecaD.updateWorldMatrix(true, false); _h.set(0.02, -0.26, 0); gu.J.munecaD.localToWorld(_h); if (k < 0.28) _h.y = Math.max(0.33, _h.y * 0.4); if (k > 0.8) _h.lerp(_b, (k - 0.8) / 0.2); if (k > 0.86 && !u.clonk) { u.clonk = true; if (est === vista.miId) { sonido.clac(1); vibrar(20); } } o.position.lerp(_h, u.enMano === est ? 0.6 : 0.35); o.scale.setScalar(1 - 0.16 * Math.max(0, (k - 0.8) / 0.2)); } else { o.position.copy(_b); o.scale.setScalar(0.84); u.clonk = false; } u.enMano = est; u.h.material.opacity = tipo === 'normal' ? 0 : 0.45; continue;
    }
    o.visible = true; o.scale.setScalar(mini ? 0.62 : 1); u.enMano = null; const k = Math.min(0.12, (performance.now() - (vista.ultimaRecepcion || 0)) / 1000), tx = m(x + vx * k), ty = Math.max(0.33, m(z + vz * k)), tz = m(y + vy * k);
    if (u.x === null || Math.hypot(o.position.x - tx, o.position.z - tz) > 5) o.position.set(tx, ty, tz); else { const q = 1 - Math.exp(-dt * 22); o.position.x += (tx - o.position.x) * q; o.position.y += (ty - o.position.y) * q; o.position.z += (tz - o.position.z) * q; } u.x = 1;
    const v = Math.hypot(vx, vy) / 40; if (v > 0.2) { _h.set(vy, 0, -vx).normalize(); u.b.rotateOnWorldAxis(_h, v * dt * 2.4); }
    // en vuelo: estela del color del equipo que lo ha tirado (para saber si te puede dar)
    const eqn = eq === 1 ? 'azul' : eq === 2 ? 'rojo' : null; if (est === 1 && eqn) { u.h.material.color.setHex(HEX[eqn]); u.h.material.opacity = 0.85; u.h.scale.setScalar(1.9); u.te = (u.te || 0) + dt; if (u.te > 0.028) { u.te = 0; R3.soplo(vista, o.position, tipo === 'fuego' ? 0xff8a2a : HEX[eqn], tipo === 'fuego' ? 0.75 : 0.42, 0.34, true); } } else { u.h.material.color.setHex(TIPO[tipo][2]); u.h.material.opacity = tipo === 'normal' ? 0 : 0.4 + Math.sin(t * 6) * 0.15; u.h.scale.setScalar(1.5); }
  }
  // zoom (botón D: se pone y se quita)
  const zb = !!(vista.entrada?.b || {}).d; if (zb && !B.antZ) { B.zoomOn = !B.zoomOn; sonido.clic(); } B.antZ = zb; if (!yoD || yoD.ko || f.f !== 'juego') B.zoomOn = false;
  apuntando(vista, f, yo, yoD, t); B.marcas = B.marcas.filter((q) => { q.t += dt; const k = q.t / q.T; if (k >= 1.05) { E.mundo.remove(q.o); return false; } q.o.children[1].scale.setScalar(1 - k * 0.96); return true; });
  // aspirar: bolitas de luz que entran por la boca del cañón
  for (const d of f.j) if (d.at) { const g = B.modelos.get(d.id); if (g && g.visible && g.userData.canon && Math.random() < dt * 40) { g.userData.canon.updateWorldMatrix(true, false); const o = R3.sprite(R3.texturas().luz, 0x9fe8ff, { blending: THREE.AdditiveBlending }), a = Math.random() * 6.28, q = V(1.7, Math.sin(a) * 0.8, Math.cos(a) * 0.8), e = V(BOCA_X, 0, 0); g.userData.canon.localToWorld(q); g.userData.canon.localToWorld(e); R3.fx(vista, [o], 0.28, (s) => { const k = s / 0.28; o.position.lerpVectors(q, e, k * k); o.scale.setScalar(0.4 * (1 - k * 0.6)); o.material.opacity = k; }); } }
  for (const [id, o] of B.balones) if (!hay.has(id)) { E.mundo.remove(o); B.balones.delete(id); }
  D.lista(vista, B.ayudas, f.o, (q) => D.premio(AYU[q[1]][0], AYU[q[1]][1]), (o, q) => { o.position.set(m(q[2]), 0, m(q[3])); o.userData.s.position.y = 0.85 + Math.sin(t * 2.6 + q[0]) * 0.1; });
  for (const d of f.j) { let o = B.escudos.get(d.id); if (d.es || d.iv) { if (!o) { o = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), new THREE.MeshBasicMaterial({ color: 0x5fc8ff, transparent: true, opacity: 0.22, depthWrite: false })); E.mundo.add(o); B.escudos.set(d.id, o); } o.material.color.setHex(d.es ? 0x5fc8ff : 0xffffff); o.material.opacity = d.es ? 0.22 : 0.1 + Math.abs(Math.sin(t * 9)) * 0.14; const p = pos.get(d.id); if (p) o.position.set(m(p.x), m(p.z) + 0.95, m(p.y)); } else if (o) { E.mundo.remove(o); B.escudos.delete(d.id); } }
}

// adónde va a ir mi bola: la misma cuenta que hace el servidor. Puntitos por el aire y un círculo donde cae
const _dir = { x: 0, y: 0, z: 0 };
function apuntando(vista, f, yo, yoD, t) {
  const B = vista.ban, E = B.E; if (!B.guia) { const g = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }), 34); g.frustumCulled = false; const c = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); E.mundo.add(g, c); B.guia = { g, c, X: new THREE.Matrix4() }; }
  const G = B.guia; B.sobreRival = null; if (!yo || !yoD || yoD.ko || f.f !== 'juego') { G.g.visible = G.c.visible = false; return; }
  const gi = B.mira.giro, d = direccion(gi, B.mira.incl); _dir.x = d.x; _dir.y = d.y; _dir.z = d.z; const M1 = vista.init.mapa, ox = yo.x - Math.sin(gi) * TIRO.LADO * 40, oy = yo.y + Math.cos(gi) * TIRO.LADO * 40, oz = (yo.z || 0) + TIRO.ALTO * 40, L = Math.min(2600, rayoMapa(M1, ox, oy, oz, d, 2600)); let a = null, me = 1e9;
  for (const q of f.j) { if (q.eq === yoD.eq || q.pr || q.ko) continue; const dx = q.x - ox, dy = q.y - oy, dz = q.z + 42 - oz, l = Math.hypot(dx, dy, dz) || 1, g = Math.acos(Math.max(-1, Math.min(1, (dx * d.x + dy * d.y + dz * d.z) / l))); if (g < TIRO.IMAN + 24 / l && g < me && l < L + 60) { me = g; a = q; } } B.sobreRival = a;
  const ver = !!yoD.ba && !yoD.rc; G.g.visible = ver; const c = CANON[yoD.cn], mo = c.id === 'mortero'; G.c.visible = ver && mo; if (!ver) return;
  const x0 = yo.x + Math.cos(gi) * TIRO.ADELANTE, y0 = yo.y + Math.sin(gi) * TIRO.ADELANTE, z0 = (yo.z || 0) + TIRO.BOCA, fz = Math.max(B.miCarga, yoD.ca), ex = f.b.find((q) => q[0] === yoD.ba && q[1] === 'fuego') ? 1.25 : 1; let s = a ? salida(c, fz, x0, y0, z0, a.x, a.y, a.z + 42, ex) : salida(c, fz, x0, y0, z0, ox + d.x * L, oy + d.y * L, oz + d.z * L, ex);
  G.g.material.color.setHex(a ? 0xff5a4a : 0xffffff); const n = 34; for (let k = 0; k < n; k++) { const q = ((k + (t * 3) % 1) / n) * s.t, e = mo ? 1 : 0.75; G.X.makeScale(e, e, e); G.X.setPosition(m(x0 + s.vx * q), Math.max(0.05, m(z0 + s.vz * q - c.g * q * q / 2)), m(y0 + s.vy * q)); G.g.setMatrixAt(k, G.X); } G.g.instanceMatrix.needsUpdate = true;
  if (mo) { const px = x0 + s.vx * s.t, py = y0 + s.vy * s.t; G.c.position.set(m(px), m(D.sueloBan(M1, px, py, z0 + 60)) + 0.06, m(py)); G.c.scale.setScalar(m(c.radio)); G.c.material.color.setHex(a ? 0xff5a4a : 0xffd23f); }
}

function pintarHud(ctx, vista, f, yo, yoD, W, H, dt, t) {
  const u = Math.min(W, H), B = vista.ban, r = W < 700 ? 10 : 12, y = 76; if (!yoD) return;
  B.panel.pintar(f.f === 'elige' ? 'grande' : f.f === 'finRonda' || (f.f === 'juego' && yoD.pr && !yoD.ba) ? 'boton' : '', f.f === 'elige' ? (yoD.el ? yoD.sg || yoD.cn : null) : yoD.sg || yoD.cn, f.f === 'elige' ? Math.max(0, Math.ceil(12 - f.tf)) : 0, f.f === 'elige' ? f.j.filter((q) => !q.el).length : 0); if (f.f === 'elige') return;
  // las caras: azules a la izquierda y rojos a la derecha; los presos, tachados
  for (const [eq, s] of [['azul', -1], ['rojo', 1]]) { const l = f.j.filter((q) => q.eq === eq).sort((a, b) => a.pr - b.pr); l.forEach((q, i) => { ctx.save(); ctx.translate(s * (46 + r + i * r * 2.35), 0); D.caras(ctx, vista, [{ id: q.id, fuera: !!(q.pr || q.ko), marca: q.pr ? '⛓️' : q.ba ? '🏐' : '' }], W, y, r); ctx.restore(); }); }
  if (f.f === 'juego') {
    // mirilla
    const cx = W / 2, cy = H / 2, c = B.miCarga; ctx.save(); ctx.strokeStyle = 'rgba(20,20,36,0.55)'; ctx.lineWidth = 5; const cruz = () => { ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 7); ctx.moveTo(cx - 3, cy); ctx.lineTo(cx + 3, cy); ctx.stroke(); }; cruz(); ctx.strokeStyle = B.sobreRival ? '#ff4a3a' : yoD.ba ? '#ffd23f' : '#ffffff'; ctx.lineWidth = 2.4; cruz(); if (B.zoomOn) { const g = ctx.createRadialGradient(cx, cy, H * 0.36, cx, cy, H * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.62)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } if (c > 0) { ctx.strokeStyle = c >= 1 ? '#ff5a4a' : '#ffd23f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, 22, -Math.PI / 2, -Math.PI / 2 + c * Math.PI * 2); ctx.stroke(); } if (yoD.at) { ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.stroke(); } ctx.restore();
    // alguien me está apuntando con la bola cargada: aviso ANTES de que dispare
    const ap = !yoD.pr && f.j.find((q) => q.ap === vista.miId); if (ap && yo) { M.rotulo(ctx, `🎯 ¡${D.nombreDe(vista, ap.id)} te apunta!`, W / 2, H * 0.27, u * 0.046, '#ffb03a', 0.75 + Math.sin(t * 16) * 0.25); D.flecha(ctx, vista, ap.x, ap.y, m(ap.z) + 2.3, W, H, '🎯', '#ffb03a'); }
    // un balón rival viene hacia mí
    if (yo && !yoD.pr) for (const b of f.b) if (b[8] === 1 && b[9] !== (yoD.eq === 'azul' ? 1 : 2)) { const dx = yo.x - b[2], dy = yo.y - b[3], v = Math.hypot(b[5], b[6]) || 1, tt = (dx * b[5] + dy * b[6]) / (v * v); if (tt > 0 && tt < 1.2 && Math.abs(dx * b[6] - dy * b[5]) / v < 90) { D.vineta(ctx, W, H, '255,60,40', 0.35); M.rotulo(ctx, yoD.ba ? '¡CUIDADO!' : '¡ATRÁPALA O ESQUIVA!', W / 2, H * 0.33, u * 0.05, '#ff6a5a', 0.6 + Math.sin(t * 20) * 0.4); break; } }
    if (yoD.ba) { const b = f.b.find((q) => q[0] === yoD.ba); if (b && b[1] !== 'normal') M.rotulo(ctx, `${TIPO[b[1]][0]} ${TIPO[b[1]][1]}`, W / 2, H * 0.62, u * 0.045, '#ffd23f'); if (yoD.tm < 3.2) M.rotulo(ctx, `¡Tíralo! ${Math.ceil(yoD.tm)}`, W / 2, H * 0.69, u * 0.05, '#ff6a5a'); }
    else if (yo) { let q = null, md = 1e9; const z = vista.pred?.zona; for (const b of f.b) if (b[8] === 0 && (!z || (b[2] > z[0] - 40 && b[2] < z[1] + 40))) { const d = Math.hypot(b[2] - yo.x, b[3] - yo.y); if (d < md) { md = d; q = b; } } if (q) D.flecha(ctx, vista, q[2], q[3], 0.9, W, H, TIPO[q[1]][0], '#ffd23f'); }
    if (yoD.pr) M.rotulo(ctx, '⛓️ Estás en la cárcel: dale a un rival y quedas libre', W / 2, H * 0.28, u * 0.042, '#ffd23f', 0.95); else if (f.j.filter((q) => q.eq === yoD.eq && !q.pr && !q.ko).length === 1 && f.j.filter((q) => q.eq === yoD.eq).length > 1) M.rotulo(ctx, '¡Solo quedas tú!', W / 2, H * 0.28, u * 0.045, '#ff6a5a', 0.7 + Math.sin(t * 6) * 0.3);
  }
}

export function efecto(vista, e) {
  if (!vista.ban) return true; const soyYo = e.id === vista.miId, n = e.id ? D.nombreDe(vista, e.id) : '', v = e.x !== undefined ? D.cerca(vista, e.x, e.y) : 1, B = vista.ban, yo = D.mio(vista), de = e.de ? D.nombreDe(vista, e.de) : '';
  switch (e.t) {
    case 'ronda': D.aviso(vista, `Ronda ${e.n}`, '#ffd23f', 2.4); if (yo) D.aviso(vista, `Vas con los ${NOM[yo.eq].toUpperCase()}`, COL[yo.eq], 2.8); return true;
    case 'ya': sonido.pitido(); D.aviso(vista, '¡A POR LOS BALONES!', '#ffffff', 1.1, true); return true;
    case 'caera': { const o = new THREE.Group(), c = e.eq === 'azul' ? 0x4aa3ff : 0xff5a5f, R = CANON.mortero.radio, mk = (r1, op) => new THREE.Mesh(new THREE.RingGeometry(r1, 1, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide })); o.add(mk(0.9, 0.9), mk(0, 0.28)); o.scale.setScalar(m(R)); o.position.set(m(e.x), m(D.sueloBan(vista.init.mapa, e.x, e.y, 120)) + 0.05, m(e.y)); B.E.mundo.add(o); B.marcas.push({ o, t: 0, T: Math.max(0.3, e.T) }); return true; }
    case 'tira': sonido.canon(); { const p = V(m(e.x), m(e.z || 44), m(e.y)); for (let k = 0; k < 3; k++) R3.soplo(vista, p, k ? 0xe8edf2 : 0xffc24a, 0.5 + k * 0.25, 0.35 + k * 0.12, !k); } if (soyYo) D.temblar(vista, 0.35 + e.f * 0.45); sonido.fiu(Math.max(0.15, soyYo ? 1 : v * 0.8) * (0.7 + e.f * 0.6)); if (e.b === 'fuego') sonido.chisporroteo(v); if (soyYo) vibrar(25); return true;
    case 'agarra': if (soyYo) { sonido.toc(0.7); vibrar(15); if (e.b !== 'normal') D.aviso(vista, `${TIPO[e.b][0]} ${TIPO[e.b][1]}`, '#ffd23f', 1.4); } return true;
    case 'bote': sonido.pelotazo(v * 0.35 * e.v); return true;
    case 'manos': if (soyYo) sonido.fiu(0.35); return true;
    case 'dado': sonido.pelotazo(Math.max(0.3, v)); B.E.euforia = 1.2; R3.chispazo(vista, e.x, e.y, e.z + 40, 0xffffff, 14, 0.4); if (soyYo) { vibrar([120, 50, 120]); D.temblar(vista, 1); D.aviso(vista, '¡A LA CÁRCEL!', '#ff5a4a', 1.5, true); if (de) D.aviso(vista, `Te ha dado ${de}`, '#ffffff', 2.2); } else if (e.de === vista.miId) { sonido.caja(1); vibrar(60); D.aviso(vista, `🎯 ¡Le has dado a ${n}!`, '#7dff9a', 2); } else D.aviso(vista, de ? `🎯 ${de} le ha dado a ${n}` : `${n}, ¡a la cárcel!`, '#ffffff', 1.8); return true;
    case 'atrapado': sonido.atrapa(Math.max(0.4, v)); B.E.euforia = 1.6; R3.chispazo(vista, e.x, e.y, e.z + 50, 0x7dff9a, 22, 0.5); D.aviso(vista, soyYo ? `🧤 ¡ATRAPADO! ${de} a la cárcel` : e.de === vista.miId ? `🧤 ¡${n} te lo ha atrapado!` : `🧤 ¡${n} atrapa el balón de ${de}!`, soyYo ? '#7dff9a' : '#ffd23f', 2.4); if (soyYo) vibrar([40, 30, 40]); return true;
    case 'libre': sonido.destello(soyYo ? 1 : 0.5); if (soyYo) { D.aviso(vista, '🔓 ¡LIBRE!', '#7dff9a', 1.4, true); vibrar(80); } else D.aviso(vista, `🔓 ${n} vuelve a la pista`, '#7dff9a', 1.8); return true;
    case 'preso': return true;
    case 'escudo': sonido.crack(); R3.chispazo(vista, e.x, e.y, e.z + 40, 0x5fc8ff, 22, 0.5); if (soyYo) { D.aviso(vista, '🛡️ ¡El escudo te ha salvado!', '#5fc8ff', 2); vibrar(80); } return true;
    case 'bum': R3.explosion(vista, { x: e.x, y: e.y, z: e.z, r: e.m ? 108 : 165 }, v); sonido.boom(Math.max(0.3, v) * (e.m ? 0.6 : 1)); D.temblar(vista, v * (e.m ? 0.7 : 1.2)); return true;
    case 'puf': R3.chispazo(vista, e.x, e.y, e.z, 0xffd23f, e.m ? 4 : 10, e.m ? 0.22 : 0.4); return true;
    case 'especial': sonido.susurro(0.7); D.aviso(vista, `${TIPO[e.b][0]} ¡${TIPO[e.b][1]} en el centro!`, '#ffd23f', 2.2); return true;
    case 'coge': sonido.caja(soyYo ? 1 : v * 0.3); if (soyYo) D.aviso(vista, `${AYU[e.q][0]} ${AYU[e.q][2]}`, '#ffffff', 1.8); return true;
    case 'canon': sonido.pum(v * 0.4); R3.soplo(vista, V(m(e.x), 0.4, m(e.y)), 0xffffff, 0.8, 0.5); return true;
    case 'tarde': if (soyYo) D.aviso(vista, '¡Demasiado tiempo con el balón!', '#ff6a5a', 1.8); return true;
    case 'oro': sonido.alarma(); D.aviso(vista, '¡Empate! El próximo que dé, decide', '#ffd23f', 3); return true;
    case 'gana': sonido.gol(); B.E.euforia = 4; D.aviso(vista, e.eq ? `🏆 ¡RONDA PARA LOS ${NOM[e.eq].toUpperCase()}!` : '¡Ronda empatada!', e.eq ? COL[e.eq] : '#ffffff', 3.6, true); return true;
    default: return true;
  }
}
export function ocultarMandos(vista) { const f = vista.ban && vista.ban.foto; return !f || f.f === 'cuenta' || f.f === 'elige' || f.f === 'fin'; }
export function hud(vista) { const f = vista.ban.foto; if (!f) return ''; return `<span style="color:${COL.azul}">${f.g[0]}</span><span class="guion">–</span><span style="color:${COL.rojo}">${f.g[1]}</span><span class="meta">a ${vista.init.meta}</span>`; }
export function estadoBotones(vista) { const yo = D.mio(vista); if (!yo) return null; const p = vista.pred; return { a: yo.rc ? { texto: 'CARGANDO', apagado: true } : yo.ba ? { texto: vista.ban.miCarga > 0 ? '¡SUELTA!' : '💥\nDISPARAR', resaltado: true } : { texto: '🧲\nATRAPAR', recarga: yo.ct, resaltado: !!yo.at }, b: { texto: 'SALTAR' }, c: { texto: 'ESQUIVAR', recarga: (p ? p.cdDash : yo.cd) / 2 }, d: { texto: '🔭\nZOOM', resaltado: !!vista.ban.zoomOn } }; }
