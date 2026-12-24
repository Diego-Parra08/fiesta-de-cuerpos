// ============================================================
//  mapas3d.js — Los escenarios de «Captura la bandera»
// ------------------------------------------------------------
//  El servidor manda cajas (qué ocupa cada cosa y de qué altura a
//  qué altura) y aquí cada una se convierte en algo bonito: muros
//  de piedra, coches calcinados, árboles, la torre con su escalera…
//  Lo que se ve ocupa lo mismo que lo que choca.
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { ESCALA } from './compartido/fps.mjs';
import { Obra, geoRoca, geoCopa, suelo, horizonte, cielo, sombrasFijas, llama, humo, estandarte, azarDe, textura } from './obra3d.js';

export const m = (px) => px / ESCALA;
const COL = { rojo: 0xff4d6d, azul: 0x4cc9f0 };
const esfera = new THREE.SphereGeometry(1, 14, 10), saco = new THREE.SphereGeometry(1, 7, 5), dode = new THREE.IcosahedronGeometry(1, 0), octa = new THREE.OctahedronGeometry(1, 0), toro = new THREE.TorusGeometry(1, 0.12, 8, 24), prisma = new THREE.CylinderGeometry(1, 1, 1, 3);

export function construirBandera(E, mapa) {
  const id = mapa.id, tema = mapa.tema, W = m(mapa.ancho), H = m(mapa.alto), az = azarDe(id.length * 977 + 13), O = new Obra();
  E.vivos = []; E.camera.far = 460; E.camera.updateProjectionMatrix();
  const dir = cielo(E, tema, W, H);
  const A = new Obra();                                       // A = adornos (flores, papeles, árboles lejanos…)
  const ctx = { E, O, A, mapa, W, H, az, tema, id };
  ({ bosque, laberinto, castillo, ruinas })[id](ctx);
  for (const r of mapa.cajas) (PIEZAS[r.t] || PIEZAS.pared)(ctx, r, m(r.x), m(r.y), m(r.w), m(r.h), m(r.z0 || 0), m(r.z1), azarDe(Math.round(r.x * 7 + r.y * 131 + (r.z0 || 0))));
  for (const s of mapa.escaleras || []) escalera(ctx, s);
  bases(ctx);
  O.terminar(E, { trozos: [W, H, 4, 2] }); A.terminar(E, { sombra: false, trozos: [W, H, 3, 2], adorno: 0.5 });
  sombrasFijas(E, W, H, dir, { color: tema.luz, ...(id === 'ruinas' ? { fuerza: 3.0, ambiente: 2.1, cieloC: 0xf0e2d0, sueloC: 0x9a8a78 } : id === 'castillo' ? { fuerza: 2.6, ambiente: 1.8, cieloC: 0xdfe6ff, sueloC: 0x9a9468 } : id === 'laberinto' ? { fuerza: 2.3, ambiente: 1.8, cieloC: 0xf0e4ff, sueloC: 0x9a8c84 } : { fuerza: 2.5, ambiente: 1.75, sueloC: 0x8a9468 }) });
}

// ============================================================
//  Piezas: una función por tipo de caja
//  (c, r, x, z, w, d, y0, y1, az) en metros
// ============================================================
export const PIEZAS = {
  pared(c, r, x, z, w, d, y0, y1) { c.O.caja('sillar', x, y0, z, w, y1 - y0, d, { tam: 3 }); },

  // ---------- sala de bombas ----------
  bunker(c, r, x, z, w, d, y0, y1) {
    c.O.caja('hormigon', x, y0, z, w, y1 - y0, d, { color: 0xb9c0b4, tam: 2 });
    if (y0 < 0.1) { const L = Math.max(w, d), hx = w >= d, n = Math.max(1, Math.round(L / 0.42)); for (let k = 0; k < n; k++) c.O.caja('liso', x + (hx ? (k + 0.5) * L / n - L / 2 : 0), 0.12, z + (hx ? 0 : (k + 0.5) * L / n - L / 2), hx ? L / n : w + 0.03, 0.2, hx ? d + 0.03 : L / n, { color: k % 2 ? 0xffd23f : 0x24242c, ao: 0 }); }
    if (y1 > 2.8) c.O.caja('metal', x, y1 - 0.14, z, w + 0.05, 0.14, d + 0.05, { color: 0x7d8894, ao: 0 });
  },
  bunkerT(c, r, x, z, w, d, y0, y1) {
    const o = c.O; o.caja('metal', x, y0, z, w, y1 - y0, d, { color: 0x8a948e, ao: 0, tam: 2 }); o.caja('liso:luz', x, y0 - 0.05, z + d * 0.1, w * 0.4, 0.05, 0.3, { color: 0xfff3cf });
    // antena, sirena y dos cohetes en el tejado
    const s = x < c.W / 2 ? 1 : -1; o.cil('metal', x - s * w * 0.32, y1, z - d * 0.3, 0.04, 0.06, 2.6, { seg: 8, color: 0x8a949e, ao: 0 }); o.malla('metal', new THREE.SphereGeometry(0.62, 18, 8, 0, 6.3, 0, 1.1), x - s * w * 0.32, y1 + 2.2, z - d * 0.3, { rx: 2.2, ry: s * 0.6, color: 0xf0f3f5 }); o.malla('liso:luz', esfera, x + s * w * 0.36, y1 + 0.16, z + d * 0.36, { sx: 0.15, sy: 0.19, sz: 0.15, color: 0xff4a4a });
    for (const k of [0, 1]) { const px = x + s * (0.2 + k * 0.75), pz = z - d * 0.18; o.caja('metal', px, y1, pz, 0.5, 0.16, 0.9, { color: 0x5d6873, ao: 0 }); o.cil('liso', px, y1 + 0.55, pz, 0.17, 0.17, 1.15, { centro: true, seg: 14, rx: 0.95, color: 0xf4f4f0, ao: 0 }); o.cil('liso', px, y1 + 0.55 + 0.72 * Math.cos(0.95), pz + 0.72 * Math.sin(0.95), 0.0, 0.17, 0.34, { centro: true, seg: 14, rx: 0.95, color: 0xe63946, ao: 0 }); }
  },
  consolaB(c, r, x, z, w, d, y0, y1) {
    const o = c.O; o.caja('metal', x, 0, z, w, y1 - 0.06, d, { color: 0x4f5b66, tam: 1.4 }); o.caja('metal', x, y1 - 0.08, z + 0.05, w + 0.08, 0.08, d + 0.14, { color: 0x323b46, ao: 0 });
    for (let k = 0; k < 9; k++) o.caja('liso:luz', x - w * 0.42 + k * w * 0.105, y1, z + 0.12 + (k % 2) * 0.12, 0.12, 0.03, 0.08, { color: [0x7ae582, 0xffd23f, 0x4cc9f0, 0xff6b6b][k % 4] });
    o.cil('metal', x + w * 0.36, y1, z + 0.1, 0.16, 0.19, 0.06, { seg: 18, color: 0xffd23f, ao: 0 }); o.cil('liso:luz', x + w * 0.36, y1 + 0.06, z + 0.1, 0.11, 0.12, 0.07, { seg: 18, color: 0xff3030 }); o.cil('metal', x - w * 0.36, y1, z + 0.08, 0.02, 0.025, 0.2, { seg: 6, rx: 0.3, color: 0xc4ccd4, ao: 0 }); o.malla('liso', esfera, x - w * 0.36, y1 + 0.2, z + 0.14, { sx: 0.05, sy: 0.05, sz: 0.05, color: 0xe63946 });
  },

  // ---------- naturaleza ----------
  arbol(c, r, x, z, w, d, y0, y1, az) { arbol(c, x, z, 0.85 + az() * 0.4, az, c.id === 'castillo' ? 1 : undefined, 0); },
  roca(c, r, x, z, w, d, y0, y1, az) {
    const g = geoRoca(az, { irregular: 0.15, seg: 3 }); c.O.malla('roca', g, x, (y0 + y1) / 2, z, { sx: w * 1.06, sy: y1 - y0, sz: d * 1.06, tam: 2.4, ao: 0.35, color: 0xb9b8b2 });
    if (c.id === 'bosque') { c.O.malla('hierba', geoRoca(az, { irregular: 0.2, seg: 3, aplana: 1 }), x + (az() - 0.5) * w * 0.2, y1 - 0.03, z + (az() - 0.5) * d * 0.2, { sx: w * 0.62, sy: 0.09, sz: d * 0.62, color: 0x7da05a }); }   // musgo
    for (let k = 0; k < 4; k++) { const a = az() * 6.28, s = 0.15 + az() * 0.25; c.O.malla('roca', dode, x + Math.cos(a) * (w / 2 + 0.25), s * 0.4, z + Math.sin(a) * (d / 2 + 0.25), { sx: s, sy: s * 0.7, sz: s, rx: az() * 3, color: 0xa9a8a2 }); }
  },
  tronco(c, r, x, z, w, d, y0, y1, az) {
    const largoX = w >= d, L = largoX ? w : d, g = largoX ? d : w, alto = y1 - y0;
    if (alto < 1.4) {                             // tronco caído, con sus anillos y musgo
      c.O.cil('corteza', x, alto / 2, z, 0.5, 0.52, L, { centro: true, seg: 12, uv: false, tam: 1.4, rx: largoX ? 0 : Math.PI / 2, rz: largoX ? Math.PI / 2 : 0, color: 0xcfae90 });
      for (const s of [-1, 1]) c.O.cil('madera', x + (largoX ? s * (L / 2 + 0.005) : 0), alto / 2, z + (largoX ? 0 : s * (L / 2 + 0.005)), 0.46, 0.46, 0.02, { centro: true, rx: largoX ? 0 : Math.PI / 2, rz: largoX ? Math.PI / 2 : 0, color: 0xf2d3a4 });
      for (let k = 0; k < 3; k++) { const f = (az() - 0.5) * L * 0.8; c.O.malla('hojas', geoCopa(az, 0), x + (largoX ? f : 0), alto - 0.03, z + (largoX ? 0 : f), { sx: 0.35, sy: 0.12, sz: 0.3, color: 0x7da05a }); }
    } else {                                      // pared de cabaña: troncos apilados
      const n = Math.round(alto / 0.3), ra = alto / n / 2;
      for (let k = 0; k < n; k++) { const t = 0.9 + az() * 0.2; c.O.cil('corteza', x, ra + k * ra * 2, z, ra * 1.02, ra * 1.02, L + (k % 2 ? 0.24 : 0), { centro: true, seg: 9, tam: 1.2, rx: largoX ? 0 : Math.PI / 2, rz: largoX ? Math.PI / 2 : 0, color: new THREE.Color(0xdcb48c).multiplyScalar(t).getHex() }); for (const s of [-1, 1]) c.O.cil('madera', x + (largoX ? s * (L / 2 + (k % 2 ? 0.125 : 0.005)) : 0), ra + k * ra * 2, z + (largoX ? 0 : s * (L / 2 + (k % 2 ? 0.125 : 0.005))), ra * 0.9, ra * 0.9, 0.015, { centro: true, seg: 9, rx: largoX ? 0 : Math.PI / 2, rz: largoX ? Math.PI / 2 : 0, color: 0xf5dcb0 }); }
    }
  },
  puente(c, r, x, z, w, d, y0, y1, az) {
    // tablones atravesados y barandilla de cuerda
    const n = Math.round(w / 0.42);
    for (let k = 0; k < n; k++) c.O.caja('madera', x - w / 2 + (k + 0.5) * w / n, y1 - 0.1, z, w / n - 0.05, 0.1, d + (az() - 0.5) * 0.14, { tam: 1.6, color: new THREE.Color(0xffffff).multiplyScalar(0.85 + az() * 0.25).getHex(), ry: (az() - 0.5) * 0.02 });
    for (const s of [-1, 1]) { c.O.caja('madera', x, 0.02, z + s * d * 0.42, w, 0.2, 0.2, { color: 0xb08a66 }); for (const f of [-0.5, 0, 0.5]) c.O.cil('madera', x + f * (w - 0.2), 0.1, z + s * (d / 2 + 0.05), 0.07, 0.08, 1.0, { seg: 8, color: 0xc49a70 }); for (const q of [-1, 1]) c.O.cil('madera', x + q * w / 4, 0.98, z + s * (d / 2 + 0.05), 0.028, 0.028, w / 2, { centro: true, seg: 6, rz: Math.PI / 2 + q * 0.0, color: 0xd9c08c }); }
  },
  setoL(c, r, x, z, w, d, y0, y1, az) {
    const largoX = w >= d, L = largoX ? w : d, g = largoX ? d : w, n = Math.max(2, Math.round(L / 1.6)), bajo = y1 < 2;
    c.O.caja('sillar', x, 0, z, w + 0.1, 0.22, d + 0.1, { tam: 2, color: 0xd9cfe0 });
    for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n; const gg = new THREE.BoxGeometry(1, 1, 1, 2, 2, 1).toNonIndexed(); inflar(gg, az, 0.055); c.O.malla('hojas', gg, x + (largoX ? f : 0), y1 / 2 + 0.08, z + (largoX ? 0 : f), { sx: largoX ? L / n * 1.12 : g * 0.98, sy: y1 - 0.12, sz: largoX ? g * 0.98 : L / n * 1.12, tam: 1.5, ao: 0.5, color: bajo ? 0x93c46e : 0x6ea35c, variar: 0.25, az }); }
    for (let k = 0; k < L * (bajo ? 3 : 2); k++) { const f = (az() - 0.5) * L, s = az() < 0.5 ? -1 : 1, yy = 0.4 + az() * (y1 - 0.5); c.A.malla('liso', octa, x + (largoX ? f : s * g * 0.52), yy, z + (largoX ? s * g * 0.52 : f), { sx: 0.055, sy: 0.055, sz: 0.055, color: [0xff8fc7, 0xffffff, 0xffd166, 0xc77dff][az() * 4 | 0] }); }
  },

  // ---------- castillo ----------
  almena(c, r, x, z, w, d, y0, y1, az) {
    const largoX = w >= d, L = largoX ? w : d, g = largoX ? d : w, b = c.mapa.bases[r.x < c.mapa.ancho / 2 ? 'rojo' : 'azul'];
    const fuera = largoX ? Math.sign(r.y - b.y) : Math.sign(r.x - b.x);
    c.O.caja('sillar', x, 0, z, w, y1, d, { tam: 2.6, color: 0xe2d6bd });
    c.O.caja('sillar', x, 0, z, w + (largoX ? 0.1 : 0.26), 0.5, d + (largoX ? 0.26 : 0.1), { tam: 2.6, color: 0xbfb49d });
    c.O.caja('madera', x, y1, z, largoX ? w : g * 0.72, 0.03, largoX ? g * 0.72 : d, { tam: 1.6, color: 0xc9a47c });
    const n = Math.round(L / 1.05);
    for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n, o = fuera * (g / 2 - 0.12); c.O.caja('sillar', x + (largoX ? f : o), y1, z + (largoX ? o : f), largoX ? 0.62 : 0.26, 0.62, largoX ? 0.26 : 0.62, { tam: 1.4, color: 0xe8dcc4 }); }
    // aspilleras
    for (let k = 0; k < Math.floor(L / 3); k++) { const f = -L / 2 + (k + 0.5) * L / Math.floor(L / 3); c.O.caja('liso', x + (largoX ? f : fuera * (g / 2 + 0.005)), 1.9, z + (largoX ? fuera * (g / 2 + 0.005) : f), largoX ? 0.13 : 0.02, 0.9, largoX ? 0.02 : 0.13, { color: 0x1d1a17, ao: 0 }); }
  },
  dintel(c, r, x, z, w, d, y0, y1) {
    PIEZAS_dintel(c, x, z, w, d, y0, y1, r);
  },
  torre(c, r, x, z, w, d, y0, y1, az) {
    const eq = r.x < c.mapa.ancho / 2 ? 'rojo' : 'azul', R = w * 0.62, col = COL[eq], o = c.O;
    o.cil('sillar', x, 0, z, R, R * 1.05, y1, { seg: 18, tam: 2.6, color: 0xe2d6bd }); o.cil('sillar', x, 0, z, R * 1.1, R * 1.22, 0.9, { seg: 18, tam: 2.6, color: 0xbfb49d });
    o.cil('sillar', x, y1 - 0.5, z, R * 1.2, R * 1.02, 0.5, { seg: 18, color: 0xcfc3aa }); o.cil('sillar', x, y1, z, R * 1.2, R * 1.2, 0.16, { seg: 18, color: 0xe8dcc4 });
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; o.caja('sillar', x + Math.cos(a) * R * 1.1, y1 + 0.16, z + Math.sin(a) * R * 1.1, 0.3, 0.62, 0.55, { ry: -a, tam: 1.4, color: 0xe8dcc4 }); }
    o.cil('tejas', x, y1 + 0.9, z, 0.02, R * 1.08, 3.0, { seg: 18, uv: true, color: col }); o.cil('madera', x, y1 + 0.16, z, R * 0.7, R * 0.7, 0.8, { seg: 12, color: 0xb08a66 });
    o.cil('metal', x, y1 + 3.8, z, 0.03, 0.04, 1.3, { seg: 6 }); estandarte(c.E, x + 0.42, y1 + 4.8, z, 0.8, 0.5, col);
    for (const h of [2.6, 5.4]) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + h; o.caja('liso', x + Math.cos(a) * (R + 0.02), h, z + Math.sin(a) * (R + 0.02), 0.06, 1.0, 0.16, { ry: -a, color: 0x1d1a17, ao: 0 }); }
    const s = Math.sign(c.mapa.ancho / 2 - r.x); estandarte(c.E, x + s * (R + 0.12), y1 - 2.6, z, 0.95, 2.6, col, s * Math.PI / 2);
  },
  torreon(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O;
    o.caja('sillar', x, 0, z, w, y1 - 0.06, d, { tam: 2.6, color: 0xd9ccb2 }); o.caja('sillar', x, 0, z, w + 0.36, 0.7, d + 0.36, { tam: 2.6, color: 0xb3a78f });
    o.caja('madera', x, y1 - 0.06, z, w, 0.06, d, { tam: 1.8, color: 0xd0a878 });                                     // tarima de arriba
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 9; k++) { const l = k % 2 ? 0.75 : 0.5; o.caja('sillar', x + sx * (w / 2 - l / 2 + 0.05), 0.7 + k * 0.58, z + sz * (d / 2 - (1.25 - l) / 2 + 0.05), l, 0.54, 1.25 - l, { tam: 1.3, color: 0xf0e4cc, ao: 0 }); }   // esquinas
    for (const sx of [-1, 1]) { for (const h of [1.6, 3.7]) for (const f of [-0.28, 0.28]) { o.caja('sillar', x + sx * (w / 2 + 0.02), h - 0.1, z + f * d, 0.1, 1.3, 0.52, { color: 0xf0e4cc, tam: 1 }); o.caja('liso', x + sx * (w / 2 + 0.06), h, z + f * d, 0.05, 1.05, 0.22, { color: 0x1a1714, ao: 0 }); }
      estandarte(c.E, x + sx * (w / 2 + 0.12), 3.6, z, 1.2, 3.0, sx < 0 ? COL.rojo : COL.azul, sx * Math.PI / 2); }
    // cornisa y ménsulas
    for (const s of [-1, 1]) { o.caja('sillar', x, y1 - 0.42, z + s * (d / 2 + 0.08), w + 0.34, 0.3, 0.18, { color: 0xf0e4cc, tam: 1.4 }); o.caja('sillar', x + s * (w / 2 + 0.08), y1 - 0.42, z, 0.18, 0.3, d + 0.34, { color: 0xf0e4cc, tam: 1.4 }); }
    // brasero encendido y mástil en una esquina
    o.cil('metal', x, y1, z, 0.3, 0.16, 0.5, { seg: 10, color: 0x8a8078 }); llama(c.E, x, y1 + 0.5, z, 0.8);
  },
  merlon(c, r, x, z, w, d, y0, y1) { c.O.caja('sillar', x, y0, z, w, y1 - y0, d, { tam: 1.4, color: 0xe8dcc4 }); c.O.caja('sillar', x, y1 - 0.02, z, w + 0.1, 0.1, d + 0.1, { tam: 1.4, color: 0xfff2da }); },
  muro(c, r, x, z, w, d, y0, y1, az) {
    // muro de campo medio derruido
    const largoX = w >= d, L = largoX ? w : d, n = Math.max(2, Math.round(L / 0.9));
    for (let k = 0; k < n; k++) { const f = -L / 2 + (k + 0.5) * L / n, h = y1 - (k === 0 || k === n - 1 ? y1 * 0.18 * az() : 0.1 * az()); c.O.caja('sillar', x + (largoX ? f : 0), 0, z + (largoX ? 0 : f), largoX ? L / n + 0.01 : w, h, largoX ? d : L / n + 0.01, { tam: 2, color: 0xcabfa8, variar: 0.15, az }); if (az() < 0.7) c.O.malla('roca', dode, x + (largoX ? f : (az() - 0.5)), h, z + (largoX ? (az() - 0.5) * d : f), { sx: 0.22, sy: 0.12, sz: 0.2, ry: az() * 6, color: 0xd9d0bd }); }
    for (let k = 0; k < L * 1.5; k++) { const s = az() < 0.5 ? -1 : 1, f = (az() - 0.5) * L, q = 0.08 + az() * 0.18; c.O.malla('roca', dode, x + (largoX ? f : s * (w / 2 + 0.2 + az() * 0.4)), q * 0.5, z + (largoX ? s * (d / 2 + 0.2 + az() * 0.4) : f), { sx: q, sy: q * 0.7, sz: q, rx: az() * 3, color: 0xc4bba6 }); }
  },
  carro(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O; o.caja('madera', x, 0.62, z, w * 0.92, 0.12, d * 0.8, { color: 0xc79a6a }); for (const s of [-1, 1]) { o.caja('madera', x, 0.72, z + s * d * 0.4, w * 0.92, 0.36, 0.07, { color: 0xb98c5e }); for (const q of [-0.3, 0.3]) rueda(o, x + q * w, 0.48, z + s * d * 0.5, 0.48, 'z'); }
    o.malla('paja', geoRoca(az, { irregular: 0.2, aplana: 0.8 }), x, 1.02, z, { sx: w * 0.86, sy: 0.72, sz: d * 0.74, tam: 1.2, color: 0xffffff }); o.caja('madera', x + w * 0.62, 0.6, z, w * 0.4, 0.07, 0.08, { color: 0xb98c5e, rz: -0.18 });
  },
  barril(c, r, x, z, w, d, y0, y1, az) { const R = w * 0.27; for (const [dx, dz, t] of [[-0.24, -0.2, 0], [0.24, -0.16, 0], [0.02, 0.24, 0]]) tonel(c.O, x + dx * w, 0, z + dz * d, R, y1, 0xc9995f); },
  heno(c, r, x, z, w, d, y0, y1, az) { c.O.malla('paja', geoRoca(az, { irregular: 0.05, aplana: 1, seg: 3 }), x, y1 / 2, z, { sx: w, sy: y1, sz: d, tam: 1.1, ao: 0.35, ry: (az() - 0.5) * 0.1 }); for (const f of [-0.25, 0.25]) c.O.caja('corteza', x + f * w, 0, z, 0.05, y1 + 0.02, d * 1.0, { color: 0x9a6b3a }); },
  catapulta(c, r, x, z, w, d, y0, y1) {
    const o = c.O; for (const s of [-1, 1]) { o.caja('madera', x, 0.5, z + s * d * 0.38, w, 0.2, 0.2, { color: 0xb98c5e }); for (const q of [-0.36, 0.36]) rueda(o, x + q * w, 0.42, z + s * d * 0.5, 0.42, 'z'); o.caja('madera', x - 0.1, 0.7, z + s * d * 0.3, 0.18, 1.5, 0.18, { color: 0xc79a6a }); o.caja('madera', x - 0.55, 0.6, z + s * d * 0.3, 0.14, 1.5, 0.14, { rz: -0.6, color: 0xb98c5e }); }
    o.cil('madera', x - 0.1, 2.05, z, 0.09, 0.09, d * 0.75, { centro: true, rx: Math.PI / 2, seg: 8 }); o.caja('madera', x + 0.3, 1.0, z, 3.0, 0.16, 0.16, { rz: 0.55, color: 0xd0a878 }); o.malla('roca', dode, x + 1.35, 2.35, z, { sx: 0.34, sy: 0.34, sz: 0.34 }); o.caja('sillar', x - 1.0, 0.7, z, 0.6, 0.55, 0.6, { tam: 1 });
  },
  caja(c, r, x, z, w, d, y0, y1, az) {
    // cajón de madera con refuerzos y aspas
    const o = c.O, g = 0.09, n = Math.max(1, Math.round(y1 / 1.1)), h = y1 / n;
    for (let k = 0; k < n; k++) { const yb = k * h; o.caja('madera', x, yb, z, w - 0.06, h, d - 0.06, { tam: 1.2, color: 0xe0b684 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.caja('madera', x + sx * (w / 2 - g / 2), yb, z + sz * (d / 2 - g / 2), g, h, g, { tam: 1, color: 0xb98a58 }); for (const yy of [yb, yb + h - g]) { for (const s of [-1, 1]) { o.caja('madera', x, yy, z + s * (d / 2 - g / 2), w, g, g, { tam: 1, color: 0xc49660 }); o.caja('madera', x + s * (w / 2 - g / 2), yy, z, g, g, d, { tam: 1, color: 0xc49660 }); } }
      const an = Math.atan2(h - 0.16, w - 0.16), l = Math.hypot(h - 0.2, w - 0.2); for (const s of [-1, 1]) o.caja('madera', x, yb + h / 2 - g / 2, z + s * (d / 2 - 0.02), l, g, 0.05, { rz: s * an, tam: 1, color: 0xb98a58, ao: 0 }); }
  },

  // ---------- laberinto ----------
  fuente(c, r, x, z, w, d, y0, y1) {
    const o = c.O, R = w / 2; o.cil('sillar', x, 0, z, R, R * 1.04, y1, { seg: 28, tam: 2, color: 0xf3ecff, abierto: false }); o.malla('sillar', toro, x, y1, z, { sx: R * 0.94, sy: R * 0.94, sz: 1.1, rx: Math.PI / 2, color: 0xffffff }); o.cil('liso', x, y1 - 0.12, z, R * 0.86, R * 0.86, 0.14, { seg: 28, color: 0x64c7e8 });
    const ag = agua(c.E, x, y1 + 0.03, z, R * 1.7, R * 1.7, true); void ag;
    chorros(c.E, x, 2.9, z, R * 0.6);
  },
  fuenteC(c, r, x, z, w, d, y0, y1) { const o = c.O; o.cil('sillar', x, 0, z, 0.22, 0.45, 2.2, { seg: 14, color: 0xf3ecff }); o.cil('sillar', x, 1.65, z, 1.0, 0.3, 0.28, { seg: 22, color: 0xffffff }); o.cil('sillar', x, 2.5, z, 0.55, 0.16, 0.22, { seg: 18, color: 0xffffff }); o.malla('sillar', esfera, x, 2.95, z, { sx: 0.24, sy: 0.24, sz: 0.24, color: 0xffffff }); },
  estatua(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O, k = 0xf3efe6; o.caja('sillar', x, 0, z, w, 0.25, d, { color: 0xd9d0e0 }); o.caja('sillar', x, 0.25, z, w * 0.78, 0.95, d * 0.78, { color: 0xe9e2ef, tam: 1.4 }); o.caja('sillar', x, 1.2, z, w * 0.9, 0.12, d * 0.9, { color: 0xffffff });
    // figura de mármol con espada
    for (const s of [-1, 1]) o.cil('sillar', x, 1.32, z + s * 0.1, 0.075, 0.09, 0.62, { seg: 9, color: k, rx: s * 0.05 }); o.cil('sillar', x, 1.88, z, 0.2, 0.15, 0.55, { seg: 12, color: k }); o.malla('sillar', esfera, x, 2.6, z, { sx: 0.125, sy: 0.155, sz: 0.125, color: k }); o.cil('sillar', x, 2.36, z, 0.05, 0.06, 0.14, { seg: 8, color: k });
    o.cil('sillar', x + 0.14, 1.86, z + 0.23, 0.05, 0.055, 0.55, { seg: 8, color: k, rz: -0.5 }); o.cil('sillar', x + 0.02, 2.2, z - 0.28, 0.05, 0.055, 0.5, { seg: 8, color: k, rx: -0.9 }); o.caja('metal', x + 0.02, 2.4, z - 0.5, 0.03, 0.95, 0.07, { color: 0xffffff }); o.malla('hojas', geoCopa(az, 0), x, 1.35, z, { sx: 0.32, sy: 0.12, sz: 0.32, color: 0x8dbb6a });
  },
  banco(c, r, x, z, w, d, y0, y1) { const o = c.O, lz = d > w; o.caja('sillar', x, y1 - 0.12, z, w, 0.12, d, { color: 0xffffff, tam: 1.6 }); for (const s of [-0.38, 0.38]) o.caja('sillar', x + (lz ? 0 : s * w), 0, z + (lz ? s * d : 0), lz ? w * 0.8 : 0.24, y1 - 0.12, lz ? 0.24 : d * 0.8, { color: 0xe9e2ef }); },

  // ---------- ciudad en ruinas ----------
  edif(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O, largoX = w >= d, L = largoX ? w : d, g = largoX ? d : w, h = y1 - y0, tono = 0.85 + ((Math.round(r.x / 420) * 7 + Math.round(r.y / 700) * 3) % 4) * 0.08;
    const ven = !!r.z0, col = new THREE.Color([0xf0dfc4, 0xe6c9a8, 0xd6d2c6, 0xe9d3c0][(Math.round(r.x / 640) + Math.round(r.y / 900) * 2) & 3]).multiplyScalar(tono).getHex();
    o.caja('revoco', x, y0, z, w, h, d, { tam: 2.7, color: col });
    // borde de arriba roto: ladrillos sueltos a distintas alturas y hierros que asoman
    if (y1 > 1.3) {
      const n = Math.round(L / 0.45); let alt = 0.2 + az() * 0.3;
      for (let k = 0; k < n; k++) { alt = Math.max(0, Math.min(0.75, alt + (az() - 0.5) * 0.36)); if (alt < 0.06) continue; const f = -L / 2 + (k + 0.5) * L / n; o.caja('ladrillo', x + (largoX ? f : 0), y1 - 0.02, z + (largoX ? 0 : f), largoX ? L / n + 0.01 : g * (0.6 + az() * 0.4), alt, largoX ? g * (0.6 + az() * 0.4) : L / n + 0.01, { tam: 2, color: 0xe6d2c4, ao: 0 }); }
      for (let k = 0; k < 2; k++) if (az() < 0.55) { const f = (az() - 0.5) * L * 0.9; o.cil('metal', x + (largoX ? f : 0), y1, z + (largoX ? 0 : f), 0.014, 0.018, 0.5 + az() * 0.7, { seg: 5, rx: (az() - 0.5) * 0.9, rz: (az() - 0.5) * 0.9, color: 0x9a6a4a }); }
      // línea del forjado de cada piso
      if (y0 < 3.3 && y1 > 3.5) o.caja('hormigon', x, 3.22, z, w + (largoX ? 0 : 0.14), 0.26, d + (largoX ? 0.14 : 0), { tam: 2, color: 0xcfc8bc });
    }
    // marco de la ventana o de la puerta, con cristales rotos
    if (ven) {
      const bajo = c.mapa.cajas.find((q) => q.t === 'edif' && q.x === r.x && q.y === r.y && !q.z0), yb = bajo ? m(bajo.z1) : 0;
      for (const s of [-1, 1]) o.caja('madera', x + (largoX ? s * (L / 2 - 0.05) : 0), yb, z + (largoX ? 0 : s * (L / 2 - 0.05)), largoX ? 0.1 : g + 0.06, y0 - yb, largoX ? g + 0.06 : 0.1, { color: 0xcdbca4, tam: 1.4 });
      o.caja('hormigon', x, y0 - 0.02, z, largoX ? L : g + 0.12, 0.2, largoX ? g + 0.12 : L, { color: 0xd8d0c2 });
      if (bajo) { o.caja('hormigon', x, yb - 0.02, z, largoX ? L + 0.1 : g + 0.22, 0.09, largoX ? g + 0.22 : L + 0.1, { color: 0xe6dece, ao: 0 }); for (let k = 0; k < 3; k++) { const f = (az() - 0.5) * L * 0.8, q = 0.12 + az() * 0.3; o.malla('liso', prisma, x + (largoX ? f : 0), az() < 0.5 ? yb + q * 0.5 : y0 - q * 0.5, z + (largoX ? 0 : f), { sx: 0.12, sy: 0.012, sz: q, rx: Math.PI / 2, ry: largoX ? 0 : Math.PI / 2, orden: 'YXZ', color: 0xbfe0ea }); } }
    }
    // cascotes al pie
    for (let k = 0; k < L * 0.9; k++) { const s = az() < 0.5 ? -1 : 1, f = (az() - 0.5) * L, q = 0.06 + az() * 0.16, e = g / 2 + 0.12 + az() * az() * 0.9; if (!r.z0) c.A.caja(az() < 0.6 ? 'ladrillo' : 'hormigon', x + (largoX ? f : s * e), 0, z + (largoX ? s * e : f), q * 1.7, q, q * 1.1, { ry: az() * 6, rx: (az() - 0.5) * 0.6, tam: 1, color: 0xe0d2c4, ao: 0 }); }
  },
  losa(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O; o.caja('hormigon', x, y0, z, w, y1 - y0, d, { tam: 2.6, color: 0xd2cbc0, ao: 0 }); o.caja('madera', x, y1 - 0.005, z, w * 0.96, 0.02, d * 0.96, { tam: 2, color: 0xa88f78, ao: 0 });
    for (let k = 0; k < 9; k++) { const s = az() < 0.5 ? 1 : -1; o.cil('metal', x + s * w / 2, (y0 + y1) / 2, z + (az() - 0.5) * d, 0.012, 0.012, 0.5 + az() * 0.6, { centro: true, seg: 5, rz: Math.PI / 2 + (az() - 0.5) * 0.9, ry: (az() - 0.5) * 0.7, color: 0x9a6a4a }); }
    for (const [fx, fz] of [[-0.46, -0.46], [-0.46, 0.46], [0.46, 0.3]]) o.caja('hormigon', x + fx * w, 0, z + fz * d, 0.26, y0, 0.26, { tam: 2, color: 0xc6bfb3 });
    // muebles rotos arriba
    o.caja('madera', x - w * 0.28, y1, z + d * 0.3, 1.0, 0.1, 0.6, { rz: 0.3, color: 0x9a7452 }); o.caja('madera', x - w * 0.3, y1, z - d * 0.34, 0.5, 1.2, 0.9, { color: 0x7d5a3c });
  },
  escombro(c, r, x, z, w, d, y0, y1, az) {
    const o = c.O; o.malla('hormigon', geoRoca(az, { irregular: 0.2, aplana: 0.85 }), x, y1 / 2, z, { sx: w * 1.02, sy: y1, sz: d * 1.02, tam: 1.8, ao: 0.4, color: 0xb9aea2 });
    const n = Math.round(8 + w * d * 3);
    for (let k = 0; k < n; k++) { const a = az() * 6.28, f = Math.sqrt(az()), px = Math.cos(a) * f * w * 0.56, pz = Math.sin(a) * f * d * 0.56, cua = Math.max(Math.abs(px) / (w / 2), Math.abs(pz) / (d / 2)), yy = Math.max(0, y1 * (1.02 - Math.max(0, cua - 0.55) * 1.9) - 0.09), q = 0.1 + az() * 0.2; o.caja(['ladrillo', 'hormigon', 'revoco'][az() * 3 | 0], x + px, yy, z + pz, q * 2, q, q * 1.2, { ry: az() * 6, rx: (az() - 0.5) * 0.9, rz: (az() - 0.5) * 0.9, tam: 1.2, color: 0xe6dacc, variar: 0.3, az, ao: 0 }); }
    for (let k = 0; k < 3; k++) { if (az() < 0.5) o.cil('metal', x + (az() - 0.5) * w * 0.7, y1 * 0.7, z + (az() - 0.5) * d * 0.7, 0.014, 0.018, 0.9, { seg: 5, rx: az() - 0.5, rz: az() - 0.5, color: 0x9a6a4a }); else o.caja('madera', x + (az() - 0.5) * w * 0.7, y1 * 0.55, z + (az() - 0.5) * d * 0.7, 1.3, 0.08, 0.16, { ry: az() * 6, rz: 0.4, color: 0x8a6a4c, ao: 0 }); }
  },
  coche(c, r, x, z, w, d, y0, y1, az) { cocheRoto(c, x, z, w >= d ? 0 : Math.PI / 2, Math.max(w, d), Math.min(w, d), y1, r.v || 0, az); },
  bus(c, r, x, z, w, d, y0, y1, az) { autobus(c, x, z, Math.max(w, d), Math.min(w, d), y1, w >= d ? 0 : Math.PI / 2, az); },
  barrera(c, r, x, z, w, d, y0, y1, az) {
    const largoX = w >= d, L = largoX ? w : d, g = largoX ? d : w, n = Math.max(1, Math.round(L / 2)), l = L / n, o = c.O;
    for (let k = 0; k < n; k++) {
      const f = -L / 2 + (k + 0.5) * l, bx = x + (largoX ? f : 0), bz = z + (largoX ? 0 : f), ry = (largoX ? 0 : Math.PI / 2) + (az() - 0.5) * 0.06;
      if (g > 0.95 || (k + Math.round(r.x)) % 3 === 1) {            // sacos de arena
        for (let q = 0; q < 4; q++) for (let j = 0; j < Math.round(l / 0.6); j++) o.malla('tierra', saco, bx + (largoX ? (j + 0.5 + (q % 2) * 0.4) * 0.6 - l / 2 : 0), 0.14 + q * y1 / 4.1, bz + (largoX ? 0 : (j + 0.5 + (q % 2) * 0.4) * 0.6 - l / 2), { sx: largoX ? 0.34 : g * (0.52 - q * 0.05), sy: 0.16, sz: largoX ? g * (0.52 - q * 0.05) : 0.34, tam: 1, color: 0xd9c296, variar: 0.2, az });
      } else {
        const sh = geoJersey(); o.malla('hormigon', sh, bx, 0, bz, { sx: l * 0.98, sy: y1, sz: g, ry, tam: 1.8, color: 0xe2ded6, ao: 0.4 });
        for (let q = 0; q < 4; q++) for (const s of [-1, 1]) o.caja('liso', bx + (largoX ? (q - 1.5) * l / 4 : s * g * 0.13), y1 * 0.66, bz + (largoX ? s * g * 0.13 : (q - 1.5) * l / 4), largoX ? l / 4 * 0.98 : 0.02, y1 * 0.2, largoX ? 0.02 : l / 4 * 0.98, { color: q % 2 ? 0xc94f3d : 0xe9e2d4, ao: 0 });
      }
    }
  },
  bidon(c, r, x, z, w, d, y0, y1, az) { const o = c.O, R = w * 0.42; o.cil('metal', x, 0, z, R, R, y1, { seg: 16, tam: 1.4, color: [0xb5583c, 0x4d7a8a, 0x8a8f55][az() * 3 | 0] }); for (const f of [0.05, 0.36, 0.66, 0.97]) o.malla('metal', toro, x, y1 * f, z, { sx: R, sy: R, sz: 0.3, rx: Math.PI / 2, color: 0x8a7a6a }); o.cil('liso', x, y1 - 0.02, z, R * 0.92, R * 0.92, 0.03, { seg: 14, color: 0x1c1410 }); llama(c.E, x, y1, z, 0.95); if (r.x < c.mapa.ancho / 2 && az() < 0.4) humo(c.E, x, y1 + 0.8, z, 0.35, 0x3a3530, 5); },
};

function PIEZAS_dintel(c, x, z, w, d, y0, y1, r) {
  const o = c.O, eq = r.x < c.mapa.ancho / 2 ? 'rojo' : 'azul', s = eq === 'rojo' ? 1 : -1;
  o.caja('sillar', x, y0, z, w, y1 - y0, d, { tam: 2.6, color: 0xe2d6bd, ao: 0 }); o.caja('madera', x, y1, z, w * 0.72, 0.03, d, { tam: 1.6, color: 0xc9a47c, ao: 0 });
  for (const q of [-1, 1]) { o.caja('sillar', x, 0, z + q * (d / 2 - 0.06), w + 0.16, y0, 0.14, { color: 0xf0e4cc, tam: 1.4 }); o.caja('madera', x - s * 0.9, 0, z + q * (d / 2 + 0.0), 1.5, y0 - 0.1, 0.12, { color: 0xa87a4c, ry: q * s * 0.12 }); for (const h of [0.5, 1.9]) o.caja('metal', x - s * 0.9, h, z + q * (d / 2 - 0.07), 1.4, 0.1, 0.03, { color: 0x6a625a, ry: q * s * 0.12 }); }
  for (let k = 0; k < 7; k++) { o.caja('metal', x, y0 - 0.45, z - d / 2 + (k + 0.5) * d / 7, 0.07, 0.5, 0.07, { color: 0x7a7066, ao: 0 }); }                    // rastrillo
  for (let k = 0; k < 3; k++) o.caja('sillar', x + s * (w / 2 - 0.12), y1, z - d / 2 + (k + 0.5) * d / 3, 0.26, 0.62, 0.6, { tam: 1.4, color: 0xe8dcc4, ao: 0 });
  estandarte(c.E, x + s * (w / 2 + 0.1), y0 + 0.75, z, d * 0.5, 1.4, COL[eq], Math.PI / 2);
}

// ---------- ayudas ----------
export function inflar(g, az, f) { const P = g.attributes.position, mp = new Map(); for (let k = 0; k < P.count; k++) { const kx = `${P.getX(k).toFixed(2)},${P.getY(k).toFixed(2)},${P.getZ(k).toFixed(2)}`; if (!mp.has(kx)) mp.set(kx, [(az() - 0.5) * f * 2, (az() - 0.5) * f, (az() - 0.5) * f * 3]); const q = mp.get(kx); P.setXYZ(k, P.getX(k) + q[0], P.getY(k) + q[1], P.getZ(k) + q[2]); } g.computeVertexNormals(); return g; }
let _jersey = null;
function geoJersey() { if (_jersey) return _jersey; const s = new THREE.Shape(); [[-0.5, 0], [-0.5, 0.12], [-0.24, 0.4], [-0.15, 1], [0.15, 1], [0.24, 0.4], [0.5, 0.12], [0.5, 0]].forEach(([x, y], k) => s[k ? 'lineTo' : 'moveTo'](x, y)); _jersey = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2); return _jersey; }
export function rueda(o, x, y, z, R, eje) { o.malla('madera', toro, x, y, z, { sx: R * 0.9, sy: R * 0.9, sz: R, ry: eje === 'z' ? 0 : Math.PI / 2, color: 0x9a6f48 }); for (let k = 0; k < 4; k++) o.caja('madera', x, y - 0.03, z, R * 1.7, 0.06, 0.05, { rz: k * Math.PI / 4, color: 0xb98c5e, ao: 0 }); o.cil('metal', x, y, z, 0.07, 0.07, 0.16, { centro: true, rx: Math.PI / 2, seg: 8, color: 0x6a625a }); }
export function tonel(o, x, y, z, R, h, color) { o.cil('madera', x, y, z, R, R * 0.86, h / 2, { seg: 14, tam: 1, color }); o.cil('madera', x, y + h / 2, z, R * 0.86, R, h / 2, { seg: 14, tam: 1, color }); for (const f of [0.14, 0.42, 0.58, 0.86]) o.malla('metal', toro, x, y + h * f, z, { sx: R * (0.9 + 0.1 * (1 - Math.abs(f - 0.5) * 2)), sy: R * (0.9 + 0.1 * (1 - Math.abs(f - 0.5) * 2)), sz: 0.25, rx: Math.PI / 2, color: 0x6a625a }); }

export function arbol(c, x, z, s, az, tipo, y = 0) {
  const o = c.O, t = tipo ?? (az() < 0.55 ? 1 : 2), giro = az() * 6.28;
  if (t === 1) {                                   // frondoso
    const h = 2.3 * s; o.cil('corteza', x, y, z, 0.2 * s, 0.36 * s, h * 1.25, { seg: 9, tam: 1.2, color: 0xd6b494 });
    for (let k = 0; k < 4; k++) { const a = giro + k * 1.57; o.cil('corteza', x + Math.cos(a) * 0.32 * s, y - 0.05, z + Math.sin(a) * 0.32 * s, 0.05, 0.17 * s, 0.6 * s, { seg: 6, rz: Math.cos(a) * 0.6, rx: -Math.sin(a) * 0.6, orden: 'XYZ', tam: 1, color: 0xc4a284 }); if (k < 3) o.cil('corteza', x + Math.cos(a) * 0.35 * s, y + h, z + Math.sin(a) * 0.35 * s, 0.05 * s, 0.1 * s, 1.1 * s, { seg: 6, rz: -Math.cos(a) * 0.7, rx: Math.sin(a) * 0.7, orden: 'XYZ', color: 0xc4a284 }); }
    const base = [0x7fb35c, 0x6ea64f, 0x93bd5f, 0x5f9a50][az() * 4 | 0], fuera = x < 0 || z < 0 || x > c.W || z > c.H;
    for (let k = 0; k < (fuera ? 4 : 6); k++) { const a = giro + k * 1.26, q = k ? 1.05 * s : 0, r = (k ? 1.05 + az() * 0.35 : 1.45) * s; o.malla('hojas', geoCopa(az, fuera ? 0 : 1), x + Math.cos(a) * q, y + h + (k ? 0.65 + az() * 0.7 : 1.75) * s, z + Math.sin(a) * q, { sx: r, sy: r * 0.82, sz: r, tam: 1.6, color: base, variar: 0.2, az }); }
  } else {                                         // pino
    o.cil('corteza', x, y, z, 0.12 * s, 0.3 * s, 2.4 * s, { seg: 8, tam: 1.2, color: 0xc49a78 });
    const base = [0x4f8a55, 0x467d58, 0x5c9455][az() * 3 | 0];
    for (let k = 0; k < 5; k++) { const f = k / 5, r = (1.75 - f * 1.35) * s, g = geoPino(az); o.malla('hojas', g, x, y + (1.5 + k * 1.02) * s, z, { sx: r, sy: 1.75 * s, sz: r, ry: az() * 6, tam: 1.4, color: base, variar: 0.12, az }); }
  }
}
const _pinos = [];
function geoPino(az) { if (_pinos.length < 5) { const g = new THREE.ConeGeometry(1, 1, 11, 2, true), P = g.attributes.position, col = []; for (let k = 0; k < P.count; k++) { const y = P.getY(k), f = y < -0.4 ? 0.82 + ((k * 7) % 5) * 0.09 : 1; P.setXYZ(k, P.getX(k) * f, y - (y < -0.4 ? ((k * 7) % 5) * 0.035 : 0), P.getZ(k) * f); const s = y < -0.4 ? 1.12 : y < 0.1 ? 0.8 : 0.66; col.push(s, s, s); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); _pinos.push(g); } return _pinos[az() * _pinos.length | 0]; }

export function escalera(c, s) {
  // escalera de mano de madera, bien visible, apoyada en la pared
  const x = m(s.x) - s.dx * 0.12, z = m(s.y) - s.dy * 0.12, h = m(s.z1), ry = Math.atan2(s.dx, s.dy), px = Math.cos(ry), pz = -Math.sin(ry), o = c.O;
  for (const q of [-1, 1]) { o.caja('madera', x + px * q * 0.36, 0, z + pz * q * 0.36, 0.1, h + 0.85, 0.1, { ry, color: 0xffd9a0, tam: 1 }); }
  for (let k = 0; k < Math.floor(h / 0.36) + 1; k++) o.cil('madera', x, 0.3 + k * 0.36, z, 0.042, 0.042, 0.72, { centro: true, seg: 7, rz: Math.PI / 2, ry, orden: 'YXZ', color: 0xffe2b0 });
  for (const y of [1.4, h - 0.5]) o.caja('metal', x + s.dx * 0.05, y, z + s.dy * 0.05, 0.9, 0.08, 0.1, { ry, color: 0x6a625a, ao: 0 });
}

// agua que se mueve (río, foso, fuente)
let texAgua = null;
export function agua(E, x, y, z, w, d, redonda = false) {
  if (!texAgua) { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#3f97b5'; c.fillRect(0, 0, 256, 256); const az = azarDe(12); for (let k = 0; k < 150; k++) { c.strokeStyle = az() > 0.45 ? `rgba(215,245,255,${0.12 + az() * 0.3})` : `rgba(10,60,95,${0.12 + az() * 0.2})`; c.lineWidth = 1 + az() * 3; const px = az() * 256, py = az() * 256, l = 14 + az() * 34; for (const dx of [0, -256, 256]) for (const dy of [0, -256, 256]) { c.beginPath(); c.moveTo(px + dx - l, py + dy); c.quadraticCurveTo(px + dx, py + dy - 5 - az() * 4, px + dx + l, py + dy); c.stroke(); } } texAgua = new THREE.CanvasTexture(cv); texAgua.colorSpace = THREE.SRGBColorSpace; texAgua.wrapS = texAgua.wrapT = THREE.RepeatWrapping; texAgua.eterna = true; }
  const t = texAgua.clone(); t.needsUpdate = true; t.repeat.set(w / 4, d / 4);
  const o = new THREE.Mesh(redonda ? new THREE.CircleGeometry(w / 2, 28) : new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.9, emissive: 0x0a2a3a }));
  o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; E.mundo.add(o); E.vivos.push((q) => { t.offset.set(Math.sin(q * 0.3) * 0.05, (q * 0.09) % 1); }); return o;
}
export function chorros(E, x, y, z, R) { const n = 90, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe6f8ff, size: 0.09, transparent: true, opacity: 0.85 })); o.frustumCulled = false; E.mundo.add(o); E.vivos.push((t) => { for (let k = 0; k < n; k++) { const f = (t * 0.8 + k / n * 7) % 1, a = (k % 10) / 10 * 6.283; P[k * 3] = x + Math.cos(a) * R * f * 1.5; P[k * 3 + 1] = y + f * 1.1 - f * f * 3.4; P[k * 3 + 2] = z + Math.sin(a) * R * f * 1.5; } g.attributes.position.needsUpdate = true; }); }

// ---------- coches ----------
const PERFIL = [ // silueta lateral (x de -1 a 1, y de 0 a 1): sedán, furgoneta, ranchera, deportivo
  { c: [[-1, 0.28], [-0.98, 0.52], [-0.62, 0.6], [-0.4, 0.97], [0.22, 1], [0.5, 0.63], [0.95, 0.55], [1, 0.3]], v: [[-0.52, 0.64], [-0.36, 0.91], [0.18, 0.94], [0.4, 0.65]] },
  { c: [[-1, 0.25], [-1, 0.95], [-0.9, 1], [0.5, 1], [0.74, 0.62], [0.97, 0.55], [1, 0.28]], v: [[0.05, 0.6], [0.05, 0.93], [0.45, 0.93], [0.64, 0.62]] },
  { c: [[-1, 0.28], [-1, 0.6], [-0.9, 0.95], [0.18, 0.98], [0.46, 0.62], [0.95, 0.54], [1, 0.3]], v: [[-0.86, 0.64], [-0.8, 0.9], [0.14, 0.92], [0.36, 0.64]] },
  { c: [[-1, 0.3], [-0.95, 0.6], [-0.5, 0.66], [-0.2, 0.95], [0.12, 0.95], [0.42, 0.6], [0.97, 0.48], [1, 0.28]], v: [[-0.4, 0.66], [-0.18, 0.9], [0.1, 0.9], [0.32, 0.62]] },
];
const _coches = new Map();
function geoPerfil(k, parte) {
  const id = k + parte; if (_coches.has(id)) return _coches.get(id);
  const s = new THREE.Shape(), p = PERFIL[k][parte]; p.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  if (parte === 'c') { s.lineTo(0.84, 0.22); s.absarc(0.62, 0.22, 0.2, 0, Math.PI, false); s.lineTo(-0.42, 0.22); s.absarc(-0.62, 0.22, 0.2, 0, Math.PI, false); s.lineTo(-0.98, 0.22); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: parte === 'c', bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -0.5); _coches.set(id, g); return g;
}
export function cocheRoto(c, x, z, ry, L, A, H, v, az, { color = null, sano = false, limpio = false, y = 0, rx = 0 } = {}) {
  const o = c.O, mat = limpio ? 'chapa' : 'metal', col = color ?? [0x9c5a44, 0x8a8f8f, 0x6f7f6a, 0x7a6a86][v % 4], cx = Math.cos(ry), sx = Math.sin(ry), en = (lx, lz) => [x + lx * cx + lz * sx, z - lx * sx + lz * cx];
  const inc = sano ? 0 : (az() - 0.5) * 0.05;
  o.malla(mat, geoPerfil(v % 4, 'c'), x, y, z, { sx: L / 2 * 0.97, sy: H * 1.0, sz: A * 0.86, ry, rx: inc, tam: 2, color: col, ao: 0.35 });
  for (const s of [-1, 1]) { const [a, b] = en(0, s * (A * 0.43 + 0.045)); o.malla('liso', geoPerfil(v % 4, 'v'), a, y, b, { sx: L / 2 * 0.97, sy: H, sz: 0.03, ry, color: 0x15181b }); const [e, f] = en(L * 0.06, s * (A * 0.43 + 0.07)); o.caja('liso', e, y + H * 0.24, f, 0.025, H * 0.7, 0.02, { ry, color: 0x2a2422, ao: 0 }); }
  // parabrisas y luna de atrás
  const P = PERFIL[v % 4].c, luna = (i, j) => { const [x0, y0] = P[i], [x1, y1] = P[j], mx = (x0 + x1) / 2 * L / 2 * 0.97, my = (y0 + y1) / 2 * H, l = Math.hypot((x1 - x0) * L / 2, (y1 - y0) * H), an = Math.atan2((y1 - y0) * H, (x1 - x0) * L / 2), [a, b] = en(mx, 0); o.caja('liso', a, y + my, b, l * 0.82, 0.03, A * 0.72, { ry, rz: an, color: 0x1b2024, ao: 0, orden: 'YZX' }); };
  if (v % 4 === 0) { luna(4, 5); luna(2, 3); } else if (v % 4 === 1) luna(3, 4); else if (v % 4 === 2) luna(3, 4); else { luna(4, 5); luna(2, 3); }
  // faros, parachoques y ruedas (alguna falta o está pinchada)
  for (const s of [-1, 1]) { let [a, b] = en(L * 0.485, s * A * 0.3); o.caja('liso', a, y + H * 0.38, b, 0.06, 0.14, 0.26, { ry, color: sano ? 0xfff3c4 : az() < 0.5 ? 0xd9d4c4 : 0x221f1c, ao: 0 }); [a, b] = en(-L * 0.49, s * A * 0.32); o.caja('liso', a, y + H * 0.42, b, 0.05, 0.13, 0.2, { ry, color: 0x7c2a22, ao: 0 }); [a, b] = en(s * L * 0.49, 0); o.caja('metal', a, y + H * 0.2, b, 0.12, 0.17, A * 0.86, { ry, color: 0x8a857c, rx: sano ? 0 : (az() - 0.5) * 0.12, ao: 0 }); }
  for (const fx of [-0.62, 0.62]) for (const s of [-1, 1]) { if (!sano && az() < 0.25) { const [a, b] = en(fx * L * 0.485 + (az() - 0.5), s * (A * 0.7 + az() * 0.4)); if (az() < 0.6) { o.cil('liso', a, y, b, 0.33, 0.33, 0.2, { seg: 14, color: 0x1b1a19 }); o.cil('metal', a, y + 0.2, b, 0.17, 0.17, 0.015, { seg: 10 }); } continue; } const [a, b] = en(fx * L * 0.485, s * A * 0.4), pin = !sano && az() < 0.4 ? 0.86 : 1; o.cil('liso', a, y + 0.33 * pin, b, 0.33 * pin, 0.33 * pin, 0.2, { centro: true, seg: 16, rx: Math.PI / 2, ry, orden: 'YXZ', color: 0x1b1a19 }); const [e, f] = en(fx * L * 0.485, s * (A * 0.4 + 0.11)); o.cil('metal', e, y + 0.33 * pin, f, 0.19, 0.19, 0.02, { centro: true, seg: 10, rx: Math.PI / 2, ry, color: 0xb0aaa0 }); }
  if (!sano) {
    // capó levantado, quemaduras y cristales por el suelo
    if (v % 4 !== 1 && az() < 0.75) { const [a, b] = en(L * 0.3, 0); o.caja('metal', a, y + H * 0.78, b, L * 0.24, 0.035, A * 0.72, { ry, rz: 0.75, color: col, orden: 'YZX', ao: 0 }); const [e, f] = en(L * 0.33, 0); o.caja('metal', e, y + H * 0.34, f, L * 0.2, H * 0.22, A * 0.5, { ry, color: 0x4a4440, ao: 0 }); }
    for (let k = 0; k < 10; k++) { const [a, b] = en((az() - 0.5) * L * 1.1, (az() < 0.5 ? -1 : 1) * (A / 2 + az() * 0.6)); o.malla('liso', prisma, a, 0.012, b, { sx: 0.05 + az() * 0.05, sy: 0.008, sz: 0.05, ry: az() * 6, color: 0xcfe9ef }); }
  }
}
export function autobus(c, x, z, L, A, H, ry, az, mat = 'metal', color = null) {
  const o = c.O, cx = Math.cos(ry), sx = Math.sin(ry), en = (lx, lz) => [x + lx * cx + lz * sx, z - lx * sx + lz * cx], col = color ?? 0xc9803c;
  const sh = new THREE.Shape(); sh.moveTo(-0.5, 0.12); sh.lineTo(-0.5, 0.86); sh.quadraticCurveTo(-0.49, 1, -0.38, 1); sh.lineTo(0.38, 1); sh.quadraticCurveTo(0.49, 1, 0.5, 0.86); sh.lineTo(0.5, 0.12); const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
  o.malla(mat, g, x, 0, z, { sx: L, sy: H, sz: A, ry, tam: 2.4, color: col, ao: 0.35 }); { const [a, b] = en(0, 0); o.caja('metal', a, H * 0.44, b, L * 1.002, 0.16, A * 1.004, { ry, color: 0xe9dcc4, ao: 0 }); }
  for (const s of [-1, 1]) { const n = 7; for (let k = 0; k < n; k++) { const [a, b] = en((k - (n - 1) / 2) * L / (n + 0.4), s * (A / 2 + 0.006)); if (s > 0 && (k === 1 || k === 5)) { o.caja('liso', a, H * 0.13, b, L / n * 0.72, H * 0.72, 0.02, { ry, color: 0x14161a, ao: 0 }); continue; } o.caja('liso', a, H * 0.54, b, L / n * 0.84, H * 0.3, 0.02, { ry, color: az() < 0.3 ? 0x50606a : 0x14161a, ao: 0 }); } }
  for (const s of [-1, 1]) { const [a, b] = en(s * (L / 2 + 0.006), 0); o.caja('liso', a, H * 0.48, b, 0.02, H * 0.36, A * 0.84, { ry, color: 0x20262b, ao: 0 }); o.caja('liso', a, H * 0.88, b, 0.03, H * 0.08, A * 0.6, { ry, color: 0x1a1a14, ao: 0 }); for (const q of [-1, 1]) { const [e, f] = en(s * (L / 2 + 0.012), q * A * 0.36); o.caja('liso', e, H * 0.24, f, 0.03, 0.18, 0.28, { ry, color: s > 0 ? 0xe6dfc6 : 0x8a2c22, ao: 0 }); } }
  for (const fx of [-0.3, 0.33]) for (const s of [-1, 1]) { const [a, b] = en(fx * L, s * A * 0.44); o.cil('liso', a, 0.42, b, 0.42, 0.42, 0.26, { centro: true, seg: 18, rx: Math.PI / 2, ry, color: 0x191817 }); const [e, f] = en(fx * L, s * (A * 0.44 + 0.14)); o.cil('metal', e, 0.42, f, 0.22, 0.22, 0.02, { centro: true, seg: 12, rx: Math.PI / 2, ry }); }
  // pintada
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const q = cv.getContext('2d'); q.font = 'italic bold 84px "Trebuchet MS", sans-serif'; q.textAlign = 'center'; q.lineWidth = 12; q.strokeStyle = '#1b1b2f'; q.strokeText('FIESTA', 256, 92); q.fillStyle = '#7ae0ff'; q.fillText('FIESTA', 256, 92);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.42, 0.95), new THREE.MeshLambertMaterial({ map: t, transparent: true })); const [a, b] = en(-L * 0.12, s * (A / 2 + 0.03)); p.position.set(a, H * 0.3, b); p.rotation.y = ry + (s > 0 ? 0 : Math.PI); c.E.mundo.add(p); }
}

// ============================================================
//  Bases de los equipos: zona pintada, carpa, sacos y banderines
// ============================================================
export function bases(c) {
  for (const eq of ['rojo', 'azul']) {
    const b = c.mapa.bases[eq], x = m(b.x), z = m(b.y), s = eq === 'rojo' ? -1 : 1, col = COL[eq], o = c.O;
    // plataforma de la bandera
    o.cil('sillar', x, 0, z, 1.05, 1.2, 0.07, { seg: 28, color: 0xf3ece0 }); o.cil('liso', x, 0.07, z, 0.86, 0.86, 0.012, { seg: 28, color: col }); o.cil('sillar', x, 0.08, z, 0.42, 0.5, 0.05, { seg: 20, color: 0xffffff });
    const aro = new THREE.Mesh(new THREE.RingGeometry(m(88), m(98), 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })); aro.rotation.x = -Math.PI / 2; aro.position.set(x, 0.03, z); c.E.mundo.add(aro);
    // pabellón con tejado a dos colores, pegado al borde y sin salirse
    const px = x + s * 3.9, L = 2.9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { o.cil('madera', px + sx * L * 0.42, 0, z + sz * L * 0.62, 0.055, 0.07, 2.55, { seg: 8, color: 0xf0d2a4 }); o.malla('liso', esfera, px + sx * L * 0.42, 2.6, z + sz * L * 0.62, { sx: 0.09, sy: 0.09, sz: 0.09, color: 0xffd166 }); }
    const n = 8; for (let k = 0; k < n; k++) { const f = -L * 0.72 + (k + 0.5) * L * 1.44 / n; for (const q of [-1, 1]) o.caja('liso:doble', px + q * L * 0.27, 2.72, z + f, L * 0.62, 0.035, L * 1.44 / n, { rz: -q * 0.52, color: k % 2 ? 0xffffff : col, ao: 0 }); for (const q of [-1, 1]) o.malla('liso:doble', prisma, px + q * L * 0.53, 2.34, z + f, { sx: 0.17, sy: 0.02, sz: 0.2, rz: Math.PI / 2, color: k % 2 ? 0xffffff : col }); }
    estandarte(c.E, px, 2.1, z + L * 0.72, 1.7, 0.6, col); estandarte(c.E, px, 2.1, z - L * 0.72, 1.7, 0.6, col);
    o.caja('madera', px, 0, z - 0.9, 0.9, 0.55, 0.6, { color: 0x8aa06a }); o.caja('madera', px + 0.1, 0, z + 0.9, 0.7, 0.45, 1.0, { color: 0x8aa06a }); tonel(o, px, 0, z + 0.05, 0.27, 0.8, 0xc9995f);
    // banderines de colores a los lados
    for (const q of [-1, 1]) { const zz = z + q * 5.6; if (zz < 1 || zz > c.H - 1) continue; o.cil('madera', x, 0, zz, 0.04, 0.06, 3.6, { seg: 7, color: 0xf0d2a4 }); estandarte(c.E, x + 0.55, 3.1, zz, 1.05, 0.8, col); }
  }
}

// ============================================================
//  Cada mapa: suelo pintado, bordes y paisaje
// ============================================================
export const libre = (mapa, x, y, mg) => !(mapa.casas || []).some((r) => Math.abs(x - r.x) < r.w / 2 + mg && Math.abs(y - r.y) < r.h / 2 + mg) && !mapa.cajas.some((r) => (r.z0 || 0) < 40 && Math.abs(x - r.x) < r.w / 2 + mg && Math.abs(y - r.y) < r.h / 2 + mg) && !Object.values(mapa.bases || {}).some((b) => Math.hypot(b.x - x, b.y - y) < 130);
export const enAgua = (mapa, x, y, mg = 0) => (mapa.agua || []).some((r) => Math.abs(x - r.x) < r.w / 2 + mg && Math.abs(y - r.y) < r.h / 2 + mg);
// manchas suaves pintadas en el suelo
export function manchas(c, az, n, W, H, color, r0, r1, alfa) { for (let k = 0; k < n; k++) { const x = az() * W, y = az() * H, r = r0 + az() * (r1 - r0), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${color},${alfa * (0.5 + az() * 0.5)})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }
export function camino(c, pts, ancho, color, az, borde = 'rgba(70,50,30,0.25)') { c.lineJoin = c.lineCap = 'round'; for (const [w, col, bl] of [[ancho * 1.35, borde, 18], [ancho, color, 10]]) { c.save(); c.filter = `blur(${bl}px)`; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], k) => { if (!k) c.moveTo(x, y); else { const [a, b] = pts[k - 1]; c.quadraticCurveTo(a, b, (a + x) / 2, (b + y) / 2); } }); c.lineTo(...pts[pts.length - 1]); c.stroke(); c.restore(); } for (let k = 0; k < pts.length * 60; k++) { const i = Math.min(pts.length - 2, az() * (pts.length - 1) | 0), f = az(), x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f + (az() - 0.5) * ancho, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f + (az() - 0.5) * ancho; c.fillStyle = az() < 0.5 ? 'rgba(255,240,210,0.25)' : 'rgba(60,40,20,0.22)'; c.beginPath(); c.ellipse(x, y, 2 + az() * 5, 1.5 + az() * 3, az() * 3, 0, 7); c.fill(); } }
// piezas repartidas por el borde de fuera del mapa: f(x, z, giro, k) — SIEMPRE por fuera
export function porElBorde(c, paso, sep, f) { const { W, H } = c; let k = 0; for (let x = -sep; x <= W + sep; x += paso) { f(x, -sep, 0, k++); f(x, H + sep, Math.PI, k++); } for (let z = -sep + paso; z <= H + sep - paso * 0.5; z += paso) { f(-sep, z, Math.PI / 2, k++); f(W + sep, z, -Math.PI / 2, k++); } }
export function matas(c, n, color, { flores = null, alto = 0.34, donde = null } = {}) {
  const { E, mapa, az } = c, pts = []; for (let k = 0; k < n * 2 && pts.length < n; k++) { const x = 20 + az() * (mapa.ancho - 40), y = 20 + az() * (mapa.alto - 40); if (libre(mapa, x, y, 12) && !enAgua(mapa, x, y, 10) && !(donde && !donde(x, y))) pts.push([m(x), m(y), az()]); }
  // matojo: tres hojas cruzadas
  const g = new THREE.BufferGeometry(), pos = [], nor = [], ix = []; for (let k = 0; k < 5; k++) { const a = k * 1.257, i = pos.length / 3, cx = Math.cos(a), sx = Math.sin(a); pos.push(cx * 0.05 - sx * 0.035, 0, sx * 0.05 + cx * 0.035, cx * 0.05 + sx * 0.035, 0, sx * 0.05 - cx * 0.035, cx * 0.2, 1, sx * 0.2); for (let q = 0; q < 3; q++) nor.push(0, 1, 0); ix.push(i, i + 1, i + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix);
  const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), pts.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cc = new THREE.Color(), b = new THREE.Color(color);
  pts.forEach(([x, z, f], k) => { e.set(0, f * 40, 0); q.setFromEuler(e); M4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1 + f, alto * (0.6 + f * 0.9), 1 + f)); im.setMatrixAt(k, M4); im.setColorAt(k, cc.copy(b).multiplyScalar(0.75 + f * 0.5)); }); im.receiveShadow = true; im.userData.total = pts.length; E.adornos.push(im); E.mundo.add(im);
  if (flores) pts.slice(0, Math.round(n * 0.2)).forEach(([x, z, f]) => { c.A.malla('liso', octa, x + 0.1, 0.25 + f * 0.12, z, { sx: 0.06, sy: 0.05, sz: 0.06, color: flores[f * flores.length | 0] }); });
}
export function piedrecitas(c, n, color) { const { mapa, az, A: O } = c; for (let k = 0; k < n; k++) { const x = az() * mapa.ancho, y = az() * mapa.alto; if (!libre(mapa, x, y, 8)) continue; const s = 0.04 + az() * 0.1; O.malla('roca', dode, m(x), s * 0.35, m(y), { sx: s * 1.3, sy: s * 0.7, sz: s, ry: az() * 6, color }); } }

function bosque(c) {
  const { E, mapa, W, H, az } = c, S = mapa.escala || 1;
  suelo(E, mapa, { tipo: 'hierba', color: 0x86b860, tam: 3, pinta: (p) => {
    manchas(p, az, 60, mapa.ancho, mapa.alto, '40,80,20', 80, 300, 0.28); manchas(p, az, 40, mapa.ancho, mapa.alto, '210,220,120', 60, 220, 0.2);
    const k = (x, y) => [x * S, y * S]; for (const f of [1, -1]) { const M = (x) => (f > 0 ? x : 3200 - x); camino(p, [k(M(200), 900), k(M(520), 880), k(M(760), 760), k(M(1130), 620), k(M(1400), 380), k(1600, 360)], 95, 'rgba(176,140,96,0.85)', az); camino(p, [k(M(520), 910), k(M(760), 1040), k(M(1130), 1180), k(M(1400), 1420), k(1600, 1440)], 95, 'rgba(176,140,96,0.85)', az); }
    // orillas del río
    const r = mapa.agua[0]; p.save(); p.filter = 'blur(10px)'; p.fillStyle = 'rgba(150,122,84,0.95)'; p.fillRect(r.x - r.w / 2 - 34, -50, r.w + 68, mapa.alto + 100); p.fillStyle = 'rgba(40,60,60,0.6)'; p.fillRect(r.x - r.w / 2, -50, r.w, mapa.alto + 100); p.restore();
  } });
  const r = mapa.agua[0]; agua(E, m(r.x), 0.035, H / 2, m(r.w), H + 30);
  for (let k = 0; k < 70; k++) { const s = az() < 0.5 ? -1 : 1, y = az() * H, q = 0.12 + az() * 0.3; if (!libre(mapa, r.x + s * r.w / 2, y * 40, 10)) continue; c.O.malla('roca', dode, m(r.x) + s * (m(r.w) / 2 + (az() - 0.4) * 0.5), q * 0.25, y, { sx: q * 1.3, sy: q * 0.7, sz: q, ry: az() * 6, color: 0xc4c0b4 }); if (az() < 0.4) for (let j = 0; j < 4; j++) c.O.cil('liso', m(r.x) + s * (m(r.w) / 2 + 0.3 + az() * 0.4), 0, y + az(), 0.008, 0.014, 0.8 + az() * 0.6, { seg: 4, rz: (az() - 0.5) * 0.3, color: 0x7f9c4a, ao: 0 }); }
  const y = horizonte(E, mapa, { color: 0x86b860, color2: 0x5a8a5c, alto: 15, semilla: 3 });
  porElBorde(c, 1.9, 1.5, (x, z, ry, k) => { if (Math.abs(x - m(r.x)) < 2.6) return; const s = 1.1 + az() * 0.9; c.O.malla('roca', geoRoca(az, { irregular: 0.22, seg: 2, aplana: 0.7 }), x + (az() - 0.5) * 0.3, s * 0.75, z + (az() - 0.5) * 0.3, { sx: 2.3, sy: s * 1.7, sz: 2.1, ry: ry + (az() - 0.5) * 0.5, tam: 2.4, color: 0xb4b2a8, ao: 0.3 }); });
  porElBorde(c, 3.4, 4.6, (x, z) => { if (Math.abs(x - m(r.x)) > 4) arbol(c, x + (az() - 0.5) * 2, z + (az() - 0.5) * 1.6, 1.15 + az() * 0.6, az, undefined, 0); });
  lejanos(c, y, 90, 12, 46);
  matas(c, 1500, 0x6fa648, { flores: [0xffffff, 0xffd166, 0xff8fa3, 0xc9a0ff] }); piedrecitas(c, 90, 0xb9b6ab);
  for (let k = 0; k < 46; k++) { const x = az() * mapa.ancho, yy = az() * mapa.alto; if (!libre(mapa, x, yy, 40) || enAgua(mapa, x, yy, 40)) continue; const s = 0.35 + az() * 0.4; if (k % 3) for (let j = 0; j < 3; j++) c.O.malla('hojas', geoCopa(az, 0), m(x) + (az() - 0.5) * s, s * 0.5, m(yy) + (az() - 0.5) * s, { sx: s, sy: s * 0.8, sz: s, color: 0x7fae55, variar: 0.2, az }); else { c.O.cil('liso', m(x), 0, m(yy), 0.05, 0.07, 0.2, { seg: 8, color: 0xf3ead6 }); c.O.malla('liso', esfera, m(x), 0.2, m(yy), { sx: 0.17, sy: 0.12, sz: 0.17, color: 0xe0453a }); } }
}
function lejanos(c, y, n, d0, d1, tipo) { const { W, H, az } = c; for (let k = 0; k < n; k++) { const a = az() * 6.283, b = Math.min((W / 2) / Math.max(1e-6, Math.abs(Math.cos(a))), (H / 2) / Math.max(1e-6, Math.abs(Math.sin(a)))) + d0 + az() * (d1 - d0), x = W / 2 + Math.cos(a) * b, z = H / 2 + Math.sin(a) * b; const s = 1.3 + az(); const o = c.A, yy = y(x, z) - 0.2; if ((tipo ?? az()) < 0.5) { o.cil('corteza', x, yy, z, 0.2, 0.35, 2 * s, { seg: 5, color: 0xc49a78, ao: 0 }); o.malla('hojas', geoCopa(az, 0), x, yy + 3 * s, z, { sx: 1.7 * s, sy: 1.5 * s, sz: 1.7 * s, color: 0x6a9a52, variar: 0.3, az }); } else for (let q = 0; q < 3; q++) o.malla('hojas', geoPino(az), x, yy + (1.4 + q * 1.5) * s, z, { sx: (1.7 - q * 0.45) * s, sy: 2.3 * s, sz: (1.7 - q * 0.45) * s, color: 0x4a7d52, variar: 0.2, az }); } }

function laberinto(c) {
  const { E, mapa, W, H, az } = c;
  suelo(E, mapa, { tipo: 'adoquin', color: 0xe6d9c6, tam: 2.4, pinta: (p) => {
    manchas(p, az, 50, mapa.ancho, mapa.alto, '120,95,120', 60, 220, 0.16); manchas(p, az, 60, mapa.ancho, mapa.alto, '110,150,70', 30, 130, 0.35);
    const x = mapa.ancho / 2, y = mapa.alto / 2; for (const [R, col] of [[250, 'rgba(255,255,255,0.55)'], [215, 'rgba(190,150,205,0.55)'], [180, 'rgba(255,255,255,0.4)']]) { p.fillStyle = col; p.beginPath(); p.arc(x, y, R, 0, 7); p.fill(); }
    p.strokeStyle = 'rgba(150,110,170,0.7)'; p.lineWidth = 8; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; p.beginPath(); p.moveTo(x + Math.cos(a) * 130, y + Math.sin(a) * 130); p.lineTo(x + Math.cos(a) * 246, y + Math.sin(a) * 246); p.stroke(); }
    // hierba al pie de los setos
    p.save(); p.filter = 'blur(6px)'; p.fillStyle = 'rgba(104,150,70,0.8)'; for (const r of mapa.cajas) if (r.t === 'setoL') p.fillRect(r.x - r.w / 2 - 14, r.y - r.h / 2 - 14, r.w + 28, r.h + 28); p.restore();
  } });
  const y = horizonte(E, mapa, { color: 0x8fbf74, color2: 0x8a86a8, alto: 20, semilla: 9 });
  // seto exterior alto con bolas de topiaria y verjas doradas
  porElBorde(c, 2.0, 1.15, (x, z, ry, k) => { const g = inflar(new THREE.BoxGeometry(1, 1, 1, 2, 2, 1).toNonIndexed(), az, 0.05); c.O.malla('hojas', g, x, 2.1, z, { sx: 2.15, sy: 4.2, sz: 1.7, ry, tam: 1.6, color: 0x5f9450, variar: 0.15, az, ao: 0.45 }); if (k % 5 === 0) { c.O.malla('hojas', geoCopa(az, 1), x, 4.9, z, { sx: 0.95, sy: 1.05, sz: 0.95, color: 0x76ad5c }); } });
  porElBorde(c, 6.5, 5, (x, z) => arbol(c, x + (az() - 0.5) * 2, z, 1.2 + az() * 0.5, az, 1)); lejanos(c, y, 70, 12, 50, 0);
  // farolillos de colores en las esquinas de los setos
  mapa.cajas.filter((r, i) => r.t === 'setoL' && r.z1 > 100 && i % 4 === 0).forEach((r) => { const x = m(r.x - r.w / 2), z = m(r.y - r.h / 2); c.O.cil('metal', x, 0, z, 0.05, 0.08, 3.5, { seg: 8, color: 0xb08a3c }); c.O.malla('metal', toro, x, 3.55, z, { sx: 0.12, sy: 0.12, sz: 0.4, color: 0xd9b15a }); c.O.malla('liso:luz', esfera, x, 3.75, z, { sx: 0.17, sy: 0.2, sz: 0.17, color: 0xffe08a }); });
  matas(c, 700, 0x86b85a, { flores: [0xff8fc7, 0xc77dff, 0xffffff, 0xffd166] });
}

function castillo(c) {
  const { E, mapa, W, H, az } = c, S = mapa.escala || 1;
  suelo(E, mapa, { tipo: 'hierba', color: 0x9dbb66, tam: 3, pinta: (p) => {
    manchas(p, az, 60, mapa.ancho, mapa.alto, '60,90,20', 80, 280, 0.25); manchas(p, az, 40, mapa.ancho, mapa.alto, '225,205,120', 60, 240, 0.25);
    for (const f of [1, -1]) { const X = (x) => (f > 0 ? x : 3200 - x) * S;
      // patio empedrado
      p.save(); p.fillStyle = 'rgba(196,184,160,0.95)'; const a = Math.min(X(90), X(800)), w = Math.abs(X(800) - X(90)); p.fillRect(a, 405 * S, w, 990 * S); p.strokeStyle = 'rgba(110,98,78,0.4)'; p.lineWidth = 2.5; for (let yy = 405; yy < 1395; yy += 34) { p.beginPath(); p.moveTo(a, yy * S); p.lineTo(a + w, yy * S); p.stroke(); for (let k = 0; k < 20; k++) { const xx = a + ((k + (Math.round(yy / 34) % 2) * 0.5) / 20) * w; p.beginPath(); p.moveTo(xx, yy * S); p.lineTo(xx, (yy + 34) * S); p.stroke(); } } p.restore();
      // alfombra hasta la bandera
      p.fillStyle = f > 0 ? 'rgba(190,40,66,0.75)' : 'rgba(40,110,170,0.75)'; p.fillRect(Math.min(X(260), X(780)), 860 * S, Math.abs(X(780) - X(260)), 80 * S);
      for (const yy of [700, 1100]) camino(p, [[X(780), yy * S], [X(1000), yy * S], [X(1250), (yy + 900) / 2 * S], [X(1480), 900 * S]], 100, 'rgba(190,152,104,0.9)', az); }
    p.save(); p.filter = 'blur(12px)'; p.fillStyle = 'rgba(190,152,104,0.9)'; p.beginPath(); p.arc(mapa.ancho / 2, mapa.alto / 2, 260 * S, 0, 7); p.fill(); p.restore();
    for (const r of mapa.agua) { p.save(); p.filter = 'blur(6px)'; p.fillStyle = 'rgba(120,98,66,0.95)'; p.fillRect(r.x - r.w / 2 - 22, r.y - r.h / 2 - 22, r.w + 44, r.h + 44); p.restore(); }
  } });
  for (const r of mapa.agua) { agua(E, m(r.x), 0.03, m(r.y), m(r.w), m(r.h)); for (const s of [-1, 1]) c.O.caja('sillar', m(r.x), 0, m(r.y) + s * (m(r.h) / 2 + 0.12), m(r.w) + 0.5, 0.18, 0.26, { color: 0xcabfa8 }); for (const s of [-1, 1]) for (let q = -m(r.h) / 2; q < m(r.h) / 2; q += 0.8) if (libre(mapa, r.x + s * r.w / 2, r.y + q * 40, 6)) c.O.malla('roca', dode, m(r.x) + s * (m(r.w) / 2 + 0.1), 0.06, m(r.y) + q, { sx: 0.45, sy: 0.16, sz: 0.4, ry: az() * 6, color: 0xc4bba6 }); }
  const y = horizonte(E, mapa, { color: 0x9dbb66, color2: 0x8a8f6a, alto: 24, semilla: 14 });
  // cerca de piedra y madera por fuera
  porElBorde(c, 2.4, 0.7, (x, z, ry, k) => { c.O.caja('sillar', x, 0, z, 2.45, 1.05 + (k % 3) * 0.05, 0.7, { ry, tam: 2, color: 0xcabfa8, variar: 0.1, az }); c.O.caja('sillar', x, 1.05, z, 0.5, 0.5, 0.8, { ry, tam: 1.4, color: 0xe2d6bd }); if (k % 2) { c.O.caja('madera', x, 1.5, z, 0.16, 1.5, 0.16, { ry, color: 0xc49a70 }); } c.O.caja('madera', x, 2.3, z, 2.45, 0.12, 0.08, { ry, color: 0xb98c5e, rz: (az() - 0.5) * 0.04 }); });
  porElBorde(c, 5.5, 5.5, (x, z) => { if (az() < 0.75) arbol(c, x + (az() - 0.5) * 3, z + (az() - 0.5) * 2, 1.1 + az() * 0.7, az, az() < 0.7 ? 1 : 2); }); lejanos(c, y, 90, 14, 60, 0.2);
  // castillo lejano en una colina
  { const x = W * 0.72, z = -46, yy = y(x, z) - 0.5; for (const [dx, h, R] of [[0, 15, 3.2], [-7, 10, 2.2], [7, 11, 2.3], [-3.6, 7, 4.4], [3.6, 7, 4.4]]) { c.O.cil('sillar', x + dx, yy, z, R, R * 1.1, h, { seg: 12, tam: 5, color: 0xd9cbb4, ao: 0 }); if (R < 4) c.O.cil('tejas', x + dx, yy + h, z, 0.05, R * 1.35, R * 2.4, { seg: 12, uv: true, color: 0x7a5aa0, ao: 0 }); } }
  matas(c, 1300, 0x8aa84a, { flores: [0xffd166, 0xffffff, 0xff8fa3], donde: (x, y) => y < 400 * S || y > 1400 * S || (x > 850 * S && x < mapa.ancho - 850 * S) }); piedrecitas(c, 120, 0xcabfa8);
}

function ruinas(c) {
  const { E, mapa, W, H, az } = c, S = mapa.escala || 1;
  suelo(E, mapa, { tipo: 'tierra', color: 0xa89a88, tam: 3.4, fuera: 120, pinta: (p) => {
    const R = (x, y, w, h, col) => { p.fillStyle = col; p.fillRect(x * S, y * S, w * S, h * S); };
    // aceras y calzadas
    const ace = 'rgba(176,168,156,1)', asf = 'rgba(82,80,80,1)';
    R(0, 690, 3200, 420, ace); for (const x of [945, 2075, 1455]) R(x, 0, x === 1455 ? 290 : 180, 1800, ace);
    R(0, 725, 3200, 350, asf); R(968, 0, 134, 1800, asf); R(2098, 0, 134, 1800, asf); R(1480, 0, 240, 1800, asf);
    p.strokeStyle = 'rgba(90,82,74,0.5)'; p.lineWidth = 2; for (let x = 0; x < 3200; x += 40) { for (const y of [690, 1075]) { p.strokeRect(x * S, y * S, 40 * S, 35 * S); } }
    // rayas y pasos de peatones (gastados)
    for (let x = 60; x < 3200; x += 120) if (az() < 0.85) R(x, 895, 64, 10, `rgba(235,225,200,${0.35 + az() * 0.4})`);
    for (const x0 of [905, 1112, 1428, 1730, 2042, 2246]) for (let y = 735; y < 1066; y += 40) if (az() < 0.9) R(x0, y, 48, 22, `rgba(235,228,212,${0.35 + az() * 0.4})`);
    for (let y = 60; y < 1800; y += 120) if (y < 640 || y > 1130) R(1595, y, 10, 64, `rgba(235,225,200,${0.3 + az() * 0.4})`);
    // mugre, grietas, cráteres y charcos
    manchas(p, az, 110, mapa.ancho, mapa.alto, '40,34,30', 40, 200, 0.4); manchas(p, az, 60, mapa.ancho, mapa.alto, '190,160,120', 50, 180, 0.4);
    for (let k = 0; k < 60; k++) { let x = az() * mapa.ancho, y = az() * mapa.alto, a = az() * 6.28; p.strokeStyle = 'rgba(20,16,14,0.65)'; p.lineWidth = 1.5 + az() * 3; p.beginPath(); p.moveTo(x, y); for (let q = 0; q < 9; q++) { a += (az() - 0.5) * 1.4; x += Math.cos(a) * 22; y += Math.sin(a) * 22; p.lineTo(x, y); } p.stroke(); }
    for (const [x, y, r] of [[1180, 960, 90], [2020, 840, 90], [1600, 480, 70], [1600, 1320, 70], [620, 1010, 60], [2580, 790, 60]]) { const g = p.createRadialGradient(x * S, y * S, 0, x * S, y * S, r * S); g.addColorStop(0, 'rgba(18,14,12,0.95)'); g.addColorStop(0.55, 'rgba(52,42,34,0.9)'); g.addColorStop(0.8, 'rgba(130,112,92,0.75)'); g.addColorStop(1, 'rgba(130,112,92,0)'); p.fillStyle = g; p.beginPath(); p.arc(x * S, y * S, r * S, 0, 7); p.fill(); }
    // suelo de baldosas dentro de los edificios
    for (const [x0, y0, x1, y1] of [[500, 110, 920, 560], [500, 1240, 920, 1690], [1130, 150, 1430, 500], [1130, 1300, 1430, 1650]]) for (const f of [1, -1]) { const a = f > 0 ? x0 : 3200 - x1; for (let x = 0; x < (x1 - x0) / 35; x++) for (let y = 0; y < (y1 - y0) / 35; y++) if (az() < 0.82) R(a + x * 35, y0 + y * 35, 34, 34, (x + y) % 2 ? `rgba(196,180,160,${0.5 + az() * 0.3})` : `rgba(120,98,84,${0.5 + az() * 0.3})`); }
  } });
  horizonte(E, mapa, { color: 0x9a8c7a, color2: 0x8a7a6c, alto: 5, llano: 30, tipo: 'tierra', semilla: 21 });
  // calles cortadas: fachadas bombardeadas por fuera del borde y escombros al pie
  porElBorde(c, 4.6, 2.6, (x, z, ry, k) => ruinaFuera(c, x, z, ry, 4.6, 5 + az() * 9, k));
  porElBorde(c, 1.5, 0.55, (x, z, ry) => { const s = 0.5 + az() * 0.7; c.O.malla('hormigon', geoRoca(az, { irregular: 0.3, seg: 2, aplana: 0.6 }), x, s * 0.7, z, { sx: 1.8, sy: s * 1.5, sz: 1.0, ry, tam: 1.6, color: 0xb3a698 }); if (az() < 0.5) c.O.caja('ladrillo', x + az() - 0.5, s * 1.2, z, 0.5, 0.3, 0.35, { ry: az() * 6, rx: az(), color: 0xe0d0c0, ao: 0 }); });
  // rascacielos rotos a lo lejos, con humo
  for (let k = 0; k < 46; k++) { const a = k / 46 * 6.283 + az() * 0.1, b = Math.min((W / 2) / Math.max(1e-6, Math.abs(Math.cos(a))), (H / 2) / Math.max(1e-6, Math.abs(Math.sin(a)))) + 14 + az() * 45, x = W / 2 + Math.cos(a) * b, z = H / 2 + Math.sin(a) * b, h = 9 + az() * 24, w = 5 + az() * 6, col = [0xa89a8c, 0x93897f, 0xb3a08a, 0x8a8584][az() * 4 | 0], ry = az() * 0.6; c.O.caja('hormigon', x, 0, z, w, h, w, { ry, tam: 6, color: col, ao: 0 }); for (let q = 0; q < 3; q++) c.O.caja('hormigon', x + (az() - 0.5) * w * 0.6, h, z + (az() - 0.5) * w * 0.6, w * (0.2 + az() * 0.4), 1 + az() * 5, w * (0.2 + az() * 0.4), { ry, tam: 6, color: col, ao: 0 });
    for (let f = 2; f < h - 1; f += 2.4) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = sx * Math.cos(ry) + sz * Math.sin(ry), nz = -sx * Math.sin(ry) + sz * Math.cos(ry); if ((x + nx - W / 2) ** 2 + (z + nz - H / 2) ** 2 > (x - W / 2) ** 2 + (z - H / 2) ** 2) continue; c.O.caja('liso', x + nx * (w / 2 + 0.03), f, z + nz * (w / 2 + 0.03), sx ? 0.05 : w * 0.82, 1.1, sx ? w * 0.82 : 0.05, { ry, color: az() < 0.2 ? 0x6a5a50 : 0x2a2624, ao: 0 }); } if (k % 7 === 0) humo(E, x, h, z, 3.2, 0x57504a, 28); }
  // farolas torcidas, semáforos y un cartel
  for (const [x, y, t] of [[960, 700, 0], [1110, 1090, 1], [560, 700, 2], [1470, 690, 0], [1470, 1110, 1], [760, 1095, 0]]) for (const f of [1, -1]) { const X = m((f > 0 ? x : 3200 - x) * S), Z = m((f > 0 ? y : y) * S); if (!libre(mapa, X * 40, Z * 40, 16)) continue; const inc = (az() - 0.5) * 0.5; c.O.cil('metal', X, 0, Z, 0.06, 0.1, 4.6, { seg: 8, rx: inc * 0.5, rz: inc, color: 0x7d7a76 }); if (t === 1) { c.O.caja('metal', X - inc * 3.2, 3.0, Z, 0.32, 0.95, 0.3, { rz: inc, color: 0x3a3a3a, ao: 0 }); for (const [q, col] of [[0.72, 0x7c1f1f], [0.45, 0x8a6a1a], [0.18, 0x1f6a3a]]) c.O.malla('liso', esfera, X - inc * 3.2, 3.0 + q, Z + 0.15, { sx: 0.1, sy: 0.1, sz: 0.05, color: col }); } else { c.O.caja('metal', X - inc * 4.5 + 0.45, 4.4, Z, 1.0, 0.09, 0.12, { rz: inc, color: 0x7d7a76, ao: 0 }); c.O.caja('liso', X - inc * 4.5 + 0.85, 4.3, Z, 0.4, 0.1, 0.2, { rz: inc, color: 0xe6dcc0, ao: 0 }); } }
  // papeles, latas y ladrillos sueltos
  for (let k = 0; k < 300; k++) { const x = az() * mapa.ancho, y = az() * mapa.alto; if (!libre(mapa, x, y, 6)) continue; const t = az(), q = 0.05 + az() * 0.12; if (t < 0.2) c.A.caja('liso', m(x), 0.015, m(y), 0.21, 0.006, 0.3, { ry: az() * 6, rx: (az() - 0.5) * 0.2, color: [0xefe9da, 0xd9d2c0, 0xc4b090][az() * 3 | 0], ao: 0 }); else c.A.caja(t < 0.6 ? 'ladrillo' : 'hormigon', m(x), 0, m(y), q * 2, q, q * 1.2, { ry: az() * 6, rx: (az() - 0.5) * 0.5, tam: 1, color: 0xdccfbf, ao: 0 }); }
}
// fachada bombardeada (decorado de fuera): pisos con ventanas y la parte de arriba rota
function ruinaFuera(c, x, z, ry, L, h, k) {
  const { O: o, az } = c, cx = Math.cos(ry), sx = Math.sin(ry), col = [0xe9d3b8, 0xd6c3a6, 0xc9c4b8, 0xdcb59a, 0xc4b0a6][k % 5], en = (lx, lz) => [x + lx * cx + lz * sx, z - lx * sx + lz * cx];
  const n = 6; for (let q = 0; q < n; q++) { const [a, b] = en((q + 0.5) * L / n - L / 2, 0), hh = h * (0.62 + az() * 0.4); o.caja('revoco', a, 0, b, L / n + 0.01, hh, 1.2, { ry, tam: 3.6, color: col, ao: 0.3 }); }
  for (let y = 1.0; y < h * 0.66; y += 2.9) { for (const f of [-0.3, 0, 0.3]) { const [a, b] = en(f * L, 0.61); o.caja('liso', a, y, b, 0.85, 1.35, 0.03, { ry, color: 0x1d1917, ao: 0 }); const [e, g] = en(f * L, 0.66); o.caja('hormigon', e, y - 0.12, g, 1.05, 0.1, 0.18, { ry, color: 0xe6dece, ao: 0 }); if (az() < 0.4) o.caja('madera', e, y + 0.3 + az() * 0.5, g, 1.0, 0.14, 0.04, { ry, rz: (az() - 0.5) * 0.7, color: 0xa8835c, ao: 0 }); } const [a, b] = en(0, 0.63); o.caja('hormigon', a, y + 1.85, b, L, 0.16, 0.14, { ry, color: 0xd2c8b8, ao: 0 }); }
}
