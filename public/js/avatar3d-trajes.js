// ============================================================
//  avatar3d-trajes.js — Los OUTFITS del personaje 3D
// ------------------------------------------------------------
//  ponerTraje(g, id, { acento, tinte, sinCabeza })
//    acento = color del equipo (o del jugador si no hay equipos)
//    tinte  = cuánto se tiñe la prenda principal con ese color
//             (0 = colores originales, 1 = todo del color del equipo)
//    sinCabeza = el jugador lleva sombrero: no se pone el gorro del traje
//
//  Las piezas se cuelgan de las articulaciones (pecho, cadera, brazos,
//  piernas, cabeza), así se mueven con el cuerpo cuando anda o baila.
// ============================================================

import * as THREE from './lib/three.module.min.js';
import { hacerMaterial, geo, esfera, torno, pieza, ropa, grupoRopa, escalar, moverJunta, radioCabeza, S } from './avatar3d.js';
import { ponerReal } from './avatar3d-real.js';

const EX = 0.82, EZ = 1.14;
// perfiles (radio, altura) del cuerpo, iguales que en avatar3d.js
const PECHO = [[0.168, -0.02], [0.182, 0.05], [0.196, 0.13], [0.198, 0.19], [0.185, 0.24], [0.15, 0.28], [0.09, 0.305], [0.0, 0.315]];
const TRIPA = [[0.150, -0.03], [0.148, 0.06], [0.153, 0.14], [0.165, 0.22], [0.17, 0.27]];
const BRAZO = [[0.062, 0.02], [0.064, -0.03], [0.058, -0.15], [0.05, -0.27], [0.046, -0.29]];
const ANTEB = [[0.047, 0.01], [0.05, -0.06], [0.043, -0.17], [0.034, -0.25]];
const MUSLO = [[0.088, 0.03], [0.092, -0.04], [0.083, -0.2], [0.066, -0.37], [0.062, -0.41]];
const ESPIN = [[0.062, 0.0], [0.066, -0.08], [0.058, -0.2], [0.046, -0.34], [0.044, -0.38]];
const crece = (pts, f, mas = 0) => pts.map(([r, y]) => [r * f + (r > 0 ? mas : 0), y]);

// texturas dibujadas (rayas, cuadros…)
const TEX = new Map();
function textura(clave, dibujar, rep = [1, 1]) {
  if (!TEX.has(clave)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    dibujar(cv.getContext('2d'), 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
    TEX.set(clave, t);
  }
  return TEX.get(clave);
}
// gorro/capucha que envuelve la cabeza y deja un óvalo abierto para la cara
const capuchaAbierta = (an = 0.86, al = 0.112, arr = al) => { const q = new THREE.SphereGeometry(0.178, S(64), S(46)); const P = q.attributes.position, ix = [], I = q.index, bor = new Set(); const dentro = (k) => { const x = P.getX(k), y = P.getY(k), z = P.getZ(k); const e = Math.atan2(z, x); return x > 0 && (e / an) ** 2 + ((y + 0.012) / (y > -0.012 ? arr : al)) ** 2 < 1; }; for (let k = 0; k < I.count; k += 3) { const A = I.getX(k), B = I.getX(k + 1), C = I.getX(k + 2); if (!(dentro(A) && dentro(B) && dentro(C))) { ix.push(A, B, C); for (const k of [A, B, C]) if (dentro(k)) bor.add(k); } } q.setIndex(ix);
  for (const k of bor) { const e = Math.atan2(P.getZ(k), P.getX(k)), y = P.getY(k) + 0.012, v = Math.sqrt((e / an) ** 2 + (y / (y > 0 ? arr : al)) ** 2) || 1, e2 = e / v, y2 = y / v - 0.012, rr = Math.sqrt(0.178 ** 2 - y2 * y2); P.setXYZ(k, Math.cos(e2) * rr, y2, Math.sin(e2) * rr); }   // borde liso
  return q; };
// tira plana que sigue una curva pegada al cuerpo (solapas, correas…)
const tiraCuerpo = (pts, ancho, malla = null) => {
  if (malla) { const rc = new THREE.Raycaster(), o = new THREE.Vector3(); malla.updateMatrixWorld(true); pts = pts.map((p) => { o.set(p.x, 0, p.z).normalize(); const de = new THREE.Vector3(o.x * 0.6, p.y, o.z * 0.6); rc.set(de, o.clone().negate()); const h = rc.intersectObject(malla, false)[0]; return h ? h.point.addScaledVector(o, 0.006) : p; }); }
   const c = new THREE.CatmullRomCurve3(pts), n = S(26), pos = [], ix = []; for (let k = 0; k <= n; k++) { const p = c.getPoint(k / n), q = c.getTangent(k / n), o = new THREE.Vector3(p.x, 0, p.z).normalize(), l = new THREE.Vector3().crossVectors(q, o).normalize().multiplyScalar(ancho); for (const e of [[-1, 0], [-1, 0.012], [1, 0.012], [1, 0]]) pos.push(p.x + l.x * e[0] + o.x * e[1], p.y + l.y * e[0] + o.y * e[1], p.z + l.z * e[0] + o.z * e[1]); } for (let k = 0; k < n; k++) for (let e = 0; e < 3; e++) { const A = k * 4 + e, B = A + 4; ix.push(A, B, A + 1, A + 1, B, B + 1); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); b.setIndex(ix); b.computeVertexNormals(); return b; };
const hex = (c) => '#' + new THREE.Color(c).getHexString();


// ------------------------------------------------------------
//  MÚSCULOS esculpidos: la piel del pecho, la tripa y los brazos se deforma
//  (pectorales, esternón, abdominales, oblicuos, bíceps, tríceps, antebrazos)
//  para que parezca un cuerpo musculoso de verdad y no bolas pegadas.
// ------------------------------------------------------------
function denso(pts, n = 26) {
  const out = [];
  for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < n / (pts.length - 1); s++) {
    const f = s / (n / (pts.length - 1)); out.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function tornoEsculpido(clave, pts, seg, relieve) {
  return geo('esc:' + clave + seg, () => {
    const p0 = pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts;
    const gg = new THREE.LatheGeometry(denso(p0).map(([r, y]) => new THREE.Vector2(r, y)), seg);
    const P = gg.attributes.position;
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k), y = P.getY(k), z = P.getZ(k), r = Math.hypot(x, z);
      if (r < 1e-5) continue;
      const lat = Math.atan2(x, z) - Math.PI / 2;     // 0 = delante, ± hacia los lados
      const ll = Math.atan2(Math.sin(lat), Math.cos(lat));
      const d = relieve(ll, y, r);
      P.setXYZ(k, x * (r + d) / r, y, z * (r + d) / r);
    }
    gg.computeVertexNormals();
    return gg;
  });
}
const gau = (x, s) => Math.exp(-(x / s) * (x / s));
function musculos(g, R, M, fuerza, pielHex) {
  const u = g.userData, J = u.J, f = fuerza;
  const piel = M(pielHex, { rugoso: 0.55 });
  // pecho: dos pectorales con el borde de abajo marcado, surco del esternón y espalda ancha
  const pecho = tornoEsculpido('pechoM' + f, crece(PECHO, 1.025), S(56), (l, y) => {
    let d = 0;
    for (const c of [-0.5, 0.5]) {
      const a = gau(l - c, 0.38), b = y > 0.11 ? gau(y - 0.18, 0.085) : gau(y - 0.18, 0.035);   // el borde de abajo, más seco
      d += 0.022 * a * b;
    }
    d -= 0.007 * gau(l, 0.07) * gau(y - 0.16, 0.1);                       // esternón
    d += 0.012 * (gau(l - Math.PI, 0.9) * gau(y - 0.2, 0.12));            // dorsales
    d += 0.008 * (gau(Math.abs(l) - 1.35, 0.25) * gau(y - 0.06, 0.08));   // serratos
    return d * f;
  });
  const sup = new THREE.Mesh(pecho, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); sup.scale.set(EX, 1, EZ);
  R(J.pecho, pecho, piel, 0, 0, 0, EX, 1, EZ);
  // tripa: seis abdominales con sus surcos, y los oblicuos a los lados
  const tripa = tornoEsculpido('tripaM' + f, crece(TRIPA, 1.03), S(56), (l, y) => {
    let d = 0;
    for (const fila of [0.03, 0.1, 0.17]) for (const c of [-0.17, 0.17]) d += 0.009 * gau(l - c, 0.11) * gau(y - fila, 0.028);
    d -= 0.004 * gau(l, 0.035) * (y > -0.01 && y < 0.22 ? 1 : 0);        // línea del centro
    d += 0.008 * gau(Math.abs(l) - 0.85, 0.22) * gau(y - 0.08, 0.09);     // oblicuos
    d -= 0.006 * gau(Math.abs(l) - 0.55, 0.08) * gau(y + 0.0, 0.05);      // la "V" de la cadera
    return d * f;
  });
  R(J.torso, tripa, piel, 0, 0, 0, EX, 1, EZ);
  // brazos: hombro redondo, bíceps delante, tríceps detrás y antebrazo fuerte
  const brazo = tornoEsculpido('brazoM' + f, crece(BRAZO, 1.06), S(30), (l, y) => {
    return f * (0.016 * gau(l, 0.75) * gau(y + 0.14, 0.06)           // bíceps
      + 0.011 * gau(Math.abs(l) - Math.PI, 0.8) * gau(y + 0.11, 0.07) // tríceps
      + 0.012 * gau(y - 0.0, 0.05));                                  // hombro
  });
  const anteb = tornoEsculpido('antebM' + f, crece(ANTEB, 1.06), S(26), (l, y) => f * (0.011 * gau(l - 0.5, 0.9) * gau(y + 0.05, 0.06)));
  for (const L of ['I', 'D']) { R(J['hombro' + L], brazo, M(u.m.manga.color.getHex(), { rugoso: 0.55 })); R(J['codo' + L], anteb, M(u.m.antebrazo.color.getHex(), { rugoso: 0.55 })); }
  // deltoides
  for (const s of [-1, 1]) R(J.pecho, esfera(16), piel, -0.005, 0.225, s * 0.215, 0.078 * (1 + f * 0.1), 0.07, 0.08);
  return sup;       // superficie del pecho, para apoyar cosas encima
}

// los cuerpos gordos llevan los brazos y las piernas más separados (lo usa cada postura de avatar3d.js)
function abre(J, brazos, piernas) { for (const [k, v] of [['abreB', brazos], ['abreP', piernas]]) Object.defineProperty(J, k, { value: v, enumerable: false, configurable: true, writable: true }); }

export function ponerTraje(g, id, op) {
  const u = g.userData, J = u.J, m = u.m, cal = u.calidad;
  const ac = op.acento, tinte = op.tinte ?? 0.6, cab = !op.sinCabeza;
  const M = (c, o) => hacerMaterial(cal, c, o);
  const T = (c, k = tinte) => new THREE.Color(c).lerp(new THREE.Color(ac), k).getHex();   // color teñido por el equipo
  const col = (clave, c) => m[clave].color.setHex(c);
  const R = (padre, geom, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => ropa(g, padre, geom, mat, x, y, z, sx, sy, sz, rx, ry, rz);
  const funda = (padre, clave, pts, f, mat, mas = 0, y = 0, sx = EX, sz = EZ, seg = 18) => R(padre, torno(clave + f + mas, crece(pts, f, mas), seg), mat, 0, y, 0, sx, 1, sz);
  const cil = (rt, rb, h, n = 18, abierto = false) => { n = n <= 4 ? n : S(n); return geo(`tc${rt}|${rb}|${h}|${n}|${abierto}`, () => new THREE.CylinderGeometry(rt, rb, h, n, 1, abierto)); };
  const caja = (w, h, d) => geo(`tb${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
  const toro = (r, t, n = 24, arco = Math.PI * 2) => { n = S(n); const k = S(8); return geo(`tt${r}|${t}|${n}|${arco}|${k}`, () => new THREE.TorusGeometry(r, t, k, n, arco)); };
  const cono = (r, h, n = 14) => { n = n <= 4 ? n : S(n); return geo(`to${r}|${h}|${n}`, () => new THREE.ConeGeometry(r, h, n)); };
  const ambos = (f) => { for (let i = 0; i < 2; i++) f(i ? 1 : -1, i ? 'D' : 'I'); };
  const oro = M(0xe9b824, { metal: 0.85, rugoso: 0.28 }), plata = M(0xb8c0c8, { metal: 0.85, rugoso: 0.3 });
  const negroM = M(0x141414, { rugoso: 0.5 }), blancoM = M(0xf6f6f6, { tela: true });
  const cuero = M(0x5a3a1e, { rugoso: 0.7 }), cueroOsc = M(0x3a2412, { rugoso: 0.7 });
  const topCab = 0.305, conFoto = u.conFoto;
  const Y0 = 0.15;   // centro del cráneo dentro de la junta "cabeza"
  const cupula = (r = 0.176) => geo('cupT' + r, () => new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, 1.2));
  // los gorros y cascos tapan el pelo de arriba
  // (y dejan ver el pelo de la nuca y de las sienes por debajo)
  const tapaPelo = () => { if (!cab) return; u.peloArriba.visible = false; if (conFoto && u.estiloPelo === 'rizado') u.pelo.visible = false; R(u.craneo, geo('nucaG' + S(30), () => {
    const NP = S(36), NT = 5, P = [], ix = []; for (let j = 0; j <= NT; j++) for (let i = 0; i <= NP; i++) { const ph = i / NP * Math.PI * 2, de = Math.pow((Math.cos(ph) + 1) / 2, 1.6), y = 0.13 - j / NT * (0.13 - (-0.08 + 0.205 * de)), rr = radioCabeza(y) + 0.0095 * (1 - 0.55 * j / NT); P.push(Math.cos(ph) * rr, y, Math.sin(ph) * rr); }
    for (let j = 0; j < NT; j++) for (let i = 0; i < NP; i++) { const a = j * (NP + 1) + i, b = a + NP + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); q.setIndex(ix); q.computeVertexNormals(); return q; }), m.pelo).material.side = THREE.DoubleSide; };
  // mangas largas: el antebrazo pasa a ser de la ropa
  const mangaLarga = (c) => { col('manga', c); col('antebrazo', c); };
  const pantalonLargo = (c) => { col('pantalon', c); col('pantInf', c); };
  // guantes: cambia el color de las manos
  const guantes = (c) => col('manos', c);
  // botas: tapan la espinilla de abajo
  const botas = (mat, alto = 0.2) => ambos((s, L) => { R(J['rodilla' + L], cil(0.062, 0.056, alto, 14), mat, 0.0, -0.38 + alto / 2, 0); R(J['tobillo' + L], esfera(12), mat, 0.05, -0.015, 0, 0.135, 0.07, 0.068); });
  // capa que cuelga de los hombros (se mueve con el viento al andar)
  const capa = (mat, largo = 0.95, ab = 1.28, forro = null) => {
    const c = grupoRopa(g, J.pecho, -0.03, 0.27, 0); c.userData.vivo = true; u.capa = c; mat.side = THREE.DoubleSide;
    const tela = (k) => geo(`manto${largo}|${ab}|${k}`, () => { const q = new THREE.LatheGeometry([[0.47, -largo], [0.42, -largo * 0.75], [0.33, -largo * 0.42], [0.275, -0.18], [0.245, -0.05], [0.13, 0.035]].map(([r, y]) => new THREE.Vector2(r * k, y)), S(54), Math.PI / 2 + ab, Math.PI * 2 - ab * 2), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), b = Math.max(0, -P.getY(i) - 0.05), f = 1 + Math.sin(a * 13) * 0.07 * b; P.setX(i, x * f * 0.86); P.setZ(i, z * f); if (P.getY(i) < -largo + 0.01) P.setY(i, -largo + Math.abs(Math.sin(a * 6.5)) * 0.06); } q.computeVertexNormals(); return q; });
    pieza(c, tela(1), mat); if (forro) pieza(c, tela(0.972), forro);
    return c;
  };
  // prenda abierta por delante (casacas, abrigos, capelinas): torno con un hueco de ±ab
  const abierta = (padre, clave, pts, ab, mat, sx = EX, sz = EZ) => R(padre, geo('ab:' + clave, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), S(30), Math.PI / 2 + ab, Math.PI * 2 - ab * 2)), mat, 0, 0, 0, sx, 1, sz);
  const hombreras = (mat) => ambos((s) => R(J.pecho, esfera(16), mat, -0.006, 0.23, s * 0.212, 0.072, 0.073, 0.073));
  // melena larga por detrás y por los lados (ab = cuánto deja libre la cara)
  const melena = (c, largo, ab) => { const pm = M(c, { rugoso: 0.45, doble: true }); R(u.craneo, geo(`mel${largo}|${ab}`, () => { const q = new THREE.LatheGeometry([[0.162, -largo], [0.186, -largo * 0.6], [0.176, -0.06], [0.17, 0.04], [0.152, 0.11], [0.1, 0.165], [0.0, 0.186]].map(([r, y]) => new THREE.Vector2(r, y)), S(40), Math.PI / 2 + ab, Math.PI * 2 - ab * 2), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const a = Math.atan2(P.getZ(k), P.getX(k)), y = P.getY(k), f = 1 + Math.sin(a * 21) * 0.018 + (y < -0.1 ? Math.sin(a * 13) * 0.03 : 0); P.setX(k, P.getX(k) * f - (y < -0.1 ? 0.02 : 0)); P.setZ(k, P.getZ(k) * f); if (y <= -largo + 0.001) P.setY(k, y + Math.sin(a * 11) * 0.025); } q.computeVertexNormals(); return q; }), pm); R(u.craneo, geo('casqMel', () => new THREE.SphereGeometry(0.17, S(28), S(12), 0, 6.2832, 0, 1.02)), pm, -0.012, 0.012, 0, 1.02, 1.02, 1.02); };
  // tirabuzones que caen a los lados y por detrás
  const rizos = (c, largo) => { const pm = M(c, { rugoso: 0.35 }), G2 = geo('rizo' + largo, () => { const P = []; for (let k = 0; k <= 30; k++) { const f = k / 30, a = f * 6.2832 * 3.5, r = 0.017 * (1 - f * 0.35); P.push(new THREE.Vector3(Math.cos(a) * r, -f * largo, Math.sin(a) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), S(60), 0.0135, S(7)); }); for (let k = 0; k < 9; k++) { const a = 1.2 + k * (Math.PI * 2 - 2.4) / 8, r = 0.168; R(u.craneo, G2, pm, Math.cos(a) * r, 0.0, Math.sin(a) * r, 1.25, 0.9 + (k % 2) * 0.13, 1.25, Math.sin(a) * -0.12, k * 1.3, Math.cos(a) * 0.12); } };
  // mechones lisos y desordenados
  const mechones = (c, largo) => { const pm = M(c, { rugoso: 0.5 }), G2 = geo('mechL' + largo, () => new THREE.LatheGeometry([[0.0005, -largo], [0.013, -largo * 0.6], [0.02, -largo * 0.2], [0.012, 0], [0.0005, 0.02]].map(([r, y]) => new THREE.Vector2(r, y)), S(8))); for (let k = 0; k < 14; k++) { const a = 1.0 + k * (Math.PI * 2 - 2) / 13, r = 0.166; R(u.craneo, G2, pm, Math.cos(a) * r, 0.03 + (k % 3) * 0.012, Math.sin(a) * r, 1.1, 0.95 + ((k * 7) % 5) * 0.09, 1.7, Math.sin(a) * -0.14 + ((k % 3) - 1) * 0.06, -a, Math.cos(a) * 0.12); } for (const [l, e] of [[-0.95, 0.5], [0.98, 0.42]]) R(u.craneo, G2, pm, Math.cos(l) * 0.152, 0.13, Math.sin(l) * 0.152, 0.8, e, 1.1, l * 0.3, -l, 0.15); };
  // bigote fino con las puntas hacia arriba
  const bigote = (c, largo, sube, gr = 0.0105) => { const pm = M(c, { rugoso: 0.7 }); for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const f = k / 8, l = s * (0.03 + f * largo / 0.15), y = -0.05 - Math.sin(f * Math.PI) * 0.01 + f * f * sube, r = radioCabeza(y) + 0.004 + (f > 0.7 ? (f - 0.7) * 0.03 : 0); R(u.craneo, esfera(8), pm, Math.cos(l) * r, y, Math.sin(l) * r, gr * 0.8 * (1 - f * 0.6), gr * (1 - f * 0.65), 0.0125, 0, -l, 0); } };
  // pluma curvada (de sombrero)
  const pluma = (clave, largo, ancho, curva) => geo('pluma' + clave, () => { const n = S(26), P = [], ix = []; for (let k = 0; k <= n; k++) { const f = k / n, a = f * curva * 3, x = largo * f, y = Math.sin(a) * largo * 0.22 * f, w = Math.pow(Math.sin(Math.min(1, f * 0.93 + 0.07) * Math.PI), 0.6) * ancho * 0.5 * (1 + Math.sin(k * 2.1) * 0.12) + 0.003; P.push(x, y + w, 0.0, x, y, 0.014 * Math.sin(f * Math.PI), x - 0.02 * f, y - w, 0.0); } for (let k = 0; k < n; k++) for (const j of [0, 1]) { const i = k * 3 + j; ix.push(i, i + 1, i + 3, i + 1, i + 4, i + 3); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); q.setIndex(ix); q.computeVertexNormals(); return q; });
  // ala de sombrero doblada a mano: alto(a, r) dice cuánto sube en cada punto
  const alaSombrero = (clave, R0, alto) => geo('ala' + clave, () => { const q = new THREE.RingGeometry(0.15, R0, S(44), 6).rotateX(-Math.PI / 2), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = P.getZ(k), r = (Math.hypot(x, z) - 0.15) / (R0 - 0.15); P.setY(k, alto(Math.atan2(z, x), r)); } q.computeVertexNormals(); return q; });
  // varias piezas que se enseñan y se esconden a la vez (espada y escudo)
  const conjunto = (...gs) => ({ get visible() { return gs[0].visible; }, set visible(v) { for (const q of gs) q.visible = v; } });
  u.capa = null; u.cola = null; u.arma = null; u.falda = null; abre(J, 0, 0);

  switch (id) {
    // =========================================================
    case null: case undefined: case 'ninguno': {
      // con equipos: camiseta del color del equipo y mangas y cuello del color del jugador
      const conEquipo = ac !== u.color && tinte > 0;
      const c = conEquipo ? ac : u.color;
      col('camiseta', c); col('manga', u.color);
      R(J.pecho, toro(0.07, 0.014, 18), M(conEquipo ? u.color : new THREE.Color(c).multiplyScalar(0.7).getHex(), { tela: true }), 0.012, 0.318, 0, 1, 1, 1, Math.PI / 2, 0, 0.25);
      if (conEquipo) R(J.pecho, cil(0.075, 0.075, 0.012, 20), M(u.color, { tela: true }), 0.162, 0.17, 0, 1, 1, 1, 0, 0, Math.PI / 2);   // dorsal del pecho
      break;
    }
    // =========================================================
    case 'sumo': {
      // LUCHADOR DE SUMO (solo para el modo Sumo): gordo, descalzo y con su mawashi del color de cada uno
      const pielC = m.piel.color.getHex(), pi = M(pielC, { rugoso: 0.6 }), tela = M(ac, { tela: true, rugoso: 0.85, brillo: new THREE.Color(ac).multiplyScalar(0.12).getHex() }), telaO = M(new THREE.Color(ac).multiplyScalar(0.72).getHex(), { tela: true });
      for (const k of ['camiseta', 'manga', 'antebrazo', 'pantalon', 'pantInf', 'zapatos', 'cint', 'manos']) col(k, pielC);
      m.suela.visible = false; col('suela', 0x010203);      // descalzo
      const sg = S(44);
      // barriga enorme, con el ombligo y el pliegue de debajo
      R(J.torso, tornoEsculpido('sumoT', [[0.27, -0.2], [0.325, -0.11], [0.352, -0.01], [0.348, 0.09], [0.32, 0.2], [0.285, 0.3]], sg, (l, y) => 0.075 * gau(l, 1.0) * gau(y + 0.0, 0.16) - 0.022 * gau(l, 0.07) * gau(y + 0.03, 0.022) + 0.02 * gau(Math.abs(l) - 1.6, 0.6) * gau(y + 0.02, 0.1)), pi, 0, 0, 0, 0.93, 1, 1.12);
      R(J.pecho, tornoEsculpido('sumoP', [[0.29, -0.06], [0.305, 0.02], [0.3, 0.1], [0.28, 0.17], [0.22, 0.245], [0.13, 0.3], [0.0, 0.33]], sg, (l, y) => { let d = 0; for (const c of [-0.52, 0.52]) d += 0.055 * gau(l - c, 0.42) * (y > 0.055 ? gau(y - 0.055, 0.1) : gau(y - 0.055, 0.035)); return d - 0.012 * gau(l, 0.09) * gau(y - 0.08, 0.09) + 0.03 * gau(Math.abs(l) - Math.PI, 0.8) * gau(y - 0.16, 0.09); }), pi, 0, 0, 0, 0.92, 1, 1.13);
      R(J.cadera, torno('sumoC', [[0.29, 0.1], [0.325, 0.02], [0.315, -0.07], [0.26, -0.15], [0.14, -0.2], [0, -0.21]], sg), pi, 0, 0, 0, 0.95, 1, 1.12);
      R(J.cuello, esfera(18), pi, -0.005, 0.0, 0, 0.135, 0.075, 0.145); R(J.cabeza, esfera(16), pi, 0.03, 0.006, 0, 0.098, 0.036, 0.096);      // papada
      moverJunta(g, J.hombroI, 0, 0.215, -0.31); moverJunta(g, J.hombroD, 0, 0.215, 0.31); moverJunta(g, J.musloI, 0, -0.05, -0.155); moverJunta(g, J.musloD, 0, -0.05, 0.155); u.yHombro = 0.215;
      ambos((s, L) => {
        R(J.pecho, esfera(18), pi, -0.01, 0.205, s * 0.285, 0.13, 0.125, 0.125);
        R(J['hombro' + L], torno('sumoB', [[0.1, 0.03], [0.117, -0.05], [0.108, -0.14], [0.084, -0.24], [0.072, -0.29]], S(20)), pi); R(J['codo' + L], esfera(14), pi, 0, 0, 0, 0.077); R(J['codo' + L], torno('sumoA', [[0.075, 0.01], [0.085, -0.06], [0.07, -0.15], [0.045, -0.235], [0.036, -0.26]], S(18)), pi); R(J['muneca' + L], esfera(12), pi, 0, -0.045, 0, 0.055, 0.06, 0.034);
        R(J['muslo' + L], torno('sumoM', [[0.16, 0.05], [0.178, -0.04], [0.172, -0.14], [0.142, -0.27], [0.105, -0.37], [0.098, -0.41]], S(24)), pi); R(J['rodilla' + L], esfera(14), pi, 0, 0, 0, 0.105); R(J['rodilla' + L], torno('sumoE', [[0.098, 0.02], [0.112, -0.08], [0.1, -0.19], [0.072, -0.32], [0.066, -0.39]], S(20)), pi);
        // pies descalzos con sus dedos
        R(J['tobillo' + L], esfera(16), pi, 0.055, -0.035, 0, 0.14, 0.048, 0.07); for (let k = 0; k < 5; k++) R(J['tobillo' + L], esfera(8), pi, 0.178 - Math.abs(k - (s > 0 ? 1 : 3)) * 0.013, -0.052, -0.05 + k * 0.025, 0.021, 0.018, 0.014 + (k === (s > 0 ? 0 : 4) ? 0.006 : 0));
      });
      // mawashi: tres vueltas de tela a la cintura, la pieza entre las piernas, el nudo detrás y los flecos (sagari)
      R(J.cadera, torno('mawB', [[0.34, 0.115], [0.372, 0.1], [0.382, 0.04], [0.38, -0.04], [0.366, -0.095], [0.33, -0.11]], S(44)), tela, 0.012, 0, 0, 0.98, 1, 1.12);
      for (const y of [0.045, -0.03]) R(J.cadera, toro(0.384, 0.011, 44), telaO, 0.012, y, 0, 0.98, 1.12, 1, Math.PI / 2);
      R(J.cadera, geo('maw1', () => new THREE.SphereGeometry(1, 18, 12)), tela, 0.02, -0.165, 0, 0.29, 0.085, 0.095); R(J.cadera, caja(0.05, 0.2, 0.2), tela, 0.33, -0.12, 0, 1, 1, 1, 0, 0, 0.35); R(J.cadera, caja(0.05, 0.2, 0.17), tela, -0.31, -0.12, 0, 1, 1, 1, 0, 0, -0.35);
      R(J.cadera, esfera(12), telaO, -0.385, 0.03, 0, 0.05, 0.085, 0.1); for (const s of [-1, 1]) R(J.cadera, caja(0.03, 0.05, 0.16), tela, -0.392, 0.055, s * 0.11, 1, 1, 1, s * 0.45, 0, 0);
      for (let k = 0; k < 11; k++) { const z = (k - 5) * 0.042; if (Math.abs(k - 5) < 2) continue; R(J.cadera, cil(0.006, 0.006, 0.24, 6), k % 2 ? telaO : tela, 0.385 - z * z * 1.4, -0.2, z, 1, 1, 1, 0, 0, 0.06); }
      // moño (chonmage)
      if (cab) { col('pelo', 0x15121a); const neg = M(0x15121a, { rugoso: 0.35 }); R(J.cabeza, esfera(12), neg, -0.07, topCab, 0, 0.055, 0.045, 0.06); R(J.cabeza, geo('mono', () => new THREE.CapsuleGeometry(0.022, 0.12, 4, 8)), neg, -0.01, topCab + 0.038, 0, 1, 1, 1.35, 0, 0, Math.PI / 2 - 0.1); R(J.cabeza, toro(0.028, 0.009, 14), blancoM, -0.055, topCab + 0.036, 0, 1, 1, 1, 0, Math.PI / 2, 0); }
      u.gordo = true; abre(J, 0.34, 0.13);
      break;
    }
    // Los otros luchadores del Sumo (cada uno con su habilidad). Todos con el mawashi, la cinta y las muñequeras de SU color.
    case 'sumoAvispa': case 'sumoRoca': case 'sumoTifon': case 'sumoZarpas': {
      const pielC = m.piel.color.getHex(), pi = M(pielC, { rugoso: 0.6 }), tela = M(ac, { tela: true, rugoso: 0.85, brillo: new THREE.Color(ac).multiplyScalar(0.12).getHex() }), telaO = M(new THREE.Color(ac).multiplyScalar(0.72).getHex(), { tela: true }), neg = M(0x15121a, { rugoso: 0.4 }), ven = M(0xf4efe4, { tela: true });
      for (const k of ['camiseta', 'manga', 'antebrazo', 'pantalon', 'pantInf', 'zapatos', 'cint', 'manos']) col(k, pielC); m.suela.visible = false; col('suela', 0x010203);
      const fuerte = id === 'sumoRoca', flaco = id === 'sumoAvispa', gr = fuerte ? 1.12 : flaco ? 0.92 : 1;
      if (fuerte) { escalar(g, J.pecho, 1.5, 1.08, 1.62); escalar(g, J.cuello, 1 / 1.5, 1 / 1.08, 1 / 1.62); for (const L of ['I', 'D']) { escalar(g, J['hombro' + L], 1.85, 1.0, 1.85); escalar(g, J['muslo' + L], 1.6, 0.94, 1.6); } }
      if (flaco) { escalar(g, J.pecho, 0.78, 1.04, 0.8); escalar(g, J.cuello, 1 / 0.78, 1 / 1.04, 1 / 0.8); for (const L of ['I', 'D']) { escalar(g, J['muslo' + L], 0.82, 1.04, 0.82); escalar(g, J['hombro' + L], 0.84, 1.06, 0.84); } }
      if (id === 'sumoZarpas') { escalar(g, J.pecho, 1.22, 1.04, 1.3); escalar(g, J.cuello, 1 / 1.22, 1 / 1.04, 1 / 1.3); for (const L of ['I', 'D']) { escalar(g, J['hombro' + L], 1.34, 1.4, 1.34); escalar(g, J['muslo' + L], 1.12, 0.9, 1.12); } }
      musculos(g, R, M, fuerte ? 1.5 : flaco ? 0.8 : 1.1, pielC);
      // mawashi ajustado: vueltas de tela, la pieza de delante, el nudo y los flecos
      R(J.cadera, torno('mawF', [[0.14, 0.12], [0.186, 0.105], [0.196, 0.04], [0.192, -0.05], [0.17, -0.1], [0.1, -0.12]], S(30)), tela, 0, 0, 0, EX * 1.06 * gr, 1, EZ * 1.06 * gr); for (const y of [0.05, -0.02]) R(J.cadera, toro(0.197, 0.009, 30), telaO, 0, y, 0, EX * 1.06 * gr, EZ * 1.06 * gr, 1, Math.PI / 2);
      R(J.cadera, caja(0.03, 0.3, 0.13), tela, 0.155 * gr, -0.13, 0, 1, 1, 1, 0, 0, 0.12); R(J.cadera, esfera(12), telaO, -0.18 * gr, 0.03, 0, 0.045, 0.06, 0.07); for (let k = 0; k < 7; k++) if (k !== 3) R(J.cadera, cil(0.006, 0.006, 0.2, 6), k % 2 ? telaO : tela, 0.17 * gr, -0.17, (k - 3) * 0.036);
      // muñequeras y pies descalzos
      ambos((s, L) => { R(J['codo' + L], cil(0.052, 0.05, 0.07, 14), tela, 0, -0.2, 0); R(J['tobillo' + L], esfera(14), pi, 0.045, -0.035, 0, 0.12, 0.044, 0.055); R(J['rodilla' + L], cil(0.056, 0.05, 0.09, 14), flaco ? ven : tela, 0, -0.33, 0); });
      if (flaco) {        // la avispa: manos vendadas, cinta larga en la frente y rayas en los brazos
        // …y de avispa: panza a rayas amarillas y negras, antenas y dos pares de alas
        const ama = M(0xffc928, { rugoso: 0.5 }), ala = new THREE.MeshLambertMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
        for (let k = 0; k < 5; k++) R(J.torso, cil(0.137 - Math.abs(k - 2) * 0.004, 0.137 - Math.abs(k - 2) * 0.004, 0.044, 24), k % 2 ? neg : ama, 0, -0.1 + k * 0.045, 0, EX * 0.98, 1, EZ * 0.98);
        for (const s of [-1, 1]) for (const [y, q, l] of [[0.17, 0.5, 0.36], [0.06, 0.05, 0.26]]) R(J.pecho, geo('alaAv', () => { const f = new THREE.CircleGeometry(1, 20); f.scale(1, 0.36, 1); f.translate(1, 0, 0); return f; }), ala, -0.13, y, s * 0.04, l, l, l, 0, s * 1.05 + Math.PI, s > 0 ? -q : q);
        if (cab) for (const s of [-1, 1]) { R(J.cabeza, cil(0.006, 0.008, 0.2, 6), neg, 0.05, topCab + 0.08, s * 0.06, 1, 1, 1, s * 0.35, 0, -0.4); R(J.cabeza, esfera(10), ama, 0.09, topCab + 0.175, s * 0.095, 0.026, 0.026, 0.026); }
        ambos((s, L) => { R(J['muneca' + L], esfera(12), ven, 0.004, -0.055, 0, 0.052, 0.062, 0.046); for (let k = 0; k < 3; k++) R(J['codo' + L], toro(0.047, 0.007, 14), ven, 0, -0.1 - k * 0.03, 0, 1, 1, 1, Math.PI / 2 + 0.2); R(J['hombro' + L], cil(0.056, 0.054, 0.03, 14), tela, 0, -0.14, 0); R(J['hombro' + L], cil(0.054, 0.052, 0.03, 14), neg, 0, -0.18, 0); });
      } else if (fuerte) { // la roca: hombreras y brazales de piedra, y barba
        const pie1 = M(0x8d9298, { rugoso: 0.95 }), pie2 = M(0x6f747b, { rugoso: 0.95 }), ro = geo('rocaS', () => { const q = new THREE.IcosahedronGeometry(1, 0); return q; });
        ambos((s, L) => { R(J.pecho, ro, pie1, -0.005, 0.255, s * 0.2, 0.085, 0.07, 0.085, 0.3, s, 0.2); R(J.pecho, ro, pie2, 0.03, 0.3, s * 0.15, 0.05, 0.045, 0.05, 1, s, 0.4); R(J['hombro' + L], ro, pie2, 0, -0.02, s * 0.02, 0.066, 0.06, 0.06, 0.6, 0.2, s); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; R(J['codo' + L], ro, k % 2 ? pie1 : pie2, Math.cos(a) * 0.036, -0.13, Math.sin(a) * 0.036, 0.034, 0.052, 0.034, a, a, 0); } });
        if (cab) { R(J.cabeza, esfera(14), neg, 0.075, 0.0, 0, 0.075, 0.075, 0.098); R(J.cabeza, esfera(10), neg, 0.12, -0.05, 0, 0.045, 0.06, 0.055); }
      } else if (id === 'sumoTifon') {  // el tifón: coleta larguísima, faja ancha y dos cintas que vuelan
        // …y barrigón: redondo como una peonza
        R(J.torso, tornoEsculpido('sumoTf', [[0.17, -0.2], [0.24, -0.12], [0.272, -0.02], [0.262, 0.09], [0.21, 0.2], [0.17, 0.28]], S(36), (l, y) => 0.05 * gau(l, 1.0) * gau(y, 0.15) - 0.018 * gau(l, 0.07) * gau(y + 0.03, 0.022)), pi, 0, 0, 0, 0.95, 1, 1.12);
        for (const y of [0.12, 0.0, -0.12]) R(J.torso, toro(0.262 - Math.abs(y) * 0.32, 0.012, 34), y ? telaO : tela, 0.008, y, 0, 0.98, 1.13, 1, Math.PI / 2 + 0.12);
        R(J.pecho, geo('bandaT', () => new THREE.TorusGeometry(0.2, 0.05, 6, 28)), tela, 0, 0.11, 0, 0.92, 1.0, 0.42, 0.62, Math.PI / 2, 0); R(J.torso, cil(0.158, 0.165, 0.12, 26), tela, 0, 0.0, 0, EX * 1.08, 1, EZ * 1.05); for (const s of [-1, 1]) { R(J.cadera, caja(0.012, 0.5, 0.075), s > 0 ? tela : telaO, -0.2, -0.2, s * 0.09, 1, 1, 1, s * 0.12, 0, -0.32); } ambos((s, L) => { for (let k = 0; k < 2; k++) R(J['codo' + L], caja(0.01, 0.2, 0.03), k ? tela : telaO, -0.05, -0.27, (k - 0.5) * 0.05, 1, 1, 1, (k - 0.5) * 0.4, 0, -0.35); });
        if (cab) { col('pelo', 0x15121a); R(J.cabeza, esfera(12), neg, -0.06, topCab + 0.01, 0, 0.06, 0.06, 0.06); R(J.cabeza, toro(0.036, 0.012, 14), tela, -0.09, topCab + 0.03, 0, 1, 1, 1, 0.3, Math.PI / 2 - 0.5, 0); for (let k = 0; k < 7; k++) R(J.cabeza, esfera(10), neg, -0.13 - k * 0.028, topCab + 0.02 - k * 0.075, 0, 0.05 - k * 0.0045, 0.06, 0.05 - k * 0.0045); }
      } else {                          // zarpas: brazos larguísimos, manazas y una soga cruzada
        ambos((s, L) => { R(J['muneca' + L], esfera(14), pi, 0.01, -0.09, 0, 0.075, 0.085, 0.06); for (let k = 0; k < 4; k++) R(J['muneca' + L], geo('dedoZ', () => new THREE.CapsuleGeometry(0.018, 0.06, 4, 8)), pi, 0.03, -0.18 + Math.abs(k - 1.5) * 0.008, (k - 1.5) * 0.034, 1, 1, 1, (k - 1.5) * 0.12, 0, 0.35); R(J['muneca' + L], geo('dedoZ'), pi, 0.055, -0.1, -s * 0.05, 1, 0.9, 1, 0, 0, 1); });
        // …y con la piel de un oso por encima: cabeza con orejas, lomo peludo y garras de verdad
        const oso = M(0x5b3a22, { rugoso: 1 }), osoC = M(0x8a6040, { rugoso: 1 }), gar = M(0xf3ead2, { rugoso: 0.3 }), pelo = geo('peloOso', () => new THREE.IcosahedronGeometry(1, 1));
        for (let k = 0; k < 9; k++) { const a = (k - 4) * 0.36; R(J.pecho, pelo, k % 2 ? oso : osoC, -0.1 - Math.cos(a) * 0.045, 0.2 - Math.abs(k - 4) * 0.008, Math.sin(a) * 0.2, 0.085, 0.1, 0.07, k, a, 0); R(J.pecho, pelo, oso, -0.125, 0.08, Math.sin(a) * 0.17, 0.05, 0.11, 0.05, k, a, 0); }
        if (cab) { R(J.cabeza, geo('capuOso', () => new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)), oso, -0.025, topCab - 0.1, 0, 0.165, 0.17, 0.155, 0, 0, 0.22); for (const s of [-1, 1]) { R(J.cabeza, esfera(12), oso, -0.03, topCab + 0.055, s * 0.105, 0.03, 0.052, 0.05); R(J.cabeza, esfera(10), osoC, -0.008, topCab + 0.052, s * 0.105, 0.02, 0.034, 0.032); R(J.cabeza, esfera(8), M(0x111111), 0.105, topCab + 0.0, s * 0.05, 0.014, 0.016, 0.014); } R(J.cabeza, esfera(12), osoC, 0.135, topCab - 0.035, 0, 0.055, 0.035, 0.055); R(J.cabeza, esfera(8), M(0x111111), 0.185, topCab - 0.022, 0, 0.018, 0.014, 0.022); }
        ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['codo' + L], pelo, k % 2 ? oso : osoC, Math.cos(k * 1.57) * 0.02, -0.06 - k * 0.034, Math.sin(k * 1.57) * 0.02, 0.058, 0.045, 0.058, k, k, 0); for (let k = 0; k < 4; k++) R(J['muneca' + L], geo('garraO', () => new THREE.ConeGeometry(0.013, 0.07, 7)), gar, 0.045, -0.235, (k - 1.5) * 0.034, 1, 1, 1, Math.PI, 0, 0.3); });
        const cu = M(0xe2c88a, { rugoso: 0.9 }); for (let k = 0; k < 15; k++) { const a = k / 15 * Math.PI * 2; R(J.pecho, esfera(8), k % 3 ? cu : tela, Math.cos(a) * 0.19, 0.12 + Math.sin(a) * 0.175, Math.sin(a) * 0.15, 0.036, 0.042, 0.036); }
      }
      // cinta en la frente de su color, con el nudo y las dos puntas detrás
      if (cab) { R(J.cabeza, toro(0.158, 0.015, 30), tela, -0.002, Y0 + 0.075, 0, 1, 0.92, 1.7, Math.PI / 2, 0.06, 0); R(J.cabeza, esfera(10), telaO, -0.166, Y0 + 0.07, 0, 0.022, 0.03, 0.03); for (const s of [-1, 1]) R(J.cabeza, caja(0.008, flaco ? 0.24 : 0.13, 0.035), tela, -0.196, Y0 + (flaco ? -0.04 : 0.02), s * 0.03, 1, 1, 1, s * 0.25, 0, -0.35); }
      abre(J, fuerte ? 0.3 : 0.18, 0.1); break;
    }
    // =========================================================
    case 'policia': {
      // uniforme azul marino siempre (así se ve que es policía); el equipo va en el brazalete y la corbata
      const azul = 0x1b2a4a, osc = 0x111a30, eq = M(ac, { tela: true }), osM = M(osc, { tela: true }), azM = M(azul, { tela: true });
      col('camiseta', azul); mangaLarga(azul); pantalonLargo(osc); col('zapatos', 0x0b0b0b); col('cint', 0x0d0d0d);
      const placa = geo('placaPol', () => { const sh = new THREE.Shape(); for (let k = 0; k < 14; k++) { const r = k % 2 ? 0.026 : 0.041, a = -Math.PI / 2 + k * Math.PI / 7; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }); });
      // chaleco táctico con bolsillos y el rótulo POLICÍA delante y detrás
      const chal = M(0x141a26, { tela: true, rugoso: 0.95 });
      R(J.pecho, geo('chalecoP', () => new THREE.LatheGeometry(crece(PECHO.slice(0, 5), 1.075).map(([r, y]) => new THREE.Vector2(r, y)), S(26))), chal, 0, 0, 0, EX, 1, EZ * 0.985);
      R(J.torso, geo('chalecoT', () => new THREE.LatheGeometry(crece(TRIPA.slice(1), 1.075).map(([r, y]) => new THREE.Vector2(r, y)), S(26))), chal, 0, 0.0, 0, EX, 1, EZ);
      ambos((s) => { R(J.pecho, caja(0.2, 0.02, 0.075), chal, 0.0, 0.272, s * 0.105, 1, 1, 1, s * 0.33, 0, 0); });
      const rot = textura('rotuloPol', (c, n) => { c.clearRect(0, 0, n, n); c.fillStyle = '#0c1018'; c.fillRect(0, 34, n, 60); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(3, 37, n - 6, 54); c.font = 'bold 29px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff'; c.fillText('POLICÍA', 64, 66, 112); });
      const rotulo = (r, ancho) => geo(`rot${r}|${ancho}`, () => { const q = new THREE.CylinderGeometry(r, r, 0.16, 14, 1, true, -ancho / 2, ancho); return q; });
      const mR = hacerMaterial(cal, 0xffffff, { map: rot, transp: true, rugoso: 0.8 });
      const at = R(J.pecho, rotulo(0.222, 1.3), mR, 0.0, 0.13, 0, EZ * 0.985, 1.05, EX * 1.02, 0, -Math.PI / 2, 0), de = R(J.pecho, rotulo(0.219, 0.95), mR, 0.0, 0.125, 0, EZ * 0.985, 0.72, EX * 1.02, 0, Math.PI / 2, 0);
      at.userData.noFusionar = de.userData.noFusionar = true;
      ambos((s) => { R(J.torso, caja(0.035, 0.08, 0.075), chal, 0.135, 0.12, s * 0.065); R(J.torso, caja(0.038, 0.025, 0.08), M(0x1f2838, { tela: true }), 0.137, 0.158, s * 0.065); });
      // camisa: cuello, corbata y galones
      const cue = M(0x223458, { tela: true });
      R(J.pecho, toro(0.068, 0.017, 18), cue, 0.012, 0.312, 0, 1, 1, 1, Math.PI / 2, 0, 0.25);
      ambos((s) => R(J.pecho, caja(0.014, 0.05, 0.05), cue, 0.078, 0.292, s * 0.035, 1, 1, 1, s * 0.5, 0, 0.55));
      R(J.pecho, caja(0.014, 0.045, 0.03), eq, 0.092, 0.268, 0, 1, 1, 1, 0, 0, 0.6);
      ambos((s) => { R(J.pecho, caja(0.085, 0.014, 0.1), M(0x0f1526), 0, 0.291, s * 0.17, 1, 1, 1, s * 0.32, 0, 0); for (let k = 0; k < 2; k++) R(J.pecho, caja(0.07, 0.006, 0.012), oro, 0, 0.301 - k * 0.006, s * (0.155 + k * 0.026), 1, 1, 1, s * 0.32, 0, 0); });
      // placa, radio con cable y pinganillo
      R(J.pecho, placa, oro, 0.166, 0.215, -0.1, 0.95, 0.95, 0.95, 0, Math.PI / 2 + 0.45, 0); R(J.pecho, esfera(8), M(0x2f6fe0, { rugoso: 0.2 }), 0.178, 0.215, -0.105, 0.012, 0.014, 0.012);
      R(J.pecho, caja(0.032, 0.075, 0.042), negroM, 0.145, 0.215, 0.12, 1, 1, 1, 0, -0.4, 0); R(J.pecho, cil(0.0045, 0.006, 0.075, 6), negroM, 0.14, 0.285, 0.133); R(J.pecho, caja(0.006, 0.014, 0.02), M(0x39ff7a, { brillo: 0x1a9a40 }), 0.162, 0.232, 0.12, 1, 1, 1, 0, -0.4, 0);
      for (let k = 0; k < 7; k++) R(J.pecho, toro(0.008, 0.0026, 8), negroM, 0.12 - k * 0.012, 0.262 + k * 0.01, 0.125 - k * 0.008, 1, 1, 1, 0.5, 0.4, 0);
      // brazaletes: el del equipo y el escudo en la manga
      ambos((s, L) => { R(J['hombro' + L], cil(0.0655, 0.063, 0.045, 16), eq, 0, -0.155, 0); R(J['hombro' + L], cil(0.026, 0.026, 0.006, 6), M(0xe9b824, { metal: 0.4 }), 0, -0.085, s * 0.062, 1, 1, 1.2, Math.PI / 2, 0, 0); R(J['hombro' + L], cil(0.018, 0.018, 0.008, 6), M(0x1d3f8f), 0, -0.085, s * 0.063, 1, 1, 1.2, Math.PI / 2, 0, 0); });
      // cinturón con todo: pistola, esposas, porra, linterna y cargadores
      R(J.cadera, toro(0.166, 0.023, 28), negroM, 0, 0.055, 0, EX * 1.05, EZ * 1.04, 1.5, Math.PI / 2);
      R(J.cadera, caja(0.012, 0.045, 0.06), plata, 0.147, 0.057, 0);
      R(J.cadera, caja(0.075, 0.12, 0.04), negroM, 0.0, -0.01, 0.205, 1, 1, 1, 0, 0, -0.12); R(J.cadera, caja(0.075, 0.03, 0.03), M(0x2b2f36, { metal: 0.6, rugoso: 0.4 }), 0.015, 0.062, 0.208); R(J.cadera, caja(0.03, 0.06, 0.028), M(0x222222), -0.025, 0.08, 0.208, 1, 1, 1, 0, 0, -0.35);
      R(J['musloD'], cil(0.098, 0.096, 0.018, 16), negroM, 0, -0.12, 0);
      for (const k of [0, 1]) R(J.cadera, toro(0.024, 0.005, 16), plata, 0.07 - k * 0.035, 0.012 - k * 0.012, -0.196, 1, 1, 1, 0.15, 0.3 + k * 0.5, 0);
      R(J.cadera, cil(0.013, 0.013, 0.36, 10), negroM, -0.06, -0.08, -0.19, 1, 1, 1, 0, 0, 0.18); R(J.cadera, cil(0.012, 0.012, 0.07, 8), negroM, -0.03, 0.02, -0.215, 1, 1, 1, Math.PI / 2, 0, 0);
      for (const k of [0, 1]) R(J.cadera, caja(0.028, 0.055, 0.034), negroM, 0.13, 0.05, -0.075 - k * 0.042, 1, 1, 1, 0, 0.45, 0);
      // botas y guantes
      botas(negroM, 0.17); guantes(0x15171c);
      if (cab) {
        tapaPelo();
        // gorra de plato: cinta ajedrezada, visera de charol, cordón y escudo
        const gorra = grupoRopa(g, J.cabeza, -0.002, 0.262, 0); gorra.rotation.z = 0.05; gorra.scale.set(1.0, 1, 0.97);
        const ajed = textura('ajedrezPol', (c, n) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillStyle = (x + y) % 2 ? '#ffffff' : '#16213c'; c.fillRect(x * n / 2, y * n / 2, n / 2, n / 2); } }, [14, 1]);
        pieza(gorra, cil(0.17, 0.168, 0.05, 30), M(0x16213c, { tela: true }), 0, -0.018, 0);
        pieza(gorra, cil(0.1725, 0.171, 0.032, 36, true), hacerMaterial(cal, 0xffffff, { map: ajed }), 0, -0.018, 0);
        pieza(gorra, geo('platoPol', () => new THREE.LatheGeometry([[0.166, 0], [0.19, 0.035], [0.222, 0.062], [0.226, 0.072], [0.214, 0.082], [0.12, 0.094], [0, 0.098]].map(([r, y]) => new THREE.Vector2(r, y)), S(32))), M(0x18244a, { tela: true }), 0.012, 0.0, 0, 1, 1, 1, 0, 0, 0.1);
        pieza(gorra, geo('viseraPol', () => { const q = new THREE.CylinderGeometry(0.172, 0.262, 0.032, S(26), 1, true, Math.PI / 2 - 1.0, 2.0); return q; }), M(0x07080a, { rugoso: 0.12, doble: true }), -0.004, -0.053, 0);
        pieza(gorra, toro(0.171, 0.0065, 30, Math.PI * 0.8), oro, 0.004, -0.036, 0, 1, 1, 1, Math.PI / 2, 0, -Math.PI * 0.4);
        ambos((s) => pieza(gorra, esfera(8), oro, 0.055, -0.036, s * 0.165, 0.01));
        pieza(gorra, placa, oro, 0.186, 0.038, 0, 0.92, 0.92, 0.92, 0, Math.PI / 2, 0); pieza(gorra, esfera(8), M(0x2f6fe0, { rugoso: 0.2 }), 0.196, 0.038, 0, 0.01, 0.014, 0.014);
      }
      break;
    }
    // =========================================================
    case 'ladron': {
      const raya = textura('rayas' + hex(T(0xf2f2f2, tinte * 0.5)), (c, n) => { c.fillStyle = '#141414'; c.fillRect(0, 0, n, n); c.fillStyle = hex(T(0xf2f2f2, tinte * 0.5)); for (let k = 0; k < 4; k++) c.fillRect(0, k * 32, n, 16); }, [1, 5]);
      for (const k of ['camiseta', 'manga']) { m[k].map = raya; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); }
      col('antebrazo', 0x141414); pantalonLargo(0x1a1a1a); col('zapatos', 0x0e0e0e); col('cint', 0x333333);
      guantes(0x161616);
      if (cab) {
        tapaPelo();
        R(J.cabeza, cupula(0.176), M(0x151515, { tela: true }), 0, Y0 + 0.01, 0, 1, 1.05, 1);
        R(J.cabeza, toro(0.165, 0.03, 26), M(0x252525, { tela: true }), 0, Y0 + 0.07, 0, 1, 1, 1, Math.PI / 2);
        R(J.cabeza, esfera(10), M(T(0x252525, tinte)), 0, Y0 + 0.19, 0, 0.035);
      }
      if (!conFoto) R(u.craneo, toro(0.153, 0.024, 28, Math.PI * 0.62), M(0x050505), 0.0, 0.03, 0, 1, 1, 1, Math.PI / 2, 0, -Math.PI * 0.31);
      // brazalete del color del jugador (para distinguir a los ladrones)
      ambos((s, L) => R(J['codo' + L], cil(0.053, 0.053, 0.045, 12), M(ac), 0, -0.08, 0));
      break;
    }
    // =========================================================
    case 'pirata': {
      mangaLarga(0xf3ecdc); col('camiseta', 0xf3ecdc); col('pantalon', T(0x2a2a3a, tinte * 0.3)); col('pantInf', 0x2a1a10); col('zapatos', 0x1c120a); col('cint', 0x3a2412);
      // casaca larga abierta (del color del equipo) con botones y puños dorados
      const casaca = M(T(0x7a1e1e, tinte), { tela: true, doble: true });
      R(J.pecho, geo('casacaP', () => new THREE.LatheGeometry(crece(PECHO.slice(0, 6), 1.07).map(([r, y]) => new THREE.Vector2(r, y)), S(22), Math.PI / 2 + 0.42, Math.PI * 2 - 0.84)), casaca, 0, 0, 0, EX, 1, EZ);
      R(J.torso, geo('casacaT', () => new THREE.LatheGeometry(crece(TRIPA, 1.08).map(([r, y]) => new THREE.Vector2(r, y)), S(22), Math.PI / 2 + 0.42, Math.PI * 2 - 0.84)), casaca, 0, 0, 0, EX, 1, EZ);
      R(J.cadera, geo('faldonP', () => new THREE.LatheGeometry([[0.2, -0.45], [0.18, -0.2], [0.17, 0.0], [0.168, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), S(22), Math.PI / 2 + 0.55, Math.PI * 2 - 1.1)), casaca, 0, 0, 0, EX * 1.05, 1, EZ);
      for (let k = 0; k < 4; k++) ambos((s) => R(J.torso, esfera(8), oro, 0.128, 0.02 + k * 0.07, s * 0.07, 0.012));
      ambos((s, L) => { R(J['codo' + L], cil(0.058, 0.07, 0.1, 14), casaca, 0, -0.18, 0); R(J['codo' + L], toro(0.066, 0.008, 16), oro, 0, -0.14, 0, 1, 1, 1, Math.PI / 2); });
      // chorreras de la camisa
      for (let k = 0; k < 3; k++) R(J.pecho, esfera(8), M(0xffffff, { tela: true }), 0.16, 0.25 - k * 0.04, 0, 0.02, 0.022, 0.04);
      R(J.cadera, toro(0.168, 0.035, 26), M(ac, { tela: true }), 0, 0.07, 0, EX * 1.04, EZ * 1.02, 1, Math.PI / 2);   // fajín
      R(J.cadera, caja(0.03, 0.2, 0.05), M(ac, { tela: true }), 0.12, -0.04, 0.09, 1, 1, 1, 0.3, 0, 0);
      botas(M(0x2a1a10, { rugoso: 0.6 }), 0.26);
      ambos((s, L) => R(J['rodilla' + L], cil(0.078, 0.07, 0.06, 14), M(0x2a1a10, { rugoso: 0.6 }), 0, -0.12, 0));
      // GARFIO en vez de la mano izquierda
      escalar(g, J.munecaI, 0.001);
      const garfio = grupoRopa(g, J.codoI, 0, -0.25, 0);
      pieza(garfio, cil(0.05, 0.04, 0.06, 14), M(0x2a1a10, { rugoso: 0.5 }), 0, -0.02, 0);
      pieza(garfio, cil(0.008, 0.008, 0.08, 8), plata, 0, -0.08, 0);
      pieza(garfio, toro(0.035, 0.008, 14, Math.PI * 1.3), plata, 0.03, -0.13, 0, 1, 1, 1, 0, 0, -Math.PI * 0.6);
      // sable en la cadera
      const sable = grupoRopa(g, J.cadera, 0.02, -0.02, -0.2); sable.rotation.z = -0.5;
      pieza(sable, toro(0.32, 0.008, 18, 0.9), plata, -0.3, -0.12, 0, 1, 1, 1, 0, 0, -0.2);
      pieza(sable, toro(0.04, 0.006, 10, Math.PI), oro, 0.03, 0.0, 0);
      // loro en el hombro derecho
      const loro = grupoRopa(g, J.pecho, -0.02, 0.33, 0.2);
      pieza(loro, esfera(12), M(0x22b14c, { rugoso: 0.5 }), 0, 0.06, 0, 0.045, 0.07, 0.04);
      pieza(loro, esfera(10), M(0xe63946, { rugoso: 0.5 }), 0.02, 0.14, 0, 0.035);
      pieza(loro, cono(0.012, 0.035, 6), M(0xffd23f), 0.055, 0.135, 0, 1, 1, 1, 0, 0, -Math.PI / 2);
      ambos((s) => pieza(loro, esfera(6), negroM, 0.045, 0.15, s * 0.018, 0.006));
      pieza(loro, caja(0.02, 0.09, 0.04), M(0x1d6fd1), -0.04, 0.0, 0, 1, 1, 1, 0, 0, 0.5);
      if (cab) {
        tapaPelo();
        // tricornio: tres alas levantadas y la calavera delante
        const s3 = grupoRopa(g, J.cabeza, 0, 0.255, 0);
        const fieltro = M(0x1a1a1a, { tela: true, doble: true });
        pieza(s3, cil(0.16, 0.172, 0.11, 22), fieltro, 0, 0.05, 0);
        pieza(s3, cil(0.29, 0.29, 0.012, 3), fieltro, 0, 0.0, 0, 1, 1, 1, 0, Math.PI, 0);
        for (let k = 0; k < 3; k++) {
          // cada ala: un trozo de cono levantado e inclinado hacia fuera
          const ang = Math.PI + k * 2.094, ala = new THREE.Group(); ala.rotation.y = -ang; s3.add(ala);
          pieza(ala, geo('alaTri2', () => new THREE.CylinderGeometry(0.3, 0.24, 0.16, 14, 1, true, Math.PI / 2 - 0.85, 1.7)), fieltro, 0, 0.07, 0);
          pieza(ala, geo('ribeteTri', () => new THREE.TorusGeometry(0.3, 0.007, 6, 14, 1.7)), oro, 0, 0.15, 0, 1, 1, 1, Math.PI / 2, 0, -0.85 + Math.PI / 2 - Math.PI / 2);
        }
        const hueso = M(0xf4f4f4);
        pieza(s3, esfera(10), hueso, 0.2, 0.09, 0, 0.012, 0.03, 0.03);
        for (const s of [-1, 1]) pieza(s3, caja(0.006, 0.006, 0.07), hueso, 0.203, 0.055, 0, 1, 1, 1, s * 0.8, 0, 0);
      }
      // parche en el ojo con su cinta
      R(u.craneo, cil(0.034, 0.03, 0.01, 16), negroM, 0.152, 0.03, -0.054, 1, 1.15, 1, 0, 0, Math.PI / 2);
      R(u.craneo, toro(0.163, 0.004, 30), negroM, -0.005, 0.06, 0, 1, 1, 1, Math.PI / 2 - 0.35, 0.3, 0);
      if (!conFoto) { const barba = M(0x2a1a10, { rugoso: 1 }); R(u.craneo, esfera(14), barba, 0.07, -0.12, 0, 0.09, 0.07, 0.11); }
      break;
    }
    // =========================================================
    case 'papanoel': {
      const rojo = T(0xc8102e, tinte >= 0.5 ? 0.9 : tinte), piel = M(0xfafafa, { rugoso: 0.95, tela: true });
      col('camiseta', rojo); mangaLarga(rojo); pantalonLargo(rojo); col('zapatos', 0x111111); col('cint', 0x111111); guantes(0x141414);
      R(J.cadera, caja(0.03, 0.05, 0.07), oro, 0.138, 0.065, 0);
      // ribetes de pelo blanco
      R(J.cadera, toro(0.175, 0.03, 26), piel, 0, -0.02, 0, EX * 1.05, EZ * 1.03, 1, Math.PI / 2);
      R(J.torso, caja(0.02, 0.3, 0.06), piel, 0.135, 0.12, 0);
      R(J.pecho, caja(0.02, 0.3, 0.06), piel, 0.158, 0.14, 0, 1, 1, 1, 0, 0, -0.05);
      R(J.pecho, toro(0.085, 0.028, 18), piel, 0.0, 0.31, 0, 1, 1, 1, Math.PI / 2);
      ambos((s, L) => { R(J['codo' + L], cil(0.058, 0.058, 0.05, 12), piel, 0, -0.23, 0); R(J['rodilla' + L], cil(0.07, 0.07, 0.05, 12), piel, 0, -0.3, 0); });
      botas(M(0x111111, { rugoso: 0.4 }), 0.14);
      if (cab) {
        tapaPelo();
        const gor = grupoRopa(g, J.cabeza, 0, 0.235, 0);
        pieza(gor, toro(0.155, 0.04, 26), piel, 0, 0, 0, 1, 1, 1, Math.PI / 2);
        pieza(gor, cono(0.15, 0.32, 20), M(rojo, { tela: true }), -0.05, 0.13, 0, 1, 1, 1, 0, 0, 0.55);
        pieza(gor, esfera(12), piel, -0.17, 0.22, 0, 0.045);
      }
      if (!conFoto) {
        R(u.craneo, esfera(16), piel, 0.08, -0.13, 0, 0.11, 0.13, 0.14);
        ambos((s) => R(u.craneo, esfera(10), piel, 0.152, -0.045, s * 0.03, 0.015, 0.016, 0.04, 0, 0, s * 0.2));
        for (const p of u.cejas) p.material = piel;
      }
      break;
    }
    // =========================================================
    case 'samurai': {
      const laca = T(0x6e1010, tinte), lacaM = M(laca, { rugoso: 0.35, metal: 0.2 }), cord = M(ac, { tela: true });
      col('camiseta', 0x1a1a1a); mangaLarga(0x1a1a1a); pantalonLargo(0x22222a); col('zapatos', 0x3a2a1a);
      // coraza en placas
      for (let k = 0; k < 4; k++) R(J.pecho, torno('do' + k, [[0.205, 0], [0.208, 0.055]], 20), k % 2 ? lacaM : negroM, 0, -0.01 + k * 0.06, 0, EX, 1, EZ);
      R(J.torso, torno('doT', [[0.162, 0.0], [0.17, 0.26]], 20), lacaM, 0, 0.0, 0, EX, 1, EZ);
      R(J.torso, torno('doC', [[0.172, 0], [0.172, 0.02]], 20), cord, 0, 0.13, 0, EX, 1, EZ);
      // hombreras (sode)
      ambos((s) => { for (let k = 0; k < 3; k++) R(J.pecho, caja(0.17, 0.045, 0.085), k % 2 ? negroM : lacaM, 0, 0.25 - k * 0.045, s * (0.27 + k * 0.012), 1, 1, 1, s * 0.55, 0, 0); });
      // faldón (kusazuri)
      for (let k = 0; k < 7; k++) { const a = -Math.PI * 0.9 + k * (Math.PI * 1.8 / 6); R(J.cadera, caja(0.012, 0.2, 0.1), k % 2 ? lacaM : negroM, Math.cos(a) * 0.16, -0.08, Math.sin(a) * 0.2, 1, 1, 1, 0, -a, 0.12 * Math.cos(a)); }
      // katana
      const kat = grupoRopa(g, J.cadera, 0.05, 0.02, -0.2); kat.rotation.set(0.15, 0, -0.35);
      pieza(kat, cil(0.016, 0.016, 0.7, 8), negroM, -0.22, -0.02, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      pieza(kat, cil(0.03, 0.03, 0.01, 12), oro, 0.14, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      pieza(kat, cil(0.014, 0.014, 0.18, 8), M(0xf0e6d0), 0.24, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      if (cab) {
        tapaPelo();
        const k = grupoRopa(g, J.cabeza, 0, Y0, 0);
        pieza(k, cupula(0.18), lacaM, 0, 0, 0, 1, 1.05, 1);
        // faldón del casco (por los lados y detrás, no tapa la cara)
        pieza(k, geo('shikoro', () => new THREE.CylinderGeometry(0.2, 0.27, 0.12, 22, 1, true, 0.9, Math.PI * 2 - 1.8)), lacaM, -0.02, 0.02, 0, 1, 1, 1, 0, Math.PI / 2, 0).material.side = THREE.DoubleSide;
        pieza(k, cil(0.2, 0.2, 0.02, 22), negroM, 0.0, 0.065, 0);
        pieza(k, toro(0.1, 0.012, 16, Math.PI), oro, 0.17, 0.17, 0, 1, 1, 1, 0, Math.PI / 2, 0);
        pieza(k, esfera(8), cord, 0.175, 0.09, 0, 0.02);
      }
      break;
    }
    // =========================================================
    case 'rey': {
      const purpura = T(0x4b1675, tinte * 0.5);
      col('camiseta', purpura); mangaLarga(purpura); pantalonLargo(T(0x2a1050, tinte * 0.4)); col('zapatos', 0x3a2a12); col('cint', 0xe9b824);
      const armiño = M(0xfbfbfb, { tela: true, rugoso: 0.95 });
      capa(M(T(0xb01030, 0.9), { tela: true }), 1.15);
      R(J.pecho, toro(0.17, 0.045, 26), armiño, -0.01, 0.285, 0, EX * 1.05, EZ * 1.05, 1, Math.PI / 2);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; R(J.pecho, esfera(6), negroM, Math.cos(a) * 0.18 * EX, 0.3, Math.sin(a) * 0.19 * EZ, 0.012); }
      for (let k = 0; k < 4; k++) R(J.torso, esfera(8), oro, 0.135, 0.03 + k * 0.065, 0, 0.012);
      R(J.cadera, toro(0.165, 0.022, 26), oro, 0, 0.065, 0, EX * 1.03, EZ * 1.02, 1, Math.PI / 2);
      // cetro en la mano derecha
      const enM = grupoRopa(g, J.munecaD, 0, 0, 0); enM.userData.vivo = true; u.arma = { mano: enM, funda: new THREE.Group() };
      pieza(enM, cil(0.012, 0.012, 0.6, 8), oro, 0.0, 0.15, 0.0);
      pieza(enM, esfera(14), M(ac, { rugoso: 0.1, metal: 0.3, brillo: new THREE.Color(ac).multiplyScalar(0.25).getHex() }), 0.0, 0.47, 0, 0.04);
      if (cab) {
        tapaPelo();
        const c = grupoRopa(g, J.cabeza, 0, 0.255, 0);
        pieza(c, cil(0.15, 0.14, 0.09, 22, true), oro, 0, 0.0, 0).material.side = THREE.DoubleSide;
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; pieza(c, cono(0.022, 0.08, 6), oro, Math.cos(a) * 0.148, 0.08, Math.sin(a) * 0.148); pieza(c, esfera(8), oro, Math.cos(a) * 0.148, 0.125, Math.sin(a) * 0.148, 0.012); }
        for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; pieza(c, esfera(8), M([0xe63946, 0x2a9df4, 0x2ecc71, 0xffd23f][k], { rugoso: 0.1, metal: 0.2 }), Math.cos(a) * 0.152, 0.005, Math.sin(a) * 0.152, 0.02); }
        pieza(c, esfera(14), M(0x8b1a1a, { tela: true }), 0, 0.03, 0, 0.13, 0.06, 0.13);
      }
      break;
    }
    // =========================================================
    case 'vikingo': {
      col('camiseta', T(0x6b4426, tinte * 0.35)); mangaLarga(T(0x6b4426, tinte * 0.35)); col('pantalon', 0x5a4a3a); col('pantInf', 0x5a4a3a); col('zapatos', 0x3a2a12);
      const piel = M(0x8a6a48, { rugoso: 1 }), pielC = M(0xc9b08a, { rugoso: 1 });
      funda(J.pecho, 'pech', PECHO.slice(0, 6), 1.07, M(0x7a5a3a, { rugoso: 0.95 }));
      R(J.pecho, toro(0.16, 0.06, 24), pielC, -0.01, 0.27, 0, EX * 1.08, EZ * 1.08, 1.4, Math.PI / 2);
      R(J.cadera, toro(0.168, 0.03, 26), cuero, 0, 0.065, 0, EX * 1.04, EZ * 1.02, 1, Math.PI / 2);
      ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['rodilla' + L], toro(0.06, 0.009, 14), cuero, 0, -0.1 - k * 0.06, 0, 1, 1, 1, Math.PI / 2 + 0.25 * (k % 2 ? 1 : -1)); });
      // escudo redondo a la espalda
      const esc = grupoRopa(g, J.pecho, -0.22, 0.1, 0); esc.rotation.z = Math.PI / 2;
      pieza(esc, cil(0.3, 0.3, 0.03, 26), M(ac, { rugoso: 0.6 }), 0, 0, 0);
      pieza(esc, cil(0.07, 0.07, 0.05, 14), plata, 0, -0.02, 0);
      pieza(esc, toro(0.3, 0.015, 30), plata, 0, 0, 0, 1, 1, 1, Math.PI / 2);
      for (let k = 0; k < 4; k++) pieza(esc, caja(0.58, 0.032, 0.04), M(0x6b4a1f), 0, 0.001, 0, 1, 1, 1, 0, k * Math.PI / 4, 0);
      if (cab) {
        tapaPelo();
        const h = grupoRopa(g, J.cabeza, 0, Y0, 0);
        pieza(h, cupula(0.178), plata, 0, 0, 0, 1, 1.05, 1);
        pieza(h, toro(0.168, 0.016, 26), M(0x6b4a1f), 0, 0.065, 0, 1, 1, 1, Math.PI / 2);
        pieza(h, caja(0.012, 0.13, 0.03), plata, 0.175, -0.04, 0);
        ambos((s) => { const c = new THREE.Group(); c.position.set(0, 0.1, s * 0.17); c.rotation.x = s * 0.6; h.add(c); pieza(c, cono(0.04, 0.2, 10), M(0xf4eedd, { rugoso: 0.35 }), 0, 0.09, s * 0.03, 1, 1, 1, s * 0.5, 0, 0); });
      }
      if (!conFoto) {
        const barba = M(0xb5651d, { rugoso: 0.95 });
        R(u.craneo, esfera(16), barba, 0.07, -0.11, 0, 0.1, 0.11, 0.135);
        ambos((s) => R(u.craneo, cono(0.025, 0.12, 8), barba, 0.11, -0.22, s * 0.04, 1, 1, 1, Math.PI, 0, 0));
      }
      break;
    }
    // =========================================================
    case 'ninja': {
      const neg = 0x15171d, gris = 0x262a33, nM = M(neg, { tela: true }), gM = M(gris, { tela: true, doble: true }), eq = M(ac, { tela: true, doble: true }), acero = M(0x9aa4b0, { metal: 0.85, rugoso: 0.3 }), venda = M(0x3a3f4a, { tela: true });
      col('camiseta', neg); mangaLarga(neg); pantalonLargo(neg); col('zapatos', 0x0d0e11); col('cint', neg); guantes(0x1a1c22);
      // chaqueta cruzada (keikogi): un lado monta sobre el otro, con las solapas del color del equipo
      const solapa = (s, r, m2) => { const pts = []; for (let k = 0; k <= 10; k++) { const f = k / 10, y = 0.3 - f * 0.32, a = s * (0.95 - f * 1.35), rr = (0.125 + Math.sin(Math.min(1, f * 1.5) * Math.PI / 2) * 0.082) * r; pts.push(new THREE.Vector3(Math.cos(a) * rr * EX * 1.03, y, Math.sin(a) * rr * EZ)); }
        return R(J.pecho, geo(`solapa${s}|${r}`, () => tiraCuerpo(pts, 0.021)), m2); };
      solapa(1, 1.0, eq); solapa(-1, 1.05, eq);
      R(J.pecho, geo('pechoNinja', () => new THREE.LatheGeometry(crece(PECHO.slice(0, 6), 1.02).map(([r, y]) => new THREE.Vector2(r, y)), S(24))), gM, 0, 0, 0, EX, 1, EZ);
      // faldones de la chaqueta y fajín ancho con nudo y dos puntas
      R(J.cadera, geo('faldonN', () => new THREE.LatheGeometry([[0.172, 0.08], [0.182, 0.0], [0.196, -0.1], [0.205, -0.17]].map(([r, y]) => new THREE.Vector2(r, y)), S(24), 0.18, Math.PI * 2 - 0.36)), gM, 0, 0, 0, EX * 1.03, 1, EZ, 0, Math.PI / 2, 0);
      R(J.cadera, cil(0.172, 0.17, 0.085, 28, true), eq, 0, 0.09, 0, EX * 1.05, 1, EZ * 1.02);
      for (const y of [0.062, 0.118]) R(J.cadera, toro(0.172, 0.006, 28), nM, 0, y, 0, EX * 1.05, EZ * 1.02, 1, Math.PI / 2);
      R(J.cadera, esfera(12), eq, 0.13, 0.085, 0.095, 0.03, 0.03, 0.035);
      for (const k of [0, 1]) R(J.cadera, caja(0.01, 0.2, 0.042), eq, 0.142, -0.02 - k * 0.012, 0.09 + k * 0.035, 1, 1, 1, 0.12 + k * 0.22, 0.5, 0.06);
      // cota de malla en el escote
      R(J.pecho, cil(0.085, 0.115, 0.07, 18, true), hacerMaterial(cal, 0xffffff, { map: textura('malla', (c, n) => { c.fillStyle = '#23262c'; c.fillRect(0, 0, n, n); c.strokeStyle = '#8c97a5'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(n, n); c.moveTo(n, 0); c.lineTo(0, n); c.stroke(); }, [22, 3]), metal: 0.5, doble: true }), 0.012, 0.283, 0, 0.95, 1, 1.15);
      // brazales de acero sobre vendas y hombreras
      ambos((s, L) => {
        for (let k = 0; k < 5; k++) R(J['codo' + L], toro(0.047 - k * 0.0018, 0.0075, 14), venda, 0, -0.055 - k * 0.032, 0, 1, 1, 1, Math.PI / 2 + (k % 2 ? 0.28 : -0.22), 0, 0);
        R(J['codo' + L], geo('brazalN', () => new THREE.CylinderGeometry(0.056, 0.046, 0.13, 12, 1, true, -1.0, 2.0)), acero, 0, -0.13, s * 0.004, 1, 1, 1, 0, s > 0 ? 0 : Math.PI, 0).material.side = THREE.DoubleSide;
        for (let k = 0; k < 2; k++) R(J['hombro' + L], geo('hombrN' + k, () => new THREE.SphereGeometry(0.082 + k * 0.004, 16, 8, 0, Math.PI * 2, 0, 1.05)), k ? acero : nM, 0, 0.0 - k * 0.028, s * 0.006, 1, 0.9, 1, s * 0.35, 0, 0);
        for (let k = 0; k < 6; k++) R(J['rodilla' + L], toro(0.066 - k * 0.0028, 0.008, 14), venda, 0, -0.13 - k * 0.036, 0, 1, 1, 1, Math.PI / 2 + (k % 2 ? 0.26 : -0.2), 0, 0);
        R(J['muslo' + L], torno('bombN', [[0.1, 0.0], [0.112, -0.15], [0.106, -0.3], [0.076, -0.4]], 16), nM);
        R(J['tobillo' + L], toro(0.05, 0.008, 12), eq, 0, 0.02, 0, 1, 1, 1, Math.PI / 2);
      });
      // dos katanas cruzadas a la espalda, con la empuñadura trenzada
      const tr = hacerMaterial(cal, 0xffffff, { map: textura('trenzaKat' + hex(ac), (c, n) => { c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, n, n); c.fillStyle = hex(ac); c.beginPath(); c.moveTo(0, 0); c.lineTo(n * 0.42, 0); c.lineTo(n, n * 0.58); c.lineTo(n, n); c.lineTo(n * 0.58, n); c.lineTo(0, n * 0.42); c.fill(); c.beginPath(); c.moveTo(n, 0); c.lineTo(n * 0.58, 0); c.lineTo(0, n * 0.58); c.lineTo(0, n); c.lineTo(n * 0.42, n); c.lineTo(n, n * 0.42); c.fill(); }, [2, 6]) });
      for (const s of [-1, 1]) { const kat = grupoRopa(g, J.pecho, -0.195 - (s > 0 ? 0.022 : 0), 0.12, 0); kat.rotation.x = s * 0.72; pieza(kat, cil(0.018, 0.016, 0.72, 10), M(0x0b0b0d, { rugoso: 0.25 }), 0, 0, 0, 1, 1, 1.5); pieza(kat, cil(0.021, 0.021, 0.02, 10), oro, 0, -0.355, 0, 1, 1, 1.5); pieza(kat, cil(0.04, 0.04, 0.01, 16), oro, 0, 0.368, 0); pieza(kat, cil(0.0155, 0.0155, 0.2, 10), tr, 0, 0.475, 0, 1, 1, 1.35); pieza(kat, cil(0.019, 0.019, 0.016, 10), oro, 0, 0.58, 0, 1, 1, 1.35); }
      // estrellas ninja en el fajín
      const shu = geo('shuriken', () => { const sh = new THREE.Shape(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 0.012 : 0.038, a = k * Math.PI / 4; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const h = new THREE.Path(); h.absarc(0, 0, 0.006, 0, 7); sh.holes.push(h); return new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false }); });
      for (const k of [0, 1]) R(J.cadera, shu, acero, 0.135 - k * 0.035, 0.09, -0.09 - k * 0.055, 1, 1, 1, 0, Math.PI / 2 + 0.55 + k * 0.35, k);
      // capucha (abierta por la cara), cinta con placa de acero y sus dos puntas al viento
      if (cab) {
        const cap = M(neg, { tela: true, doble: true });
        R(u.craneo, geo('capuchaN2' + !!conFoto, () => (conFoto ? capuchaAbierta(0.92, 0.128, 0.098) : capuchaAbierta())), cap, -0.004, 0.0, 0, 1.055, 1.05, 1.03);
        u.pelo.visible = false;
        R(J.cuello, geo('panoN', () => new THREE.LatheGeometry([[0.095, -0.03], [0.108, 0.01], [0.1, 0.045], [0.11, 0.075]].map(([r, y]) => new THREE.Vector2(r, y)), S(20))), cap, 0.012, 0, 0, 1.05, 1, 1.05);
        if (!conFoto) {      // máscara: solo se ven los ojos
          R(u.craneo, geo('mascaraN2', () => { const q = new THREE.SphereGeometry(0.17, S(30), S(16), Math.PI - 1.05, 2.1, 1.62, 1.1); return q; }), cap, 0.004, 0.0, 0, 1.02, 1, 1.02);
          R(u.craneo, esfera(12), cap, 0.142, -0.03, 0, 0.034, 0.045, 0.04);
        }
        R(u.craneo, cil(0.181, 0.182, 0.046, 32, true), eq, -0.004, 0.092, 0, 1.02, 1, 0.995);
        R(u.craneo, geo('placaN', () => new THREE.CylinderGeometry(0.186, 0.186, 0.046, 14, 1, true, Math.PI / 2 - 0.45, 0.9)), acero, -0.004, 0.092, 0, 1.02, 1, 0.995).material.side = THREE.DoubleSide;
        ambos((s) => R(u.craneo, esfera(6), M(0x555c66, { metal: 0.8 }), 0.176, 0.092, s * 0.062, 0.006));
        u.cola = [];
        for (const s of [-1, 1]) { let pad = grupoRopa(g, u.craneo, -0.17, 0.088, s * 0.018); pad.userData.vivo = true; pad.rotation.set(0, 0, 0.35); for (let k = 0; k < 4; k++) { const sg = new THREE.Group(); sg.position.set(k ? -0.062 : 0, k ? -0.012 : 0, 0); pad.add(sg); pieza(sg, caja(0.066, 0.034, 0.006), eq, -0.03, -0.004, 0, 1, 1 + k * 0.12, 1, 0, 0, 0.18); u.cola.push(sg); pad = sg; } }
      }
      break;
    }
    // =========================================================
    case 'astronauta': {
      const traje = 0xf0f0f0, raya = M(ac, { rugoso: 0.5 });
      col('camiseta', traje); mangaLarga(traje); pantalonLargo(traje); col('zapatos', 0x9aa3ad); col('cint', 0x9aa3ad); guantes(0xe6e6e6);
      funda(J.pecho, 'astP', PECHO.slice(0, 6), 1.05, M(traje, { tela: true, rugoso: 0.6 }));
      ambos((s, L) => { R(J['hombro' + L], cil(0.068, 0.068, 0.04, 12), raya, 0, -0.12, 0); R(J['muslo' + L], cil(0.098, 0.09, 0.04, 14), raya, 0, -0.15, 0); R(J['codo' + L], cil(0.055, 0.055, 0.04, 12), M(0x9aa3ad, { metal: 0.6 }), 0, -0.24, 0); });
      // panel del pecho con botones
      R(J.pecho, caja(0.03, 0.1, 0.14), M(0xcccccc, { metal: 0.3 }), 0.165, 0.13, 0);
      [0xff3b3b, 0x3bff6b, 0xffd23f, 0x3b8bff].forEach((c, k) => R(J.pecho, esfera(6), M(c, { brillo: c, brilloInt: 0.6 }), 0.183, 0.15 - (k >> 1) * 0.04, -0.03 + (k & 1) * 0.06, 0.011));
      // mochila
      R(J.pecho, caja(0.15, 0.34, 0.3), M(0xd8d8d8, { rugoso: 0.5 }), -0.24, 0.13, 0);
      ambos((s) => R(J.pecho, cil(0.02, 0.02, 0.28, 8), raya, -0.33, 0.12, s * 0.1));
      botas(M(0x9aa3ad, { rugoso: 0.5, metal: 0.3 }), 0.16);
      if (cab) {
        const vidrio = cal === 'alta'
          ? new THREE.MeshPhysicalMaterial({ color: 0xcfe9ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, clearcoat: 1 })
          : new THREE.MeshLambertMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.22, depthWrite: false });
        const casco = R(J.cabeza, esfera(28), vidrio, 0.01, 0.16, 0, 0.24);
        casco.renderOrder = 3; casco.userData.noFusionar = true;
        R(J.cabeza, toro(0.16, 0.03, 26), M(0xd0d0d0, { metal: 0.4 }), -0.0, -0.03, 0, 1, 1, 1, Math.PI / 2);
        R(J.cabeza, cil(0.006, 0.006, 0.18, 6), plata, -0.12, 0.42, 0.08);
        R(J.cabeza, esfera(8), M(0xff3b3b, { brillo: 0xff2020, brilloInt: 0.8 }), -0.12, 0.51, 0.08, 0.018);
      }
      break;
    }
    // =========================================================
    case 'mago': {
      const azul = T(0x23307a, tinte * 0.6), tun = M(azul, { tela: true, doble: true });
      col('camiseta', azul); mangaLarga(azul); pantalonLargo(new THREE.Color(azul).multiplyScalar(0.7).getHex()); col('zapatos', 0x3a2a12); col('cint', 0xe9b824);
      // túnica larga
      u.falda = R(J.cadera, torno('tunica', [[0.17, 0.08], [0.2, -0.1], [0.26, -0.35], [0.32, -0.6]], 22), tun, 0, 0, 0, EX * 1.05, 1, EZ * 0.98); u.falda.material.side = THREE.DoubleSide; u.falda.userData.noFusionar = true;
      ambos((s, L) => R(J['codo' + L], cil(0.06, 0.1, 0.16, 14, true), tun, 0, -0.2, 0));     // mangas acampanadas
      for (let k = 0; k < 16; k++) { const a = k * 2.4, y = -0.05 - (k % 6) * 0.09, r = 0.2 + (-y) * 0.2; R(J.cadera, esfera(6), M(0xffd23f, { brillo: 0x553300 }), Math.cos(a) * r * EX * 1.07, y, Math.sin(a) * r * EZ, 0.012); }
      // bastón con bola brillante
      const enM = grupoRopa(g, J.munecaD, 0, 0, 0); enM.userData.vivo = true; u.arma = { mano: enM, funda: new THREE.Group() };
      pieza(enM, cil(0.018, 0.014, 1.5, 8), M(0x6b4a2a, { rugoso: 0.8 }), 0.0, -0.02, 0.0);
      pieza(enM, esfera(16), M(ac, { rugoso: 0.05, brillo: ac, brilloInt: 0.7 }), 0.0, 0.76, 0, 0.06);
      if (cab) {
        tapaPelo();
        const h = grupoRopa(g, J.cabeza, 0, 0.255, 0);
        pieza(h, cil(0.28, 0.28, 0.014, 28), M(azul, { tela: true }), 0, 0, 0);
        pieza(h, cono(0.16, 0.42, 20), M(azul, { tela: true }), -0.03, 0.2, 0, 1, 1, 1, 0, 0, 0.25);
        pieza(h, toro(0.155, 0.018, 24), M(ac), 0, 0.012, 0, 1, 1, 1, Math.PI / 2);
        for (let k = 0; k < 6; k++) pieza(h, esfera(6), M(0xffd23f, { brillo: 0x664400 }), Math.cos(k * 1.4) * 0.1, 0.06 + k * 0.05, Math.sin(k * 1.4) * 0.1, 0.012);
      }
      if (!conFoto) { const barba = M(0xf0f0f0, { rugoso: 1 }); R(u.craneo, cono(0.12, 0.32, 14), barba, 0.09, -0.2, 0, 1, 1, 1.15, Math.PI, 0, -0.12); }
      break;
    }
    // =========================================================
    case 'vaquero': {
      const cuadro = textura('cuadros' + hex(ac), (c, n) => { c.fillStyle = hex(new THREE.Color(ac).multiplyScalar(0.55)); c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(255,255,255,0.35)'; for (let k = 0; k < 4; k++) { c.fillRect(k * 32, 0, 10, n); c.fillRect(0, k * 32, n, 10); } c.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < 4; k++) c.fillRect(k * 32 + 20, 0, 4, n); }, [3, 3]);
      for (const k of ['camiseta', 'manga', 'antebrazo']) { m[k].map = cuadro; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); }
      pantalonLargo(0x34508c); col('zapatos', 0x5a3416); col('cint', 0x3a2412);
      R(J.pecho, geo('chalecoV', () => new THREE.LatheGeometry(crece(PECHO.slice(0, 6), 1.06).map(([r, y]) => new THREE.Vector2(r, y)), 20, Math.PI / 2 + 0.4, Math.PI * 2 - 0.8)), M(0x6b3e1e, { rugoso: 0.85 }), 0, 0, 0, EX, 1, EZ).material.side = THREE.DoubleSide;
      R(J.cadera, caja(0.03, 0.07, 0.1), M(0xd4af37, { metal: 0.85, rugoso: 0.25 }), 0.138, 0.065, 0);
      R(J.pecho, cono(0.09, 0.1, 3), M(ac, { tela: true }), 0.14, 0.28, 0, 1, 1, 1, Math.PI, 0, 0.3);
      R(J.pecho, toro(0.075, 0.02, 18), M(ac, { tela: true }), 0.0, 0.32, 0, 1, 1, 1, Math.PI / 2);
      botas(M(0x5a3416, { rugoso: 0.55 }), 0.22);
      ambos((s, L) => R(J['tobillo' + L], caja(0.05, 0.05, 0.08), M(0x3a2412), -0.07, -0.05, 0));   // tacones
      if (cab) {
        tapaPelo();
        const h = grupoRopa(g, J.cabeza, 0, 0.265, 0);
        const ala = new THREE.Mesh(geo('alaV', () => { const gg = new THREE.CylinderGeometry(0.33, 0.33, 0.012, 30); const p = gg.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k); p.setY(k, p.getY(k) + Math.pow(Math.abs(z) / 0.33, 3) * 0.08); } gg.computeVertexNormals(); return gg; }), M(0x8a5a2d, { rugoso: 0.8 }));
        h.add(ala);
        pieza(h, cil(0.15, 0.17, 0.15, 20), M(0x8a5a2d, { rugoso: 0.8 }), 0, 0.075, 0);
        pieza(h, toro(0.165, 0.014, 24), cueroOsc, 0, 0.02, 0, 1, 1, 1, Math.PI / 2);
      }
      break;
    }
    // =========================================================
    case 'gladiador': {
      const pielG = u.m.piel.color.getHex();
      col('camiseta', pielG); col('manga', pielG); col('pantalon', T(0x8a1a1a, tinte)); col('pantInf', pielG); col('zapatos', 0x6b4a2a); col('cint', 0x5a3a1e);
      // ¡más fuerte! hombros, brazos y piernas más grandes, y músculos marcados
      escalar(g, J.pecho, 1.12, 1.05, 1.18); escalar(g, J.cuello, 1 / 1.12, 1 / 1.05, 1 / 1.18);
      escalar(g, J.hombroI, 1.28, 1.03, 1.28); escalar(g, J.hombroD, 1.28, 1.03, 1.28);
      escalar(g, J.musloI, 1.15, 1, 1.15); escalar(g, J.musloD, 1.15, 1, 1.15);
      const pechoG = musculos(g, R, M, 1.3, pielG);
      // correas cruzadas
      for (const s of [-1, 1]) { const P2 = []; for (let k = 0; k <= 24; k++) { const f = k / 24, y = 0.275 - f * 0.27, a = s * (1.0 - f * 2.0), rr = (0.135 + Math.sin(Math.min(1, f * 1.7) * Math.PI / 2) * 0.108) * (1.02 + s * 0.02); P2.push(new THREE.Vector3(Math.cos(a) * rr * EX * 1.07, y, Math.sin(a) * rr * EZ * 1.0)); } R(J.pecho, geo('correaG' + s, () => tiraCuerpo(P2, 0.02, pechoG)), M(s > 0 ? 0x6b3d1c : 0x54300f, { rugoso: 0.75, doble: true })); }
      R(J.pecho, esfera(12), oro, 0.222, 0.13, 0, 0.012, 0.034, 0.034);
      // faldón de tiras de cuero
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; R(J.cadera, caja(0.012, 0.22, 0.06), k % 2 ? cuero : cueroOsc, Math.cos(a) * 0.15, -0.09, Math.sin(a) * 0.19, 1, 1, 1, 0, -a, 0); }
      R(J.cadera, toro(0.168, 0.035, 26), M(0x5a3a1e), 0, 0.065, 0, EX * 1.04, EZ * 1.02, 1, Math.PI / 2);
      // brazal de metal (brazo derecho) y muñequeras
      for (let k = 0; k < 5; k++) R(J.hombroD, cil(0.07, 0.068, 0.05, 14), plata, 0, -0.05 - k * 0.048, 0);
      ambos((s, L) => R(J['codo' + L], cil(0.05, 0.048, 0.08, 12), cuero, 0, -0.2, 0));
      // sandalias con tiras
      ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['rodilla' + L], toro(0.05, 0.008, 12), cuero, 0, -0.22 - k * 0.04, 0, 1, 1, 1, Math.PI / 2); });
      // ¡su espada! gladius de acero: en la mano, y envainada en la cadera cuando baila o hace gestos
      const espada = (gr) => {
        pieza(gr, geo('hojaG', () => { const sh = new THREE.Shape(); sh.moveTo(0.03, -0.034); sh.quadraticCurveTo(0.26, -0.024, 0.4, -0.036); sh.lineTo(0.56, 0); sh.lineTo(0.4, 0.036); sh.quadraticCurveTo(0.26, 0.024, 0.03, 0.034); return new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 }).translate(0, 0, -0.002); }), M(0xe3e9ef, { metal: 0.9, rugoso: 0.16 }), 0.035, 0, 0);
        pieza(gr, caja(0.36, 0.006, 0.016), M(0xaab4be, { metal: 0.9, rugoso: 0.3 }), 0.26, 0, 0);
        pieza(gr, caja(0.032, 0.115, 0.038), oro, 0.05, 0, 0); pieza(gr, cil(0.015, 0.015, 0.1, 10), M(0x6b3f1f, { rugoso: 0.7 }), -0.01, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2);
        for (let k = 0; k < 4; k++) pieza(gr, toro(0.0155, 0.003, 10), oro, -0.045 + k * 0.024, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0);
        pieza(gr, esfera(14), oro, -0.078, 0, 0, 0.028);
      };
      const enMano = grupoRopa(g, J.munecaD, 0.012, -0.06, -0.012); enMano.userData.vivo = true; enMano.rotation.z = -0.32; espada(enMano);
      const vaina = grupoRopa(g, J.cadera, 0.03, 0.02, -0.225); vaina.rotation.set(-0.1, 0, -1.95);
      pieza(vaina, caja(0.5, 0.075, 0.026), cueroOsc, 0.3, 0, 0); for (const x of [0.08, 0.3, 0.53]) pieza(vaina, caja(0.03, 0.082, 0.032), oro, x, 0, 0);
      const puno2 = new THREE.Group(); puno2.userData.vivo = true; vaina.add(puno2); espada(puno2); puno2.scale.set(0.96, 0.9, 0.8);
      // escudo rectangular (scutum): en el brazo izquierdo, o a la espalda cuando baila o hace gestos
      const scutum = (gr) => {
        pieza(gr, geo('scutum', () => new THREE.CylinderGeometry(0.5, 0.5, 0.6, 16, 1, true, -0.45, 0.9)), M(ac, { rugoso: 0.5, doble: true }), 0.24, 0, 0, 1, 1, 1, 0, -Math.PI / 2, 0).material.side = THREE.DoubleSide;
        pieza(gr, esfera(14), oro, -0.262, 0, 0, 0.035, 0.075, 0.075); for (const y of [-0.29, 0.29]) pieza(gr, geo('bordeEsc', () => new THREE.CylinderGeometry(0.506, 0.506, 0.022, 16, 1, true, -0.45, 0.9)), oro, 0.24, y, 0, 1, 1, 1, 0, -Math.PI / 2, 0).material.side = THREE.DoubleSide;
        for (const s of [-1, 1]) for (const v of [-1, 1]) pieza(gr, caja(0.01, 0.17, 0.022), oro, -0.248, v * 0.12, s * 0.085, 1, 1, 1, s * v * 0.65, 0, 0);
      };
      const escMano = grupoRopa(g, J.munecaI, 0, 0, 0); escMano.userData.vivo = true; escMano.rotation.z = -1.42; { const e = new THREE.Group(); escMano.add(e); e.rotation.y = Math.PI; e.position.set(-0.165, -0.02, -0.03); scutum(e); pieza(escMano, cil(0.012, 0.012, 0.13, 8), cueroOsc, 0.045, 0, 0); }
      const escEsp = grupoRopa(g, J.pecho, 0, 0.12, 0); escEsp.userData.vivo = true; scutum(escEsp);
      u.arma = { mano: conjunto(enMano, escMano), funda: conjunto(puno2, escEsp), izq: true };
      if (cab) {
        tapaPelo();
        const h = grupoRopa(g, J.cabeza, -0.008, Y0 + 0.05, 0); h.rotation.z = 0.08;
        pieza(h, cupula(0.18), oro, 0, 0, 0, 1, 1.05, 1);
        pieza(h, cil(0.2, 0.22, 0.03, 26), oro, -0.02, -0.01, 0); pieza(h, cil(0.1705, 0.178, 0.085, 26), oro, 0, 0.034, 0); pieza(h, toro(0.176, 0.008, 26), M(0xb98a1a, { metal: 0.85, rugoso: 0.3 }), 0, 0.012, 0, 1, 1, 1, Math.PI / 2); u.pelo.visible = false;
        for (let k = 0; k < 9; k++) pieza(h, caja(0.04, 0.1, 0.03), M(ac, { rugoso: 0.9 }), 0.13 - k * 0.035, 0.2 - Math.abs(k - 4) * 0.008, 0);
        ambos((s) => pieza(h, caja(0.06, 0.12, 0.012), oro, 0.08, -0.08, s * 0.17));
      }
      break;
    }
    // =========================================================
    case 'chef': {
      const blanco = 0xf8f8f8;
      col('camiseta', blanco); mangaLarga(blanco); col('cint', blanco);
      const cuad = textura('cuadrosChef', (c, n) => { c.fillStyle = '#f0f0f0'; c.fillRect(0, 0, n, n); c.fillStyle = '#1a1a1a'; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if ((a + b) % 2) c.fillRect(a * 16, b * 16, 16, 16); }, [2, 2]);
      for (const k of ['pantalon', 'pantInf']) { m[k].map = cuad; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); }
      col('zapatos', 0x1a1a1a);
      // doble fila de botones y pañuelo
      const boton = M(0x222222);
      for (let k = 0; k < 3; k++) for (const z of [-0.05, 0.05]) R(J.pecho, esfera(8), boton, 0.162, 0.04 + k * 0.07, z, 0.011);
      R(J.pecho, toro(0.075, 0.022, 18), M(ac, { tela: true }), 0.01, 0.315, 0, 1, 1, 1, Math.PI / 2);
      R(J.pecho, cono(0.05, 0.08, 3), M(ac, { tela: true }), 0.12, 0.27, 0, 1, 1, 1, Math.PI, 0, 0.3);
      // delantal
      R(J.cadera, caja(0.012, 0.42, 0.26), M(0xffffff, { tela: true }), 0.15, -0.15, 0, 1, 1, 1, 0, 0, 0.04);
      // sartén en la mano
      const enM = grupoRopa(g, J.munecaD, 0, 0, 0); enM.userData.vivo = true; u.arma = { mano: enM, funda: new THREE.Group() };
      pieza(enM, cil(0.012, 0.012, 0.18, 8), negroM, 0.0, -0.1, 0);
      pieza(enM, cil(0.11, 0.09, 0.03, 20), M(0x2a2a2a, { metal: 0.6, rugoso: 0.4 }), 0.0, -0.3, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      if (cab) {
        tapaPelo();
        const h = grupoRopa(g, J.cabeza, 0, 0.245, 0);
        pieza(h, cil(0.165, 0.165, 0.11, 22), M(0xffffff, { tela: true }), 0, 0.04, 0);
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; pieza(h, esfera(12), M(0xffffff, { tela: true }), Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1, 0.11); }
        pieza(h, esfera(12), M(0xffffff, { tela: true }), 0, 0.24, 0, 0.12);
      }
      break;
    }
    // =========================================================
    case 'esqueleto': {
      const negro = T(0x111111, tinte * 0.2), hueso = M(0xf2efe6, { rugoso: 0.6 }), brilla = M(0xf2efe6, { rugoso: 0.6, brillo: new THREE.Color(ac).multiplyScalar(0.18).getHex() });
      col('camiseta', negro); mangaLarga(negro); pantalonLargo(negro); col('zapatos', 0x111111); col('cint', 0x111111); guantes(0x111111);
      // costillas y esternón
      for (let k = 0; k < 5; k++) R(J.pecho, toro(0.17 - k * 0.004, 0.011, 18, Math.PI * 0.75), brilla, 0.0, 0.25 - k * 0.045, 0, EX * 1.08, 1, EZ * 1.04, Math.PI / 2, 0, Math.PI * 0.375 + Math.PI);
      R(J.pecho, caja(0.014, 0.24, 0.035), brilla, 0.168, 0.15, 0);
      for (let k = 0; k < 6; k++) R(J.torso, esfera(8), hueso, 0.14, 0.0 + k * 0.045, 0, 0.012, 0.016, 0.024);   // columna (por delante, de broma)
      R(J.cadera, toro(0.11, 0.022, 16, Math.PI), brilla, 0.12, -0.02, 0, 1, 1, 1.4, 0, Math.PI / 2, Math.PI);
      ambos((s, L) => {
        R(J['hombro' + L], cil(0.012, 0.012, 0.26, 6), hueso, 0.062, -0.14, 0);
        R(J['codo' + L], cil(0.01, 0.01, 0.22, 6), hueso, 0.047, -0.12, 0);
        R(J['muslo' + L], cil(0.015, 0.015, 0.36, 6), hueso, 0.09, -0.19, 0);
        R(J['rodilla' + L], esfera(8), hueso, 0.066, 0, 0, 0.025);
        R(J['rodilla' + L], cil(0.013, 0.013, 0.34, 6), hueso, 0.063, -0.19, 0);
        for (let k = 0; k < 3; k++) R(J['muneca' + L], cil(0.005, 0.005, 0.06, 4), hueso, 0.02, -0.1, (k - 1) * 0.012);
      });
      if (!conFoto && cab) {
        // calavera: cara de hueso con cuencas negras
        u.m.piel.color.setHex(0xefeadd);
        u.cara.visible = false; u.pelo.visible = false;
        ambos((s) => R(u.craneo, esfera(12), M(0x050505), 0.128, 0.03, s * 0.052, 0.022, 0.03, 0.03));
        R(u.craneo, cono(0.018, 0.03, 3), M(0x050505), 0.15, -0.015, 0, 1, 1, 1, Math.PI, 0, 0);
        for (let k = 0; k < 6; k++) R(u.craneo, caja(0.01, 0.022, 0.012), M(0x050505), 0.15, -0.07, -0.045 + k * 0.018);
      }
      break;
    }
    // =========================================================
    case 'dinosaurio': {
      const verde = T(0x4caf50, tinte * 0.55), tripa = M(new THREE.Color(verde).lerp(new THREE.Color(0xfff3b0), 0.6).getHex(), { tela: true }), vM = M(verde, { tela: true, rugoso: 0.9 });
      col('camiseta', verde); mangaLarga(verde); pantalonLargo(verde); col('zapatos', verde); guantes(verde); col('cint', verde);
      funda(J.pecho, 'dinoP', PECHO.slice(0, 7), 1.1, vM);
      funda(J.torso, 'dinoT', TRIPA, 1.12, vM);
      R(J.torso, esfera(14), tripa, 0.1, 0.12, 0, 0.07, 0.17, 0.13);
      R(J.pecho, esfera(14), tripa, 0.12, 0.1, 0, 0.07, 0.14, 0.14);
      // pinchos en la espalda
      for (let k = 0; k < 4; k++) R(J.pecho, cono(0.05, 0.1, 4), M(T(0xffb300, tinte * 0.3), { rugoso: 0.6 }), -0.17, 0.0 + k * 0.08, 0, 1, 1, 0.5, 0, 0, Math.PI / 2 + 0.2);
      for (let k = 0; k < 3; k++) R(J.torso, cono(0.045, 0.09, 4), M(T(0xffb300, tinte * 0.3), { rugoso: 0.6 }), -0.155, 0.04 + k * 0.08, 0, 1, 1, 0.5, 0, 0, Math.PI / 2 + 0.2);
      // cola (se menea)
      u.cola = [];
      let padre = grupoRopa(g, J.cadera, -0.16, -0.02, 0); padre.userData.vivo = true;
      for (let k = 0; k < 5; k++) {
        const r = 0.11 - k * 0.019;
        const seg = new THREE.Group(); seg.position.set(k ? -0.13 : 0, k ? -0.01 : 0, 0); padre.add(seg);
        pieza(seg, esfera(12), vM, -0.07, 0, 0, 0.09, r, r * 1.05);
        pieza(seg, cono(0.035, 0.06, 4), M(T(0xffb300, tinte * 0.3)), -0.07, r * 0.95, 0, 1, 1, 0.5);
        u.cola.push(seg); padre = seg;
      }
      // capucha con cabeza de dino
      if (cab) {
        const h = grupoRopa(g, J.cabeza, 0, 0.15, 0); h.scale.set(0.97, 1.07, 0.93);
        pieza(h, geo('capuchaD', () => new THREE.SphereGeometry(0.175, 24, 14, 0, Math.PI * 2, 0, 1.62)), vM, -0.004, 0.004, 0, 1, 1, 1, 0, 0, 0.5);     // echada hacia atrás: que se vean los ojos
        pieza(h, esfera(16), vM, 0.13, 0.13, 0, 0.13, 0.07, 0.12);     // hocico de arriba
        for (let k = 0; k < 7; k++) pieza(h, cono(0.012, 0.03, 4), M(0xffffff), 0.13 + Math.cos((k - 3) * 0.35) * 0.1, 0.07, Math.sin((k - 3) * 0.35) * 0.1, 1, 1, 1, Math.PI, 0, 0);
        ambos((s) => { pieza(h, esfera(12), M(0xffffff, { rugoso: 0.2 }), 0.12, 0.2, s * 0.06, 0.03); pieza(h, esfera(8), M(0x111111), 0.145, 0.2, s * 0.062, 0.014); });
        u.pelo.visible = false;
      }
      break;
    }
    // =========================================================
    case 'gigante': {
      // un forzudo verde enorme (personaje propio del juego)
      const verde = 0x5fae3c;
      for (const k of ['piel', 'manos', 'antebrazo']) col(k, verde);
      col('camiseta', verde); col('manga', verde);
      col('pantalon', T(0x5a2d82, tinte * 0.6)); col('pantInf', verde); col('zapatos', verde); col('cint', T(0x5a2d82, tinte * 0.6));
      escalar(g, J.pecho, 1.18, 1.08, 1.22); escalar(g, J.hombroI, 1.35, 1.05, 1.35); escalar(g, J.hombroD, 1.35, 1.05, 1.35);
      escalar(g, J.cuello, 1 / 1.18, 1 / 1.08, 1 / 1.22);
      escalar(g, J.munecaI, 1.3); escalar(g, J.munecaD, 1.3);
      escalar(g, J.musloI, 1.2, 1, 1.2); escalar(g, J.musloD, 1.2, 1, 1.2);
      // pantalón roto (flecos)
      ambos((s, L) => { for (let k = 0; k < 5; k++) R(J['muslo' + L], cono(0.025, 0.07, 3), M(T(0x5a2d82, tinte * 0.6), { tela: true }), Math.cos(k * 1.26) * 0.075, -0.4, Math.sin(k * 1.26) * 0.075, 1, 1, 1, Math.PI, 0, 0); });
      // músculos esculpidos (más exagerados que el gladiador)
      musculos(g, R, M, 1.75, verde);
      if (!conFoto) { col('pelo', 0x151515); for (const c of u.cejas) c.scale.set(1.3, 2, 1.2); }
      break;
    }
    // =========================================================
    case 'superheroe': {
      const trajeC = T(0x1d4ed8, tinte), contra = 0xffd23f;
      col('camiseta', trajeC); mangaLarga(trajeC); pantalonLargo(trajeC); col('zapatos', ac); col('cint', contra); guantes(new THREE.Color(ac).multiplyScalar(0.8).getHex());
      capa(M(new THREE.Color(ac).multiplyScalar(0.85).getHex(), { tela: true }), 1.05);
      R(J.pecho, cil(0.07, 0.07, 0.01, 24), M(contra), 0.165, 0.15, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      const rayo = geo('rayoS', () => { const sh = new THREE.Shape(); [[0.05, 0.0], [-0.01, 0.0], [0.02, -0.05], [-0.05, 0.0], [0.01, 0.0], [-0.02, 0.05]].forEach(([y, z], k) => sh[k ? 'lineTo' : 'moveTo'](z, y)); return new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false }); });
      R(J.pecho, rayo, M(ac, { brillo: new THREE.Color(ac).multiplyScalar(0.25).getHex() }), 0.17, 0.15, 0, 1.2, 1.2, 1.2, 0, Math.PI / 2, 0);
      botas(M(ac, { rugoso: 0.4 }), 0.2);
      if (cab) {
        // antifaz: dos aros alrededor de los ojos (los ojos se ven) y la cinta por detrás
        const masc = M(new THREE.Color(ac).multiplyScalar(0.55).getHex(), { rugoso: 0.4 });
        ambos((s) => R(u.craneo, toro(0.028, 0.011, 18), masc, 0.142, 0.032, s * 0.054, 1, 0.85, 1, 0, Math.PI / 2, 0));
        R(u.craneo, caja(0.012, 0.018, 0.03), masc, 0.152, 0.036, 0);
        R(u.craneo, toro(0.157, 0.012, 30, Math.PI * 1.3), masc, -0.003, 0.035, 0, 1, 1, 1, Math.PI / 2, 0, Math.PI * 0.35);
      }
      break;
    }
    // =========================================================
    case 'fantasma': {
      // una sábana blanca que lo tapa todo (si tiene foto, se le ve la cara por un agujero)
      const sab = M(0xf7f7fb, { tela: true, rugoso: 0.95, doble: true }), sabMat = 0xf7f7fb;
      col('camiseta', sabMat); mangaLarga(sabMat); pantalonLargo(sabMat); col('zapatos', sabMat); col('cint', sabMat); guantes(sabMat);
      R(J.cadera, torno('sabana', [[0.2, 0.1], [0.24, -0.15], [0.3, -0.5], [0.36, -0.82]], 26), sab, 0, 0, 0, EX * 1.1, 1, EZ);
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; R(J.cadera, esfera(8), sab, Math.cos(a) * 0.3, -0.83, Math.sin(a) * 0.4, 0.07, 0.04, 0.07); }   // bordes ondulados
      funda(J.pecho, 'sabP', PECHO, 1.12, sab);
      funda(J.torso, 'sabT', TRIPA, 1.25, sab);
      ambos((s, L) => { R(J['hombro' + L], cil(0.08, 0.1, 0.3, 14, true), sab, 0, -0.15, 0); R(J['codo' + L], cil(0.08, 0.11, 0.22, 14, true), sab, 0, -0.11, 0); });
      u.peloArriba.visible = false; u.pelo.visible = false;
      const capu = M(0xf7f7fb, { tela: true, rugoso: 0.95 });
      if (conFoto) {
        R(u.craneo, geo('capuF', () => new THREE.SphereGeometry(0.175, 26, 18, 0, Math.PI * 2, 0, Math.PI)), capu, -0.012, 0.01, 0, 1, 1.03, 1);
        const hueco = R(u.craneo, toro(0.11, 0.02, 28), capu, 0.12, -0.02, 0, 1, 1.25, 1, 0, Math.PI / 2, 0);
        void hueco;
        u.decal.position.x = 0.03; u.decal.scale.setScalar(1.05);
      } else {
        R(u.craneo, geo('capuF2', () => new THREE.SphereGeometry(0.18, 26, 18)), capu, 0, 0.0, 0, 1, 1.05, 1.0);
        u.cara.visible = false;
        ambos((s) => R(u.craneo, esfera(12), negroM, 0.16, 0.04, s * 0.055, 0.02, 0.035, 0.022));
        R(u.craneo, esfera(12), negroM, 0.168, -0.06, 0, 0.012, 0.025, 0.02);
      }
      break;
    }
    // =========================================================
    case 'futbolista': {
      // camiseta del equipo con su dorsal, pantalón corto, medias y botas de tacos
      const camis = ac, num = 1 + (u.semilla % 11);
      col('camiseta', camis); col('manga', camis); col('pantalon', 0xf4f4f4); col('pantInf', camis); col('zapatos', 0x111111); col('cint', 0xf4f4f4);
      const tex = textura('dorsal' + num + hex(camis), (c, n) => { c.clearRect(0, 0, n, n); c.font = 'bold 92px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 8; c.strokeStyle = '#1b1b2f'; c.strokeText(String(num), 64, 70); c.fillStyle = '#ffffff'; c.fillText(String(num), 64, 70); });
      const dorsal = R(J.pecho, geo('dorsalP', () => new THREE.PlaneGeometry(0.2, 0.2)), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), -0.165, 0.13, 0, 1, 1, 1, 0, -Math.PI / 2, 0);
      dorsal.userData.noFusionar = true;
      R(J.pecho, cil(0.035, 0.035, 0.008, 6), M(0xffd23f, { metal: 0.4 }), 0.162, 0.2, -0.08, 1, 1, 1, 0, 0, Math.PI / 2);      // escudo
      R(J.pecho, toro(0.072, 0.014, 18), M(0xffffff, { tela: true }), 0.012, 0.318, 0, 1, 1, 1, Math.PI / 2, 0, 0.25);
      ambos((s, L) => {
        R(J['hombro' + L], cil(0.066, 0.066, 0.025, 14), M(0xffffff, { tela: true }), 0, -0.13, 0);
        R(J['muslo' + L], cil(0.1, 0.098, 0.2, 14), M(0xf4f4f4, { tela: true }), 0, -0.1, 0);
        R(J['rodilla' + L], cil(0.068, 0.062, 0.03, 12), M(0xffffff, { tela: true }), 0, -0.04, 0);
        R(J['rodilla' + L], cil(0.07, 0.06, 0.15, 12), M(0x222222, { rugoso: 0.4 }), 0.012, -0.15, 0, 1, 1, 0.8);   // espinilleras
        for (let k = 0; k < 3; k++) R(J['tobillo' + L], cil(0.012, 0.008, 0.02, 6), M(0x777777, { metal: 0.6 }), -0.02 + k * 0.06, -0.085, 0);   // tacos
      });
      R(J.munecaD, cil(0.048, 0.048, 0.04, 12), M(ac), 0, 0.01, 0);   // muñequera
      break;
    }
    // =========================================================
    case 'playa1': case 'playa2': ponerReal(g, id); break;
    // =========================================================
    case 'hombrelobo': {
      const pelaje = 0x6b5a4a, pelajeM = M(pelaje, { rugoso: 1, tela: true });
      for (const k of ['manos', 'antebrazo', 'pantInf']) col(k, pelaje);
      col('zapatos', pelaje);
      for (const k of ['camiseta', 'manga']) col(k, pelaje);
      col('pantalon', 0x34508c); col('cint', 0x2a1d14);
      // pecho ancho y musculoso cubierto de pelo
      escalar(g, J.pecho, 1.1, 1.03, 1.14); escalar(g, J.cuello, 1 / 1.1, 1 / 1.03, 1 / 1.14); escalar(g, J.hombroI, 1.16, 1, 1.16); escalar(g, J.hombroD, 1.16, 1, 1.16);
      musculos(g, R, M, 1.25, pelaje);
      const claro = M(0x9a8671, { rugoso: 1, tela: true }), oscP = M(0x4c3f33, { rugoso: 1, tela: true });
      const mech = geo('mechonLobo', () => { const q = new THREE.LatheGeometry([[0.0005, -0.018], [0.013, 0.0], [0.0165, 0.016], [0.011, 0.044], [0.0005, 0.082]].map(([r, y]) => new THREE.Vector2(r, y)), 6); const P = q.attributes.position; for (let k = 0; k < P.count; k++) { const y = Math.max(0, P.getY(k)); P.setX(k, P.getX(k) + y * y * 2.2); } q.computeVertexNormals(); return q; });
      // mechones en filas (como tejas): más claros en el centro del pecho y la tripa
      const peloEn = (jt, y, a, r, m2, e = 1, incl = 0.1) => { const x = Math.cos(a) * r * EX, z = Math.sin(a) * r * EZ; const o = R(jt, mech, m2, x, y, z, e * 0.55, e * 1.25, e * 1.45, 0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.set(0, -a, Math.PI + incl); o.updateMatrix(); return o; };
      const rP = (y) => { for (let k = 0; k < PECHO.length - 1; k++) if (y <= PECHO[k + 1][1]) { const f = (y - PECHO[k][1]) / (PECHO[k + 1][1] - PECHO[k][1]); return PECHO[k][0] + (PECHO[k + 1][0] - PECHO[k][0]) * f; } return 0.1; };
      const fil = cal === 'alta' ? 9 : 3;
      for (let f = 0; f < fil; f++) { const y = 0.285 - f * (0.24 / (fil - 1)), n = cal === 'alta' ? 12 - (f >> 1) : 4, an = 0.8 - f * 0.045; for (let k = 0; k < n; k++) { const a = ((k + (f % 2) * 0.5) / (n - 0.5) - 0.5) * 2 * an; peloEn(J.pecho, y, a, rP(Math.max(-0.02, y - 0.02)) * 1.06 + 0.008, Math.abs(a) < 0.3 ? claro : (k * 7 + f * 3) % 4 ? pelajeM : oscP, 0.95 + ((k * 5 + f * 3) % 4) * 0.09, 0.06 + ((k * 3 + f) % 3) * 0.05); } }
      for (let f = 0; f < fil - 1; f++) { const y = 0.24 - f * (0.2 / Math.max(1, fil - 2)); for (let k = 0; k < 4; k++) { const a = ((k + (f % 2) * 0.5) / 3.5 - 0.5) * 0.75; peloEn(J.torso, y, a, 0.168, Math.abs(a) < 0.22 ? claro : pelajeM, 0.95); } }
      // melena alrededor del cuello y de los hombros
      for (let k = 0; k < (cal === 'alta' ? 22 : 11); k++) { const a = k / (cal === 'alta' ? 22 : 11) * Math.PI * 2; const o = R(J.pecho, mech, k % 3 ? pelajeM : oscP, Math.cos(a) * 0.1, 0.33, Math.sin(a) * 0.13, 0.9, 1.9, 2.0, 0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.set(0, -a, Math.PI + 0.62); o.updateMatrix(); }
      ambos((s, L) => { for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; const o = R(J['hombro' + L], mech, k % 2 ? pelajeM : oscP, Math.cos(a) * 0.055, 0.02, Math.sin(a) * 0.055, 0.8, 1.5, 1.6, 0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.set(0, -a, Math.PI + 0.25); o.updateMatrix(); } for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const o = R(J['codo' + L], mech, k % 2 ? pelajeM : oscP, Math.cos(a) * 0.044, -0.1, Math.sin(a) * 0.044, 0.7, 1.7, 1.5, 0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.set(0, -a, Math.PI + 0.16); o.updateMatrix(); } });
      // camisa de cuadros hecha jirones, abierta de par en par
      const cuadros = textura('cuadrosLobo' + hex(ac), (c, n) => { c.fillStyle = hex(new THREE.Color(ac).multiplyScalar(0.75)); c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(0,0,0,0.42)'; c.fillRect(0, 0, n * 0.45, n); c.fillRect(0, 0, n, n * 0.45); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(n * 0.7, 0, n * 0.06, n); c.fillRect(0, n * 0.7, n, n * 0.06); }, [9, 4]);
      const cam = hacerMaterial(cal, 0xffffff, { map: cuadros, tela: true, doble: true });
      const jiron = (clave, pts, ab) => geo('jir' + clave, () => { const q = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), S(34), Math.PI / 2 + ab, Math.PI * 2 - ab * 2); const P = q.attributes.position; const n = pts.length; for (let k = 0; k < P.count; k++) if (k % n === 0) P.setY(k, P.getY(k) + ((k / n) % 2 ? 0.05 : -0.035) + Math.sin(k * 3.7) * 0.015); q.computeVertexNormals(); return q; });
      R(J.pecho, jiron('P', crece(PECHO.slice(0, 6), 1.13, 0.006), 0.82), cam, 0, 0, 0, EX, 1, EZ);
      R(J.torso, jiron('T', crece(TRIPA, 1.13, 0.006), 0.86), cam, 0, 0, 0, EX, 1, EZ);
      ambos((s, L) => R(J['hombro' + L], geo('mangaJ', () => { const q = new THREE.CylinderGeometry(0.075, 0.084, 0.15, S(18), 1, true); const P = q.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) < 0) P.setY(k, P.getY(k) + (k % 2 ? 0.045 : -0.02)); q.computeVertexNormals(); return q; }), cam, 0, -0.065, 0));
      ambos((s, L) => { for (let k = 0; k < 5; k++) R(J['muslo' + L], cono(0.025, 0.07, 3), M(0x34508c), Math.cos(k * 1.26) * 0.075, -0.33, Math.sin(k * 1.26) * 0.075, 1, 1, 1, Math.PI, 0, 0); });
      ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['muneca' + L], cono(0.008, 0.03, 5), M(0xeeeeee, { rugoso: 0.3 }), 0.0 + (k - 1.5) * 0.002, -0.13, (k - 1.5) * 0.014, 1, 1, 1, Math.PI, 0, 0); });   // garras
      // cola
      u.cola = [];
      let padre = grupoRopa(g, J.cadera, -0.15, -0.02, 0); padre.userData.vivo = true;
      for (let k = 0; k < 4; k++) { const seg = new THREE.Group(); seg.position.set(k ? -0.09 : 0, k ? -0.02 : 0, 0); padre.add(seg); pieza(seg, esfera(10), pelajeM, -0.05, 0, 0, 0.07, 0.05 - k * 0.006, 0.05 - k * 0.006); u.cola.push(seg); padre = seg; }
      if (cab) {
        tapaPelo(); u.pelo.visible = false;
        const cab2 = grupoRopa(g, J.cabeza, 0, 0.15, 0); cab2.scale.set(0.97, 1, 0.93);
        if (!conFoto) col('piel', pelaje);
        pieza(cab2, conFoto ? geo('capuchaL', () => capuchaAbierta(0.92, 0.13, 0.102)) : geo('loboCasco', () => new THREE.SphereGeometry(0.18, 24, 16)), conFoto ? M(pelaje, { rugoso: 1, tela: true, doble: true }) : pelajeM, -0.006, 0.0, 0, conFoto ? 1.075 : 1, 1.07, conFoto ? 1.04 : 0.94);
        const NM = cal === 'alta' ? 60 : 24, por = NM / 4; for (let k = 0; k < NM; k++) { const fl = (k / por) | 0, a = 0.98 + ((k % por) + (fl % 2) * 0.5) / por * (Math.PI * 2 - 1.96), y = 0.1 - fl * 0.062, rr = Math.sqrt(Math.max(0.004, 0.176 ** 2 - y * y)) * (conFoto ? 1.03 : 0.98); const o = pieza(cab2, mech, k % 3 ? pelajeM : oscP, Math.cos(a) * rr, y, Math.sin(a) * rr, 0.9, 1.35, 1.5); o.rotation.order = 'YXZ'; o.rotation.set(0, -a, Math.PI + 0.12 + fl * 0.03); }
        ambos((s) => { pieza(cab2, cono(0.05, 0.12, 6), pelajeM, -0.02, 0.2, s * 0.09, 1, 1, 0.6, s * 0.3, 0, 0); pieza(cab2, cono(0.03, 0.07, 6), M(0xc79a8a), -0.01, 0.195, s * 0.09, 1, 1, 0.4, s * 0.3, 0, 0); });
        ambos((s) => pieza(cab2, esfera(12), pelajeM, 0.03, -0.06, s * 0.14, 0.06, 0.09, 0.04));   // patillas peludas
        if (!conFoto) {
          u.cara.visible = false;
          pieza(cab2, esfera(16), pelajeM, 0.0, -0.02, 0, 0.165, 0.16, 0.16);
          pieza(cab2, geo('hocico', () => new THREE.CylinderGeometry(0.05, 0.08, 0.14, 12)), pelajeM, 0.17, -0.05, 0, 1, 1, 1, 0, 0, -Math.PI / 2 + 0.1);
          pieza(cab2, esfera(10), negroM, 0.245, -0.04, 0, 0.022);
          ambos((s) => { pieza(cab2, esfera(10), M(0xffd23f, { brillo: 0x664400 }), 0.14, 0.04, s * 0.06, 0.02); pieza(cab2, cono(0.008, 0.03, 5), M(0xffffff), 0.215, -0.1, s * 0.03, 1, 1, 1, Math.PI, 0, 0); });
        } else {
          ambos((s) => pieza(cab2, cono(0.006, 0.022, 5), M(0xffffff), 0.162, -0.09, s * 0.022, 1, 1, 1, Math.PI, 0, 0));   // colmillos
        }
      }
      break;
    }
    // =========================================================
    case 'payaso': {
      const lunares = textura('lunares' + hex(ac), (c, n) => { c.fillStyle = hex(ac); c.fillRect(0, 0, n, n); const cols = ['#ffd23f', '#ffffff', '#3ec1ff', '#7ae582']; for (let k = 0; k < 9; k++) { c.fillStyle = cols[k % 4]; c.beginPath(); c.arc((k % 3) * 43 + 21, Math.floor(k / 3) * 43 + 21, 12, 0, 7); c.fill(); } }, [3, 3]);
      for (const k of ['camiseta', 'manga', 'antebrazo', 'pantalon', 'pantInf']) { m[k].map = lunares; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); }
      col('zapatos', 0xe63946); col('cint', 0xffd23f); guantes(0xffffff);
      // zapatones, gorguera y pompones
      ambos((s, L) => R(J['tobillo' + L], esfera(14), M(0xe63946, { rugoso: 0.3 }), 0.12, -0.02, 0, 0.2, 0.07, 0.1));
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; R(J.pecho, esfera(8), M(0xffffff, { tela: true }), Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.15, 0.045, 0.025, 0.045); }
      for (let k = 0; k < 3; k++) R(J.pecho, esfera(10), M(['#ffd23f', '#3ec1ff', '#7ae582'][k], { rugoso: 0.9 }), 0.165, 0.2 - k * 0.07, 0, 0.022);
      ambos((s, L) => R(J['codo' + L], toro(0.05, 0.02, 14), M(0xffffff, { tela: true }), 0, -0.24, 0, 1, 1, 1, Math.PI / 2));
      R(u.craneo, esfera(14), M(0xe01818, { rugoso: 0.2 }), 0.172, -0.012, 0, 0.034);   // nariz roja
      if (!conFoto) {
        u.m.piel.color.setHex(0xfafafa);
        R(u.craneo, toro(0.035, 0.009, 16, Math.PI), M(0xe01818), 0.15, -0.07, 0, 1.3, 1, 1, 0, Math.PI / 2, Math.PI);
        ambos((s) => R(u.craneo, esfera(10), M(0x3ec1ff), 0.145, 0.06, s * 0.055, 0.004, 0.025, 0.012));
      }
      if (cab) {
        // peluca de arco iris
        u.pelo.visible = false;
        const cols = [0xe63946, 0xff9f1c, 0xffd23f, 0x7ae582, 0x3ec1ff, 0xb388ff];
        for (let k = 0; k < 30; k++) {
          const a = k * 2.399, b = 0.25 + (k / 30) * 1.4;
          const x = Math.cos(a) * Math.sin(b), y = Math.cos(b), z = Math.sin(a) * Math.sin(b);
          if (x > 0.3 && y < 0.7) continue;
          R(u.craneo, esfera(8), M(cols[k % 6], { rugoso: 1 }), x * 0.19, y * 0.19 + 0.02, z * 0.2, 0.055);
        }
      }
      break;
    }
    // =========================================================
    case 'robot': {
      const metalC = T(0xb8c0c8, tinte * 0.35), metalM = M(metalC, { metal: 0.85, rugoso: 0.3 }), led = M(ac, { brillo: ac, brilloInt: 1.2 });
      for (const k of ['camiseta', 'manga', 'antebrazo', 'pantalon', 'pantInf', 'manos', 'zapatos', 'cint']) col(k, metalC);
      for (const k of ['camiseta', 'manga', 'antebrazo', 'pantalon', 'pantInf']) { m[k].metalness = 0.8; m[k].roughness = 0.35; }
      R(J.pecho, caja(0.06, 0.2, 0.26), metalM, 0.155, 0.14, 0);
      for (let k = 0; k < 3; k++) R(J.pecho, esfera(6), led, 0.19, 0.19 - k * 0.05, -0.07, 0.014);
      R(J.pecho, caja(0.01, 0.05, 0.1), M(0x111111), 0.187, 0.12, 0.04);
      ambos((s, L) => { for (let k = 0; k < 3; k++) { R(J['hombro' + L], toro(0.064, 0.008, 14), M(0x555555, { metal: 0.8 }), 0, -0.06 - k * 0.07, 0, 1, 1, 1, Math.PI / 2); R(J['rodilla' + L], toro(0.064, 0.008, 14), M(0x555555, { metal: 0.8 }), 0, -0.08 - k * 0.09, 0, 1, 1, 1, Math.PI / 2); } });
      R(J.pecho, caja(0.12, 0.3, 0.26), metalM, -0.19, 0.12, 0);
      if (cab) {
        tapaPelo(); u.pelo.visible = false;
        const cabR = grupoRopa(g, J.cabeza, 0, 0.15, 0);
        if (conFoto) {
          // casco con la cara a la vista (marco de la "pantalla")
          pieza(cabR, geo('roboCasco', () => new THREE.SphereGeometry(0.185, 24, 16, 0, Math.PI * 2, 0, 1.2)), metalM, -0.01, 0.0, 0);
          pieza(cabR, toro(0.125, 0.016, 24), metalM, 0.14, -0.01, 0, 1, 1.2, 1, 0, Math.PI / 2, 0);
        } else {
          u.cara.visible = false;
          pieza(cabR, caja(0.3, 0.3, 0.3), metalM, 0, 0.0, 0);
          pieza(cabR, caja(0.02, 0.07, 0.22), M(0x0a0a14, { rugoso: 0.1 }), 0.15, 0.03, 0);
          ambos((s) => pieza(cabR, esfera(10), led, 0.16, 0.03, s * 0.06, 0.02));
          pieza(cabR, caja(0.012, 0.02, 0.12), led, 0.152, -0.07, 0);
          ambos((s) => pieza(cabR, cil(0.03, 0.03, 0.04, 12), M(0x555555, { metal: 0.8 }), 0, 0, s * 0.165, 1, 1, 1, Math.PI / 2, 0, 0));
        }
        pieza(cabR, cil(0.006, 0.006, 0.14, 6), M(0x555555, { metal: 0.8 }), 0, 0.22, 0);
        pieza(cabR, esfera(10), led, 0, 0.3, 0, 0.022);
      }
      break;
    }
    // =========================================================
    case 'zombi': {
      // piel verdosa con venas, ojos de zombi, ropa hecha jirones (con el color de cada uno), vendas y el cerebro asomando
      const pielZ = 0x86ab6c, osP = 0x5d7f4b, ropaC = T(0x6b6b5a, tinte * 0.75), pantC = 0x3a3a48, pz = M(pielZ, { rugoso: 0.75 }), oscura = M(osP, { rugoso: 0.9 }), tela = M(ropaC, { tela: true, rugoso: 0.95, doble: true }), telaO = M(new THREE.Color(ropaC).multiplyScalar(0.62).getHex(), { tela: true, doble: true }), pant = M(pantC, { tela: true, doble: true }), baba = M(0xb8f04a, { brillo: 0x4a7a10, rugoso: 0.2 });
      for (const k of ['piel', 'manos', 'antebrazo', 'pantInf']) col(k, pielZ);
      col('camiseta', ropaC); col('manga', ropaC); col('pantalon', pantC); col('zapatos', 0x3a2a1a); col('cint', 0x2a1d12);
      // camiseta y mangas acaban en jirones de distinto largo
      const jiron = (clave, r1, r2, y0, l0, l1, n, sem) => geo('jir' + clave, () => { const P = [], ix = []; let z = sem; const az = () => ((z = (z * 9301 + 49297) % 233280) / 233280); for (let k = 0; k < n; k++) { const a0 = k / n * 6.2832, a1 = (k + 1) / n * 6.2832, l = l0 + az() * (l1 - l0), am = (a0 + a1) / 2 + (az() - 0.5) * 0.12, b = P.length / 3; for (const [a, r, y] of [[a0, r1, y0], [a1, r1, y0], [am + 0.07, r2, y0 - l * 0.7], [am, r2 * 1.03, y0 - l], [am - 0.06, r2, y0 - l * 0.62]]) P.push(Math.cos(a) * r, y, Math.sin(a) * r); ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 3, b + 4); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); q.setIndex(ix); q.computeVertexNormals(); return q; });
      R(J.cadera, jiron('cam', 0.162, 0.185, 0.1, 0.12, 0.26, 13, 11), tela, 0, 0, 0, EX * 1.04, 1, EZ * 1.02);
      R(J.hombroI, jiron('ma', 0.056, 0.064, -0.24, 0.05, 0.13, 7, 5), tela);
      // la manga derecha se la han arrancado: brazo al aire con vendas
      R(J.hombroD, torno('brazoZ', crece(BRAZO, 1.09), 12), pz); R(J.hombroD, jiron('mb', 0.074, 0.082, 0.012, 0.06, 0.11, 7, 9), tela); for (const [y, r] of [[-0.05, 0.004], [-0.085, 0.006], [-0.12, 0.003]]) R(J.codoD, cil(0.054, 0.052, 0.03, 14), M(0xe9e2cc, { tela: true }), 0, y, 0, 1, 1, 1, r * 20, 0, 0.12); R(J.codoD, caja(0.012, 0.09, 0.022), M(0xe9e2cc, { tela: true }), 0.045, -0.17, 0.02, 1, 1, 1, 0.2, 0, 0.2);
      // pantalón roto por la rodilla
      R(J.rodillaI, cil(0.075, 0.068, 0.27, 14), pant, 0, -0.125, 0); R(J.rodillaI, jiron('pi', 0.068, 0.078, -0.25, 0.04, 0.12, 6, 21), pant); R(J.rodillaD, jiron('pd', 0.07, 0.082, 0.03, 0.06, 0.13, 7, 33), pant); R(J.rodillaD, esfera(10), oscura, 0.052, -0.02, 0.01, 0.014, 0.03, 0.03);
      // manchas y rasgones: baba en la pechera, costillas asomando por un roto
      R(J.pecho, esfera(12), pz, 0.148, 0.05, -0.075, 0.022, 0.052, 0.046, 0.3, 0, 0); for (let k = 0; k < 3; k++) R(J.pecho, cil(0.006, 0.006, 0.066, 6), M(0xece6cf), 0.17, 0.075 - k * 0.024, -0.075, 1, 1, 1, Math.PI / 2 + 0.25, 0, 0); for (const [y, z, r] of [[0.21, 0.03, 0.022], [0.17, 0.045, 0.014], [0.135, 0.028, 0.009]]) R(J.pecho, esfera(8), baba, 0.166, y, z, 0.008, r, r * 0.8);
      ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['muneca' + L], cono(0.007, 0.026, 6), M(0x2a3320), 0.006, -0.155, -0.027 + k * 0.018, 1, 1, 1, Math.PI, 0, 0); });
      // la cara (también si es una foto): verdosa, ojeras, ojos lechosos con la pupila pequeña, cicatriz con puntos
      if (u.decal) u.decal.material.color.setHex(0x8fcf72);
      const ojera = M(0x27331c, { rugoso: 1, transp: true, opacidad: 0.72 }), ojo = M(0xf3f6c8, { brillo: 0x7d8440, rugoso: 0.25 }), pup = M(0x7a0f0f, { brillo: 0x300000 });
      if (!conFoto) for (const o of [u.parpados, u.cejas].flat()) if (o) o.scale.multiplyScalar(1);
      ambos((s) => { R(u.craneo, esfera(14), ojera, 0.13, 0.026, s * 0.055, 0.034, 0.041, 0.037); R(u.craneo, esfera(14), ojo, 0.143, 0.029, s * 0.055, 0.026, s > 0 ? 0.028 : 0.023, 0.026); R(u.craneo, esfera(8), pup, 0.1665, 0.028 + s * 0.004, s * 0.053, 0.005, 0.0075, 0.0075); });
      const cic = M(0x5a1a24, { rugoso: 0.8 }); R(u.craneo, caja(0.007, 0.075, 0.008), cic, 0.143, 0.085, -0.062, 1, 1, 1, 0.55, 0, 0.18); for (let k = 0; k < 4; k++) R(u.craneo, caja(0.007, 0.005, 0.028), cic, 0.146 - k * 0.004, 0.06 + k * 0.018, -0.048 - k * 0.0105, 1, 1, 1, 0.55, 0, 0.18);
      R(u.craneo, geo('hiloBaba', () => new THREE.CapsuleGeometry(0.0055, 0.05, 3, 6)), baba, 0.152, -0.115, 0.022); R(u.craneo, esfera(8), baba, 0.153, -0.148, 0.022, 0.009);
      if (cab) { const cer = M(0xe58fa8, { rugoso: 0.35 }); R(u.craneo, geo('cerebroZ', () => { const q = new THREE.SphereGeometry(1, S(26), S(18)), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), d = 1 + 0.045 * Math.sin(x * 7 + Math.sin(z * 5) * 1.6) - 0.1 * Math.exp(-(z * z) / 0.02); P.setXYZ(k, x * d, y * d, z * d); } q.computeVertexNormals(); return q; }), cer, -0.012, 0.145, 0.045, 0.075, 0.062, 0.07); R(u.craneo, toro(0.074, 0.009, 18), M(0x6d2030), -0.012, 0.148, 0.045, 1, 0.95, 1, Math.PI / 2 - 0.25, 0, 0.0); }
      break;
    }
    // =========================================================
    case 'bombero': {
      const traje = T(0x2a2a2a, tinte * 0.4), reflejo = M(0xd8e86a, { brillo: 0x333300, rugoso: 0.3 }), plataR = M(0xd8dde2, { metal: 0.9, rugoso: 0.2 });
      col('camiseta', traje); mangaLarga(traje); pantalonLargo(traje); col('zapatos', 0x111111); col('cint', 0x111111); guantes(0x8a6a3a);
      funda(J.pecho, 'bomP', PECHO.slice(0, 6), 1.07, M(traje, { tela: true, rugoso: 0.9 }));
      for (const y of [0.05, 0.2]) R(J.pecho, torno('bandaB' + y, [[0.205, 0], [0.205, 0.03]], 24), reflejo, 0, y, 0, EX * 1.06, 1, EZ * 1.06);
      R(J.torso, torno('bandaBT', [[0.172, 0], [0.172, 0.03]], 24), reflejo, 0, 0.12, 0, EX * 1.06, 1, EZ * 1.06);
      ambos((s, L) => { R(J['codo' + L], cil(0.054, 0.05, 0.03, 12), reflejo, 0, -0.15, 0); R(J['rodilla' + L], cil(0.07, 0.066, 0.03, 12), reflejo, 0, -0.18, 0); });
      for (let k = 0; k < 4; k++) R(J.torso, caja(0.012, 0.025, 0.04), plataR, 0.142, 0.03 + k * 0.06, 0);
      // botella de aire a la espalda
      R(J.pecho, cil(0.07, 0.07, 0.4, 16), M(0xc0c6cc, { metal: 0.8, rugoso: 0.25 }), -0.22, 0.12, 0);
      R(J.pecho, esfera(12), M(0xc0c6cc, { metal: 0.8, rugoso: 0.25 }), -0.22, 0.32, 0, 0.07);
      botas(M(0x111111, { rugoso: 0.4 }), 0.24);
      if (cab) {
        tapaPelo();
        const h = grupoRopa(g, J.cabeza, 0, Y0, 0);
        const casco = M(T(0xd62828, 0.85 * tinte), { rugoso: 0.25, metal: 0.1 });
        pieza(h, cupula(0.185), casco, 0, 0, 0, 1, 1.1, 1);
        pieza(h, geo('alaBombero', () => new THREE.CylinderGeometry(0.21, 0.3, 0.02, 26)), casco, -0.05, 0.065, 0, 1, 1, 1, 0, 0, 0.12);
        pieza(h, caja(0.03, 0.11, 0.1), M(0xe9b824, { metal: 0.85, rugoso: 0.3 }), 0.17, 0.17, 0, 1, 1, 1, 0, 0, -0.4);
        pieza(h, toro(0.15, 0.012, 20, Math.PI), casco, 0.0, 0.15, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      }
      break;
    }
    // =========================================================
    // =========================================================
    //  CLÁSICOS de dominio público, con diseño propio
    // =========================================================
    case 'popeye': {   // el marinero tuerto de las tiras de Segar (1929): todo barbilla y antebrazos
      const negro = 0x17171d, azul = 0x2f5f92, rojo = M(0xd8352f, { tela: true }), pielM = m.antebrazo, cuero = M(0x9a5a30, { rugoso: 0.55 });
      col('camiseta', negro); col('pantalon', azul); col('pantInf', azul); col('zapatos', 0x8a4a26); col('cint', 0x8f5230);
      if (!conFoto) for (const k of ['piel', 'manos', 'antebrazo']) col(k, 0xf3c09c);
      col('manga', m.antebrazo.color.getHex());   // el brazo es piel; la manga corta va por encima
      // cuerpo: hombros estrechos y pecho pequeño, para que los brazos parezcan aún más grandes
      escalar(g, J.pecho, 0.95, 1, 0.93); escalar(g, J.cuello, 1 / 0.95, 1, 1 / 0.93);
      const azulM = M(azul, { tela: true }), negM = M(negro, { tela: true });
      // cuello rojo abierto en pico, con su ribete, y el pecho al aire
      R(J.pecho, toro(0.1, 0.03, 26), rojo, 0.004, 0.292, 0, 1, 1.16, 0.8, Math.PI / 2, 0, 0.16);
      for (const s of [-1, 1]) R(J.pecho, caja(0.02, 0.15, 0.052), rojo, 0.153, 0.215, s * 0.036, 1, 1, 1, s * 0.42, 0, 0.13);
      R(J.pecho, cono(0.044, 0.12, 4), m.piel, 0.147, 0.245, 0, 0.35, 1, 1, Math.PI, 0, 0.12);
      R(J.pecho, esfera(10), M(ac, { tela: true }), 0.172, 0.135, 0, 0.018, 0.022, 0.022);          // botón del color de su equipo
      R(J.cadera, caja(0.018, 0.05, 0.062), M(0xe3b53c, { metal: 0.8, rugoso: 0.3 }), 0.158, 0.075, 0); R(J.cadera, caja(0.02, 0.026, 0.034), cuero, 0.161, 0.075, 0);
      ambos((s, L) => {
        // manga corta y, debajo, el brazo fino
        R(J['hombro' + L], torno('mangaPop', [[0.0, 0.078], [0.05, 0.062], [0.078, 0.012], [0.078, -0.09], [0.08, -0.14], [0.05, -0.145]], 20), negM);
        R(J['hombro' + L], torno('brazoPop', [[0.05, -0.12], [0.057, -0.135], [0.055, -0.2], [0.058, -0.27], [0.0, -0.3]], 16), pielM);
        R(J['hombro' + L], cil(0.083, 0.085, 0.036, 20), azulM, 0, -0.142, 0);   // vuelta azul de la manga
        // ¡los antebrazos! más anchos que la cabeza, con el ancla tatuada por fuera y por delante
        escalar(g, J['muneca' + L], 1.42);
        R(J['codo' + L], torno('antebPop2', [[0.0, 0.045], [0.042, 0.035], [0.058, 0.0], [0.086, -0.045], [0.118, -0.1], [0.131, -0.15], [0.124, -0.196], [0.096, -0.232], [0.062, -0.254], [0.0, -0.262]], 24), pielM, 0.008, 0, 0, 1, 1, 0.94);
        R(J['codo' + L], esfera(12), pielM, -0.05, -0.02, 0, 0.032);
        const tinta = M(0x23345c, { rugoso: 0.8 });
        for (const [a, inc] of [[s * 0.72, 0]]) {
          const an = grupoRopa(g, J['codo' + L], 0.008, -0.142, 0); an.rotation.set(0, -a, inc); const e = new THREE.Group(); e.position.set(0.1285, 0, 0); e.rotation.y = Math.PI / 2; an.add(e);
          pieza(e, caja(0.0095, 0.084, 0.006), tinta); pieza(e, caja(0.044, 0.0095, 0.006), tinta, 0, 0.026, 0); pieza(e, toro(0.0125, 0.0042, 14), tinta, 0, 0.052, 0);
          pieza(e, toro(0.033, 0.0052, 16, Math.PI), tinta, 0, -0.012, -0.002, 1, 1, 1, 0, 0, Math.PI); for (const q of [-1, 1]) pieza(e, cono(0.0125, 0.021, 3), tinta, q * 0.033, -0.006, -0.002, 1, 1, 0.5);
        }
        // pantalón ancho: se hincha por debajo de la rodilla y se recoge en el tobillo
        R(J['muslo' + L], torno('musloPop', [[0.0, 0.02], [0.092, 0.0], [0.101, -0.12], [0.1, -0.3], [0.092, -0.42], [0.0, -0.45]], 30), azulM, 0, 0, 0);
        R(J['rodilla' + L], torno('pantPop', [[0.0, 0.08], [0.085, 0.06], [0.1, 0.0], [0.118, -0.12], [0.124, -0.21], [0.108, -0.285], [0.08, -0.33], [0.0, -0.335]], 30), azulM, 0.004, 0, 0);
        R(J['rodilla' + L], cil(0.088, 0.092, 0.04, 18), M(0x3f73a8, { tela: true }), 0.002, -0.325, 0);
        // zapatones redondos con suela
        const zap = M(0x9a5429, { rugoso: 0.45 }); escalar(g, J['tobillo' + L], 1.22, 1.1, 1.24); R(J['tobillo' + L], esfera(18), zap, 0.122, -0.03, 0, 0.086, 0.052, 0.07); R(J['tobillo' + L], esfera(16), zap, 0.0, -0.022, 0, 0.076, 0.058, 0.062);
      });
      if (!conFoto) {
        // LA CARA: calvo, un ojo guiñado y el otro bien abierto, nariz de patata, mofletes y una barbilla enorme
        u.cara.visible = false; u.pelo.visible = false; const pl = m.piel, li = M(0x3a1c14, { rugoso: 0.9 }), cr = u.craneo;
        R(cr, esfera(22), pl, 0.05, -0.12, 0, 0.13, 0.076, 0.124, 0, 0, 0.12); R(cr, esfera(22), pl, 0.135, -0.146, 0, 0.082, 0.06, 0.086);                      // mandíbula y barbilla que sale hacia delante
        for (const s of [-1, 1]) { R(cr, esfera(16), pl, 0.104, -0.05, s * 0.078, 0.056, 0.05, 0.05); R(cr, esfera(14), pl, -0.012, -0.012, s * 0.158, 0.022, 0.044, 0.02); R(cr, esfera(10), li, 0.0, -0.012, s * 0.172, 0.008, 0.02, 0.006); }
        R(cr, esfera(18), M(new THREE.Color(m.piel.color).lerp(new THREE.Color(0xe86a50), 0.12).getHex(), { rugoso: 0.6 }), 0.19, -0.006, 0, 0.047, 0.04, 0.042);
        // ojo abierto (a su izquierda) con la ceja levantada
        R(cr, esfera(16), blancoM, 0.127, 0.052, -0.052, 0.03, 0.043, 0.036); R(cr, esfera(12), negroM, 0.152, 0.05, -0.048, 0.01, 0.017, 0.014); R(cr, toro(0.036, 0.0065, 16, Math.PI * 0.8), li, 0.139, 0.082, -0.052, 1, 0.9, 1, 0, Math.PI / 2, Math.PI * 0.1);
        // ojo guiñado: párpado apretado con sus arrugas
        R(cr, esfera(14), pl, 0.126, 0.044, 0.056, 0.032, 0.034, 0.038); R(cr, toro(0.03, 0.0058, 16, Math.PI * 0.86), li, 0.147, 0.03, 0.056, 1, 0.62, 1, 0, Math.PI / 2, Math.PI * 0.07);
        for (const [y, z, a] of [[0.05, 0.098, 0.5], [0.036, 0.103, 0.0], [0.022, 0.098, -0.5]]) R(cr, caja(0.005, 0.0055, 0.026), li, 0.118, y, z, 1, 1, 1, a, -0.55, 0); R(cr, caja(0.012, 0.009, 0.058), li, 0.144, 0.086, 0.054, 1, 1, 1, 0.3, 0, 0);
        // sonrisa torcida hacia el lado de la pipa
        R(cr, toro(0.066, 0.0075, 20, Math.PI * 0.78), li, 0.184, -0.052, 0.004, 1, 0.62, 1, 0, Math.PI / 2 - 0.0, Math.PI * 1.11); R(cr, toro(0.018, 0.005, 12, Math.PI), li, 0.216, -0.152, 0, 1, 0.7, 1, 0, Math.PI / 2, Math.PI);
        for (const [z, a] of [[-0.03, 0.4], [0, 0], [0.03, -0.4]]) R(cr, cono(0.006, 0.055, 5), M(0xb5552c, { rugoso: 1 }), -0.152, -0.03, z, 1, 1, 1, a, 0, 1.9);                            // los cuatro pelos de la nuca
      } else tapaPelo();
      // pipa de mazorca en la comisura, con su brasa
      const pip = grupoRopa(g, u.craneo, conFoto ? 0.12 : 0.155, conFoto ? -0.098 : -0.075, conFoto ? 0.07 : 0.066); pip.rotation.set(0, -1.02, 0.2);
      pieza(pip, cil(0.0068, 0.0078, 0.12, 8), M(0x3a2412), 0.056, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2 - 0.08);
      pieza(pip, cil(0.034, 0.027, 0.07, 16), M(0xb8622e, { rugoso: 0.9 }), 0.128, 0.024, 0); for (const y of [-0.006, 0.056]) pieza(pip, toro(0.033, 0.0045, 16), M(0x8a431c, { rugoso: 1 }), 0.128, y, 0, 1, 1, 1, Math.PI / 2);
      pieza(pip, cil(0.027, 0.027, 0.006, 12), M(0x401808, { brillo: 0xff5a1a, brilloInt: 0.9 }), 0.128, 0.058, 0);
      if (cab) {
        // gorra de marinero: copa blanca y mullida caída hacia atrás, cinta negra, visera corta y un botón
        const h = grupoRopa(g, J.cabeza, -0.022, 0.262, 0); h.rotation.set(-0.05, 0, 0.17);
        pieza(h, cil(0.15, 0.149, 0.05, 28), M(0x15151b, { tela: true }), 0, 0.0, 0); pieza(h, torno('gorraPop2', [[0.15, 0], [0.196, 0.026], [0.216, 0.058], [0.206, 0.09], [0.16, 0.112], [0.0, 0.12]], 28), blancoM, -0.012, 0.016, 0);
        pieza(h, geo('viseraPop2', () => { const q = new THREE.CylinderGeometry(0.152, 0.152, 0.014, S(26), 1, false, 0.32, Math.PI - 0.64); const P = q.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k); if (x > 0.02) { P.setX(k, x * 1.36); P.setY(k, P.getY(k) - x * 0.1); } } q.computeVertexNormals(); return q; }), negroM, 0.0, -0.016, 0);
        pieza(h, esfera(12), M(0xc4552c, { rugoso: 0.4 }), 0.153, 0.008, 0, 0.012, 0.02, 0.02);
      }
      break;
    }
    // =========================================================
    case 'garfio': {   // el capitán de la novela: casaca de tiempos de Carlos II, rizos negros y sombrero de pluma
      const noche = 0x1a1d38, casaca = M(noche, { tela: true, doble: true }), chal = T(0x7d6a2c, tinte), encaje = M(0xfbf8ee, { tela: true });
      mangaLarga(noche); hombreras(casaca); col('camiseta', chal); col('pantalon', 0x14162a); col('pantInf', 0xf0ece0); col('zapatos', 0x120e0c); col('cint', 0x2a1a10);
      abierta(J.pecho, 'garP', crece(PECHO.slice(0, 6), 1.075), 0.5, casaca); abierta(J.torso, 'garT', crece(TRIPA, 1.09), 0.56, casaca); abierta(J.cadera, 'garF', [[0.3, -0.52], [0.245, -0.28], [0.19, -0.06], [0.172, 0.09]], 0.75, casaca);
      // galones dorados por los bordes, botones y charreteras
      for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) R(J.torso, caja(0.008, 0.012, 0.05), oro, Math.cos(s * 0.72) * 0.17 * EX, 0.02 + k * 0.058, Math.sin(s * 0.72) * 0.17 * EZ, 1, 1, 1, 0, -s * 0.72, 0); for (let k = 0; k < 3; k++) R(J.pecho, caja(0.008, 0.012, 0.05), oro, Math.cos(s * 0.66) * 0.212 * EX, 0.04 + k * 0.058, Math.sin(s * 0.66) * 0.212 * EZ, 1, 1, 1, 0, -s * 0.66, 0); for (let k = 0; k < 4; k++) R(J.torso, esfera(8), oro, 0.133, 0.03 + k * 0.062, 0, 0.011); }
      R(J.cadera, geo('galGar', () => new THREE.TorusGeometry(0.3, 0.008, 6, S(30), Math.PI * 2 - 1.5)), oro, 0, -0.515, 0, EX, EZ, 1, Math.PI / 2, 0, 0.75);
      // chorrera y puños de encaje
      for (let k = 0; k < 4; k++) R(J.pecho, esfera(10), encaje, 0.158 - k * 0.004, 0.285 - k * 0.042, 0, 0.026, 0.026, 0.055 - k * 0.006);
      ambos((s, L) => { R(J['codo' + L], cil(0.056, 0.088, 0.1, 18), casaca, 0, -0.15, 0); R(J['codo' + L], toro(0.086, 0.009, 18), oro, 0, -0.198, 0, 1, 1, 1, Math.PI / 2); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; R(J['codo' + L], esfera(8), encaje, Math.cos(a) * 0.055, -0.215, Math.sin(a) * 0.055, 0.026, 0.022, 0.026); }
        R(J['rodilla' + L], toro(0.066, 0.012, 16), M(chal, { tela: true }), 0, -0.02, 0, 1, 1, 1, Math.PI / 2); R(J['tobillo' + L], caja(0.05, 0.012, 0.07), oro, 0.08, 0.036, 0, 1, 1, 1, 0, 0, -0.35); R(J['tobillo' + L], caja(0.06, 0.05, 0.08), negroM, -0.04, -0.055, 0); });
      // banda cruzada con el color del equipo y estoque de cazoleta dorada
      R(J.cadera, toro(0.166, 0.03, 26), M(ac, { tela: true }), 0, 0.075, 0, EX * 1.05, EZ * 1.03, 1, Math.PI / 2); R(J.cadera, caja(0.02, 0.24, 0.06), M(ac, { tela: true }), 0.1, -0.05, 0.13, 1, 1, 1, 0.2, 0, 0.1);
      const est = grupoRopa(g, J.cadera, 0.05, 0.03, -0.23); est.rotation.set(-0.12, 0, -2.0); pieza(est, cil(0.011, 0.008, 0.72, 8), cueroOsc, 0.4, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2); pieza(est, cil(0.013, 0.013, 0.1, 8), cueroOsc, -0.03, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2); pieza(est, esfera(14), oro, 0.035, 0, 0, 0.02, 0.055, 0.055); pieza(est, toro(0.05, 0.005, 14, Math.PI), oro, -0.025, 0, 0, 1, 1, 1, 0, 0, 0); pieza(est, esfera(10), oro, -0.09, 0, 0, 0.018);
      // el garfio de hierro
      escalar(g, J.munecaI, 0.001); const ga = grupoRopa(g, J.codoI, 0, -0.25, 0); pieza(ga, cil(0.045, 0.04, 0.05, 16), M(0x7a4a22, { rugoso: 0.6 }), 0, -0.02, 0); pieza(ga, cil(0.012, 0.018, 0.06, 10), plata, 0, -0.07, 0); pieza(ga, geo('ganchoG', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.09], [0.002, -0.125], [0.03, -0.17], [0.075, -0.168], [0.095, -0.125], [0.088, -0.095]].map(([x, y]) => new THREE.Vector3(x, y, 0))), S(20), 0.0085, 8)), plata); pieza(ga, cono(0.0088, 0.03, 8), plata, 0.0855, -0.082, 0, 1, 1, 1, 0, 0, 0.2);
      u.pelo.visible = false; melena(0x0f0d12, 0.24, 1.15); rizos(0x141018, 0.33);
      bigote(0x120e10, 0.075, 0.02);
      if (cab) {
        const h = grupoRopa(g, J.cabeza, -0.01, 0.268, 0); h.rotation.set(0.06, 0, 0.04); const fi = M(0x17182c, { tela: true, doble: true });
        pieza(h, alaSombrero('garfio', 0.33, (a, r) => (r > 0.6 ? Math.pow((r - 0.6) / 0.4, 1.4) * (0.13 * Math.max(0, Math.sin(-a + 0.2)) + 0.05 * Math.max(0, Math.sin(a)) + 0.012) : 0)), fi);
        pieza(h, torno('copaGar', [[0.17, 0], [0.165, 0.08], [0.15, 0.125], [0.1, 0.145], [0, 0.15]], 26), fi); pieza(h, toro(0.169, 0.013, 26), M(ac, { tela: true }), 0, 0.018, 0, 1, 1, 1, Math.PI / 2); pieza(h, esfera(12), oro, 0.06, 0.05, -0.16, 0.03, 0.03, 0.014);
        pieza(h, pluma('larga', 0.5, 0.13, 0.55), M(0xf7f4ea, { tela: true, doble: true }), 0.06, 0.06, -0.165, 1, 1, 1, 0, 0, 2.5);
      }
      break;
    }
    // =========================================================
    case 'frankenstein': {   // la Criatura de la novela de 1818: piel amarillenta, melena negra y costuras
      const pz = 0xcfc88f; for (const k of ['piel', 'manos', 'antebrazo']) col(k, pz); if (u.decal) u.decal.material.color.setHex(0xe8e2ad);
      const abr = 0x4a4238, abrM = M(abr, { tela: true, doble: true }), cam = 0xcfc6ae; col('camiseta', cam); col('manga', abr); col('pantalon', 0x3b3a44); col('pantInf', pz); col('zapatos', 0x2c2018); col('cint', 0x3a2c1c);
      hombreras(abrM); escalar(g, J.pecho, 1.13, 1.05, 1.15); escalar(g, J.cuello, 1 / 1.13, 1 / 1.05, 1 / 1.15); ambos((s, L) => { escalar(g, J['hombro' + L], 1.12, 1.02, 1.12); escalar(g, J['muneca' + L], 1.14); });
      // abrigo que le queda pequeño, abierto y hecho polvo
      abierta(J.pecho, 'frP', crece(PECHO.slice(0, 6), 1.08), 0.6, abrM); abierta(J.torso, 'frT', crece(TRIPA, 1.1), 0.66, abrM); abierta(J.cadera, 'frF', [[0.24, -0.42], [0.21, -0.2], [0.172, 0.09]], 0.8, abrM);
      for (let k = 0; k < 14; k++) { const a = 0.85 + k * 0.35; R(J.cadera, cono(0.045, 0.1, 3), abrM, Math.cos(a) * 0.235 * EX, -0.45, Math.sin(a) * 0.235 * EZ, 1, 0.7 + (k % 3) * 0.3, 0.4, Math.PI, -a + Math.PI / 2, 0); }
      for (const s of [-1, 1]) R(J.pecho, geo('solFr' + s, () => tiraCuerpo([[0.275, 0.62], [0.2, 0.72], [0.12, 0.66], [0.03, 0.6]].map(([y, a]) => new THREE.Vector3(Math.cos(s * a) * 0.216 * EX, y, Math.sin(s * a) * 0.216 * EZ)), 0.026)), M(0x332c25, { tela: true, doble: true }));
      // remiendos con los colores del equipo
      const rem = M(ac, { tela: true }); R(J.torso, caja(0.012, 0.07, 0.07), rem, 0.055, 0.1, 0.185, 1, 1, 1, 0.1, -1.2, 0); R(J.hombroD, caja(0.05, 0.06, 0.012), rem, 0.0, -0.12, 0.063, 1, 1, 1, 0, 0, 0.2); R(J.musloI, caja(0.012, 0.08, 0.07), rem, 0.086, -0.2, 0); R(J.cadera, toro(0.166, 0.012, 26), M(0xb89a62, { rugoso: 1 }), 0, 0.07, 0, EX * 1.03, EZ * 1.02, 1, Math.PI / 2);
      ambos((s, L) => { for (let k = 0; k < 7; k++) { const a = k * 0.9; R(J['codo' + L], cono(0.022, 0.05, 3), abrM, Math.cos(a) * 0.05, -0.06, Math.sin(a) * 0.05, 1, 1, 0.5, Math.PI, -a, 0); R(J['rodilla' + L], cono(0.028, 0.08, 3), M(0x3b3a44, { tela: true }), Math.cos(a) * 0.065, -0.14, Math.sin(a) * 0.065, 1, 1, 0.5, Math.PI, -a, 0); } R(J['codo' + L], cil(0.056, 0.058, 0.09, 14), abrM, 0, -0.01, 0); R(J['rodilla' + L], cil(0.072, 0.074, 0.14, 14), M(0x3b3a44, { tela: true }), 0, -0.05, 0); });
      // costuras: cuello, muñecas, frente y mejilla
      const hilo = M(0x3a1a18, { rugoso: 0.9 }), cicat = M(0xa2705a, { rugoso: 0.8 });
      const costuraAnillo = (pd, y, r, n, ex = 1) => { R(pd, toro(r, 0.0045, 22), cicat, 0.004, y, 0, ex, 1, 1, Math.PI / 2); for (let k = 0; k < n; k++) { const a = k / n * 6.283; R(pd, caja(0.006, 0.03, 0.006), hilo, 0.004 + Math.cos(a) * (r + 0.002) * ex, y, Math.sin(a) * (r + 0.002), 1, 1, 1, 0, -a, 0); } };
      costuraAnillo(J.pecho, 0.345, 0.063, 11); ambos((s, L) => costuraAnillo(J['codo' + L], -0.215, 0.041, 8));
      const costuraCara = (pts) => { const P = pts.map(([y, l]) => { const r = radioCabeza(y) + 0.0035; return new THREE.Vector3(Math.cos(l) * r, y, Math.sin(l) * r); }), c = new THREE.CatmullRomCurve3(P); R(u.craneo, new THREE.TubeGeometry(c, S(14), 0.0032, 5), cicat); for (let k = 0; k < 7; k++) { const p = c.getPoint((k + 0.5) / 7), q = c.getTangent((k + 0.5) / 7), o = R(u.craneo, caja(0.004, 0.026, 0.0045), hilo, p.x, p.y, p.z); const N = new THREE.Vector3(p.x, 0, p.z).normalize(), X = new THREE.Vector3().crossVectors(N, q).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(N, X, new THREE.Vector3().crossVectors(N, X))); o.updateMatrix(); } };
      costuraCara([[0.128, -0.15], [0.105, 0.15], [0.1, 0.5], [0.08, 0.85]]); costuraCara([[-0.02, 0.62], [-0.06, 0.7], [-0.105, 0.62]]);
      u.pelo.visible = false; melena(0x0e0c10, 0.3, 1.0); mechones(0x121016, 0.3);
      break;
    }
    // =========================================================
    case 'dracula': {   // el conde de la novela de 1897
      const frac = 0x15131a; mangaLarga(frac); col('camiseta', 0xf4f2ee); pantalonLargo(0x17151c); col('zapatos', 0x0c0b0e); col('cint', 0x1a1820); col('manos', 0xf2f0ec);
      const fr = M(frac, { tela: true, doble: true }), rojo = M(T(0x8c1020, tinte * 0.8), { tela: true, doble: true }), chal = M(T(0x6d0f1c, tinte * 0.8), { tela: true });
      for (const k of ['piel']) m[k].color.lerp(new THREE.Color(0xf0ecf4), 0.62); if (u.decal) u.decal.material.color.setHex(0xe9e7f4);
      hombreras(fr);
      // chaleco con botones, solapas, camisa y lazo
      R(J.torso, torno('chalDr', crece(TRIPA, 1.03), 26), chal, 0, 0, 0, EX, 1, EZ); R(J.pecho, torno('chalDrP', crece(PECHO.slice(0, 4), 1.02), 26), chal, 0, 0, 0, EX, 0.75, EZ);
      abierta(J.pecho, 'drP', crece(PECHO.slice(0, 6), 1.075), 0.52, fr); abierta(J.torso, 'drT', crece(TRIPA, 1.085), 0.5, fr); abierta(J.cadera, 'drF', [[0.2, -0.5], [0.19, -0.2], [0.17, 0.09]], 1.5, fr);
      for (let k = 0; k < 4; k++) R(J.torso, esfera(8), oro, 0.132, 0.03 + k * 0.065, 0, 0.009);
      for (const s of [-1, 1]) { R(J.pecho, geo('solDr' + s, () => tiraCuerpo([[0.27, 0.55], [0.2, 0.62], [0.12, 0.56], [0.03, 0.5]].map(([y, a]) => new THREE.Vector3(Math.cos(s * a) * 0.215 * EX, y, Math.sin(s * a) * 0.215 * EZ)), 0.021)), M(0x2e2838, { rugoso: 0.3, doble: true })); R(J.pecho, cono(0.03, 0.055, 4), M(0x9a1424, { rugoso: 0.4 }), 0.15, 0.292, s * 0.03, 1, 1, 0.6, s * Math.PI / 2, 0, 0); }
      R(J.pecho, esfera(10), M(0xd01830, { rugoso: 0.1, metal: 0.3, brillo: 0x500810 }), 0.17, 0.29, 0, 0.012, 0.017, 0.017);
      // capa negra forrada, con el cuello alto
      capa(M(0x121016, { tela: true }), 1.2, 1.0, rojo);
      const cuelloAlto = (clave, k, mat) => R(J.pecho, geo('cueDr' + clave, () => { const q = new THREE.LatheGeometry([[0.1, 0.27], [0.135, 0.33], [0.2, 0.5]].map(([r, y]) => new THREE.Vector2(r * k, y)), S(26), Math.PI / 2 + 0.95, Math.PI * 2 - 1.9), P = q.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.4) { const a = Math.abs(Math.atan2(P.getZ(i), P.getX(i))); P.setY(i, P.getY(i) - 0.075 * Math.sin((a - 0.95) / 2.19 * Math.PI)); } q.computeVertexNormals(); return q; }), mat, -0.012, 0, 0, 0.95, 1, 1.12);
      cuelloAlto('f', 1, M(0x121016, { tela: true, doble: true })); cuelloAlto('d', 0.965, rojo);
      // colmillos y un murciélago de compañía
      for (const s of [-1, 1]) R(u.craneo, cono(0.0065, 0.026, 7), M(0xffffff, { rugoso: 0.2 }), 0.15, -0.098, s * 0.019, 1, 1, 1, Math.PI, 0, 0);
      const mu = grupoRopa(g, J.pecho, -0.02, 0.36, 0.23), mm = M(0x2a2230, { rugoso: 0.9, doble: true }); mu.scale.setScalar(1.15); pieza(mu, esfera(12), mm, 0, 0.02, 0, 0.03, 0.04, 0.03); pieza(mu, esfera(12), mm, 0.012, 0.07, 0, 0.026);
      for (const s of [-1, 1]) { pieza(mu, cono(0.011, 0.034, 6), mm, 0.008, 0.103, s * 0.015); pieza(mu, esfera(6), M(0xffd23f, { brillo: 0x996600 }), 0.034, 0.074, s * 0.01, 0.0055); pieza(mu, geo('alaMur', () => { const q = new THREE.Shape(); q.moveTo(0, 0.035); q.quadraticCurveTo(0.06, 0.09, 0.13, 0.06); q.quadraticCurveTo(0.105, 0.03, 0.11, 0.0); q.quadraticCurveTo(0.08, 0.02, 0.07, -0.015); q.quadraticCurveTo(0.045, 0.008, 0.03, -0.02); q.lineTo(0, -0.01); return new THREE.ShapeGeometry(q, 6); }), mm, -0.005, 0.02, s * 0.018, 1, 1, 1, 0, s > 0 ? -Math.PI / 2 + 0.5 : Math.PI / 2 - 0.5, 0); }
      // bastón con cabeza de lobo de plata
      const enM = grupoRopa(g, J.munecaD, 0, 0, 0); enM.userData.vivo = true; u.arma = { mano: enM, funda: new THREE.Group() }; pieza(enM, cil(0.011, 0.009, 0.78, 10), negroM, 0, -0.33, 0); pieza(enM, esfera(12), plata, 0.004, 0.07, 0, 0.03, 0.026, 0.024); pieza(enM, cono(0.016, 0.045, 8), plata, 0.035, 0.065, 0, 1, 1, 1, 0, 0, -Math.PI / 2); for (const s of [-1, 1]) pieza(enM, cono(0.009, 0.026, 6), plata, -0.004, 0.1, s * 0.013); pieza(enM, cil(0.0135, 0.0135, 0.03, 10), plata, 0, 0.035, 0);
      break;
    }
    // =========================================================
    case 'sherlock': {
      const tweed = (nom, base, l1, l2, rep) => { const t = textura(nom, (c, n) => { c.fillStyle = base; c.fillRect(0, 0, n, n); for (let k = 0; k < 1500; k++) { c.fillStyle = k % 2 ? 'rgba(255,240,200,0.13)' : 'rgba(30,18,5,0.15)'; c.fillRect(Math.random() * n, Math.random() * n, 2, 2); } c.fillStyle = l1; for (let k = 0; k < 2; k++) { c.fillRect(k * 64 + 8, 0, 7, n); c.fillRect(0, k * 64 + 8, n, 7); } c.fillStyle = l2; for (let k = 0; k < 2; k++) { c.fillRect(k * 64 + 40, 0, 3, n); c.fillRect(0, k * 64 + 40, n, 3); } }, rep); return M(0xffffff, { map: t, rugoso: 0.95, doble: true }); };
      const equipo = hex(new THREE.Color(ac).multiplyScalar(0.62)), tw = tweed('tweedA' + equipo, '#a08454', 'rgba(70,45,18,0.55)', equipo, [5, 2]), twG = tweed('tweedG' + equipo, '#a08454', 'rgba(70,45,18,0.55)', equipo, [4, 2]);
      const abr = 0x9a7e50; mangaLarga(abr); col('camiseta', 0xf2efe6); pantalonLargo(0x5a4c38); col('zapatos', 0x3a2212); col('cint', 0x3a2412); for (const k of ['manga', 'antebrazo']) { m[k].map = tw.map; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); }
      // abrigo largo con esclavina (la capa corta de los hombros)
      hombreras(tw); abierta(J.pecho, 'shP', crece(PECHO.slice(0, 6), 1.06), 0.24, tw); abierta(J.torso, 'shT', crece(TRIPA, 1.08), 0.16, tw); abierta(J.cadera, 'shF', [[0.285, -0.62], [0.235, -0.32], [0.185, -0.05], [0.172, 0.09]], 0.2, tw);
      abierta(J.pecho, 'shE', [[0.305, -0.04], [0.29, 0.08], [0.255, 0.2], [0.17, 0.295], [0.09, 0.335]], 0.3, twG, 0.92, 1.1); R(J.pecho, geo('ribShE', () => new THREE.TorusGeometry(0.305, 0.006, 6, S(30), Math.PI * 2 - 0.6)), M(0x5a4020), 0, -0.04, 0, 0.92, 1.1, 1, Math.PI / 2, 0, 0.3);
      R(J.cadera, toro(0.172, 0.018, 26), M(0x6b4f2a, { tela: true }), 0, 0.075, 0, EX * 1.05, EZ * 1.03, 1, Math.PI / 2); R(J.cadera, caja(0.018, 0.045, 0.055), oro, 0.148, 0.075, 0);
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) R(J.torso, esfera(8), M(0x4a2c12, { rugoso: 0.4 }), 0.138, 0.04 + k * 0.08, s * 0.042, 0.01, 0.014, 0.014);
      // bufanda del color del equipo
      R(J.pecho, toro(0.088, 0.032, 24), M(ac, { tela: true }), 0.006, 0.325, 0, 1, 1.1, 1, Math.PI / 2, 0, 0.12); R(J.pecho, caja(0.022, 0.2, 0.06), M(ac, { tela: true }), 0.186, 0.21, 0.035, 1, 1, 1, 0.12, 0, 0.18);
      // pipa curva
      const pip = grupoRopa(g, u.craneo, 0.148, -0.083, -0.03); pip.rotation.y = 0.45; pieza(pip, geo('canaSh', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0], [0.04, -0.004], [0.08, -0.035], [0.105, -0.075]].map(([x, y]) => new THREE.Vector3(x, y, 0))), S(14), 0.0075, 7)), M(0x2a140a, { rugoso: 0.3 })); pieza(pip, torno('cazSh', [[0.0, -0.105], [0.022, -0.098], [0.032, -0.06], [0.034, -0.02], [0.038, 0.0], [0.03, 0.002]], 16), M(0x8a4a1c, { rugoso: 0.35 }), 0.118, 0.0, 0); pieza(pip, cil(0.037, 0.037, 0.01, 16), M(0xf4ead2, { rugoso: 0.4 }), 0.118, 0.0, 0); pieza(pip, cil(0.026, 0.026, 0.012, 12), M(0x301206, { brillo: 0xff5a1a, brilloInt: 0.8 }), 0.118, 0.002, 0);
      // lupa en la mano
      const enM = grupoRopa(g, J.munecaD, 0.012, -0.06, 0); enM.userData.vivo = true; enM.rotation.z = -0.2; u.arma = { mano: enM, funda: new THREE.Group() }; pieza(enM, cil(0.012, 0.015, 0.15, 12), M(0x4a2412, { rugoso: 0.35 }), 0.0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2); pieza(enM, cil(0.014, 0.014, 0.02, 12), oro, 0.085, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2); pieza(enM, toro(0.068, 0.009, 30), oro, 0.165, 0, 0, 1, 1, 1, 0, 0, 0); pieza(enM, cil(0.066, 0.066, 0.006, 26), M(0xcfeaff, { transp: true, opacidad: 0.42, rugoso: 0.05 }), 0.165, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0);
      if (cab) {
        tapaPelo(); const h = grupoRopa(g, J.cabeza, -0.008, 0.215, 0); pieza(h, geo('copaSh', () => new THREE.SphereGeometry(0.176, S(28), S(12), 0, 6.2832, 0, 1.5)), twG, 0, 0.0, 0, 1.03, 0.82, 1);
        for (const s of [-1, 1]) pieza(h, geo('viseraSh' + s, () => { const q = new THREE.CylinderGeometry(0.178, 0.178, 0.012, S(24), 1, false, s > 0 ? 0.35 : Math.PI + 0.35, Math.PI - 0.7), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k); if (Math.abs(x) > 0.03) { P.setX(k, x * 1.5); P.setY(k, P.getY(k) - Math.abs(x) * 0.34); } } q.computeVertexNormals(); return q; }), twG, 0, 0.018, 0);
        ambos((s) => pieza(h, geo('orejSh', () => new THREE.SphereGeometry(1, S(14), S(10))), twG, 0, 0.075, s * 0.148, 0.075, 0.085, 0.022, -s * 0.42, 0, 0)); const lz = M(0x5a3a18, { tela: true }); pieza(h, esfera(8), lz, 0, 0.155, 0, 0.017); ambos((s) => pieza(h, cono(0.022, 0.06, 6), lz, 0, 0.158, s * 0.035, 1, 1, 0.6, -s * Math.PI / 2, 0, 0));
      }
      break;
    }
    // =========================================================
    case 'quijote': {
      const ac1 = M(0x9aa1a6, { metal: 0.75, rugoso: 0.42 }), ac2 = M(0x777e84, { metal: 0.75, rugoso: 0.5 }), greg = T(0x8a5a2a, tinte);
      col('camiseta', 0x6b4a2a); mangaLarga(0x7a5832); col('pantalon', greg); col('pantInf', 0xb9a27c); col('zapatos', 0x4a2f18); col('cint', 0x3a2412);
      escalar(g, J.pecho, 0.95, 1.02, 0.95); escalar(g, J.cuello, 1 / 0.95, 1 / 1.02, 1 / 0.95); ambos((s, L) => escalar(g, J['hombro' + L], 0.92, 1.02, 0.92));
      // peto viejo con arista y remaches, y faldar de launas
      R(J.pecho, geo('petoQ', () => { const q = new THREE.LatheGeometry(denso(crece(PECHO.slice(0, 7), 1.08), 14).map(([r, y]) => new THREE.Vector2(r, y)), S(34)), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = P.getZ(k), a = Math.atan2(z, x), f = 1 + 0.13 * gau(a, 0.28) * gau(P.getY(k) - 0.08, 0.14); P.setX(k, x * f); P.setZ(k, z * f); } q.computeVertexNormals(); return q; }), ac1, 0, 0, 0, EX, 1, EZ); R(J.torso, torno('petoQt', crece(TRIPA, 1.09), 28), ac1, 0, 0, 0, EX, 1, EZ);
      for (let k = 0; k < 3; k++) R(J.cadera, cil(0.172 + k * 0.012, 0.186 + k * 0.012, 0.055, 26, true), k % 2 ? ac2 : ac1, 0, 0.055 - k * 0.045, 0, EX, 1, EZ).material.side = THREE.DoubleSide;
      for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) R(J.torso, esfera(6), oro, 0.12, 0.03 + k * 0.065, s * 0.105, 0.007); }
      // gola blanca rizada
      for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283; R(J.pecho, esfera(8), blancoM, Math.cos(a) * 0.118, 0.332 + (k % 2) * 0.012, Math.sin(a) * 0.122, 0.034, 0.02, 0.02, 0, -a, 0); } R(J.pecho, cil(0.105, 0.11, 0.035, 22), blancoM, 0, 0.333, 0);
      ambos((s, L) => {
        for (let k = 0; k < 3; k++) R(J['hombro' + L], esfera(16), k % 2 ? ac2 : ac1, 0, 0.012 - k * 0.032, s * 0.008, 0.09 - k * 0.006, 0.05, 0.088 - k * 0.006); R(J['codo' + L], esfera(12), ac1, -0.01, 0, 0, 0.056); R(J['codo' + L], cil(0.056, 0.045, 0.15, 14), ac1, 0, -0.13, 0);
        // gregüescos acuchillados
        R(J['muslo' + L], esfera(18), M(greg, { tela: true }), 0, -0.1, s * 0.012, 0.118, 0.13, 0.112); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; R(J['muslo' + L], geo('cuchQ', () => new THREE.TorusGeometry(1, 0.1, 5, S(14), 2.3)), M(0xe8c46a, { tela: true }), 0, -0.1, s * 0.012, 0.12, 0.132, 0.114, 0, a, -1.15); }
        R(J['rodilla' + L], esfera(12), ac1, 0.012, 0, 0, 0.068); R(J['rodilla' + L], cil(0.073, 0.056, 0.26, 16), ac1, 0, -0.18, 0); R(J['rodilla' + L], caja(0.012, 0.22, 0.012), ac2, 0.066, -0.18, 0, 1, 1, 1, 0, 0, 0.06);
      });
      bigote(0x8a7a6a, 0.082, 0.03, 0.0125); for (let k = 0; k < 8; k++) R(u.craneo, esfera(8), M(0x8a7a6a, { rugoso: 1 }), radioCabeza(Math.max(-0.15, -0.112 - k * 0.015)) + 0.002 + Math.max(0, k - 2) * 0.007, -0.112 - k * 0.015, 0, 0.02 - k * 0.0018, 0.018, 0.026 - k * 0.0028);   // perilla
      // rodela a la espalda, con su molino
      const rod = grupoRopa(g, J.pecho, -0.215, 0.1, 0); rod.rotation.z = 0.05; pieza(rod, geo('rodQ', () => new THREE.SphereGeometry(0.5, S(30), 6, 0, 6.2832, 0, 0.5).translate(0, -0.44, 0).rotateZ(Math.PI / 2)), M(T(0x7a4a22, tinte), { rugoso: 0.6, doble: true })); pieza(rod, toro(0.238, 0.014, 32), ac2, 0.0, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0); for (let k = 0; k < 4; k++) { const a = 0.4 + k * Math.PI / 2; pieza(rod, caja(0.008, 0.15, 0.045), M(0xf3e9cf), -0.048, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 1, 1, 1, a, 0, 0); } pieza(rod, esfera(12), oro, -0.055, 0, 0, 0.02, 0.036, 0.036);
      // la lanza en astillero
      const enM = grupoRopa(g, J.munecaD, 0.012, -0.06, 0); enM.userData.vivo = true; u.arma = { mano: enM, funda: new THREE.Group() }; pieza(enM, cil(0.013, 0.018, 2.1, 10), M(0x9a6b3a, { rugoso: 0.8 }), 0, 0.42, 0); pieza(enM, torno('conQ', [[0.02, -0.02], [0.06, 0.0], [0.045, 0.05], [0.02, 0.12]], 16), ac2, 0, 0.06, 0); pieza(enM, cono(0.024, 0.17, 4), plata, 0, 1.55, 0, 1, 1, 0.5); pieza(enM, geo('gallQ', () => { const q = new THREE.PlaneGeometry(0.26, 0.13, 8, 1).translate(-0.13, 0, 0), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k); P.setZ(k, Math.sin(x * 22) * 0.018); if (x < -0.25) P.setY(k, P.getY(k) * 0.25); } q.computeVertexNormals(); return q; }), M(ac, { tela: true, doble: true }), -0.012, 1.35, 0);
      if (cab) {   // el yelmo de Mambrino: ¡una bacía de barbero!
        tapaPelo(); const h = grupoRopa(g, J.cabeza, -0.006, 0.225, 0); h.rotation.z = 0.05; pieza(h, geo('bacQ', () => new THREE.SphereGeometry(0.172, S(28), S(12), 0, 6.2832, 0, 1.5)), oro, 0, 0.0, 0, 1.02, 0.72, 1);
        pieza(h, geo('alaBac', () => { const q = new THREE.RingGeometry(0.168, 0.265, S(44), 2, 0.3, Math.PI * 2 - 0.6).rotateX(-Math.PI / 2), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const r = Math.hypot(P.getX(k), P.getZ(k)); P.setY(k, -Math.pow((r - 0.168) / 0.097, 2) * 0.022); } q.computeVertexNormals(); return q; }), M(0xe9b824, { metal: 0.85, rugoso: 0.28, doble: true }), 0, 0.012, 0); pieza(h, geo('borBac', () => new THREE.TorusGeometry(0.265, 0.007, 6, S(44), Math.PI * 2 - 0.6)), oro, 0, -0.01, 0, 1, 1, 1, Math.PI / 2, 0, 0.3);
      }
      break;
    }
    // =========================================================
    case 'robinhood': {
      const verde = T(0x2f6b2c, tinte * 0.12), capE = T(0x24521f, tinte * 1.2), vC = M(capE, { tela: true, doble: true }), vM = M(verde, { tela: true, doble: true }), vO = M(new THREE.Color(verde).multiplyScalar(0.68).getHex(), { tela: true, doble: true });
      col('camiseta', verde); mangaLarga(0xd9cba6); pantalonLargo(0x5c4a30); col('zapatos', 0x4a2f18); col('cint', 0x3a2412);
      // faldón en picos, cordones del pecho y cinturón
      R(J.cadera, geo('faldRH', () => { const q = new THREE.LatheGeometry([[0.225, -0.24], [0.195, -0.1], [0.17, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), S(48)), P = q.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) < -0.2) P.setY(k, P.getY(k) + Math.abs(Math.sin(Math.atan2(P.getZ(k), P.getX(k)) * 5)) * 0.07); q.computeVertexNormals(); return q; }), vM, 0, 0, 0, EX * 1.02, 1, EZ);
      R(J.pecho, geo('escoteRH', () => { const q = new THREE.Shape(); q.moveTo(0, 0); q.lineTo(0.045, 0.16); q.lineTo(-0.045, 0.16); return new THREE.ExtrudeGeometry(q, { depth: 0.004, bevelEnabled: false }).rotateY(Math.PI / 2); }), M(0xe9dcb8, { tela: true }), 0.1515, 0.12, 0, 1, 1, 1, 0, 0, 0.1); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) R(J.pecho, caja(0.006, 0.006, 0.06 - (3 - k) * 0.011), cueroOsc, 0.163 - k * 0.002, 0.155 + k * 0.032, 0, 1, 1, 1, s * 0.5, 0, 0);
      R(J.cadera, toro(0.168, 0.024, 26), cuero, 0, 0.065, 0, EX * 1.04, EZ * 1.02, 1, Math.PI / 2); R(J.cadera, toro(0.032, 0.008, 4), oro, 0.156, 0.065, 0, 1, 1, 1, 0, Math.PI / 2, 0); R(J.cadera, esfera(12), M(0x7a5230, { rugoso: 0.9 }), 0.08, -0.03, 0.17, 0.05, 0.06, 0.035); R(J.cadera, toro(0.026, 0.006, 12), oro, 0.085, 0.022, 0.172, 1, 1, 1, Math.PI / 2);
      // capelina con la capucha bajada
      abierta(J.pecho, 'capRH', [[0.265, 0.12], [0.25, 0.2], [0.17, 0.295], [0.095, 0.335]], 0.0, vC, 0.9, 1.08); R(J.pecho, toro(0.105, 0.042, 24), vC, -0.045, 0.315, 0, 1.1, 1.3, 1, Math.PI / 2, 0.3, 0); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; R(J.pecho, cono(0.045, 0.06, 3), vC, Math.cos(a) * 0.262 * 0.9, 0.095, Math.sin(a) * 0.262 * 1.08, 1, 1, 0.3, Math.PI, -a + Math.PI / 2, 0); }
      botas(M(0x5a3a1e, { rugoso: 0.7 }), 0.24); ambos((s, L) => { R(J['rodilla' + L], cil(0.078, 0.07, 0.05, 16), M(0x7a5230, { rugoso: 0.8 }), 0, -0.14, 0); R(J['codo' + L], cil(0.056, 0.047, 0.15, 14), cuero, 0, -0.14, 0); for (const y of [-0.09, -0.14, -0.19]) R(J['codo' + L], toro(0.054 - (y + 0.09) * -0.07, 0.004, 12), cueroOsc, 0, y, 0, 1, 1, 1, Math.PI / 2); });
      // carcaj con flechas
      const car = grupoRopa(g, J.pecho, -0.2, 0.12, 0.05); car.rotation.x = 0.42; pieza(car, cil(0.058, 0.046, 0.44, 16), cuero, 0, 0, 0); for (const y of [-0.2, 0.0, 0.21]) pieza(car, toro(0.054 + y * 0.018, 0.008, 16), cueroOsc, 0, y, 0, 1, 1, 1, Math.PI / 2);
      for (let k = 0; k < 6; k++) { const a = k * 1.05, x = Math.cos(a) * 0.03, z = Math.sin(a) * 0.03; pieza(car, cil(0.004, 0.004, 0.2, 5), M(0xd9b074), x, 0.3, z); for (const r of [0, 1.57]) pieza(car, caja(0.026, 0.06, 0.002), M(k % 2 ? ac : 0xf4f0e4, { doble: true }), x, 0.37, z, 1, 1, 1, 0, r, 0); }
      R(J.pecho, geo('corrRH', () => { const P = []; for (let k = 0; k <= 20; k++) { const f = k / 20, a = 1.0 - f * 2.0, y = 0.28 - f * 0.27; P.push(new THREE.Vector3(Math.cos(a) * 0.202 * EX * 1.06, y, Math.sin(a) * 0.202 * EZ * 1.02)); } return tiraCuerpo(P, 0.018); }), M(0x5a3a1e, { doble: true }));
      // su arco: en la mano, o a la espalda si baila
      const arcoRH = (gr) => { const mad = M(0x8a5426, { rugoso: 0.55 }); pieza(gr, geo('arcRH', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.055, 0.62], [-0.075, 0.56], [0.0, 0.36], [0.06, 0.14], [0.05, 0], [0.06, -0.14], [0.0, -0.36], [-0.075, -0.56], [-0.055, -0.62]].map(([x, y]) => new THREE.Vector3(x, y, 0))), S(44), 0.0125, 7)), mad); pieza(gr, cil(0.019, 0.019, 0.13, 10), cueroOsc, 0.05, 0, 0); pieza(gr, cil(0.0022, 0.0022, 1.16, 4), M(0xf4f0e4), -0.07, 0, 0); };
      const enM = grupoRopa(g, J.munecaD, -0.04, -0.06, 0); enM.userData.vivo = true; arcoRH(enM); const esp = grupoRopa(g, J.pecho, -0.27, 0.08, -0.02); esp.rotation.set(-0.7, 0, 0); esp.userData.vivo = true; arcoRH(esp); u.arma = { mano: enM, funda: esp };
      if (cab) {
        tapaPelo(); const h = grupoRopa(g, J.cabeza, -0.01, 0.238, 0); h.rotation.z = 0.04; pieza(h, geo('copaRH', () => { const q = new THREE.SphereGeometry(0.17, S(26), S(12), 0, 6.2832, 0, 1.57), P = q.attributes.position; for (let k = 0; k < P.count; k++) { const y = P.getY(k), x = P.getX(k); P.setY(k, y * 0.95 + (x < 0 ? -x * y * 2.2 : 0)); } q.computeVertexNormals(); return q; }), vM);
        pieza(h, geo('alaRH', () => { const n = S(44), P = [], ix = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.2832, c = Math.cos(a), s = Math.sin(a), fr = Math.max(0, c); P.push(c * 0.171, 0, s * 0.171); const r = 0.205 + Math.pow(fr, 4) * 0.13; P.push(c * r, 0.085 - Math.pow(fr, 2) * 0.1, s * (0.205 - Math.pow(fr, 3) * 0.03)); } for (let k = 0; k < n; k++) { const i = k * 2; ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); q.setIndex(ix); q.computeVertexNormals(); return q; }), vO, 0, -0.004, 0);
        pieza(h, pluma('rh', 0.36, 0.06, 0.35), M(ac === 0x2f6b2c ? 0xd8342c : ac, { tela: true, doble: true }), 0.03, 0.05, 0.188, 1, 1, 1, 0.12, 0, 2.35);
      }
      break;
    }
    // =========================================================
    case 'pinocho': {   // el muñeco de Collodi: traje de papel de flores, zapatos de corteza y gorro de miga de pan
      const veta = textura('vetaPin', (c, n) => { c.fillStyle = '#d9a566'; c.fillRect(0, 0, n, n); for (let k = 0; k < 46; k++) { c.strokeStyle = k % 3 ? 'rgba(120,70,25,0.22)' : 'rgba(255,225,170,0.3)'; c.lineWidth = 1 + (k % 3); const x = (k * 37) % n; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 6, n * 0.3, x - 7, n * 0.7, x, n); c.stroke(); } }, [1, 1]);
      const flores = textura('florPin' + hex(ac), (c, n) => { c.fillStyle = '#fbf6e8'; c.fillRect(0, 0, n, n); const flor = (x, y, r, q) => { c.fillStyle = q; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.257) * r, y + Math.sin(k * 1.257) * r, r * 0.72, 0, 7); c.fill(); } c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x, y, r * 0.55, 0, 7); c.fill(); }; for (const [x, y, r, q] of [[30, 30, 11, hex(ac)], [94, 44, 9, '#e8637a'], [40, 92, 9, '#4a90d9'], [100, 104, 11, hex(ac)]]) { c.strokeStyle = '#5a9a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y + 14, x + 2, y + 24); c.stroke(); flor(x, y, r, q); } }, [4, 2]);
      const mad = M(0xffffff, { map: veta, rugoso: 0.6 }), madO = M(0xb07a40, { rugoso: 0.6 }), pap = M(0xffffff, { map: flores, rugoso: 0.95, doble: true });
      for (const k of ['camiseta', 'manga', 'pantalon']) { m[k].map = flores; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); } for (const k of ['manos', 'antebrazo', 'pantInf']) { m[k].map = veta; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); } col('piel', conFoto ? new THREE.Color(m.piel.color).lerp(new THREE.Color(0xd9a566), 0.45).getHex() : 0xd9a566); if (u.decal) u.decal.material.color.setHex(0xffe6c4); col('zapatos', 0x6b4a2c); col('cint', 0x6b4a2c);
      // faldón de papel y gorguera
      R(J.cadera, cil(0.17, 0.235, 0.17, 26, true), pap, 0, -0.01, 0, EX, 1, EZ); R(J.cadera, toro(0.166, 0.014, 26), M(ac, { tela: true }), 0, 0.075, 0, EX * 1.03, EZ * 1.02, 1, Math.PI / 2);
      R(J.pecho, geo('gorgPin', () => { const q = new THREE.CylinderGeometry(0.075, 0.2, 0.035, S(72), 1, true), P = q.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) < 0) P.setY(k, P.getY(k) + Math.sin(Math.atan2(P.getZ(k), P.getX(k)) * 14) * 0.022); q.computeVertexNormals(); return q; }), M(0xfdfaf0, { rugoso: 0.95, doble: true }), 0.005, 0.352, 0, 0.98, 1, 1.05);
      for (let k = 0; k < 3; k++) R(J.pecho, esfera(10), M(ac, { rugoso: 0.4 }), 0.166 - (k === 0 ? 0.008 : 0), 0.225 - k * 0.075, 0, 0.012, 0.02, 0.02);
      // articulaciones de madera con sus pasadores
      ambos((s, L) => { R(J['codo' + L], esfera(14), madO, 0, 0, 0, 0.056); R(J['codo' + L], cil(0.012, 0.012, 0.13, 8), cueroOsc, 0, 0, 0, 1, 1, 1, Math.PI / 2); R(J['codo' + L], esfera(12), madO, 0, -0.25, 0, 0.04); R(J['hombro' + L], cil(0.06, 0.082, 0.06, 16, true), pap, 0, -0.255, 0); R(J['rodilla' + L], esfera(14), madO, 0.004, 0, 0, 0.07); R(J['rodilla' + L], cil(0.014, 0.014, 0.16, 8), cueroOsc, 0, 0, 0, 1, 1, 1, Math.PI / 2); R(J['muslo' + L], cil(0.078, 0.108, 0.09, 18, true), pap, 0, -0.33, 0); R(J['tobillo' + L], esfera(12), madO, 0, 0.03, 0, 0.052);
        for (let k = 0; k < 4; k++) R(J['tobillo' + L], toro(0.062, 0.007, 14), M(0x8a6238, { rugoso: 1 }), -0.01 + k * 0.04, -0.02, 0, 1, 1, 1, 0, Math.PI / 2, 0); });
      // ¡la nariz! (ha dicho alguna mentirijilla) con su hojita
      R(u.craneo, cil(0.0115, 0.0185, 0.24, 12), mad, 0.265, -0.004, 0, 1, 1, 1, 0, 0, -Math.PI / 2 + 0.08); R(u.craneo, esfera(10), mad, 0.385, 0.006, 0, 0.0125); R(u.craneo, cil(0.003, 0.004, 0.05, 6), M(0x5a7a30), 0.345, 0.028, 0, 1, 1, 1, 0, 0, -0.5); R(u.craneo, esfera(10), M(0x6db33f, { rugoso: 0.6 }), 0.375, 0.056, 0, 0.026, 0.007, 0.014, 0, 0, 0.5);
      if (cab) { tapaPelo(); const h = grupoRopa(g, J.cabeza, -0.012, 0.262, 0); h.rotation.z = 0.12; const pan = M(0xf0d29a, { rugoso: 1, tela: true }), corteza = M(0xc08442, { rugoso: 0.95 }); pieza(h, torno('gorPin', [[0.162, 0], [0.142, 0.08], [0.1, 0.19], [0.05, 0.3], [0.012, 0.36], [0, 0.365]], 24), pan); pieza(h, toro(0.162, 0.024, 26), corteza, 0, 0.006, 0, 1, 1, 1, Math.PI / 2); for (let k = 0; k < 9; k++) { const a = k * 2.4, y = 0.06 + k * 0.026, r = 0.146 - y * 0.32; pieza(h, esfera(6), corteza, Math.cos(a) * r, y, Math.sin(a) * r, 0.013, 0.01, 0.013); } }
      break;
    }
    // =========================================================
    case 'arturo':
    {
      const malla = textura('mallaArt', (c, n) => { c.fillStyle = '#5b636b'; c.fillRect(0, 0, n, n); for (let f = 0; f < 16; f++) for (let k = 0; k < 17; k++) { const x = k * 8 + (f % 2) * 4, y = f * 8 + 4; c.strokeStyle = '#c3ccd4'; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.stroke(); c.strokeStyle = 'rgba(20,24,30,0.7)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y + 1, 3.6, 0.3, 2.8); c.stroke(); } }, [5, 3]);
      const mM = M(0xffffff, { map: malla, metal: 0.45, rugoso: 0.45, doble: true }), tab = M(T(0x20386e, Math.max(tinte, 0.55)), { tela: true, doble: true });
      for (const k of ['manga', 'antebrazo', 'pantalon', 'pantInf']) { m[k].map = malla; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); } col('camiseta', tab.color.getHex()); col('zapatos', 0x8a9298); col('manos', 0x7a5230); col('cint', 0x3a2412);
      // sobrevesta con las tres coronas y ribete dorado
      R(J.cadera, cil(0.17, 0.225, 0.2, 26, true), mM, 0, -0.03, 0, EX, 1, EZ); for (const s of [1]) { const f = grupoRopa(g, J.cadera, s * 0.142, 0.08, 0); f.rotation.z = s * 0.1; pieza(f, caja(0.012, 0.56, 0.25), tab, s * 0.012, -0.28, 0); pieza(f, caja(0.015, 0.022, 0.25), oro, s * 0.012, -0.55, 0); for (const z of [-1, 1]) pieza(f, caja(0.015, 0.56, 0.014), oro, s * 0.012, -0.28, z * 0.12); }
      const corona = (pd, x, y, z, e, rz = 0) => { const c = grupoRopa(g, pd, x, y, z); c.scale.setScalar(e); c.rotation.z = rz; pieza(c, caja(0.01, 0.024, 0.09), oro); for (const k of [-1, 0, 1]) { pieza(c, cono(0.015, 0.045, 4), oro, 0, 0.032, k * 0.034, 0.4, 1, 1); pieza(c, esfera(6), oro, 0, 0.058, k * 0.034, 0.008); } };
      corona(J.pecho, 0.166, 0.165, -0.06, 0.8); corona(J.pecho, 0.166, 0.165, 0.06, 0.8); corona(J.pecho, 0.163, 0.055, 0, 0.9);
      R(J.cadera, toro(0.168, 0.02, 26), cuero, 0, 0.075, 0, EX * 1.05, EZ * 1.03, 1, Math.PI / 2); R(J.cadera, caja(0.02, 0.05, 0.06), oro, 0.152, 0.075, 0);
      ambos((s, L) => { for (let k = 0; k < 3; k++) R(J['hombro' + L], esfera(16), plata, 0, 0.016 - k * 0.034, s * 0.012, 0.092 - k * 0.007, 0.05, 0.09 - k * 0.007); R(J['hombro' + L], toro(0.086, 0.006, 18), oro, 0, -0.012, s * 0.012, 1, 1, 1, Math.PI / 2); R(J['codo' + L], esfera(14), plata, -0.008, 0, 0, 0.06); R(J['codo' + L], cil(0.066, 0.046, 0.13, 16), plata, 0, -0.17, 0); R(J['codo' + L], toro(0.065, 0.006, 16), oro, 0, -0.106, 0, 1, 1, 1, Math.PI / 2);
        R(J['rodilla' + L], esfera(14), plata, 0.012, 0, 0, 0.076); R(J['rodilla' + L], cil(0.076, 0.058, 0.3, 18), plata, 0, -0.2, 0); R(J['rodilla' + L], toro(0.076, 0.006, 16), oro, 0, -0.05, 0, 1, 1, 1, Math.PI / 2); R(J['tobillo' + L], esfera(16), plata, 0.05, -0.014, 0, 0.138, 0.07, 0.07); for (let k = 0; k < 3; k++) R(J['tobillo' + L], toro(0.058 - k * 0.004, 0.005, 12), M(0x7e868d, { metal: 0.8, rugoso: 0.4 }), 0.06 + k * 0.035, -0.014, 0, 1.1, 1, 1.05, 0, Math.PI / 2, 0); });
      capa(M(0x8c1626, { tela: true }), 1.12); R(J.pecho, toro(0.165, 0.028, 26), M(0xf4f1ea, { tela: true, rugoso: 1 }), -0.012, 0.282, 0, EX * 1.02, EZ * 1.05, 1, Math.PI / 2); for (const s of [-1, 1]) R(J.pecho, cil(0.026, 0.026, 0.014, 16), oro, 0.128, 0.285, s * 0.1, 1, 1, 1, 0, 0, Math.PI / 2 - 0.3);
      // Excálibur
      const espada = (gr) => { pieza(gr, geo('hojaEx', () => { const q = new THREE.Shape(); q.moveTo(0.04, -0.027); q.lineTo(0.78, -0.019); q.lineTo(0.86, 0); q.lineTo(0.78, 0.019); q.lineTo(0.04, 0.027); return new THREE.ExtrudeGeometry(q, { depth: 0.004, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 1 }).translate(0, 0, -0.002); }), M(0xeaf2fa, { metal: 0.9, rugoso: 0.12, brillo: 0x1c3a5a })); pieza(gr, caja(0.62, 0.007, 0.017), M(0x9cc6ea, { metal: 0.6, rugoso: 0.2, brillo: 0x1a4a80 }), 0.36, 0, 0); pieza(gr, caja(0.03, 0.2, 0.032), oro, 0.042, 0, 0); ambos((s) => pieza(gr, esfera(10), oro, 0.046, s * 0.1, 0, 0.02)); pieza(gr, cil(0.0155, 0.0155, 0.14, 10), M(0x23407a, { rugoso: 0.6 }), -0.035, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2); for (let k = 0; k < 5; k++) pieza(gr, toro(0.0162, 0.0028, 10), oro, -0.09 + k * 0.026, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0); pieza(gr, esfera(14), oro, -0.12, 0, 0, 0.03, 0.03, 0.02); pieza(gr, esfera(10), M(0x3fa9ff, { rugoso: 0.05, brillo: 0x1560b0 }), 0.043, 0, 0, 0.012, 0.014, 0.022); };
      const enM = grupoRopa(g, J.munecaD, 0.012, -0.06, -0.012); enM.userData.vivo = true; enM.rotation.z = -0.32; espada(enM); const vaina = grupoRopa(g, J.cadera, 0.03, 0.03, -0.235); vaina.rotation.set(-0.1, 0, -2.05); pieza(vaina, caja(0.76, 0.062, 0.028), M(0x23407a, { rugoso: 0.6 }), 0.44, 0, 0); for (const x of [0.09, 0.42, 0.8]) pieza(vaina, caja(0.035, 0.07, 0.034), oro, x, 0, 0); const p2 = new THREE.Group(); p2.userData.vivo = true; vaina.add(p2); espada(p2); p2.scale.set(0.95, 0.95, 0.8);
      // su escudo, con las tres coronas
      const escA = grupoRopa(g, J.munecaI, 0, 0, 0); escA.userData.vivo = true; escA.rotation.z = -1.42; { const e = new THREE.Group(); escA.add(e); e.position.set(0.085, -0.03, -0.02);
        const forma = (k) => { const q = new THREE.Shape(), a = 0.2 * k, b = 0.21 * k; q.moveTo(-a, b); q.lineTo(a, b); q.lineTo(a, 0.02 * k); q.quadraticCurveTo(a * 0.92, -0.2 * k, 0, -0.33 * k); q.quadraticCurveTo(-a * 0.92, -0.2 * k, -a, 0.02 * k); return q; };
        pieza(e, geo('escArtB', () => new THREE.ExtrudeGeometry(forma(1.09), { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }).rotateY(Math.PI / 2)), oro); pieza(e, geo('escArt', () => new THREE.ExtrudeGeometry(forma(1), { depth: 0.02, bevelEnabled: false }).rotateY(Math.PI / 2)), tab, 0.011, 0, 0);
        for (const [y, z] of [[0.1, -0.09], [0.1, 0.09], [-0.09, 0]]) { const c = new THREE.Group(); c.position.set(0.036, y, z); c.scale.setScalar(1.05); e.add(c); pieza(c, caja(0.01, 0.024, 0.09), oro); for (const k of [-1, 0, 1]) { pieza(c, cono(0.015, 0.045, 4), oro, 0, 0.032, k * 0.034, 0.4, 1, 1); pieza(c, esfera(6), oro, 0, 0.058, k * 0.034, 0.008); } } pieza(escA, cil(0.012, 0.012, 0.13, 8), cueroOsc, 0.045, 0, 0); }
      u.arma = { mano: conjunto(enM, escA), funda: p2, izq: true };
      if (cab) {   // almófar de malla y corona
        u.pelo.visible = false; tapaPelo(); R(u.craneo, geo('almofar' + !!conFoto, () => (conFoto ? capuchaAbierta(0.92, 0.135, 0.1) : capuchaAbierta(0.86, 0.135, 0.09))), mM, -0.004, 0, 0, 1.065, 1.05, 1.05); R(J.pecho, torno('almCue', [[0.2, 0.235], [0.17, 0.29], [0.115, 0.335], [0.1, 0.38], [0.108, 0.41]], 26), mM, 0, 0, 0, 0.9, 1, 1.05);
        const c = grupoRopa(g, J.cabeza, -0.008, 0.245, 0); c.rotation.z = 0.08; pieza(c, cil(0.176, 0.176, 0.045, 30, true), M(0xe9b824, { metal: 0.85, rugoso: 0.28, doble: true })); for (const y of [-0.022, 0.022]) pieza(c, toro(0.177, 0.006, 30), oro, 0, y, 0, 1, 1, 1, Math.PI / 2);
        for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, x = Math.cos(a) * 0.177, z = Math.sin(a) * 0.177; pieza(c, cono(0.028, k % 2 ? 0.05 : 0.085, 4), oro, x, k % 2 ? 0.045 : 0.06, z, 1, 1, 0.45, 0, -a + Math.PI / 2, 0); pieza(c, esfera(8), M([0xd01830, 0x2f7fe0][k % 2], { rugoso: 0.05, brillo: [0x500810, 0x0a2a60][k % 2] }), Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18, 0.014); }
      }
      break;
    }
    // =========================================================
    case 'monje':
    default: {
      const marron = T(0x6b4a2f, tinte * 0.35), tun = M(marron, { tela: true });
      col('camiseta', 0xc8b08a); mangaLarga(marron); pantalonLargo(0x4a3220); col('zapatos', 0x2a1d12); col('cint', 0x2a1d12);
      u.falda = R(J.cadera, torno('tunicaM', [[0.17, 0.08], [0.2, -0.1], [0.24, -0.35], [0.28, -0.62]], 22), tun, 0, 0, 0, EX * 1.05, 1, EZ * 0.98); u.falda.material.side = THREE.DoubleSide; u.falda.userData.noFusionar = true;
      R(J.pecho, geo('chalecoM', () => new THREE.LatheGeometry(crece(PECHO.slice(0, 6), 1.06).map(([r, y]) => new THREE.Vector2(r, y)), 20, Math.PI / 2 + 0.35, Math.PI * 2 - 0.7)), tun, 0, 0, 0, EX, 1, EZ).material.side = THREE.DoubleSide;
      R(J.pecho, toro(0.12, 0.05, 20), tun, -0.05, 0.3, 0, 1.1, 1, 1.4, Math.PI / 2 + 0.4);   // capucha bajada
      // espada de luz (la empuñadura en el cinturón)
      R(J.cadera, cil(0.018, 0.018, 0.2, 10), plata, 0.06, -0.04, 0.2, 1, 1, 1, 0, 0, 0.2);
      R(J.cadera, cil(0.021, 0.021, 0.03, 10), negroM, 0.06, 0.04, 0.2, 1, 1, 1, 0, 0, 0.2);
      const enM = grupoRopa(g, J.munecaD, 0, 0, 0); enM.userData.vivo = true; u.arma = { mano: enM, funda: new THREE.Group() };
      const hoja = pieza(enM, cil(0.014, 0.014, 0.8, 10), M(ac, { brillo: ac, brilloInt: 1.4 }), 0.0, 0.48, 0);
      pieza(enM, cil(0.02, 0.02, 0.16, 10), plata, 0.0, -0.02, 0.0);
      hoja.userData.noFusionar = true;
      break;
    }
  }
}
