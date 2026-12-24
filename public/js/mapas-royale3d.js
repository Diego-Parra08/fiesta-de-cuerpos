// ============================================================
//  mapas-royale3d.js — Los escenarios del BATTLE ROYALE
// ------------------------------------------------------------
//  Igual que mapas3d.js: el servidor manda cajas y aquí se visten.
//  Lo nuevo son las CASAS por dentro y por fuera (puertas, ventanas,
//  escaleras, muebles, tejados), el terreno con relieve de la montaña,
//  la muralla y la ciudad.
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { alturaTerreno } from './compartido/bandera.mjs';
import { Obra, geoRoca, geoCopa, suelo, horizonte, cielo, sombrasFijas, llama, humo, estandarte, azarDe, textura } from './obra3d.js';
import { PIEZAS as DE_ANTES, m, arbol, cocheRoto, autobus, inflar, agua, chorros, matas, piedrecitas, manchas, camino, porElBorde, escalera, rueda, tonel, libre } from './mapas3d.js';

const esfera = new THREE.SphereGeometry(1, 12, 9), dode = new THREE.IcosahedronGeometry(1, 0), octa = new THREE.OctahedronGeometry(1, 0), toro = new THREE.TorusGeometry(1, 0.12, 6, 20);
const PI = Math.PI;

// ---- geometrías con la parte de arriba inclinada (de 1 x 1 x 1, apoyadas en y = 0) ----
const _cunas = {};
function cuna() {      // rampa: sube hacia +x
  if (_cunas.r) return _cunas.r; const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 1); s.closePath(); return (_cunas.r = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5));
}
function hastial() {   // triángulo de los lados del tejado
  if (_cunas.h) return _cunas.h; const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath(); return (_cunas.h = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5));
}

// ---- cómo es cada estilo de casa: pared, zócalo, carpintería, contraventanas y tejado ----
const EST = [
  { mat: 'pared', c: 0xffe9c2, zoc: 0xb9a58c, mad: 0x8a5f3c, con: 0x4f8a6b, tej: 0xe07a52 },
  { mat: 'pared', c: 0xb9e0f2, zoc: 0x8b97a0, mad: 0xffffff, con: 0x3f6f9c, tej: 0x6c7c92 },
  { mat: 'ladrillo', c: 0xe9a184, zoc: 0xb8b0a4, mad: 0xf2ece0, con: null, tej: 0x8a5a4c },
  { mat: 'tabla', c: 0xd79a62, zoc: 0x9a938a, mad: 0x6e4526, con: 0xb8433c, tej: 0x7a5238 },
  { mat: 'sillar', c: 0xe6dcc6, zoc: 0xb5aa94, mad: 0x7a5a3c, con: null, tej: 0x64707e },
  { mat: 'pared', c: 0xffc0a0, zoc: 0xb28d7a, mad: 0xfff4e2, con: 0x8b5fa8, tej: 0xc75f4a },
  { mat: 'pared', c: 0xfff3da, zoc: 0xa79a86, mad: 0x5b3b24, con: 0x5b3b24, tej: 0xb0563a, vigas: true },
  { mat: 'pared', c: 0xf4f8fb, zoc: 0x3f8fd0, mad: 0x3a4450, con: null, tej: 0x6c7c92 },
  { mat: 'tabla', c: 0xc9483c, zoc: 0x8d8478, mad: 0xf6efe4, con: null, tej: 0x5f6b72 },
  { mat: 'sillar', c: 0xf3ecff, zoc: 0xd9cfe6, mad: 0xffffff, con: null, tej: 0x7f63c4 },
];
const tono = (col, k) => new THREE.Color(col).multiplyScalar(k).getHex();

export function construirRoyale(E, mapa) {
  const id = mapa.id, tema = mapa.tema, W = m(mapa.ancho), H = m(mapa.alto), az = azarDe(id.length * 977 + 13), O = new Obra(), A = new Obra();
  E.vivos = []; E.camera.far = 460; E.camera.updateProjectionMatrix();
  const dir = cielo(E, tema, W, H), c = { E, O, A, mapa, W, H, az, tema, id, nieve: (y) => id === 'montana' && y > 7 };
  ({ montana, muralla, laberinto, ciudad })[id](c);
  // suelo de tarima (o baldosas) dentro de cada casa
  for (const q of mapa.casas) O.caja(q.e === 7 || q.e === 4 ? 'adoquin' : 'tabla', m(q.x), m(q.z || 0) + 0.012, m(q.y), m(q.w) - 0.04, 0.02, m(q.h) - 0.04, { tam: q.e === 7 ? 1.6 : 2, color: q.e === 7 ? 0xdfe4e8 : q.e === 4 ? 0xd8cdb8 : 0xd9a873, ao: 0 });
  for (const r of mapa.cajas) {
    const f = PIEZAS[r.t] || DE_ANTES[r.t] || DE_ANTES.pared, y0 = m(r.z0 || 0), y1 = m(r.z1), azr = azarDe(Math.round(r.x * 7 + r.y * 131 + (r.z0 || 0)));
    // las piezas de siempre se dibujan desde el suelo: si esta está más alta (montaña, un primer piso), se sube entera
    if (!PIEZAS[r.t] && y0 > 0.05) f(subir(c, y0), r, m(r.x), m(r.y), m(r.w), m(r.h), 0, y1 - y0, azr); else f(c, r, m(r.x), m(r.y), m(r.w), m(r.h), y0, y1, azr);
  }
  for (const s of mapa.escaleras || []) escalera(s.z0 ? subir(c, m(s.z0)) : c, s.z0 ? { ...s, z1: s.z1 - s.z0 } : s);
  O.terminar(E, { trozos: [W, H, 4, 4], pila: true }); A.terminar(E, { sombra: false, trozos: [W, H, 3, 3], adorno: 0.5, pila: true });
  sombrasFijas(E, W, H, dir, { color: tema.luz, ...({ ciudad: { fuerza: 2.5, ambiente: 2.0, cieloC: 0xe6f0ff, sueloC: 0xa49a90 }, muralla: { fuerza: 2.6, ambiente: 1.9, cieloC: 0xf0e8ff, sueloC: 0xa59a70 }, laberinto: { fuerza: 2.3, ambiente: 1.95, cieloC: 0xf0e4ff, sueloC: 0x9a8c84 }, montana: { fuerza: 2.5, ambiente: 1.95, cieloC: 0xe8f2ff, sueloC: 0x93a08a } })[id] });
}
// ============================================================
//  Escenario de un minijuego: las mismas piezas, con su suelo y su
//  borde (op.suelo, op.borde) y piezas propias (op.piezas)
// ============================================================
export function construirMini(E, mapa, op) {
  const tema = mapa.tema, W = m(mapa.ancho), H = m(mapa.alto), az = azarDe((mapa.semilla || 7) * 977 + 13), O = new Obra(), A = new Obra();
  E.vivos = []; E.camera.far = 460; E.camera.fov = op.fov || 66; E.camera.updateProjectionMatrix();
  const dir = cielo(E, tema, W, H), c = { E, O, A, mapa, W, H, az, tema, id: mapa.id, nieve: () => false }, P = op.piezas || {};
  op.fondo(c); const sueltas = [], OB = new Obra();
  mapa.cajas.forEach((r, i) => {
    const f = P[r.t] || PIEZAS[r.t] || DE_ANTES[r.t] || DE_ANTES.pared, y0 = m(r.z0 || 0), y1 = m(r.z1), azr = azarDe(Math.round(r.x * 7 + r.y * 131 + (r.z0 || 0)));
    if (r.ob) { P[r.t]({ ...c, O: OB, A: OB }, r, m(r.x), m(r.y), m(r.w), m(r.h), y0, y1, azr); return; }     // objetos del escondite: sin sombra, igual que los que se mueven
    // las que se mueven o se rompen van cada una por su lado
    if (r.mov) { const g = new THREE.Group(), o = new Obra(), c2 = { ...c, O: o, A: o }; f(y0 > 0.05 && !P[r.t] && !PIEZAS[r.t] ? subir(c2, y0) : c2, r, 0, 0, m(r.w), m(r.h), y0 > 0.05 && !P[r.t] && !PIEZAS[r.t] ? 0 : y0, y0 > 0.05 && !P[r.t] && !PIEZAS[r.t] ? y1 - y0 : y1, azr); o.terminar({ mundo: g }, { sombra: false }); g.position.set(m(r.x), 0, m(r.y)); E.mundo.add(g); sueltas.push({ i, g }); return; }
    if (!P[r.t] && !PIEZAS[r.t] && y0 > 0.05) f(subir(c, y0), r, m(r.x), m(r.y), m(r.w), m(r.h), 0, y1 - y0, azr); else f(c, r, m(r.x), m(r.y), m(r.w), m(r.h), y0, y1, azr);
  });
  for (const s of mapa.escaleras || []) escalera(s.z0 ? subir(c, m(s.z0)) : c, s.z0 ? { ...s, z1: s.z1 - s.z0 } : s);
  op.despues?.(c); const G = W > 60 ? 4 : 2;
  O.terminar(E, { trozos: [W, H, G, G], pila: true }); OB.terminar(E, { sombra: false, trozos: [W, H, G, G], pila: true }); A.terminar(E, { sombra: false, adorno: 0.5, pila: true });
  sombrasFijas(E, W, H, dir, { color: tema.luz, fuerza: 2.5, ambiente: 1.95, cieloC: 0xe8f2ff, sueloC: 0xa49a90, ...(op.luz || {}) });
  return sueltas;
}
export { PIEZAS, EST, grano, lejos, suelo, horizonte, porElBorde, matas, manchas, camino, arbol, agua, Obra, azarDe, textura };
// el mismo contexto, pero con todo más arriba
function subir(c, y) { const q = (o) => ({ caja: (a, x, yy, ...r) => o.caja(a, x, yy + y, ...r), cil: (a, x, yy, ...r) => o.cil(a, x, yy + y, ...r), malla: (a, g, x, yy, ...r) => o.malla(a, g, x, yy + y, ...r) }); return { ...c, O: q(c.O), A: q(c.A), alza: (c.alza || 0) + y }; }

// n escalones de una rampa f ('x+', 'x-', 'y+', 'y-')
function escalones(c, r, x, z, w, d, yb, y1, n, mat, op, macizo = true) {
  const enX = r.f[0] === 'x', s = r.f[1] === '+' ? 1 : -1, L = enX ? w : d, paso = L / n, h = (y1 - yb) / n;
  for (let k = 0; k < n; k++) { const f = s * (-L / 2 + (k + 0.5) * paso), alto = macizo ? h * (k + 1) : h * 1.0; c.O.caja(mat, x + (enX ? f : 0), yb + h * (k + 1) - alto, z + (enX ? 0 : f), enX ? paso + 0.01 : w, alto, enX ? d : paso + 0.01, { ao: 0, ...op }); if (op.canto) c.O.caja(op.canto, x + (enX ? f - s * paso / 2 : 0), yb + h * (k + 1) - 0.035, z + (enX ? 0 : f - s * paso / 2), enX ? 0.07 : w + 0.03, 0.045, enX ? d + 0.03 : 0.07, { ao: 0, color: op.colorCanto || 0xffffff }); }
}

const PIEZAS = {
  // ============================================================
  //  Casas
  // ============================================================
  cm(c, r, x, z, w, d, y0, y1, az) {
    const e = EST[r.e || 0], hz = r.l === 'n' || r.l === 's' || (!r.l && w >= d), o = c.O, s = r.l === 'n' || r.l === 'o' ? -1 : 1, col = tono(e.c, 0.96 + az() * 0.06);
    o.caja(e.mat, x, y0, z, w, y1 - y0, d, { tam: e.mat === 'tabla' ? 2.2 : 2.7, color: col, ao: y0 < 0.1 ? 0.25 : 0 });
    const L = hz ? w : d, g = hz ? d : w, fuera = s * (g / 2);
    if (y0 - (c.baseCasa || 0) < 4 && r.l) o.caja(r.e === 7 ? 'liso' : 'sillar', x + (hz ? 0 : fuera), y0, z + (hz ? fuera : 0), hz ? L + 0.02 : 0.1, 0.42, hz ? 0.1 : L + 0.02, { tam: 1.4, color: e.zoc, ao: 0 });
    if (e.vigas) {     // entramado: postes en las puntas, travesaños y alguna diagonal
      const q = fuera + s * 0.02, P = (f, y, l, h, ro = 0) => o.caja('tabla', x + (hz ? f : q), y, z + (hz ? q : f), hz ? l : 0.08, h, hz ? 0.08 : l, { color: e.mad, tam: 1.2, ao: 0, ...(hz ? { rz: ro } : { rx: -ro }) });
      for (const k of [-1, 1]) P(k * (L / 2 - 0.09), y0, 0.18, y1 - y0); P(0, y1 - 0.2, L, 0.2); P(0, y0 + 1.25, L, 0.14); if (L > 1.9) { const l = Math.min(1.7, L * 0.7), a = Math.atan2(1.3, l) * (az() < 0.5 ? 1 : -1); P(0, y0 + 2.0, Math.hypot(1.3, l), 0.13, a); }
    } else if (r.e === 3 || r.e === 8) for (const k of [-1, 1]) o.caja('tabla', x + (hz ? k * (L / 2 - 0.08) : fuera), y0, z + (hz ? fuera : k * (L / 2 - 0.08)), hz ? 0.18 : 0.1, y1 - y0, hz ? 0.1 : 0.18, { color: e.mad, tam: 1.2, ao: 0 });
    // de vez en cuando, algo colgado por dentro: un cuadro
    if (r.l && L > 1.8 && az() < 0.5) { const q = -s * (g / 2 + 0.02), f = (az() - 0.5) * (L - 1.4), cc = [0xe63946, 0x457b9d, 0xf4a261, 0x2a9d8f][az() * 4 | 0]; o.caja('tabla', x + (hz ? f : q), y0 + 1.35, z + (hz ? q : f), hz ? 0.8 : 0.04, 0.6, hz ? 0.04 : 0.8, { color: 0x7a5230, ao: 0 }); o.caja('liso', x + (hz ? f : q * 1.0 - s * 0.022), y0 + 1.41, z + (hz ? q - s * 0.022 : f), hz ? 0.68 : 0.02, 0.48, hz ? 0.02 : 0.68, { color: cc, ao: 0 }); }
  },
  cv(c, r, x, z, w, d, y0, y1, az) {
    // ventana: antepecho, marco, alféizar y contraventanas (o macetas)
    const e = EST[r.e || 0], hz = r.l === 'n' || r.l === 's', o = c.O, s = r.l === 'n' || r.l === 'o' ? -1 : 1, L = hz ? w : d, g = hz ? d : w, T = y0 + m(118), q = s * g / 2;
    o.caja(e.mat, x, y0, z, w, y1 - y0, d, { tam: e.mat === 'tabla' ? 2.2 : 2.7, color: e.c, ao: y0 < 0.1 ? 0.25 : 0 });
    if (y0 < 4) o.caja(r.e === 7 ? 'liso' : 'sillar', x + (hz ? 0 : q), y0, z + (hz ? q : 0), hz ? L + 0.02 : 0.1, 0.42, hz ? 0.1 : L + 0.02, { tam: 1.4, color: e.zoc, ao: 0 });
    const P = (f, y, l, h, gr, col, mat = 'tabla', off = 0) => o.caja(mat, x + (hz ? f : off), y, z + (hz ? off : f), hz ? l : gr, h, hz ? gr : l, { color: col, tam: 1.2, ao: 0 });
    for (const k of [-1, 1]) P(k * (L / 2 - 0.07), y1, 0.14, T - y1, g + 0.05, e.mad); P(0, T - 0.12, L, 0.12, g + 0.05, e.mad); P(0, y1 - 0.02, L + 0.12, 0.08, g + 0.2, r.e === 7 ? 0xdfe4e8 : tono(e.zoc, 1.1), 'sillar');
    if (e.con) for (const k of [-1, 1]) P(k * (L / 2 + 0.2), y1 - 0.02, 0.4, T - y1, 0.06, e.con, 'tabla', q + s * 0.05);
    else if (r.e === 2 || r.e === 7) P(0, T - 0.02, L + 0.2, 0.14, 0.1, r.e === 7 ? 0x3f8fd0 : 0xf2ece0, 'liso', q + s * 0.03);
    if (y0 > 2 && az() < 0.4) { P(0, y1 + 0.02, L * 0.8, 0.2, 0.24, 0xb5653a, 'liso', q + s * 0.16); for (let k = 0; k < 5; k++) c.A.malla('hojas', octa, x + (hz ? (k - 2) * L * 0.16 : q + s * 0.16), y1 + 0.3, z + (hz ? q + s * 0.16 : (k - 2) * L * 0.16), { sx: 0.13, sy: 0.14, sz: 0.13, color: k % 2 ? 0x6ea64f : [0xff6b8a, 0xffd23f, 0xff8fc7][az() * 3 | 0] }); }
  },
  cd(c, r, x, z, w, d, y0, y1, az) {
    // puerta: dintel, marco, hoja abierta hacia fuera y un farolito
    const e = EST[r.e || 0], hz = r.l === 'n' || r.l === 's', o = c.O, s = r.l === 'n' || r.l === 'o' ? -1 : 1, L = hz ? w : d, g = hz ? d : w, yb = y1 - m(118), q = s * g / 2;
    o.caja(e.mat, x, y0, z, w, y1 - y0, d, { tam: 2.7, color: e.c, ao: 0 });
    const P = (f, y, l, h, gr, col, mat = 'tabla', off = 0) => o.caja(mat, x + (hz ? f : off), y, z + (hz ? off : f), hz ? l : gr, h, hz ? gr : l, { color: col, tam: 1.2, ao: 0 });
    for (const k of [-1, 1]) P(k * (L / 2 - 0.06), yb, 0.12, y0 - yb, g + 0.08, e.mad); P(0, y0 - 0.06, L + 0.1, 0.16, g + 0.12, e.mad);
    P(L / 2 + L * 0.42, yb + 0.03, L * 0.82, y0 - yb - 0.08, 0.07, r.e === 7 ? 0x3f8fd0 : [0x3f7f5f, 0xb8433c, 0x3f6f9c, 0xc98a3c][(Math.round(r.x + r.y) / 7 | 0) % 4], 'tabla', q + s * 0.07); P(L / 2 + L * 0.72, yb + 1.05, 0.08, 0.08, 0.06, 0xffd166, 'metal', q + s * 0.13);
    P(0, yb + 0.005, L * 0.86, 0.03, 0.8, 0x9a6a4a, 'paja', q + s * 0.55);
    if (r.e === 7) P(0, y0 + 0.02, L * 0.9, 0.3, 0.06, 0xffe9a8, 'liso:luz', q + s * 0.04); else { P(-L / 2 - 0.16, yb + 1.95, 0.05, 0.05, 0.2, 0x3a3630, 'metal', q + s * 0.1); P(-L / 2 - 0.16, yb + 1.62, 0.16, 0.26, 0.16, 0xffdf95, 'liso:luz', q + s * 0.2); }
    // en las casas normales, un tejadillo sobre la puerta
    if (r.e !== 7 && r.e !== 8 && y0 < 60) { const y = y0 + 0.2; o.caja('tejas', x + (hz ? 0 : q + s * 0.42), y, z + (hz ? q + s * 0.42 : 0), hz ? L + 0.5 : 0.95, 0.08, hz ? 0.95 : L + 0.5, { color: e.tej, tam: 1.2, ao: 0, ...(hz ? { rx: s * 0.4 } : { rz: -s * 0.4 }) }); }
  },
  cs(c, r, x, z, w, d, y0, y1) { const e = EST[r.e || 0]; c.O.caja('tabla', x, y1 - 0.05, z, w, 0.05, d, { tam: 2, color: 0xdcae7c, ao: 0 }); c.O.caja(e.vigas || r.e === 3 ? 'tabla' : 'pared', x, y0, z, w, y1 - y0 - 0.05, d, { tam: 2.4, color: e.vigas ? 0xb98a5c : 0xf4eee2, ao: 0 }); },
  ca(c, r, x, z, w, d, y0, y1) { const e = EST[r.e || 0]; c.O.caja('hormigon', x, y1 - 0.05, z, w, 0.05, d, { tam: 2.4, color: 0xb9b6b0, ao: 0 }); c.O.caja(e.mat, x, y0, z, w, y1 - y0 - 0.05, d, { tam: 2.4, color: tono(e.c, 0.96), ao: 0 }); },
  cp(c, r, x, z, w, d, y0, y1) { const e = EST[r.e || 0]; c.O.caja(e.mat, x, y0, z, w, y1 - y0 - 0.08, d, { tam: 2.4, color: e.c, ao: 0 }); c.O.caja('sillar', x, y1 - 0.08, z, w + 0.1, 0.1, d + 0.1, { tam: 1.6, color: r.e === 7 ? 0x3f8fd0 : tono(e.zoc, 1.15), ao: 0 }); if (r.e === 4) { const hz = w >= d, L = hz ? w : d, n = Math.round(L / 1.1); for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n; c.O.caja('sillar', x + (hz ? f : 0), y1, z + (hz ? 0 : f), hz ? 0.6 : w, 0.5, hz ? d : 0.6, { tam: 1.4, color: e.c, ao: 0 }); } } },
  cr(c, r, x, z, w, d, y0, y1) {
    escalones(c, r, x, z, w, d, m(r.zb), y1, 11, 'tabla', { color: 0xcf9a66, tam: 1.4, canto: 'tabla', colorCanto: 0xf0c890 });
    // barandilla en el lado de dentro
    const s = r.l ? 1 : r.f === 'x+' ? 1 : -1, zz = z + s * d / 2, h = y1 - m(r.zb), a = Math.atan2(h, w) * (r.f === 'x+' ? 1 : -1); c.O.caja('tabla', x, m(r.zb) + h / 2 + 0.85, zz, Math.hypot(h, w), 0.08, 0.07, { rz: a, color: 0x8a5a34, ao: 0 }); for (let k = 0; k < 7; k++) { const f = (k + 0.5) / 7, u = r.f === 'x+' ? f : 1 - f; c.O.caja('tabla', x - w / 2 + f * w, m(r.zb) + u * h, zz, 0.05, 0.9, 0.05, { color: 0xb98052, ao: 0 }); }
  },
  ct(c, r, x, z, w, d, y0, y1, az) {
    // tejado a dos aguas: dos faldones de teja, los triángulos de los lados, cumbrera, chimenea (y nieve en lo alto)
    const e = EST[r.e || 0], o = c.O, enX = r.f === 'gx', L = enX ? w : d, A = enX ? d : w, h = y1 - y0, l = Math.hypot(A / 2, h), a = Math.atan2(h, A / 2), nv = c.nieve(y0), grueso = 0.14;
    for (const s of [-1, 1]) {
      const px = enX ? 0 : s * A / 4, pz = enX ? s * A / 4 : 0, op = enX ? { rx: s * a } : { rz: -s * a };
      o.caja('tejas', x + px, y0 + h / 2 - grueso / 2, z + pz, enX ? L : l, grueso, enX ? l : L, { ...op, color: e.tej, tam: 2.2, ao: 0 });
      o.caja('tabla', x + (enX ? 0 : s * (A / 2 - 0.02)), y0 - 0.12, z + (enX ? s * (A / 2 - 0.02) : 0), enX ? L : 0.08, 0.16, enX ? 0.08 : L, { color: e.mad, ao: 0 });
      if (nv) o.caja('nieve', x + px, y0 + h / 2 + 0.05, z + pz, enX ? L + 0.1 : l * 0.94, 0.16, enX ? l * 0.94 : L + 0.1, { ...op, tam: 3, ao: 0 });
      o.malla(e.mat, hastial(), x + (enX ? s * (L / 2 - 0.5) : 0), y0 - 0.02, z + (enX ? 0 : s * (L / 2 - 0.5)), { sx: A - 0.7, sy: h - 0.16, sz: 0.3, ry: enX ? PI / 2 : 0, tam: 2.4, color: e.c });
      if (h > 1.6) { const px2 = enX ? s * (L / 2 - 0.33) : 0, pz2 = enX ? 0 : s * (L / 2 - 0.33); o.malla(r.e === 9 ? 'liso:luz' : 'liso', toro, x + px2, y0 + h * 0.36, z + pz2, { sx: 0.36, sy: 0.36, sz: 0.4, ry: enX ? PI / 2 : 0, color: e.mad }); o.malla('liso', new THREE.CircleGeometry(1, 14), x + px2 * 1.004, y0 + h * 0.36, z + pz2 * 1.004, { sx: 0.34, sy: 0.34, ry: enX ? s * PI / 2 : s > 0 ? 0 : PI, color: 0x38424e }); }
    }
    o.caja('tabla', x, y1 - 0.09, z, enX ? L + 0.04 : 0.22, 0.12, enX ? 0.22 : L + 0.04, { color: nv ? 0xffffff : tono(e.tej, 0.8), ao: 0 });
    if (r.e !== 9 && r.e !== 8 && w * d > 60 && az() < 0.8) { const cx = x + (enX ? L * 0.28 : A * 0.2), cz = z + (enX ? A * 0.2 : L * 0.28); o.caja('ladrillo', cx, y0 + h * 0.35, cz, 0.62, h * 0.65 + 0.7, 0.62, { color: 0xd99a80, ao: 0 }); o.caja('sillar', cx, y1 + 0.7, cz, 0.78, 0.12, 0.78, { ao: 0 }); if (az() < 0.5) humo(c.E, cx, y1 + 0.9, cz, 0.35, 0xd6d6da, 6); }
  },
  cimiento(c, r, x, z, w, d, y0, y1) { c.O.caja('sillar', x, y0, z, w + 0.3, y1 - y0 - 0.01, d + 0.3, { tam: 2.2, color: 0xb9b2a4, ao: 0 }); },

  // ---------- muebles ----------
  mesa(c, r, x, z, w, d, y0, y1, az) { const o = c.O, k = [0xc98d56, 0xe9dcc8, 0x8a5a3c][r.v % 3 || 0]; o.caja('tabla', x, y1 - 0.07, z, w, 0.07, d, { color: k, tam: 1.2, ao: 0 }); for (const s of [-1, 1]) for (const q of [-1, 1]) o.caja('tabla', x + s * (w / 2 - 0.08), y0, z + q * (d / 2 - 0.08), 0.08, y1 - y0 - 0.06, 0.08, { color: tono(k, 0.8), ao: 0 }); o.cil('liso', x - w * 0.2, y1, z, 0.13, 0.1, 0.03, { seg: 12, color: 0xffffff }); o.cil('liso', x + w * 0.22, y1, z + 0.1, 0.05, 0.04, 0.12, { seg: 8, color: [0xe63946, 0x3f8fd0, 0xffd166][az() * 3 | 0] }); for (const s of [-1, 1]) if (az() < 0.75) { const sz = z + s * (d / 2 + 0.42); c.A.caja('tabla', x + (az() - 0.5) * w * 0.5, y0, sz, 0.42, 0.45, 0.42, { color: tono(k, 0.9), ao: 0 }); } },
  sofa(c, r, x, z, w, d, y0, y1) { const o = c.O, k = [0x4f8fb8, 0xc7654f, 0x6fa06a][r.v % 3 || 0]; o.caja('liso', x, y0 + 0.08, z, w, y1 - y0 - 0.08, d, { color: k, ao: 0 }); o.caja('liso', x, y0 + 0.08, z - d / 2 + 0.12, w, 0.85, 0.24, { color: tono(k, 0.88), ao: 0 }); for (const s of [-1, 1]) { o.caja('liso', x + s * (w / 2 - 0.1), y0 + 0.08, z, 0.2, 0.68, d, { color: tono(k, 0.88), ao: 0 }); o.caja('liso', x + s * w * 0.2, y1, z + 0.08, w * 0.38, 0.1, d * 0.7, { color: tono(k, 1.12), ao: 0 }); } },
  cama(c, r, x, z, w, d, y0, y1) { const o = c.O, k = [0xe76f6f, 0x5fa8d3, 0x8f7fd6, 0x7fbf7f][r.v % 4 || 0]; o.caja('tabla', x, y0, z, w, 0.3, d, { color: 0xa87246, ao: 0 }); o.caja('liso', x, y0 + 0.3, z, w * 0.94, y1 - y0 - 0.3, d * 0.96, { color: 0xffffff, ao: 0 }); o.caja('liso', x, y1 - 0.02, z + d * 0.14, w * 0.99, 0.09, d * 0.7, { color: k, ao: 0 }); o.caja('tabla', x, y0, z - d / 2, w, 1.05, 0.08, { color: 0x8a5a36, ao: 0 }); for (const s of [-1, 1]) if (w > 1.6 || s < 0) o.caja('liso', x + (w > 1.6 ? s * w * 0.24 : 0), y1, z - d * 0.36, w * 0.4, 0.13, d * 0.17, { color: 0xf5f7ff, ao: 0 }); },
  estante(c, r, x, z, w, d, y0, y1, az) { const o = c.O, lz = d > w, L = lz ? d : w, g = lz ? w : d, h = y1 - y0; o.caja('tabla', x, y0, z, w, h, d, { color: 0x9a6a42, tam: 1.4, ao: 0 }); for (let f = 0; f < 4; f++) for (let k = 0; k < Math.floor(L / 0.24); k++) { if (az() < 0.18) continue; const q = -L / 2 + 0.16 + k * 0.24, hh = 0.2 + az() * 0.14; for (const s of [-1, 1]) if (s > 0 || az() < 0.0) o.caja('liso', x + (lz ? s * (g / 2 + 0.01) : q), y0 + 0.1 + f * h / 4, z + (lz ? q : s * (g / 2 + 0.01)), lz ? 0.03 : 0.18, hh, lz ? 0.18 : 0.03, { color: [0xe63946, 0x457b9d, 0xf4a261, 0x2a9d8f, 0xe9c46a, 0x9b5de5][az() * 6 | 0], ao: 0 }); } },
  nevera(c, r, x, z, w, d, y0, y1) { const o = c.O, lz = d > w; o.caja('liso', x, y0, z, w, y1 - y0, d, { color: r.v === 3 ? 0xdfeaf2 : 0xf4f7fa, ao: 0.1 }); const L = lz ? d : w, n = Math.max(1, Math.round(L / 1.1)); for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n; o.caja(r.v === 3 ? 'liso:luz' : 'metal', x + (lz ? w / 2 + 0.01 : f), y0 + (r.v === 3 ? 0.4 : 0.9), z + (lz ? f : d / 2 + 0.01), lz ? 0.02 : L / n * 0.86, r.v === 3 ? 1.5 : 0.04, lz ? L / n * 0.86 : 0.02, { color: r.v === 3 ? 0xbfe9ff : 0x9aa7b2, ao: 0 }); } },
  gondola(c, r, x, z, w, d, y0, y1, az) { const o = c.O; o.caja('chapa', x, y0, z, w * 0.3, y1 - y0, d, { color: 0xe8ecef, ao: 0 }); for (let f = 0; f < 3; f++) { const y = 0.12 + f * 0.5; o.caja('chapa', x, y0 + y, z, w, 0.04, d, { color: 0xf4f6f8, ao: 0 }); for (const s of [-1, 1]) for (let k = 0; k < Math.floor(d / 0.26); k++) o.caja('liso', x + s * w * 0.32, y0 + y + 0.04, z - d / 2 + 0.16 + k * 0.26, 0.24, 0.2 + az() * 0.16, 0.2, { color: [0xe63946, 0xffd166, 0x3f8fd0, 0x7ae582, 0xff9f1c, 0xb388ff][(k / 3 + f * 2 + r.v | 0) % 6], ao: 0 }); } },
  mostrador(c, r, x, z, w, d, y0, y1) { const o = c.O; o.caja('tabla', x, y0, z, w, y1 - y0 - 0.06, d, { color: 0xd9dee3, ao: 0 }); o.caja('liso', x, y1 - 0.06, z, w + 0.08, 0.06, d + 0.08, { color: 0x3f8fd0, ao: 0 }); for (const s of [-0.28, 0.28]) { o.caja('metal', x, y1, z + s * d, 0.42, 0.2, 0.42, { color: 0x48525e, ao: 0 }); o.caja('liso:luz', x, y1 + 0.2, z + s * d, 0.06, 0.24, 0.36, { color: 0xa8f0c8, ao: 0 }); } },
  altar(c, r, x, z, w, d, y0, y1) { const o = c.O; o.caja('sillar', x, y0, z, w, y1 - y0, d, { color: 0xfff6e6, tam: 1.4 }); o.caja('liso', x, y1, z, w * 1.04, 0.03, d * 0.7, { color: 0xb8334a, ao: 0 }); for (const s of [-1, 1]) { o.cil('metal', x + s * w * 0.36, y1, z, 0.03, 0.06, 0.42, { seg: 8, color: 0xe0b34a }); o.malla('liso:luz', esfera, x + s * w * 0.36, y1 + 0.5, z, { sx: 0.05, sy: 0.09, sz: 0.05, color: 0xffc95e }); } },

  // ============================================================
  //  Ciudad
  // ============================================================
  coche(c, r, x, z, w, d, y0, y1, az) { cocheRoto(c, x, z, w >= d ? (az() < 0.5 ? 0 : PI) : (az() < 0.5 ? PI / 2 : -PI / 2), Math.max(w, d), Math.min(w, d), y1 - y0, r.v || 0, az, { sano: true, limpio: true, y: y0, color: [0xe0483e, 0x3f7fc4, 0xf2f2ee, 0xf2b632, 0x4aa06a, 0x33383f][az() * 6 | 0] }); },
  bus(c, r, x, z, w, d, y0, y1, az) { autobus(c, x, z, Math.max(w, d), Math.min(w, d), y1, w >= d ? 0 : PI / 2, az, 'chapa', 0xe0483e); },
  seto(c, r, x, z, w, d, y0, y1, az) { const lz = d > w, L = lz ? d : w, n = Math.max(1, Math.round(L / 1.5)); for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n; c.O.malla('hojas', inflar(new THREE.BoxGeometry(1, 1, 1, 2, 2, 1).toNonIndexed(), az, 0.05), x + (lz ? 0 : f), y1 / 2, z + (lz ? f : 0), { sx: lz ? w : L / n * 1.06, sy: y1, sz: lz ? L / n * 1.06 : d, tam: 1.4, ao: 0.4, color: 0x74ad58, variar: 0.2, az }); } },
  farola(c, r, x, z, w, d, y0, y1) { const o = c.O; o.cil('metal', x, 0, z, 0.06, 0.1, y1, { seg: 8, color: 0x4a5560 }); o.cil('metal', x, 0, z, 0.14, 0.18, 0.5, { seg: 8, color: 0x3a444e }); o.caja('metal', x + 0.45, y1 - 0.08, z, 1.1, 0.07, 0.08, { color: 0x4a5560, ao: 0 }); o.caja('liso:luz', x + 0.85, y1 - 0.14, z, 0.42, 0.06, 0.2, { color: 0xfff2c4, ao: 0 }); },
  contenedor(c, r, x, z, w, d, y0, y1) { const k = [0x3f8f5a, 0x3f6fc4, 0xe0b030, 0x7a8088][r.v % 4 || 0], o = c.O; o.caja('chapa', x, 0.14, z, w, y1 - 0.2, d, { color: k, tam: 1.4 }); o.caja('liso', x, y1 - 0.08, z, w + 0.06, 0.1, d + 0.08, { color: tono(k, 0.8), ao: 0 }); for (const s of [-1, 1]) o.cil('liso', x + s * w * 0.38, 0.09, z + d * 0.4, 0.09, 0.09, 0.08, { centro: true, seg: 8, rz: PI / 2, color: 0x222222 }); },
  contenedorG(c, r, x, z, w, d, y0, y1) { const k = [0xd2603c, 0x3f7fa8, 0x5f9a5c][r.v % 3 || 0], o = c.O, lz = d > w, L = lz ? d : w; o.caja('chapa', x, 0.06, z, w - 0.06, y1 - 0.1, d - 0.06, { color: k, tam: 1.8 }); for (let q = 0; q < Math.floor(L / 0.34); q++) for (const s of [-1, 1]) { const f = -L / 2 + 0.2 + q * 0.34; o.caja('chapa', x + (lz ? s * (w / 2 - 0.02) : f), 0.16, z + (lz ? f : s * (d / 2 - 0.02)), lz ? 0.06 : 0.15, y1 - 0.34, lz ? 0.15 : 0.06, { color: tono(k, 0.86), ao: 0 }); } for (const y of [0.03, y1 - 0.13]) for (const s of [-1, 1]) o.caja('chapa', x + (lz ? s * (w / 2 - 0.05) : 0), y, z + (lz ? 0 : s * (d / 2 - 0.05)), lz ? 0.12 : w, 0.13, lz ? d : 0.12, { color: tono(k, 0.7), ao: 0 }); },
  pilar(c, r, x, z, w, d, y0, y1) { c.O.caja('hormigon', x, y0, z, w, y1 - y0, d, { tam: 2, color: 0xd6d3cc }); if (y0 < 0.1) for (let k = 0; k < 4; k++) c.O.caja('liso', x, 0.1 + k * 0.24, z, w + 0.03, 0.24, d + 0.03, { color: k % 2 ? 0x24242c : 0xffd23f, ao: 0 }); },
  marquesina(c, r, x, z, w, d, y0, y1) { const o = c.O; o.caja('liso', x, y0, z, w, y1 - y0, d, { color: 0xf6f7f9, ao: 0 }); for (const s of [-1, 1]) { o.caja('liso', x, y0 - 0.12, z + s * d / 2, w + 0.1, 0.62, 0.1, { color: 0xe0483e, ao: 0 }); o.caja('liso', x + s * w / 2, y0 - 0.12, z, 0.1, 0.62, d + 0.1, { color: 0xe0483e, ao: 0 }); o.caja('liso', x, y0 + 0.1, z + s * (d / 2 + 0.06), w + 0.12, 0.14, 0.03, { color: 0xffd23f, ao: 0 }); } for (const a of [-0.28, 0.28]) for (const b of [-0.28, 0.28]) o.caja('liso:luz', x + a * w, y0 - 0.03, z + b * d, 1.6, 0.04, 0.5, { color: 0xfffbe6, ao: 0 }); },
  surtidor(c, r, x, z, w, d, y0, y1) { const o = c.O; o.caja('hormigon', x, 0, z, w + 0.5, 0.12, d + 0.7, { color: 0xc9c9c4 }); o.caja('chapa', x, 0.12, z, w * 0.7, y1 - 0.12, d * 0.8, { color: 0xe0483e }); o.caja('liso:luz', x, y1 - 0.62, z, w * 0.72, 0.34, d * 0.5, { color: 0xcfeef8, ao: 0 }); o.caja('liso', x, y1, z, w * 0.8, 0.18, d * 0.9, { color: 0xffd23f, ao: 0 }); o.cil('liso', x + w * 0.4, 0.5, z, 0.035, 0.035, 0.9, { seg: 6, color: 0x1b1b1b }); },
  campanario(c, r, x, z, w, d, y0, y1) {
    const o = c.O; o.caja('sillar', x, 0, z, w, y1, d, { tam: 2.6, color: 0xece0c8 }); o.caja('sillar', x, 0, z, w + 0.24, 0.6, d + 0.24, { color: 0xb5aa94 }); for (const y of [3.4, 7]) o.caja('sillar', x, y, z, w + 0.18, 0.2, d + 0.18, { color: 0xfff6e2, ao: 0 });
    for (const s of [-1, 1]) for (const q of [-1, 1]) o.caja('sillar', x + s * (w / 2 - 0.2), y1, z + q * (d / 2 - 0.2), 0.36, 2.5, 0.36, { color: 0xfff6e2, ao: 0 }); o.cil('tejas', x, y1 + 2.5, z, 0.02, w * 0.86, 3.4, { seg: 4, ry: PI / 4, color: 0x64707e }); o.malla('metal', new THREE.SphereGeometry(0.55, 14, 8, 0, 6.3, 0, 1.75), x, y1 + 1.72, z, { color: 0xe0b34a }); o.cil('metal', x, y1 + 5.8, z, 0.03, 0.03, 0.9, { seg: 6, color: 0xe0b34a }); o.caja('metal', x, y1 + 6.4, z, 0.5, 0.07, 0.07, { color: 0xe0b34a, ao: 0 });
    // reloj
    for (const s of [-1, 1]) { o.malla('liso', new THREE.CircleGeometry(1, 22), x + s * (w / 2 + 0.03), 8.7, z, { sx: 0.95, sy: 0.95, ry: s * PI / 2, color: 0xfffdf4 }); o.malla('metal', toro, x + s * (w / 2 + 0.03), 8.7, z, { sx: 0.95, sy: 0.95, sz: 0.6, ry: PI / 2, color: 0x3a3f4a }); for (const [a, l] of [[0.4, 0.7], [2.2, 0.5]]) o.caja('liso', x + s * (w / 2 + 0.06), 8.7 + Math.cos(a) * l / 2 - l / 2, z + Math.sin(a) * l / 2, 0.03, l, 0.07, { rx: a, color: 0x22262e, ao: 0 }); }
  },
  lapida(c, r, x, z, w, d, y0, y1) { c.O.caja('sillar', x, 0, z, w, y1 * 0.8, d, { color: 0xc9c9cc, tam: 1 }); c.O.cil('sillar', x, y1 * 0.8, z, w / 2, w / 2, d, { centro: true, seg: 14, rx: PI / 2, color: 0xc9c9cc }); c.O.caja('tierra', x, 0, z + 0.9, w * 1.1, 0.1, 1.4, { color: 0x9a7a58 }); },
  puesto(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O, k = [0xe0483e, 0x3f8fd0, 0x4aa06a, 0xf2b632, 0x9b5de5, 0xff7eb6][r.v % 6 || 0], lz = d > w, L = lz ? d : w, g = lz ? w : d; o.caja('tabla', x, 0, z, w, y1, d, { color: 0xc79a6a }); o.caja('tabla', x, y1, z, w + 0.1, 0.05, d + 0.1, { color: 0xe6c08e, ao: 0 });
    for (const s of [-1, 1]) for (const q of [-1, 1]) o.cil('tabla', x + s * (w / 2 - 0.05), 0, z + q * (d / 2 + (lz ? -0.05 : 0.35)), 0.045, 0.05, 2.5, { seg: 6, color: 0xf0d2a4 }); const n = Math.round(L / 0.45); for (let q = 0; q < n; q++) o.caja('liso:doble', x + (lz ? 0 : -L / 2 + (q + 0.5) * L / n), 2.5, z + (lz ? -L / 2 + (q + 0.5) * L / n : 0), lz ? g + 1.1 : L / n, 0.04, lz ? L / n : g + 1.1, { color: q % 2 ? 0xffffff : k, ao: 0, ...(lz ? { rz: 0.12 } : { rx: 0.12 }) });
    for (let q = 0; q < L / 0.5 - 1; q++) { const f = -L / 2 + 0.45 + q * 0.5, cc = [0xe63946, 0xffa62b, 0x7ae582, 0xffd166][az() * 4 | 0]; o.caja('tabla', x + (lz ? 0 : f), y1 + 0.05, z + (lz ? f : 0), 0.42, 0.12, 0.42, { color: 0xa87a4c, ao: 0 }); for (let j = 0; j < 4; j++) o.malla('liso', octa, x + (lz ? 0 : f) + (j % 2 - 0.5) * 0.2, y1 + 0.22, z + (lz ? f : 0) + ((j >> 1) - 0.5) * 0.2, { sx: 0.1, sy: 0.1, sz: 0.1, color: cc }); }
  },
  losaP(c, r, x, z, w, d, y0, y1) { c.O.caja('hormigon', x, y0, z, w, y1 - y0, d, { tam: 3, color: 0xc9c7c2, ao: 0 }); },
  rampaP(c, r, x, z, w, d, y0, y1) { c.O.malla('hormigon', cuna(), x, m(r.zb), z, { sx: w, sy: y1 - m(r.zb), sz: d, ry: r.f === 'x-' ? PI : 0, tam: 2.4, color: 0xb9b7b2 }); const a = Math.atan2(y1 - m(r.zb), w); for (let k = 0; k < 4; k++) c.O.caja('liso', x + (k - 1.5) * w / 5, m(r.zb) + (y1 - m(r.zb)) * (0.5 - (k - 1.5) / 5 * (r.f === 'x-' ? 1 : -1)) + 0.0, z, 0.9, 0.03, 0.14, { rz: r.f === 'x-' ? -a : a, color: 0xffd23f, ao: 0 }); },
  pretilP(c, r, x, z, w, d, y0, y1) { c.O.caja('hormigon', x, y0, z, w, y1 - y0, d, { tam: 2.4, color: 0xdedcd6, ao: 0 }); c.O.caja('liso', x, y1 - 0.2, z, w + 0.02, 0.12, d + 0.02, { color: 0xffd23f, ao: 0 }); },
  tablones(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O; if (!r.f) { o.caja('tabla', x, y1 - 0.12, z, w, 0.12, d, { color: 0xe2b67e, tam: 1.4, ao: 0 }); for (const s of [-1, 1]) for (const q of [-1, 1]) o.cil('metal', x + s * (w / 2 - 0.06), 0, z + q * (d / 2 - 0.06), 0.04, 0.04, y1, { seg: 6, color: 0x9aa7b2 }); return; }
    const h = y1 - m(r.zb), l = Math.hypot(h, d), a = Math.atan2(h, d); for (let k = 0; k < 4; k++) o.caja('tabla', x + (k - 1.5) * w / 4, m(r.zb) + h / 2 - 0.1, z, w / 4 - 0.03, 0.09, l, { rx: r.f === 'y-' ? a : -a, color: tono(0xe2b67e, 0.88 + az() * 0.2), tam: 1.4, ao: 0 }); for (let k = 0; k < 9; k++) { const f = (k + 0.5) / 9; o.caja('tabla', x, m(r.zb) + h * (r.f === 'y-' ? 1 - f : f), z - d / 2 + f * d, w, 0.05, 0.07, { color: 0xb07a48, ao: 0 }); }
    for (const s of [-1, 1]) { o.caja('metal', x + s * (w / 2 + 0.02), m(r.zb) + h / 2 + 0.85, z, 0.05, 0.05, l, { rx: r.f === 'y-' ? a : -a, color: 0xffd23f, ao: 0 }); for (const f of [0.08, 0.5, 0.92]) o.cil('metal', x + s * (w / 2 + 0.02), 0, z - d / 2 + f * d, 0.035, 0.035, m(r.zb) + h * (r.f === 'y-' ? 1 - f : f) + 0.9, { seg: 6, color: 0x9aa7b2 }); }
  },
  ladrillos(c, r, x, z, w, d, y0, y1, az) { c.O.caja('tabla', x, 0, z, w, 0.14, d, { color: 0xb98a58 }); c.O.caja('ladrillo', x, 0.14, z, w * 0.94, y1 - 0.14, d * 0.92, { color: 0xf0a088, tam: 1.4 }); void az; },
  arena(c, r, x, z, w, d, y0, y1, az) { c.O.malla('tierra', geoRoca(az, { irregular: 0.06, aplana: 0.8 }), x, y1 * 0.4, z, { sx: w * 1.25, sy: y1 * 1.2, sz: d * 1.25, tam: 1.6, color: 0xecc98a }); },
  grua(c, r, x, z, w, d, y0, y1) {
    const o = c.O, k = 0xffb52e; o.caja('hormigon', x, 0, z, 2.4, 0.5, 2.4, { color: 0xc9c7c2 }); for (const s of [-1, 1]) for (const q of [-1, 1]) o.caja('metal', x + s * 0.6, 0.5, z + q * 0.6, 0.12, y1, 0.12, { color: k, ao: 0 }); for (let y = 1; y < y1; y += 1.3) for (const s of [-1, 1]) { o.caja('metal', x, y, z + s * 0.6, 1.7, 0.07, 0.07, { rz: s * 0.7, color: k, ao: 0 }); o.caja('metal', x + s * 0.6, y, z, 0.07, 0.07, 1.7, { rx: s * 0.7, color: k, ao: 0 }); }
    o.caja('metal', x - 6, y1 + 0.6, z, 26, 0.5, 0.5, { color: k, ao: 0 }); o.caja('metal', x, y1, z, 1.5, 1.6, 1.5, { color: 0xf4f6f8, ao: 0 }); o.caja('hormigon', x + 5.6, y1 - 0.6, z, 1.8, 1.6, 1.1, { color: 0x8a8a88, ao: 0 }); o.cil('metal', x - 12, y1 - 9, z, 0.02, 0.02, 9.6, { seg: 4, color: 0x222222 }); o.caja('tabla', x - 12, y1 - 10, z, 2.4, 0.4, 1.2, { color: 0xd9a873, ao: 0 });
  },
  porteria(c, r, x, z, w, d, y0, y1) { const o = c.O, s = r.x % 1080 < 500 ? -1 : 1; for (const q of [-1, 1]) o.cil('liso', x, 0, z + q * d / 2, 0.05, 0.05, y1, { seg: 8, color: 0xffffff }); o.cil('liso', x, y1, z, 0.05, 0.05, d, { centro: true, seg: 8, rx: PI / 2, color: 0xffffff }); o.caja('liso', x + s * 0.3, y1 * 0.02, z, 0.02, y1, d, { rz: s * 0.25, color: 0xdfe6ea, ao: 0 }); },

  // ============================================================
  //  Muralla
  // ============================================================
  muralla(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O, hz = r.l === 'n' || r.l === 's', s = r.l === 'n' || r.l === 'o' ? -1 : 1, L = hz ? w : d, g = hz ? d : w, k = 0xddd0b6; o.caja('sillar', x, 0, z, w, y1, d, { tam: 2.8, color: k }); o.caja('sillar', x, 0, z, w + (hz ? 0 : 0.36), 0.9, d + (hz ? 0.36 : 0), { tam: 2.8, color: 0xb3a78f });
    o.caja('tabla', x, y1, z, hz ? L : g * 0.86, 0.03, hz ? g * 0.86 : L, { tam: 1.8, color: 0xc9a47c, ao: 0 }); o.caja('sillar', x + (hz ? 0 : s * (g / 2 + 0.06)), y1 - 0.35, z + (hz ? s * (g / 2 + 0.06) : 0), hz ? L : 0.2, 0.22, hz ? 0.2 : L, { color: 0xf0e4cc, ao: 0 });
    const n = Math.floor(L / 4.2); for (let q = 0; q < n; q++) { const f = -L / 2 + (q + 0.5) * L / n; o.caja('sillar', x + (hz ? f : s * (g / 2 + 0.16)), 0, z + (hz ? s * (g / 2 + 0.16) : f), hz ? 1.0 : 0.5, y1 - 0.5, hz ? 0.5 : 1.0, { tam: 2.4, color: 0xcfc2a6 }); if (q % 2 === 0) { const a = [0xd63b4f, 0xffc23f][(q / 2 + (hz ? 1 : 0)) % 2]; estandarte(c.E, x + (hz ? f + L / n / 2 : s * (g / 2 + 0.2)), y1 - 2.0, z + (hz ? s * (g / 2 + 0.2) : f + L / n / 2), 0.95, 2.2, a, hz ? 0 : PI / 2); } o.caja('liso', x + (hz ? f : -s * (g / 2 + 0.01)), 2.4, z + (hz ? -s * (g / 2 + 0.01) : f), hz ? 0.5 : 0.03, 0.9, hz ? 0.03 : 0.5, { color: 0x2a2520, ao: 0 }); } void az;
  },
  arco(c, r, x, z, w, d, y0, y1) {
    const o = c.O, hz = r.l === 'n' || r.l === 's', L = hz ? w : d, g = hz ? d : w, s = r.l === 'n' || r.l === 'o' ? -1 : 1; o.caja('sillar', x, y0, z, w, y1 - y0, d, { tam: 2.6, color: 0xddd0b6, ao: 0 }); o.caja('tabla', x, y1, z, hz ? L : g * 0.86, 0.03, hz ? g * 0.86 : L, { tam: 1.8, color: 0xc9a47c, ao: 0 });
    for (const q of [-1, 1]) { o.caja('sillar', x + (hz ? q * (L / 2 - 0.12) : 0), 0, z + (hz ? 0 : q * (L / 2 - 0.12)), hz ? 0.3 : g + 0.3, y0, hz ? g + 0.3 : 0.3, { color: 0xf0e4cc, tam: 1.4 }); o.caja('tabla', x + (hz ? q * (L / 2 - 0.2) : -s * (g / 2 + 1.0)), 0, z + (hz ? -s * (g / 2 + 1.0) : q * (L / 2 - 0.2)), hz ? 0.14 : 2.0, y0 - 0.1, hz ? 2.0 : 0.14, { color: 0x8f5f36, tam: 1.4 }); }
    for (let k = 0; k < 9; k++) o.caja('metal', x + (hz ? -L / 2 + (k + 0.5) * L / 9 : s * g * 0.2), y0 - 0.5, z + (hz ? s * g * 0.2 : -L / 2 + (k + 0.5) * L / 9), 0.08, 0.6, 0.08, { color: 0x5f5a54, ao: 0 }); for (const q of [-1, 1]) { llama(c.E, x + (hz ? q * (L / 2 + 0.6) : s * (g / 2 + 0.45)), 2.5, z + (hz ? s * (g / 2 + 0.45) : q * (L / 2 + 0.6)), 0.5); o.cil('metal', x + (hz ? q * (L / 2 + 0.6) : s * (g / 2 + 0.45)), 1.9, z + (hz ? s * (g / 2 + 0.45) : q * (L / 2 + 0.6)), 0.16, 0.05, 0.6, { seg: 8, color: 0x5f5a54 }); }
    estandarte(c.E, x + (hz ? 0 : s * (g / 2 + 0.14)), y0 + 0.75, z + (hz ? s * (g / 2 + 0.14) : 0), L * 0.4, 1.3, 0x7a4fc4, hz ? 0 : PI / 2);
  },
  almenas(c, r, x, z, w, d, y0, y1) { const o = c.O, hz = w >= d, L = hz ? w : d; o.caja('sillar', x, y0, z, w, (y1 - y0) * 0.55, d, { tam: 2, color: 0xe8dcc4, ao: 0 }); const n = Math.round(L / 1.15); for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n; o.caja('sillar', x + (hz ? f : 0), y0 + (y1 - y0) * 0.55, z + (hz ? 0 : f), hz ? L / n * 0.6 : w + 0.04, (y1 - y0) * 0.6, hz ? d + 0.04 : L / n * 0.6, { tam: 1.4, color: 0xf0e4cc, ao: 0 }); } },
  escalinata(c, r, x, z, w, d, y0, y1) { escalones(c, r, x, z, w, d, m(r.zb), y1, 16, 'sillar', { color: 0xd3c6aa, tam: 2 }); },
  murete(c, r, x, z, w, d, y0, y1) { c.O.caja('sillar', x, y0, z, w, y1 - y0, d, { tam: 2.4, color: 0xd3c6aa }); },
  puenteM(c, r, x, z, w, d, y0, y1, az) { const hz = !!r.hz, L = hz ? d : w, A = hz ? w : d, n = Math.round(L / 0.36); for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n; c.O.caja('tabla', x + (hz ? 0 : f), y1 - 0.14, z + (hz ? f : 0), hz ? A : L / n - 0.03, 0.14, hz ? L / n - 0.03 : A, { tam: 1.4, color: tono(0xd9a873, 0.86 + az() * 0.24), ao: 0 }); } for (const s of [-1, 1]) for (const q of [-1, 1]) c.O.cil('metal', x + (hz ? s * A / 2 : -q * L * 0.1), 1.1, z + (hz ? q * L * 0.1 : s * A / 2), 0.03, 0.03, L * 0.9, { centro: true, seg: 5, ...(hz ? { rx: PI / 2 - 0.5 } : { rz: PI / 2 - 0.5 }), color: 0x6a6660 }); },
  torreM(c, r, x, z, w, d, y0, y1) { const o = c.O; o.caja('sillar', x, 0, z, w, y1, d, { tam: 2.8, color: 0xe2d6bd }); o.caja('sillar', x, 0, z, w + 0.5, 1.1, d + 0.5, { tam: 2.8, color: 0xb3a78f }); o.caja('sillar', x, y1 - 0.4, z, w + 0.26, 0.3, d + 0.26, { color: 0xf0e4cc, ao: 0 }); o.caja('tabla', x, y1, z, w * 0.94, 0.03, d * 0.94, { tam: 1.8, color: 0xc9a47c, ao: 0 }); for (const s of [-1, 1]) for (const f of [-0.25, 0.25]) { o.caja('liso', x + s * (w / 2 + 0.01), 2.6, z + f * d, 0.03, 1.1, 0.22, { color: 0x221d18, ao: 0 }); o.caja('liso', x + f * w, 2.6, z + s * (d / 2 + 0.01), 0.22, 1.1, 0.03, { color: 0x221d18, ao: 0 }); } },
  poste(c, r, x, z, w, d, y0, y1) { c.O.caja('tabla', x, y0, z, w * 0.8, y1 - y0, d * 0.8, { color: 0x9a6a42, tam: 1.2, ao: 0 }); },
  capitel(c, r, x, z, w, d, y0, y1) { const o = c.O; o.caja('tabla', x, y0, z, w, 0.18, d, { color: 0x8a5a36, ao: 0 }); o.cil('tejas', x, y0 + 0.18, z, 0.02, w * 0.76, y1 - y0 + 1.2, { seg: 4, ry: PI / 4, uv: false, tam: 2, color: 0xc4553c }); o.cil('metal', x, y1 + 1.3, z, 0.03, 0.05, 1.8, { seg: 6, color: 0xe0b34a }); estandarte(c.E, x + 0.6, y1 + 2.7, z, 1.1, 0.6, 0xffc23f); },
  pozo(c, r, x, z, w, d, y0, y1) { const o = c.O, R = w / 2; o.cil('sillar', x, 0, z, R, R * 1.05, y1, { seg: 16, color: 0xcfc2a6 }); o.cil('liso', x, y1, z, R * 0.76, R * 0.76, 0.02, { seg: 16, color: 0x173040 }); for (const s of [-1, 1]) o.caja('tabla', x + s * R * 0.9, 0, z, 0.1, 2.3, 0.1, { color: 0x9a6a42 }); for (const s of [-1, 1]) o.caja('tejas', x, 2.4, z + s * 0.42, 1.9, 0.08, 1.05, { rx: s * 0.6, color: 0xc4553c, ao: 0 }); o.cil('tabla', x, 1.8, z, 0.08, 0.08, R * 1.8, { centro: true, seg: 8, rz: PI / 2, color: 0xb98052 }); },
  molino(c, r, x, z, w, d, y0, y1) {
    const o = c.O, R = w / 2; o.cil('pared', x, 0, z, R * 0.72, R, y1, { seg: 18, tam: 2.6, color: 0xfff6e2 }); o.cil('sillar', x, 0, z, R * 1.02, R * 1.06, 0.7, { seg: 18, color: 0xb5aa94 }); o.cil('tejas', x, y1, z, 0.02, R * 0.9, 2.2, { seg: 18, color: 0x5f6b72 }); o.caja('tabla', x, 0, z + R * 0.98, 1.1, 2.1, 0.12, { color: 0x3f6f9c, ao: 0 }); for (const y of [3.4, 5.8]) o.caja('liso', x + R * 0.8, y, z, 0.2, 0.8, 0.6, { color: 0x38424e, ao: 0 });
    const asp = new THREE.Group(), M = new THREE.MeshLambertMaterial({ color: 0x8a5a36 }), T = new THREE.MeshLambertMaterial({ color: 0xfff6e2, side: THREE.DoubleSide }); for (let k = 0; k < 4; k++) { const b = new THREE.Group(); b.rotation.z = k * PI / 2; const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.6, 0.12), M); p.position.y = 2.3; const t = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 3.7), T); t.position.set(0.5, 2.6, 0); b.add(p, t); asp.add(b); } asp.position.set(x, y1 - 0.8, z + R * 0.92); c.E.mundo.add(asp); c.E.vivos.push((t) => { asp.rotation.z = t * 0.45; });
  },

  // ============================================================
  //  Laberinto
  // ============================================================
  setoB(c, r, x, z, w, d, y0, y1, az) {
    const hz = w >= d, L = hz ? w : d, g = hz ? d : w, n = Math.max(2, Math.round(L / 2.1)), bajo = y1 < 2; c.O.caja('sillar', x, 0, z, w + 0.08, 0.2, d + 0.08, { tam: 2, color: 0xd9cfe0 });
    for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n; c.O.malla('hojas', inflar(new THREE.BoxGeometry(1, 1, 1, 2, 2, 1).toNonIndexed(), az, 0.05), x + (hz ? f : 0), y1 / 2 + 0.08, z + (hz ? 0 : f), { sx: hz ? L / n * 1.08 : g * 0.98, sy: y1 - 0.12, sz: hz ? g * 0.98 : L / n * 1.08, tam: 1.6, ao: 0.5, color: bajo ? 0x93c46e : 0x6ea35c, variar: 0.25, az }); }
    for (let k = 0; k < L * 1.1; k++) { const f = (az() - 0.5) * L, s = az() < 0.5 ? -1 : 1, yy = 0.4 + az() * (y1 - 0.5); c.A.malla('liso', octa, x + (hz ? f : s * g * 0.52), yy, z + (hz ? s * g * 0.52 : f), { sx: 0.07, sy: 0.07, sz: 0.07, color: [0xff8fc7, 0xffffff, 0xffd166, 0xc77dff][az() * 4 | 0] }); }
  },
  grada(c, r, x, z, w, d, y0, y1) { const o = c.O, k = [0xe6dcf2, 0xf3ecff, 0xffffff][r.v || 0]; o.caja('sillar', x, y0, z, w, y1 - y0, d, { tam: 2.8, color: k, ao: 0.1 }); for (const s of [-1, 1]) { o.caja('sillar', x, y1 - 0.14, z + s * d / 2, w + 0.16, 0.15, 0.16, { color: 0xc9b2e6, ao: 0 }); o.caja('sillar', x + s * w / 2, y1 - 0.14, z, 0.16, 0.15, d + 0.16, { color: 0xc9b2e6, ao: 0 }); } },
  gradaE(c, r, x, z, w, d, y0, y1) { escalones(c, r, x, z, w, d, m(r.zb), y1, 5, 'sillar', { color: 0xf6f0ff, tam: 2 }); for (const s of [-1, 1]) { const hz = r.f[0] === 'x'; c.O.caja('sillar', x + (hz ? 0 : s * (w / 2 + 0.14)), m(r.zb), z + (hz ? s * (d / 2 + 0.14) : 0), hz ? w : 0.28, y1 - m(r.zb) + 0.14, hz ? 0.28 : d, { color: 0xd9cfe6, ao: 0 }); } },
  columna(c, r, x, z, w, d, y0, y1) { const o = c.O, R = w * 0.42; o.caja('sillar', x, y0, z, w * 1.1, 0.24, d * 1.1, { color: 0xffffff, ao: 0 }); o.cil('sillar', x, y0 + 0.24, z, R * 0.86, R, y1 - y0 - 0.5, { seg: 14, tam: 2, color: 0xffffff }); for (let k = 0; k < 8; k++) { const a = k * PI / 4; o.caja('sillar', x + Math.cos(a) * R * 0.92, y0 + 0.24, z + Math.sin(a) * R * 0.92, 0.05, y1 - y0 - 0.5, 0.05, { color: 0xe0d5f0, ao: 0 }); } o.caja('sillar', x, y1 - 0.26, z, w * 1.2, 0.26, d * 1.2, { color: 0xffffff, ao: 0 }); },
  losaT(c, r, x, z, w, d, y0, y1) { c.O.caja('sillar', x, y0, z, w, y1 - y0, d, { tam: 2.6, color: 0xffffff, ao: 0 }); for (const s of [-1, 1]) for (let k = 0; k < 9; k++) c.O.malla('metal', toro, x + (k - 4) * w / 9.5, (y0 + y1) / 2, z + s * (d / 2 + 0.02), { sx: 0.17, sy: 0.17, sz: 0.4, color: 0xe0b34a }); },
  torreta(c, r, x, z, w, d, y0, y1, az) {
    // torre de vigía de madera: patas cruzadas, plataforma y barandilla con hueco para la escalera
    const o = c.O, h = y1 - y0, madera = c.id === 'montana', k = madera ? 0xb98052 : 0xe6dcf2, mat = madera ? 'tabla' : 'sillar'; if (!madera) { o.caja('sillar', x, y0, z, w, h, d, { tam: 2.4, color: k }); o.caja('sillar', x, y1 - 0.3, z, w + 0.3, 0.2, d + 0.3, { color: 0xc9b2e6, ao: 0 }); } else {
      for (const s of [-1, 1]) for (const q of [-1, 1]) o.cil('corteza', x + s * (w / 2 - 0.16), y0, z + q * (d / 2 - 0.16), 0.15, 0.18, h, { seg: 8, color: 0xcfa882 }); const n = Math.round(h / 0.32); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { o.cil('corteza', x, y0 + (i + 0.5) * h / n, z + s * (d / 2 - 0.16), 0.15, 0.15, w, { centro: true, seg: 6, rz: PI / 2, color: tono(0xd9b088, 0.86 + az() * 0.2) }); o.cil('corteza', x + s * (w / 2 - 0.16), y0 + (i + 0.5) * h / n, z, 0.15, 0.15, d, { centro: true, seg: 6, rx: PI / 2, color: tono(0xd9b088, 0.86 + az() * 0.2) }); }
    }
    o.caja('tabla', x, y1 - 0.06, z, w + 0.1, 0.07, d + 0.1, { color: 0xd9a873, tam: 1.4, ao: 0 }); const e = c.mapa.escaleras.find((q) => Math.hypot(q.x - r.x, q.y - r.y) < 100) || { dx: 0, dy: 1 };
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (a === -e.dx && b === -e.dy) continue; o.caja('tabla', x + a * w / 2, y1 + 0.62, z + b * d / 2, a ? 0.08 : w, 0.08, a ? d : 0.08, { color: 0x8a5a36, ao: 0 }); o.caja('tabla', x + a * w / 2, y1 + 0.3, z + b * d / 2, a ? 0.06 : w, 0.06, a ? d : 0.06, { color: 0x8a5a36, ao: 0 }); } for (const s of [-1, 1]) for (const q of [-1, 1]) o.caja('tabla', x + s * w / 2, y1, z + q * d / 2, 0.12, 2.2, 0.12, { color: 0x8a5a36, ao: 0 }); o.cil('tejas', x, y1 + 2.2, z, 0.02, w * 0.86, 1.3, { seg: 4, ry: PI / 4, color: madera ? 0x7a5238 : 0x7f63c4 }); if (c.nieve(y1)) o.cil('nieve', x, y1 + 2.34, z, 0.02, w * 0.8, 1.26, { seg: 4, ry: PI / 4 });
  },
  farolillo(c, r, x, z, w, d, y0, y1) { const o = c.O; o.cil('metal', x, 0, z, 0.05, 0.08, y1 * 0.86, { seg: 8, color: 0xb08a3c }); o.malla('metal', toro, x, y1 * 0.88, z, { sx: 0.14, sy: 0.14, sz: 0.4, color: 0xd9b15a }); o.malla('liso:luz', esfera, x, y1, z, { sx: 0.22, sy: 0.26, sz: 0.22, color: 0xffe08a }); },
  maceta(c, r, x, z, w, d, y0, y1, az) { const o = c.O; o.cil('liso', x, 0, z, 0.38, 0.27, 0.62, { seg: 14, color: 0xc9704a }); o.malla('hojas', geoCopa(az, 1), x, 0.95, z, { sx: 0.42, sy: 0.48, sz: 0.42, color: 0x76ad5c }); for (let k = 0; k < 8; k++) { const a = az() * 6.28, b = az() * 1.2; o.malla('liso', octa, x + Math.cos(a) * 0.42 * Math.cos(b), 0.95 + Math.sin(b) * 0.48, z + Math.sin(a) * 0.42 * Math.cos(b), { sx: 0.07, sy: 0.07, sz: 0.07, color: [0xff8fc7, 0xffffff, 0xffd166][az() * 3 | 0] }); } },

  // ============================================================
  //  Montaña
  // ============================================================
  arbol(c, r, x, z, w, d, y0, y1, az) {
    const q = c.id === 'montana', s = q ? 0.95 + az() * 0.6 : 0.85 + az() * 0.4; arbol(c, x, z, s, az, q ? 2 : c.id === 'muralla' ? (az() < 0.7 ? 1 : 2) : 1, q ? y0 + 0.2 : 0);
    if (q && c.nieve(y0)) for (let k = 0; k < 5; k++) { const f = k / 5, R = (1.6 - f * 1.3) * s; c.O.cil('nieve', x, y0 + 0.2 + (1.95 + k * 1.02) * s, z, R * 0.18, R * 0.8, 0.62 * s, { seg: 9, ry: az() * 6, color: 0xffffff }); }
  },
  roca(c, r, x, z, w, d, y0, y1, az) { const h = y1 - y0, g = geoRoca(az, { irregular: 0.17, seg: 3 }); c.O.malla('roca', g, x, y0 + h / 2, z, { sx: w * 1.06, sy: h, sz: d * 1.06, tam: 2.4, ao: 0, color: 0xffffff }); if (c.nieve(y0)) c.O.malla('nieve', geoRoca(az, { irregular: 0.15, seg: 2, aplana: 1 }), x, y1 - 0.03, z, { sx: w * 0.86, sy: 0.24, sz: d * 0.86 }); },
  muelleM(c, r, x, z, w, d, y0, y1, az) { const n = Math.round(w / 0.34); for (let k = 0; k < n; k++) c.O.caja('tabla', x - w / 2 + (k + 0.5) * w / n, y1 - 0.1, z, w / n - 0.03, 0.1, d, { tam: 1.4, color: tono(0xd9a873, 0.84 + az() * 0.24), ao: 0 }); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) c.O.cil('tabla', x - w / 2 + (k + 0.3) * w / 4, 0, z + s * d / 2, 0.09, 0.1, 1.0, { seg: 8, color: 0xa87a4c }); },
  leños(c, r, x, z, w, d, y0, y1, az) { for (let f = 0; f < 3; f++) for (let k = 0; k < 4 - f; k++) c.O.cil('corteza', x + (k - (3 - f) / 2) * w / 4, y0 + 0.24 + f * 0.42, z, 0.24, 0.25, d, { centro: true, seg: 9, rx: PI / 2, color: tono(0xdcb48c, 0.86 + az() * 0.2) }); },
};

// ============================================================
//  Cada mapa: suelo, bordes y paisaje
// ============================================================
// pone el dibujo de una textura (hierba, tierra…) por encima de lo que se ha pintado en el suelo
function grano(p, tipo, L, esc, fuerza) { p.save(); p.globalCompositeOperation = 'multiply'; p.globalAlpha = fuerza; const t = p.createPattern(textura(tipo).image, 'repeat'); p.scale(esc, esc); p.fillStyle = t; p.fillRect(0, 0, L / esc, L / esc); p.restore(); }
function lejos(c, y, n, color, tipo) { const { W, H, az } = c; for (let k = 0; k < n; k++) { const a = az() * 6.28, R = 1.02 + az() * 0.5, x = W / 2 + Math.cos(a) * W * 0.74 * R, z = H / 2 + Math.sin(a) * H * 0.74 * R; if (x > -4 && x < W + 4 && z > -4 && z < H + 4) continue; arbol({ ...c, O: c.A }, x, z, 1.4 + az(), az, tipo, y(x, z)); } }

function ciudad(c) {
  const { E, mapa, W, H, az } = c, C = mapa.calles, L = mapa.ancho;
  suelo(E, mapa, { hundido: true, tipo: 'tierra', color: 0xa9a49a, tam: 3.4, fuera: 120, pinta: (p) => {
    const R = (x, y, w, h, col) => { p.fillStyle = col; p.fillRect(x, y, w, h); }; R(0, 0, L, L, 'rgba(196,190,178,1)');
    // césped o plaza dentro de cada manzana
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = 150 + i * 1080, y = 150 + j * 1080, k = j * 4 + i, verde = [0, 3, 5, 6, 12, 15].includes(k); R(x, y, 860, 860, verde ? 'rgba(136,178,98,1)' : [9].includes(k) ? 'rgba(214,190,150,1)' : k === 11 ? 'rgba(186,152,110,1)' : 'rgba(176,172,164,1)'); if (!verde) { p.strokeStyle = 'rgba(120,112,100,0.28)'; p.lineWidth = 2; for (let q = 0; q <= 860; q += 43) { p.beginPath(); p.moveTo(x + q, y); p.lineTo(x + q, y + 860); p.moveTo(x, y + q); p.lineTo(x + 860, y + q); p.stroke(); } } }
    manchas(p, az, 70, L, L, '60,90,40', 60, 200, 0.12);
    // calzadas, líneas y pasos de cebra
    for (const x of C) { R(x - 82, 0, 164, L, 'rgba(84,86,92,1)'); R(0, x - 82, L, 164, 'rgba(84,86,92,1)'); } R(0, 0, L, 60, 'rgba(84,86,92,1)'); R(0, L - 60, L, 60, 'rgba(84,86,92,1)'); R(0, 0, 60, L, 'rgba(84,86,92,1)'); R(L - 60, 0, 60, L, 'rgba(84,86,92,1)');
    for (const x of C) for (let y = 20; y < L; y += 110) if (!C.some((q) => Math.abs(q - y - 30) < 130)) { R(x - 5, y, 10, 60, 'rgba(250,236,170,0.9)'); R(y, x - 5, 60, 10, 'rgba(250,236,170,0.9)'); }
    for (const x of C) for (const y of C) for (const s of [-1, 1]) for (let k = -72; k < 78; k += 32) { R(x + k, y + s * 112 - 20, 18, 40, 'rgba(245,245,240,0.92)'); R(x + s * 112 - 20, y + k, 40, 18, 'rgba(245,245,240,0.92)'); }
    for (let k = 0; k < 60; k++) { const x = az() * L, y = az() * L, g = p.createRadialGradient(x, y, 0, x, y, 40 + az() * 70); g.addColorStop(0, 'rgba(40,38,36,0.2)'); g.addColorStop(1, 'rgba(40,38,36,0)'); p.fillStyle = g; p.fillRect(x - 120, y - 120, 240, 240); }
    // pista del colegio, caminos del parque
    const ex = 150 + 1080, ey = 150 + 3 * 1080; R(ex + 200, ey + 540, 470, 220, 'rgba(208,112,78,1)'); p.strokeStyle = '#fff'; p.lineWidth = 6; p.strokeRect(ex + 215, ey + 555, 440, 190); p.beginPath(); p.moveTo(ex + 435, ey + 555); p.lineTo(ex + 435, ey + 745); p.stroke(); p.beginPath(); p.arc(ex + 435, ey + 650, 45, 0, 7); p.stroke();
    const px = 150 + 1080, py = 150 + 1080; p.strokeStyle = 'rgba(222,204,168,1)'; p.lineWidth = 60; for (const [a, b, q, f] of [[0, 0, 860, 860], [860, 0, 0, 860], [430, 0, 430, 860], [0, 430, 860, 430]]) { p.beginPath(); p.moveTo(px + a, py + b); p.lineTo(px + q, py + f); p.stroke(); } p.fillStyle = 'rgba(222,204,168,1)'; p.beginPath(); p.arc(px + 430, py + 430, 170, 0, 7); p.fill(); grano(p, 'hierba', L, 0.55, 0.55); grano(p, 'tierra', L, 1.1, 0.4);
  } });
  horizonte(E, mapa, { color: 0x9aa58a, color2: 0x8c97a4, alto: 6, llano: 40, tipo: 'tierra', semilla: 21 });
  // la ciudad sigue por fuera: bloques altos con ventanas pintadas
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const p = cv.getContext('2d'); p.fillStyle = '#ffffff'; p.fillRect(0, 0, 128, 256); for (let f = 0; f < 16; f++) for (let k = 0; k < 6; k++) { p.fillStyle = az() < 0.2 ? '#ffe9a8' : `rgba(${60 + az() * 40 | 0},${84 + az() * 40 | 0},${110 + az() * 50 | 0},1)`; p.fillRect(8 + k * 20, 6 + f * 16, 13, 9); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const n = 64, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ map: t }), n), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color(); let k = 0;
  for (let i = 0; i < 16; i++) for (const [lx, lz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const f = (i + 0.5) / 16 * (W + 30) - 15, sep = 11 + az() * 16, w = 6 + az() * 3, h = 9 + az() * az() * 34, x = lx ? (lx < 0 ? -sep : W + sep) : f, z = lz ? (lz < 0 ? -sep : H + sep) : f; M4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, w)); im.setMatrixAt(k, M4); im.setColorAt(k++, cc.setHex([0xf0dfc4, 0xd8e2ea, 0xe6b8a0, 0xcfd6c4, 0xf4e6b8][az() * 5 | 0])); } im.count = k; E.mundo.add(im);
  porElBorde(c, 4, 1.4, (x, z, ry) => { c.O.caja('hormigon', x, 0, z, 4.02, 1.1, 0.3, { ry, color: 0xd9d6cf }); c.O.caja('liso', x, 0.7, z, 4.03, 0.16, 0.32, { ry, color: 0xe0483e, ao: 0 }); });
  matas(c, 420, 0x86b85a, { flores: [0xffd166, 0xffffff, 0xff8fc7], donde: (x, y) => { const i = Math.floor((x - 150) / 1080), j = Math.floor((y - 150) / 1080), a = (x - 150) % 1080, b = (y - 150) % 1080; return a < 850 && b < 850 && a > 10 && b > 10 && [0, 3, 5, 6, 12, 15].includes(j * 4 + i); } });
}

function muralla(c) {
  const { E, mapa, W, H, az } = c, L = mapa.ancho, a = 1080, b = L - 1080, q = L / 2;
  suelo(E, mapa, { hundido: true, tipo: 'hierba', color: 0x9dbb66, tam: 3, pinta: (p) => {
    manchas(p, az, 90, L, L, '60,90,20', 80, 300, 0.24); manchas(p, az, 60, L, L, '225,205,120', 60, 260, 0.22);
    // campos arados, caminos y el pueblo empedrado
    for (const [x, y, w, h, k] of [[1250, 60, 620, 300, 0], [2500, 60, 620, 300, 1], [1250, L - 360, 620, 300, 1], [2500, L - 360, 620, 300, 0], [60, 1950, 300, 640, 1], [L - 360, 1950, 300, 640, 0]]) { p.fillStyle = k ? 'rgba(214,186,92,0.9)' : 'rgba(150,112,72,0.9)'; p.fillRect(x, y, w, h); p.strokeStyle = k ? 'rgba(170,138,52,0.8)' : 'rgba(104,74,44,0.8)'; p.lineWidth = 7; for (let f = 12; f < (w > h ? h : w); f += 24) { p.beginPath(); if (w > h) { p.moveTo(x, y + f); p.lineTo(x + w, y + f); } else { p.moveTo(x + f, y); p.lineTo(x + f, y + h); } p.stroke(); } }
    for (const pts of [[[260, 260], [900, 640], [q, 760], [q, 1300]], [[L - 260, 260], [L - 900, 640], [q, 760]], [[260, L - 260], [900, L - 640], [q, L - 760], [q, L - 1300]], [[L - 260, L - 260], [L - 900, L - 640], [q, L - 760]], [[260, 260], [640, 900], [760, q], [1300, q]], [[260, L - 260], [640, L - 900], [760, q]], [[L - 260, 260], [L - 640, 900], [L - 760, q], [L - 1300, q]], [[L - 260, L - 260], [L - 640, L - 900], [L - 760, q]]]) camino(p, pts, 92, 'rgba(196,160,112,0.95)', az);
    p.fillStyle = 'rgba(206,194,170,1)'; p.fillRect(a, a, b - a, b - a); const az2 = azarDe(8); for (let y = a; y < b; y += 30) for (let x = a + ((y / 30) % 2) * 20; x < b; x += 40) { const k = az2(); p.fillStyle = `rgba(${156 + k * 56 | 0},${142 + k * 54 | 0},${118 + k * 50 | 0},0.6)`; p.fillRect(x + 1.5, y + 1.5, 37, 27); }
    camino(p, [[q, a], [q, b]], 150, 'rgba(226,214,188,0.75)', az, 'rgba(120,104,80,0.3)'); camino(p, [[a, q], [b, q]], 150, 'rgba(226,214,188,0.75)', az, 'rgba(120,104,80,0.3)'); p.fillStyle = 'rgba(226,214,188,0.85)'; p.beginPath(); p.arc(q, q + 40, 270, 0, 7); p.fill(); p.strokeStyle = 'rgba(180,92,72,0.6)'; p.lineWidth = 12; for (const R of [250, 180]) { p.beginPath(); p.arc(q, q + 40, R, 0, 7); p.stroke(); }
    for (const r of mapa.agua) { p.save(); p.filter = 'blur(6px)'; p.fillStyle = 'rgba(120,98,66,0.95)'; p.fillRect(r.x - r.w / 2 - 22, r.y - r.h / 2 - 22, r.w + 44, r.h + 44); p.restore(); }
  } });
  for (const r of mapa.agua) agua(E, m(r.x), 0.05, m(r.y), m(r.w), m(r.h));
  const y = horizonte(E, mapa, { color: 0x9dbb66, color2: 0x86906a, alto: 17, semilla: 5 }); porElBorde(c, 3.2, 1.2, (x, z, ry) => { for (const h of [0.5, 0.95]) c.O.caja('tabla', x, h, z, 3.24, 0.1, 0.08, { ry, color: 0xb98a5c, ao: 0 }); c.O.caja('tabla', x, 0, z, 0.14, 1.25, 0.14, { ry, color: 0x9a6a42 }); });
  porElBorde(c, 6, 4.6, (x, z) => arbol(c, x + (az() - 0.5) * 3, z + (az() - 0.5) * 2, 1.1 + az() * 0.6, az, az() < 0.6 ? 1 : 2)); lejos(c, y, 60);
  matas(c, 750, 0x9aba5a, { flores: [0xffd166, 0xffffff, 0xe63946], donde: (x, z) => x < a - 60 || x > b + 60 || z < a - 60 || z > b + 60 });
}

function laberinto(c) {
  const { E, mapa, W, H, az } = c, L = mapa.ancho, q = L / 2;
  suelo(E, mapa, { hundido: true, tipo: 'adoquin', color: 0xe6d9c6, tam: 2.4, pinta: (p) => {
    manchas(p, az, 80, L, L, '120,95,120', 60, 220, 0.14); manchas(p, az, 90, L, L, '110,150,70', 30, 130, 0.35);
    p.save(); p.filter = 'blur(6px)'; p.fillStyle = 'rgba(104,150,70,0.85)'; for (const r of mapa.cajas) if (r.t === 'setoB') p.fillRect(r.x - r.w / 2 - 16, r.y - r.h / 2 - 16, r.w + 32, r.h + 32); for (const r of mapa.casas) p.fillRect(r.x - r.w / 2 - 90, r.y - r.h / 2 - 90, r.w + 180, r.h + 180); p.restore();
    p.fillStyle = 'rgba(238,228,250,0.9)'; p.fillRect(q - 640, q - 640, 1280, 1280); p.strokeStyle = 'rgba(160,120,200,0.55)'; p.lineWidth = 14; p.strokeRect(q - 600, q - 600, 1200, 1200); p.lineWidth = 6; for (let k = -600; k <= 600; k += 100) { p.beginPath(); p.moveTo(q + k, q - 600); p.lineTo(q + k, q + 600); p.moveTo(q - 600, q + k); p.lineTo(q + 600, q + k); p.stroke(); }
    for (const e of mapa.esquinas) { for (const [R, col] of [[210, 'rgba(255,255,255,0.6)'], [170, 'rgba(190,150,205,0.6)'], [120, 'rgba(255,255,255,0.6)']]) { p.fillStyle = col; p.beginPath(); p.arc(e.x, e.y, R, 0, 7); p.fill(); } }
  } });
  const y = horizonte(E, mapa, { color: 0x8fbf74, color2: 0x8a86a8, alto: 20, semilla: 9 });
  porElBorde(c, 2.0, 1.15, (x, z, ry, k) => { c.O.malla('hojas', inflar(new THREE.BoxGeometry(1, 1, 1, 2, 2, 1).toNonIndexed(), az, 0.05), x, 2.3, z, { sx: 2.15, sy: 4.6, sz: 1.7, ry, tam: 1.6, color: 0x5f9450, variar: 0.15, az, ao: 0.45 }); if (k % 5 === 0) c.O.malla('hojas', geoCopa(az, 1), x, 5.3, z, { sx: 0.95, sy: 1.05, sz: 0.95, color: 0x76ad5c }); });
  porElBorde(c, 6.5, 5, (x, z) => arbol(c, x + (az() - 0.5) * 2, z, 1.2 + az() * 0.5, az, 1)); lejos(c, y, 50, 0, 1);
  matas(c, 700, 0x86b85a, { flores: [0xff8fc7, 0xc77dff, 0xffffff, 0xffd166] }); for (const s of [-1, 1]) for (const f of [-1, 1]) { llama(E, W / 2 + s * 7.2, 3.8, H / 2 + f * 7.2, 0.9); c.O.cil('metal', W / 2 + s * 7.2, 3.3, H / 2 + f * 7.2, 0.3, 0.14, 0.5, { seg: 10, color: 0xe0b34a }); }
}

function montana(c) {
  const { E, mapa, W, H, az } = c, T = mapa.terreno, L = mapa.ancho, n = T.nx;
  // el terreno: una malla con los colores según la altura y la cuesta (hierba, roca, nieve), y los caminos pintados
  const g = new THREE.BufferGeometry(), pos = [], uv = [], col = [], ix = [], a = new THREE.Color(), b = new THREE.Color(); const h = (i, j) => T.h[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
  const K = 2, N = (n - 1) * K + 1;       // el doble de puntos para que el color tenga más detalle (la forma es la misma)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / K * T.paso, y = j / K * T.paso, z = alturaTerreno(mapa, x, y), gx = (alturaTerreno(mapa, x + 40, y) - alturaTerreno(mapa, x - 40, y)) / 80, gy = (alturaTerreno(mapa, x, y + 40) - alturaTerreno(mapa, x, y - 40)) / 80, cu = Math.hypot(gx, gy), r = az();
    pos.push(m(x), m(z), m(y)); uv.push(m(x) / 3.2, m(y) / 3.2); a.setHex(0x86b55c).lerp(b.setHex(0x6f9a4c), r * 0.7).lerp(b.setHex(0xb0b46a), Math.max(0, Math.min(1, (z - 170) / 170))); const ro = Math.max(0, Math.min(1, (cu - 0.52) * 4)); a.lerp(b.setHex(0x9a948a), ro); const ni = Math.max(0, Math.min(1, (z - 285 + r * 46) / 90)) * (1 - ro * 0.7); a.lerp(b.setHex(0xffffff), ni); if (z < 14) a.lerp(b.setHex(0xd9c48e), 1 - z / 14); col.push(a.r, a.g, a.b);
    if (i < N - 1 && j < N - 1) { const p = j * N + i; ix.push(p, p + N, p + 1, p + 1, p + N, p + N + 1); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: textura('hierba'), vertexColors: true })); o.receiveShadow = true; o.castShadow = false; E.mundo.add(o); void h;
  for (const r of mapa.agua) { const w = agua(E, m(r.x), 0.32, m(r.y), m(r.w) * 1.45, m(r.h) * 1.45, true); w.scale.set(1, r.h / r.w, 1); }
  // por fuera el terreno sigue subiendo: falda que empieza a la altura del borde
  const F = 84, pts = []; for (let k = 0; k <= F; k++) { const t = k / F * 4, s = Math.floor(Math.min(3.999, t)), f = t - s, [x, y] = [[f * L, 0], [L, f * L], [L - f * L, L], [0, L - f * L]][s]; pts.push([x, y]); }
  const g2 = new THREE.BufferGeometry(), p2 = [], c2 = [], u2 = [], i2 = [], NR = 7; const pic = [2, 3, 5, 9].map((k) => [k, az() * 6.28]);
  for (let r = 0; r <= NR; r++) for (let k = 0; k <= F; k++) { const [x, y] = pts[k], dx = x - L / 2, dy = y - L / 2, d = Math.hypot(dx, dy), f = r / NR, sal = f * f * 5200, X = x + dx / d * sal, Y = y + dy / d * sal; let q = 0; for (const [w, fa] of pic) q += Math.sin(k / F * 6.283 * w + fa); const z = alturaTerreno(mapa, x, y) * (1 - f) + (r ? Math.pow(f, 1.3) * (900 + q * 260) + (az() - 0.5) * 160 * f : 0); p2.push(m(X), m(z) - (r ? 0 : 0.03), m(Y)); u2.push(m(X) / 5, m(Y) / 5); a.setHex(0x7fae58).lerp(b.setHex(0x8f9ba6), Math.min(1, z / 520)).lerp(b.setHex(0xffffff), Math.max(0, Math.min(1, (z - 640 + (az() - 0.5) * 200) / 180))); c2.push(a.r, a.g, a.b); if (r < NR && k < F) { const A = r * (F + 1) + k; i2.push(A, A + 1, A + F + 1, A + 1, A + F + 2, A + F + 1); } }
  g2.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); g2.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3)); g2.setIndex(i2); g2.computeVertexNormals(); E.mundo.add(new THREE.Mesh(g2, new THREE.MeshLambertMaterial({ map: textura('hierba'), vertexColors: true, side: THREE.DoubleSide })));
  // borde de rocas y pinos
  for (let k = 0; k < 150; k++) { const t = (k + az() * 0.6) / 150 * 4, s = Math.floor(Math.min(3.999, t)), f = t - s, [x, y, nx, ny] = [[f * L, 0, 0, -1], [L, f * L, 1, 0], [L - f * L, L, 0, 1], [0, L - f * L, -1, 0]][s], yy = m(alturaTerreno(mapa, x, y)), q = 1 + az() * 1.1; c.O.malla('roca', geoRoca(az, { irregular: 0.22, seg: 2, aplana: 0.7 }), m(x) + nx * 1.3, yy + q * 0.6, m(y) + ny * 1.3, { sx: 3, sy: q * 1.9, sz: 3, ry: az() * 6, tam: 2.4, color: 0xaeb0ac }); if (k % 2) arbol(c, m(x) + nx * (4 + az() * 3), m(y) + ny * (4 + az() * 3), 1.2 + az() * 0.7, az, 2, yy - 0.3); }
  // hierba y flores (siguen la altura del terreno)
  const pt = []; for (let k = 0; k < 2600 && pt.length < 900; k++) { const x = 30 + az() * (L - 60), y = 30 + az() * (L - 60), z = alturaTerreno(mapa, x, y); if (z > 12 && z < 260 && libre({ ...mapa, cajas: mapa.cajas.filter((r) => Math.abs(r.x - x) < 300 && Math.abs(r.y - y) < 300).map((r) => ({ ...r, z0: 0 })) }, x, y, 12)) pt.push([m(x), m(z), m(y), az()]); }
  for (const [x, y, z, f] of pt) { if (f < 0.24) c.A.malla('liso', octa, x, y + 0.24, z, { sx: 0.07, sy: 0.07, sz: 0.07, color: [0xffd166, 0xffffff, 0xc77dff, 0xff8fc7][(f * 100 | 0) % 4] }); for (let k = 0; k < 2; k++) c.A.cil('liso', x + (k - 0.5) * 0.12, y - 0.04, z, 0.0, 0.05, 0.3 + f * 0.2, { seg: 3, rz: (k - 0.5) * 0.5, color: tono(0x7fae55, 0.8 + f * 0.4) }); }
}
void dode; void chorros; void rueda; void tonel; void piedrecitas; void estandarte;
