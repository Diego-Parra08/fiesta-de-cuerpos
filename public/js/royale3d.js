// ============================================================
//  royale3d.js — Lo que hay por el mapa en el BATTLE ROYALE
// ------------------------------------------------------------
//    · cofres que se abren y objetos que saltan al suelo
//    · la zona (muro de energía que se va cerrando)
//    · granadas, humo, fuego, burbujas, trampas y explosiones
//    · meteoritos, la caja que cae del cielo, el gancho y las llamas
//      del propulsor, la gallina y el hielo
//  Lo que está lejos no se dibuja: así va fluido en el móvil.
// ============================================================
import * as M from './motor3d.js';
import * as O from './objetos3d.js';
import { OBJETOS, RAREZAS, salidaGranada, pasoGranada } from './compartido/royale.mjs';
import { alturaTerreno, sueloBan, rayoMapa } from './compartido/bandera.mjs';
import { sonido } from './audio.js';

const { THREE } = M, m = M.m, V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEJOS_COFRE = 1900, LEJOS_COSA = 1300;
let _tex = null;
function texturas() {
  if (_tex) return _tex; const lienzo = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.eterna = true; return t; };
  const bola = (paradas) => lienzo(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 1, 32, 32, 31); paradas.forEach(([a, col]) => g.addColorStop(a, col)); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const zona = lienzo(256, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(150,90,255,0)'); g.addColorStop(0.5, 'rgba(150,90,255,0.34)'); g.addColorStop(1, 'rgba(110,200,255,0.85)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3; for (let f = 0; f < 10; f++) for (let k = 0; k < 4; k++) { const x = k * 64 + (f % 2 ? 32 : 0), y = f * 56, r = 32; c.globalAlpha = f / 10; c.beginPath(); for (let q = 0; q <= 6; q++) { const a = q * Math.PI / 3 + Math.PI / 6; c[q ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); } });
  zona.wrapS = THREE.RepeatWrapping;
  _tex = { zona, humo: bola([[0, 'rgba(255,255,255,0.9)'], [0.55, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]), fuego: bola([[0, 'rgba(255,250,210,1)'], [0.35, 'rgba(255,190,60,0.95)'], [0.7, 'rgba(255,80,10,0.5)'], [1, 'rgba(200,20,0,0)']]), luz: bola([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']]) }; return _tex;
}
export { texturas };
export const sprite = (map, color, mas = {}) => new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, ...mas }));

export function iniciar(vista) {
  const B = vista.ban, I = vista.init, E = B.E, T = texturas();
  B.R = { cofres: new Map(), cosas: new Map(), granadas: new Map(), areas: new Map(), trampas: new Map(), fx: [], saltos: [], ganchos: new Map(), gallinas: new Map(), hielos: new Map(), caja: null, t: 0 };
  I.cofres.forEach((c, k) => ponerCofre(vista, k, c));
  if (I.zona) { const g = new THREE.CylinderGeometry(1, 1, 1, 110, 1, true), o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: T.zona.clone(), transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); o.material.map.needsUpdate = true; o.renderOrder = 5; o.frustumCulled = false; E.mundo.add(o); B.R.zona = o; }
  // geometrías que se repiten (el brillo de las rarezas)
  B.R.brillo = RAREZAS.map((q) => ({ disco: new THREE.MeshBasicMaterial({ map: T.luz, color: q.color, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), rayo: new THREE.MeshBasicMaterial({ color: q.color, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }) }));
  B.R.gDisco = new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2); B.R.gRayo = new THREE.CylinderGeometry(0.02, 0.2, 1, 10, 1, true).translate(0, 0.5, 0);
  // la curva de la granada
  B.R.curva = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 60 }, () => V(0, 0, 0))), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); B.R.curva.frustumCulled = false; B.R.curva.visible = false; E.mundo.add(B.R.curva);
  B.R.diana = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); B.R.diana.visible = false; E.mundo.add(B.R.diana);
}

function ponerCofre(vista, id, c) {
  const B = vista.ban, g = O.modeloCofre(c.c); g.position.set(m(c.x), m(c.z || 0), m(c.y)); g.rotation.y = -(c.r || 0); B.E.mundo.add(g); const q = { ...c, id, g, abierto: false, k: 0 };
  if (c.c === 1 || c.c === 2) { const r = new THREE.Mesh(B.R.gRayo || new THREE.CylinderGeometry(0.02, 0.2, 1, 10, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: c.c === 1 ? 0xffc23f : 0x4cc9f0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); r.scale.set(c.c === 2 ? 4 : 2, c.c === 2 ? 26 : 3.2, c.c === 2 ? 4 : 2); g.add(r); q.rayo = r; }
  B.R.cofres.set(id, q); return q;
}

// ============================================================
//  ¿Se ve desde la cámara? Lo que está detrás de una pared o de una cuesta no se dibuja.
//  Se mira a varios puntos (a los lados también, para que nadie aparezca de golpe por una
//  esquina) y cada cierto tiempo: seguido si está tapado, de vez en cuando si se ve.
// ============================================================
const _di = { x: 0, y: 0, z: 0 };
function libre(mapa, ox, oy, oz, x, y, z) { const dx = x - ox, dy = y - oy, dz = z - oz, L = Math.hypot(dx, dy, dz) || 1; if (L < 60) return true; _di.x = dx / L; _di.y = dy / L; _di.z = dz / L; return rayoMapa(mapa, ox, oy, oz, _di, L) >= L - 14; }
function seVe(vista, q, x, y, z, alto, lado, ahora) {
  if (ahora < (q.tv || 0)) return q.ve; const c = vista.ban.E.camera.position, ox = c.x * 40, oy = c.z * 40, oz = c.y * 40, mapa = vista.init.mapa, dx = x - ox, dy = y - oy, D = Math.hypot(dx, dy) || 1, lx = -dy / D * lado, ly = dx / D * lado;
  q.ve = D < 120 || libre(mapa, ox, oy, oz, x, y, z + alto) || libre(mapa, ox, oy, oz, x + lx, y + ly, z + alto * 0.7) || libre(mapa, ox, oy, oz, x - lx, y - ly, z + alto * 0.7) || (lado > 30 && (libre(mapa, ox, oy, oz, x, y, z + 14) || libre(mapa, ox, oy, oz, x + lx * 0.5, y + ly * 0.5, z + alto + 12) || libre(mapa, ox, oy, oz, x - lx * 0.5, y - ly * 0.5, z + alto + 12)));
  q.tv = ahora + (q.ve ? 0.35 : lado > 30 ? 0.05 : 0.1) * (0.8 + Math.random() * 0.4); return q.ve;
}
// para los personajes (lo llama combate3d.js): true = está tapado del todo
export function tapado(vista, u, p, t) { return !seVe(vista, (u.vis = u.vis || {}), p.x, p.y, p.z || 0, 66, 46, t); }

// ============================================================
//  Cada imagen: poner cada cosa en su sitio según la última foto
// ============================================================
export function actualizar(vista, f, yoD, yo, dt, t) {
  const B = vista.ban, R = B.R, E = B.E, I = vista.init, cam = E.camera.position, cx = cam.x * 40, cy = cam.z * 40; R.t += dt; const T = texturas();
  // ---------- cofres ----------
  if (R.fotoCofres !== f) {
    R.fotoCofres = f; for (let k = 0; k < f.cf.length; k++) { const c = R.cofres.get(k); if (c) c.abierto = f.cf[k] === '1'; } const hay = new Set();
    for (const [id, x, y, z, c, ab, r, eq] of f.cx) { hay.add(id); let q = R.cofres.get(id); if (!q) { q = ponerCofre(vista, id, { x, y, z, c, r }); q.dinamico = true; q.eq = eq; if (c === 3 && yoD && eq === yoD.eq) { const s = M.cartelito('💣 cofre bomba', '#ff8080', 1.5); s.position.y = 1.15; q.g.add(s); } } q.abierto = !!ab; }
    for (const [id, q] of R.cofres) if (q.dinamico && !hay.has(id)) { E.mundo.remove(q.g); R.cofres.delete(id); }
  }
  for (const q of R.cofres.values()) { q.g.visible = Math.hypot(q.x - cx, q.y - cy) < (q.c === 2 ? 1e9 : LEJOS_COFRE) && (q.c === 2 || seVe(vista, q, q.x, q.y, q.z || 0, 30, 20, t)); if (!q.g.visible) continue; const quiere = q.abierto ? 1 : 0; if (q.k !== quiere) { q.k += Math.sign(quiere - q.k) * Math.min(Math.abs(quiere - q.k), dt * 3.6); const e = 1 - (1 - q.k) ** 3; q.g.userData.tapa.rotation.z = e * 1.95 + Math.sin(q.k * Math.PI) * 0.12; } if (q.rayo) { q.rayo.visible = !q.abierto; q.rayo.material.opacity = 0.16 + Math.sin(t * 3 + q.x) * 0.06; } }

  // ---------- cosas del suelo ----------
  if (R.fotoCosas !== f) {
    R.fotoCosas = f; const hay = new Set(); const primera = !R.yaHubo; R.yaHubo = true;
    for (const [id, x, y, z, tipo, rz, n] of f.bo) { hay.add(id); let q = R.cosas.get(id); if (!q) { q = { id, x, y, z, tipo, n, g: null, k: 1, rz: rz >= 0 ? rz : tipo === 'mun' ? 0 : OBJETOS[tipo].rz, arma: rz >= 0 }; if (!primera) { const s = R.saltos.find((o) => R.t - o.t < 1.2 && Math.hypot(o.x - x, o.y - y) < 210); if (s) { q.de = s; q.k = 0; } } R.cosas.set(id, q); } q.n = n; }
    for (const [id, q] of R.cosas) if (!hay.has(id)) { if (q.g) { E.mundo.remove(q.g); } R.cosas.delete(id); }
    R.saltos = R.saltos.filter((o) => R.t - o.t < 1.5);
  }
  for (const q of R.cosas.values()) {
    const d = Math.hypot(q.x - cx, q.y - cy), ver = d < LEJOS_COSA && (q.k < 1 || seVe(vista, q, q.x, q.y, q.z || 0, 24, 8, t)); if (!ver) { if (q.g) q.g.visible = false; continue; }
    if (!q.g) { q.g = new THREE.Group(); const o = O.modeloSuelo(q.tipo, q.arma, q.arma ? B.tono(yoD ? yoD.eq : 'azul') : ''); o.scale.setScalar(q.arma ? 0.95 : q.tipo === 'mun' ? 1.15 : 1.75); q.o = o; const di = new THREE.Mesh(R.gDisco, R.brillo[q.rz].disco), ra = new THREE.Mesh(R.gRayo, R.brillo[q.rz].rayo); di.position.y = 0.05; ra.scale.y = 0.7 + q.rz * 0.55; q.g.add(o, di, ra); E.mundo.add(q.g); }
    q.g.visible = true; q.k = Math.min(1, q.k + dt * 2.1); const e = q.k, s = q.de; if (s && e < 1) q.g.position.set(m(s.x + (q.x - s.x) * e), m((s.z || 0) + ((q.z || 0) - (s.z || 0)) * e) + Math.sin(e * Math.PI) * 1.25 + (1 - e) * 0.4, m(s.y + (q.y - s.y) * e)); else q.g.position.set(m(q.x), m(q.z || 0), m(q.y));
    q.o.position.y = 0.42 + Math.sin(t * 2.2 + q.id) * 0.05; q.o.rotation.y = t * 1.1 + q.id;
  }

  // ---------- granadas en el aire ----------
  { const hay = new Set(); for (const [id, tipo, x, y, z] of f.gr) { hay.add(id); let g = R.granadas.get(id); if (!g) { g = O.modeloObjeto(tipo); g.scale.setScalar(1.5); g.position.set(m(x), m(z), m(y)); E.mundo.add(g); R.granadas.set(id, g); g.userData.est = 0; } const p = V(m(x), m(z) + 0.1, m(y)), v = p.clone().sub(g.position); g.position.addScaledVector(v, Math.min(1, dt * 18)); g.rotation.x += v.length() * 2.4; g.rotation.z += v.length() * 1.7; if ((tipo === 'molotov' || tipo === 'granada') && (g.userData.est += dt) > 0.05 && v.length() > 0.05) { g.userData.est = 0; soplo(vista, g.position, tipo === 'molotov' ? 0xffa62b : 0xdddddd, 0.16, 0.35, tipo === 'molotov'); } } for (const [id, g] of R.granadas) if (!hay.has(id)) { E.mundo.remove(g); R.granadas.delete(id); } }

  // ---------- humo, fuego y burbujas ----------
  { const hay = new Set(); R.enHumo = 0;
    for (const [id, tipo, x, y, z, r, queda] of f.ar) {
      hay.add(id); let a = R.areas.get(id); if (!a) { a = crearArea(E, T, tipo, x, y, z, r, I.mapa); R.areas.set(id, a); } a.t += dt; const nace = Math.min(1, a.t / (tipo === 'humo' ? 0.9 : 0.35)), fin = Math.min(1, queda / (tipo === 'humo' ? 2 : 0.6)), q = nace * fin;
      if (tipo === 'humo') { a.l.forEach((s, k) => { const w = t * 0.25 + k * 1.7; s.position.set(a.b[k][0] * nace + Math.sin(w) * 0.25, a.b[k][1] * nace + Math.sin(w * 1.3) * 0.12, a.b[k][2] * nace + Math.cos(w) * 0.25); s.scale.setScalar(a.b[k][3] * (0.4 + 0.6 * nace)); s.material.opacity = 0.9 * fin; }); const d = Math.hypot(x - cx, y - cy, z - cam.y * 40); R.enHumo = Math.max(R.enHumo, Math.max(0, 1 - Math.max(0, d - r * 0.45) / (r * 0.55)) * q); }
      else if (tipo === 'molotov') { a.l.forEach((s, k) => { const e = (t * 1.7 + k * 0.37) % 1, b = a.b[k]; s.position.set(b[0] * nace, b[1] + e * 0.95, b[2] * nace); s.scale.set((1 - e) * b[3] + 0.15, (1 - e) * b[3] * 1.5 + 0.2, 1); s.material.opacity = Math.min(1, (1 - e) * 1.7) * fin; }); a.disco.material.opacity = 0.7 * q; }
      else { a.g.scale.setScalar(0.2 + 0.8 * (1 - (1 - nace) ** 3)); a.l[0].material.opacity = (0.2 + Math.sin(t * 4) * 0.03) * fin; a.l[1].material.opacity = 0.34 * fin; a.l[1].rotation.y = t * 0.3; }
    }
    for (const [id, a] of R.areas) if (!hay.has(id)) { E.mundo.remove(a.g); R.areas.delete(id); } }

  // ---------- trampas ----------
  { const hay = new Set(); for (const [id, tipo, x, y, z, eq] of f.tr) { hay.add(id); let g = R.trampas.get(id); if (!g) { g = O.modeloTrampa(tipo); const mia = yoD && eq === yoD.eq; g.position.set(m(x), m(z || 0), m(y)); if (tipo !== 'muelle' && !mia) g.scale.setScalar(0.8); if (mia && tipo !== 'muelle') { const a = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: B.color(eq), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); a.position.y = 0.03; g.add(a); } E.mundo.add(g); R.trampas.set(id, g); g.userData.x = x; g.userData.y = y; } g.visible = Math.hypot(x - cx, y - cy) < 1100; if (g.userData.bota > 0) { g.userData.bota -= dt; g.scale.y = 1 + Math.sin(g.userData.bota * 40) * g.userData.bota * 4; } else g.scale.y = g.scale.x; } for (const [id, g] of R.trampas) if (!hay.has(id)) { E.mundo.remove(g); R.trampas.delete(id); } }

  // ---------- la caja que cae del cielo ----------
  if (f.ca) { if (!R.caja) { R.caja = O.modeloCajaCielo(); const r = new THREE.Mesh(R.gRayo, new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); r.scale.set(5, 70, 5); R.cajaRayo = r; E.mundo.add(R.caja, r); R.cajaT = f.ca[4]; } R.cajaT = Math.max(0, R.cajaT - dt); if (Math.abs(R.cajaT - f.ca[4]) > 0.3) R.cajaT = f.ca[4]; R.caja.position.set(m(f.ca[1]) + Math.sin(t * 0.9) * R.cajaT * 0.12, m(f.ca[3]) + R.cajaT * 5.5, m(f.ca[2])); R.caja.rotation.set(Math.sin(t * 1.3) * 0.1, t * 0.2, Math.cos(t * 1.1) * 0.1); R.cajaRayo.position.set(m(f.ca[1]), m(f.ca[3]), m(f.ca[2])); } else if (R.caja) { E.mundo.remove(R.caja, R.cajaRayo); R.caja = null; }

  // ---------- la zona ----------
  if (R.zona && B.zona) { const z = B.zona, r = Math.max(0.3, m(z.r)), alto = 58; R.zona.position.set(m(z.x), alto / 2 - 4, m(z.y)); R.zona.scale.set(r, alto, r); const mp = R.zona.material.map; mp.repeat.x = Math.max(2, Math.round(r * 6.283 / 9)); mp.offset.x = t * 0.015; R.zona.material.opacity = 0.75 + Math.sin(t * 2) * 0.1; R.zona.visible = m(z.r) < 78; }

  // ---------- ganchos (la cuerda va de la mano al punto) ----------
  { const hay = new Set(); for (const q of f.j) { const g = q.id === vista.miId ? (vista.pred && vista.pred.gan ? [vista.pred.gan.x, vista.pred.gan.y, vista.pred.gan.z] : null) : q.gn; if (!g || q.m) continue; hay.add(q.id); let l = R.ganchos.get(q.id); if (!l) { l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), new THREE.MeshLambertMaterial({ color: 0x2f3642 })); l.frustumCulled = false; E.mundo.add(l); R.ganchos.set(q.id, l); } const mo = B.modelos.get(q.id), a = q.id === vista.miId ? V(0.2, -0.25, -0.5).applyMatrix4(E.camera.matrixWorld) : mo ? mo.position.clone().add(V(0, 1.2, 0)) : V(m(q.x), m(q.z) + 1.2, m(q.y)), b = V(m(g[0]), m(g[2]), m(g[1])), d = b.clone().sub(a), L = d.length() || 1; l.position.copy(a).addScaledVector(d, 0.5); l.scale.set(1, L, 1); l.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)); } for (const [id, l] of R.ganchos) if (!hay.has(id)) { E.mundo.remove(l); R.ganchos.delete(id); } }

  // ---------- la curva al lanzar una granada ----------
  { const carga = B.cargaG || 0, ver = !!(yo && yoD && !yoD.m && carga > 0 && OBJETOS[yoD.ar] && OBJETOS[yoD.ar].g === 'granada'); R.curva.visible = R.diana.visible = ver; if (ver) { const v = salidaGranada(B.mira.giro, B.mira.incl, carga), g = { x: yo.x + Math.cos(B.mira.giro) * 26, y: yo.y + Math.sin(B.mira.giro) * 26, z: (yo.z || 0) + 58, vx: v.vx, vy: v.vy, vz: v.vz }, P = R.curva.geometry.attributes.position; let n = 0, para = false; const a0 = B.mira.giro; for (; n < 60; n++) { const k = Math.max(0, 1 - n / 9) * 0.22; P.setXYZ(n, m(g.x) - Math.sin(a0) * k, m(g.z) - k, m(g.y) + Math.cos(a0) * k); if (para) continue; for (let q = 0; q < 2 && !para; q++) para = pasoGranada(g, I.mapa, 1 / 45); } P.needsUpdate = true; R.diana.position.set(m(g.x), m(g.z) + 0.06, m(g.y)); } }

  // ---------- efectos que duran un rato ----------
  pasoFx(vista, dt);
}

function crearArea(E, T, tipo, x, y, z, r, mapa) {
  const g = new THREE.Group(), l = [], b = [], R = m(r); g.position.set(m(x), m(z), m(y)); E.mundo.add(g);
  if (tipo === 'humo') for (let k = 0; k < 15; k++) { const a = k * 2.4, d = Math.sqrt((k + 0.5) / 15) * R * 0.72; b.push([Math.cos(a) * d, 0.7 + (k % 3) * 1.05, Math.sin(a) * d, R * (0.95 + (k % 4) * 0.12)]); const s = sprite(T.humo, [0xdfe3e8, 0xcfd5dc, 0xeceff2][k % 3]); s.renderOrder = 6; g.add(s); l.push(s); }
  else if (tipo === 'molotov') { for (let k = 0; k < 22; k++) { const a = k * 2.4, d = Math.sqrt((k + 0.5) / 22) * R * 0.92, px = Math.cos(a) * d, pz = Math.sin(a) * d, h = m(sueloBan(mapa, x + px * 40, y + pz * 40, z + 30)) - m(z); b.push([px, Math.abs(h) < 1 ? h : 0, pz, 0.75 + (k % 4) * 0.14]); const s = sprite(T.fuego, 0xffffff, { blending: THREE.AdditiveBlending }); g.add(s); l.push(s); } const d = new THREE.Mesh(new THREE.CircleGeometry(R, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.fuego, transparent: true, depthWrite: false })); d.position.y = 0.05; g.add(d); return { g, l, b, t: 0, disco: d }; }
  else { const geo = new THREE.SphereGeometry(R, 30, 20), a = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: 0x7ae7ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, shininess: 140, specular: 0xffffff, emissive: 0x114a66 })), w = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 1.004, 2), new THREE.MeshBasicMaterial({ color: 0xbff6ff, wireframe: true, transparent: true, opacity: 0.34, depthWrite: false })); a.renderOrder = 4; g.add(a, w); l.push(a, w); }
  return { g, l, b, t: 0 };
}

// ============================================================
//  Efectos sueltos
// ============================================================
// los efectos que duran un rato (lo usan también los minijuegos de mundo3d.js)
export function pasoFx(vista, dt) { const B = vista.ban, R = B.R, E = B.E;
  R.fx = R.fx.filter((q) => { q.t += dt; const vivo = q.paso(q.t, dt) !== false && q.t < q.dura; if (!vivo) for (const o of q.objs) { E.mundo.remove(o); o.traverse((w) => { if (w.material && !q.comparte) w.material.dispose(); if (w.geometry && !w.isSprite && !q.comparte) w.geometry.dispose(); }); } return vivo; });
}
export function fx(vista, objs, dura, paso, comparte = false) { const B = vista.ban; for (const o of objs) B.E.mundo.add(o); B.R.fx.push({ objs, dura, paso, t: 0, comparte }); }
export function soplo(vista, p, color, tam, dura, brilla = false) { if (vista.ban.R.fx.length > 90) return; const s = sprite(texturas()[brilla ? 'fuego' : 'humo'], color, brilla ? { blending: THREE.AdditiveBlending } : {}); s.position.copy(p); fx(vista, [s], dura, (t) => { const k = t / dura; s.scale.setScalar(tam * (0.7 + k * 1.8)); s.position.y += 0.004; s.material.opacity = (1 - k) * 0.8; }); }

export function explosion(vista, e, cerca) {
  const T = texturas(), x = m(e.x), y = m(e.z), z = m(e.y), R = m(e.r), l = []; const luz = sprite(T.luz, 0xfff0c0, { blending: THREE.AdditiveBlending }); luz.position.set(x, y + 0.5, z); l.push(luz);
  const bolas = Array.from({ length: 9 }, (_, k) => { const s = sprite(T.fuego, 0xffffff, { blending: THREE.AdditiveBlending }), a = k * 2.4; s.userData.v = V(Math.cos(a) * (0.4 + (k % 3) * 0.3), 0.35 + (k % 4) * 0.25, Math.sin(a) * (0.4 + (k % 3) * 0.3)); l.push(s); return s; }), hum = Array.from({ length: 7 }, (_, k) => { const s = sprite(T.humo, [0x6b625c, 0x8a8078, 0x575049][k % 3]), a = k * 2.4 + 1; s.userData.v = V(Math.cos(a) * 0.6, 0.7 + (k % 3) * 0.3, Math.sin(a) * 0.6); l.push(s); return s; });
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); aro.position.set(x, y + 0.12, z); l.push(aro);
  fx(vista, l, 1.5, (t) => { const k = Math.min(1, t / 0.3), s = 1 - (1 - k) ** 2; luz.scale.setScalar(R * 1.7 * (1 - k) + 0.01); luz.material.opacity = 1 - k; bolas.forEach((o, q) => { const e2 = Math.min(1, t / 0.5); o.position.set(x + o.userData.v.x * R * 0.6 * s, y + 0.3 + o.userData.v.y * R * 0.45 * s, z + o.userData.v.z * R * 0.6 * s); o.scale.setScalar(R * (0.5 + 0.5 * s) * (1 - e2 * 0.7)); o.material.opacity = 1 - e2; void q; }); hum.forEach((o) => { const e2 = t / 1.5; o.position.set(x + o.userData.v.x * R * 0.55 * s, y + 0.4 + o.userData.v.y * (R * 0.35 * s + e2 * 1.2), z + o.userData.v.z * R * 0.55 * s); o.scale.setScalar(R * (0.4 + 0.5 * s + e2 * 0.4)); o.material.opacity = Math.min(1, t * 6) * (1 - e2) * 0.75; }); aro.scale.setScalar(0.1 + R * Math.min(1, t / 0.28)); aro.material.opacity = Math.max(0, 0.8 - t * 2.4); });
  M.chispas(vista.ban.E, e.x, e.y, 0xffb52e, 10, y + 0.5); sonido.canon?.(); void cerca;
}

// un destello de color (curarse, abrir un cofre, congelar, hechizo…)
export function chispazo(vista, x, y, z, color, n = 12, tam = 0.35) { const T = texturas(), l = Array.from({ length: n }, (_, k) => { const s = sprite(T.luz, color, { blending: THREE.AdditiveBlending }), a = Math.random() * 6.28; s.userData.v = V(Math.cos(a) * (0.5 + Math.random()), 1.2 + Math.random() * 1.6, Math.sin(a) * (0.5 + Math.random())); s.position.set(m(x), m(z) + 0.4, m(y)); s.scale.setScalar(tam * (0.4 + (k % 3) * 0.3)); return s; }); fx(vista, l, 0.9, (t, dt) => { for (const s of l) { s.userData.v.y -= dt * 3.4; s.position.addScaledVector(s.userData.v, dt); s.material.opacity = 1 - t / 0.9; } }); }

export function rayoMagico(vista, a, b) { const n = 16, l = Array.from({ length: n }, (_, k) => { const s = sprite(texturas().luz, [0xffe27a, 0xff8fc7, 0x9fe8ff][k % 3], { blending: THREE.AdditiveBlending }); s.position.lerpVectors(a, b, k / (n - 1)); s.scale.setScalar(0.4); return s; }); fx(vista, l, 0.6, (t) => l.forEach((s, k) => { s.material.opacity = Math.max(0, 1 - t / 0.6); s.position.y += Math.sin(t * 14 + k) * 0.008; })); }

export function plumas(vista, x, y, z) { const mt = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), geo = new THREE.PlaneGeometry(0.16, 0.06), l = Array.from({ length: 16 }, () => { const o = new THREE.Mesh(geo, mt), a = Math.random() * 6.28; o.position.set(m(x), m(z) + 0.9, m(y)); o.userData.v = V(Math.cos(a) * 1.6 * Math.random(), 1 + Math.random() * 1.6, Math.sin(a) * 1.6 * Math.random()); return o; }); fx(vista, l, 2.2, (t, dt) => { l.forEach((o, k) => { o.userData.v.multiplyScalar(1 - dt * 1.7); o.userData.v.y -= dt * 1.5; o.position.addScaledVector(o.userData.v, dt); o.rotation.set(t * 3 + k, t * 2 + k, Math.sin(t * 5 + k)); }); }); }

// el aviso de los meteoritos (círculo rojo pegado al suelo) y cada piedra que cae
export function avisoLluvia(vista, e) { const I = vista.init, n = 48, pts = []; for (let k = 0; k <= n; k++) for (const r of [e.r * 0.94, e.r]) { const a = k / n * 6.283, x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r; pts.push(m(x), m(Math.max(I.mapa.terreno ? alturaTerreno(I.mapa, x, y) : 0, 0)) + 0.08, m(y)); } const ix = []; for (let k = 0; k < n; k++) { const a = k * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(ix); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff3b2b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })), c = new THREE.Mesh(new THREE.CylinderGeometry(m(e.r), m(e.r), 14, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a2b, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })); c.position.set(m(e.x), 7 + (I.mapa.terreno ? m(alturaTerreno(I.mapa, e.x, e.y)) : 0), m(e.y)); fx(vista, [o, c], 7.4, (t) => { o.material.opacity = 0.55 + Math.sin(t * 9) * 0.35; c.material.opacity = 0.1 + Math.sin(t * 9) * 0.05; }); }
export function meteoro(vista, e) { const g = O.modeloObjeto('meteoros'), T = texturas(), h = sprite(T.fuego, 0xffffff, { blending: THREE.AdditiveBlending }); g.scale.setScalar(9); const a = V(m(e.x) - 9, m(e.z) + 34, m(e.y) - 5), b = V(m(e.x), m(e.z) + 0.3, m(e.y)); h.scale.setScalar(4.2); let u = 0; fx(vista, [g, h], e.s, (t, dt) => { const k = t / e.s; g.position.lerpVectors(a, b, k); h.position.copy(g.position); g.rotation.x += dt * 5; g.rotation.y += dt * 4; if ((u += dt) > 0.05) { u = 0; soplo(vista, g.position, 0xffffff, 1.7, 0.6, true); soplo(vista, g.position, 0x6b625c, 1.6, 0.9); } }, true); sonido.fiu?.(0.5); }

// ============================================================
//  Cómo se ve cada jugador con estados raros (lo llama combate3d.js)
// ============================================================
export function alVer(vista, g, d, p, t, dt) {
  const B = vista.ban, R = B.R, E = B.E, u = g.userData;
  // propulsor a la espalda
  const lleva = d.iv && d.iv.some((q) => q && q[0] === 'jetpack'); if (lleva && !u.prop) { u.prop = O.modeloPropulsor(); u.prop.position.set(-0.24, 0.12, 0); u.J.pecho.add(u.prop); } if (u.prop) { u.prop.visible = lleva; const on = d.jt && d.jt[1]; for (const l of u.prop.userData.llamas) { l.visible = !!on; l.scale.set(1, 0.8 + Math.random() * 0.6, 1); } if (on && Math.random() < dt * 14) soplo(vista, V(g.position.x, g.position.y + 0.7, g.position.z), 0xe8e8e8, 0.3, 0.5); }
  // convertido en gallina
  let ga = R.gallinas.get(d.id); if (d.ga) { if (!ga) { ga = O.modeloGallina(new THREE.Color(B.color(d.eq)).getHex()); E.mundo.add(ga); R.gallinas.set(d.id, ga); } g.visible = false; if (u.sombra) u.sombra.visible = false; ga.visible = true; ga.position.copy(g.position); ga.rotation.y = g.rotation.y; const v = Math.min(1, Math.hypot(p.vx, p.vy) / 200), w = t * 16; ga.userData.patas.forEach((q, k) => { q.rotation.z = Math.sin(w + k * Math.PI) * 0.8 * v; }); ga.userData.alas.forEach((q, k) => { q.rotation.x = (k ? -1 : 1) * (d.su < 0 ? Math.sin(t * 40) * 0.9 + 0.5 : Math.sin(w) * 0.25 * v + 0.05); }); ga.position.y += Math.abs(Math.sin(w)) * 0.06 * v; } else if (ga) ga.visible = false;
  // congelado: un bloque de hielo
  let hi = R.hielos.get(d.id); if (d.hi) { if (!hi) { hi = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.95), new THREE.MeshPhongMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.55, shininess: 140, specular: 0xffffff, emissive: 0x1a4a6a, depthWrite: false })); hi.renderOrder = 4; E.mundo.add(hi); R.hielos.set(d.id, hi); } hi.visible = true; hi.position.set(g.position.x, g.position.y + 0.98, g.position.z); hi.rotation.y = 0.4; } else if (hi) hi.visible = false;
}
export function alQuitar(vista, id) { const R = vista.ban.R; for (const k of ['gallinas', 'hielos']) { const o = R[k].get(id); if (o) { vista.ban.E.mundo.remove(o); R[k].delete(id); } } }
// los que han muerto no llevan ni gallina ni hielo
export function limpiarMuertos(vista, f) { const R = vista.ban.R; for (const q of f.j) if (q.m) for (const k of ['gallinas', 'hielos']) { const o = R[k].get(q.id); if (o) o.visible = false; } }
