// ============================================================
//  modos/sumo.js — SUMO con cosas raras, en 3D
// ------------------------------------------------------------
//  Tercera persona por detrás (como en los coches de choque). Todos
//  son luchadores de sumo con el mawashi de su color, encima de una
//  plataforma (dohyo) que flota en el mar. Aquí se dibuja: el mar y
//  las islas, la plataforma de cada ronda, las cajas "?", plátanos,
//  bolas, las nubes de los eliminados y los carteles.
//  También predice tu embestida con carga (compartido/sumo.mjs)
//  para que responda al instante.
// ============================================================

import * as M from '../motor3d.js';
import { SUMO, HAB, LUCHADORES, andarHab, pasoCarga, losetas, sobrePlataforma } from '../compartido/sumo.mjs';
import { girarEntrada } from '../compartido/fps.mjs';
import { Obra, cielo, textura, geoRoca, geoCopa, geoBlanda, azarDe, sombrasFijas } from '../obra3d.js';
import { mano, pie } from '../avatar3d-gestos.js';
import { fotoCara } from '../personaje.js';
import { retrato3d } from '../munecos.js';
import { sonido, vibrar } from '../audio.js';

const THREE = M.THREE, m = (px) => px / 40, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const AGUA = -2.7, GROSOR = 1.15;                       // metros: el mar y el canto de la plataforma
const corto = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };

export function iniciar(vista) {
  const S = vista.sumo = {
    E: M.escena3d(), foto: null, cartel: null, letras: [], modelos: new Map(), mira: { giro: 0, incl: 0 }, primera: true, verBolas: new Map(),
    bolas: new Map(), nubes: new Map(), ondas: [], salpicones: [], inc: [0, 0], camZ: 0, firma: '', soyNube: false,
  };
  S.E.mano.visible = false;
  // arrastrar por la derecha también gira la cámara
  M.controlMirar(vista, S.mira, { botonesMirar: [], raton: false, limite: 0.55 });
  construir(S.E, vista.init, S); panelLuchadores(vista);
}
const LUCH = Object.fromEntries(LUCHADORES.map((l) => [l.id, l]));

export function alEstado(vista, foto) {
  const S = vista.sumo, antes = S.foto; S.foto = foto;
  // El suelo de hielo afecta a tu movimiento: lo copiamos al mapa de la predicción
  vista.mapa.zonas = foto.hielo ? [{ tipo: 'hielo', x: 600, y: 450, w: 6000, h: 6000 }] : [];
  const yo = foto.j.find((q) => q.id === vista.miId);
  // al empezar cada ronda, todos miran al centro
  if (yo && (S.primera || !antes || antes.rn !== foto.rn)) { S.primera = false; S.mira.giro = Math.atan2(foto.pl.y - yo.y, foto.pl.x - yo.x); S.mira.incl = 0; mandarMira(vista); }
}
function mandarMira(vista) { const g = vista.sumo.mira; vista.extraEntrada = { r: g.giro, p: g.incl }; vista.enviarEntradaAhora?.(); }

// Predicción: el joystick va según la cámara; y embestida con carga + viento/balancín (igual que el servidor)
export function antesDePredecir(vista, p, entrada) {
  const S = vista.sumo, w = girarEntrada(entrada, S.mira.giro); entrada.x = w.x; entrada.y = w.y;
  const yoF = S.foto && S.foto.j.find((q) => q.id === vista.miId), an = andarHab(yoF ? yoF.h : null); if (an.quieto) { entrada.a = entrada.b = false; if (an.mult === 0) entrada.x = entrada.y = 0; }
  if (pasoCarga(p, entrada, 1 / 60, an.mult || 1) === 'embestida') { sonido.fiu(0.6 + p.fuerza * 0.6); const u = S.modelos.get(vista.miId); if (u) u.emb = 0.34; }
  const f = S.foto;
  if (f && p.z === 0 && !(yoF && yoF.h === 'roca')) { p.vx += f.fz[0]; p.vy += f.fz[1]; }
}

export function ocultarMandos(vista) { const f = vista.sumo.foto; return !f || f.f === 'fin'; }

// ============================================================
//  El escenario
// ============================================================
// los cuatro lugares: cielo, mar (o lava, o nubes), lo que cae y el color de la salpicadura
let SAL = 'japon';
const LUGARES = {
  japon: { cielo: { cielo: '#7cc4f2', cieloArriba: '#2f7fd6', horizonte: '#ffe3c4', sol: [-0.5, 0.42, -0.75], nieblaCerca: 60, nieblaLejos: 330, nubes: 30 }, niebla: 0xd9e6ee, mar: ['#1d8fc4', 'rgba(225,250,255,0.2)', 'rgba(0,70,130,0.2)'], cae: 0xffc2dc, luz: {} },
  volcan: { cielo: { noche: true, cielo: '#5a2030', cieloArriba: '#1a0a1c', horizonte: '#ff8a3a', sol: [-0.5, 0.42, -0.75], nieblaCerca: 60, nieblaLejos: 330, nubes: 20, nube: '120,60,50' }, niebla: 0x6a2a24, mar: ['#e84a10', 'rgba(255,220,90,0.55)', 'rgba(60,10,0,0.55)'], cae: 0xff9a3a, luz: { color: 0xffc89a, cieloC: 0xffd0b8, sueloC: 0xff7a3a, fuerza: 2.0, ambiente: 1.9 } },
  cielo: { cielo: { cielo: '#8fd0ff', cieloArriba: '#2a6fe0', horizonte: '#fff0dc', sol: [-0.5, 0.5, -0.7], nieblaCerca: 50, nieblaLejos: 260, nubes: 40 }, niebla: 0xeaf4ff, mar: ['#79b4ea', 'rgba(255,255,255,0.35)', 'rgba(60,120,200,0.25)'], cae: 0xffffff, luz: { sueloC: 0xb8ccec, ambiente: 1.6, fuerza: 1.9 } },
  polar: { cielo: { noche: true, cielo: '#2a4a8a', cieloArriba: '#0c1636', horizonte: '#7ad8c8', sol: [-0.5, 0.42, -0.75], nieblaCerca: 60, nieblaLejos: 330, nubes: 10, nube: '120,170,200' }, niebla: 0x4a78a0, mar: ['#14567e', 'rgba(200,240,255,0.3)', 'rgba(0,30,70,0.4)'], cae: 0xffffff, luz: { color: 0xdcecff, cieloC: 0xcfe4ff, sueloC: 0x7a9ac0, fuerza: 2.0, ambiente: 2.0 } },
};
const esfL = new THREE.SphereGeometry(1, 18, 14);
function decorado(E, O, lugar, cx, cz, az, en) {
  if (lugar === 'volcan') {
    { const [x, z] = en(-1.35, 150), pf = [[96, 0], [70, 12], [46, 30], [28, 50], [17, 64], [13, 66], [10, 58]].map(([r2, y]) => new THREE.Vector2(r2, y)), g = new THREE.LatheGeometry(pf.reverse(), 40), P = g.attributes.position, col = []; for (let k = 0; k < P.count; k++) { const y = P.getY(k), a = Math.atan2(P.getZ(k), P.getX(k)), f = Math.max(0, Math.min(1, (Math.sin(a * 5 + y * 0.04) - 0.72) * 5)) * Math.min(1, y / 20); const q = new THREE.Color(0x3a2630).lerp(new THREE.Color(0xff7a2a), f); col.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); o.position.set(x, AGUA - 2, z); E.mundo.add(o); const b = new THREE.Mesh(new THREE.CircleGeometry(12, 26).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb03a, fog: false })); b.position.set(x, AGUA + 57, z); E.mundo.add(b);
      const n = 70, gg = new THREE.BufferGeometry(), Q = new Float32Array(n * 3), se = Array.from({ length: n }, () => [az() * 6.28, 6 + az() * 16, az(), 0.6 + az() * 0.6]); gg.setAttribute('position', new THREE.BufferAttribute(Q, 3)); const pt = new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xffc04a, size: 2.4, fog: false })); pt.frustumCulled = false; E.mundo.add(pt); E.vivos.push((t) => { se.forEach(([a, d, f, v], k) => { const q = (t * 0.16 * v + f) % 1; Q[k * 3] = x + Math.cos(a) * d * q * 2.2; Q[k * 3 + 1] = AGUA + 62 + Math.sin(q * PI) * 34 * v - q * 20; Q[k * 3 + 2] = z + Math.sin(a) * d * q * 2.2; }); gg.attributes.position.needsUpdate = true; }); }
    for (let k = 0; k < 26; k++) { const [x, z] = en(az() * 6.28, 32 + az() * 60), s = 1.6 + az() * 4.4; O.malla('volcan', geoRoca(az, { irregular: 0.3, seg: 3 }), x, AGUA + s * 0.2, z, { sx: s, sy: s * (0.7 + az()), sz: s * 0.9, ry: az() * 6, color: 0x7a5a58, tam: 3 }); } for (let k = 0; k < 9; k++) { const [x, z] = en(k * 0.7, 30 + (k % 3) * 9), h = 6 + az() * 9; O.cil('volcan', x, AGUA - 0.5, z, 0.7, 1.9, h, { seg: 7, color: 0x6a4a4a }); O.malla('liso:luz', esfL, x, AGUA + h - 0.4, z, { sx: 0.7, sy: 0.4, sz: 0.7, color: 0xffa53a }); }
  } else if (lugar === 'cielo') {
    const nube = (x, y, z, s) => { for (let q = 0; q < 6; q++) O.malla('liso', esfL, x + (q - 2.5) * s * 0.62, y + Math.sin(q * 1.7) * s * 0.24, z + Math.cos(q * 2.1) * s * 0.4, { sx: s * (0.6 + az() * 0.4), sy: s * 0.5, sz: s * (0.6 + az() * 0.3), color: q % 2 ? 0xffffff : 0xf0f6ff }); }; for (let k = 0; k < 34; k++) { const [x, z] = en(az() * 6.28, 26 + az() * 80); nube(x, AGUA + az() * 2 + (k % 5 === 0 ? 10 + az() * 14 : 0), z, 2.4 + az() * 4); }
    for (let k = 0; k < 7; k++) { const [x, z] = en(k * 0.9 + 0.3, 30 + (k % 3) * 13), y = 3 + (k * 37) % 11, g = new THREE.Group(), G = new Obra(), c1 = [0xe63946, 0x3a86c8, 0xf4b942, 0x9b5de5, 0x3fa66a, 0xff7a59, 0xff8fc7][k]; for (let q = 0; q < 12; q++) G.malla('liso', new THREE.SphereGeometry(2.4, 4, 14, q * PI / 6, PI / 6), 0, 4.4, 0, { sy: 1.15, color: q % 2 ? 0xffffff : c1 }); G.caja('madera', 0, 0, 0, 1.1, 0.8, 1.1, { color: 0xb5813f }); for (const a of [-1, 1]) for (const b of [-1, 1]) G.cil('madera', a * 0.5, 0.8, b * 0.5, 0.03, 0.03, 1.6, { seg: 5, color: 0x5a3a20 }); G.terminar({ mundo: g }, { sombra: false }); E.mundo.add(g); E.vivos.push((t) => g.position.set(x + Math.sin(t * 0.13 + k) * 3, y + Math.sin(t * 0.4 + k * 2) * 0.8, z + Math.cos(t * 0.11 + k) * 3)); }
    { const cols = [0xff5a5f, 0xffa53a, 0xffe25a, 0x7ae582, 0x4cc9f0, 0xb388ff], [x, z] = en(-1.35, 120); cols.forEach((c1, k) => { const o = new THREE.Mesh(new THREE.TorusGeometry(74 - k * 3, 1.6, 6, 60, PI), new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: 0.55, fog: false })); o.position.set(x, AGUA - 4, z); o.lookAt(cx, AGUA - 4, cz); E.mundo.add(o); }); }
  } else { // polar: témpanos, pingüinos y la aurora
    for (let k = 0; k < 30; k++) { const [x, z] = en(az() * 6.28, 30 + az() * 70), s = 2 + az() * 4; O.malla('liso', geoRoca(az, { irregular: 0.28, seg: 2, aplana: 0.6 }), x, AGUA + 0.1, z, { sx: s * 1.5, sy: s * 0.35, sz: s, ry: az() * 6, color: 0xe4f4ff }); if (k % 3 === 0) O.malla('liso', new THREE.ConeGeometry(s * 0.6, s * (1.2 + az()), 5), x, AGUA + s * 0.7, z, { ry: az() * 6, color: 0xc4e4f8 }); else for (let q = 0; q < 3; q++) { const px = x + (az() - 0.5) * s, pz = z + (az() - 0.5) * s * 0.7, y = AGUA + s * 0.3; O.malla('liso', esfL, px, y + 0.5, pz, { sx: 0.34, sy: 0.55, sz: 0.32, color: 0x1b2230 }); const a = Math.atan2(cz - pz, cx - px); O.malla('liso', esfL, px + Math.cos(a) * 0.12, y + 0.45, pz + Math.sin(a) * 0.12, { sx: 0.27, sy: 0.44, sz: 0.27, color: 0xffffff }); O.malla('liso', esfL, px, y + 1.08, pz, { sx: 0.24, sy: 0.23, sz: 0.24, color: 0x1b2230 }); O.malla('liso', new THREE.ConeGeometry(0.06, 0.24, 6), px + Math.cos(a) * 0.3, y + 1.05, pz + Math.sin(a) * 0.3, { rz: -PI / 2, ry: -a, orden: 'YXZ', color: 0xffa52e }); } }
    for (let k = 0; k < 12; k++) { const [x, z] = en(k * 0.52 + 0.2, 120 + (k % 3) * 24), h = 24 + az() * 34; O.malla('liso', geoRoca(az, { irregular: 0.35, seg: 3 }), x, AGUA + h * 0.2, z, { sx: h * 0.8, sy: h * 0.8, sz: h * 0.6, color: 0xa8c8e8, tam: 8 }); }
    for (let k = 0; k < 3; k++) { const n = 60, g = new THREE.PlaneGeometry(260, 34, n, 1), P = g.attributes.position, x0 = P.array.slice(), o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color([0x5affb0, 0x6ad8ff, 0xb48aff][k]) }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float t; varying vec2 u; void main(){ float a=pow(1.-u.y,1.4)*smoothstep(0.,.12,u.y)*(.5+.5*sin(u.x*60.+t*1.3)*sin(u.x*23.-t*.7)); gl_FragColor=vec4(c,a*.55*sin(u.x*3.1416)); }' })); const [x, z] = en(-1.35 + (k - 1) * 0.35, 170); o.position.set(x, 62 + k * 7, z); o.lookAt(cx, 62 + k * 7, cz); E.mundo.add(o); E.vivos.push((t) => { o.material.uniforms.t.value = t + k * 9; for (let i = 0; i < P.count; i++) P.setZ(i, x0[i * 3 + 2] + Math.sin(x0[i * 3] * 0.05 + t * 0.4 + k) * 9); P.needsUpdate = true; }); }
  }
}
export function construir(E, I, S) {
  const lugar = LUGARES[I.lugar] ? I.lugar : 'japon', LG = LUGARES[lugar], jap = lugar === 'japon'; SAL = lugar;
  M.limpiar(E);
  const C = I.centro, cx = m(C.x), cz = m(C.y), az = azarDe(77), T = E.scene;
  E.camera.fov = 62; E.camera.far = 420; E.camera.updateProjectionMatrix();
  const dir = cielo(E, { ...LG.cielo }, cx * 2, cz * 2);
  T.fog.color.set(LG.niebla);
  // ---- mar ----
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = LG.mar[0]; c.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 170; k++) { c.strokeStyle = az() > 0.5 ? LG.mar[1] : LG.mar[2]; c.lineWidth = 1 + az() * 3; const x = az() * 256, y = az() * 256, r = 8 + az() * 24; for (const dx of [0, -256, 256]) for (const dy of [0, -256, 256]) { c.beginPath(); c.arc(x + dx, y + dy, r, 0.4, 1.9); c.stroke(); } }
  const tm = new THREE.CanvasTexture(cv); tm.wrapS = tm.wrapT = THREE.RepeatWrapping; tm.repeat.set(90, 90); tm.colorSpace = THREE.SRGBColorSpace; tm.anisotropy = 8;
  const mar = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-PI / 2), lugar === 'volcan' ? new THREE.MeshBasicMaterial({ map: tm }) : new THREE.MeshLambertMaterial({ map: tm, })); mar.position.set(cx, AGUA, cz); mar.receiveShadow = true; E.mundo.add(mar);
  E.vivos.push((t) => { tm.offset.set(t * 0.012, t * 0.008); mar.position.y = AGUA + Math.sin(t * 0.9) * 0.05; });
  // ---- islas con cerezos, el monte nevado, la puerta torii y farolillos ----
  const O = new Obra(), en = (a, d) => [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
  const cerezo = (x, y, z, s) => { O.cil('corteza', x, y - 0.3, z, 0.12 * s, 0.22 * s, 1.9 * s, { seg: 8, color: 0x7a5648, ao: 0 }); for (let k = 0; k < 6; k++) O.malla('liso', geoCopa(az, 1), x + (az() - 0.5) * 1.9 * s, y + (1.9 + az() * 0.9) * s, z + (az() - 0.5) * 1.9 * s, { sx: 1.0 * s, sy: 0.75 * s, sz: 1.0 * s, color: [0xffb7d5, 0xff9ec7, 0xffd0e4][k % 3], variar: 0.12, az }); };
  if (!jap) decorado(E, O, lugar, cx, cz, az, en);
  if (jap) for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + 0.35 + az() * 0.25, d = 36 + az() * 40, [x, z] = en(a, d), s = 4 + az() * 5;
    O.malla('roca', geoRoca(az, { irregular: 0.25, seg: 3 }), x, AGUA - 0.4, z, { sx: s * 1.6, sy: s * 0.42, sz: s * 1.2, ry: az() * 6, color: 0xd9c7ae, tam: 4 }); O.malla('hierba', geoRoca(az, { irregular: 0.12, seg: 3, aplana: 0.5 }), x, AGUA + s * 0.24, z, { sx: s * 1.35, sy: s * 0.18, sz: s, ry: az() * 6, color: 0x86c06a, tam: 4 });
    for (let q = 0; q < 3; q++) cerezo(x + (az() - 0.5) * s * 1.5, AGUA + s * 0.36, z + (az() - 0.5) * s, 0.9 + az() * 0.7);
  }
  if (jap) { const [x, z] = en(-1.35, 210), n = 40, pf = [[96, 0], [70, 10], [46, 24], [26, 42], [13, 55], [9, 57], [6, 54]].map(([r, y]) => new THREE.Vector2(r, y)), g = new THREE.LatheGeometry(pf.reverse(), n), P = g.attributes.position, col = []; for (let k = 0; k < P.count; k++) { const y = P.getY(k), a = Math.atan2(P.getZ(k), P.getX(k)), f = Math.max(0, Math.min(1, (y - 32 - Math.sin(a * 7) * 6) / 6)); const q = new THREE.Color(0x5d7fae).lerp(new THREE.Color(0xffffff), f); col.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); o.position.set(x, AGUA - 1, z); E.mundo.add(o); }
  if (jap) { const [x, z] = en(0.95, 27), ry = -0.95 + PI / 2, ca = Math.cos(ry), sa = Math.sin(ry), R = 0xe0402c, p = (l) => [x + ca * l, z - sa * l]; for (const s of [-1, 1]) { const [a, b] = p(s * 3); O.cil('liso', a, AGUA - 1, b, 0.36, 0.44, 8.4, { seg: 16, color: R, ao: 0 }); O.cil('liso', a, AGUA - 1, b, 0.55, 0.6, 1.6, { seg: 16, color: 0x26262e, ao: 0 }); } O.caja('liso', x, 4.0, z, 7.6, 0.5, 0.5, { ry, color: R, ao: 0 }); O.caja('liso', x, 5.0, z, 9.4, 0.55, 0.75, { ry, color: R, ao: 0 }); O.caja('liso', x, 5.55, z, 10.2, 0.28, 0.95, { ry, color: 0x26262e, ao: 0 }); O.caja('liso', x, 4.45, z, 0.7, 0.9, 0.3, { ry, color: 0xffd23f, ao: 0 }); }
  // barcas con público alrededor
  const RP = m(I.mapa.ancho) / 2 - 6, gente = [], cols = [0xff5a7a, 0xffd23f, 0x4cc9f0, 0x7ae582, 0xb388ff, 0xffffff, 0xff9f1c];
  for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * PI + 0.2, [x, z] = en(a, RP + 9.5 + (k % 2) * 2.4), ry = -a + PI / 2, ca = Math.cos(ry), sa = Math.sin(ry); O.malla('madera', geoBlanda(1, 1, 1, 0.28), x, AGUA + 0.35, z, { sx: 6.2, sy: 1.1, sz: 2.3, ry, color: [0xb5713c, 0x9c5a34, 0xc98f5a][k % 3], tam: 1.5 }); O.caja('madera', x, AGUA + 0.85, z, 5.6, 0.1, 1.9, { ry, color: 0xe3b982, ao: 0 }); for (const s of [-1, 1]) { const px = x + ca * s * 2.7, pz = z - sa * s * 2.7; O.cil('madera', px, AGUA + 0.8, pz, 0.05, 0.06, 2.6, { seg: 6, color: 0x7a4a2a, ao: 0 }); O.malla('liso:luz', new THREE.SphereGeometry(1, 12, 9), px, AGUA + 3.3, pz, { sx: 0.3, sy: 0.36, sz: 0.3, color: k % 2 ? 0xffb347 : 0xff6b57 }); } for (let q = 0; q < 14; q++) { const l = (q % 7 - 3) * 0.72, w = q < 7 ? -0.45 : 0.45; if (az() < 0.85) gente.push([x + ca * l + sa * w, AGUA + 0.95, z - sa * l + ca * w, cols[az() * 7 | 0], az()]); } }
  O.terminar(E, { sombra: false });
  { const g = new THREE.CapsuleGeometry(0.21, 0.42, 3, 8), a = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), gente.length), b = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 10, 8), new THREE.MeshLambertMaterial(), gente.length), X = new THREE.Matrix4(), cc = new THREE.Color(); gente.forEach(([, , , k, f], i) => { a.setColorAt(i, cc.set(k)); b.setColorAt(i, cc.set([0xf2c9a0, 0xc68a5e, 0x8a5a3a][f * 3 | 0])); }); a.frustumCulled = b.frustumCulled = false; E.mundo.add(a, b); if (S) S.euforia = 0; E.vivos.push((t) => { const eu = S ? S.euforia || 0 : 0; gente.forEach(([x, y, z, , f], i) => { const s = Math.max(0, Math.sin(t * (4 + f * 3 + eu * 4) + f * 20)) * (0.12 + eu * 0.35); X.makeTranslation(x, y + 0.4 + s, z); a.setMatrixAt(i, X); X.makeTranslation(x, y + 0.98 + s, z); b.setMatrixAt(i, X); }); a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; }); }
  // pétalos que caen
  { const n = 130, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), se = Array.from({ length: n }, () => [cx + (az() - 0.5) * 46, cz + (az() - 0.5) * 46, az(), 0.5 + az()]); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ color: LG.cae, size: 0.13, transparent: true, opacity: 0.95 })); o.frustumCulled = false; E.mundo.add(o); E.vivos.push((t) => { for (let k = 0; k < n; k++) { const [x, z, f, v] = se[k], q = (t * 0.05 * v + f) % 1; P[k * 3] = x + Math.sin(t * v + k) * 1.1 + q * 5; P[k * 3 + 1] = AGUA + 13 - q * 13; P[k * 3 + 2] = z + Math.cos(t * v * 0.8 + k) * 1.1; } g.attributes.position.needsUpdate = true; }); }
  // ---- plataforma: un grupo que se balancea ----
  if (S) { const p = new THREE.Group(); p.position.set(cx, 0, cz); E.mundo.add(p); S.plat = { g: p, tapa: null, partes: [], firma: '' }; S.cosas = new THREE.Group(); E.mundo.add(S.cosas); }
  sombrasFijas(E, cx * 2 + 8, cz * 2 + 8, dir.clone().set(-0.45, 1, -0.5).normalize(), { color: 0xfff0d8, cieloC: 0xe8f3ff, sueloC: 0x9a8a72, fuerza: 2.2, ambiente: 1.75, ...LG.luz });
  E.renderer.shadowMap.needsUpdate = true;
}

// materiales de la plataforma
let MP = null;
function mats() {
  if (MP) return MP;
  const t = (n, r) => { const q = textura(n).clone(); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(r, r); q.needsUpdate = true; q.eterna = true; return q; };
  const barro = t('tierra', 0.35), paja = textura('paja').clone(); paja.wrapS = paja.wrapT = THREE.RepeatWrapping; paja.repeat.set(26, 1); paja.needsUpdate = true; paja.eterna = true; const mad = t('madera', 1); mad.repeat.set(16, 1);
  MP = { barro, paja, mad };
  return MP;
}
// Hielo de verdad: azul claro con vetas blancas y grietas
let tHielo = null;
function texHielo() {
  if (tHielo) return tHielo;
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d');
  c.fillStyle = '#a9ddf5'; c.fillRect(0, 0, n, n);
  let q = 7; const az = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 60; k++) { const x = az() * n, y = az() * n, r = 25 + az() * 80, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, az() > 0.45 ? 'rgba(255,255,255,0.4)' : 'rgba(70,160,210,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, n, n); }
  for (let k = 0; k < 26; k++) { let x = az() * n, y = az() * n, a = az() * 6.28; c.strokeStyle = `rgba(255,255,255,${0.45 + az() * 0.5})`; c.lineWidth = 0.8 + az() * 2; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 6; i++) { a += (az() - 0.5) * 1.1; x += Math.cos(a) * (18 + az() * 26); y += Math.sin(a) * (18 + az() * 26); c.lineTo(x, y); } c.stroke(); }
  tHielo = new THREE.CanvasTexture(cv); tHielo.colorSpace = THREE.SRGBColorSpace; tHielo.wrapS = tHielo.wrapT = THREE.RepeatWrapping; tHielo.eterna = true;
  tHielo.repeat.copy(mats().barro.repeat); return tHielo;
}
const COL = { tapa: 0xf0d6a4, lado: 0xc08a56, paja: 0xffe7a0, hTapa: 0xd4f1ff, hLado: 0x8cc6e2, hPaja: 0xf2fcff };

// forma de la plataforma (en metros, centrada): se recorta de verdad, con sus agujeros
function forma(pl) {
  const s = new THREE.Shape(), r = m(pl.r);
  if (pl.tipo === 'cuadrada') { const h = r * 0.86, k = 0.35; s.moveTo(-h + k, -h); s.lineTo(h - k, -h); s.quadraticCurveTo(h, -h, h, -h + k); s.lineTo(h, h - k); s.quadraticCurveTo(h, h, h - k, h); s.lineTo(-h + k, h); s.quadraticCurveTo(-h, h, -h, h - k); s.lineTo(-h, -h + k); s.quadraticCurveTo(-h, -h, -h + k, -h); }
  else s.absarc(0, 0, r, 0, 2 * PI, false);
  const ag = (x, y, q) => { const p = new THREE.Path(); p.absarc(x, y, q, 0, 2 * PI, true); s.holes.push(p); };
  if (pl.tipo === 'donut') ag(0, 0, r * 0.34);
  if (pl.tipo === 'agujeros') for (const [x, y, q] of pl.ag) ag(m(x - pl.x), m(y - pl.y), m(q));
  return s;
}
function dibujarPlataforma(S, f, t) {
  const P = S.plat, pl = f.pl, hielo = !!f.hielo, X = mats();
  // todo el conjunto se inclina con el balancín
  S.inc[0] += (f.inc[0] - S.inc[0]) * 0.12; S.inc[1] += (f.inc[1] - S.inc[1]) * 0.12;
  P.g.rotation.set(S.inc[1] * 0.16, 0, -S.inc[0] * 0.16);
  const tipoNuevo = P.tipo !== `${pl.tipo}|${f.rn}`;
  if (tipoNuevo) {
    for (const o of [...P.g.children]) { P.g.remove(o); o.traverse((q) => q.geometry?.dispose()); }
    P.tipo = `${pl.tipo}|${f.rn}`; P.partes = []; P.firma = ''; P.tiles = null; P.agL = [];
    P.mTapa = new THREE.MeshLambertMaterial({ map: X.barro, color: COL.tapa }); P.mLado = new THREE.MeshLambertMaterial({ map: X.mad, color: COL.lado, side: THREE.DoubleSide }); P.mPaja = new THREE.MeshLambertMaterial({ map: X.paja, color: COL.paja }); P.mBlanco = new THREE.MeshLambertMaterial({ color: 0xffffff });
    if (pl.tipo === 'trozos') {
      const L = m(SUMO.LOSETA) - 0.09, gT = geoBlanda(L, GROSOR, L, 0.09); P.tiles = losetas(pl.x, pl.y, pl.r0).map((q, i) => { const o = new THREE.Mesh(gT, new THREE.MeshLambertMaterial({ map: X.barro, color: (Math.round((q.x + q.y) / SUMO.LOSETA) % 2) ? 0xf0d6a4 : 0xe2c088 })); o.castShadow = o.receiveShadow = true; o.position.set(m(q.x - pl.x), -GROSOR / 2, m(q.y - pl.y)); P.g.add(o); return { o, q, cae: 0, i }; });
    } else {
      const tapa = new THREE.Mesh(new THREE.BufferGeometry(), P.mTapa); tapa.receiveShadow = true; P.g.add(tapa); P.tapa = tapa;
      // canto: madera con aros; por debajo, los pilotes
      const lado = pl.tipo === 'cuadrada' ? new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), P.mLado) : new THREE.Mesh(new THREE.CylinderGeometry(1, 0.93, 1, 56, 1, true), P.mLado); lado.castShadow = true; P.g.add(lado); P.lado = lado;
      const fondo = pl.tipo === 'cuadrada' ? null : new THREE.Mesh(new THREE.RingGeometry(pl.tipo === 'donut' ? 0.34 : 0, 0.93, 48).rotateX(PI / 2), new THREE.MeshLambertMaterial({ color: 0x6d4a30 })); if (fondo && pl.tipo !== 'agujeros') { P.g.add(fondo); P.fondo = fondo; } else P.fondo = null;
      P.aro = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 10, 72).rotateX(PI / 2), P.mPaja); P.aro.castShadow = false; P.g.add(P.aro);
      P.borde = pl.tipo === 'cuadrada' ? null : new THREE.Mesh(new THREE.TorusGeometry(1, 0.016, 8, 72).rotateX(PI / 2), P.mPaja); if (P.borde) P.g.add(P.borde);
      const nAg = pl.tipo === 'donut' ? 1 : pl.tipo === 'agujeros' ? 3 : 0; for (let k = 0; k < nAg; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 30, 1, true), P.mLado), a = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 34).rotateX(PI / 2), P.mPaja); P.g.add(w, a); P.agL.push([w, a]); }
      if (pl.tipo !== 'donut') for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 1.3), P.mBlanco); l.position.set(s * 0.6, 0.012, 0); l.receiveShadow = true; P.g.add(l); }
      // pilotes que la sostienen (se encogen con ella)
      P.pil = [0, 1, 2, 3].map((k) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 5, 12), P.mLado); o.userData.a = PI / 4 + k * PI / 2; P.g.add(o); return o; });
    }
  }
  // hielo: se vuelve azul y brilla
  P.hielo = (P.hielo || 0) + ((hielo ? 1 : 0) - (P.hielo || 0)) * 0.08; const mez = (o, a, b) => o.color.set(a).lerp(_c.set(b), P.hielo);
  mez(P.mTapa, COL.tapa, COL.hTapa); mez(P.mLado, COL.lado, COL.hLado); mez(P.mPaja, COL.paja, COL.hPaja); { const m = P.hielo > 0.35 ? texHielo() : X.barro; if (P.mTapa.map !== m) P.mTapa.map = m; } P.mTapa.emissive.set(0x1d4a66).multiplyScalar(P.hielo * (0.6 + Math.sin(t * 3) * 0.15));
  if (P.tiles) {
    const rotas = new Set(pl.rotas), tb = new Set(pl.tb);
    for (const q of P.tiles) {
      const fuera = rotas.has(q.i) || Math.hypot(q.q.x - pl.x, q.q.y - pl.y) > pl.r + 10;
      const bx = m(q.q.x - pl.x), bz = m(q.q.y - pl.y);
      if (fuera) { q.cae += 0.016; q.o.visible = q.cae < 1.6; q.o.position.y = -GROSOR / 2 - q.cae * q.cae * 6; q.o.rotation.z = q.cae * 0.9 * (q.i % 2 ? 1 : -1); q.o.rotation.x = q.cae * 0.6; }
      else { q.cae = 0; q.o.visible = true; const k = tb.has(q.i) ? 0.07 : 0; q.o.position.set(bx + Math.sin(t * 60 + q.i) * k, -GROSOR / 2 - (k ? 0.08 : 0), bz + Math.cos(t * 53 + q.i) * k); q.o.rotation.set(0, 0, 0); { const mh = P.hielo > 0.35 ? texHielo() : X.barro; if (q.o.material.map !== mh) q.o.material.map = mh; } q.o.material.color.set(tb.has(q.i) ? 0xff9a6a : (Math.round((q.q.x + q.q.y) / SUMO.LOSETA) % 2) ? 0xf0d6a4 : 0xe2c088).lerp(_c.set(COL.hTapa), P.hielo); }
    }
    return;
  }
  const r = m(pl.r), firma = `${Math.round(pl.r)}|${pl.tipo === 'agujeros' ? pl.ag.map((a) => a.map((v) => Math.round(v)).join()).join() : ''}`;
  if (firma !== P.firma) {
    P.firma = firma; P.tapa.geometry.dispose(); const g = new THREE.ShapeGeometry(forma(pl), pl.tipo === 'agujeros' ? 22 : 36); g.rotateX(PI / 2);
    const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const a = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = a; } const N = g.attributes.normal; for (let k = 0; k < N.count; k++) N.setXYZ(k, 0, 1, 0); P.tapa.geometry = g;
    if (pl.tipo === 'cuadrada') P.lado.scale.set(r * 1.72, GROSOR, r * 1.72); else P.lado.scale.set(r, GROSOR, r); P.lado.position.y = -GROSOR / 2 - 0.004;
    if (P.fondo) { P.fondo.scale.set(r, 1, r); P.fondo.position.y = -GROSOR; }
    P.aro.scale.set(r * 0.82, 4.4, r * 0.82); P.aro.position.y = 0.03; if (P.borde) { P.borde.scale.set(r, 5, r); P.borde.position.y = 0; }
    P.agL.forEach(([w, a], k) => { const [x, z, q] = pl.tipo === 'donut' ? [0, 0, r * 0.34] : [m(pl.ag[k][0] - pl.x), m(pl.ag[k][1] - pl.y), m(pl.ag[k][2])]; w.position.set(x, -GROSOR / 2, z); w.scale.set(q, GROSOR, q); a.position.set(x, 0.02, z); a.scale.set(q, 1.6, q); });
    P.pil.forEach((o) => o.position.set(Math.cos(o.userData.a) * r * 0.66, -GROSOR - 2.4, Math.sin(o.userData.a) * r * 0.66));
  }
  const ang = pl.tipo === 'cuadrada' ? -pl.ang : 0; P.tapa.rotation.y = ang; P.lado.rotation.y = ang; P.pil.forEach((o) => { o.visible = pl.tipo !== 'agujeros'; });
}
const _c = new THREE.Color();
// altura del suelo en (x, y) con la plataforma inclinada
const alturaEn = (S, pl, x, y) => -m(x - pl.x) * Math.sin(S.inc[0] * 0.16) - m(y - pl.y) * Math.sin(S.inc[1] * 0.16);

// ============================================================
//  Los luchadores
// ============================================================
// cada luchador, con su planta: [ancho, alto]
const CUERPO = { culazo: [1.06, 0.95], rafaga: [0.93, 1.1], roca: [1.1, 0.97], tifon: [1.0, 0.93], zarpas: [1.03, 1.02] };
function luchador(vista, id, tipo) {
  const info = vista.jugadoresSala.get(id) || { color: '#cccccc', nombre: '?' };
  const g = M.crearPersonaje(info.color, info.nombre, id === vista.miId ? '#ffd23f' : '#ffffff', info.quien);
  M.vestirSumo(g, info, tipo); g.userData.nombreSp.position.y = 2.32;
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
  // aro del suelo que se llena al cargar la embestida
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.04, 40, 1, 0, 2 * PI).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })); aro.visible = false;
  // disco de su color en el suelo: para distinguirlos de un vistazo
  const disco = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  return { g, sombra, aro, disco, tipo, ang: null, emb: 0, golpe: 0, fase: Math.random() * 6, firma: `${info.color}|${info.quien}|${info.sombrero}|${info.cara}|${tipo}` };
}
// Las posturas: guardia, andar balanceándose, cargar agachado, embestir con las palmas, volar…
const _q = new THREE.Quaternion();
function postura(L, p, d, vel, carga, dt, t) {
  const u = L.g.userData, J = u.J, pr = (i, a, f, ro, to = 0) => { const N = i ? 'D' : 'I', s = i ? 1 : -1; J['muslo' + N].rotation.set(-s * f, 0, a); J['rodilla' + N].rotation.set(0, 0, -ro); J['tobillo' + N].rotation.set(0, 0, to); };
  M.animarPersonaje(L.g, 0, dt); J.raiz.rotation.set(0, 0, 0); J.raiz.position.set(0, 0, 0);
  const lado = (i) => (i ? 1 : -1), tt = t + L.fase, vel01 = Math.min(1, vel / 7);
  L.paso = (L.paso || 0) + dt * (2 + vel * 1.55);
  if (d.cae || d.m) {                    // mareado, resbalando o cayendo: brazos y piernas al aire
    const q = tt * 13; J.raiz.rotation.z = d.cae ? Math.min(1.2, (L.tCae = (L.tCae || 0) + dt) * 2.4) : Math.sin(q * 0.5) * 0.3 + 0.35; J.raiz.rotation.x = Math.sin(q * 0.45) * 0.3;
    for (let i = 0; i < 2; i++) { const N = i ? 'D' : 'I'; J['hombro' + N].rotation.set(-lado(i) * (1.5 + Math.sin(q + i * 2) * 0.4), 0, Math.cos(q + i) * 0.6); J['codo' + N].rotation.set(0, 0, 0.4); pr(i, 0.7 + Math.sin(q + i * PI) * 0.5, 0.35, 0.9); }
    J.cabeza.rotation.x = Math.sin(q * 0.7) * 0.35; return;
  }
  L.tCae = 0; if (d.h && habilidad(L, p, d, dt, tt, pr)) return;
  if (p.z > 6) {                          // salto (o supersalto): se encoge como una bomba
    J.torso.rotation.z = -0.25; for (let i = 0; i < 2; i++) { pr(i, 1.15, 0.4, 1.7, 0.2); mano(J, i, V(0.42, 0.42 + Math.sin(tt * 14 + i) * 0.05, lado(i) * 0.5), V(-0.3, -0.6, lado(i))); } return;
  }
  if (L.emb > 0) {                        // ¡embestida! inclinado, las dos palmas por delante
    const k = Math.sin(Math.min(1, L.emb / 0.34) * PI * 0.9 + 0.15); J.raiz.position.y = -0.2 * k; J.torso.rotation.z = -0.62 * k; J.cuello.rotation.z = 0.5 * k;
    pr(0, 0.95 * k, 0.4, 1.15 * k, 0.2); pr(1, -0.75 * k, 0.35, 0.35, 0.35 * k); for (let i = 0; i < 2; i++) mano(J, i, V(0.62, 0.2, lado(i) * 0.17), V(-0.1, -1, lado(i) * 0.7), V(0.35, 1, 0), V(1, -0.2, 0)); return;
  }
  if (carga > 0) {                        // cargando (tachiai): en cuclillas con los puños casi en el suelo, temblando
    const k = Math.min(1, carga / 0.35), te = Math.sin(tt * 55) * 0.012 * Math.min(1, carga); J.raiz.position.y = -0.4 * k; J.raiz.position.x = te; J.torso.rotation.z = -0.72 * k; J.cuello.rotation.z = 0.62 * k;
    for (let i = 0; i < 2; i++) { pie(J, i, -0.06, 0, lado(i) * 0.33, 0); mano(J, i, V(0.42, -0.42 * k, lado(i) * 0.2), V(-0.4, -0.2, lado(i))); } return;
  }
  // andar de sumo: pasos cortos y abiertos, el cuerpo se balancea y los brazos separados
  const s = Math.sin(L.paso), a = Math.max(vel01, 0);
  if (a > 0.08) {
    J.raiz.position.y = -0.09 + Math.abs(s) * 0.05; J.raiz.rotation.x = s * 0.1 * a; J.torso.rotation.x = -s * 0.08 * a; J.torso.rotation.y = s * 0.16 * a; J.torso.rotation.z = -0.12 - 0.12 * a; J.cuello.rotation.z = 0.16;
    for (let i = 0; i < 2; i++) { const q = Math.sin(L.paso + i * PI), c = Math.max(0, Math.cos(L.paso + i * PI)); pr(i, 0.25 + q * 0.6 * a, 0.22, 0.45 + c * 0.8 * a, 0.12); const N = i ? 'D' : 'I'; J['hombro' + N].rotation.set(-lado(i) * 0.6, 0, 0.45 - q * 0.4 * a); J['codo' + N].rotation.set(0, 0, 1.1); }
  } else {                                // guardia: rodillas dobladas, manos listas y se balancea de un pie a otro
    const b = Math.sin(tt * 2.2); J.raiz.position.y = -0.17 + Math.sin(tt * 4.4) * 0.008; J.torso.rotation.z = -0.24 + Math.sin(tt * 2) * 0.02; J.torso.rotation.x = b * 0.05; J.cuello.rotation.z = 0.2;
    for (let i = 0; i < 2; i++) { pie(J, i, 0.02, Math.max(0, b * lado(i) - 0.75) * 0.25, lado(i) * 0.3, 0); mano(J, i, V(0.46, 0.02 + Math.sin(tt * 3 + i) * 0.03, lado(i) * 0.36), V(-0.3, -1, lado(i) * 0.8), V(0.8, 0.6, 0), V(0.3, -0.2, -lado(i))); }
  }
}

// ---------- cosas: cajas, plátanos y bolas ----------
let G3 = null;
function geos() {
  if (G3) return G3;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#ffd23f'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#c98a10'; c.lineWidth = 12; c.strokeRect(6, 6, 116, 116); c.font = 'bold 92px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 12; c.strokeStyle = '#7a4b00'; c.strokeText('?', 64, 70); c.fillStyle = '#ffffff'; c.fillText('?', 64, 70); const tq = new THREE.CanvasTexture(cv); tq.colorSpace = THREE.SRGBColorSpace; tq.eterna = true;
  const cp = document.createElement('canvas'); cp.width = 256; cp.height = 16; const d = cp.getContext('2d'); ['#ff5a5f', '#ffffff', '#3ec1ff', '#ffd23f', '#ffffff', '#80ed99'].forEach((q, k) => { d.fillStyle = q; d.fillRect(k * 256 / 6, 0, 256 / 6 + 1, 16); }); const tp = new THREE.CanvasTexture(cp); tp.colorSpace = THREE.SRGBColorSpace; tp.eterna = true;
  const pl = () => { const g = new THREE.Group(), am = new THREE.MeshLambertMaterial({ color: 0xffe14d, emissive: 0x332a00 }), ma = new THREE.MeshLambertMaterial({ color: 0x5a3c1a }); const cu = new THREE.CatmullRomCurve3([V(0, 0.05, 0), V(0.05, 0.2, 0), V(0.02, 0.36, 0), V(-0.06, 0.46, 0)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(cu, 10, 0.075, 8), am)); const pt = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), ma); pt.position.set(-0.07, 0.48, 0); g.add(pt); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.4, q = new THREE.CatmullRomCurve3([V(0, 0.14, 0), V(Math.cos(a) * 0.17, 0.13, Math.sin(a) * 0.17), V(Math.cos(a) * 0.36, 0.03, Math.sin(a) * 0.36)]); const o = new THREE.Mesh(new THREE.TubeGeometry(q, 8, 0.05, 6), am); g.add(o); } return g; };
  G3 = { caja: new THREE.BoxGeometry(0.95, 0.95, 0.95), tq, tp, pl, esf: new THREE.SphereGeometry(1, 24, 16) };
  return G3;
}
function piscina(S, clave, crear) { const P = (S.pis = S.pis || {}); const q = (P[clave] = P[clave] || []); return (n) => { while (q.length < n) { const o = crear(); S.cosas.add(o); q.push(o); } q.forEach((o, i) => { o.visible = i < n; }); return q; }; }
function dibujarCosas(S, f, dt, t) {
  const X = geos(), pl = f.pl, h = (x, y) => alturaEn(S, pl, x, y);
  const ca = piscina(S, 'cajas', () => { const o = new THREE.Mesh(X.caja, new THREE.MeshLambertMaterial({ map: X.tq, emissive: 0x3a2a00 })); o.castShadow = true; return o; })(f.cajas.length); f.cajas.forEach(([x, y], i) => { ca[i].position.set(m(x), h(x, y) + 0.95 + Math.sin(t * 3 + x) * 0.14, m(y)); ca[i].rotation.set(0.15, t * 1.4 + i, 0); });
  const pt = piscina(S, 'plat', X.pl)(f.pt.length); f.pt.forEach(([x, y, cae], i) => { pt[i].position.set(m(x), h(x, y) + cae * 8, m(y)); pt[i].rotation.y = x + cae * 9; pt[i].scale.setScalar(1.25); });
  const ahora = performance.now(), vistos = new Set();
  for (const [id, x, y, r, esPelota] of f.bolas) {
    vistos.add(id); let b = S.bolas.get(id);
    if (!b) { const mt = esPelota ? new THREE.MeshLambertMaterial({ map: X.tp }) : new THREE.MeshPhongMaterial({ color: 0x5a2fb0, shininess: 90, specular: 0x8877cc }), o = new THREE.Mesh(X.esf, mt); if (!esPelota) for (const [a, e] of [[0.2, 0.3], [-0.2, 0.3], [0, 0.62]]) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0x12061f })); q.position.set(Math.sin(a) * 0.9, Math.sin(e) * 0.9, Math.cos(a) * Math.cos(e) * 0.93); o.add(q); } S.cosas.add(o); b = { o, x, y, t0: ahora }; S.bolas.set(id, b); }
    b.x += (x - b.x) * Math.min(1, dt * 14); b.y += (y - b.y) * Math.min(1, dt * 14);
    const R = m(r), edad = (ahora - b.t0) / 1000, cae = esPelota ? Math.max(0, (0.5 - edad) / 0.5) * 9 : 0, o = b.o; o.scale.setScalar(R);
    const fuera = !sobrePlataforma(pl, b.x, b.y, r * 0.5); b.hu = fuera ? (b.hu || 0) + dt * 3 : 0; o.position.set(m(b.x), h(b.x, b.y) * (fuera ? 0 : 1) + R + cae - (esPelota || !fuera ? 0 : Math.min(4, b.hu * b.hu)), m(b.y));
    const vx = x - (b.ax ?? x), vy = y - (b.ay ?? y); b.ax = x; b.ay = y; const v = Math.hypot(vx, vy); if (v > 0.1) { b.eje = V(vy / v, 0, -vx / v); b.vr = v; } if (b.eje) o.quaternion.premultiply(_q.setFromAxisAngle(b.eje, dt * (b.vr || 0) * 22 / Math.max(8, r)));
  }
  for (const [id, b] of S.bolas) if (!vistos.has(id)) { S.cosas.remove(b.o); S.bolas.delete(id); }
}

// ---------- nubes de los eliminados ----------
function nubeModelo(vista, id) {
  const info = vista.jugadoresSala.get(id) || { color: '#cccccc', nombre: '' }, g = new THREE.Group(), b = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x556677, transparent: true, opacity: 0.94 });
  for (const [x, y, z, r] of [[-0.85, 0, 0, 0.55], [-0.3, 0.28, 0.1, 0.68], [0.42, 0.2, -0.05, 0.62], [0.95, -0.03, 0, 0.48], [0, -0.12, 0.25, 0.62], [0, -0.05, -0.35, 0.55]]) { const o = new THREE.Mesh(geos().esf, b); o.position.set(x, y, z); o.scale.set(r, r * 0.8, r); g.add(o); }
  // su cara, asomando (la foto de la persona o su color)
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const pinta = () => { c.clearRect(0, 0, 128, 128); c.fillStyle = info.color; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); const im = fotoCara(info.quien); c.save(); c.beginPath(); c.arc(64, 64, 52, 0, 7); c.clip(); if (im) { const k = 118 / Math.min(im.width, im.height); c.drawImage(im, 64 - im.width * k / 2, 60 - im.height * k / 2, im.width * k, im.height * k); } else { c.fillStyle = '#1b1b2f'; c.beginPath(); c.arc(44, 56, 8, 0, 7); c.arc(84, 56, 8, 0, 7); c.fill(); c.lineWidth = 6; c.beginPath(); c.arc(64, 78, 16, 0.2, PI - 0.2); c.stroke(); } c.restore(); t.needsUpdate = true; return !info.quien || !!im; };
  if (!pinta()) window.addEventListener('caraCargada', pinta, { once: true });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true })); s.scale.setScalar(1.05); s.position.y = 0.25; g.add(s); s.userData.cara = true;
  const n = M.cartelNombre(info.nombre, id === vista.miId ? '#ffd23f' : '#ffffff'); n.position.y = 1.35; g.add(n);
  g.userData.x = null; return g;
}
function dibujarNubes(S, vista, f, dt, t) {
  const vistos = new Set();
  for (const [id, x, y] of f.nubes) {
    vistos.add(id); let g = S.nubes.get(id); if (!g) { g = nubeModelo(vista, id); S.E.mundo.add(g); S.nubes.set(id, g); g.userData.x = x; g.userData.y = y; }
    const u = g.userData, k = Math.min(1, dt * 12); u.x += (x - u.x) * k; u.y += (y - u.y) * k; g.position.set(m(u.x), 5.2 + Math.sin(t * 1.8 + x) * 0.15, m(u.y)); g.rotation.y = -S.mira.giro - PI / 2;
    const cara = g.children.find((o) => o.userData.cara); if (cara) cara.position.set(0, 0.25, 0.75);
  }
  for (const [id, g] of S.nubes) if (!vistos.has(id)) { S.E.mundo.remove(g); S.nubes.delete(id); }
}

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const S = vista.sumo, E = S.E, f = S.foto;
  if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000, pl = f.pl;
  S.euforia = Math.max(0, (S.euforia || 0) - dt * 0.35);
  dibujarPlataforma(S, f, t); dibujarCosas(S, f, dt, t); dibujarNubes(S, vista, f, dt, t);
  // ---- luchadores ----
  const datos = new Map(f.j.map((q) => [q.id, q])), vistos = new Set(); let yo = null;
  for (const p of estado.jugadores) {
    const d = datos.get(p.id); if (!d) continue; vistos.add(p.id);
    let L = S.modelos.get(p.id); const info = vista.jugadoresSala.get(p.id) || {};
    if (!L || L.firma !== `${info.color}|${info.quien}|${info.sombrero}|${info.cara}|${d.l}`) { if (L) quitar(E, L); L = luchador(vista, p.id, d.l); E.mundo.add(L.g, L.sombra, L.aro, L.disco); S.modelos.set(p.id, L); }
    const mio = p.id === vista.miId, pr = mio && vista.pred && !vista.pred.siguiendoServidor ? vista.pred : null; if (mio) yo = p;
    const vel = Math.hypot(p.vx, p.vy) / 40, carga = pr ? pr.carga || 0 : d.ca;
    // mira hacia donde anda (cargando o quieto, hacia donde va a embestir)
    let q = L.ang ?? Math.atan2(pl.y - p.y, pl.x - p.x); if (pr && carga > 0) q = Math.atan2(pr.dir.y, pr.dir.x); else if (vel > 0.7 && !d.m) q = Math.atan2(p.vy, p.vx);
    L.ang = L.ang === null ? q : L.ang + corto(q - L.ang) * Math.min(1, dt * 11);
    L.emb = Math.max(0, L.emb - dt); L.golpe = Math.max(0, L.golpe - dt);
    const suelo = p.z < 0 ? 0 : alturaEn(S, pl, p.x, p.y), y = suelo + m(p.z);
    L.g.position.set(m(p.x), y, m(p.y)); L.g.rotation.set(0, -L.ang, 0);
    postura(L, p, d, vel, carga, dt, t);
    const u = L.g.userData, ta = d.l === 'culazo' ? 1.06 : d.l === 'roca' ? (d.h === 'roca' ? 1.2 : 1.1) : 1.08; L.ta = (L.ta || ta) + (ta - (L.ta || ta)) * Math.min(1, dt * 12); const esc = L.ta + L.golpe * 0.25, cq = CUERPO[d.l] || CUERPO.culazo; L.g.scale.set(esc * cq[0], (L.ta - L.golpe * 0.3) * cq[1], esc * cq[0]);
    L.g.visible = y > AGUA - 1.4; L.sombra.visible = p.z >= 0 && sobrePlataforma(pl, p.x, p.y); L.sombra.position.set(m(p.x), suelo + 0.03, m(p.y)); L.sombra.scale.setScalar(Math.max(0.4, 1 - p.z / 500));
    L.disco.visible = L.sombra.visible && y > -0.5; L.disco.position.set(m(p.x), suelo + 0.035, m(p.y)); efectosHab(S, vista, L, p, d, datos, estado, dt, t, y);
    if (y < AGUA + 0.4 && !L.chof) { L.chof = true; salpicar(S, p.x, p.y); } if (p.z >= 0) L.chof = false;
    // aro de carga: se va cerrando
    L.aro.visible = carga > 0.02 || !!d.im;
    if (carga > 0.02) { const k = Math.min(1, carga / SUMO.CARGA_MAX); L.aro.material.color.set(k >= 1 ? 0xff3b3b : 0xffd23f); L.aro.scale.setScalar(1.35 - k * 0.45 + (k >= 1 ? Math.sin(t * 30) * 0.05 : 0)); L.aro.material.opacity = 0.9; }
    else if (d.im) { const k = (t * 1.5) % 1; L.aro.material.color.set(0xff5a5f); L.aro.scale.setScalar(6 * (1 - k) + 0.6); L.aro.material.opacity = k * 0.8; }
    L.aro.position.set(m(p.x), suelo + 0.045, m(p.y));
    // guante gigante
    if (d.gu && !u.guante) { const gg = new THREE.Group(), r = new THREE.MeshPhongMaterial({ color: 0xff2f2f, shininess: 60 }); const a = new THREE.Mesh(geos().esf, r), b = new THREE.Mesh(geos().esf, r), c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 16), new THREE.MeshLambertMaterial({ color: 0xffffff })); a.scale.set(0.34, 0.4, 0.34); a.position.y = -0.36; b.scale.set(0.14, 0.2, 0.14); b.position.set(0.24, -0.26, 0); c.position.y = -0.02; gg.add(a, b, c); u.J.munecaD.add(gg); u.guante = gg; }
    if (u.guante) u.guante.visible = !!d.gu;
  }
  for (const [id, L] of S.modelos) if (!vistos.has(id)) { quitar(E, L); S.modelos.delete(id); }

  // ---- cámara: detrás de mí; al torcer, gira conmigo (como en los coches de choque) ----
  const nube = S.nubes.get(vista.miId), ex = vista.entrada?.x || 0, ey = vista.entrada?.y || 0;
  if (f.f === 'juego' && !vista.pausa && Math.abs(ex) > 0.12) { S.mira.giro += ex * Math.min(1, 0.45 + Math.abs(ey)) * 1.7 * dt * (yo && (vista.pred?.carga || 0) > 0 ? 1.25 : 1); S.tMira = (S.tMira || 0) + dt; if (S.tMira > 0.03) { S.tMira = 0; mandarMira(vista); } }
  const lim = null, gi = S.mira.giro;
  if (yo) {
    S.camZ += (Math.max(yo.z, -60) - S.camZ) * Math.min(1, dt * 7); S.ult = { x: yo.x, y: yo.y };
    M.camaraTercera(E, yo.x, yo.y, S.camZ, gi, S.mira.incl - 0.2, 5.7, 2.75, lim);
  } else {
    // al pasar a ser nube, miras hacia la plataforma
    if (nube && !S.soyNube) { S.mira.giro = Math.atan2(pl.y - nube.userData.y, pl.x - nube.userData.x); mandarMira(vista); }
    const q = nube ? nube.userData : S.ult || { x: pl.x, y: pl.y }; M.camaraTercera(E, q.x, q.y, 130, gi, -0.5, 9.5, 3.2, lim);
  }
  S.soyNube = !!nube;
  if (vista.temblor > 0) { E.camera.position.x += (Math.random() - 0.5) * vista.temblor * 0.012; E.camera.position.y += (Math.random() - 0.5) * vista.temblor * 0.012; vista.temblor = Math.max(0, vista.temblor - dt * 40); }

  // ---- ondas, salpicones y viento ----
  S.ondas = S.ondas.filter((o) => { o.t += dt; const k = o.t / o.dur; if (k >= 1) { E.mundo.remove(o.o); return false; } o.o.scale.setScalar(o.r * (0.15 + k * 0.85)); o.o.material.opacity = (1 - k) * 0.9; return true; });
  viento(S, f, t);
  M.actualizarEfectos(E, dt); M.renderizar(E, W, H); ctx.clearRect(0, 0, W, H);
  pantalla(ctx, vista, f, yo, W, H, dt, t); pintarPanel(vista, f);
  return true;
}
function quitar(E, L) { E.mundo.remove(L.g, L.sombra, L.aro, L.disco); if (L.fx) E.mundo.remove(L.fx); }
function onda(S, x, y, z, r, color, dur) { const o = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 44).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide })); o.position.set(m(x), z, m(y)); S.E.mundo.add(o); S.ondas.push({ o, t: 0, dur, r }); }

function salpicar(S, x, y) { onda(S, x, y, AGUA + 0.12, 3.4, SAL === 'volcan' ? 0xffc04a : 0xffffff, 1.1); onda(S, x, y, AGUA + 0.14, 2.1, SAL === 'volcan' ? 0xff7a2a : 0xd8f6ff, 0.8); const g = new THREE.SphereGeometry(0.13, 6, 5); for (let k = 0; k < 26; k++) { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: k % 3 ? 0xe8fbff : 0x8fd8f5 })); o.position.set(m(x), AGUA + 0.2, m(y)); S.E.mundo.add(o); const a = Math.random() * 6.3; S.E.efectos.push({ obj: o, vida: 0.9, total: 0.9, tipo: 'gota', v: V(Math.cos(a) * (1 + Math.random() * 2.4), 5 + Math.random() * 5, Math.sin(a) * (1 + Math.random() * 2.4)) }); } sonido.plof(0.8); }
function viento(S, f, t) {
  const hay = f.ev && f.ev.tipo === 'viento';
  if (hay && !S.viento) { const n = 60, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); S.viento = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); S.viento.frustumCulled = false; S.E.mundo.add(S.viento); }
  if (!S.viento) return; S.viento.visible = !!hay; if (!hay) return;
  const P = S.viento.geometry.attributes.position, a = Math.atan2(f.ev.dy, f.ev.dx), c = Math.cos(a), s = Math.sin(a), cx = m(f.pl.x), cz = m(f.pl.y);
  for (let k = 0; k < P.count / 2; k++) { const se = k * 97.3, av = ((t * 22 + se * 1.3) % 44) - 22, la = ((se * 3.7) % 30) - 15, y = 0.3 + (se * 0.37) % 3.2; P.setXYZ(k * 2, cx + c * av - s * la, y, cz + s * av + c * la); P.setXYZ(k * 2 + 1, cx + c * (av - 2.2) - s * la, y, cz + s * (av - 2.2) + c * la); } P.needsUpdate = true;
}

// ============================================================
//  En pantalla: radar, letreros y carteles
// ============================================================
const _v = new THREE.Vector3();
function letra(S, txt, x, y, z, color = '#ffffff', tam = 1, dur = 1.1) { S.letras.push({ txt, x: m(x), y: z, z: m(y), color, tam, t: 0, dur }); if (S.letras.length > 10) S.letras.shift(); }
function pantalla(ctx, vista, f, yo, W, H, dt, t) {
  const S = vista.sumo, base = Math.min(W, H), nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?', cam = S.E.camera;
  S.letras = S.letras.filter((l) => (l.t += dt / l.dur) < 1);
  for (const l of S.letras) { _v.set(l.x, l.y + l.t * 0.9, l.z).project(cam); if (_v.z > 1) continue; const k = l.t < 0.15 ? 0.5 + l.t / 0.15 * 0.7 : 1.2 - Math.min(0.2, (l.t - 0.15) * 2); M.rotulo(ctx, l.txt, (_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H, base * 0.062 * l.tam * k, l.color, l.t > 0.75 ? (1 - l.t) * 4 : 1); }
  radar(ctx, vista, f, yo, W, H, t);
  if (f.ev && f.ev.tipo === 'balancin') { const q = Math.hypot(f.inc[0], f.inc[1]); if (q > 0.08) M.rotulo(ctx, '⚖️ ¡Se inclina! Corre al otro lado', W / 2, H * 0.17, base * 0.042, '#ffd23f', 0.6 + Math.sin(t * 8) * 0.3); }
  if (f.f === 'cuenta') {
    const n = Math.max(1, 3 - Math.floor(f.tf)), fr = f.tf % 1; M.rotulo(ctx, `Ronda ${f.rn}`, W / 2, H * 0.2, base * 0.07, '#ffd23f'); M.rotulo(ctx, String(n), W / 2, H * 0.4, base * 0.2 * (1.2 - fr * 0.4), '#ffffff', 0.95 - fr * 0.5);
  } else if (f.f === 'ronda' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,10,30,0.45)'; ctx.fillRect(0, H * 0.18, W, H * 0.34); M.rotulo(ctx, f.gr ? `🏆 ¡${nombre(f.gr)} gana la ronda!` : '¡Nadie gana esta ronda!', W / 2, H * 0.29, base * 0.075, '#ffd23f');
    const l = Object.entries(f.vic).sort((a, b) => b[1] - a[1]).slice(0, 6); M.rotulo(ctx, l.map(([id, v]) => `${nombre(id)} ${'●'.repeat(v)}${'○'.repeat(Math.max(0, vista.init.objetivo - v))}`).join('    '), W / 2, H * 0.43, base * 0.035);
  }
  if (S.cartel) { S.cartel.t += dt; const k = S.cartel.t / S.cartel.dur; if (k >= 1) S.cartel = null; else M.rotulo(ctx, S.cartel.txt, W / 2, H * 0.24, base * 0.09 * (k < 0.15 ? 0.5 + k / 0.15 * 0.7 : 1.1), S.cartel.color, k > 0.8 ? (1 - k) * 5 : 1); }
  if (f.nubes.some((n) => n[0] === vista.miId) && f.f === 'juego') M.rotulo(ctx, '☁️ Eres una nube: muévete y tira plátanos', W / 2, H - base * 0.17, base * 0.038, '#ffffff', 0.9);
}
// radar arriba a la izquierda: la plataforma y dónde está cada uno (para ver a los de detrás)
function radar(ctx, vista, f, yo, W, H, t) {
  const S = vista.sumo, pl = f.pl, R = Math.min(56, H * 0.15), cx = R + 14, cy = R + 38, k = R * 0.88 / Math.max(pl.r0, pl.r); ctx.save();
  ctx.globalAlpha = 0.9; ctx.fillStyle = 'rgba(14,60,96,0.85)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); ctx.stroke(); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-S.mira.giro - PI / 2); ctx.scale(k, k); ctx.fillStyle = f.hielo ? '#d8f3ff' : '#ecd9a8';
  if (pl.tipo === 'trozos') { const ro = new Set(pl.rotas), tb = new Set(pl.tb), L = SUMO.LOSETA - 8; losetas(pl.x, pl.y, pl.r0).forEach((q, i) => { if (ro.has(i) || Math.hypot(q.x - pl.x, q.y - pl.y) > pl.r + 10) return; ctx.fillStyle = tb.has(i) ? '#ff9a6a' : '#ecd9a8'; ctx.fillRect(q.x - pl.x - L / 2, q.y - pl.y - L / 2, L, L); }); }
  else { ctx.beginPath(); if (pl.tipo === 'cuadrada') { const h = pl.r * 0.86; ctx.save(); ctx.rotate(pl.ang); ctx.rect(-h, -h, 2 * h, 2 * h); ctx.restore(); } else ctx.arc(0, 0, pl.r, 0, 7); if (pl.tipo === 'donut') { ctx.moveTo(pl.r * 0.34, 0); ctx.arc(0, 0, pl.r * 0.34, 0, 2 * PI, true); } if (pl.tipo === 'agujeros') for (const [x, y, r] of pl.ag) { ctx.moveTo(x - pl.x + r, y - pl.y); ctx.arc(x - pl.x, y - pl.y, r, 0, 2 * PI, true); } ctx.fill('evenodd'); }
  ctx.fillStyle = '#ffb000'; for (const [x, y] of f.cajas) ctx.fillRect(x - pl.x - 22, y - pl.y - 22, 44, 44);
  ctx.fillStyle = '#5a2fb0'; for (const [, x, y, r, pe] of f.bolas) if (!pe) { ctx.beginPath(); ctx.arc(x - pl.x, y - pl.y, r, 0, 7); ctx.fill(); }
  for (const q of f.j) { ctx.fillStyle = (vista.jugadoresSala.get(q.id) || {}).color || '#ccc'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 9; const mio = q.id === vista.miId, x = (mio && yo ? yo.x : q.x) - pl.x, y = (mio && yo ? yo.y : q.y) - pl.y; ctx.beginPath(); if (mio) { ctx.save(); ctx.translate(x, y); ctx.rotate(S.mira.giro); ctx.moveTo(58, 0); ctx.lineTo(-38, 40); ctx.lineTo(-20, 0); ctx.lineTo(-38, -40); ctx.closePath(); ctx.restore(); ctx.fillStyle = '#ffffff'; } else ctx.arc(x, y, 34, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function cartel(vista, txt, color = '#ffffff', dur = 1.6) { vista.sumo.cartel = { txt, color, t: 0, dur }; }

// ============================================================
//  Efectos
// ============================================================
export function efecto(vista, e) {
  const S = vista.sumo, E = S.E, soyYo = e.id === vista.miId, L = S.modelos.get(e.id), ch = (c, n, h = 1) => M.chispas(E, e.x, e.y, c, n, h);
  switch (e.t) {
    case 'ronda': sonido.clic(); return true;
    case 'ya': cartel(vista, '¡SUMO!', '#ff5a5f', 1.2); sonido.pitido(); vibrar(60); return true;
    case 'evento': cartel(vista, e.txt, '#3ec1ff', 2); sonido.alarma?.(); return true;
    case 'ganaRonda': S.euforia = 1.6; sonido.gol?.(); if (soyYo) vibrar(200); return true;
    case 'empujon': if (L && !soyYo) { L.emb = 0.34; sonido.fiu(0.4); } return true;
    case 'salto': if (!soyYo) sonido.boing(0.35); return true;
    case 'cae': letra(S, soyYo ? { volcan: '¡A LA LAVA!', cielo: '¡AL VACÍO!', polar: '¡AL HIELO!' }[SAL] || '¡AL AGUA!' : '¡FUERA!', e.x, e.y, 1.6, '#3ec1ff', 1.1, 1.3); S.euforia = Math.max(S.euforia || 0, 0.9); sonido.trombon?.(); if (soyYo) vibrar(250); return true;
    case 'coge': letra(S, vista.init.objetos[e.o], e.x, e.y, 2.3, '#ffd23f', 0.8); ch(0xffd23f, 10); sonido.caja?.(); return true;
    case 'usa':
      if (e.o === 'muelle') sonido.boing(1.2); else if (e.o === 'iman') sonido.zap?.(); else if (e.o === 'guante') { letra(S, '¡GUANTE!', e.x, e.y, 2.4, '#ff3b3b', 0.9); sonido.poder?.(); } else if (e.o === 'bolos') sonido.pum(1); else sonido.toc(0.6);
      return true;
    case 'resbalon': letra(S, '¡RESBALÓN!', e.x, e.y, 2.2, '#ffe14d', 0.9); sonido.fiu(1); if (soyYo) vibrar(120); return true;
    case 'hab': {
      const q = LUCH[e.h]; if (soyYo) { sonido.poder?.(e.h); vibrar(40); } else sonido.poder?.(e.h, 0.5); if (e.ok || e.h === 'roca') letra(S, `${q.icono} ¡${q.poder.toUpperCase()}!`, e.x, e.y, 2.5, '#ffd23f', 0.85, 1.2); else if (soyYo) cartel(vista, '¡No había nadie delante!', '#ffffff', 1); if (e.h === 'roca') { onda(S, e.x, e.y, 0.1, 2.2, 0xb9c0c8, 0.5); sonido.pum(0.8); } if (e.h === 'culazo') sonido.boing(1.1); if (e.h === 'tifon') sonido.fiu(1.2); if (e.de === vista.miId && e.ok) vibrar(80); return true;
    }
    case 'punio': if (L) L.golpe = 0.16; ch(0xffffff, 4, 1.3); sonido.plof(soyYo || e.de === vista.miId ? 0.7 : 0.35); if (soyYo) { vibrar(25); vista.temblor = Math.max(vista.temblor, 5); } if (e.n % 3 === 1) letra(S, ['¡PIM!', '¡PAM!', '¡PUM!'][(e.n / 3 | 0) % 3], e.x + (Math.random() - 0.5) * 40, e.y + (Math.random() - 0.5) * 40, 1.7 + Math.random() * 0.5, '#ffe66d', 0.6, 0.5); return true;
    case 'rebota': letra(S, '¡CLONK!', e.x, e.y, 2.1, '#d7dde3', 1.1); ch(0xb9c0c8, 16, 1.2); onda(S, e.x, e.y, 1, 1.8, 0xd7dde3, 0.3); sonido.pum(1); if (e.de === vista.miId) { vibrar(150); vista.temblor = Math.max(vista.temblor, 14); } return true;
    case 'suplex': letra(S, '¡POR ENCIMA!', e.x, e.y, 2.5, '#ffe66d', 1); onda(S, e.x, e.y, 0.1, 2, 0xffffff, 0.35); sonido.fiu(1.2); if (soyYo) { vibrar(180); vista.temblor = Math.max(vista.temblor, 14); } return true;
    case 'elige': return true;
    case 'onda': if (e.h) letra(S, '¡BUUUM!', e.x, e.y, 1.6, '#ff9f1c', 1.2); onda(S, e.x, e.y, 0.12, 6.6, 0xffd23f, 0.6); onda(S, e.x, e.y, 0.16, 4.4, 0xffffff, 0.5); vista.temblor = Math.max(vista.temblor, 14); sonido.boom?.(); return true;
    case 'loseta': ch(0xecd9a8, 8, 0.1); sonido.crack?.(); return true;
    case 'pelotazo': sonido.boing(0.35); return true;
    case 'nubePlatano': sonido.fiu(0.4); return true;
    case 'choque': ch(0xffffff, 4); sonido.toc(0.5); if (L) L.golpe = 0.15; return true;
    case 'golpe':
      if (L) L.golpe = 0.32; letra(S, e.guante ? '¡GUANTAZO!' : e.fuerte ? '¡PLOF!' : '¡TOING!', e.x, e.y, 1.9, e.guante ? '#ff3b3b' : '#ffe66d', e.fuerte ? 1.2 : 0.9); ch(0xffe66d, e.fuerte ? 18 : 10, 1.2); onda(S, e.x, e.y, 1.1, e.fuerte ? 1.7 : 1.1, 0xffffff, 0.28);
      sonido.plof(soyYo ? 1 : 0.6); if (e.fuerte) vista.temblor = Math.max(vista.temblor, soyYo ? 16 : 7); if (soyYo) vibrar(e.fuerte ? 120 : 60); S.euforia = Math.max(S.euforia || 0, 0.5); return true;
    default: return true;
  }
}

// ============================================================
//  Las habilidades: posturas y dibujos
// ============================================================
function habilidad(L, p, d, dt, tt, pr) {
  const J = L.g.userData.J, lado = (i) => (i ? 1 : -1);
  if (d.h === 'culazo') { const cae = (p.vz || 0) < 80; J.raiz.rotation.z = cae ? 0.35 : -0.1; for (let i = 0; i < 2; i++) { pr(i, cae ? 1.5 : 1.0, 0.45, cae ? 0.5 : 1.6, 0.2); const N = i ? 'D' : 'I'; J['hombro' + N].rotation.set(-lado(i) * 2.4, 0, 0.3); J['codo' + N].rotation.set(0, 0, 0.3); } return true; }
  if (d.h === 'sentado') { J.raiz.position.y = -0.62; J.raiz.rotation.z = 0.2; for (let i = 0; i < 2; i++) { pr(i, 1.5, 0.5, 0.25, 0.3); mano(J, i, V(-0.1, -0.35, lado(i) * 0.6), V(-0.5, 0, lado(i))); } return true; }
  if (d.h === 'rafaga') {                        // un-dos-un-dos a toda velocidad
    const k = (1 - d.th / HAB.RAFAGA) * 8 * PI, giro = Math.sin(k); J.raiz.position.y = -0.14; J.torso.rotation.z = -0.3; J.torso.rotation.y = giro * 0.45; J.cuello.rotation.z = 0.2; pr(0, 0.7, 0.2, 0.7, 0.1); pr(1, -0.35, 0.25, 0.5, 0.3);
    for (let i = 0; i < 2; i++) { const q = Math.max(0, giro * lado(i)); mano(J, i, V(0.26 + q * 0.4, 0.16 + Math.sin(k * 0.5 + i) * 0.06, lado(i) * (0.2 - q * 0.14)), V(-0.3, -1, lado(i) * 0.9), V(1, 0, 0), V(0, -1, 0)); } return true;
  }
  if (d.h === 'roca') { J.raiz.position.y = -0.24; J.torso.rotation.z = -0.1; J.cuello.rotation.z = 0.05; for (let i = 0; i < 2; i++) { pie(J, i, 0, 0, lado(i) * 0.4, 0); mano(J, i, V(0.3, 0.12 + i * 0.05, -lado(i) * 0.12), V(-0.2, -0.6, lado(i) * 1.2), V(0, 0.2, -lado(i)), V(-1, 0, 0)); } return true; }
  if (d.h === 'tifon') { J.raiz.position.y = -0.1; for (let i = 0; i < 2; i++) { pr(i, 0.2, 0.3, 0.4, 0); const N = i ? 'D' : 'I'; J['hombro' + N].rotation.set(-lado(i) * 1.55, 0, 0); J['codo' + N].rotation.set(0, 0, 0.05); } return true; }
  if (d.h === 'zarpas') { const k = d.ho ? 1 : Math.sin(Math.min(1, d.th / 0.3) * PI); J.raiz.position.y = -0.18; J.torso.rotation.z = -0.35 * k; pr(0, 0.7, 0.3, 0.8, 0.1); pr(1, -0.5, 0.3, 0.4, 0.3); for (let i = 0; i < 2; i++) mano(J, i, V(0.7, 0.2, lado(i) * 0.12), V(-0.1, -1, lado(i) * 0.7), V(1, 0.2, 0), V(0, 0, -lado(i))); return true; }
  return false;
}
function efectosHab(S, vista, L, p, d, datos, estado, dt, t, y) {
  const E = S.E, info = vista.jugadoresSala.get(p.id) || {};
  if (d.h !== 'tifon') L.vuelta = 0; else { L.vuelta = (L.vuelta || 0) + dt * 21; L.g.rotation.y -= L.vuelta; }
  if (L.fx && L.fxDe !== d.h) { E.mundo.remove(L.fx); L.fx = null; }
  if (d.h === 'tifon') {
    if (!L.fx) { const g = new THREE.Group(); for (let k = 0; k < 7; k++) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.75 + k * 0.075, 0.035 + (k % 2) * 0.02, 6, 26, 3.6).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffffff : info.color, transparent: true, opacity: 0.6, depthWrite: false })); o.position.y = 0.15 + k * 0.27; o.userData.k = k; g.add(o); } L.fx = g; L.fxDe = 'tifon'; E.mundo.add(g); }
    L.fx.position.set(m(p.x), y, m(p.y)); for (const o of L.fx.children) o.rotation.y = -t * (13 + o.userData.k) + o.userData.k * 1.3;
  } else if (d.h === 'roca') {
    if (!L.fx) { const g = new THREE.Group(), geo = new THREE.IcosahedronGeometry(1, 0); for (let k = 0; k < 9; k++) { const o = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: [0x8d9298, 0x6f747b, 0xa7adb3][k % 3], flatShading: true })); o.userData.a = k * 0.7; o.userData.h = 0.35 + (k * 0.37) % 1.4; o.scale.setScalar(0.12 + (k % 3) * 0.04); g.add(o); } const b = new THREE.Mesh(new THREE.SphereGeometry(1.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xcfd6dd, transparent: true, opacity: 0.17, depthWrite: false })); b.position.y = 1; b.userData.b = 1; g.add(b); L.fx = g; L.fxDe = 'roca'; E.mundo.add(g); }
    L.fx.position.set(m(p.x), y, m(p.y)); const par = d.th < 0.7 && Math.floor(t * 12) % 2; for (const o of L.fx.children) { if (o.userData.b) { o.visible = !par; continue; } const a = o.userData.a * 1.0 + t * 1.6; o.position.set(Math.cos(a) * 1.02, o.userData.h + Math.sin(t * 2 + o.userData.a) * 0.08, Math.sin(a) * 1.02); o.rotation.set(t + o.userData.a, t * 0.7, 0); }
  } else if (d.h === 'zarpas' && d.ho) {
    // los brazos se estiran hasta el rival
    const o = estado.jugadores.find((q) => q.id === d.ho); if (!o) return; if (!L.fx) { const g = new THREE.Group(), mt = new THREE.MeshLambertMaterial({ color: L.g.userData.m?.piel?.color?.getHex?.() ?? 0xd79a6c }), mz = new THREE.MeshLambertMaterial({ color: info.color }); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1, 10).rotateX(PI / 2).translate(0, 0, 0.5), mt), mn = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 9), mt), pu = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.04, 8, 14), mz); b.userData = { s, t: 'b' }; mn.userData = { s, t: 'm' }; pu.userData = { s, t: 'p' }; g.add(b, mn, pu); } L.fx = g; L.fxDe = 'zarpas'; E.mundo.add(g); }
    const a = Math.atan2(o.y - p.y, o.x - p.x), d2 = Math.max(0.5, Math.hypot(o.x - p.x, o.y - p.y) / 40 - 0.45); L.fx.position.set(m(p.x), y + 1.32, m(p.y)); L.fx.rotation.y = -a + PI / 2; for (const q of L.fx.children) { const u = q.userData; q.position.x = -u.s * 0.27; q.position.z = u.t === 'b' ? 0.2 : u.t === 'm' ? 0.2 + d2 : d2 * 0.92; if (u.t === 'b') q.scale.z = d2; }
  }
  if (d.h === 'rafaga' && Math.random() < dt * 30) { const a = L.ang, q = V(m(p.x) + Math.cos(a) * 0.9, y + 1.1 + Math.random() * 0.5, m(p.y) + Math.sin(a) * 0.9), o = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xffe66d : info.color })); o.position.copy(q); E.mundo.add(o); E.efectos.push({ obj: o, vida: 0.3, total: 0.3, tipo: 'gota', v: V((Math.random() - 0.5) * 5, 2 + Math.random() * 2, (Math.random() - 0.5) * 5) }); }
  // estrellitas dando vueltas a la cabeza del aturdido
  if (d.m && !d.cae && !L.est) { const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), new THREE.MeshBasicMaterial({ color: 0xffd23f })); o.position.set(Math.cos(k * PI / 2) * 0.34, 0, Math.sin(k * PI / 2) * 0.34); g.add(o); } g.position.y = 2.0; L.g.add(g); L.est = g; } if (L.est) { L.est.visible = !!d.m && !d.cae; L.est.rotation.y = t * 6; }
}

// ============================================================
//  Panel para elegir luchador (al empezar y entre rondas)
// ============================================================
function panelLuchadores(vista) {
  document.getElementById('elegir-luch')?.remove(); const d = document.createElement('div'); d.id = 'elegir-luch'; d.className = 'oculto'; (document.getElementById('pantalla-juego') || document.body).appendChild(d); vista.sumo.panel = d; vista.sumo.pFirma = '';
  const pulsa = (e) => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (b.dataset.abre) { vista.sumo.abierto = !vista.sumo.abierto; vista.sumo.pFirma = ''; } else if (b.dataset.l) { vista.enviarAccion({ t: 'luchador', v: b.dataset.l }); vista.sumo.elegi = b.dataset.l; vista.sumo.abierto = false; vista.sumo.pFirma = ''; } sonido.clic(); };
  d.addEventListener('pointerdown', (e) => e.stopPropagation()); d.addEventListener('click', pulsa);
}
function pintarPanel(vista, f) {
  const S = vista.sumo, d = S.panel; if (!d) return; const yo = f.j.find((q) => q.id === vista.miId), nu = f.nubes.find((q) => q[0] === vista.miId), info = vista.jugadoresSala.get(vista.miId) || {};
  const modo = f.f === 'elige' ? 'grande' : (nu && f.f === 'juego') || f.f === 'ronda' ? (S.abierto ? 'cambio' : 'boton') : ''; if (!modo) S.abierto = false;
  const mio = yo ? yo.s || yo.l : nu ? nu[4] : null, elegido = f.f === 'elige' ? (yo && yo.el ? yo.l : null) : mio, quedan = f.f === 'elige' ? Math.max(0, Math.ceil(12 - f.tf)) : 0;
  const firma = `${modo}|${elegido}|${f.f === 'elige' ? f.j.filter((q) => q.el).length : ''}`; const q = d.querySelector('.el-t'); if (q) q.textContent = quedan ? `${quedan} s` : ''; if (firma === S.pFirma) return; S.pFirma = firma;
  d.className = modo ? `el-${modo}` : 'oculto'; if (!modo) { d.innerHTML = ''; return; }
  if (modo === 'boton') { d.innerHTML = `<button data-abre="1">🔁 Cambiar de luchador (${LUCH[mio]?.nombre || ''})</button>`; return; }
  const fal = f.f === 'elige' ? f.j.filter((q) => !q.el).length : 0;
  d.innerHTML = `<div class="el-tit"><b>${modo === 'grande' ? 'Elige tu luchador' : 'Para la próxima ronda'}</b><span class="el-t"></span><span class="el-f">${modo === 'grande' ? (fal ? `Falta${fal > 1 ? 'n' : ''} ${fal} por elegir` : '¡Todos listos!') : '<button data-abre="1">✕</button>'}</span></div><div class="el-lista">${LUCHADORES.map((l) => `<button data-l="${l.id}" class="${l.id === elegido ? 'sel' : ''}"><canvas></canvas><b>${l.nombre}</b><i>${l.icono} ${l.poder} · ${l.recarga} s</i><small>${l.desc}</small></button>`).join('')}</div>`;
  d.querySelectorAll('.el-lista button').forEach((b) => { const id = b.dataset.l; try { retrato3d(b.querySelector('canvas'), { id: 'luch-' + id + info.color, nombre: info.nombre || 'yo', color: info.color, acento: info.color, traje: M.CUERPO_SUMO[id], quien: info.quien, conCara: info.conCara }); } catch { /* sin retrato */ } });
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.sumo.foto;
  if (!f) return '';
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const lista = Object.entries(f.vic).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return `<span>Ronda ${f.rn}</span>` + (lista.length ? `<span class="meta">${lista.map(([id, v]) => `🏆${v} ${nombre(id)}`).join(' · ')}</span>` : '');
}

export function estadoBotones(vista) {
  const f = vista.sumo.foto;
  if (!f) return null;
  const nube = f.nubes.find((n) => n[0] === vista.miId);
  if (nube) return { a: { oculto: true }, b: { oculto: true }, d: { oculto: true }, c: { texto: 'PLÁTANO', recarga: nube[3] / 6, apagado: nube[3] > 0, resaltado: nube[3] === 0 } };
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  const p = vista.pred;
  const cargando = p && !p.siguiendoServidor ? (p.carga || 0) > 0 : yo.ca > 0;
  const recarga = p && !p.siguiendoServidor ? (p.recargaEmb || 0) / SUMO.RECARGA : yo.re;
  return {
    a: { texto: cargando ? '¡SUELTA!' : 'EMPUJAR', recarga, resaltado: cargando },
    b: { texto: 'SALTAR' },
    c: yo.o ? { texto: vista.init.objetos[yo.o], resaltado: true } : { oculto: true },
    d: { texto: `${LUCH[yo.l].icono}\n${LUCH[yo.l].poder.toUpperCase()}`, recarga: yo.hc / LUCH[yo.l].recarga, apagado: yo.hc > 0, resaltado: yo.hc === 0 && !yo.h },
  };
}
