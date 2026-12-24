// ============================================================
//  modos/lava.js — EL SUELO ES LAVA en 3D (tercera persona)
// ------------------------------------------------------------
//  Lo propio del modo (el 3D lo pone motor3d.js):
//    · una casa sin tejado al pie de un volcán: paredes rotas con
//      papel pintado, lava que brilla y sube, y muebles de verdad
//    · muebles que se mueven, tiemblan, se hunden y vuelven a salir
//    · tu personaje y los demás (los caídos, fantasmas)
//    · cámara detrás de ti; se gira arrastrando el dedo a la derecha
//    · predicción con la misma física que el servidor (lava.mjs)
// ============================================================

import * as M from '../motor3d.js';
import { Obra, geoBlanda, geoRoca, geoCopa, azarDe, cielo, humo, llama, textura } from '../obra3d.js';
import { girarEntrada } from '../compartido/fps.mjs';
import { LAVA, HUNDE, pasoLava, nivelLava, posSaco, angBarra, faltaSubida, fase, tObs, BOLA, sueloEn, pisando, posPlat, geiser } from '../compartido/lava.mjs';
import { sonido, vibrar } from '../audio.js';

const { THREE } = M;
const m = M.m;
const ALTO_VIGAS = 9.4;     // las vigas del tejado roto (de ahí cuelgan los sacos)
const PREMIO = { triple: ['🪽', 'TRIPLE SALTO durante 12 s', 0xb388ff], rapido: ['⚡', 'VELOCIDAD durante 10 s', 0xffd23f], pluma: ['🪶', 'PLUMA: caes despacio durante 12 s', 0x7ae0ff] };

export function iniciar(vista) {
  const L = vista.lav = {
    E: M.escena3d(), foto: null, mira: { giro: 0, incl: -0.12 }, modelos: new Map(), giros: new Map(),
    avisos: [], primera: true, sacos: [], barras: [], aspas: [], lava: null, texLava: null,
  };
  construir(vista);
  M.controlMirar(vista, L.mira, { botonesMirar: [], raton: false, limite: 0.7 });
}

const TEMA = { noche: true, cieloArriba: '#0d0a24', cielo: '#4a1830', horizonte: '#ff7433', nubes: 20, nube: '70,30,44', montes: 7, nieblaCerca: 26, nieblaLejos: 210 };

// ------------------------------------------------------------
//  Construir la casa (al empezar y en cada ronda)
// ------------------------------------------------------------
export function construir(vista) {
  const L = vista.lav, E = L.E, mapa = vista.init.mapa, az = azarDe(Math.round(mapa.plats[0].x + mapa.plats.length * 77 + (mapa.plats[mapa.plats.length - 1].x || 1)));
  M.limpiar(E);
  L.modelos.clear(); L.giros.clear(); L.bolas = null; L.brasas = null; L.monedas = new Map(); L.premios = new Map(); L.rebote = new Map();
  mapa.caidas = mapa.caidas || {};
  vista.mapa = mapa;
  const W = m(mapa.ancho), H = m(mapa.alto);
  E.camera.far = 460; if (E.camera.fov !== 68) E.camera.fov = 68; E.camera.updateProjectionMatrix();
  cielo(E, TEMA, W, H);
  // luz: la luna por arriba y el resplandor de la lava por debajo
  E.hemi.color.set(0x9aa6e8); E.hemi.groundColor.set(0xff7a2a); E.hemi.intensity = 2.5; E.sol.color.set(0xffd9b0); E.sol.intensity = 1.7; E.sol.position.set(W * 0.2, 40, -H);
  // ---- la lava: dos capas que se mueven en direcciones distintas ----
  L.texLava = texturaLava(); L.texLava2 = L.texLava.clone(); L.texLava2.needsUpdate = true;
  L.texLava.repeat.set((W + 240) / 7, (H + 240) / 7); L.texLava2.repeat.set((W + 240) / 11, (H + 240) / 11);
  L.lava = new THREE.Group(); L.lava.position.set(W / 2, 0, H / 2); E.mundo.add(L.lava);
  const plano = new THREE.PlaneGeometry(W + 240, H + 240);
  const c1 = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ map: L.texLava, color: new THREE.Color(1.16, 1.06, 1.0) })), c2 = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ map: L.texLava2, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  for (const c of [c1, c2]) c.rotation.x = -Math.PI / 2; c2.position.y = 0.02; L.lava.add(c1, c2);
  // costras de roca que flotan
  const costra = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x3a2224, emissive: 0x2a0800 }), 60), M4 = new THREE.Matrix4(); const cos = []; for (let k = 0; k < 60; k++) cos.push([az() * W, az() * H, 0.2 + az() * 0.45, az() * 6, az()]);
  L.lava.add(costra); costra.position.set(-W / 2, 0, -H / 2); E.vivos.push((t) => { cos.forEach(([x, z, s, r, f], k) => { M4.makeRotationY(r + t * 0.05 * (f - 0.5)); M4.scale(new THREE.Vector3(s * 1.4, 0.1, s)); M4.setPosition((x + t * 0.12 * f) % W, Math.sin(t * 0.9 + r) * 0.035, z); costra.setMatrixAt(k, M4); }); costra.instanceMatrix.needsUpdate = true; });

  if (mapa.tema === 'super') superm(E, mapa, W, H, az); else if (mapa.tema === 'cole') colegio(E, mapa, W, H, az); else if (mapa.tema === 'barco') galeon(E, mapa, W, H, az); else casa(E, mapa, W, H, az); volcan(E, W, H, az); E.resplandor = 0.55; if (mapa.tema && mapa.tema !== 'casa') { E.hemi.intensity = 2.9; E.sol.intensity = 2.3; }

  // ---- muebles: cada uno es su propio objeto (se mueve, tiembla y se hunde) ----
  L.muebles = mapa.plats.map((p, i) => { const g = grupoObra((O, gr) => modeloMueble(O, p, azarDe(i * 31 + 7), gr)); g.position.set(m(p.x), 0, m(p.y)); E.mundo.add(g); return { g, p, base: m(p.z) }; });
  // sacos de boxeo colgados de las vigas
  L.sacos = mapa.sacos.map((s) => {
    const g = new THREE.Group(); g.position.set(m(s.x), ALTO_VIGAS, m(s.y));
    const alto = m(s.zArriba - s.zAbajo), y0 = m(s.zAbajo) - ALTO_VIGAS;
    const q = grupoObra((O) => {
      O.cil('metal', 0, y0 + alto + 0.35, 0, 0.025, 0.025, -y0 - alto - 0.35, { seg: 6, color: 0x9a9a9a, ao: 0 });
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; O.cil('metal', Math.cos(a) * m(s.r) * 0.42, y0 + alto - 0.02, Math.sin(a) * m(s.r) * 0.42, 0.012, 0.012, 0.45, { seg: 5, rz: Math.cos(a) * 0.72, rx: -Math.sin(a) * 0.72, orden: 'XYZ', ao: 0 }); }
      O.cil('tela', 0, y0, 0, m(s.r), m(s.r) * 0.96, alto, { seg: 20, color: 0xd1283a, ao: 0 }); O.malla('tela', geoBlanda(m(s.r) * 2, 0.3, m(s.r) * 2, 0.15), 0, y0, 0, { color: 0xa81f30, ao: 0 });
      for (const f of [0.12, 0.5, 0.88]) O.cil('tela', 0, y0 + alto * f - 0.05, 0, m(s.r) + 0.012, m(s.r) + 0.012, 0.1, { seg: 20, color: f === 0.5 ? 0xffffff : 0x1f1f28, ao: 0 });
    });
    g.add(q); E.mundo.add(g); return g;
  });
  // barras giratorias (aguja de reloj): eje + barra de rayas
  L.barras = mapa.barras.map((b) => {
    const g = new THREE.Group();
    const texR = texturaRayas(); texR.repeat.set(6, 1);
    const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, m(b.largo) * 2, 14), new THREE.MeshLambertMaterial({ map: texR })); texR.rotation = Math.PI / 2; barra.rotation.z = Math.PI / 2; barra.position.y = 0.3; g.add(barra);
    g.add(grupoObra((O) => { O.cil('metal', 0, 0, 0, 0.24, 0.36, 0.62, { seg: 18, color: 0xb9b2a8, ao: 0 }); O.malla('metal', new THREE.SphereGeometry(0.2, 14, 10), 0, 0.64, 0, { color: 0xffd23f }); for (const k of [-1, 1]) O.malla('tela', new THREE.SphereGeometry(0.27, 14, 10), k * m(b.largo), 0.3, 0, { color: 0xe63946 }); }));
    g.position.set(m(b.x), m(b.z), m(b.y)); E.mundo.add(g);
    return g;
  });
  // ventiladores en las paredes
  L.aspas = [];
  for (const w of mapa.vientos || []) {
    const g = new THREE.Group(), aspas = new THREE.Group();
    g.add(grupoObra((O) => { for (const x of [-0.12, 0.12]) O.malla('metal', new THREE.TorusGeometry(1.3, 0.05, 8, 28), x, 0, 0, { ry: Math.PI / 2, color: 0xd6dde4 }); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; O.caja('metal', 0.13, -0.015, 0, 0.02, 0.03, 2.56, { rx: a, color: 0xc4ccd4, ao: 0 }); } O.cil('metal', -0.35, 0, 0, 0.22, 0.28, 0.4, { centro: true, seg: 14, rz: Math.PI / 2, color: 0x8a949e }); O.caja('metal', -0.75, -0.12, 0, 0.6, 0.24, 0.24, { color: 0x7a848e, ao: 0 }); }));
    for (let k = 0; k < 4; k++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.42), new THREE.MeshLambertMaterial({ color: 0x4cc9f0 })); a.position.y = 0.62; a.rotation.y = 0.5; const piv = new THREE.Group(); piv.rotation.x = k * Math.PI / 2; piv.add(a); aspas.add(piv); }
    g.add(aspas); L.aspas.push(aspas);
    // rayas de viento
    const n = 26, geo = new THREE.BufferGeometry(), P = new Float32Array(n * 6); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); const v = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); v.frustumCulled = false; g.add(v);
    E.vivos.push((t) => { for (let k = 0; k < n; k++) { const f = (t * 1.3 + k * 0.137) % 1, x = f * 7, y = ((k * 37) % 25) / 10 - 1.25, z = ((k * 53) % 25) / 10 - 1.25, s = 1 + f * 1.6; P.set([x, y * s, z * s, x + 0.7, y * s, z * s], k * 6); } geo.attributes.position.needsUpdate = true; });
    g.position.set(m(w.dx > 0 ? 26 : mapa.ancho - 26), 4.0, m(w.y));
    g.rotation.y = w.dx > 0 ? 0 : Math.PI;
    E.mundo.add(g);
  }
  // géiseres: el agujero, las burbujas del aviso y la columna de lava
  L.geiseres = (mapa.geiseres || []).map((g) => {
    const G = new THREE.Group(); G.position.set(m(g.x), 0, m(g.y));
    const aro = new THREE.Mesh(new THREE.RingGeometry(m(g.r) * 0.75, m(g.r) * 1.25, 26), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); aro.rotation.x = -Math.PI / 2; aro.position.y = 0.05;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1, 1, 16, 6, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: L.texLava2.clone(), color: 0xffb35c, transparent: true, opacity: 0.92, side: THREE.DoubleSide })); col.material.map.needsUpdate = true; col.material.map.repeat.set(2, 2);
    const copa = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.9 }));
    const bur = []; for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc46b })); G.add(b); bur.push(b); }
    G.add(aro, col, copa); E.mundo.add(G); return { G, aro, col, copa, bur, g };
  });
  // ascuas que suben
  const n = 170, geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3), se = Array.from({ length: n }, () => [az() * W, az() * H, az(), 0.3 + az()]); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const asc = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffa94d, size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); asc.frustumCulled = false; E.mundo.add(asc);
  E.vivos.push((t) => { for (let k = 0; k < n; k++) { const [x, z, f, v] = se[k], q = (t * 0.12 * v + f) % 1; P[k * 3] = x + Math.sin(t * v + k) * 0.7; P[k * 3 + 1] = q * 11; P[k * 3 + 2] = z + Math.cos(t * v * 0.8 + k) * 0.7; } geo.attributes.position.needsUpdate = true; });
  // dónde vas a caer (redondel en el suelo, debajo de ti)
  L.caida = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide })); L.caida.rotation.x = -Math.PI / 2; L.caida.renderOrder = 2; E.mundo.add(L.caida);
}
// monta un grupo suelto con las herramientas de Obra
function grupoObra(fn) { const g = new THREE.Group(), O = new Obra(); fn(O, g); O.terminar({ mundo: g }, { sombra: false }); return g; }

// ------------------------------------------------------------
//  La casa: paredes rotas por arriba, ventanas al volcán, cuadros,
//  puertas y las vigas del tejado que ha salido volando
// ------------------------------------------------------------
function casa(E, mapa, W, H, az) {
  const O = new Obra(), G = 0.34;
  const lado = (x, z, L, ry) => {      // pared de largo L que mira hacia dentro
    const cx = Math.cos(ry), sx = Math.sin(ry), en = (lx, lz) => [x + lx * cx + lz * sx, z - lx * sx + lz * cx], n = Math.round(L / 1.45), p = L / n;
    let alto = 6 + az() * 1.5;
    for (let k = 0; k < n; k++) {
      alto = Math.max(4.2, Math.min(8.2, alto + (az() - 0.5) * 2.2)); const f = (k + 0.5) * p - L / 2, [a, b] = en(f, -G / 2), ven = k % 4 === 2 && k < n - 1;
      const tramo = (y, h) => { O.caja('papel', a, y, b, p + 0.01, h, G, { ry, tam: 2.6, ao: 0 }); };
      if (ven) { tramo(-1, 2.6); tramo(4.0, alto - 4.0); } else tramo(-1, alto + 1);
      // borde roto con ladrillos a la vista
      for (let q = 0; q < 3; q++) { const [c, d] = en(f + (q - 1) * p / 3, -G / 2); O.caja('ladrillo', c, alto - 0.05, d, p / 3 + 0.01, 0.15 + az() * 0.6, G * (0.7 + az() * 0.5), { ry, tam: 1.8, ao: 0, color: 0xf0d2c0 }); }
      const [e, h] = en(f, 0.02); O.caja('madera', e, 0.9, h, p + 0.01, 0.16, 0.06, { ry, color: 0xf2dcc0, ao: 0 }); O.caja('madera', e, -1, h, p + 0.01, 1.9, 0.04, { ry, tam: 1.4, color: 0x9c6b4a, ao: 0 });
      if (ven) {   // ventana con marco, travesaños y cortinas
        const [vx, vz] = en(f + 0, 0.03); for (const s of [-1, 1]) { const [c, d] = en(f + s * p * 0.47, 0.03); O.caja('madera', c, 1.55, d, 0.12, 2.5, 0.14, { ry, color: 0xfff1d8, ao: 0 }); const [i, j] = en(f + s * p * 0.44, 0.13); O.malla('tela', geoBlanda(0.42, 2.7, 0.12, 0.06), i, 2.85, j, { ry, color: 0x2f7d86, rz: s * 0.04 }); } for (const y of [1.55, 2.75, 3.95]) O.caja('madera', vx, y, vz, p, 0.1, 0.13, { ry, color: 0xfff1d8, ao: 0 }); O.caja('madera', vx, 1.6, vz, 0.08, 2.4, 0.1, { ry, color: 0xfff1d8, ao: 0 }); const [i, j] = en(f, 0.16); O.cil('metal', i, 4.2, j, 0.035, 0.035, p * 1.2, { centro: true, seg: 8, ry, rz: Math.PI / 2, orden: 'YXZ', color: 0xd9b15a });
      } else if (k % 4 === 0 && az() < 0.8) {     // cuadro torcido
        const w = 0.8 + az() * 0.5, hh = 0.7 + az() * 0.6, rz = (az() - 0.5) * 0.35, [c, d] = en(f, 0.05); O.caja('madera', c, 2.4, d, w + 0.18, hh + 0.18, 0.06, { ry, rz, color: 0xe0b04a, ao: 0 }); const [i, j] = en(f, 0.09); O.caja('liso', i, 2.49, j, w, hh, 0.02, { ry, rz, color: [0x86b6d9, 0xe9c46a, 0x9fce9a, 0xd8a0c0][az() * 4 | 0], ao: 0 }); O.malla('liso', new THREE.CircleGeometry(hh * 0.28, 14), ...(() => { const [q, r] = en(f + (az() - 0.5) * w * 0.4, 0.105); return [q, 2.55 + hh * 0.5, r]; })(), { ry, color: [0xfff1c4, 0xe76f51, 0x2a6f97][az() * 3 | 0] });
      } else if (k % 4 === 3 && az() < 0.45) { const [c, d] = en(f, 0.12); O.caja('metal', c, 2.7, d, 0.12, 0.3, 0.2, { ry, color: 0xd9b15a, ao: 0 }); O.cil('tela', c, 2.95, d, 0.13, 0.22, 0.28, { seg: 12, color: 0xffe3a8 }); }   // aplique
    }
  };
  lado(W / 2, 0, W, 0); lado(W / 2, H, W, Math.PI); lado(0, H / 2, H, Math.PI / 2); lado(W, H / 2, H, -Math.PI / 2);
  // pilares en las esquinas, vigas y tejas colgando
  for (const x of [0, W]) for (const z of [0, H]) O.caja('sillar', x, -1, z, 0.9, ALTO_VIGAS + 1.3, 0.9, { tam: 2, ao: 0, color: 0xe6d2c4 });
  const viga = (x, z, L, ry, roto) => { const l = L * (roto ? 0.3 + az() * 0.35 : 1), cx = Math.cos(ry), sx = Math.sin(ry), s = az() < 0.5 ? -1 : 1, d = roto ? s * (L - l) / 2 : 0; O.caja('madera', x + d * cx, ALTO_VIGAS, z - d * sx, l, 0.34, 0.26, { ry, rz: roto ? -s * (0.05 + az() * 0.12) : 0, tam: 1.6, color: 0xc08c62, ao: 0 }); };
  const zs = [...new Set(mapa.sacos.map((s) => m(s.y)))]; for (const z of zs) viga(W / 2, z, W + 0.6, 0, false);
  for (let k = 1; k < 7; k++) { const x = W * k / 7; viga(x, H / 2, H + 0.6, Math.PI / 2, k % 3 !== 1); }
  for (const z of [0, H]) viga(W / 2, z, W + 0.6, 0, false); for (const x of [0, W]) viga(x, H / 2, H + 0.6, Math.PI / 2, false);
  O.terminar(E, { sombra: false });
}

// Paredes de cada sitio: sirve para el súper y el colegio (hueco cada 4 tramos, borde de arriba roto)
function paredes(E, O, W, H, az, op) {
  const G = 0.34; const lado = (x, z, L, ry, cual) => {
    const cx = Math.cos(ry), sx = Math.sin(ry), en = (lx, lz) => [x + lx * cx + lz * sx, z - lx * sx + lz * cx], n = Math.max(4, Math.round(L / 1.7)), p = L / n; let alto = op.alto;
    for (let k = 0; k < n; k++) {
      alto = Math.max(op.alto - 1.6, Math.min(op.alto + 1.6, alto + (az() - 0.5) * 1.8)); const f = (k + 0.5) * p - L / 2, [a, b] = en(f, -G / 2), hueco = op.hueco(k, n, cual);
      if (hueco) { O.caja(op.mat, a, -1, b, p + 0.01, hueco[0] + 1, G, { ry, tam: 2.4, ao: 0, color: op.color }); O.caja(op.mat, a, hueco[1], b, p + 0.01, alto - hueco[1], G, { ry, tam: 2.4, ao: 0, color: op.color }); for (const s of [-1, 1]) { const [c, d] = en(f + s * p * 0.48, 0.02); O.caja('chapa', c, hueco[0], d, 0.09, hueco[1] - hueco[0], 0.14, { ry, color: op.marco, ao: 0 }); } const [c, d] = en(f, 0.02); O.caja('chapa', c, (hueco[0] + hueco[1]) / 2, d, p, 0.07, 0.1, { ry, color: op.marco, ao: 0 }); }
      else O.caja(op.mat, a, -1, b, p + 0.01, alto + 1, G, { ry, tam: 2.4, ao: 0, color: op.color });
      for (let q = 0; q < 2; q++) { const [c, d] = en(f + (q - 0.5) * p / 2, -G / 2); O.caja('ladrillo', c, alto - 0.05, d, p / 2 + 0.01, 0.12 + az() * 0.55, G * 0.9, { ry, tam: 1.8, ao: 0, color: 0xe8c8b4 }); }
      if (op.zocalo) { const [c, d] = en(f, 0.02); O.caja(op.zocalo[1], c, -1, d, p + 0.01, 1 + op.zocalo[2], 0.05, { ry, tam: 1.2, color: op.zocalo[0], ao: 0 }); O.caja('liso', c, op.zocalo[2], d, p + 0.01, 0.09, 0.07, { ry, color: op.zocalo[3], ao: 0 }); }
      op.deco?.(O, en, f, p, k, n, cual, ry, alto, !!hueco);
    } };
  lado(W / 2, 0, W, 0, 'n'); lado(W / 2, H, W, Math.PI, 's'); lado(0, H / 2, H, Math.PI / 2, 'o'); lado(W, H / 2, H, -Math.PI / 2, 'e');
  for (const x of [0, W]) for (const z of [0, H]) O.caja(op.pilar || 'hormigon', x, -1, z, 0.8, ALTO_VIGAS + 1.3, 0.8, { tam: 2, ao: 0, color: op.colorPilar || 0xd6d2cc });
  const viga = (x, z, L, ry, roto) => { const l = L * (roto ? 0.35 + az() * 0.3 : 1), s = az() < 0.5 ? -1 : 1, d = roto ? s * (L - l) / 2 : 0; for (const y of [0, 0.42]) O.caja('chapa', x + d * Math.cos(ry), ALTO_VIGAS + y, z - d * Math.sin(ry), l, 0.1, 0.16, { ry, rz: roto ? -s * 0.08 : 0, color: op.viga, ao: 0 }); for (let k = 0; k < l / 0.9; k++) { const q = d - l / 2 + k * 0.9; O.caja('chapa', x + q * Math.cos(ry), ALTO_VIGAS + 0.05, z - q * Math.sin(ry), 0.6, 0.05, 0.05, { ry, rz: k % 2 ? 0.7 : -0.7, color: op.viga, ao: 0 }); } };
  for (const z of [...new Set(((op.mapa && op.mapa.sacos) || []).map((q) => m(q.y)))]) viga(W / 2, z, W + 0.6, 0, false); for (let k = 1; k < 6; k++) viga(W * k / 6, H / 2, H + 0.6, Math.PI / 2, k % 2 === 0); for (const z of [0, H]) viga(W / 2, z, W + 0.6, 0, false); for (const x of [0, W]) viga(x, H / 2, H + 0.6, Math.PI / 2, false);
}
// cartel con texto pintado, puesto en una pared
function rotulo3d(E, txt, x, y, z, w, h, ry, fondo, tinta, emoji) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const c = cv.getContext('2d'); c.fillStyle = fondo; c.beginPath(); c.roundRect(4, 4, 504, cv.height - 8, 26); c.fill(); c.lineWidth = 9; c.strokeStyle = tinta; c.stroke(); c.fillStyle = tinta; c.textAlign = 'center'; c.textBaseline = 'middle'; let t = cv.height * 0.6; do { c.font = `bold ${t}px "Trebuchet MS", sans-serif`; t -= 4; } while (c.measureText((emoji ? emoji + ' ' : '') + txt).width > 460); c.fillText((emoji ? emoji + ' ' : '') + txt, 256, cv.height * 0.54);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide })); o.position.set(x, y, z); o.rotation.y = ry; E.mundo.add(o); return o;
}
function superm(E, mapa, W, H, az) {
  const O = new Obra(), PROD = [0xe63946, 0x3a86c8, 0xf4b942, 0x3fa66a, 0x9b5de5, 0xff7a59, 0xf6ead2];
  paredes(E, O, W, H, az, { mapa, mat: 'azulejo', color: 0xf3f6f2, alto: 6.4, marco: 0x4a90c2, viga: 0x9fb0bd, colorPilar: 0xb9d4c4, zocalo: [0x3fa66a, 'liso', 0.55, 0xffffff], hueco: (k, n, c) => (c === 's' && k > n * 0.35 && k < n * 0.65 ? [0.2, 3.8] : null), deco: (Q, en, f, p, k, n, cual, ry, alto, hueco) => {
    if (hueco) return; if (cual !== 's' && k % 3 !== 2) { for (let b = 0; b < 4; b++) { const [x, z] = en(f, 0.22); Q.caja('chapa', x, 0.9 + b * 0.95, z, p * 0.98, 0.05, 0.42, { ry, color: 0xdfe5ea, ao: 0 }); for (let q = 0; q < 5; q++) if (az() < 0.8) { const [c, d] = en(f + (q - 2) * p * 0.19, 0.2), h = 0.35 + az() * 0.4; if (az() < 0.5) Q.caja('liso', c, 0.95 + b * 0.95, d, p * 0.15, h, 0.26, { ry, color: PROD[az() * 7 | 0], ao: 0 }); else Q.cil('liso', c, 0.95 + b * 0.95, d, p * 0.07, p * 0.07, h, { seg: 10, color: PROD[az() * 7 | 0], ao: 0 }); } } } } });
  // lámparas de tubo colgando y banderolas de oferta
  for (let i = 0; i < 6; i++) { const x = W * (0.2 + (i % 3) * 0.3), z = H * (0.28 + (i / 3 | 0) * 0.44); for (const s of [-0.9, 0.9]) O.cil('chapa', x + s, 7.1, z, 0.015, 0.015, 2.3, { seg: 5, color: 0x777777, ao: 0 }); O.caja('chapa', x, 7.0, z, 2.4, 0.14, 0.34, { color: 0xeef2f5, ao: 0, rz: (az() - 0.5) * 0.12 }); O.caja('liso:luz', x, 6.94, z, 2.2, 0.06, 0.24, { color: 0xfffbe0, ao: 0 }); }
  O.terminar(E, { sombra: false }); const C = [['OFERTA 2x1', '#ffd23f', '#c1121f', '🔥'], ['FRUTERÍA', '#2f9e55', '#ffffff', '🍎'], ['CONGELADOS', '#2a7fc9', '#ffffff', '❄️'], ['PAN CALENTITO', '#b5651d', '#fff3d6', '🥖'], ['CAJAS', '#c1121f', '#ffffff', '🛒']];
  C.forEach(([t, a, b, e], i) => { const lado = i % 4; const [x, z, ry] = [[W * 0.3, 0.12, 0], [W - 0.12, H * 0.5, -Math.PI / 2], [0.12, H * 0.5, Math.PI / 2], [W * 0.7, 0.12, 0]][lado] || [W / 2, 0.12, 0]; if (i === 4) { const o = rotulo3d(E, t, W / 2, 5.6, H - 0.12, 4.2, 1.1, Math.PI, a, b, e); void o; } else rotulo3d(E, t, x, 5.5, z, 3.8, 1.05, ry, a, b, e); });
}
function colegio(E, mapa, W, H, az) {
  const O = new Obra(); paredes(E, O, W, H, az, { mapa, mat: 'pared', color: 0xf6e3b8, alto: 6.2, marco: 0xf2f2f2, viga: 0xc08c62, pilar: 'ladrillo', colorPilar: 0xe0a890, zocalo: [0x3b7f8c, 'liso', 1.25, 0xf4c95d], hueco: (k, n, c) => (c !== 'n' && k % 3 === 1 && k < n - 1 ? [1.7, 4.2] : null), deco: (Q, en, f, p, k, n, cual, ry, alto, hueco) => {
    if (hueco) return; const [x, z] = en(f, 0.06); if (cual === 'n' && k % 2) return; if (az() < 0.55) { for (let q = 0; q < 3; q++) { const [c, d] = en(f + (q - 1) * p * 0.28, 0.05); Q.caja('liso', c, 2.0 + az() * 1.1, d, 0.36, 0.48, 0.02, { ry, rz: (az() - 0.5) * 0.3, color: [0xffffff, 0xfff1a8, 0xffc9d6, 0xbfe6ff][az() * 4 | 0], ao: 0 }); } } else if (az() < 0.4) { Q.malla('chapa', new THREE.TorusGeometry(0.36, 0.05, 8, 24), x, 3.2, z, { ry, color: 0x333333 }); Q.malla('liso', new THREE.CircleGeometry(0.35, 24), x, 3.2, z, { ry, color: 0xffffff }); Q.caja('liso', x, 3.2, z, 0.03, 0.26, 0.05, { ry, color: 0x222222, ao: 0 }); } } });
  // canasta de baloncesto y espalderas en los lados cortos
  for (const s of [0, 1]) { const x = s ? W - 0.5 : 0.5, d = s ? -1 : 1; O.caja('liso', x, 3.6, H / 2, 0.08, 1.3, 2.0, { color: 0xffffff, ao: 0 }); O.caja('liso', x + d * 0.05, 3.85, H / 2, 0.02, 0.5, 0.7, { color: 0xe63946, ao: 0 }); O.malla('chapa', new THREE.TorusGeometry(0.34, 0.03, 8, 22), x + d * 0.5, 3.8, H / 2, { rx: Math.PI / 2, color: 0xff6a2b }); }
  O.terminar(E, { sombra: false });
  // la pizarra grande con lo que han escrito
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 340; const c = cv.getContext('2d'); c.fillStyle = '#24513f'; c.fillRect(0, 0, 1024, 340); for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(255,255,255,0.03)'; c.fillRect(az() * 1024, az() * 340, 160, 30); } c.strokeStyle = '#b07a45'; c.lineWidth = 18; c.strokeRect(9, 9, 1006, 322); c.fillStyle = 'rgba(255,255,255,0.93)'; c.font = 'bold 62px "Comic Sans MS", "Chalkboard SE", sans-serif'; c.fillText('Hoy: el suelo es LAVA', 60, 105); c.font = '44px "Comic Sans MS", "Chalkboard SE", sans-serif'; c.fillStyle = '#ffe98a'; c.fillText('Deberes: no caerse', 70, 180); c.fillStyle = '#ffb3c1'; c.fillText('2 + 2 = 5 ✗   4 ✓', 70, 250); c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.beginPath(); c.arc(840, 200, 70, 0, 7); c.moveTo(815, 185); c.arc(815, 185, 6, 0, 7); c.moveTo(870, 185); c.arc(866, 185, 6, 0, 7); c.moveTo(880, 215); c.arc(840, 215, 40, 0, Math.PI); c.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.8), new THREE.MeshLambertMaterial({ map: t })); o.position.set(W / 2, 3.1, 0.1); E.mundo.add(o); rotulo3d(E, 'AULA 3.º B', W * 0.16, 5.0, 0.12, 2.6, 0.8, 0, '#f4c95d', '#3a2a10', '🎒');
}
function galeon(E, mapa, W, H, az) {
  // un barco pirata que se hunde en el mar de lava: borda baja, palos, velas rotas y nada de paredes
  const O = new Obra(), MA = 0xa8683a, OS = 0x6b4024;
  for (const [x, z, L, ry] of [[W / 2, 0, W, 0], [W / 2, H, W, 0], [0, H / 2, H, Math.PI / 2], [W, H / 2, H, Math.PI / 2]]) { const n = Math.round(L / 1.3), p = L / n; O.caja('madera', x, -1.5, z, L + 0.4, 2.3, 0.3, { ry, tam: 1.6, color: MA, ao: 0 }); for (let k = 0; k <= n; k++) { const f = k * p - L / 2, cx = x + f * Math.cos(ry), cz = z - f * Math.sin(ry); if (az() < 0.1) continue; O.cil('madera', cx, 0.8, cz, 0.07, 0.1, 0.8, { seg: 8, color: OS, ao: 0 }); if (k < n && az() < 0.9) O.caja('madera', cx + p / 2 * Math.cos(ry), 1.58, cz - p / 2 * Math.sin(ry), p + 0.02, 0.14, 0.26, { ry, color: 0xd6a545, ao: 0, rz: (az() - 0.5) * 0.04 }); } }
  // palos con sus vergas; de ellos cuelgan los sacos
  const palo = (x, z, al) => { O.cil('madera', x, -1, z, 0.2, 0.36, al, { seg: 14, color: OS, ao: 0 }); O.cil('madera', x, al * 0.72, z, 0.95, 0.7, 0.5, { seg: 14, color: MA, ao: 0 }); };
  palo(-1.1, H * 0.5, 17); palo(W + 1.1, H * 0.5, 16); palo(W * 0.5, -1.1, 19); palo(W * 0.5, H + 1.1, 15);
  for (const z of [...new Set(mapa.sacos.map((q) => m(q.y)))]) O.cil('madera', W / 2, ALTO_VIGAS + 0.1, z, 0.12, 0.12, W + 3, { centro: true, seg: 8, rz: Math.PI / 2, color: OS, ao: 0 }); for (let k = 1; k < 4; k++) O.cil('madera', W * k / 4, ALTO_VIGAS + 0.3, H / 2, 0.1, 0.1, H + 3, { centro: true, seg: 8, rx: Math.PI / 2, color: OS, ao: 0 });
  // jarcias (escaleras de cuerda) en los costados
  for (const x of [-0.9, W + 0.9]) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { O.caja('tela', x, 1.6 + k * 0.95, H / 2 + s * (3.4 - k * 0.34), 0.05, 0.05, 1.5 - k * 0.12, { color: 0xcbb489, ao: 0 }); }
  // popa con ventanas iluminadas, al fondo del lado derecho
  O.caja('madera', W + 3.6, -1.5, H / 2, 4.6, 6.6, H * 0.62, { tam: 1.8, color: MA, ao: 0 }); O.caja('madera', W + 3.6, 5.1, H / 2, 5.0, 0.3, H * 0.66, { color: 0xd6a545, ao: 0 }); for (let k = -2; k <= 2; k++) { O.caja('madera', W + 1.28, 2.2, H / 2 + k * 1.7, 0.08, 1.7, 1.2, { color: 0xd6a545, ao: 0 }); O.caja('liso:luz', W + 1.23, 2.35, H / 2 + k * 1.7, 0.04, 1.4, 0.95, { color: 0xffd98a, ao: 0 }); }
  O.terminar(E, { sombra: false });
  // velas rasgadas que se mueven y bandera pirata
  const vela = (x, z, y, w, h, ry, roto) => { const g = new THREE.PlaneGeometry(w, h, 14, 8), P = g.attributes.position, b = P.array.slice(), cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const c = cv.getContext('2d'); c.fillStyle = '#f3e3c0'; c.fillRect(0, 0, 256, 160); for (let k = 0; k < 9; k++) { c.fillStyle = 'rgba(140,100,50,0.18)'; c.fillRect(k * 30, 0, 2, 160); } c.fillStyle = 'rgba(120,70,30,0.2)'; for (let k = 0; k < 12; k++) c.fillRect(az() * 256, az() * 160, 24, 14); c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < roto; k++) { c.beginPath(); const px = az() * 256, py = 60 + az() * 100; for (let q = 0; q < 7; q++) c.lineTo(px + Math.cos(q) * (12 + az() * 20), py + Math.sin(q) * (14 + az() * 26)); c.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, transparent: true, alphaTest: 0.4 })); o.position.set(x, y, z); o.rotation.y = ry; E.mundo.add(o); E.vivos.push((q) => { for (let k = 0; k < P.count; k++) { const u = b[k * 3] / w + 0.5, v = b[k * 3 + 1] / h + 0.5; P.array[k * 3 + 2] = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 1.1 + Math.sin(q * 2.2 + u * 5 + v * 3) * 0.1; } P.needsUpdate = true; }); };
  vela(W * 0.5, -1.4, 13.2, 9, 5.4, 0, 5); vela(W * 0.5, H + 1.4, 11.4, 7.4, 4, Math.PI, 7); vela(-1.4, H * 0.5, 12.2, 7, 4.6, Math.PI / 2, 4);
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 100; const c = cv.getContext('2d'); c.fillStyle = '#15151c'; c.fillRect(0, 0, 160, 100); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(80, 42, 20, 0, 7); c.fill(); c.fillRect(68, 54, 24, 14); c.fillStyle = '#15151c'; c.beginPath(); c.arc(73, 42, 5, 0, 7); c.arc(87, 42, 5, 0, 7); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.beginPath(); c.moveTo(48, 70); c.lineTo(112, 90); c.moveTo(112, 70); c.lineTo(48, 90); c.stroke(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 10, 2), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); b.position.set(W * 0.5 + 1.4, 17.2, -1.1); E.mundo.add(b);
  const B = b.geometry.attributes.position, b0 = B.array.slice(); E.vivos.push((q) => { for (let k = 0; k < B.count; k++) B.array[k * 3 + 2] = Math.sin(q * 5 - b0[k * 3] * 2.4) * 0.14 * (b0[k * 3] + 1.3); B.needsUpdate = true; });
}

// el volcán al fondo, en erupción
function volcan(E, W, H, az) {
  const O = new Obra(), X = W * 0.5, Z = -92;
  const perfil = [[62, -4], [48, 6], [33, 20], [21, 35], [13, 47], [9.5, 51], [7, 48]].map(([r, y]) => new THREE.Vector2(r, y)); const g = new THREE.LatheGeometry(perfil, 34), P = g.attributes.position, col = []; for (let k = 0; k < P.count; k++) { const a = Math.atan2(P.getZ(k), P.getX(k)), r = 1 + Math.sin(a * 5 + P.getY(k) * 0.1) * 0.06 + Math.sin(a * 11) * 0.035; P.setX(k, P.getX(k) * r); P.setZ(k, P.getZ(k) * r); const y = P.getY(k) / 51, s = 0.75 + y * 0.5; col.push(s, s * (0.82 + y * 0.05), s * 0.86); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  O.malla('volcan', g, X, 0, Z, { tam: 9, color: 0x9a7a86 });
  // ríos de lava por la ladera
  for (let k = 0; k < 7; k++) { let a = Math.PI / 2 + (k - 3) * 0.33 + (az() - 0.5) * 0.2, r = 9.6; for (let q = 0; q < 16; q++) { const y = 51 - Math.pow((r - 9) / 53, 0.62) * 55, r2 = r + 3.1, y2 = 51 - Math.pow((r2 - 9) / 53, 0.62) * 55; const an = 1 + Math.sin(a * 5 + y * 0.1) * 0.06 + Math.sin(a * 11) * 0.035, rr = (r + r2) / 2 * an + 0.45; O.caja('liso:luz', X + Math.cos(a) * rr, (y + y2) / 2 - 0.5, Z + Math.sin(a) * rr, 1.7 - q * 0.05, 0.7, Math.hypot(r2 - r, y2 - y) * 1.15, { ry: Math.PI / 2 - a, rx: Math.atan2(y - y2, r2 - r), color: q % 3 ? 0xff7a1a : 0xffb347, ao: 0 }); r = r2; a += (az() - 0.5) * 0.09; } }
  // montes negros alrededor
  for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, d = Math.max(W, H) * 0.5 + 45 + az() * 40, s = 8 + az() * 15; if (Math.sin(a) < -0.75) continue; O.malla('volcan', geoRoca(az, { irregular: 0.3, aplana: 0.2 }), W / 2 + Math.cos(a) * d, s * 0.35, H / 2 + Math.sin(a) * d, { sx: s * 2.4, sy: s * 1.3, sz: s * 2.2, ry: az() * 6, tam: 7, color: 0x6a4a58 }); }
  for (let k = 0; k < 46; k++) { const a = az() * 6.283, d = Math.max(W, H) * 0.5 + 6 + az() * 34, s = 0.8 + az() * 2.4; const x = W / 2 + Math.cos(a) * d, z = H / 2 + Math.sin(a) * d; if (x > -3 && x < W + 3 && z > -3 && z < H + 3) continue; O.malla('volcan', geoRoca(az, { irregular: 0.35, aplana: 0.4, seg: 3 }), x, s * 0.1, z, { sx: s * 2, sy: s, sz: s * 1.8, ry: az() * 6, tam: 3, color: 0x7a5a64 }); }
  O.terminar(E, { sombra: false });
  for (let k = 0; k < 3; k++) humo(E, X + (k - 1) * 4, 50, Z, 8, 0x4a3040, 46);
  const n = 130, geo = new THREE.BufferGeometry(), Q = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(Q, 3)); const pt = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffa040, size: 1.0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); pt.frustumCulled = false; E.mundo.add(pt);
  E.vivos.push((t) => { for (let k = 0; k < n; k++) { const f = (t * 0.28 + k / n + Math.sin(k * 9) * 0.1) % 1, a = k * 2.4, v = 5 + (k % 7) * 2.4; Q[k * 3] = X + Math.cos(a) * v * f; Q[k * 3 + 1] = 50 + f * (26 + (k % 5) * 5) - f * f * 46; Q[k * 3 + 2] = Z + Math.sin(a) * v * f; } geo.attributes.position.needsUpdate = true; });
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
    const suelo = Math.max(nivel, sueloEn(vista.init.mapa, x, y, 9999, vista.tiempoJuegoAhora()));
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
  // placas de roca negra con lava brillante entre medias (se puede repetir sin costuras)
  const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), im = c.createImageData(n, n), az = azarDe(91), pts = Array.from({ length: 26 }, () => [az() * n, az() * n, az()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let d1 = 1e9, d2 = 1e9, q = 0; const wx = x + Math.sin(y * 0.049 * Math.PI / 2) * 6, wy = y + Math.sin(x * 0.049 * Math.PI / 2) * 6;
    for (const [a, b, r] of pts) { let dx = Math.abs(wx - a), dy = Math.abs(wy - b); dx = Math.min(dx, Math.abs(n - dx)); dy = Math.min(dy, Math.abs(n - dy)); const d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; q = r; } else if (d < d2) d2 = d; }
    const f = Math.max(0, 1 - (d2 - d1) / 15), g = Math.pow(f, 1.6), k = (y * n + x) * 4, som = 0.75 + q * 0.5;
    im.data[k] = Math.min(255, 150 * som + 150 * g + 20); im.data[k + 1] = Math.min(255, 34 * som + 190 * g * g + 26 * g); im.data[k + 2] = Math.min(255, 12 + 95 * Math.pow(g, 4)); im.data[k + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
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
//  Muebles: ocupan su rectángulo y su altura exactos (se pisan en A)
// ------------------------------------------------------------
// Los trastos del súper, del colegio y del barco. Todos llenan su hueco y se pisan en A
function modeloTema(O, tipo, { W, D, A, L, F, az, caja, blanda, c2, b2, en, patas, mad }) {
  const COL = [0xe63946, 0x3a86c8, 0xf4b942, 0x3fa66a, 0x9b5de5, 0xff7a59], col = () => COL[az() * 6 | 0], X = W >= D, cil = (mt, l, y, f, r1, r2, h, color, mas = {}) => { const [x, z] = en(l, f); O.cil(mt, x, y, z, r1, r2, h, { seg: 16, color, ao: 0, ...mas }); };
  switch (tipo) {
    // ----- supermercado -----
    case 'estante': c2('chapa', 0, -1, 0, L * 0.98, A + 1, 0.08, 0xd9e0e6); for (const s of [-1, 1]) c2('chapa', s * (L / 2 - 0.04), -1, 0, 0.08, A + 1, F, 0x3fa66a); for (let k = 0; k < 4; k++) { const y = k * A / 4 + 0.1; c2('chapa', 0, y, 0, L * 0.98, 0.05, F, 0xeef2f5); for (const s of [-1, 1]) { let q = -L * 0.44; while (q < L * 0.42) { const g = 0.16 + az() * 0.16, h = (A / 4 - 0.14) * (0.6 + az() * 0.36); if (az() < 0.88) c2('liso', q + g / 2, y + 0.05, s * F * 0.26, g * 0.86, h, F * 0.34, col()); q += g; } c2('liso', 0, y - 0.02, s * F * 0.505, L * 0.98, 0.1, 0.02, 0xffd23f); } } c2('chapa', 0, A - 0.07, 0, L, 0.07, F, 0x3fa66a); return true;
    case 'cajera': c2('liso', 0, -1, 0, L, A + 0.92, F * 0.94, 0xeef1f4); c2('liso', 0, 0.28, 0, L * 1.0, 0.16, F * 0.97, 0xc1121f); c2('liso', 0, A - 0.08, 0, L, 0.08, F, 0x2a2d36); c2('liso', -L * 0.12, A - 0.015, 0, L * 0.6, 0.015, F * 0.6, 0x3c414e); c2('liso', L * 0.36, A, -F * 0.2, 0.42, 0.34, 0.3, 0x3c414e); c2('liso:luz', L * 0.36, A + 0.12, -F * 0.2 + 0.16, 0.34, 0.18, 0.01, 0x8fe3ff); cil('chapa', L * 0.46, A, F * 0.36, 0.03, 0.03, 1.1, 0xcfd6dd, { seg: 8 }); { const [x, z] = en(L * 0.46, F * 0.36); O.malla('liso:luz', new THREE.SphereGeometry(0.17, 14, 10), x, A + 1.2, z, { color: 0x9dff9d }); } return true;
    case 'carro': { for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = en(a * L * 0.38, b * F * 0.36); O.cil('liso', x, 0, z, 0.09, 0.09, 0.07, { seg: 12, rx: Math.PI / 2, centro: true, color: 0x222222, ao: 0 }); O.caja('chapa', x, 0.05, z, 0.05, 0.5, 0.05, { color: 0xc4ccd4, ao: 0 }); } c2('chapa', 0, 0.5, 0, L * 0.92, 0.05, F * 0.86, 0xb9c2cb); for (let k = 0; k <= 7; k++) for (const s of [-1, 1]) c2('chapa', (k / 7 - 0.5) * L * 0.94, 0.5, s * F * 0.46, 0.03, A - 0.5, 0.03, 0xe3e8ed); for (let k = 0; k <= 5; k++) for (const s of [-1, 1]) c2('chapa', s * L * 0.47, 0.5, (k / 5 - 0.5) * F * 0.92, 0.03, A - 0.5, 0.03, 0xe3e8ed); for (let q = 0; q < 6; q++) c2('liso', (az() - 0.5) * L * 0.6, 0.56, (az() - 0.5) * F * 0.5, 0.3 + az() * 0.2, (A - 0.68) * (0.7 + az() * 0.3), 0.26, col()); c2('chapa', 0, A - 0.05, 0, L, 0.05, F, 0xc1121f); c2('liso', 0, A - 0.11, 0, L * 0.94, 0.07, F * 0.92, 0xf4b942); c2('chapa', -L * 0.52, A + 0.12, 0, 0.07, 0.07, F, 0xc1121f); return true; }
    case 'congelador': b2('liso', 0, -0.4, 0, L, A + 0.34, F, 0.08, 0xf4f8fb); c2('liso', 0, A * 0.42, 0, L * 1.004, 0.16, F * 1.004, 0x2a7fc9); c2('liso:luz', 0, A - 0.07, 0, L * 0.94, 0.05, F * 0.84, 0xbfeaff); c2('chapa', 0, A - 0.04, 0, L * 0.02, 0.04, F * 0.88, 0x8fa3b3); for (const s of [-1, 1]) { c2('chapa', s * L * 0.485, A - 0.05, 0, L * 0.03, 0.05, F, 0x9fb4c4); c2('chapa', 0, A - 0.05, s * F * 0.47, L, 0.05, F * 0.06, 0x9fb4c4); } return true;
    case 'palet': for (let k = -1; k <= 1; k++) { caja('madera', k * W * 0.4, 0, 0, 0.12, 0.16, D, 0xc89a62); } for (let k = 0; k < 6; k++) caja('madera', 0, 0.16, (k / 5 - 0.5) * D * 0.88, W, 0.05, 0.16, 0xd9ae78); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { caja('tierra', (i - 0.5) * W * 0.48, 0.21, (j - 0.5) * D * 0.48, W * 0.46, A - 0.21, D * 0.46, 0xe0b27a); caja('liso', (i - 0.5) * W * 0.48, A - 0.004, (j - 0.5) * D * 0.48, W * 0.46, 0.006, 0.09, 0xf3deb0); } return true;
    case 'latas': { const n = 5, h = A / n; for (let k = 0; k < n; k++) { const q = 4 - Math.floor(k / 1.6); for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) if (i === 0 || j === 0 || i === q - 1 || j === q - 1 || k === n - 1) cil('chapa', (i - (q - 1) / 2) * 0.46 * (k ? 1 : 1.04), k * h, (j - (q - 1) / 2) * 0.46, 0.21, 0.21, h * 0.97, (i + j + k) % 2 ? 0xe63946 : 0xf6ead2, { seg: 12 }); } caja('tierra', 0, A - 0.03, 0, W, 0.03, D, 0xe0b27a); return true; }
    case 'fruta': { c2('madera', 0, 0.1, 0, L, A - 0.3, F, 0xa9713f); patas(0.2, 0.12, 0x7a4b26); for (let k = 0; k < 4; k++) c2('madera', (k - 1.5) * L / 4 + L / 8, A - 0.22, 0, 0.04, 0.16, F, 0x7a4b26); const fr = [0xe63946, 0xffa62b, 0x7ac74f, 0xffe066]; for (let k = 0; k < 4; k++) for (let q = 0; q < 14; q++) { const [x, z] = en((k - 1.5) * L / 4 + (az() - 0.5) * L * 0.2, (az() - 0.5) * F * 0.86); O.malla('liso', new THREE.SphereGeometry(0.12, 9, 7), x, A - 0.13, z, { color: fr[k] }); } return true; }
    case 'maquina': b2('liso', 0, -0.5, 0, L, A + 0.5, F, 0.07, 0xc1121f); c2('liso:luz', -L * 0.1, A * 0.34, F * 0.5, L * 0.62, A * 0.56, 0.03, 0xd6f4ff); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) c2('liso', -L * 0.32 + b * L * 0.15, A * 0.38 + a * A * 0.13, F * 0.53, L * 0.09, A * 0.09, 0.05, col()); c2('liso', L * 0.36, A * 0.5, F * 0.51, L * 0.16, A * 0.2, 0.03, 0x22252e); c2('liso', 0, A * 0.1, F * 0.51, L * 0.66, A * 0.13, 0.04, 0x22252e); return true;
    case 'carne': b2('liso', 0, -0.4, 0, L, A * 0.62 + 0.4, F, 0.06, 0xf6f6f6); c2('liso:luz', 0, A * 0.64, 0, L * 0.94, 0.04, F * 0.84, 0xffe3e0); for (let k = 0; k < 9; k++) c2('liso', (k - 4) * L * 0.1, A * 0.68, (k % 2 - 0.5) * F * 0.4, L * 0.075, 0.08, F * 0.3, [0xd1495b, 0xe98a94, 0xb23a48][k % 3]); for (const s of [-1, 1]) { c2('chapa', s * L * 0.48, A * 0.6, 0, 0.05, A * 0.4, F, 0xc4ccd4); } c2('chapa', 0, A - 0.06, 0, L, 0.06, F, 0xdfe6ec); return true;
    case 'cestas': { const n = 6, h = A / n; for (let k = 0; k < n; k++) blanda('liso', (az() - 0.5) * 0.05, k * h, (az() - 0.5) * 0.05, W * 0.97, h * 0.92, D * 0.97, 0.06, k % 2 ? 0x2a7fc9 : 0x3a97e0); caja('liso', 0, A - 0.04, 0, W, 0.04, D, 0x3a97e0); return true; }
    // ----- colegio -----
    case 'pupitre': patas(A - 0.1, 0.06, 0x4a90c2, 0.44); caja('madera', 0, A - 0.07, 0, W, 0.07, D, 0xe6bd8c); caja('chapa', 0, A - 0.24, 0, W * 0.86, 0.14, D * 0.8, 0x8fb4c8); c2('liso', -L * 0.16, A, F * 0.05, 0.42, 0.02, 0.32, 0xffffff, { ry: 0.2 }); c2('liso', L * 0.22, A, -F * 0.12, 0.3, 0.06, 0.22, col(), { ry: -0.3 }); return true;
    case 'taquillas': { c2('chapa', 0, -1, 0, L, A + 1, F, 0x3b7f8c); const n = 5; for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const q = (k - (n - 1) / 2) * L / n; c2('chapa', q, 0.12, s * (F / 2 + 0.01), L / n - 0.05, A - 0.24, 0.03, k % 2 ? 0x4a9aa8 : 0x57aebc); for (let b = 0; b < 3; b++) c2('liso', q, A * 0.78 + b * 0.07, s * (F / 2 + 0.03), L / n * 0.5, 0.025, 0.01, 0x24505a); c2('chapa', q + L / n * 0.32, A * 0.48, s * (F / 2 + 0.05), 0.05, 0.16, 0.05, 0xf4c95d); } c2('chapa', 0, A - 0.06, 0, L + 0.03, 0.06, F + 0.05, 0x2c6470); return true; }
    case 'mesaProfe': caja('madera', 0, A - 0.09, 0, W, 0.09, D, 0x9c5f38); for (const s of [-1, 1]) c2('madera', s * L * 0.36, -0.2, 0, L * 0.24, A + 0.12, F * 0.9, 0xb8794a); c2('madera', 0, A * 0.3, F * 0.42, L * 0.5, A * 0.6, 0.05, 0xb8794a); { const [x, z] = en(-L * 0.32, 0); O.malla('liso', new THREE.SphereGeometry(0.15, 14, 10), x, A + 0.15, z, { color: 0xe63946 }); O.caja('hojas', x, A + 0.29, z, 0.1, 0.03, 0.05, { rz: 0.5, color: 0x3fa66a, ao: 0 }); } for (let k = 0; k < 3; k++) c2('tela', L * 0.3, A + k * 0.08, 0, 0.42, 0.075, 0.32, COL[k + 1], { ry: k * 0.2 }); return true;
    case 'mochilas': for (const [x, z, c] of [[-0.27, -0.24, 0xe63946], [0.27, -0.24, 0x3a86c8], [-0.27, 0.26, 0xf4b942], [0.27, 0.26, 0x9b5de5]]) { blanda('tela', x * W, 0, z * D, W * 0.47, A - 0.02, D * 0.45, 0.13, c); blanda('tela', x * W, A * 0.12, z * D + D * 0.2, W * 0.32, A * 0.45, 0.12, 0.05, new THREE.Color(c).multiplyScalar(0.8).getHex()); } blanda('tela', 0, A * 0.55, 0, W * 0.9, A * 0.45, D * 0.9, 0.1, 0x3fa66a); return true;
    case 'potro': for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = en(a * L * 0.36, b * F * 0.34); O.cil('chapa', x, 0, z, 0.05, 0.06, A * 0.72, { seg: 10, rz: X ? -a * 0.12 : 0, rx: X ? 0 : a * 0.12, color: 0xd9dfe6, ao: 0 }); } b2('tela', 0, A * 0.62, 0, L, A * 0.38, F, 0.18, 0x9c5f38); for (const s of [-1, 1]) b2('tela', s * L * 0.3, A * 0.61, 0, 0.09, A * 0.395, F * 1.01, 0.04, 0x5a3520); return true;
    case 'colchoneta': for (let k = 0; k < 2; k++) b2('tela', (az() - 0.5) * 0.08, k * A / 2, 0, L * (k ? 0.99 : 0.95), A / 2 - 0.01, F * 0.98, 0.07, k ? 0x2a7fc9 : 0xe63946); return true;
    case 'libros': { let y = -0.3, k = 0; while (y < A - 0.005) { const h = Math.min(0.17 + az() * 0.12, A - y); caja('tela', (az() - 0.5) * 0.06, y, (az() - 0.5) * 0.06, W * (0.86 + az() * 0.13), h * 0.98, D * (0.86 + az() * 0.13), COL[k % 5], { ry: (az() - 0.5) * 0.3 }); y += h; k++; } return true; }
    case 'banco': c2('madera', 0, A - 0.09, 0, L, 0.09, F, 0xe0a870); for (const s of [-1, 1]) c2('chapa', s * L * 0.38, -0.2, 0, 0.1, A + 0.12, F * 0.8, 0x4a5568); c2('madera', 0, A * 0.4, 0, L * 0.72, 0.1, 0.1, 0xb8794a); return true;
    case 'pizarra': for (const s of [-1, 1]) { c2('madera', s * L * 0.46, -0.2, 0, 0.1, A + 0.2, 0.1, 0xb07a45); c2('madera', s * L * 0.46, 0, 0, 0.1, 0.1, F, 0xb07a45); } c2('liso', 0, A * 0.3, 0, L * 0.9, A * 0.66, F * 0.3, 0x24513f); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) c2('liso', (az() - 0.5) * L * 0.3, A * (0.42 + k * 0.13), s * F * 0.155, L * (0.3 + az() * 0.3), 0.03, 0.01, 0xe8f2ea); c2('madera', 0, A - 0.08, 0, L, 0.08, F, 0xb07a45); c2('madera', 0, A * 0.26, 0, L * 0.92, 0.06, F * 0.7, 0xb07a45); return true;
    case 'plinto': { const n = 5; for (let k = 0; k < n; k++) { const s = 1.0 - k * 0.028; c2('madera', 0, k * A * 0.85 / n, 0, L * s, A * 0.85 / n - 0.02, F * s, k % 2 ? 0xe0a870 : 0xcf955c); for (const q of [-1, 1]) c2('liso', q * L * s * 0.501, k * A * 0.85 / n + 0.12, 0, 0.01, 0.09, F * 0.4, 0x4a2f1a); } b2('tela', 0, A * 0.84, 0, L * 0.96, A * 0.16, F * 0.98, 0.07, 0x9c5f38); return true; }
    case 'esqueleto': { caja('madera', 0, -0.4, 0, W, 0.55, D, 0x8a5c3a); O.cil('chapa', 0, 0.1, -0.3, 0.04, 0.04, A - 0.2, { seg: 8, color: 0xc4ccd4, ao: 0 }); const h = 0xf6f1e2; for (const s of [-1, 1]) { O.cil('liso', s * 0.16, 0.2, 0, 0.045, 0.05, A * 0.4, { seg: 8, color: h, ao: 0 }); O.cil('liso', s * 0.36, A * 0.38, 0, 0.035, 0.035, A * 0.36, { seg: 8, color: h, ao: 0, rz: s * 0.12 }); } O.cil('liso', 0, A * 0.45, 0, 0.05, 0.05, A * 0.34, { seg: 8, color: h, ao: 0 }); for (let k = 0; k < 5; k++) O.malla('liso', new THREE.TorusGeometry(0.25 - Math.abs(k - 2) * 0.02, 0.03, 6, 18), 0, A * (0.54 + k * 0.047), 0, { rx: Math.PI / 2, sy: 0.7, color: h }); O.malla('liso', new THREE.SphereGeometry(0.2, 14, 12), 0, A * 0.86, 0.02, { color: h, sy: 1.1 }); for (const s of [-1, 1]) O.malla('liso', new THREE.SphereGeometry(0.055, 8, 6), s * 0.075, A * 0.87, 0.18, { color: 0x222222 }); caja('madera', 0, A - 0.1, 0, W, 0.1, D, 0x8a5c3a); return true; }
    // ----- barco -----
    case 'barril': cil('madera', 0, -0.3, 0, W * 0.45, W * 0.4, A * 0.5 + 0.3, 0xa8683a, { seg: 20 }); cil('madera', 0, A * 0.5, 0, W * 0.4, W * 0.45, A * 0.5, 0xa8683a, { seg: 20 }); for (const f of [0.12, 0.42, 0.84]) cil('chapa', 0, A * f, 0, W * (0.415 + 0.045 * Math.sin(f * 3.1)), W * (0.415 + 0.045 * Math.sin(f * 3.1)), 0.09, 0x6b7280, { seg: 20 }); caja('madera', 0, A - 0.04, 0, W * 0.72, 0.045, D * 0.72, 0xc89a62); return true;
    case 'cajon': caja('madera', 0, -0.4, 0, W * 0.97, A + 0.38, D * 0.97, 0xc89a62); for (const a of [-1, 1]) for (const b of [-1, 1]) caja('madera', a * W * 0.46, -0.4, b * D * 0.46, 0.12, A + 0.4, 0.12, 0x8a5c3a); for (const y of [0, A - 0.12]) for (const s of [-1, 1]) { caja('madera', 0, y, s * D * 0.47, W, 0.12, 0.1, 0x8a5c3a); caja('madera', s * W * 0.47, y, 0, 0.1, 0.12, D, 0x8a5c3a); } caja('liso', 0, A * 0.4, D * 0.49, 0.5, 0.34, 0.01, 0x3a2414); return true;
    case 'canon': { c2('madera', 0, 0.12, 0, L * 0.86, A * 0.36, F * 0.8, 0x8a4b22); for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = en(a * L * 0.3, b * F * 0.42); O.cil('madera', x, 0.2, z, 0.2, 0.2, 0.12, { seg: 14, rx: X ? Math.PI / 2 : 0, rz: X ? 0 : Math.PI / 2, centro: true, color: 0x5a3520, ao: 0 }); } const [cx, cz] = en(L * 0.02, 0); O.cil('chapa', cx, A * 0.68, cz, 0.27, 0.36, L * 0.98, { seg: 20, centro: true, rz: X ? -Math.PI / 2 : 0, rx: X ? 0 : Math.PI / 2, orden: 'XYZ', color: 0x3a3f4a, ao: 0 }); c2('chapa', 0, A - 0.07, 0, L * 0.98, 0.07, F * 0.66, 0x4a505e); return true; }
    case 'bote': { b2('madera', 0, 0, 0, L * 0.86, A * 0.9, F * 0.86, 0.26, 0xb8794a); b2('madera', 0, A * 0.3, 0, L * 0.99, A * 0.36, F * 0.97, 0.2, 0xe6f0f2); c2('madera', 0, A - 0.1, 0, L * 0.86, 0.1, F * 0.8, 0xa8683a); for (const s of [-1, 0, 1]) c2('madera', s * L * 0.27, A - 0.06, 0, 0.26, 0.06, F * 0.9, 0xd9a066); c2('madera', 0, A, F * 0.2, L * 0.9, 0.04, 0.06, 0xd9a066, { ry: 0.08 }); return true; }
    case 'cofre': c2('madera', 0, -0.2, 0, L * 0.98, A * 0.6 + 0.2, F * 0.96, 0x8a4b22); b2('madera', 0, A * 0.6, 0, L, A * 0.4, F, 0.16, 0x9c5a2c); for (const s of [-1, 0, 1]) c2('chapa', s * L * 0.38, -0.1, 0, 0.13, A + 0.11, F * 1.02, 0xe0b04a); c2('chapa', 0, A * 0.44, F * 0.5, 0.26, 0.3, 0.08, 0xffd76a); return true;
    case 'cofa': O.cil('madera', 0, -1, 0, 0.26, 0.34, A + 0.4, { seg: 14, color: 0x6b4024, ao: 0 }); O.cil('madera', 0, A - 0.3, 0, W * 0.5, W * 0.4, 0.3, { seg: 22, color: 0xa8683a, ao: 0 }); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; O.cil('madera', Math.cos(a) * W * 0.47, A - 0.02, Math.sin(a) * W * 0.47, 0.03, 0.03, 0.34, { seg: 6, color: 0x6b4024, ao: 0 }); } O.malla('madera', new THREE.TorusGeometry(W * 0.47, 0.035, 6, 28), 0, A + 0.33, 0, { rx: Math.PI / 2, color: 0xd6a545 }); return true;
    case 'timon': { caja('madera', 0, -0.4, 0, W, 0.7, D, 0xa8683a); caja('madera', 0, 0.3, 0, W * 0.4, A - 0.38, D * 0.4, 0x6b4024); caja('madera', 0, A - 0.1, 0, W, 0.1, D, 0xc89a62); const z = D * 0.3; O.malla('madera', new THREE.TorusGeometry(0.62, 0.06, 8, 30), 0, A * 0.55, z, { color: 0x9c5a2c }); for (let k = 0; k < 4; k++) O.caja('madera', 0, A * 0.55 - 0.8, z, 0.07, 1.6, 0.06, { color: 0xd6a545, ao: 0, rz: k * Math.PI / 4 }); return true; }
    case 'cuerdas': for (let k = 0; k < 4; k++) O.malla('paja', new THREE.TorusGeometry(W * (0.38 - (k % 2) * 0.03), A / 8.6, 9, 28), 0, A / 8 + k * A / 4, 0, { rx: Math.PI / 2, color: 0xd9bd8a }); O.cil('paja', 0, -0.2, 0, W * 0.3, W * 0.3, A + 0.18, { seg: 18, color: 0xbd9f6c, ao: 0 }); return true;
    case 'jaula': caja('madera', 0, -0.3, 0, W, 0.42, D, 0x6b4024); caja('madera', 0, A - 0.12, 0, W, 0.12, D, 0xa8683a); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { O.cil('chapa', (k / 5 - 0.5) * W * 0.92, 0.1, s * D * 0.46, 0.03, 0.03, A - 0.2, { seg: 6, color: 0x5b616e, ao: 0 }); O.cil('chapa', s * W * 0.46, 0.1, (k / 5 - 0.5) * D * 0.92, 0.03, 0.03, A - 0.2, { seg: 6, color: 0x5b616e, ao: 0 }); } O.malla('liso', new THREE.SphereGeometry(0.2, 12, 10), 0, A * 0.42, 0, { sx: 0.8, sy: 1.2, color: 0x3fa66a }); O.malla('liso', new THREE.SphereGeometry(0.13, 10, 8), 0, A * 0.62, 0.04, { color: 0x7ae582 }); O.caja('liso', 0, A * 0.6, 0.2, 0.06, 0.07, 0.14, { color: 0xffb03a, ao: 0 }); return true;
    case 'hamaca': for (const s of [-1, 1]) c2('madera', s * L * 0.47, -0.4, 0, 0.12, A + 0.85, 0.12, 0x6b4024); b2('tela', 0, A * 0.6, 0, L * 0.86, A * 0.4, F * 0.9, 0.12, 0xe9d6ac); for (let k = -3; k <= 3; k++) c2('tela', k * L * 0.11, A - 0.004, 0, 0.09, 0.008, F * 0.9, 0xc1121f); return true;
    case 'escotilla': caja('madera', 0, -0.4, 0, W, A + 0.3, D, 0x8a5c3a); caja('madera', 0, A - 0.1, 0, W * 0.98, 0.1, D * 0.98, 0xc89a62); for (let k = 0; k < 5; k++) { caja('liso', (k - 2) * W * 0.17, A - 0.004, 0, 0.06, 0.008, D * 0.8, 0x2a1a0e); caja('liso', 0, A - 0.004, (k - 2) * D * 0.17, W * 0.8, 0.008, 0.06, 0x2a1a0e); } return true;
  }
  void mad; return false;
}
const TELAS = [0x2f7fb0, 0xb23a48, 0x3f8f6b, 0xd98e2b, 0x7a5bb5];
function modeloMueble(O, p, az, grupo) {
  const W = m(p.w), D = m(p.h), A = m(p.z), X = W >= D, tel = TELAS[az() * TELAS.length | 0], mad = [0xd9a066, 0xb8794a, 0xe6bd8c][az() * 3 | 0], op = { ao: 0 };
  const caja = (mt, x, y, z, w, h, d, color, mas = {}) => O.caja(mt, x, y, z, w, h, d, { color, tam: 1.6, ao: 0, ...mas });
  const blanda = (mt, x, y, z, w, h, d, r, color, mas = {}) => O.malla(mt, geoBlanda(w, h, d, r), x, y + h / 2, z, { color, tam: 0.8, ...mas });
  // "en" gira las piezas para que el largo quede siempre bien puesto
  const L = X ? W : D, F = X ? D : W, en = (l, f) => (X ? [l, f] : [f, l]), dim = (l, f) => (X ? [l, f] : [f, l]);
  const c2 = (mt, l, y, f, ll, h, ff, color, mas) => { const [x, z] = en(l, f), [w, d] = dim(ll, ff); caja(mt, x, y, z, w, h, d, color, mas); };
  const b2 = (mt, l, y, f, ll, h, ff, r, color, mas) => { const [x, z] = en(l, f), [w, d] = dim(ll, ff); blanda(mt, x, y, z, w, h, d, r, color, mas); };
  const patas = (h, g = 0.1, color = mad, q = 0.42) => { for (const a of [-1, 1]) for (const b of [-1, 1]) caja('madera', a * W * q, -1, b * D * q, g, h + 1, g, color); };
  if (modeloTema(O, p.tipo, { W, D, A, L, F, az, caja, blanda, c2, b2, en, patas, mad })) return;
  switch (p.tipo) {
    case 'sofa': case 'sillon': {
      patas(0.14, 0.09, 0x5a3a24); const n = p.tipo === 'sofa' ? 2 : 1;
      b2('tela', 0, 0.1, 0, L * 0.98, A * 0.55, F * 0.96, 0.09, tel); for (let k = 0; k < n; k++) b2('tela', (k - (n - 1) / 2) * L * 0.8 / n, A * 0.58, F * 0.08, L * 0.8 / n - 0.03, A * 0.42, F * 0.74, 0.09, new THREE.Color(tel).multiplyScalar(1.2).getHex());
      b2('tela', 0, 0.2, -F * 0.4, L * 0.98, A + 0.42, F * 0.2, 0.09, tel); for (const s of [-1, 1]) b2('tela', s * L * 0.45, 0.15, 0.02, L * (n > 1 ? 0.09 : 0.14), A + 0.1, F * 0.92, 0.09, tel);
      b2('tela', L * 0.28, A - 0.02, -F * 0.2, 0.42, 0.34, 0.14, 0.07, 0xf5d76e, { rx: -0.3 }); break; }
    case 'mesa': case 'mesita':
      patas(A - 0.08, 0.1); caja('madera', 0, A - 0.1, 0, W, 0.1, D, mad); caja('madera', 0, A - 0.26, 0, W * 0.9, 0.16, D * 0.88, 0x9c6b42);
      if (p.tipo === 'mesa') { c2('tela', 0, A, 0, L * 0.34, 0.012, F * 1.02, 0xf6ead2); O.cil('sillar', 0, A, 0, 0.14, 0.09, 0.24, { seg: 14, color: 0x86c5d8 }); for (let k = 0; k < 3; k++) O.malla('hojas', geoCopa(az, 0), (az() - 0.5) * 0.14, A + 0.36, (az() - 0.5) * 0.14, { sx: 0.12, sy: 0.12, sz: 0.12, color: [0xff8fa3, 0xffd166, 0x9ad07a][k] }); }
      else { O.cil('madera', 0, A, 0, 0.12, 0.16, 0.06, { seg: 12, color: 0x7a5236 }); O.cil('tela', 0, A + 0.22, 0, 0.12, 0.2, 0.24, { seg: 14, color: 0xffe9b8 }); }
      break;
    case 'mesaGrande': {
      O.cil('madera', 0, A - 0.12, 0, W / 2, W / 2, 0.12, { seg: 40, color: 0xe0a870, tam: 2.4 }); O.malla('metal', new THREE.TorusGeometry(1, 0.012, 8, 44), 0, A - 0.06, 0, { sx: W / 2, sy: W / 2, sz: 6, rx: Math.PI / 2, color: 0xffd76a });
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; O.caja('tela', Math.cos(a) * W * 0.43, A, Math.sin(a) * W * 0.43, k % 3 ? 0.25 : 0.5, 0.012, k % 3 ? 0.07 : 0.13, { ry: -a, color: k % 3 ? 0xfff1d0 : 0xe63946 }); }
      O.cil('madera', 0, -1, 0, 0.55, 1.3, A + 0.88, { seg: 18, color: 0x9c6b42 }); break; }
    case 'cama': {
      caja('madera', 0, 0.12, 0, W, A * 0.42, D, mad); patas(0.2, 0.14); b2('tela', 0, A * 0.42, 0, L * 0.97, A * 0.58, F * 0.95, 0.12, 0xfaf5ea);
      b2('tela', L * 0.13, A * 0.55, 0, L * 0.72, A * 0.47, F * 0.99, 0.11, tel, { ao: 0 }); b2('tela', -L * 0.17, A * 0.72, 0, L * 0.13, A * 0.33, F * 1.0, 0.08, 0xfaf5ea);
      for (const s of [-1, 1]) b2('tela', -L * 0.37, A - 0.05, s * F * 0.23, L * 0.17, 0.2, F * 0.38, 0.09, 0xffffff); c2('madera', -L * 0.485, 0, 0, L * 0.05, A + 0.85, F, mad); for (const s of [-1, 1]) { const [x, z] = en(-L * 0.485, s * F * 0.47); O.malla('madera', new THREE.SphereGeometry(0.09, 10, 8), x, A + 0.93, z, { color: 0xffd76a }); } break; }
    case 'estanteria': {
      c2('madera', 0, -1, -F * 0.42, L, A + 1, F * 0.12, 0x8a5c3a); for (const s of [-1, 1]) c2('madera', s * (L / 2 - 0.04), -1, 0, 0.08, A + 1, F, mad); for (let k = 0; k <= 5; k++) c2('madera', 0, k === 5 ? A - 0.08 : A * k / 5, 0, L * 0.98, 0.08, F * 0.98, mad);
      for (let k = 0; k < 5; k++) { let q = -L * 0.44; while (q < L * 0.4) { const g = 0.07 + az() * 0.08, h = (A / 5 - 0.1) * (0.62 + az() * 0.33); if (az() < 0.86) c2('tela', q + g / 2, A * k / 5 + 0.08, F * 0.05, g * 0.92, h, F * 0.7, [0xe63946, 0x3a86c8, 0xf4b942, 0x3fa66a, 0x9b5de5, 0xf6ead2][az() * 6 | 0]); q += g; } } break; }
    case 'armario': {
      caja('madera', 0, -1, 0, W, A + 0.94, D, mad); caja('madera', 0, A - 0.1, 0, W + 0.1, 0.1, D + 0.1, 0x9c6b42); caja('madera', 0, 0.02, 0, W + 0.06, 0.2, D + 0.06, 0x9c6b42);
      for (const f of [-1, 1]) for (const s of [-1, 1]) { c2('madera', s * L * 0.245, 0.32, f * (F / 2 + 0.015), L * 0.45, A - 0.62, 0.05, new THREE.Color(mad).multiplyScalar(1.12).getHex()); c2('madera', s * L * 0.245, 0.5, f * (F / 2 + 0.045), L * 0.34, A * 0.38, 0.02, 0x9c6b42); c2('madera', s * L * 0.245, A * 0.52, f * (F / 2 + 0.045), L * 0.34, A * 0.36, 0.02, 0x9c6b42); const [x, z] = en(s * L * 0.045, f * (F / 2 + 0.08)); O.malla('metal', new THREE.SphereGeometry(0.05, 10, 8), x, A * 0.5, z, { color: 0xffd76a }); } break; }
    case 'nevera': {
      blanda('liso', 0, -0.6, 0, W, A + 0.6, D, 0.09, 0xbfe3dc); for (const f of [1]) { caja('liso', 0, A * 0.64, f * (D / 2 + 0.002), W * 0.96, 0.03, 0.012, 0x7fa8a0); caja('metal', -W * 0.36, A * 0.7, f * (D / 2 + 0.05), 0.05, 0.5, 0.06, 0xf4f4f4); caja('metal', -W * 0.36, A * 0.32, f * (D / 2 + 0.05), 0.05, 0.7, 0.06, 0xf4f4f4); }
      for (let k = 0; k < 6; k++) caja('liso', (az() - 0.3) * W * 0.6, A * (0.3 + az() * 0.55), D / 2 + 0.012, 0.13, 0.13, 0.015, [0xff6b6b, 0xffd166, 0x4cc9f0, 0xffffff][az() * 4 | 0], { rz: az() - 0.5 }); break; }
    case 'lavadora': {
      blanda('liso', 0, -0.4, 0, W, A + 0.4, D, 0.07, 0xf4f6f8); caja('liso', 0, A * 0.82, D / 2 + 0.004, W * 0.92, A * 0.13, 0.02, 0xcfd8e3); for (const s of [-1, 1]) O.cil('metal', s * W * 0.3, A * 0.88, D / 2 + 0.03, 0.06, 0.06, 0.05, { centro: true, seg: 12, rx: Math.PI / 2, color: 0x4a90d9 });
      const R = Math.min(W, D) * 0.3; O.malla('metal', new THREE.TorusGeometry(R, 0.045, 8, 24), 0, A * 0.42, D / 2 + 0.02, { color: 0xc4ccd4 }); O.malla('liso', new THREE.SphereGeometry(R * 0.95, 16, 10), 0, A * 0.42, D / 2 - R * 0.55, { sz: 0.72, color: 0x5aa0d0 }); break; }
    case 'muebleTv': {
      c2('madera', 0, 0.12, 0, L, A - 0.12, F, 0x7a5236); c2('madera', 0, A - 0.05, 0, L + 0.04, 0.05, F + 0.04, mad); for (const s of [-1, 1]) { c2('madera', s * L * 0.25, 0.24, F / 2 + 0.01, L * 0.42, A - 0.4, 0.03, mad); const [x, z] = en(s * L * 0.08, F / 2 + 0.05); O.malla('metal', new THREE.SphereGeometry(0.035, 8, 6), x, A * 0.55, z, { color: 0xffd76a }); }
      c2('liso', 0, A + 0.12, -F * 0.28, L * 0.72, 0.9, 0.09, 0x17181c); c2('liso:luz', 0, A + 0.18, -F * 0.28 + 0.05, L * 0.67, 0.78, 0.005, 0x6fd0ff); c2('liso', 0, A, -F * 0.28, 0.5, 0.12, 0.2, 0x17181c); break; }
    case 'cajas':
      caja('tierra', 0, -0.4, 0, W, A * 0.52 + 0.4, D, 0xe0b27a); caja('tierra', 0.03, A * 0.52, -0.02, W * 0.94, A * 0.48, D * 0.94, 0xd3a268, { ry: 0.06 }); for (const [y, s] of [[A * 0.52, 1], [A, 0.94]]) { caja('liso', 0, y - 0.004, 0, W * s, 0.008, 0.12, 0xf3deb0, { ry: s < 1 ? 0.06 : 0 }); for (const q of [-1, 1]) caja('liso', 0, y - 0.24, q * (D * s / 2 + 0.003), 0.12, 0.24, 0.006, 0xf3deb0); }
      caja('liso', W * 0.2, A * 0.2, D / 2 + 0.004, 0.26, 0.2, 0.005, 0xc0392b); break;
    case 'piano': {
      c2('liso', 0, 0.55, -F * 0.12, L, A - 0.55, F * 0.76, 0x201a1c); c2('liso', 0, A - 0.05, 0, L + 0.03, 0.05, F, 0x34292c); c2('liso', 0, -1, -F * 0.12, L * 0.96, 1.6, F * 0.6, 0x181315); c2('liso', 0, A * 0.52, F * 0.32, L * 0.98, 0.1, F * 0.36, 0x201a1c); c2('liso', 0, A * 0.56, F * 0.34, L * 0.9, 0.035, F * 0.26, 0xfaf7ee);
      const n = 15; for (let k = 0; k < n; k++) if (k % 7 !== 2 && k % 7 !== 6) c2('liso', (k - n / 2 + 1) * L * 0.9 / n, A * 0.6, F * 0.28, L * 0.03, 0.03, F * 0.14, 0x141014); for (const s of [-1, 1]) { const [x, z] = en(s * L * 0.46, F * 0.4); O.cil('liso', x, -1, z, 0.05, 0.05, A * 0.52 + 1, { seg: 8, color: 0x201a1c }); } break; }
    case 'banera': {
      blanda('liso', 0, 0.12, 0, W, A - 0.12, D, 0.24, 0xf4fbfb); caja('liso:luz', 0, A - 0.03, 0, W * 0.84, 0.03, D * 0.74, 0x9be3f2); for (let k = 0; k < 14; k++) O.malla('liso', new THREE.SphereGeometry(1, 8, 6), (az() - 0.5) * W * 0.7, A - 0.02, (az() - 0.5) * D * 0.6, { sx: 0.1 + az() * 0.1, sy: 0.05, sz: 0.1 + az() * 0.1, color: 0xffffff }); patas(0.24, 0.12, 0xe0b04a, 0.36);
      const [x, z] = en(-L * 0.42, 0); O.cil('metal', x, A, z, 0.03, 0.03, 0.3, { seg: 8, color: 0xe0b04a }); O.malla('liso', new THREE.SphereGeometry(0.11, 10, 8), W * 0.2, A + 0.07, D * 0.12, { color: 0xffd23f }); O.malla('liso', new THREE.SphereGeometry(0.07, 10, 8), W * 0.2 + 0.08, A + 0.18, D * 0.12, { color: 0xffd23f }); O.malla('liso', new THREE.ConeGeometry(0.03, 0.07, 6), W * 0.2 + 0.17, A + 0.18, D * 0.12, { rz: -Math.PI / 2, color: 0xff8c1a }); break; }
    case 'reloj': {
      caja('madera', 0, -1, 0, W, 1.7, D, 0x8a5c3a); caja('madera', 0, 0.7, 0, W * 0.8, A - 1.7, D * 0.8, mad); caja('madera', 0, A - 1.0, 0, W, 0.95, D, 0x9c6b42); caja('madera', 0, A - 0.08, 0, W + 0.1, 0.08, D + 0.1, mad);
      for (const [x, z, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) { const a = x * (W / 2 + 0.01), b = z * (D / 2 + 0.01); O.malla('liso', new THREE.CircleGeometry(0.36, 24), a, A - 0.54, b, { ry, color: 0xfff6df }); O.malla('metal', new THREE.TorusGeometry(0.37, 0.03, 6, 24), a, A - 0.54, b, { ry, color: 0xffd76a }); O.caja('liso', a * 1.02, A - 0.56, b * 1.02, x ? 0.01 : 0.03, 0.26, x ? 0.03 : 0.01, { color: 0x222222, ao: 0 }); O.caja('liso', a * 1.02, A - 0.56, b * 1.02, x ? 0.01 : 0.18, 0.03, x ? 0.18 : 0.01, { color: 0x222222, ao: 0 }); } break; }
    case 'libros': { let y = -0.3, k = 0; while (y < A - 0.005) { const h = Math.min(0.16 + az() * 0.12, A - y); caja('tela', (az() - 0.5) * 0.06, y, (az() - 0.5) * 0.06, W * (0.84 + az() * 0.14), h * 0.98, D * (0.84 + az() * 0.14), [0xe63946, 0x3a86c8, 0xf4b942, 0x3fa66a, 0x9b5de5][k % 5], { ry: (az() - 0.5) * 0.3 }); caja('liso', 0, y + h * 0.15, 0, W * 0.87, h * 0.66, D * 0.87, 0xfaf3e0, { ry: 0 }); y += h; k++; } break; }

    // ---------- especiales ----------
    case 'alfombra': {   // alfombra voladora que ondea
      const g = new THREE.PlaneGeometry(W, D, 12, 8); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: textura('alfombra'), side: THREE.DoubleSide, emissive: 0x3a1010 })); o.position.y = A - 0.03; grupo.add(o); const P = g.attributes.position, b = P.array.slice();
      grupo.userData.ondea = (t) => { for (let k = 0; k < P.count; k++) { const x = b[k * 3], z = b[k * 3 + 2], q = Math.pow(Math.max(Math.abs(x) / (W / 2), Math.abs(z) / (D / 2)), 3); P.array[k * 3 + 1] = Math.sin(t * 5 + x * 2.6) * 0.09 * q - 0.02 * q; } P.needsUpdate = true; };
      for (const s of [-1, 1]) for (let k = 0; k < 12; k++) caja('liso', s * (W / 2 + 0.06), A - 0.05, (k / 11 - 0.5) * D * 0.94, 0.14, 0.015, 0.03, 0xf2c14e); for (const a of [-1, 1]) for (const b2_ of [-1, 1]) O.malla('tela', new THREE.ConeGeometry(0.06, 0.2, 8), a * W * 0.5, A - 0.12, b2_ * D * 0.5, { color: 0xf2c14e }); break; }
    case 'globos': {   // mesa redonda sujeta por globos de colores
      O.cil('madera', 0, A - 0.12, 0, W / 2, W / 2 * 0.92, 0.12, { seg: 28, color: 0xffd9a0 }); O.malla('tela', new THREE.TorusGeometry(1, 0.03, 8, 28), 0, A - 0.06, 0, { sx: W / 2, sy: W / 2, sz: 2, rx: Math.PI / 2, color: 0xff6b9a }); O.cil('tela', 0, A, 0, W * 0.16, W * 0.16, 0.012, { seg: 20, color: 0xff6b9a });
      const col = [0xff5a7a, 0xffd23f, 0x4cc9f0, 0x7ae582, 0xb388ff, 0xff9f1c]; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, R = W / 2 - 0.06, x = Math.cos(a) * (R + 0.42), z = Math.sin(a) * (R + 0.42), y = A + 2.0 + (k % 2) * 0.5; O.malla('liso', new THREE.SphereGeometry(0.36, 16, 12), x, y, z, { sy: 1.16, color: col[k] }); O.malla('liso', new THREE.ConeGeometry(0.06, 0.09, 8), x, y - 0.44, z, { color: col[k] }); O.malla('liso', new THREE.SphereGeometry(0.08, 8, 6), x + 0.12, y + 0.18, z + 0.24, { color: 0xffffff }); const dx = x - Math.cos(a) * R, dz = z - Math.sin(a) * R, h = y - 0.46 - A; O.cil('liso', (x + Math.cos(a) * R) / 2, A + h / 2, (z + Math.sin(a) * R) / 2, 0.012, 0.012, Math.hypot(h, 0.42), { centro: true, seg: 5, rz: -Math.cos(a) * Math.atan2(0.42, h), rx: Math.sin(a) * Math.atan2(0.42, h), orden: 'XYZ', color: 0xffffff }); } break; }
    case 'elastica': {   // cama elástica
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39; O.cil('metal', Math.cos(a) * W * 0.46, -1, Math.sin(a) * W * 0.46, 0.045, 0.045, A + 1, { seg: 8, color: 0xd6dde4 }); } O.malla('tela', new THREE.TorusGeometry(1, 0.09, 10, 32), 0, A - 0.05, 0, { sx: W * 0.47, sy: W * 0.47, sz: W * 0.47, rx: Math.PI / 2, color: 0x3a86ff });
      const lona = new THREE.Mesh(new THREE.CircleGeometry(W * 0.44, 30, 0), new THREE.MeshLambertMaterial({ color: 0x2a2f45, side: THREE.DoubleSide, emissive: 0x15182a })); lona.rotation.x = -Math.PI / 2; lona.position.y = A - 0.03; grupo.add(lona); const an = new THREE.Mesh(new THREE.RingGeometry(W * 0.16, W * 0.21, 26), new THREE.MeshBasicMaterial({ color: 0x7ae582 })); an.rotation.x = -Math.PI / 2; an.position.y = A - 0.015; grupo.add(an); grupo.userData.lona = [lona, an]; break; }
    case 'cristal': {
      patas(A - 0.05, 0.06, 0xd9b15a, 0.44); const v = new THREE.Mesh(geoBlanda(W, 0.07, D, 0.03), new THREE.MeshLambertMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.55, emissive: 0x224455 })); v.position.y = A - 0.035; grupo.add(v); for (const [x, z, r] of [[-0.2, 0.1, 0.4], [0.16, -0.12, -0.6], [0.05, 0.2, 1.2]]) caja('liso', x * W, A + 0.002, z * D, 0.6, 0.004, 0.018, 0xffffff, { ry: r }); break; }
    case 'platos': { let y = -0.2, k = 0; while (y < A - 0.004) { const h = Math.min(0.085, A - y), R = W * 0.5 * (0.93 + az() * 0.07); O.cil('liso', (az() - 0.5) * 0.05, y, (az() - 0.5) * 0.05, R, R * 0.6, h, { seg: 22, color: k % 4 === 1 ? 0x86c5e8 : k % 4 === 3 ? 0xffc0cb : 0xfdfdfb }); y += h; k++; } break; }
    default: caja('madera', 0, -1, 0, W, A + 1, D, mad);
  }
}

// ============================================================
//  Predicción (misma física que el servidor)
// ============================================================
export function crearPrediccion(vista, yo) {
  return {
    x: yo.x, y: yo.y, z: yo.z, vx: yo.vx * 60, vy: yo.vy * 60, vz: yo.vz || 0,
    suelo: yo.su < 0 ? null : yo.su, sobre: yo.so ?? -1, saltos: yo.sa || 0, maxSaltos: yo.tr ? 3 : 2, mortal: yo.fa ? 0 : 1, hunde: yo.mu || 0, pluma: yo.pl ? 1 : 0, rapido: yo.ra ? 1 : 0, antA: !!vista.entrada?.b?.a, antB: !!vista.entrada?.b?.b,
    aturdido: yo.at || 0, cdEmpujon: 0, empujando: 0, dir: { x: Math.cos(yo.r || 0), y: Math.sin(yo.r || 0) }, fantasma: !!yo.fa,
  };
}

export function pasoPropio(vista, p, entrada, dt) {
  const L = vista.lav;
  const mov = girarEntrada({ x: entrada.x, y: entrada.y }, L.mira.giro);
  const yo = L.foto && L.foto.j.find((q) => q.id === vista.miId); if (yo) { p.maxSaltos = yo.tr ? 3 : 2; p.rapido = yo.ra ? 1 : 0; p.pluma = yo.pl ? 1 : 0; }
  const ev = pasoLava(p, { x: mov.x, y: mov.y, a: p.fantasma ? false : entrada.a, b: p.fantasma ? false : entrada.b }, vista.init.mapa, vista.tiempoJuegoAhora(), dt);
  for (const s of ev) {
    if (s === 'salto') sonido.boing(0.8);
    if (s === 'doble') { sonido.boing(1); L.dobleFx = 0.35; }
    if (s === 'empujon') sonido.fiu(0.8);
    if (s === 'trepa') sonido.toc?.(0.6);
    if (s === 'aterriza') { sonido.toc?.(0.35); L.golpeSuelo = 1; }
    if (s === 'muelle') sonido.boing(1);
    if (s === 'muere') { L.quemado = LAVA.T_MUERTE; p.tMuere = performance.now(); sonido.plof?.(1); vibrar(300); }
  }
}

export function reconciliar(vista, p, yo, h) {
  // pasar a fantasma (o volver a la vida en otra ronda): manda el servidor
  // me estoy hundiendo en la lava: quieto donde dice el servidor
  if (yo.mu > 0) { p.x = yo.x; p.y = yo.y; p.z = yo.z; p.vx = p.vy = p.vz = 0; p.fantasma = true; p.hunde = yo.mu; vista.historial = []; return; }
  // (yo ya sé que he tocado la lava y el servidor aún no me lo ha dicho: le espero un momento)
  if (p.fantasma && !yo.fa && p.tMuere && performance.now() - p.tMuere < 500) return;
  if (!!yo.fa !== !!p.fantasma) { Object.assign(p, crearPrediccion(vista, yo)); vista.historial = []; return; }
  const ex = yo.x - h.x, ey = yo.y - h.y, ez = yo.z - (h.z ?? p.z);
  const err = Math.hypot(ex, ey);
  // golpe que solo ve el servidor (empujón, soplido, saco…): adoptamos su velocidad
  const golpe = (yo.at || 0) > 0.05 && (p.aturdido || 0) < 0.05;
  if (err > 110 || Math.abs(ez) > 70 || golpe) {
    p.x = yo.x; p.y = yo.y; p.z = yo.z; p.vx = yo.vx * 60; p.vy = yo.vy * 60; p.vz = yo.vz || 0;
    p.suelo = yo.su < 0 ? null : yo.su; p.sobre = yo.so ?? -1; p.saltos = yo.sa || 0; p.aturdido = yo.at || 0;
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
  if (foto.ca) vista.init.mapa.caidas = foto.ca;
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
  L.lava.position.y = m(nivel) + 0.01 + Math.sin(t * 1.3) * 0.012;
  L.texLava.offset.set((t * 0.012) % 1, (t * 0.02) % 1); L.texLava2.offset.set((-t * 0.017) % 1, (t * 0.011) % 1);
  // muebles: los que se mueven, los que tiemblan y los que se hunden
  const mapa = I.mapa;
  L.muebles.forEach((q, i) => {
    const pos = posPlat(mapa, i, tj), c = mapa.caidas[i]; let x = m(pos.x), z = m(pos.y), y = m(pos.z) - q.base;
    q.g.rotation.set(0, 0, 0);
    if (c) {
      const d = tj - c[0];
      if (d < HUNDE.AVISO) { const k = 0.03 + d * 0.035; x += Math.sin(t * 61) * k; z += Math.cos(t * 53) * k; if (!q.avisado) q.avisado = true; }
      else if (y < -0.05) { q.g.rotation.z = Math.min(0.35, -y * 0.09) * (i % 2 ? 1 : -1); q.g.rotation.x = Math.min(0.25, -y * 0.06) * (i % 3 ? 1 : -1); }
    }
    if (q.p.mov) { q.g.rotation.z = Math.sin(t * 1.7 + i) * 0.03; }
    if (q.p.sube) q.g.rotation.y = Math.sin(t * 0.4 + i) * 0.12;
    q.g.visible = !(c && c[1] && y < -7); q.g.position.set(x, y, z); q.g.userData.ondea?.(t);
    if (q.g.userData.lona) { const reb = L.rebote.get(i) || 0; const h = reb > 0 ? -Math.sin(reb * 14) * reb * 0.5 : 0; L.rebote.set(i, Math.max(0, reb - dt * 1.4)); for (const o of q.g.userData.lona) o.position.y = q.base - 0.02 + h * 0.6; }
  });
  // obstáculos
  I.mapa.sacos.forEach((s, i) => {
    const q = posSaco(s, tj), g = L.sacos[i], dx = m(q.x - s.x), dz = m(q.y - s.y), h = ALTO_VIGAS - m((s.zAbajo + s.zArriba) / 2);   // péndulo colgado de la viga
    g.rotation.set(-Math.atan2(dz, h), 0, Math.atan2(dx, h));
  });
  L.geiseres.forEach((q) => {
    const e = geiser(q.g, tj), h = m(q.g.alto) * e.chorro; q.G.position.y = m(nivel);
    q.aro.material.opacity = e.aviso ? 0.45 + 0.5 * Math.abs(Math.sin(t * 14)) : 0.22; q.aro.scale.setScalar(e.aviso && !e.chorro ? 0.8 + e.aviso * 0.35 : 1);
    q.col.visible = q.copa.visible = e.chorro > 0.02; if (q.col.visible) { const w = m(q.g.r) * (0.75 + Math.sin(t * 30) * 0.05); q.col.scale.set(w, h, w); q.col.material.map.offset.y = -t * 2.6; q.copa.position.y = h; q.copa.scale.set(w * 0.85, w * 0.5, w * 0.85); }
    q.bur.forEach((b, k) => { b.visible = e.aviso > 0; const a = k * 1.05 + t * 2, ff = (t * 2.2 + k / 6) % 1; b.position.set(Math.cos(a) * 0.6, ff * (0.5 + e.chorro * 6), Math.sin(a) * 0.6); b.scale.setScalar((1 - ff) * (0.6 + e.aviso)); });
  });
  bolasDeFuego(vista, f.bo || [], nivel);
  cosas(vista, f, tj, t);
  I.mapa.barras.forEach((b, i) => { const k = I.mapa.plats.findIndex((p) => p.tipo === 'mesaGrande' && p.x === b.x && p.y === b.y), h = k >= 0 ? m(posPlat(I.mapa, k, tj).z) : m(b.z); L.barras[i].rotation.y = -angBarra(b, tj); L.barras[i].position.y = h; });
  for (const a of L.aspas) a.rotation.x = t * 16;
  // personajes
  const vistos = new Set();
  let yo = null;
  for (const p of estado.jugadores) {
    const d = datos.get(p.id);
    if (!d) continue;
    vistos.add(p.id);
    if (p.id === vista.miId) yo = p;
    const pm = p.id === vista.miId && vista.pred && !vista.pred.siguiendoServidor ? vista.pred : null, hunde = pm ? pm.hunde || 0 : d.mu || 0;
    const fantasma = (pm ? !!pm.fantasma : !!d.fa) && !(hunde > 0);
    const clave = `${p.id}:${fantasma ? 'f' : 'v'}`;
    let g = L.modelos.get(p.id);
    if (!g || g.userData.clave !== clave) {
      if (g) { E.mundo.remove(g); if (g.userData.sombra) E.mundo.remove(g.userData.sombra); }
      const info = vista.jugadoresSala.get(p.id) || { color: '#ccc', nombre: '?' };
      g = M.crearPersonaje(info.color, fantasma ? `👻 ${info.nombre}` : info.nombre, p.id === vista.miId ? '#ffd23f' : '#ffffff', info.quien);
      M.vestirJugador(g, info);   // su outfit del vestíbulo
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
    if (hunde > 0) { hundirse(E, g, p, 1 - hunde / LAVA.T_MUERTE, nivel, dt, t); if (p.id === vista.miId) L.caida.visible = false; if (g.userData.sombra) g.userData.sombra.visible = false; continue; }
    // en el aire salta de verdad (rodillas y brazos), en el doble salto da una voltereta; aturdido, se tambalea
    const mio = p.id === vista.miId && vista.pred && !vista.pred.siguiendoServidor ? vista.pred : null;
    const enAire = (mio ? mio.suelo === null || mio.suelo === undefined : d.su < 0) && !fantasma, saltos = mio ? mio.saltos : d.sa, vz = mio ? mio.vz : d.vz || 0;
    M.animarPersonaje(g, fantasma ? 0 : enAire ? 0 : vel / 40, dt);
    posturaSalto(g.userData, enAire, saltos, vz, dt, t, fantasma);
    g.rotation.z = d.at > 0 ? Math.sin(t * 20) * 0.3 : 0;
    const u = g.userData;
    // sombra en el mueble que tiene debajo
    if (!fantasma) {
      if (!u.sombra) { u.sombra = new THREE.Mesh(new THREE.CircleGeometry(0.4, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); u.sombra.rotation.x = -Math.PI / 2; E.mundo.add(u.sombra); }
      const s = pisando(I.mapa, p.x, p.y, p.z + 8, tj); u.sombra.visible = s.i >= 0 && s.z > nivel; u.sombra.position.set(m(p.x), m(s.z) + 0.035, m(p.y)); const k = Math.max(0.45, 1 - (p.z - s.z) / 420); u.sombra.scale.setScalar(k);
      if (p.id === vista.miId) { L.caida.visible = enAire; const lava = s.i < 0 || s.z <= nivel; L.caida.material.color.setHex(lava ? 0xff2a2a : 0x9dff9d); L.caida.material.opacity = 0.55 + Math.sin(t * 12) * 0.2; L.caida.position.set(m(p.x), m(lava ? nivel : s.z) + 0.06, m(p.y)); }
    } else if (p.id === vista.miId) L.caida.visible = false;
  }
  for (const [id, g] of L.modelos) if (!vistos.has(id)) { E.mundo.remove(g); if (g.userData.sombra) E.mundo.remove(g.userData.sombra); L.modelos.delete(id); }

  // cámara detrás de mí
  if (yo) {
    // la cámara sigue la altura con suavidad (y nunca choca con nada por arriba: no hay techo)
    L.zCam = L.zCam === undefined || Math.abs(L.zCam - yo.z) > 400 ? yo.z : L.zCam + (yo.z - L.zCam) * Math.min(1, dt * 7);
    M.camaraTercera(E, yo.x, yo.y, L.zCam, L.mira.giro, L.mira.incl, 5.6, 3.0, { x0: 0, y0: 0, x1: I.mapa.ancho, y1: I.mapa.alto });
    if (L.temblor > 0) { L.temblor -= dt; E.camera.position.x += (Math.random() - 0.5) * L.temblor * 0.25; E.camera.position.y += (Math.random() - 0.5) * L.temblor * 0.25; }
  }
  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, datos.get(vista.miId), W, H, dt, t, nivel, tj);
  return true;
}

// tocar la lava: se queda clavado, agita los brazos y se hunde entre llamas
function hundirse(E, g, p, k, nivel, dt, t) {
  const J = g.userData.J; g.position.y = m(nivel) - 0.15 - k * k * 2.0; g.rotation.z = Math.sin(t * 9) * 0.07;
  M.animarPersonaje(g, 0, dt);
  if (J) {
    J.raiz.position.set(0, 0, 0); J.raiz.rotation.set(0, 0, 0);
    J.hombroI.rotation.set(-2.7 + Math.sin(t * 17) * 0.35, 0, 0.2); J.hombroD.rotation.set(2.7 + Math.sin(t * 17 + 1.6) * 0.35, 0, 0.2); J.codoI.rotation.set(0, 0, 0.35 + Math.sin(t * 21) * 0.3); J.codoD.rotation.set(0, 0, 0.35 + Math.cos(t * 21) * 0.3); J.cabeza.rotation.set(0, 0, 0.35);
    if (g.userData.real) g.userData.real.actualizar();
  }
  g.userData.tLlama = (g.userData.tLlama || 0) - dt;
  if (g.userData.tLlama <= 0) { g.userData.tLlama = 0.09; M.chispas(E, p.x + (Math.random() - 0.5) * 34, p.y + (Math.random() - 0.5) * 34, [0xff6b00, 0xffc23f, 0x4a3a3a][Math.floor(Math.random() * 3)], 3, m(nivel) + 0.15); }
}

// posturas del salto: encogido al subir, piernas abiertas al bajar y voltereta en el doble
function posturaSalto(u, enAire, saltos, vz, dt, t, fantasma) {
  const J = u.J; if (!J) return;
  if (u.saltosAnt !== undefined && saltos > u.saltosAnt && saltos >= 2 && enAire) u.voltereta = 0.0001; u.saltosAnt = enAire ? saltos : 0;
  J.raiz.rotation.z = 0;
  if (fantasma) { for (const s of ['I', 'D']) { const q = s === 'I' ? -1 : 1; J['hombro' + s].rotation.set(q * 0.4, 0, 1.3 + Math.sin(t * 3 + q) * 0.15); J['muslo' + s].rotation.z = -0.25; J['rodilla' + s].rotation.z = -0.5; } if (u.real) u.real.actualizar(); return; }
  if (!enAire) { u.voltereta = 0; return; }
  const sube = Math.max(-1, Math.min(1, vz / 600));
  J.hombroI.rotation.set(-0.5, 0, 1.5 + sube * 0.9); J.hombroD.rotation.set(0.5, 0, 1.2 + sube * 0.9); J.codoI.rotation.z = 0.5; J.codoD.rotation.z = 0.5;
  J.musloI.rotation.z = 0.75 + sube * 0.35; J.rodillaI.rotation.z = -1.0 - sube * 0.3; J.musloD.rotation.z = -0.15 + sube * 0.3; J.rodillaD.rotation.z = -0.75;
  if (u.voltereta > 0) { u.voltereta += dt / 0.42; const k = Math.min(1, u.voltereta), e = k * k * (3 - 2 * k); J.raiz.rotation.z = -e * Math.PI * 2; J.raiz.position.y = 0; const a = e * Math.PI * 2; J.raiz.position.x = -Math.sin(a) * 0.95; J.raiz.position.y = 0.95 * (1 - Math.cos(a)); J.musloI.rotation.z = J.musloD.rotation.z = 1.5; J.rodillaI.rotation.z = J.rodillaD.rotation.z = -1.9; if (k >= 1) { u.voltereta = 0; J.raiz.position.set(0, 0, 0); J.raiz.rotation.z = 0; } }
  if (u.real) u.real.actualizar();
}

// monedas y premios que flotan encima de los muebles
function cosas(vista, f, tj, t) {
  const L = vista.lav, E = L.E, mapa = vista.init.mapa;
  const pinta = (lista, tabla, crear) => {
    const hay = new Set();
    for (const [id, i, dx, dy, k] of lista || []) {
      hay.add(id); let o = tabla.get(id); if (!o) { o = crear(k); E.mundo.add(o); tabla.set(id, o); }
      const q = posPlat(mapa, i, tj); o.position.set(m(q.x + dx), m(q.z) + (k ? 1.0 : 0.62) + Math.sin(t * 3 + id) * 0.08, m(q.y + dy)); o.rotation.y = t * 2.6 + id;
    }
    for (const [id, o] of tabla) if (!hay.has(id)) { E.mundo.remove(o); tabla.delete(id); }
  };
  pinta(f.mo, L.monedas, () => grupoObra((O) => { O.cil('metal', 0, 0, 0, 0.27, 0.27, 0.07, { centro: true, seg: 22, rx: Math.PI / 2, color: 0xffe14d }); O.malla('metal', new THREE.TorusGeometry(0.27, 0.03, 6, 22), 0, 0, 0, { color: 0xffb703 }); O.caja('metal', 0, -0.13, 0, 0.06, 0.26, 0.1, { color: 0xffb703, ao: 0 }); }));
  pinta(f.re, L.premios, (k) => {
    const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'); c.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(PREMIO[k][0], 48, 52);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true })); s.scale.setScalar(0.75); const b = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 14), new THREE.MeshLambertMaterial({ color: PREMIO[k][2], transparent: true, opacity: 0.35, emissive: PREMIO[k][2], emissiveIntensity: 0.4, depthWrite: false })); g.add(s, b); return g;
  });
}

function hudPantalla(ctx, vista, f, yoD, W, H, dt, t, nivel, tj) {
  const L = vista.lav, base = Math.min(W, H);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const vivos = f.j.filter((q) => !q.fa).length;
  M.rotulo(ctx, `🔥 Quedan ${vivos} de ${f.j.length}`, W - 12, 70, 15, '#ffd23f', 1, 'right');
  M.rotulo(ctx, `⭐ ${f.pts[vista.miId] || 0} puntos`, W - 12, 90, 13, '#80ed99', 1, 'right');
  // al quemarte, la pantalla se pone naranja
  if (L.quemado > 0) { L.quemado -= dt; const g = ctx.createRadialGradient(W / 2, H / 2, base * 0.25, W / 2, H / 2, Math.max(W, H) * 0.65); g.addColorStop(0, 'rgba(255,90,0,0)'); g.addColorStop(1, `rgba(255,70,0,${Math.max(0, L.quemado) * 0.85})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  // premios activos
  if (yoD && !yoD.fa) {
    const act = [yoD.pl && '🪶 pluma', yoD.tr && '🪽 triple salto', yoD.ra && '⚡ velocidad'].filter(Boolean); if (act.length) M.rotulo(ctx, act.join('   '), 40, 78, 15, '#ffffff', 1, 'left');
    // el mueble en el que estoy se hunde
    const c = vista.init.mapa.caidas[vista.pred && vista.pred.sobre >= 0 ? vista.pred.sobre : yoD.so];
    if (c && yoD.su >= 0 && f.f === 'juego') M.rotulo(ctx, '⚠️ ¡SE HUNDE! ¡SALTA!', W / 2, H * 0.3, base * 0.07, '#ff4d4d', 0.7 + Math.sin(t * 22) * 0.3);
  }
  // termómetro de la lava
  const alt = Math.min(1, nivel / 200);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(12, H * 0.3, 14, H * 0.4);
  ctx.fillStyle = '#ff6b00'; ctx.fillRect(12, H * 0.3 + H * 0.4 * (1 - alt), 14, H * 0.4 * alt);
  M.rotulo(ctx, '🌋', 19, H * 0.27, 16);
  if (f.f === 'juego') {
    const fz = fase(tj);
    const NOMBRES = [['FÁCIL', '#80ed99'], ['NORMAL', '#ffd23f'], ['🔥 DIFÍCIL', '#ff4d4d']];
    M.rotulo(ctx, `Dificultad: ${NOMBRES[fz][0]}`, W - 12, 110, 13, NOMBRES[fz][1], 1, 'right');
    const falta = faltaSubida(tj);
    if (falta === null) { if (tj < 66) M.rotulo(ctx, '🌋 ¡La lava no para de subir!', W / 2, H * 0.2, base * 0.045, '#ff6b00', 0.6 + Math.sin(t * 6) * 0.3); }
    else if (falta < 5) M.rotulo(ctx, fz === 1 && tj >= 43 ? `🔥 DIFÍCIL en ${Math.ceil(falta)}…` : `🌋 La lava sube en ${Math.ceil(falta)}…`, W / 2, H * 0.2, base * 0.05, '#ff8c42', 0.7 + Math.sin(t * 10) * 0.3);
  }
  if (yoD) {
    const mu = vista.pred ? vista.pred.hunde || 0 : yoD.mu;
    if (mu > 0 && f.f !== 'juego') { /* ya sale el resultado de la ronda */ }
    else if (mu > 0) { M.rotulo(ctx, '🔥 ¡TE HAS QUEMADO!', W / 2, H * 0.36, base * 0.11, '#ff6b00', Math.min(1, mu * 2)); M.rotulo(ctx, 'Estás eliminado', W / 2, H * 0.47, base * 0.05, '#ffffff', Math.min(1, mu * 2)); }
    else if (yoD.fa) M.rotulo(ctx, '👻 Eres un fantasma: SOPLA para tirar a los vivos', W / 2, H - 24, 14, '#cfe9ff');
    else if (yoD.su < 0 && yoD.sa === 1) M.rotulo(ctx, '¡Pulsa SALTAR otra vez para el DOBLE SALTO!', W / 2, H - 24, 13, '#ffffff', 0.8);
  }
  if (L.dobleFx > 0) { L.dobleFx -= dt; M.rotulo(ctx, '⤴ ¡DOBLE SALTO!', W / 2, H * 0.62, 16, '#ffd23f', L.dobleFx * 3); }
  // fases
  if (f.f === 'cuenta') {
    ctx.fillStyle = 'rgba(20,5,0,0.55)'; ctx.fillRect(0, H * 0.22, W, H * 0.4);
    M.rotulo(ctx, `Ronda ${f.rn}/${vista.init.rondas}`, W / 2, H * 0.3, base * 0.05, '#ffd23f');
    M.rotulo(ctx, '¡EL SUELO ES LAVA! Si la tocas, estás eliminado', W / 2, H * 0.4, base * 0.045);
    M.rotulo(ctx, 'No te quedes quieto: los muebles se hunden. Coge monedas (+1 punto)', W / 2, H * 0.465, base * 0.036, '#ffd9a0');
    M.rotulo(ctx, String(Math.max(1, Math.ceil(3.5 - f.tf))), W / 2, H * 0.54, base * 0.08);
  }
  if (f.f === 'finRonda' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(20,5,0,0.8)'; ctx.fillRect(W * 0.2, H * 0.12, W * 0.6, H * 0.76);
    M.rotulo(ctx, f.f === 'fin' ? '🏆 Resultado final' : `Fin de la ronda ${f.rn}`, W / 2, H * 0.2, base * 0.055, '#ffd23f');
    Object.entries(f.pts).sort((a, b) => b[1] - a[1]).forEach(([id, p], i) => M.rotulo(ctx, `${i + 1}º ${nombre(id)} · ${p} pts`, W / 2, H * 0.3 + i * base * 0.065, base * 0.042, id === vista.miId ? '#ffd23f' : '#ffffff'));
  }
  L.avisos = L.avisos.filter((q) => (q.t += dt) < q.dur);
  if (f.f === 'juego') L.avisos.slice(-3).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, Math.max(74, H * 0.17) + i * 20, 14, q.color, Math.min(1, (q.dur - q.t) * 2)));
}

function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.lav.avisos.push({ txt, color, t: 0, dur }); }

export function efecto(vista, e) {
  const L = vista.lav, E = L.E;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const soyYo = e.id === vista.miId;
  switch (e.t) {
    case 'ronda':
      Object.assign(vista.init, e.datos);
      construir(vista); L.primera = true; L.zCam = undefined; vista.pred = null;
      return true;
    case 'ya': aviso(vista, '¡Que no te toque la lava!', '#ffd23f', 2); sonido.pitido?.(); return true;
    case 'cae':
      M.chispas(E, e.x, e.y, 0xff6b00, 18, 0.3);
      sonido.plof?.(1);
      if (!soyYo) aviso(vista, `🔥 ${nombre(e.id)} ha caído a la lava${e.por ? ` (por ${nombre(e.por)})` : ''} · quedan ${e.quedan}`, '#ffb37a', 2.5);
      return true;
    case 'saco': M.chispas(E, e.x, e.y, 0xffffff, 6, (e.z / 40) + 1); sonido.pum?.(0.8); if (soyYo) vibrar(120); return true;
    case 'barra': M.chispas(E, e.x, e.y, 0xffd23f, 8, (e.z / 40) + 0.5); sonido.pum?.(1); if (soyYo) { vibrar(150); aviso(vista, '¡Te ha barrido la barra! Sáltala cuando pase', '#ffd23f', 2); } return true;
    case 'golpe': M.chispas(E, e.x, e.y, 0xffffff, 6, (e.z / 40) + 1); sonido.toc?.(1); if (soyYo) vibrar(100); return true;
    case 'soplido': {
      for (let k = 0; k < 6; k++) M.chispas(E, e.x + Math.cos(e.a) * (60 + k * 40), e.y + Math.sin(e.a) * (60 + k * 40), 0xcfe9ff, 2, e.z / 40 + 1);
      sonido.fiu?.(0.6); return true;
    }
    case 'muelle': if (e.i >= 0) L.rebote.set(e.i, 1); if (!soyYo) sonido.boing(0.4); return true;
    case 'geiser': M.chispas(E, e.x, e.y, 0xffb347, 14, e.z / 40 + 0.4); sonido.fiu?.(soyYo ? 1 : 0.4); if (soyYo) vibrar(100); return true;
    case 'tiembla': {
      const p = vista.init.mapa.plats[e.i], yo = L.foto && L.foto.j.find((q) => q.id === vista.miId); if (!p) return true;
      M.chispas(E, p.x, p.y, 0xffb37a, 6, m(p.z)); if (yo && yo.so === e.i && !yo.fa) { vibrar([60, 40, 60]); sonido.crack?.(); } return true;
    }
    case 'moneda': M.chispas(E, e.x, e.y, 0xffe14d, 8, e.z / 40 + 0.7); if (soyYo) { sonido.pitido?.(); aviso(vista, '🪙 +1 punto', '#ffe14d', 1); } return true;
    case 'premio': M.chispas(E, e.x, e.y, PREMIO[e.k][2], 14, e.z / 40 + 1); if (soyYo) { sonido.poder?.(); vibrar(60); aviso(vista, `${PREMIO[e.k][0]} ${PREMIO[e.k][1]}`, '#ffffff', 2.4); } return true;
    case 'subeLava': aviso(vista, '🌋 ¡La lava sube otra vez! Busca un mueble más alto', '#ff6b00', 3); sonido.alarma?.(); vibrar(200); return true;
    case 'dificultad':
      if (e.n === 1) { aviso(vista, '⚠️ La lava empieza a subir y todo va más rápido', '#ffd23f', 3.5); sonido.alarma?.(); }
      else { aviso(vista, '🔥 ¡DIFÍCIL! Caen bolas de fuego y los muebles se van hundiendo', '#ff4d4d', 4); L.temblor = 1.6; sonido.alarma?.(); setTimeout(() => sonido.alarma?.(), 400); vibrar(300); }
      return true;
    case 'impacto': { M.chispas(E, e.x, e.y, 0xff6b00, 14, 1); sonido.boom?.(0.6); const yo = L.foto && L.foto.j.find((q) => q.id === vista.miId); if (yo && Math.hypot(yo.x - e.x, yo.y - e.y) < 420) L.temblor = 0.5; return true; }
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
  if (yo.fa) return { a: { texto: '💨 SOPLAR', recarga: yo.cs, resaltado: !yo.cs && !yo.mu, apagado: yo.mu > 0 }, b: { texto: '👻', apagado: true } };
  const p = vista.pred;
  const enAire = p && !p.siguiendoServidor ? p.suelo === null || p.suelo === undefined : yo.su < 0;
  const saltos = p && !p.siguiendoServidor ? p.saltos : yo.sa;
  return {
    a: { texto: enAire && saltos < (yo.tr ? 3 : 2) ? (saltos === 2 ? 'TRIPLE' : 'DOBLE SALTO') : 'SALTAR', resaltado: enAire && saltos < (yo.tr ? 3 : 2), apagado: enAire && saltos >= (yo.tr ? 3 : 2) },
    b: { texto: 'EMPUJAR', recarga: yo.ce },
  };
}
