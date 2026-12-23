// ============================================================
//  espada3d.js — La espada de cristal de «Captura la bandera»
// ------------------------------------------------------------
//    · el modelo: hoja larga de cristal tallado (diamante azul para
//      el equipo azul, rubí rojo para el rojo)
//    · el corte visto por ti (primera persona) y visto por los demás:
//      son "posturas clave" (dónde está el puño y hacia dónde apunta
//      la hoja en cada momento) y aquí se calcula lo de en medio
//    · la estela de color que deja la hoja
// ============================================================
import * as THREE from './lib/three.module.min.js';

export const CORTE = 0.55;            // s que dura el gesto entero (la hoja pasa a los 0,14 s, igual que en el servidor)
const TONO = {
  azul: { hoja: [0x0f8fd6, 0x23b8f2, 0x63dcff, 0xa9f1ff, 0xe4fcff], luz: 0x0a4a78, brillo: 0x4fd8ff, gema: 0x37c6ff },
  rojo: { hoja: [0x8f0a22, 0xc4122f, 0xee2b49, 0xff6b7f, 0xffc2cb], luz: 0x5a0616, brillo: 0xff3355, gema: 0xff2f4f },
};
// esmeralda, topacio… o del color que lleve cada uno (en css), cuando se juega todos contra todos
TONO.verde = { hoja: [0x0b7a3a, 0x18a94f, 0x43d67c, 0x93f5b6, 0xdffff0], luz: 0x064a22, brillo: 0x3dff8f, gema: 0x2fe07c };
TONO.amarillo = { hoja: [0xb8790a, 0xe6a316, 0xffcf3a, 0xffe58a, 0xfffbe0], luz: 0x5a3a04, brillo: 0xffd23f, gema: 0xffc01f };
function tonoDe(eq) {
  if (TONO[eq]) return TONO[eq]; if (typeof eq !== 'string' || eq[0] !== '#') return TONO.azul;
  const h = {}; new THREE.Color(eq).getHSL(h); const s = Math.min(1, h.s * 1.15 + 0.05), c = (l, q = 1) => new THREE.Color().setHSL(h.h, s * q, l).getHex();
  return (TONO[eq] = { hoja: [c(0.24), c(0.38), c(0.55), c(0.74), c(0.92)], luz: c(0.13), brillo: c(0.62), gema: c(0.55) });
}
export const colorEspada = (eq) => tonoDe(eq).brillo;

// ---------- modelo: la hoja va hacia +x, el filo en ±y y el canto en ±z ----------
// Está tallada a caras planas, como una gema: cada cara lleva un tono un poco distinto
const LARGO = 1.02, INICIO = 0.1;
export const PUNTA = INICIO + LARGO;
function geoHoja(tonos) {
  // [distancia, medio ancho, medio grueso]
  const E = [[0, 0.03, 0.013], [0.05, 0.046, 0.017], [0.2, 0.04, 0.016], [0.36, 0.044, 0.0165], [0.52, 0.039, 0.015], [0.68, 0.042, 0.0145], [0.83, 0.035, 0.012], [0.93, 0.026, 0.009], [1, 0, 0]];
  const pos = [], col = [], c = new THREE.Color(); let sem = 7;
  const azar = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
  // sección: filo de arriba, bisel, lomo, bisel, filo de abajo, y lo mismo por el otro lado
  const anillo = ([d, w, g]) => { const x = INICIO + d * LARGO; return [[x, w, 0], [x, w * 0.42, g], [x, -w * 0.42, g], [x, -w, 0], [x, -w * 0.42, -g], [x, w * 0.42, -g]]; };
  const cara = (a, b, d, base) => { c.setHex(tonos[Math.max(0, Math.min(4, base + (azar() > 0.62 ? 1 : azar() > 0.6 ? -1 : 0)))]); for (const p of [a, b, d]) { pos.push(...p); col.push(c.r, c.g, c.b); } };
  for (let k = 0; k < E.length - 1; k++) {
    const A = anillo(E[k]), B = anillo(E[k + 1]);
    for (let q = 0; q < 6; q++) {
      const w = (q + 1) % 6, base = q === 1 || q === 4 ? 1 : q === 0 || q === 3 ? 3 : 2;      // el lomo más oscuro y los biseles claros
      if ((k + q) % 2) { cara(A[q], B[q], B[w], base); cara(A[q], B[w], A[w], base); } else { cara(A[q], B[q], A[w], base); cara(B[q], B[w], A[w], base); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export function modeloEspada(eq) {
  const T = tonoDe(eq), g = new THREE.Group();
  const hoja = new THREE.Mesh(geoHoja(T.hoja), new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 140, specular: 0xffffff, emissive: T.luz, side: THREE.DoubleSide }));
  // el brillo de alrededor
  const halo = new THREE.Mesh(hoja.geometry, new THREE.MeshBasicMaterial({ color: T.brillo, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  halo.scale.set(1.012, 1.5, 2.1);
  const metal = new THREE.MeshPhongMaterial({ color: 0x3a3f4a, shininess: 70, specular: 0x9aa4b5, flatShading: true }), cuero = new THREE.MeshLambertMaterial({ color: 0x2a1a14 }), oro = new THREE.MeshPhongMaterial({ color: 0xc99a2e, shininess: 90, specular: 0xfff0b0, flatShading: true });
  const gema = new THREE.MeshPhongMaterial({ color: T.gema, emissive: T.luz, shininess: 160, specular: 0xffffff, flatShading: true });
  const pon = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  // guarda en forma de alas, con la gema en medio
  for (const s of [-1, 1]) {
    const f = new THREE.Shape(); [[-0.022, 0], [0.03, 0], [0.028, 0.05], [0.055, 0.105], [0.02, 0.09], [-0.012, 0.045]].forEach(([a, b], k) => f[k ? 'lineTo' : 'moveTo'](a, b * s));
    pon(new THREE.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }).translate(0, 0, -0.011), oro, 0.075, 0, 0);
  }
  pon(new THREE.OctahedronGeometry(0.024, 0), gema, 0.085, 0, 0).scale.set(1, 1, 1.1);
  const puno = new THREE.CylinderGeometry(0.0155, 0.0175, 0.17, 10); pon(puno, cuero, -0.02, 0, 0, 0, 0, Math.PI / 2);
  for (let k = 0; k < 4; k++) pon(new THREE.TorusGeometry(0.0172, 0.0028, 5, 12), metal, -0.08 + k * 0.04, 0, 0, 0, Math.PI / 2);
  pon(new THREE.CylinderGeometry(0.012, 0.024, 0.02, 8), oro, -0.112, 0, 0, 0, 0, Math.PI / 2); pon(new THREE.OctahedronGeometry(0.022, 0), gema, -0.135, 0, 0);
  g.add(hoja, halo); g.userData.quedan = [hoja, halo];
  return g;
}

// ------------------------------------------------------------
//  Posturas clave: [t 0..1, puño (x,y,z), hoja (hacia dónde), filo (hacia dónde corta)]
// ------------------------------------------------------------
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
function preparar(K) {
  return K.map(([t, p, d, f]) => {
    _x.set(...d).normalize(); _y.set(...f); _y.addScaledVector(_x, -_y.dot(_x)).normalize(); _z.crossVectors(_x, _y);
    return { t, p: new THREE.Vector3(...p), q: new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z)) };
  });
}
const suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3();
/** Deja en pos y quat dónde está la espada en el instante t (0..1). La clave 2 es "de paso": la hoja no se para ahí, traza una curva */
export function enClave(K, t, pos, quat) {
  if (K.length > 3 && t > K[1].t && t < K[3].t) {
    const [, a, b, c] = K, x = (t - a.t) / (c.t - a.t), m = (b.t - a.t) / (c.t - a.t), u = x + (suave(x) - x) * 0.6, i = u / m, j = (u - m) / (1 - m);
    _qa.copy(a.q).slerp(b.q, i); _qb.copy(b.q).slerp(c.q, j); quat.copy(_qa).slerp(_qb, u);
    _pa.copy(a.p).lerp(b.p, i); _pb.copy(b.p).lerp(c.p, j); pos.copy(_pa).lerp(_pb, u); return;
  }
  let k = 0; while (k < K.length - 2 && t > K[k + 1].t) k++;
  const a = K[k], b = K[k + 1], f = suave((t - a.t) / (b.t - a.t));
  pos.copy(a.p).lerp(b.p, f); quat.copy(a.q).slerp(b.q, f);
}
// En primera persona (x derecha, y arriba, -z hacia delante). A: de arriba a la derecha hacia abajo a la izquierda. B: al revés
const QUIETA = [[0.235, -0.27, -0.5], [-0.3, 0.86, -0.42], [-0.62, -0.1, -0.78]];
export const TUYA = [
  preparar([[0, ...QUIETA], [0.13, [0.33, 0.03, -0.42], [0.62, 0.74, 0.26], [-0.6, 0.2, -0.77]], [0.255, [0.13, -0.03, -0.56], [0.12, 0.42, -0.9], [-0.86, -0.5, -0.1]], [0.4, [-0.24, -0.23, -0.5], [-0.88, -0.2, -0.42], [-0.35, -0.7, 0.6]], [0.56, [-0.29, -0.31, -0.46], [-0.9, -0.38, -0.22], [-0.3, -0.7, 0.65]], [1, ...QUIETA]]),
  preparar([[0, ...QUIETA], [0.13, [-0.2, -0.08, -0.46], [-0.8, 0.6, 0.05], [0.5, -0.3, -0.8]], [0.255, [0.03, -0.1, -0.56], [-0.05, 0.36, -0.93], [0.97, -0.2, -0.1]], [0.4, [0.3, -0.17, -0.5], [0.9, 0.12, -0.42], [0.4, -0.35, 0.8]], [0.56, [0.34, -0.22, -0.46], [0.95, 0.02, -0.25], [0.3, -0.35, 0.85]], [1, ...QUIETA]]),
];
// Vista desde fuera, respecto al muñeco (x delante, y arriba, z su derecha), con las piernas ya flexionadas
export const GUARDIA = preparar([[0, [0.3, 1.06, 0.27], [0.5, 0.84, -0.18], [0.85, -0.5, -0.1]], [1, [0.3, 1.06, 0.27], [0.5, 0.84, -0.18], [0.85, -0.5, -0.1]]]);
export const SUYA = [
  preparar([[0, [0.3, 1.06, 0.27], [0.5, 0.84, -0.18], [0.85, -0.5, -0.1]], [0.13, [-0.08, 1.42, 0.38], [-0.62, 0.68, 0.38], [0.2, 0.7, -0.68]], [0.255, [0.56, 1.13, 0.12], [0.93, 0.18, 0.3], [0.2, -0.62, -0.76]], [0.4, [0.36, 0.78, -0.3], [0.42, -0.34, -0.84], [-0.7, -0.6, -0.4]], [0.6, [0.28, 0.74, -0.33], [0.2, -0.42, -0.88], [-0.75, -0.55, -0.35]], [1, [0.3, 1.06, 0.27], [0.5, 0.84, -0.18], [0.85, -0.5, -0.1]]]),
  preparar([[0, [0.3, 1.06, 0.27], [0.5, 0.84, -0.18], [0.85, -0.5, -0.1]], [0.13, [0.14, 1.2, -0.28], [-0.45, 0.42, -0.79], [0.75, 0.1, -0.65]], [0.255, [0.58, 1.08, -0.02], [0.93, 0.12, -0.3], [0.3, -0.2, 0.93]], [0.4, [0.3, 1.02, 0.42], [0.35, 0.06, 0.93], [-0.9, -0.2, 0.3]], [0.6, [0.2, 0.98, 0.46], [0.1, 0.02, 0.98], [-0.95, -0.2, 0.1]], [1, [0.3, 1.06, 0.27], [0.5, 0.84, -0.18], [0.85, -0.5, -0.1]]]),
];

// ------------------------------------------------------------
//  Estela: una cinta de luz entre la mitad de la hoja y la punta
// ------------------------------------------------------------
const TRAMOS = 26, DURA = 0.17;
export class Estela {
  constructor(padre, color) {
    this.c = new THREE.Color(color); this.lista = [];
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAMOS * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAMOS * 8), 4));
    const idx = []; for (let k = 0; k < TRAMOS - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    this.obj = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.obj.frustumCulled = false; this.obj.visible = false; this.obj.renderOrder = 5; padre.add(this.obj);
  }
  // pos y quat de la espada en el espacio de la cinta, en el instante t (s)
  apunta(pos, quat, t, esc = 1) { const u = _x.set(1, 0, 0).applyQuaternion(quat); this.lista.push({ t, a: pos.clone().addScaledVector(u, 0.42 * esc), b: pos.clone().addScaledVector(u, PUNTA * esc) }); if (this.lista.length > TRAMOS) this.lista.shift(); }
  pinta(t) {
    while (this.lista.length && t - this.lista[0].t > DURA) this.lista.shift();
    const L = this.lista; this.obj.visible = L.length > 1; if (!this.obj.visible) return;
    const P = this.geo.attributes.position, C = this.geo.attributes.color;
    L.forEach((q, k) => { const f = Math.max(0, 1 - (t - q.t) / DURA), s = f * f; P.setXYZ(k * 2, q.a.x, q.a.y, q.a.z); P.setXYZ(k * 2 + 1, q.b.x, q.b.y, q.b.z); const w = s * 0.55; C.setXYZW(k * 2, this.c.r, this.c.g, this.c.b, s * 0.16); C.setXYZW(k * 2 + 1, this.c.r + (1 - this.c.r) * w, this.c.g + (1 - this.c.g) * w, this.c.b + (1 - this.c.b) * w, Math.min(1, s * 1.25)); });
    P.needsUpdate = C.needsUpdate = true; this.geo.setDrawRange(0, (L.length - 1) * 6);
  }
  quitar() { this.obj.parent?.remove(this.obj); this.geo.dispose(); this.obj.material.dispose(); }
}
