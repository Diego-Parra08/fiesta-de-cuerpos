// ============================================================
//  pistas3d.js — Los circuitos de las carreras, en 3D visto desde
//  arriba (como un dron). La cámara mira recta hacia abajo, así el
//  suelo coincide EXACTO con el dibujo 2D de los vehículos, y los
//  edificios, palmeras y pinos se ven con altura y con su sombra.
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { ESCALA } from './compartido/fps.mjs';
import { PISTAS, VALLA, muestras, peligros, atajo, enAtajo, looping } from './compartido/pistas.mjs';
import { Obra, geoRoca, geoCopa, sombrasFijas, humo, azarDe, textura } from './obra3d.js';
import { cocheRoto } from './mapas3d.js';

const m = (px) => px / ESCALA, FOV = 42, FUERA = 1100;
const bola = new THREE.SphereGeometry(1, 12, 9), ico = new THREE.IcosahedronGeometry(1, 0), toro = new THREE.TorusGeometry(1, 0.14, 6, 18), rueda = new THREE.TorusGeometry(0.7, 0.34, 6, 14), disco = new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2);
const SUELO = {
  ciudad: { tipo: 'adoquin', color: 0xb9bcc6, tam: 3, asfalto: 0x7d808c, borde: [0xe63946, 0xffffff], linea: 0xffd23f, sol: [-0.45, 1, -0.4], luz: 0xfff1d6, cieloC: 0xdfe8ff, sueloC: 0x8a8a94 },
  playa: { tipo: 'tierra', color: 0xf6dda6, tam: 4, asfalto: 0x9a8f83, borde: [0xffffff, 0x3ec1ff], linea: 0xffffff, sol: [-0.5, 1, -0.3], luz: 0xfff0c4, cieloC: 0xe6f6ff, sueloC: 0xd0b27a },
  volcan: { tipo: 'volcan', color: 0xffd8cc, tam: 5, asfalto: 0x8a7c80, borde: [0xff7b2e, 0x2a2024], linea: 0xffb36b, sol: [-0.5, 0.8, -0.5], luz: 0xffb98a, cieloC: 0xffd9c4, sueloC: 0xff9a5a },
  selva: { tipo: 'hierba', color: 0xa8d08a, tam: 5, asfalto: 0xa08a70, borde: [0xf4b942, 0x3f7a3a], linea: 0xfff0c0, sol: [-0.5, 0.95, -0.35], luz: 0xfff4cc, cieloC: 0xe6ffe0, sueloC: 0x7a9a5a },
  desierto: { tipo: 'tierra', color: 0xf6cf8c, tam: 5, asfalto: 0xa88e74, borde: [0xd9572f, 0xfff0d0], linea: 0xffffff, sol: [-0.6, 0.8, -0.35], luz: 0xffe6b8, cieloC: 0xfff0d8, sueloC: 0xd8a868 },
  nieve: { tipo: 'nieve', color: 0xffffff, tam: 6, asfalto: 0x8b98a8, borde: [0xd0463c, 0xffffff], linea: 0xffffff, sol: [-0.6, 0.75, -0.35], luz: 0xfff4e0, cieloC: 0xcfe4ff, sueloC: 0xb4c6dd },
};

export function construirPista(E, id, ancho, locuras = true) {
  const at = locuras ? atajo(id) : null, lo = locuras ? looping(id) : null;
  const def = PISTAS[id], S = SUELO[id], L = muestras(id), az = azarDe(id.length * 733 + 5), O = new Obra(), A = new Obra(), W = m(def.ancho), H = m(def.alto);
  E.vivos = []; E.scene.fog = null; E.scene.background = new THREE.Color(S.color);
  E.camera.fov = FOV; E.camera.far = 200; E.camera.updateProjectionMatrix();
  // ---- terreno ----
  const F = m(FUERA) + 24, t = textura(S.tipo).clone(); t.needsUpdate = true; t.repeat.set((W + F * 2) / S.tam, (H + F * 2) / S.tam);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(W + F * 2, H + F * 2), new THREE.MeshLambertMaterial({ map: t, color: S.color })); suelo.rotation.x = -Math.PI / 2; suelo.position.set(W / 2, 0, H / 2); suelo.receiveShadow = true; E.mundo.add(suelo);
  manchas(E, id, W, H, az);
  const pel = peligros(id), trampas = [...pel.lava, ...pel.hielo, ...pel.agua];
  carretera(E, O, L, ancho, S, trampas);
  quitamiedos(E, O, L, ancho, id, at);
  if (at) caminoAtajo(E, O, at, L, ancho, S, id, az); if (lo) aro(E, O, lo, id);
  const c = { E, O, A, id, def, L, W, H, az, ancho, S,
    // ¿a cuánto está la carretera? (px, hasta el borde del asfalto)
    lejos: (x, y) => { let d = Infinity; for (let i = 0; i < L.length; i += 2) d = Math.min(d, (L[i].x - x) ** 2 + (L[i].y - y) ** 2); let v = Math.sqrt(d) - ancho / 2; if (at) for (const q of at.P) v = Math.min(v, Math.hypot(q.x - x, q.y - y) - at.r - 24); return v; },
    puestos: [], cabe(x, y, r) { if (this.puestos.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2] + r)) return false; this.puestos.push([x, y, r]); return true; } };
  for (const q of trampas) c.puestos.push([q.x, q.y, q.r * 1.2]);
  salida(c); gradas(c);
  ({ ciudad, playa, volcan, nieve, selva, desierto })[id](c);
  zonas(c, pel);
  O.terminar(E, { trozos: [W, H, 8, 6] }); A.terminar(E, { sombra: true, trozos: [W, H, 6, 4], adorno: 0.5 });
  sombrasFijas(E, W + 22, H + 22, new THREE.Vector3(...S.sol).normalize(), { color: S.luz, cieloC: S.cieloC, sueloC: S.sueloC, fuerza: 2.5, ambiente: id === 'volcan' ? 2.7 : 1.9 });
}

// coloca la cámara: (cx, cy) en px del mundo en el centro de la pantalla; altoVisible = px del mundo de arriba abajo
export function camaraPista(E, cx, cy, altoVisible) {
  const h = m(altoVisible) / 2 / Math.tan(FOV * Math.PI / 360);
  E.camera.position.set(m(cx), h, m(cy)); E.camera.up.set(0, 0, -1); E.camera.rotation.set(-Math.PI / 2, 0, 0);
}

// capa pintada encima del terreno: tonos, caminos de arena, sombras suaves…
function manchas(E, id, W, H, az) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 720; const c = cv.getContext('2d');
  const col = { ciudad: ['90,150,80', '60,66,80'], playa: ['255,240,200', '200,160,95'], volcan: ['255,110,40', '20,12,16'], selva: ['60,120,50', '190,220,110'], desierto: ['255,226,160', '196,130,70'], nieve: ['175,205,242', '255,255,255'] }[id];
  for (let k = 0; k < 150; k++) { const x = az() * 1024, y = az() * 720, r = 20 + az() * 90, g = c.createRadialGradient(x, y, 0, x, y, r), q = col[az() < 0.45 ? 0 : 1], a = (id === 'volcan' && q === col[0] ? 0.12 : 0.28) * (0.4 + az() * 0.6); g.addColorStop(0, `rgba(${q},${a})`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(W + 50, H + 50), new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(W / 2, 0.01, H / 2); o.receiveShadow = true; E.mundo.add(o);
}

// cinta que sigue la pista entre dos distancias al centro (px)
function cinta(L, a, b, y, paso, uvEsc, color = null, cada = null) {
  const pos = [], nor = [], uv = [], ix = [], col = [], c1 = new THREE.Color(), n = L.length; let s = 0;
  for (let k = 0; k <= n; k += paso) { const q = L[k % n]; for (const d of [a, b]) { pos.push(m(q.x + q.nx * d), y, m(q.y + q.ny * d)); nor.push(0, 1, 0); uv.push(d / uvEsc, s / uvEsc); if (color) { c1.set(cada ? color[Math.floor(k / cada) % color.length] : color[0]); col.push(c1.r, c1.g, c1.b); } } s += 24 * paso; }
  const f = pos.length / 6, lim = Math.max(Math.abs(a), Math.abs(b));
  // en las horquillas el borde de dentro se cruzaría consigo mismo: esos trozos no se dibujan
  const mal = (k) => { if (a * b < 0) return false; const q = L[(k * paso) % n], x = q.x + q.nx * (Math.abs(a) > Math.abs(b) ? a : b), y = q.y + q.ny * (Math.abs(a) > Math.abs(b) ? a : b); for (let i = 0; i < n; i += 2) if ((L[i].x - x) ** 2 + (L[i].y - y) ** 2 < (lim - 7) ** 2) return true; return false; };
  const malos = Array.from({ length: f }, (_, k) => mal(k));
  for (let k = 0; k < f - 1; k++) { if (malos[k] || malos[k + 1]) continue; const i = k * 2; if (b > a) ix.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); else ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
function carretera(E, O, L, ancho, S, trampas) {
  const id = Object.keys(SUELO).find((k) => SUELO[k] === S);
  const pon = (g, mat) => { const o = new THREE.Mesh(g, mat); o.receiveShadow = true; E.mundo.add(o); return o; }, R = ancho / 2, lados = THREE.DoubleSide;
  // arcén que se funde con el terreno, asfalto, y las marcas de las ruedas
  pon(cinta(L, -R - 46, R + 46, 0.02, 1, 160), new THREE.MeshLambertMaterial({ map: textura('tierra'), color: { ciudad: 0x9da1ab, playa: 0xf0d8a2, volcan: 0xb08a82, nieve: 0xe2ecf8, selva: 0x9a8a5a, desierto: 0xe8c080 }[id], side: lados }));
  pon(cinta(L, -R, R, 0.035, 1, 200), new THREE.MeshLambertMaterial({ map: textura('asfalto'), color: S.asfalto, side: lados }));
  for (const [d, w, a] of [[-R * 0.42, 26, 0.22], [-R * 0.2, 20, 0.16], [R * 0.24, 26, 0.2], [R * 0.46, 20, 0.15]]) pon(cinta(L, d - w / 2, d + w / 2, 0.04, 2, 200), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: a, side: lados, depthWrite: false }));
  // pianos de colores (con algo de altura) y línea blanca
  for (const s of [-1, 1]) { pon(cinta(L, s * (R - 9), s * (R - 3), 0.042, 1, 100), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: lados })); pon(cinta(L, s * R, s * (R + 15), 0.07, 1, 60, S.borde, 2), new THREE.MeshLambertMaterial({ vertexColors: true, side: lados })).castShadow = false; }
  // línea discontinua del centro
  const n = L.length; for (let k = 0; k < n; k += 4) { const q = L[k]; O.caja('liso', m(q.x), 0.036, m(q.y), 1.05, 0.012, 0.15, { ry: -q.ang, color: S.linea, ao: 0 }); }
  // vallas de neumáticos y flechas en las curvas cerradas
  for (let k = 0; k < n; k += 3) {
    const a = L[k], b = L[(k + 9) % n]; let g = b.ang - a.ang; while (g > Math.PI) g -= 6.2832; while (g < -Math.PI) g += 6.2832; if (Math.abs(g) < 0.42) continue;
    const s = g > 0 ? 1 : -1, x = a.x + a.nx * s * (R + 74), y = a.y + a.ny * s * (R + 74);      // por fuera de la curva
    if (L.some((q, i) => i % 3 === 0 && Math.abs(i - k) > 16 && Math.abs(i - k) < n - 16 && Math.hypot(q.x - x, q.y - y) < R + 50) || trampas.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + 70)) continue;
    for (let j = 0; j < 3; j++) for (let h = 1; h < 3; h++) O.malla('liso', rueda, m(x + Math.cos(a.ang) * (j - 1) * 25), 0.12 + h * 0.22, m(y + Math.sin(a.ang) * (j - 1) * 25), { sx: 0.3, sy: 0.3, sz: 0.34, rx: Math.PI / 2, color: h === 1 ? S.borde[0] : 0x24242c, ao: 0 });
    if (k % 6 === 0) { O.caja('liso', m(x + a.nx * s * 40), 0.5, m(y + a.ny * s * 40), 1.4, 0.7, 0.1, { ry: -a.ang, rx: 0, color: 0x1b1b2f, ao: 0 }); for (const q of [-0.35, 0.1]) O.caja('liso', m(x + a.nx * s * 34) + Math.cos(a.ang) * q, 0.68, m(y + a.ny * s * 34) + Math.sin(a.ang) * q, 0.24, 0.34, 0.06, { ry: -a.ang, color: 0xffd23f, ao: 0 }); }
  }
}
// quitamiedos a los dos lados de toda la pista: barrera con la cara de arriba ancha (se ve desde el dron),
// franja de color, postes y reflectantes. Está justo donde el servidor frena a los coches.
const BARRERA = {
  ciudad: { lado: 0x9aa4b2, arriba: 0xeef2f6, franja: [0xffd23f, 0x1b1b2f], poste: 0x5b6472, luz: 0xff4d4d },
  playa: { lado: 0xb5713c, arriba: 0xf3c98b, franja: [0x3ec1ff, 0xffffff], poste: 0x8a5528, luz: 0xffffff },
  volcan: { lado: 0x4a3f48, arriba: 0x8f8088, franja: [0xff7b2e, 0x2a2024], poste: 0x2a2226, luz: 0xffd23f },
  selva: { lado: 0x7a5230, arriba: 0xc99a5e, franja: [0xf4b942, 0x3f7a3a], poste: 0x5a3a20, luz: 0xffe27a },
  desierto: { lado: 0xb5622f, arriba: 0xf0d8a8, franja: [0xd9572f, 0xffffff], poste: 0x8a4a24, luz: 0xffffff },
  nieve: { lado: 0xa9bdd4, arriba: 0xffffff, franja: [0xe63946, 0xffffff], poste: 0x5b6b80, luz: 0xff4d4d },
};
function quitamiedos(E, O, L, ancho, id, at) {
  const B = BARRERA[id], n = L.length, R = ancho / 2 + VALLA, pos = [], nor = [], col = [], ix = [], c1 = new THREE.Color();
  for (const s of [-1, 1]) {
    // en las horquillas, por dentro, la barrera se cruzaría consigo misma: ahí se recorta
    const bien = L.map((q) => { const x = q.x + q.nx * s * R, y = q.y + q.ny * s * R; return !(at && enAtajo(at, x, y).d < at.r + 2) && !L.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < (R - 5) ** 2); });
    const perfil = [[0, 0, -1, 0], [0, 0.78, -1, 0], [0, 0.78, 0, 1], [6, 0.8, 0, 1], [6, 0.8, 0, 1], [17, 0.8, 0, 1], [17, 0.8, 0, 1], [23, 0.78, 0, 1], [23, 0.78, 1, 0], [23, 0, 1, 0]];
    const pon = (k, tono) => { const q = L[k % n], b = pos.length / 3; perfil.forEach(([d, y, h, v], j) => { const D = R + d; pos.push(m(q.x + q.nx * s * D), y, m(q.y + q.ny * s * D)); nor.push(q.nx * s * h, v, q.ny * s * h); c1.set(j < 2 || j > 7 ? B.lado : j === 4 || j === 5 ? B.franja[tono] : B.arriba); col.push(c1.r, c1.g, c1.b); }); return b; };
    for (let k = 0; k < n; k++) {
      if (!bien[k] || !bien[(k + 1) % n]) continue;
      const tono = Math.floor(k / 3) % 2, a = pon(k, tono), b = pon(k + 1, tono);
      for (let j = 0; j < perfil.length - 1; j += 2) ix.push(a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1);
      const q = L[k], X = m(q.x + q.nx * s * (R + 11.5)), Z = m(q.y + q.ny * s * (R + 11.5));
      if (k % 6 === 3) O.caja('metal', X, 0, Z, 0.22, 0.84, 0.66, { ry: -q.ang, color: B.poste, ao: 0 });
      if (k % 6 === 3) O.malla('liso:luz', bola, X, 0.86, Z, { sx: 0.1, sy: 0.07, sz: 0.1, color: B.luz });
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
  const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; E.mundo.add(o);
}
// arco de salida con cuadros, semáforo y parrilla pintada
function salida(c) {
  const { O, L, ancho, az } = c, q = L[0], X = (l, d) => [m(q.x) + Math.cos(q.ang) * l + q.nx * d, m(q.y) + Math.sin(q.ang) * l + q.ny * d], R = m(ancho) / 2, ry = -q.ang;
  const N = 14; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const [x, z] = X((k - 1) * 0.42, (i + 0.5) * R * 2 / N - R); O.caja('liso', x, 0.04, z, 0.42, 0.012, R * 2 / N, { ry, color: (i + k) % 2 ? 0xffffff : 0x15151c, ao: 0 }); }
  for (let k = 1; k < 6; k++) for (const s of [-0.5, 0, 0.5]) { const [x, z] = X(-k * 2.1 - (s ? 0 : 0.9), s * R * 1.2); O.caja('liso', x, 0.038, z, 0.1, 0.01, R * 0.42, { ry, color: 0xffffff, ao: 0 }); }
  for (const s of [-1, 1]) { const [x, z] = X(0, s * (R + 0.9)); O.caja('metal', x, 0, z, 0.5, 5.6, 0.5, { ry, color: 0xd6dde4 }); O.cil('liso', x, 0, z, 0.55, 0.65, 0.5, { seg: 14, color: 0xe63946 }); }
  const M = 16; for (let k = 0; k < M; k++) for (let j = 0; j < 2; j++) { const [x, z] = X((j - 0.5) * 0.55, (k + 0.5) * (R * 2 + 2.2) / M - R - 1.1); O.caja('liso', x, 5.2, z, 0.55, 0.5, (R * 2 + 2.2) / M, { ry, color: (k + j) % 2 ? 0xffffff : 0x15151c, ao: 0 }); }
  for (const d of [-0.9, 0, 0.9]) { const [x, z] = X(-0.45, d); O.malla('liso:luz', bola, x, 5.05, z, { sx: 0.22, sy: 0.22, sz: 0.22, color: d < 0 ? 0xff3b3b : d ? 0x4dff88 : 0xffd23f }); }
}
// gradas llenas de público que bota, pegadas a la recta de salida
function gradas(c) {
  const { O, L, ancho, az, E } = c, col = [0xff5a7a, 0xffd23f, 0x4cc9f0, 0x7ae582, 0xb388ff, 0xffffff, 0xff9f1c], gente = [];
  for (const s of [-1, 1]) for (const k0 of [8, L.length - 22]) {
    const q = L[k0 % L.length], x0 = q.x + q.nx * s * (ancho / 2 + 175), y0 = q.y + q.ny * s * (ancho / 2 + 175); if (c.lejos(x0, y0) < 120 || !c.cabe(x0, y0, 170)) continue;
    const ry = -q.ang, ca = Math.cos(q.ang), sa = Math.sin(q.ang);
    for (let f = 0; f < 5; f++) { const px = m(x0) + q.nx * s * (f * 0.75 - 1.4), pz = m(y0) + q.ny * s * (f * 0.75 - 1.4); O.caja('metal', px, 0, pz, 8.4, 0.35 + f * 0.42, 0.75, { ry, color: f % 2 ? 0x8a94a6 : 0xaab4c4 }); for (let j = 0; j < 17; j++) if (az() < 0.82) { const l = (j - 8) * 0.48; gente.push([px + ca * l, 0.35 + f * 0.42, pz + sa * l, col[az() * 7 | 0], az()]); } }
    for (const l of [-4, 4]) O.cil('metal', m(x0) + ca * l + q.nx * s * 1.9, 0, m(y0) + sa * l + q.ny * s * 1.9, 0.09, 0.09, 4, { seg: 8 }); for (let j = 0; j < 8; j++) O.caja('tela', m(x0) + ca * (j - 3.5) * 1.08 + q.nx * s * 1.55, 3.9, m(y0) + sa * (j - 3.5) * 1.08 + q.ny * s * 1.55, 1.08, 0.08, 1.7, { ry, color: j % 2 ? 0xffffff : 0xe63946, ao: 0 });
  }
  if (!gente.length) return;
  const g = new THREE.CylinderGeometry(0.13, 0.18, 0.5, 6), im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), gente.length), cab = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 0), new THREE.MeshLambertMaterial(), gente.length), M4 = new THREE.Matrix4(), cc = new THREE.Color();
  gente.forEach(([, , , k, f], i) => { im.setColorAt(i, cc.set(k)); cab.setColorAt(i, cc.set([0xf2c9a0, 0xc68a5e, 0x8a5a3a][f * 3 | 0])); }); E.mundo.add(im, cab); im.frustumCulled = cab.frustumCulled = false;
  E.vivos.push((t) => { gente.forEach(([x, y, z, , f], i) => { const s = Math.max(0, Math.sin(t * (5 + f * 4) + f * 20)) * 0.22; M4.makeTranslation(x, y + 0.28 + s, z); im.setMatrixAt(i, M4); M4.makeTranslation(x, y + 0.64 + s, z); cab.setMatrixAt(i, M4); }); im.instanceMatrix.needsUpdate = cab.instanceMatrix.needsUpdate = true; });
}
// charcos de lava, placas de hielo, agua y conos
function zonas(c, pel) {
  const { E, O, az } = c;
  const charco = (q, ry, color, op, mat) => { const g = new THREE.CircleGeometry(1, 30), P = g.attributes.position; for (let k = 1; k < P.count; k++) { const f = 0.9 + Math.sin(k * 1.3 + q.x) * 0.06 + Math.sin(k * 2.9) * 0.04; P.setXY(k, P.getX(k) * f, P.getY(k) * f); } const o = new THREE.Mesh(g, mat || new THREE.MeshLambertMaterial({ color, transparent: op < 1, opacity: op, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.scale.set(m(q.r), m(q.r) * ry, 1); o.position.set(m(q.x), 0.05, m(q.y)); o.receiveShadow = true; o.renderOrder = 1; E.mundo.add(o); return o; };
  for (const q of pel.lava) { charco({ ...q, r: q.r * 1.16 }, 1, 0x2a1412, 0.95); const o = charco(q, 1, 0, 1, new THREE.MeshBasicMaterial({ map: lavaTex(), color: 0xffffff })); o.position.y = 0.06; E.vivos.push((t) => { const s = 1 + Math.sin(t * 3 + q.x) * 0.03; o.scale.set(m(q.r) * s, m(q.r) * s, 1); }); for (let k = 0; k < 10; k++) { const a = k * 0.63 + az() * 0.3; O.malla('volcan', ico, m(q.x) + Math.cos(a) * m(q.r) * 1.1, 0.05, m(q.y) + Math.sin(a) * m(q.r) * 1.1, { sx: 0.3 + az() * 0.2, sy: 0.2, sz: 0.25, ry: az() * 6, color: 0x7a5a5c }); } }
  for (const q of pel.hielo) { charco(q, 0.75, c.id === 'desierto' ? 0xd9a050 : 0xbfe6ff, 0.8); const o = charco({ ...q, r: q.r * 0.8 }, 0.7, c.id === 'desierto' ? 0xf0c478 : 0xeaf8ff, 0.55); o.position.y = 0.055; for (let k = 0; k < 5; k++) O.caja('liso', m(q.x) + (az() - 0.5) * m(q.r), 0.05, m(q.y) + (az() - 0.5) * m(q.r) * 0.8, 0.8 + az(), 0.01, 0.04, { ry: az() * 3, color: 0xffffff, ao: 0 }); }
  for (const q of pel.agua) { charco({ ...q, r: q.r * 1.12 }, 0.72, 0xc9a86a, 0.8); const o = charco(q, 0.7, 0x4fc3ee, 0.9); o.position.y = 0.055; const b = charco({ ...q, r: q.r * 0.5 }, 0.6, 0xd8f4ff, 0.5); b.position.y = 0.06; E.vivos.push((t) => { const f = (t * 0.6 + q.x) % 1; b.scale.set(m(q.r) * f, m(q.r) * 0.7 * f, 1); b.material.opacity = 0.6 * (1 - f); }); }
  for (const q of pel.conos) { O.caja('liso', m(q.x), 0.03, m(q.y), 0.62, 0.06, 0.62, { color: 0xe8590c }); O.cil('liso', m(q.x), 0.08, m(q.y), 0.06, 0.24, 0.75, { seg: 12, color: 0xff7b2e, ao: 0 }); O.cil('liso', m(q.x), 0.36, m(q.y), 0.135, 0.175, 0.18, { seg: 12, color: 0xffffff, ao: 0 }); }
}
let _lava = null;
function lavaTex() { if (_lava) return _lava; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#fff2a0'); g.addColorStop(0.35, '#ffb02e'); g.addColorStop(0.75, '#ff5a1a'); g.addColorStop(1, '#b3260f'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); const az = azarDe(4); c.strokeStyle = 'rgba(120,20,5,0.5)'; for (let k = 0; k < 16; k++) { c.lineWidth = 1 + az() * 3; c.beginPath(); let x = az() * 128, y = az() * 128; c.moveTo(x, y); for (let q = 0; q < 5; q++) { x += (az() - 0.5) * 40; y += (az() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); } _lava = new THREE.CanvasTexture(cv); _lava.colorSpace = THREE.SRGBColorSpace; _lava.eterna = true; return _lava; }

// recorre una rejilla por todo el mapa (y un poco por fuera) y coloca cosas donde quepan
function porTodo(c, paso, r, margen, prob, fn) { const { def, az } = c; for (let x = -FUERA; x < def.ancho + FUERA; x += paso) for (let y = -FUERA; y < def.alto + FUERA; y += paso) { if (az() > prob) continue; const px = x + (az() - 0.5) * paso * 0.6, py = y + (az() - 0.5) * paso * 0.6; if (c.lejos(px, py) < r + margen || !c.cabe(px, py, r)) continue; fn(px, py, m(px), m(py)); } }

// ------------------------------------------------------------
//  El atajo (camino estrecho, con aviso pintado) y el looping
// ------------------------------------------------------------
function letrero(E, txt, x, y, ang, w, h, fondo, color) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const c = cv.getContext('2d'), H = cv.height; if (fondo) { c.fillStyle = fondo; c.beginPath(); c.roundRect(4, 4, 504, H - 8, 26); c.fill(); } c.fillStyle = color; c.font = `bold ${H * 0.58}px "Trebuchet MS", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 256, H * 0.54, 480); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); let g = -ang; while (g > Math.PI / 2) g -= Math.PI; while (g < -Math.PI / 2) g += Math.PI; o.position.set(m(x), 0.09, m(y)); o.rotation.y = g; o.renderOrder = 3; E.mundo.add(o); }
function banda(P, a, b, y, uv) { const pos = [], U = [], nor = [], ix = []; let s = 0; P.forEach((q, k) => { for (const d of [a, b]) { pos.push(m(q.x + q.nx * d), y, m(q.y + q.ny * d)); nor.push(0, 1, 0); U.push(d / uv, s / uv); } s += 24; if (k) { const i = k * 2; ix.push(i - 2, i, i - 1, i - 1, i, i + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); return g; }
function caminoAtajo(E, O, at, L, ancho, S, id, az) {
  const pon = (g, mat) => { const o = new THREE.Mesh(g, mat); o.receiveShadow = true; E.mundo.add(o); return o; }, P = at.P, r = at.r, dentro = (x, y, k = 0) => L.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < (ancho / 2 + k) ** 2);
  if (at.lava) { const o = pon(banda(P.slice(4, -4), -r - 120, r + 120, 0.024, 160), new THREE.MeshBasicMaterial({ map: lavaTex(), color: 0xffb070, side: THREE.DoubleSide })); o.material.map = o.material.map.clone(); o.material.map.wrapS = o.material.map.wrapT = THREE.RepeatWrapping; o.material.map.needsUpdate = true; E.vivos.push((t) => o.material.map.offset.set(Math.sin(t * 0.3) * 0.1, t * 0.05)); }
  pon(banda(P, -r - 14, r + 14, 0.03, 120), new THREE.MeshLambertMaterial({ map: textura(at.lava ? 'volcan' : 'tierra'), color: { ciudad: 0xc9a878, playa: 0xe0b878, volcan: 0xd0b0a8, nieve: 0xcfe0f2, selva: 0xb0885a, desierto: 0xd8a060 }[id], side: THREE.DoubleSide }));
  for (const d of [-r * 0.4, r * 0.4]) pon(banda(P, d - 11, d + 11, 0.036, 120), new THREE.MeshBasicMaterial({ color: 0x3a2412, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }));
  // borde: postes con cuerda (o piedras al rojo en el volcán)
  P.forEach((q, k) => { for (const s of [-1, 1]) { const x = q.x + q.nx * s * (r + 8), y = q.y + q.ny * s * (r + 8); if (dentro(x, y, VALLA + 14)) continue; if (at.lava) { if (k % 2) O.malla('roca', geoRoca(az, { irregular: 0.25, seg: 2 }), m(x), 0.1, m(y), { sx: 0.4, sy: 0.28, sz: 0.4, ry: az() * 6, color: 0x6a4a44 }); continue; } if (k % 3 === 0) { O.cil('madera', m(x), 0, m(y), 0.1, 0.12, 0.85, { seg: 8, color: 0xc98f5a }); O.malla('liso', bola, m(x), 0.9, m(y), { sx: 0.14, sy: 0.14, sz: 0.14, color: k % 2 ? 0xe63946 : 0xffffff }); } O.caja('tela', m(x), 0.62, m(y), 0.64, 0.12, 0.05, { ry: -q.ang, color: k % 2 ? 0xe63946 : 0xffffff, ao: 0 }); } });
  const e = P[Math.min(5, P.length - 1)], f = L[(at.A - 9 + L.length) % L.length], lado = Math.sign((P[8].x - f.x) * f.nx + (P[8].y - f.y) * f.ny) || 1; letrero(E, '⚠ ATAJO', f.x + f.nx * lado * ancho * 0.3, f.y + f.ny * lado * ancho * 0.3, f.ang, 4.4, 1.15, 'rgba(255,210,63,0.92)', '#1b1b2f'); const kk = P.findIndex((q) => !dentro(q.x, q.y, 30)), z = P[Math.max(0, kk)]; if (z) letrero(E, '⚠', z.x, z.y, z.ang, 1.5, 1.5, 'rgba(255,210,63,0.92)', '#1b1b2f'); void e;
}
function aro(E, O, lo, id) {
  const co = Math.cos(lo.ang), se = Math.sin(lo.ang), R = 2.9, A = m(lo.medio), n = 44, pos = [], col = [], ix = [], c1 = new THREE.Color(), pal = { ciudad: [0xffd23f, 0x2b2f3a], playa: [0x3ec1ff, 0xffffff], volcan: [0xff7b2e, 0x3a2a30], nieve: [0xe63946, 0xffffff], selva: [0xf4b942, 0x3f7a3a], desierto: [0xd9572f, 0xfff0d0] }[id];
  // la cinta del aro, a tiras (para que se vea el coche por dentro) y dos raíles
  const P = (k, l) => { const f = k / n, a = f * Math.PI * 2, al = m(lo.largo) * f + Math.sin(a) * R; return [m(lo.x) + co * al - se * l, R * (1 - Math.cos(a)) + 0.06, m(lo.y) + se * al + co * l]; };
  for (let k = 0; k < n; k++) { if (k % 2 && k > 5 && k < n - 6) continue; const i = pos.length / 3; c1.set(pal[Math.floor(k / 2) % 2]); for (const [q, l] of [[k, -A], [k, A], [k + 0.92, -A], [k + 0.92, A]]) { pos.push(...P(q, l)); col.push(c1.r, c1.g, c1.b); } ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x222222 })); o.castShadow = true; E.mundo.add(o);
  for (const l of [-A - 0.1, A + 0.1]) { const cu = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, k) => new THREE.Vector3(...P(k / 39 * n, l)))); const t = new THREE.Mesh(new THREE.TubeGeometry(cu, 90, 0.11, 7), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 })); t.castShadow = true; E.mundo.add(t); for (const f of [0.28, 0.5, 0.72]) { const q = P(f * n, l * 1.12); O.cil('metal', q[0], 0, q[2], 0.1, 0.16, q[1], { seg: 8, color: 0xc4cad4 }); } }
  letrero(E, Math.cos(lo.ang) >= 0 ? 'LOOPING »' : '« LOOPING', lo.x - co * 230, lo.y - se * 230, lo.ang, 4.6, 1.1, 'rgba(155,93,229,0.92)', '#ffffff'); for (let k = 0; k < 4; k++) letrero(E, Math.cos(lo.ang) >= 0 ? '»' : '«', lo.x - co * (150 - k * 38), lo.y - se * (150 - k * 38), lo.ang, 1.6, 1.3, null, '#ffd23f');
}

// ============================================================
//  SELVA
// ============================================================
function selva(c) {
  const { O, A, az, def } = c, copa = [0x4f9a48, 0x6fb850, 0x3f8a55, 0x8ac858];
  // templos escalonados con enredaderas
  porTodo(c, 620, 180, 50, 0.7, (px, py, x, z) => { const ry = az() * 1.5; for (let k = 0; k < 5; k++) O.caja('sillar', x, k * 0.85, z, 7.2 - k * 1.35, 0.85, 7.2 - k * 1.35, { ry, color: k % 2 ? 0xc7b891 : 0xd8caa4, tam: 1.6 }); O.caja('sillar', x, 4.25, z, 1.7, 1.3, 1.7, { ry, color: 0xb9ab86 }); O.caja('sillar', x, 5.5, z, 2.3, 0.3, 2.3, { ry, color: 0xd8caa4, ao: 0 }); O.malla('liso:luz', bola, x, 6.1, z, { sx: 0.34, sy: 0.34, sz: 0.34, color: 0x6dffc0 }); for (let k = 0; k < 16; k++) O.malla('hojas', geoCopa(az, 0), x + (az() - 0.5) * 7, 0.7 + az() * 2.6, z + (az() - 0.5) * 7, { sx: 0.6, sy: 0.3, sz: 0.6, color: copa[k % 4] }); });
  // charcas con nenúfares y flamencos
  porTodo(c, 520, 120, 40, 0.55, (px, py, x, z) => { for (const [k, col, y] of [[1.12, 0xb8a060, 0.02], [1, 0x3fa8b8, 0.03], [0.7, 0x5fc8d0, 0.035]]) { const g = new THREE.CircleGeometry(1, 26), P = g.attributes.position; for (let q = 1; q < P.count; q++) { const f = 0.9 + Math.sin(q * 0.9 + x) * 0.1; P.setXY(q, P.getX(q) * f, P.getY(q) * f); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); O.malla('liso', g, x, y, z, { sx: 3.4 * k, sz: 2.5 * k, color: col, ao: 0 }); } for (let k = 0; k < 7; k++) { const a = az() * 6.28, r = az() * 2, q = [x + Math.cos(a) * r, z + Math.sin(a) * r * 0.7]; O.cil('liso', q[0], 0.05, q[1], 0.34, 0.34, 0.03, { seg: 14, color: 0x57b04a, ao: 0 }); if (k % 2) O.malla('liso', bola, q[0], 0.14, q[1], { sx: 0.13, sy: 0.09, sz: 0.13, color: 0xff8fc7 }); } for (let k = 0; k < 2; k++) { const q = [x + 1.4 - k * 2.6, z + 0.9]; O.cil('liso', q[0], 0, q[1], 0.03, 0.03, 0.8, { seg: 5, color: 0xff9ab0 }); O.malla('liso', bola, q[0], 0.98, q[1], { sx: 0.34, sy: 0.24, sz: 0.2, color: 0xff7a9a }); O.cil('liso', q[0] + 0.24, 1.0, q[1], 0.04, 0.05, 0.55, { seg: 6, color: 0xff7a9a }); O.malla('liso', bola, q[0] + 0.28, 1.6, q[1], { sx: 0.13, sy: 0.1, sz: 0.1, color: 0xff8fac }); } });
  // árboles enormes, palmeras, helechos y setas
  porTodo(c, 150, 44, 30, 0.86, (px, py, x, z) => { const t = az();
    if (t < 0.6) { const s = 0.9 + az() * 0.6; O.cil('corteza', x, 0, z, 0.2 * s, 0.34 * s, 2.4 * s, { seg: 8, color: 0x8a6a48 }); for (let k = 0; k < 4; k++) O.malla('hojas', geoCopa(az, 1), x + (az() - 0.5) * 1.5 * s, (2.5 + az() * 0.9) * s, z + (az() - 0.5) * 1.5 * s, { sx: 1.35 * s, sy: 0.8 * s, sz: 1.35 * s, color: copa[az() * 4 | 0], variar: 0.2, az }); }
    else if (t < 0.82) for (let k = 0; k < 4; k++) { const a = az() * 6.28, r = az() * 0.9; O.malla('hojas', geoCopa(az, 0), x + Math.cos(a) * r, 0.4, z + Math.sin(a) * r, { sx: 0.7, sy: 0.5, sz: 0.7, color: copa[k] }); }
    else { for (let k = 0; k < 3; k++) { const q = [x + (az() - 0.5) * 1.4, z + (az() - 0.5) * 1.4], s = 0.5 + az() * 0.5; O.cil('liso', q[0], 0, q[1], 0.12 * s, 0.17 * s, 0.7 * s, { seg: 8, color: 0xfff0dc }); O.malla('liso', bola, q[0], 0.74 * s, q[1], { sx: 0.5 * s, sy: 0.3 * s, sz: 0.5 * s, color: [0xe63946, 0xff9f1c, 0x9b5de5][k] }); } } });
  for (let k = 0; k < 700; k++) { const px = -500 + az() * (def.ancho + 1000), py = -500 + az() * (def.alto + 1000); if (c.lejos(px, py) < 26) continue; A.malla('hojas', ico, m(px), 0.12, m(py), { sx: 0.12 + az() * 0.16, sy: 0.12 + az() * 0.14, sz: 0.12 + az() * 0.16, color: copa[k % 4], ao: 0 }); if (k % 5 === 0) A.malla('liso', bola, m(px), 0.3, m(py), { sx: 0.08, sy: 0.08, sz: 0.08, color: [0xff5a7a, 0xffd23f, 0xb388ff][k % 3], ao: 0 }); }
}

// ============================================================
//  DESIERTO
// ============================================================
function desierto(c) {
  const { O, A, az, def, E } = c;
  // pirámides y una esfinge… un oasis, tiendas y camellos
  porTodo(c, 640, 190, 46, 0.75, (px, py, x, z) => { const s = 5.2 + az() * 2.6, ry = az() * 0.8, n = 8; for (let k = 0; k < n; k++) O.caja('sillar', x, k * s * 0.085, z, s * 1.6 * (1 - k / n), s * 0.087, s * 1.6 * (1 - k / n), { ry, color: k % 2 ? 0xe8bf7a : 0xf2cf90, tam: 1.8 }); O.malla('chapa', new THREE.ConeGeometry(s * 0.17, s * 0.16, 4).rotateY(Math.PI / 4), x, s * 0.74, z, { ry, color: 0xffd23f }); });
  porTodo(c, 540, 125, 40, 0.5, (px, py, x, z) => { for (const [k, col, y] of [[1.3, 0x9ab85a, 0.02], [1, 0x4fc3ee, 0.03], [0.6, 0x9be4f6, 0.035]]) { const g = new THREE.CircleGeometry(1, 24), P = g.attributes.position; for (let q = 1; q < P.count; q++) { const f = 0.9 + Math.sin(q * 1.1 + x) * 0.09; P.setXY(q, P.getX(q) * f, P.getY(q) * f); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); O.malla('liso', g, x, y, z, { sx: 2.5 * k, sz: 2 * k, color: col, ao: 0 }); } for (let k = 0; k < 6; k++) { const a = k * 1.05 + az() * 0.4, X = x + Math.cos(a) * 3.1, Z = z + Math.sin(a) * 2.5, h = 2.8 + az(); O.cil('corteza', X, 0, Z, 0.12, 0.2, h, { seg: 7, color: 0xb08a5a }); for (let q = 0; q < 7; q++) { const b = q * 0.9 + az(); O.malla('hojas', bola, X + Math.cos(b) * 0.75, h + 0.02, Z + Math.sin(b) * 0.75, { sx: 0.85, sy: 0.07, sz: 0.2, ry: -b, rz: -0.25, orden: 'YXZ', color: q % 2 ? 0x6fae4a : 0x8ac05a }); } } });
  porTodo(c, 230, 62, 36, 0.62, (px, py, x, z) => { const t = az();
    if (t < 0.3) { const k = [0xe63946, 0x3a86c8, 0xf4b942, 0x9b5de5][az() * 4 | 0]; for (let q = 0; q < 8; q++) O.malla('tela:doble', new THREE.ConeGeometry(1.7, 1.5, 1, 1, true, q * Math.PI / 4, Math.PI / 4).toNonIndexed(), x, 1.55, z, { color: q % 2 ? 0xfff0d8 : k }); O.cil('tela', x, 0, z, 1.35, 1.35, 0.85, { seg: 16, color: 0xf6e2be }); O.malla('liso', bola, x, 2.35, z, { sx: 0.14, sy: 0.14, sz: 0.14, color: 0xffd23f }); }
    else if (t < 0.62) for (let k = 0; k < 2; k++) { const X = x + k * 1.2 - 0.4, Z = z + (az() - 0.5), h = 1.3 + az() * 0.8; O.cil('liso', X, 0, Z, 0.27, 0.3, h, { seg: 10, color: 0x5fa050 }); O.malla('liso', bola, X, h, Z, { sx: 0.27, sy: 0.25, sz: 0.27, color: 0x6fb05a }); for (const s of [-1, 1]) { O.cil('liso', X + s * 0.42, h * 0.45, Z, 0.14, 0.14, 0.5, { centro: true, rz: Math.PI / 2, seg: 8, color: 0x5fa050 }); O.cil('liso', X + s * 0.62, h * 0.45, Z, 0.14, 0.14, 0.6, { seg: 8, color: 0x6fb05a }); } O.malla('liso', bola, X, h + 0.24, Z, { sx: 0.12, sy: 0.1, sz: 0.12, color: 0xff5a8a }); }
    else if (t < 0.74) { const ry = az() * 6; const p = (a, b, y) => [x + Math.cos(ry) * a - Math.sin(ry) * b, y, z - Math.sin(ry) * a - Math.cos(ry) * b]; O.malla('tela', bola, ...p(0, 0, 1.25), { sx: 0.95, sy: 0.5, sz: 0.45, ry, color: 0xd9a55e }); for (const s of [-0.3, 0.35]) O.malla('tela', bola, ...p(s, 0, 1.72), { sx: 0.3, sy: 0.32, sz: 0.28, ry, color: 0xc9934c }); O.malla('tela', bola, ...p(1.05, 0, 1.7), { sx: 0.2, sy: 0.55, sz: 0.2, ry, color: 0xd9a55e }); O.malla('tela', bola, ...p(1.3, 0, 2.2), { sx: 0.34, sy: 0.2, sz: 0.2, ry, color: 0xe0b06a }); for (const [a, b] of [[0.55, 0.22], [0.55, -0.22], [-0.55, 0.22], [-0.55, -0.22]]) O.cil('tela', p(a, b, 0)[0], 0, p(a, b, 0)[2], 0.09, 0.08, 1.1, { seg: 7, color: 0xc9934c }); }
    else for (let k = 0; k < 4; k++) { const s = 0.35 + az() * 0.7; O.malla('roca', geoRoca(az, { irregular: 0.25, seg: 2, aplana: 0.6 }), x + (az() - 0.5) * 1.7, s * 0.4, z + (az() - 0.5) * 1.7, { sx: s * 1.6, sy: s, sz: s * 1.3, ry: az() * 6, color: 0xe0a868 }); } });
  // dunas suaves
  for (let k = 0; k < 90; k++) { const px = -700 + az() * (def.ancho + 1400), py = -600 + az() * (def.alto + 1200); if (c.lejos(px, py) < 95) continue; O.malla('tierra', bola, m(px), -0.25, m(py), { sx: 2 + az() * 3, sy: 0.55 + az() * 0.35, sz: 1.3 + az() * 1.6, ry: az() * 0.8 - 0.4, color: 0xf6d090, tam: 3 }); }
  // arena que vuela
  const n = 260, geo = new THREE.BufferGeometry(), Q = new Float32Array(n * 3), se = Array.from({ length: n }, () => [az(), az(), az()]); geo.setAttribute('position', new THREE.BufferAttribute(Q, 3)); const pt = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffe6b0, size: 0.13, transparent: true, opacity: 0.7, depthWrite: false })); pt.frustumCulled = false; E.mundo.add(pt); E.vivos.push((t) => { const cx = E.camera.position.x, cz = E.camera.position.z; for (let k = 0; k < n; k++) { const [a, b, f] = se[k]; Q[k * 3] = cx - 28 + (((a * 56 + t * (7 + f * 5) - cx) % 56) + 56) % 56; Q[k * 3 + 1] = 0.6 + f * 3; Q[k * 3 + 2] = cz - 17 + (((b * 34 + Math.sin(t * 2 + k) - cz) % 34) + 34) % 34; } geo.attributes.position.needsUpdate = true; }); void A;
}

// ============================================================
//  CIUDAD
// ============================================================
function ciudad(c) {
  const { O, A, az, E, L, ancho } = c, FACH = [0xe8b4a0, 0xc9d3e6, 0xf0dca8, 0xd49a8a, 0xa9c4c0, 0xe6e2dc, 0xb8a9d0];
  // edificios en manzanas
  porTodo(c, 215, 108, 56, 0.96, (px, py, x, z) => {
    const w = 3.6 + az() * 1.5, d = 3.6 + az() * 1.5, h = 3.4 + Math.pow(az(), 1.7) * 9.5, col = FACH[az() * FACH.length | 0], tipo = az();
    O.caja('hormigon', x, 0, z, w + 0.9, 0.12, d + 0.9, { color: 0xcfd2da, tam: 2 });
    O.caja(tipo < 0.4 ? 'ladrillo' : 'hormigon', x, 0.1, z, w, h, d, { color: col, tam: tipo < 0.4 ? 2 : 4 });
    // ventanas en las cuatro fachadas
    for (let y = 1; y < h - 0.6; y += 1.35) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = 3; for (let k = 0; k < n; k++) { const l = (k - 1) * (sx ? d : w) / n * 0.95; O.caja(az() < 0.28 ? 'liso:luz' : 'liso', x + (sx ? sx * (w / 2 + 0.01) : l), y, z + (sz ? sz * (d / 2 + 0.01) : l), sx ? 0.03 : 0.62, 0.8, sz ? 0.03 : 0.62, { color: az() < 0.28 ? 0xffe7a0 : 0x4a6a8a, ao: 0 }); } }
    // azotea: pretil, aire acondicionado, depósito, jardín, piscina o helipuerto
    for (const s of [-1, 1]) { O.caja('hormigon', x, h + 0.1, z + s * (d / 2 - 0.09), w, 0.35, 0.18, { color: 0xf4f1ea, ao: 0 }); O.caja('hormigon', x + s * (w / 2 - 0.09), h + 0.1, z, 0.18, 0.35, d, { color: 0xf4f1ea, ao: 0 }); }
    O.caja('tierra', x, h + 0.1, z, w - 0.3, 0.02, d - 0.3, { color: [0x8a8f9c, 0x9c8f86, 0x7f8a90][az() * 3 | 0], ao: 0 });
    const q = az(), y = h + 0.12; if (q < 0.3) for (let k = 0; k < 3; k++) { const ax = x + (az() - 0.5) * w * 0.55, bz = z + (az() - 0.5) * d * 0.55; O.caja('metal', ax, y, bz, 0.7, 0.5, 0.55, { color: 0xdfe5ea, ao: 0 }); O.cil('liso', ax, y + 0.5, bz, 0.2, 0.2, 0.03, { seg: 12, color: 0x30363f }); }
    else if (q < 0.45) { O.caja('liso', x, y, z, w * 0.62, 0.3, d * 0.45, { color: 0xffffff, ao: 0 }); O.caja('liso:luz', x, y + 0.24, z, w * 0.54, 0.08, d * 0.37, { color: 0x4fd0ff }); for (const s of [-1, 1]) O.caja('tela', x + s * w * 0.2, y, z + d * 0.33, 0.7, 0.16, 0.35, { color: 0xff8fa3, ao: 0 }); }
    else if (q < 0.62) { for (let k = 0; k < 5; k++) O.malla('hojas', geoCopa(az, 0), x + (az() - 0.5) * w * 0.7, y + 0.25, z + (az() - 0.5) * d * 0.7, { sx: 0.5, sy: 0.4, sz: 0.5, color: 0x7fb35c, variar: 0.3, az }); }
    else if (q < 0.74) { O.cil('liso', x, y, z, w * 0.36, w * 0.36, 0.05, { seg: 26, color: 0x3f4654 }); O.malla('liso', toro, x, y + 0.06, z, { sx: w * 0.3, sy: w * 0.3, sz: 0.2, rx: Math.PI / 2, color: 0xffd23f }); for (const s of [-1, 1]) O.caja('liso', x + s * 0.3, y + 0.05, z, 0.14, 0.02, 1.0, { color: 0xffffff, ao: 0 }); O.caja('liso', x, y + 0.05, z, 0.6, 0.02, 0.14, { color: 0xffffff, ao: 0 }); }
    else { O.cil('madera', x + 0.5, y + 0.5, z - 0.3, 0.55, 0.6, 1.0, { seg: 12, color: 0xc79a6a, ao: 0 }); O.cil('metal', x + 0.5, y + 1.5, z - 0.3, 0.03, 0.66, 0.4, { seg: 12, color: 0x8a5a4a, ao: 0 }); O.caja('hormigon', x - 0.8, y, z + 0.5, 1.1, 0.9, 1.1, { color: 0xe0dcd2, ao: 0 }); }
  });
  // coches aparcados, árboles y farolas a lo largo de la calle
  for (let k = 6; k < L.length; k += 5) for (const s of [-1, 1]) { const q = L[k], x = q.x + q.nx * s * (ancho / 2 + 66), y = q.y + q.ny * s * (ancho / 2 + 66); if (c.lejos(x, y) < 50 || !c.cabe(x, y, 26)) continue; const X = m(x), Z = m(y), t = az(); if (t < 0.45) { O.cil('corteza', X, 0, Z, 0.09, 0.13, 1.7, { seg: 7, color: 0xc49a78 }); O.cil('tierra', X, 0, Z, 0.5, 0.5, 0.06, { seg: 14, color: 0x8a6a4a }); for (let j = 0; j < 3; j++) O.malla('hojas', geoCopa(az, 1), X + (az() - 0.5) * 0.7, 1.9 + j * 0.35, Z + (az() - 0.5) * 0.7, { sx: 0.85, sy: 0.7, sz: 0.85, color: [0x8cc265, 0x7ab356, 0xa3cc6b][j], ao: 0 }); } else if (t < 0.72) { O.cil('metal', X, 0, Z, 0.05, 0.09, 4.4, { seg: 7, color: 0x5a606c }); O.caja('metal', X - q.nx * s * 0.7, 4.35, Z - q.ny * s * 0.7, 1.5, 0.09, 0.12, { ry: -Math.atan2(q.ny, q.nx), color: 0x5a606c, ao: 0 }); O.malla('liso:luz', bola, X - q.nx * s * 1.35, 4.3, Z - q.ny * s * 1.35, { sx: 0.26, sy: 0.1, sz: 0.26, color: 0xfff1b8 }); } }
  for (let k = 14; k < L.length; k += 11) { const s = az() < 0.5 ? 1 : -1, q = L[k], x = q.x + q.nx * s * (ancho / 2 + 88), y = q.y + q.ny * s * (ancho / 2 + 88); if (c.lejos(x, y) < 70 || !c.cabe(x, y, 52)) continue; cocheRoto({ O }, m(x), m(y), -q.ang, 3.9, 1.75, 1.35, k % 4, az, { color: [0xff5a5f, 0x3ec1ff, 0xffd23f, 0xffffff, 0x7ae582, 0x9b5de5][az() * 6 | 0], sano: true }); }
}

// ============================================================
//  PLAYA
// ============================================================
function playa(c) {
  const { E, O, A, az, W, H, def } = c;
  // el mar (abajo) con espuma que va y viene, barcas y motos de agua
  const zM = m(def.alto) + 0.4, cv = document.createElement('canvas'); cv.width = cv.height = 256; const q = cv.getContext('2d'); q.fillStyle = '#23a9d6'; q.fillRect(0, 0, 256, 256); const a2 = azarDe(9); for (let k = 0; k < 130; k++) { q.strokeStyle = a2() > 0.5 ? 'rgba(220,250,255,0.28)' : 'rgba(0,80,140,0.2)'; q.lineWidth = 1 + a2() * 3; const x = a2() * 256, y = a2() * 256; for (const dx of [0, 256, -256]) for (const dy of [0, 256, -256]) { q.beginPath(); q.arc(x + dx, y + dy, 8 + (k % 7) * 4, 0.4, 1.9); q.stroke(); } }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set((W + 100) / 6, 60 / 6);
  const orilla = (dz, col, op, mapa) => { const n = 90, g = new THREE.BufferGeometry(), P = [], U = [], N = [], ix = []; for (let k = 0; k <= n; k++) { const x = -50 + (W + 100) * k / n, z = zM + dz + Math.sin(k * 0.5) * 0.7 + Math.sin(k * 0.21) * 1.1; P.push(x, 0, z, x, 0, zM + 60); U.push(k / n, 1 - (z - zM) / 60, k / n, 0); N.push(0, 1, 0, 0, 1, 0); if (k < n) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col, transparent: op < 1, opacity: op, map: mapa || null, side: THREE.DoubleSide })); o.receiveShadow = true; E.mundo.add(o); return o; };
  orilla(-1.2, 0xc9a468, 0.75).position.y = 0.012; const e = orilla(-0.3, 0xffffff, 0.8); e.position.y = 0.02; const mar = orilla(0.35, 0xffffff, 1, t); mar.position.y = 0.03; const e2 = orilla(2.2, 0xffffff, 0.35); e2.scale.z = 1; e2.position.y = 0.034; e2.visible = false;
  E.vivos.push((s) => { e.position.z = Math.sin(s * 0.8) * 0.45 - 0.1; mar.position.z = Math.sin(s * 0.8 - 0.5) * 0.35 + 0.2; t.offset.set(Math.sin(s * 0.2) * 0.04, s * 0.02); });
  for (let k = 0; k < 9; k++) { const x = -10 + az() * (W + 20), z = zM + 6 + az() * 16, g = new THREE.Group(), B = new Obra(), col = [0xffffff, 0xff5a5f, 0xffd23f][k % 3]; B.malla('madera', geoCasco(), 0, 0, 0, { sx: 2.4, sy: 0.8, sz: 1.1, color: col }); B.caja('madera', 0, 0.5, 0, 0.5, 0.12, 1.6, { color: 0xd9a066, ao: 0 }); if (k % 3 === 0) { B.cil('madera', 0.2, 0.4, 0, 0.04, 0.05, 4.2, { seg: 6, ao: 0 }); B.malla('tela:doble', new THREE.CircleGeometry(1, 3), -0.9, 2.2, 0.0, { sx: 1.3, sy: 1.7, sz: 1, rx: -0.5, color: 0xffffff }); } B.terminar({ mundo: g }, { sombra: false }); g.position.set(x, 0.05, z); const ry = az() * 6; E.mundo.add(g); E.vivos.push((s) => { g.rotation.set(Math.sin(s + k) * 0.06, ry + Math.sin(s * 0.2 + k) * 0.2, Math.sin(s * 1.3 + k) * 0.05); g.position.x = x + Math.sin(s * 0.15 + k) * 2; }); }
  const enMar = (py) => py > def.alto - 90;
  const palmera = (x, z, s) => { let px = x, pz = z; const a = az() * 6.28, h = (3.6 + az() * 1.6) * s; for (let k = 0; k < 6; k++) { const f = k / 6; O.cil('corteza', x + Math.cos(a) * f * f * 0.9, f * h, z + Math.sin(a) * f * f * 0.9, 0.13 - f * 0.04, 0.17 - f * 0.05, h / 6 + 0.08, { seg: 8, color: 0xe0b98c, ao: 0, rz: -Math.cos(a) * f * 0.35, rx: Math.sin(a) * f * 0.35, orden: 'XYZ' }); } px = x + Math.cos(a) * 0.9; pz = z + Math.sin(a) * 0.9; for (let k = 0; k < 9; k++) O.malla('hojas:doble', geoPalma(), px, h + 0.05, pz, { sx: s * (1.5 + az() * 0.5), sy: s, sz: s * 1.1, ry: k * 0.698 + az() * 0.3, color: k % 2 ? 0x7fc25a : 0x5fa84c }); for (let k = 0; k < 3; k++) O.malla('madera', bola, px + Math.cos(k * 2.1) * 0.2, h - 0.12, pz + Math.sin(k * 2.1) * 0.2, { sx: 0.14, sy: 0.14, sz: 0.14, color: 0x9c6b42 }); };
  porTodo(c, 230, 62, 40, 0.8, (px, py, x, z) => {
    if (enMar(py)) return; const t = az();
    if (t < 0.38) { palmera(x, z, 0.9 + az() * 0.35); if (az() < 0.5) palmera(x + 1.1, z + 0.6, 0.75); }
    else if (t < 0.72) { // sombrilla, toallas y nevera
      const col = [[0xff5a5f, 0xffffff], [0x3ec1ff, 0xffffff], [0xffd23f, 0xff8c42], [0x7ae582, 0xffffff]][az() * 4 | 0]; O.cil('metal', x, 0, z, 0.04, 0.04, 2.1, { seg: 6 }); for (let k = 0; k < 8; k++) O.malla('tela:doble', geoGajo(), x, 2.15, z, { sx: 1.35, sy: 0.55, sz: 1.35, ry: k * Math.PI / 4, color: col[k % 2] }); O.malla('liso', bola, x, 2.2, z, { sx: 0.07, sy: 0.07, sz: 0.07 });
      for (const s of [-1, 1]) { const ry = az() * 0.5, cc = [0xff8fa3, 0x4cc9f0, 0xffd166, 0xb388ff][az() * 4 | 0]; O.caja('tela', x + s * 1.5, 0.01, z + 0.6, 0.85, 0.03, 1.8, { ry, color: cc, ao: 0 }); for (const f of [-0.6, 0, 0.6]) O.caja('tela', x + s * 1.5 + Math.sin(ry) * f, 0.015, z + 0.6 + Math.cos(ry) * f, 0.86, 0.03, 0.14, { ry, color: 0xffffff, ao: 0 }); } O.caja('liso', x + 0.5, 0, z - 0.6, 0.6, 0.4, 0.4, { color: 0x2f7fd0 }); O.caja('liso', x + 0.5, 0.4, z - 0.6, 0.62, 0.08, 0.42, { color: 0xffffff, ao: 0 });
      const bx = x - 0.9, bz = z - 0.7; for (let k = 0; k < 1; k++) O.malla('liso', bola, bx, 0.22, bz, { sx: 0.22, sy: 0.22, sz: 0.22, color: 0xff5a7a });
    } else if (t < 0.84) { // chiringuito
      for (const a of [-1, 1]) for (const b of [-1, 1]) O.cil('madera', x + a * 1.3, 0, z + b * 1.0, 0.08, 0.09, 2.4, { seg: 7, color: 0xd9a066 }); O.caja('madera', x, 0, z + 1.0, 2.7, 1.05, 0.25, { color: 0xc98f5a }); O.cil('paja', x, 2.35, z, 0.1, 2.3, 1.2, { seg: 9, color: 0xffe2a0, ao: 0 }); for (let k = 0; k < 4; k++) { O.cil('madera', x - 1 + k * 0.66, 0, z + 1.6, 0.18, 0.2, 0.6, { seg: 10, color: 0xe8b47a }); }
    } else { for (let k = 0; k < 4; k++) { const s = 0.35 + az() * 0.6; O.malla('roca', geoRoca(az, { irregular: 0.25, seg: 2, aplana: 0.6 }), x + (az() - 0.5) * 1.6, s * 0.5, z + (az() - 0.5) * 1.6, { sx: s * 1.7, sy: s, sz: s * 1.4, ry: az() * 6, color: 0xe6d6bc }); } O.malla('liso', geoEstrella(), x + 1.3, 0.05, z + 0.5, { sx: 0.3, sy: 0.3, sz: 0.3, ry: az() * 6, color: 0xff7f50 }); }
  });
  for (let k = 0; k < 500; k++) { const px = -600 + az() * (def.ancho + 1200), py = -600 + az() * (def.alto + 500); if (enMar(py) || c.lejos(px, py) < 30) continue; const s = 0.04 + az() * 0.08; A.malla('roca', ico, m(px), 0.02, m(py), { sx: s * 1.4, sy: s * 0.6, sz: s, ry: az() * 6, color: [0xffffff, 0xffd9c0, 0xd9b88a][az() * 3 | 0] }); }
}
let _palma, _gajo, _estrella, _casco;
const geoPalma = () => { if (_palma) return _palma; const P = [], N = [], ix = [], n = 7; for (let k = 0; k <= n; k++) { const f = k / n, w = Math.sin(Math.min(1, f * 1.15) * Math.PI) * 0.24 + 0.02, y = Math.sin(f * Math.PI * 0.62) * 0.42 - f * f * 0.62; for (const s of [-1, 0, 1]) { P.push(f, y - Math.abs(s) * 0.09, s * w); N.push(0, 1, s * 0.3); } } for (let k = 0; k < n; k++) for (const j of [0, 1]) { const a = k * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } _palma = new THREE.BufferGeometry(); _palma.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); _palma.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); _palma.setIndex(ix); return _palma; };
const geoGajo = () => (_gajo = _gajo || new THREE.ConeGeometry(1, 1, 2, 1, true, 0, Math.PI / 4));
const geoEstrella = () => { if (_estrella) return _estrella; const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.42 : 1, a = k * Math.PI / 5; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return (_estrella = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false }).rotateX(-Math.PI / 2)); };
const geoCasco = () => { if (_casco) return _casco; const s = new THREE.Shape(); s.moveTo(-1, -0.5); s.lineTo(0.2, -0.5); s.quadraticCurveTo(0.9, -0.4, 1.25, 0); s.quadraticCurveTo(0.9, 0.4, 0.2, 0.5); s.lineTo(-1, 0.5); s.closePath(); return (_casco = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 2 }).rotateX(-Math.PI / 2)); };

// ============================================================
//  VOLCÁN
// ============================================================
function volcan(c) {
  const { E, O, A, az, def } = c;
  // conos volcánicos con el cráter encendido (se ve desde arriba)
  porTodo(c, 520, 190, 50, 0.7, (px, py, x, z) => {
    const s = 0.75 + az() * 0.35, h = (6 + az() * 4) * s, R = 4.6 * s, pf = [[R, 0], [R * 0.72, h * 0.32], [R * 0.45, h * 0.72], [R * 0.33, h], [R * 0.25, h * 0.97], [R * 0.2, h * 0.8]].map(([a, b]) => new THREE.Vector2(a, b)), g = new THREE.LatheGeometry(pf, 22), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const a = Math.atan2(P.getZ(k), P.getX(k)), f = 1 + Math.sin(a * 5 + s * 9) * 0.07 + Math.sin(a * 9) * 0.04; P.setX(k, P.getX(k) * f); P.setZ(k, P.getZ(k) * f); } g.computeVertexNormals(); O.malla('volcan', g, x, 0, z, { tam: 4, color: 0xffd0c0 });
    O.malla('liso:luz', disco, x, h * 0.86, z, { sx: R * 0.25, sy: 1, sz: R * 0.25, color: 0xffb02e }); O.malla('liso:luz', disco, x, h * 0.87, z, { sx: R * 0.15, sy: 1, sz: R * 0.15, color: 0xfff2a0 });
    for (let k = 0; k < 3; k++) { let a = az() * 6.28, r = R * 0.33, y = h; for (let q = 0; q < 9; q++) { const f = q / 8, r2 = R * (0.33 + f * 0.75), y2 = Math.max(0.05, h * (1 - Math.pow(f, 0.72))); O.caja('liso:luz', x + Math.cos(a) * (r + r2) / 2 * 1.04, (y + y2) / 2, z + Math.sin(a) * (r + r2) / 2 * 1.04, 0.34, 0.16, Math.hypot(r2 - r, y2 - y) * 1.15 + 0.05, { ry: Math.PI / 2 - a, rx: Math.atan2(y - y2, Math.max(0.01, r2 - r)), color: q % 2 ? 0xff7a1a : 0xffa53a, ao: 0 }); r = r2; y = y2; a += (az() - 0.5) * 0.25; } }
    if (az() < 0.5) humo(E, x, h, z, 0.9, 0x5a4048, 7);
  });
  // ríos y lagos de lava entre las rocas
  porTodo(c, 420, 105, 46, 0.75, (px, py, x, z) => { const s = 1.7 + az() * 0.7; for (const [k, col, y] of [[1.18, 0x4a2a28, 0.03], [1, 0xff5a1a, 0.05], [0.78, 0xff9a2e, 0.055], [0.45, 0xffe07a, 0.06]]) { const g = new THREE.CircleGeometry(1, 18), P = g.attributes.position; for (let q = 1; q < P.count; q++) { const f = 0.82 + Math.sin(q * 1.7 + x) * 0.12 + Math.sin(q * 0.9 + z) * 0.1; P.setXY(q, P.getX(q) * f, P.getY(q) * f); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); O.malla(y > 0.04 ? 'liso:luz' : 'volcan', g, x, y, z, { sx: s * k * 1.3, sy: 1, sz: s * k, color: col }); } });
  porTodo(c, 150, 34, 34, 0.75, (px, py, x, z) => { const t = az(), s = 0.6 + az() * 0.9; if (t < 0.62) O.malla('volcan', geoRoca(az, { irregular: 0.35, seg: 2, aplana: 0.4 }), x, s * 0.7, z, { sx: s * 1.7, sy: s * 1.5, sz: s * 1.5, ry: az() * 6, tam: 2, color: 0xffcfc0 }); else if (t < 0.8) { O.cil('corteza', x, 0, z, 0.07, 0.17, 2.4 * s + 0.6, { seg: 6, color: 0x4a3432 }); for (let k = 0; k < 4; k++) O.cil('corteza', x + Math.cos(k * 1.7) * 0.35, 1.2 + k * 0.3, z + Math.sin(k * 1.7) * 0.35, 0.03, 0.06, 1.0, { seg: 5, rz: -Math.cos(k * 1.7) * 0.9, rx: Math.sin(k * 1.7) * 0.9, orden: 'XYZ', color: 0x4a3432, ao: 0 }); } else for (let k = 0; k < 5; k++) { const a = k * 1.25; O.malla('liso', ico, x + Math.cos(a) * 0.35, 0.5, z + Math.sin(a) * 0.35, { sx: 0.16, sy: 0.9 + az() * 0.7, sz: 0.16, rz: -Math.cos(a) * 0.4, rx: Math.sin(a) * 0.4, orden: 'XYZ', color: [0xff5a7a, 0xb04cff, 0xff8c42][k % 3] }); } });
  // ascuas flotando
  const n = 200, geo = new THREE.BufferGeometry(), Q = new Float32Array(n * 3), se = Array.from({ length: n }, () => [az() * m(def.ancho), az() * m(def.alto), az()]); geo.setAttribute('position', new THREE.BufferAttribute(Q, 3)); const pt = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffa040, size: 0.22, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); pt.frustumCulled = false; E.mundo.add(pt);
  E.vivos.push((t) => { for (let k = 0; k < n; k++) { const [x, z, f] = se[k], q = (t * 0.15 + f) % 1; Q[k * 3] = x + Math.sin(t + k) * 0.8 + q * 3; Q[k * 3 + 1] = q * 9; Q[k * 3 + 2] = z + Math.cos(t * 0.8 + k) * 0.8; } geo.attributes.position.needsUpdate = true; });
}

// ============================================================
//  NIEVE
// ============================================================
function nieve(c) {
  const { E, O, A, az, def } = c;
  // lago helado con patinadores… y cabañas con la chimenea encendida
  porTodo(c, 560, 170, 46, 0.55, (px, py, x, z) => { for (const [k, col, y] of [[1.1, 0xffffff, 0.02], [1, 0xa9d8f2, 0.03], [0.84, 0xcdebfa, 0.035]]) { const g = new THREE.CircleGeometry(1, 26), P = g.attributes.position; for (let q = 1; q < P.count; q++) { const f = 0.9 + Math.sin(q * 0.9 + x) * 0.1; P.setXY(q, P.getX(q) * f, P.getY(q) * f); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); O.malla('liso', g, x, y, z, { sx: 3.7 * k, sy: 1, sz: 2.8 * k, color: col }); } for (let k = 0; k < 7; k++) O.caja('liso', x + (az() - 0.5) * 4, 0.036, z + (az() - 0.5) * 3, 1 + az() * 1.4, 0.008, 0.04, { ry: az() * 3, color: 0xffffff, ao: 0 }); });
  porTodo(c, 480, 105, 50, 0.6, (px, py, x, z) => {
    const w = 3.4, d = 2.8, h = 2.1, ry = az() * 6.28, ca = Math.cos(ry), sa = Math.sin(ry), en = (a, b) => [x + a * ca + b * sa, z - a * sa + b * ca]; for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { let [a, b] = en(0, s * d / 2); O.cil('corteza', a, 0.15 + k * 0.3, b, 0.15, 0.15, w + 0.3, { centro: true, seg: 7, rz: Math.PI / 2, ry, orden: 'YXZ', color: 0xe0a878 }); [a, b] = en(s * w / 2, 0); O.cil('corteza', a, 0.3 + k * 0.3, b, 0.15, 0.15, d + 0.3, { centro: true, seg: 7, rx: Math.PI / 2, ry, orden: 'YXZ', color: 0xe0a878 }); }
    for (const s of [-1, 1]) { let [a, b] = en(0, s * d * 0.32); O.caja('madera', a, h + 0.42, b, w + 0.8, 0.1, d * 0.8, { ry, rx: s * 0.62, orden: 'YXZ', color: 0x9c6b42, ao: 0 }); O.caja('liso', a, h + 0.52, b, w + 0.86, 0.2, d * 0.82, { ry, rx: s * 0.62, orden: 'YXZ', color: 0xffffff, ao: 0 }); } const [a, b] = en(0.9, 0.5); O.caja('ladrillo', a, h, b, 0.55, 2.0, 0.55, { ry, color: 0xf0c0b0, ao: 0 }); O.caja('liso', a, h + 2.0, b, 0.65, 0.12, 0.65, { ry, color: 0xffffff, ao: 0 }); humo(E, a, h + 2.1, b, 0.4, 0xcfd6e0, 5); const [e, f] = en(-0.7, d / 2 + 0.17); O.caja('liso:luz', e, 0.8, f, 0.7, 0.7, 0.04, { ry, color: 0xffd98a, ao: 0 });
    for (let k = 0; k < 5; k++) { const [p, q] = en(-w / 2 - 0.7, -0.6 + k * 0.3); O.cil('corteza', p, 0.15 + (k % 2) * 0.25, q, 0.13, 0.13, 0.9, { centro: true, seg: 7, rz: Math.PI / 2, ry, orden: 'YXZ', color: 0xd09a6a }); }
  });
  const pino = (x, z, s) => { O.cil('corteza', x, 0, z, 0.1 * s, 0.16 * s, 0.9 * s, { seg: 7, color: 0xc49a78 }); for (let k = 0; k < 3; k++) { const r = (1.25 - k * 0.34) * s, y = (0.55 + k * 0.92) * s; O.cil('hojas', x, y, z, 0.02, r, 1.35 * s, { seg: 7, color: 0x5fa07a, ao: 0 }); O.cil('liso', x, y + 0.36 * s, z, 0.02, r * 0.76, 1.02 * s, { seg: 7, color: 0xf6fbff, ao: 0 }); } };
  porTodo(c, 165, 46, 36, 0.8, (px, py, x, z) => {
    const t = az(); if (t < 0.74) { pino(x, z, 0.85 + az() * 0.6); if (az() < 0.35) pino(x + 1.0, z + 0.5, 0.6); }
    else if (t < 0.85) { // muñeco de nieve
      for (const [y, r] of [[0.45, 0.5], [1.12, 0.36], [1.63, 0.25]]) O.malla('liso', bola, x, y, z, { sx: r, sy: r, sz: r, color: 0xffffff }); O.malla('liso', new THREE.ConeGeometry(0.05, 0.3, 7), x, 1.64, z + 0.36, { rx: Math.PI / 2, color: 0xff8c42 }); O.cil('liso', x, 1.82, z, 0.3, 0.3, 0.05, { seg: 14, color: 0x22222c, ao: 0 }); O.cil('liso', x, 1.86, z, 0.19, 0.19, 0.34, { seg: 14, color: 0x22222c, ao: 0 }); O.malla('tela', toro, x, 1.4, z, { sx: 0.24, sy: 0.24, sz: 0.5, rx: Math.PI / 2, color: 0xe63946 }); for (const s of [-1, 1]) O.cil('corteza', x + s * 0.55, 1.2, z, 0.02, 0.03, 0.7, { centro: true, seg: 5, rz: s * 1.1, color: 0x8a5a3a }); }
    else if (t < 0.92) { // iglú
      for (let k = 0; k < 5; k++) { const y = k * 0.3, r = Math.sqrt(Math.max(0.02, 1.5 * 1.5 - y * y)); O.cil('sillar', x, y, z, Math.sqrt(Math.max(0.02, 2.25 - (y + 0.3) ** 2)), r, 0.3, { seg: 16, tam: 1.2, color: 0xf2faff, ao: 0 }); } O.malla('liso', bola, x, 0, z, { sx: 1.46, sy: 1.5, sz: 1.46, color: 0xe6f4ff }); O.caja('sillar', x, 0, z + 1.6, 1.1, 0.9, 0.9, { tam: 1, color: 0xf2faff }); O.caja('liso', x, 0, z + 2.06, 0.6, 0.62, 0.03, { color: 0x24303c, ao: 0 }); }
    else for (let k = 0; k < 3; k++) { const s = 0.4 + az() * 0.6; O.malla('roca', geoRoca(az, { irregular: 0.28, seg: 2, aplana: 0.6 }), x + (az() - 0.5) * 1.3, s * 0.5, z + (az() - 0.5) * 1.3, { sx: s * 1.6, sy: s, sz: s * 1.3, ry: az() * 6, color: 0xb9c8da }); O.malla('liso', bola, x + (az() - 0.5), s * 0.9, z + (az() - 0.5), { sx: s * 0.6, sy: s * 0.2, sz: s * 0.5, color: 0xffffff }); }
  });
  // banderines de colores a lo largo de la pista
  for (let k = 10; k < c.L.length; k += 14) { const s = k % 28 ? 1 : -1, q = c.L[k], x = q.x + q.nx * s * (c.ancho / 2 + 42), y = q.y + q.ny * s * (c.ancho / 2 + 42); if (c.lejos(x, y) < 24 || !c.cabe(x, y, 14)) continue; O.cil('liso', m(x), 0, m(y), 0.04, 0.05, 2.0, { seg: 6, color: k % 28 ? 0xe63946 : 0x2f7fd0 }); O.caja('tela', m(x) + 0.32, 1.55, m(y), 0.6, 0.4, 0.03, { color: k % 28 ? 0xe63946 : 0x2f7fd0, ao: 0 }); }
  // nieve cayendo
  const n = 700, geo = new THREE.BufferGeometry(), Q = new Float32Array(n * 3), se = Array.from({ length: n }, () => [az(), az(), az(), 0.5 + az()]); geo.setAttribute('position', new THREE.BufferAttribute(Q, 3)); const pt = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false })); pt.frustumCulled = false; E.mundo.add(pt);
  E.vivos.push((t) => { const cx = E.camera.position.x, cz = E.camera.position.z; for (let k = 0; k < n; k++) { const [a, b, f, v] = se[k]; Q[k * 3] = cx - 28 + (((a * 56 + t * 1.6 * v - cx) % 56) + 56) % 56; Q[k * 3 + 1] = (1 - ((t * 0.16 * v + f) % 1)) * 16; Q[k * 3 + 2] = cz - 17 + (((b * 34 + Math.sin(t + k) * 0.4 - cz) % 34) + 34) % 34; } geo.attributes.position.needsUpdate = true; });
}
