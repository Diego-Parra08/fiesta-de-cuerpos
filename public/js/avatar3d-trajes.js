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
import { hacerMaterial, geo, esfera, torno, pieza, ropa, grupoRopa, escalar, S } from './avatar3d.js';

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
}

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
  const tapaPelo = () => { if (cab) u.peloArriba.visible = false; };
  // mangas largas: el antebrazo pasa a ser de la ropa
  const mangaLarga = (c) => { col('manga', c); col('antebrazo', c); };
  const pantalonLargo = (c) => { col('pantalon', c); col('pantInf', c); };
  // guantes: cambia el color de las manos
  const guantes = (c) => col('manos', c);
  // botas: tapan la espinilla de abajo
  const botas = (mat, alto = 0.2) => ambos((s, L) => { R(J['rodilla' + L], cil(0.062, 0.056, alto, 14), mat, 0.0, -0.38 + alto / 2, 0); R(J['tobillo' + L], esfera(12), mat, 0.05, -0.015, 0, 0.135, 0.07, 0.068); });
  // capa que cuelga de los hombros (se mueve con el viento al andar)
  const capa = (mat, largo = 0.95) => {
    const c = grupoRopa(g, J.pecho, -0.15, 0.27, 0); c.userData.vivo = true;
    const tela = new THREE.Mesh(geo('capa' + largo, () => { const gg = new THREE.PlaneGeometry(0.5, largo, 1, 6); gg.translate(0, -largo / 2, 0); const p = gg.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) * (1 + (-y) * 0.5)); p.setZ(k, -Math.pow(-y, 1.3) * 0.08); } gg.computeVertexNormals(); return gg; }), mat);
    tela.rotation.y = Math.PI / 2; c.add(tela); u.capa = c;
    mat.side = THREE.DoubleSide;
    return c;
  };
  u.capa = null; u.cola = null;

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
    case 'policia': {
      const azul = T(0x1f3a6e, tinte * 0.55), osc = T(0x0e1a33, tinte * 0.45);
      col('camiseta', azul); mangaLarga(azul); pantalonLargo(osc); col('zapatos', 0x111111); col('cint', 0x111111);
      const corb = M(T(0x7fb3ff, tinte * 0.4), { tela: true });
      R(J.pecho, caja(0.012, 0.26, 0.045), corb, 0.163, 0.13, 0, 1, 1, 1, 0, 0, -0.06);
      R(J.pecho, caja(0.014, 0.04, 0.05), corb, 0.162, 0.27, 0);
      const est = geo('estrella', () => { const sh = new THREE.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.014 : 0.032, a = -Math.PI / 2 + k * Math.PI / 5; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false }); });
      R(J.pecho, est, oro, 0.158, 0.19, -0.085, 1, 1, 1, 0, Math.PI / 2, 0);
      ambos((s) => R(J.pecho, caja(0.16, 0.022, 0.07), M(osc), 0, 0.275, s * 0.18, 1, 1, 1, s * 0.25, 0, 0));   // hombreras
      R(J.pecho, caja(0.03, 0.07, 0.035), negroM, 0.12, 0.22, 0.14);   // radio
      R(J.pecho, cil(0.004, 0.004, 0.06, 4), negroM, 0.12, 0.28, 0.14);
      R(J.cadera, caja(0.06, 0.1, 0.05), negroM, 0.02, 0.0, 0.2);        // funda
      R(J.cadera, caja(0.03, 0.04, 0.06), oro, 0.135, 0.065, 0);         // hebilla
      // botones de la camisa
      for (let k = 0; k < 3; k++) R(J.torso, esfera(6), oro, 0.135, 0.05 + k * 0.08, 0.02, 0.008);
      if (cab) {
        tapaPelo();
        const gorra = grupoRopa(g, J.cabeza, 0, 0.25, 0);
        pieza(gorra, cil(0.172, 0.168, 0.1, 24), M(osc), 0, 0.0, 0);
        pieza(gorra, cil(0.19, 0.175, 0.035, 24), M(T(0x14213d, tinte * 0.45)), 0.015, 0.065, 0, 1, 1, 1, 0, 0, -0.06);
        pieza(gorra, cil(0.11, 0.11, 0.012, 18, false), negroM, 0.13, -0.045, 0, 1.15, 1, 1.25, 0, 0, -0.3);
        pieza(gorra, cil(0.174, 0.174, 0.022, 24, true), M(0xffffff), 0, -0.035, 0);
        pieza(gorra, est, oro, 0.168, 0.015, -0.0, 1.1, 1.1, 1.1, 0, Math.PI / 2, 0);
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
      R(J.munecaD, cil(0.012, 0.012, 0.6, 8), oro, 0.0, 0.15, 0.0);
      R(J.munecaD, esfera(14), M(ac, { rugoso: 0.1, metal: 0.3, brillo: new THREE.Color(ac).multiplyScalar(0.25).getHex() }), 0.0, 0.47, 0, 0.04);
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
      const negro = T(0x141414, tinte * 0.25);
      col('camiseta', negro); mangaLarga(negro); pantalonLargo(negro); col('zapatos', 0x111111); col('cint', ac); guantes(negro);
      R(J.cadera, toro(0.165, 0.035, 26), M(ac, { tela: true }), 0, 0.065, 0, EX * 1.03, EZ * 1.02, 1, Math.PI / 2);
      R(J.cadera, caja(0.03, 0.15, 0.05), M(ac, { tela: true }), -0.1, 0.0, 0.12, 1, 1, 1, 0.4, 0, 0);
      // vendas en brazos y piernas
      ambos((s, L) => { for (let k = 0; k < 3; k++) R(J['codo' + L], toro(0.045, 0.006, 12), M(0x2a2a2a), 0, -0.08 - k * 0.05, 0, 1, 1, 1, Math.PI / 2 + 0.3); for (let k = 0; k < 3; k++) R(J['rodilla' + L], toro(0.058, 0.007, 12), M(0x2a2a2a), 0, -0.2 - k * 0.05, 0, 1, 1, 1, Math.PI / 2 + 0.3); });
      // katana a la espalda
      const kat = grupoRopa(g, J.pecho, -0.18, 0.12, 0); kat.rotation.x = 0.7;
      pieza(kat, cil(0.015, 0.015, 0.75, 8), negroM, 0, 0, 0);
      pieza(kat, cil(0.032, 0.032, 0.01, 12), oro, 0, 0.38, 0);
      pieza(kat, cil(0.013, 0.013, 0.18, 8), M(ac), 0, 0.48, 0);
      if (conFoto) {
        // con foto: solo la cinta en la frente
        R(u.craneo, toro(0.158, 0.015, 30), M(ac, { tela: true }), 0, 0.085, 0, 1, 1, 1, Math.PI / 2);
      } else if (cab) {
        // capucha que tapa todo menos los ojos
        const cap = M(negro, { tela: true });
        R(u.craneo, geo('capuchaN', () => new THREE.SphereGeometry(0.168, 24, 16, 0, Math.PI * 2, 0, 1.55)), cap, 0, 0, 0);
        R(u.craneo, geo('mascaraN', () => new THREE.SphereGeometry(0.169, 24, 12, 0, Math.PI * 2, 1.68, 1.2)), cap, 0, 0, 0);
        R(u.craneo, esfera(14), cap, 0.035, -0.075, 0, 0.126, 0.1, 0.13);
        u.pelo.visible = false;
        R(u.craneo, toro(0.17, 0.015, 30), M(ac, { tela: true }), 0, 0.085, 0, 1, 1, 1, Math.PI / 2);
        ambos((s) => R(u.craneo, caja(0.012, 0.18, 0.03), M(ac, { tela: true }), -0.17, 0.0, s * 0.03, 1, 1, 1, s * 0.3, 0, -0.3));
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
      R(J.cadera, torno('tunica', [[0.17, 0.08], [0.2, -0.1], [0.26, -0.35], [0.32, -0.6]], 22), tun, 0, 0, 0, EX * 1.05, 1, EZ * 0.98).material.side = THREE.DoubleSide;
      ambos((s, L) => R(J['codo' + L], cil(0.06, 0.1, 0.16, 14, true), tun, 0, -0.2, 0));     // mangas acampanadas
      for (let k = 0; k < 16; k++) { const a = k * 2.4, y = -0.05 - (k % 6) * 0.09, r = 0.2 + (-y) * 0.2; R(J.cadera, esfera(6), M(0xffd23f, { brillo: 0x553300 }), Math.cos(a) * r * EX * 1.07, y, Math.sin(a) * r * EZ, 0.012); }
      // bastón con bola brillante
      R(J.munecaD, cil(0.018, 0.014, 1.5, 8), M(0x6b4a2a, { rugoso: 0.8 }), 0.0, -0.02, 0.0);
      R(J.munecaD, esfera(16), M(ac, { rugoso: 0.05, brillo: ac, brilloInt: 0.7 }), 0.0, 0.76, 0, 0.06);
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
      musculos(g, R, M, 1.3, pielG);
      // correas cruzadas
      R(J.pecho, toro(0.205, 0.018, 26, Math.PI), cuero, 0.0, 0.14, 0, EX * 1.02, 1.1, EZ, 0, 0, 0.6);
      R(J.pecho, esfera(10), oro, 0.155, 0.16, 0.06, 0.028, 0.028, 0.01);
      // faldón de tiras de cuero
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; R(J.cadera, caja(0.012, 0.22, 0.06), k % 2 ? cuero : cueroOsc, Math.cos(a) * 0.15, -0.09, Math.sin(a) * 0.19, 1, 1, 1, 0, -a, 0); }
      R(J.cadera, toro(0.168, 0.035, 26), M(0x5a3a1e), 0, 0.065, 0, EX * 1.04, EZ * 1.02, 1, Math.PI / 2);
      // brazal de metal (brazo derecho) y muñequeras
      for (let k = 0; k < 5; k++) R(J.hombroD, cil(0.07, 0.068, 0.05, 14), plata, 0, -0.05 - k * 0.048, 0);
      ambos((s, L) => R(J['codo' + L], cil(0.05, 0.048, 0.08, 12), cuero, 0, -0.2, 0));
      // sandalias con tiras
      ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['rodilla' + L], toro(0.05, 0.008, 12), cuero, 0, -0.22 - k * 0.04, 0, 1, 1, 1, Math.PI / 2); });
      // escudo rectangular a la espalda
      R(J.pecho, geo('scutum', () => { const gg = new THREE.CylinderGeometry(0.5, 0.5, 0.6, 16, 1, true, -0.45, 0.9); return gg; }), M(ac, { rugoso: 0.5, doble: true }), 0.24, 0.12, 0, 1, 1, 1, 0, -Math.PI / 2, 0).material.side = THREE.DoubleSide;
      if (cab) {
        tapaPelo();
        const h = grupoRopa(g, J.cabeza, 0, Y0, 0);
        pieza(h, cupula(0.18), oro, 0, 0, 0, 1, 1.05, 1);
        pieza(h, cil(0.2, 0.22, 0.03, 22), oro, -0.02, -0.01, 0);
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
      R(J.munecaD, cil(0.012, 0.012, 0.18, 8), negroM, 0.0, -0.1, 0);
      R(J.munecaD, cil(0.11, 0.09, 0.03, 20), M(0x2a2a2a, { metal: 0.6, rugoso: 0.4 }), 0.0, -0.3, 0, 1, 1, 1, 0, 0, Math.PI / 2);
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
        pieza(h, geo('capuchaD', () => new THREE.SphereGeometry(0.175, 24, 14, 0, Math.PI * 2, 0, 1.55)), vM, 0, 0, 0);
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
    case 'chica': {
      // chica de fiesta: figura de reloj de arena (cintura fina, caderas), vestido
      // ajustado con vuelo, melena larga y brillante, tacones finos y maquillaje
      const piel = u.m.piel.color.getHex();
      const vest = T(0xd63a7a, tinte * 0.7), vestM = M(vest, { tela: true, doble: true, rugoso: 0.45 });
      const brillo = M(vest, { rugoso: 0.25, metal: 0.15 });
      col('camiseta', vest); col('manga', piel); col('pantalon', piel); col('pantInf', piel); col('zapatos', 0x151515); col('cint', vest);
      col('boca', 0xd81b60);
      // silueta de reloj de arena: cintura estrecha (la cadera del muñeco se estrecha
      // y la falda le da la curva), pecho y hombros más finos, piernas juntas
      const CX = 0.76, CZ = 0.74;
      escalar(g, J.cadera, CX, 1, CZ);
      escalar(g, J.torso, 0.9 / CX, 1, 0.86 / CZ);
      escalar(g, J.cuello, 1 / 0.9, 1, 1 / 0.86);
      escalar(g, J.hombroI, 0.82, 1, 0.82); escalar(g, J.hombroD, 0.82, 1, 0.82);
      escalar(g, J.musloI, 0.94 / CX, 1, 0.94 / CZ); escalar(g, J.musloD, 0.94 / CX, 1, 0.94 / CZ);
      escalar(g, J.tobilloI, 0.78, 0.9, 0.72); escalar(g, J.tobilloD, 0.78, 0.9, 0.72);
      // busto discreto bajo el vestido
      R(J.pecho, torno('cuerpoChica', [[0.118, -0.12], [0.135, -0.06], [0.15, -0.03], [0.168, 0.05], [0.205, 0.13], [0.207, 0.18], [0.185, 0.24], [0.15, 0.28], [0.09, 0.305], [0.0, 0.312]], 26), vestM, 0.012, 0, 0, EX * 1.04, 1, EZ * 0.96);   // curva del pecho y talle
      ambos((s) => R(J.pecho, caja(0.012, 0.12, 0.018), vestM, 0.01, 0.3, s * 0.105, 1, 1, 1, s * 0.1, 0, 0));   // tirantes finos
      // cintura marcada con un cinturón fino brillante
      R(J.cadera, toro(0.15, 0.009, 26), oro, 0, 0.12, 0, EX * 1.02, EZ * 1.02, 1, Math.PI / 2);
      // falda: se ciñe a las caderas y abre con vuelo hasta medio muslo
      R(J.cadera, torno('faldaChica', [[0.15, 0.12], [0.185, 0.02], [0.2, -0.08], [0.215, -0.2], [0.25, -0.33], [0.255, -0.345]], 28), vestM, 0, 0, 0, EX * 1.12 / CX, 1, EZ * 1.06 / CZ);
      R(J.cadera, toro(0.252, 0.006, 28), brillo, 0, -0.338, 0, EX * 1.12 / CX, EZ * 1.06 / CZ, 1, Math.PI / 2);
      // tacones finos
      ambos((s, L) => { R(J['tobillo' + L], cil(0.01, 0.006, 0.08, 8), negroM, -0.075, -0.045, 0); R(J['tobillo' + L], toro(0.045, 0.006, 14), M(0x151515, { rugoso: 0.2, metal: 0.3 }), 0, 0.02, 0, 1, 1, 1, Math.PI / 2); });
      // pulseras y bolso de mano
      R(J.codoI, toro(0.035, 0.006, 14), oro, 0, -0.22, 0, 1, 1, 1, Math.PI / 2);
      R(J.codoI, toro(0.035, 0.004, 14), oro, 0, -0.2, 0, 1, 1, 1, Math.PI / 2);
      const bolso = grupoRopa(g, J.munecaD, 0, -0.06, 0);
      pieza(bolso, caja(0.04, 0.09, 0.14), M(0x111111, { rugoso: 0.25, metal: 0.3 }), 0, -0.09, 0);
      pieza(bolso, toro(0.045, 0.004, 12, Math.PI), oro, 0, -0.04, 0, 1, 1, 1, 0, Math.PI / 2, 0);
      // melena larga y lisa (su propio pelo, no el peinado normal)
      const pelo = M(u.m.pelo.color.getHex(), { rugoso: 0.35 });
      u.pelo.visible = false;
      const casco = geo('cascoMelena' + S(24), () => new THREE.SphereGeometry(1, S(28), S(16), 0, Math.PI * 2, 0, 1.45));
      R(u.craneo, casco, pelo, -0.012, 0.0, 0, 0.17, 0.182, 0.172, 0, 0, conFoto ? 0.62 : 0.5);
      // flequillo de lado (sin foto) o raya en medio enmarcando la cara (con foto)
      if (!conFoto) R(u.craneo, esfera(16), pelo, 0.1, 0.115, -0.03, 0.075, 0.042, 0.12, 0.35, 0, -0.55);
      ambos((s) => {
        // mechones que caen por delante de los hombros
        R(u.craneo, esfera(14), pelo, 0.02, -0.06, s * 0.14, 0.05, 0.16, 0.05, 0, 0, 0.12);
        R(u.craneo, esfera(12), pelo, 0.035, -0.24, s * 0.14, 0.045, 0.1, 0.05, 0, 0, 0.25);
      });
      // melena por la espalda, con ondas al final
      R(u.craneo, esfera(18), pelo, -0.085, -0.12, 0, 0.1, 0.23, 0.165);
      for (let k = -2; k <= 2; k++) R(u.craneo, esfera(10), pelo, -0.085 + Math.abs(k) * 0.012, -0.33, k * 0.055, 0.06, 0.07, 0.04);
      if (!conFoto) {
        // maquillaje: pestañas largas, sombra de ojos, colorete y labios brillantes
        ambos((s) => {
          for (let k = 0; k < 3; k++) R(u.craneo, caja(0.003, 0.018, 0.004), negroM, 0.152, 0.062, s * (0.042 + k * 0.01), 1, 1, 1, s * (0.3 + k * 0.25), 0, 0.3);
          R(u.craneo, esfera(10), M(0xb565a7, { rugoso: 0.5 }), 0.137, 0.058, s * 0.054, 0.012, 0.009, 0.022);
          R(u.craneo, esfera(8), M(0xff8fa3, { rugoso: 0.8 }), 0.138, -0.03, s * 0.085, 0.02, 0.014, 0.01);
        });
      }
      ambos((s) => { R(u.craneo, esfera(8), oro, 0.0, -0.06, s * 0.152, 0.01); R(u.craneo, toro(0.012, 0.0025, 12), oro, 0.0, -0.078, s * 0.152, 1, 1, 1, 0, Math.PI / 2, 0); });   // pendientes de aro
      break;
    }
    // =========================================================
    case 'hombrelobo': {
      const pelaje = 0x6b5a4a, pelajeM = M(pelaje, { rugoso: 1, tela: true });
      for (const k of ['manos', 'antebrazo', 'pantInf']) col(k, pelaje);
      col('zapatos', pelaje);
      const cuadros = textura('cuadrosLobo' + hex(ac), (c, n) => { c.fillStyle = hex(new THREE.Color(ac).multiplyScalar(0.5)); c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let k = 0; k < 4; k++) { c.fillRect(k * 32, 0, 12, n); c.fillRect(0, k * 32, n, 12); } }, [3, 3]);
      for (const k of ['camiseta', 'manga']) { m[k].map = cuadros; m[k].userData.mapaTraje = true; m[k].needsUpdate = true; col(k, 0xffffff); }
      col('pantalon', 0x34508c);
      // camisa y pantalón rotos (flecos), pelo saliendo por todas partes
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; R(J.torso, cono(0.03, 0.07, 3), M(new THREE.Color(ac).multiplyScalar(0.5).getHex(), { tela: true }), Math.cos(a) * 0.15, -0.04, Math.sin(a) * 0.18, 1, 1, 1, Math.PI, 0, 0); }
      ambos((s, L) => { for (let k = 0; k < 5; k++) R(J['muslo' + L], cono(0.025, 0.07, 3), M(0x34508c), Math.cos(k * 1.26) * 0.075, -0.33, Math.sin(k * 1.26) * 0.075, 1, 1, 1, Math.PI, 0, 0); });
      R(J.pecho, esfera(14), pelajeM, 0.11, 0.2, 0, 0.07, 0.1, 0.12);
      ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['muneca' + L], cono(0.008, 0.03, 5), M(0xeeeeee, { rugoso: 0.3 }), 0.0 + (k - 1.5) * 0.002, -0.13, (k - 1.5) * 0.014, 1, 1, 1, Math.PI, 0, 0); });   // garras
      // cola
      u.cola = [];
      let padre = grupoRopa(g, J.cadera, -0.15, -0.02, 0); padre.userData.vivo = true;
      for (let k = 0; k < 4; k++) { const seg = new THREE.Group(); seg.position.set(k ? -0.09 : 0, k ? -0.02 : 0, 0); padre.add(seg); pieza(seg, esfera(10), pelajeM, -0.05, 0, 0, 0.07, 0.05 - k * 0.006, 0.05 - k * 0.006); u.cola.push(seg); padre = seg; }
      if (cab) {
        tapaPelo(); u.pelo.visible = false;
        const cab2 = grupoRopa(g, J.cabeza, 0, 0.15, 0); cab2.scale.set(0.97, 1, 0.93);
        pieza(cab2, geo('loboCasco', () => new THREE.SphereGeometry(0.18, 24, 16, 0, Math.PI * 2, 0, 1.45)), pelajeM, -0.01, 0.0, 0, 1, 1.05, 1);
        ambos((s) => { pieza(cab2, cono(0.05, 0.12, 6), pelajeM, -0.02, 0.2, s * 0.09, 1, 1, 0.6, s * 0.3, 0, 0); pieza(cab2, cono(0.03, 0.07, 6), M(0xc79a8a), -0.01, 0.195, s * 0.09, 1, 1, 0.4, s * 0.3, 0, 0); });
        ambos((s) => pieza(cab2, esfera(12), pelajeM, 0.03, -0.06, s * 0.14, 0.06, 0.09, 0.04));   // patillas peludas
        if (!conFoto) {
          u.cara.visible = false;
          pieza(cab2, esfera(16), pelajeM, 0.0, -0.02, 0, 0.165, 0.16, 0.16);
          pieza(cab2, geo('hocico', () => new THREE.CylinderGeometry(0.05, 0.08, 0.14, 12)), pelajeM, 0.17, -0.05, 0, 1, 1, 1, 0, 0, -Math.PI / 2 + 0.1);
          pieza(cab2, esfera(10), negroM, 0.245, -0.04, 0, 0.022);
          ambos((s) => { pieza(cab2, esfera(10), M(0xffd23f, { brillo: 0x664400 }), 0.14, 0.04, s * 0.06, 0.02); pieza(cab2, cono(0.008, 0.03, 5), M(0xffffff), 0.215, -0.1, s * 0.03, 1, 1, 1, Math.PI, 0, 0); });
        } else {
          ambos((s) => pieza(cab2, cono(0.007, 0.025, 5), M(0xffffff), 0.16, -0.085, s * 0.025, 1, 1, 1, Math.PI, 0, 0));   // colmillos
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
      const pielZ = 0x8fae7a;
      for (const k of ['piel', 'manos', 'antebrazo']) col(k, pielZ);
      col('camiseta', T(0x6b6b5a, tinte * 0.4)); col('manga', T(0x6b6b5a, tinte * 0.4)); col('pantalon', 0x3a3a48); col('pantInf', 0x3a3a48); col('zapatos', 0x3a2a1a);
      // ropa hecha jirones
      const tela = M(T(0x6b6b5a, tinte * 0.4), { tela: true });
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; R(J.torso, cono(0.03, 0.08, 3), tela, Math.cos(a) * 0.15, -0.05, Math.sin(a) * 0.18, 1, 1, 1, Math.PI, 0, 0); }
      ambos((s, L) => { for (let k = 0; k < 4; k++) R(J['rodilla' + L], cono(0.022, 0.06, 3), M(0x3a3a48), Math.cos(k * 1.6) * 0.06, -0.12, Math.sin(k * 1.6) * 0.06, 1, 1, 1, Math.PI, 0, 0); });
      ambos((s) => R(J.pecho, caja(0.012, 0.05, 0.008), M(0x6a1010), 0.163, 0.14 + s * 0.03, -0.05 + s * 0.01, 1, 1, 1, 0.5 * s, 0, 0));   // cicatrices
      R(J.codoD, caja(0.012, 0.012, 0.05), M(0x6a1010), 0.045, -0.12, 0);
      // la cara se pone verdosa (también la foto)
      if (u.decal) u.decal.material.color.setHex(0xb6d1a2);
      if (!conFoto) ambos((s) => R(u.craneo, esfera(10), M(0x3a4a2a, { rugoso: 1 }), 0.12, 0.025, s * 0.055, 0.012, 0.04, 0.04));   // ojeras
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
    case 'monje':
    default: {
      const marron = T(0x6b4a2f, tinte * 0.35), tun = M(marron, { tela: true });
      col('camiseta', 0xc8b08a); mangaLarga(marron); pantalonLargo(0x4a3220); col('zapatos', 0x2a1d12); col('cint', 0x2a1d12);
      R(J.cadera, torno('tunicaM', [[0.17, 0.08], [0.2, -0.1], [0.24, -0.35], [0.28, -0.62]], 22), tun, 0, 0, 0, EX * 1.05, 1, EZ * 0.98).material.side = THREE.DoubleSide;
      R(J.pecho, geo('chalecoM', () => new THREE.LatheGeometry(crece(PECHO.slice(0, 6), 1.06).map(([r, y]) => new THREE.Vector2(r, y)), 20, Math.PI / 2 + 0.35, Math.PI * 2 - 0.7)), tun, 0, 0, 0, EX, 1, EZ).material.side = THREE.DoubleSide;
      R(J.pecho, toro(0.12, 0.05, 20), tun, -0.05, 0.3, 0, 1.1, 1, 1.4, Math.PI / 2 + 0.4);   // capucha bajada
      // espada de luz (la empuñadura en el cinturón)
      R(J.cadera, cil(0.018, 0.018, 0.2, 10), plata, 0.06, -0.04, 0.2, 1, 1, 1, 0, 0, 0.2);
      R(J.cadera, cil(0.021, 0.021, 0.03, 10), negroM, 0.06, 0.04, 0.2, 1, 1, 1, 0, 0, 0.2);
      const hoja = R(J.munecaD, cil(0.014, 0.014, 0.8, 10), M(ac, { brillo: ac, brilloInt: 1.4 }), 0.0, 0.48, 0);
      R(J.munecaD, cil(0.02, 0.02, 0.16, 10), plata, 0.0, -0.02, 0.0);
      hoja.userData.noFusionar = true;
      break;
    }
  }
}
