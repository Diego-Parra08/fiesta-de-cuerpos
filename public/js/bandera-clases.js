// ============================================================
//  bandera-clases.js — Clases y vehículos de la bandera (en el móvil)
// ------------------------------------------------------------
//  Torretas, granadas, quads, motos y caballos; los botones de la
//  habilidad y de montarse; y el disfraz del espía.
// ============================================================
import * as THREE from './lib/three.module.min.js';
import { Obra, geoBlanda } from './obra3d.js';
import * as M from './motor3d.js';
import * as C3 from './combate3d.js';
import { sonido, vibrar } from './audio.js';

const m = M.m, PI = Math.PI, esfera = new THREE.SphereGeometry(1, 16, 12), toro = new THREE.TorusGeometry(1, 0.28, 8, 20), COL = { rojo: 0xff4d6d, azul: 0x4cc9f0 };
const parte = (padre, x, y, z, fn) => { const p = new THREE.Group(); p.position.set(x, y, z); padre.add(p); const O = new Obra(); fn(O); O.terminar({ mundo: p }, { sombra: false }); return p; };
const rueda = (O, x, y, z, r, a) => { O.malla('liso', toro, x, y, z, { sx: r * 0.8, sy: r * 0.8, sz: a, color: 0x1c1d22 }); O.cil('chapa', x, y, z, r * 0.52, r * 0.52, a * 0.5, { centro: true, rx: PI / 2, seg: 14, color: 0xc4cad4 }); };

export function modeloVehiculo(tipo, col = 0xffb52e) {
  const g = new THREE.Group(), u = g.userData; u.patas = [];
  if (tipo === 'quad') parte(g, 0, 0, 0, (O) => { for (const a of [-0.62, 0.62]) for (const s of [-1, 1]) rueda(O, a, 0.36, s * 0.48, 0.38, 0.55); O.malla('chapa', geoBlanda(1.2, 0.36, 0.5, 0.14), 0, 0.66, 0, { color: col }); O.malla('chapa', geoBlanda(0.5, 0.2, 1.14, 0.08), 0.62, 0.86, 0, { color: col }); O.malla('chapa', geoBlanda(0.56, 0.18, 1.14, 0.08), -0.62, 0.86, 0, { color: col }); O.malla('tela', geoBlanda(0.72, 0.2, 0.36, 0.09), -0.2, 0.94, 0, { color: 0x22242c }); O.cil('chapa', 0.42, 0.86, 0, 0.04, 0.05, 0.44, { rz: 0.35, seg: 8, color: 0x33363f }); O.cil('liso', 0.3, 1.26, 0, 0.035, 0.035, 0.86, { centro: true, rx: PI / 2, seg: 8, color: 0x17181d }); for (const s of [-1, 1]) O.malla('liso:luz', esfera, 0.9, 0.82, s * 0.32, { sx: 0.05, sy: 0.09, sz: 0.11, color: 0xfff3c0 }); O.caja('chapa', -0.95, 0.74, 0, 0.3, 0.05, 0.8, { color: 0x33363f, ao: 0 }); });
  else if (tipo === 'moto') parte(g, 0, 0, 0, (O) => { for (const a of [-0.78, 0.8]) rueda(O, a, 0.42, 0, 0.46, 0.34); O.malla('chapa', geoBlanda(0.95, 0.42, 0.34, 0.16), 0.1, 0.92, 0, { color: col }); O.malla('tela', geoBlanda(0.86, 0.16, 0.32, 0.07), -0.46, 1.0, 0, { color: 0x22242c }); O.malla('chapa', geoBlanda(0.6, 0.4, 0.4, 0.1), 0.02, 0.56, 0, { color: 0x6b7280 }); for (const s of [-1, 1]) { O.cil('chapa', 0.68, 0.42, s * 0.14, 0.035, 0.035, 0.9, { rz: 0.28, seg: 8, color: 0xc4cad4 }); O.cil('chapa', -0.5, 0.42, s * 0.2, 0.06, 0.07, 0.9, { centro: true, rz: PI / 2, seg: 10, color: 0xb0b8c4 }); } O.cil('liso', 0.42, 1.28, 0, 0.035, 0.035, 0.84, { centro: true, rx: PI / 2, seg: 8, color: 0x17181d }); O.malla('liso:luz', esfera, 0.7, 1.08, 0, { sx: 0.1, sy: 0.14, sz: 0.14, color: 0xfff3c0 }); O.malla('chapa', geoBlanda(0.5, 0.08, 0.26, 0.03), -0.9, 0.98, 0, { rz: -0.25, color: col }); });
  else { const P = 0x8a5a34, C = 0x2f2018, cu = parte(g, 0, 1.0, 0, (O) => { O.malla('tela', geoBlanda(1.5, 0.66, 0.56, 0.27, 5), -0.05, 0.1, 0, { color: P }); O.malla('tela', geoBlanda(0.46, 0.86, 0.34, 0.15, 4), 0.72, 0.56, 0, { rz: -0.55, color: P }); O.malla('tela', geoBlanda(0.66, 0.3, 0.27, 0.12, 4), 1.14, 0.88, 0, { rz: -0.32, color: P }); O.malla('tela', geoBlanda(0.24, 0.24, 0.25, 0.1, 4), 1.42, 0.8, 0, { color: 0xf0e2d0 }); for (const s of [-1, 1]) { O.malla('tela', new THREE.ConeGeometry(0.055, 0.2, 6), 0.96, 1.14, s * 0.09, { color: P }); O.malla('liso', esfera, 1.12, 0.94, s * 0.135, { sx: 0.035, sy: 0.045, sz: 0.02, color: 0x12121a }); } for (let k = 0; k < 7; k++) O.malla('tela', esfera, 0.44 + k * 0.075, 0.6 + k * 0.085, 0, { sx: 0.12, sy: 0.15, sz: 0.07, color: C }); O.malla('tela', geoBlanda(0.62, 0.1, 0.62, 0.04), -0.12, 0.45, 0, { color: col }); O.malla('tela', geoBlanda(0.5, 0.14, 0.4, 0.06), -0.12, 0.52, 0, { color: 0x4a2a16 }); O.cil('tela', 0.12, 0.54, 0, 0.05, 0.06, 0.16, { seg: 8, color: 0x4a2a16 }); }); u.cu = cu; for (const [x, s] of [[0.5, 1], [0.5, -1], [-0.6, 1], [-0.6, -1]]) u.patas.push(parte(cu, x, -0.08, s * 0.18, (O) => { O.malla('tela', geoBlanda(0.2, 0.86, 0.19, 0.07), 0, -0.4, 0, { color: P }); O.cil('liso', 0.02, -0.92, 0, 0.1, 0.12, 0.14, { seg: 10, color: C }); })); u.cola = parte(cu, -0.82, 0.24, 0, (O) => { O.malla('tela', geoBlanda(0.16, 0.8, 0.16, 0.07), -0.08, -0.34, 0, { rz: -0.24, color: C }); }); }
  const s = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false })); s.scale.set(1.15, 1, 0.62); s.position.y = 0.03; g.add(s); return g;
}
function modeloTorreta(eq) {
  const g = new THREE.Group(); parte(g, 0, 0, 0, (O) => { for (let k = 0; k < 3; k++) { const a = k * PI * 2 / 3 + 0.5; O.cil('chapa', Math.cos(a) * 0.2, 0.32, Math.sin(a) * 0.2, 0.04, 0.05, 0.78, { centro: true, rz: Math.cos(a) * 0.55, rx: -Math.sin(a) * 0.55, seg: 8, color: 0x4a5262 }); } O.cil('chapa', 0, 0.6, 0, 0.17, 0.2, 0.16, { seg: 16, color: 0x33363f }); });
  g.userData.cab = parte(g, 0, 0.96, 0, (O) => { O.malla('chapa', geoBlanda(0.56, 0.38, 0.44, 0.1), -0.04, 0, 0, { color: COL[eq] }); for (const s of [-1, 1]) O.cil('chapa', 0.5, 0.0, s * 0.11, 0.05, 0.05, 0.56, { centro: true, rz: PI / 2, seg: 10, color: 0x22242c }); O.malla('liso:luz', esfera, 0.24, 0.12, 0, { sx: 0.05, sy: 0.06, sz: 0.09, color: 0xff3b3b }); O.caja('chapa', -0.1, 0.16, 0, 0.2, 0.2, 0.24, { color: 0x6b7280, ao: 0 }); }); return g;
}

export function iniciar(vista) {
  const B = vista.ban; B.cl = { tor: new Map(), veh: new Map(), gra: new Map() }; document.getElementById('ban-clase')?.remove();
  const d = document.createElement('div'); d.id = 'ban-clase'; d.innerHTML = '<button data-b="hab"><i></i><b></b><small></small></button><button data-b="usar"><b>🛞</b><small>MONTAR</small></button>'; document.getElementById('pantalla-juego').appendChild(d); B.cl.dom = d;
  d.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-b]'); if (!b) return; e.preventDefault(); e.stopPropagation(); vista.enviarAccion({ t: b.dataset.b }); sonido.clic?.(); vibrar(15); });
  if (!iniciar.teclas) { iniciar.teclas = true; window.addEventListener('keydown', (e) => { if (e.repeat || !document.getElementById('ban-clase') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return; if (e.code === 'KeyX') window.vista.enviarAccion({ t: 'hab' }); if (e.code === 'KeyV') window.vista.enviarAccion({ t: 'usar' }); }); }
}
export const htmlClases = (vista, yo) => { const C = vista.init.clases; if (!C) return ''; return `<div class="ea-clases">${Object.entries(C).map(([id, c]) => `<button data-clase="${id}" class="${(vista.ban.claseQuiero || yo.cl) === id ? 'sel' : ''}"><b>${c.ic} ${c.nombre}</b><small>${c.desc}</small></button>`).join('')}</div>`; };

const pon = (E, mapa, id, crear) => { let o = mapa.get(id); if (!o) { o = crear(); E.mundo.add(o); mapa.set(id, o); } return o; }, quita = (E, mapa, hay) => { for (const [id, o] of mapa) if (!hay.has(id)) { E.mundo.remove(o); mapa.delete(id); } };
export function dibujar(vista, f, yoD, yo, estado, dt, t) {
  const B = vista.ban, E = B.E, L = B.cl; if (!L) return; const pos = new Map(estado.jugadores.map((p) => [p.id, p])), h = new Set(), hv = new Set(), hg = new Set();
  for (const [id, x, y, z, a, eq, vida] of f.to || []) { h.add(id); const o = pon(E, L.tor, id, () => { const g = modeloTorreta(eq); g.userData.n = 0; return g; }), c = o.userData.cab; o.userData.n = Math.min(1, o.userData.n + dt * 3); o.position.set(m(x), m(z), m(y)); o.scale.setScalar(0.3 + o.userData.n * 0.7); let q = -a - c.rotation.y; while (q > PI) q -= PI * 2; while (q < -PI) q += PI * 2; c.rotation.y += q * Math.min(1, dt * 12); if (vida < 40 && Math.random() < dt * 4) M.chispas(E, x, y, 0x888888, 2, m(z) + 1); } quita(E, L.tor, h);
  for (const [id, x, y, z] of f.gr || []) { hg.add(id); const o = pon(E, L.gra, id, () => { const g = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), new THREE.MeshLambertMaterial({ color: 0x3f6b3a, emissive: 0x200000 })); g.position.set(m(x), m(z), m(y)); return g; }); o.position.lerp(new THREE.Vector3(m(x), m(z), m(y)), Math.min(1, dt * 18)); o.material.emissive.setHex(Math.sin(t * 24) > 0 ? 0xaa1100 : 0x200000); } quita(E, L.gra, hg);
  L.monto = null; let cerca = null, dc = 105;
  for (const [id, x, y, z, a, tipo, por, vida] of f.ve || []) {
    hv.add(id); const o = pon(E, L.veh, id, () => modeloVehiculo(tipo, id % 3 === 1 ? 0xff5a5f : id % 3 === 2 ? 0x3a86c8 : 0xffb52e)), u = o.userData, p = por && pos.get(por), mio = por === vista.miId; if (mio) L.monto = { tipo, vida }; const px = p ? p.x : x, py = p ? p.y : y, g = mio ? B.mira.giro : p ? B.giros.get(por) ?? a : a, vel = p ? Math.hypot(p.vx, p.vy) / 40 : 0; o.position.set(m(px), m(p ? p.z || 0 : z), m(py)); if (mio) { o.position.x += Math.cos(g) * 0.55; o.position.z += Math.sin(g) * 0.55; } o.rotation.y = -g; u.f = (u.f || 0) + vel * dt * 1.3; if (u.cu) { const k = Math.min(1, vel / 5), s = Math.sin(u.f); u.cu.position.y = 1.0 + Math.abs(Math.cos(u.f)) * 0.1 * k; u.cu.rotation.z = s * 0.06 * k; u.patas.forEach((q, i) => { q.rotation.z = (i === 0 ? s : i === 1 ? Math.sin(u.f + 0.6) : i === 2 ? -s : -Math.sin(u.f + 0.6)) * 0.75 * k; }); u.cola.rotation.x = Math.sin(t * 3) * 0.2; } else o.position.y += vel > 1 ? Math.sin(t * 40) * 0.012 : 0;
    if (vida < 45 && Math.random() < dt * 6) M.chispas(E, px, py, 0x777777, 2, 1.2); if (!por && yo && !yoD?.m) { const d = Math.hypot(x - yo.x, y - yo.y); if (d < dc) { dc = d; cerca = tipo; } }
    // quien va montado, sentado y más alto
    const gp = p && !mio && B.modelos.get(por); if (gp && gp.visible) { gp.position.y += tipo === 'caballo' ? 0.62 : 0.2; const J = gp.userData.J; if (J) { J.musloI.rotation.set(-0.42, 0, 1.25); J.musloD.rotation.set(0.42, 0, 1.25); J.rodillaI.rotation.z = J.rodillaD.rotation.z = -1.25; } }
  } quita(E, L.veh, hv); if (L.monto) E.camera.position.y += L.monto.tipo === 'caballo' ? 0.62 : 0.28;
  // botones
  const d = L.dom, bh = d.children[0], bu = d.children[1], C = vista.init.clases && yoD && vista.init.clases[yoD.cl], ver = yoD && !yoD.m && f.f === 'juego'; bh.style.display = ver && C ? '' : 'none'; if (C) { const fi = yoD.cl; if (L.fi !== fi) { L.fi = fi; bh.children[1].textContent = C.icHab; bh.children[2].textContent = C.hab; } bh.children[0].style.height = Math.round(yoD.ch * 100) + '%'; bh.classList.toggle('lista', !yoD.ch); }
  const puede = ver && (L.monto || cerca); bu.style.display = puede ? '' : 'none'; if (puede) { const tx = L.monto ? 'BAJAR' : 'MONTAR', ic = { caballo: '🐎', moto: '🏍️', quad: '🛞' }[L.monto ? L.monto.tipo : cerca]; if (bu.dataset.k !== tx + ic) { bu.dataset.k = tx + ic; bu.children[0].textContent = ic; bu.children[1].textContent = tx; } }
}
// un espía rival disfrazado: se le ve con el color de tu equipo y el nombre de un compañero tuyo
export function disfraces(vista, f, yoD) {
  const B = vista.ban; if (!yoD) return; for (const q of f.j) { if (q.id === vista.miId) continue; const g = B.modelos.get(q.id); const dz = q.dz && q.eq !== yoD.eq ? q.co || 'x' : ''; if (g && !g.userData.cayendo && (g.userData.dz || '') !== dz) { B.E.mundo.remove(g); if (g.userData.sombra) B.E.mundo.remove(g.userData.sombra); if (g.userData.laser) B.E.mundo.remove(g.userData.laser); B.modelos.delete(q.id); } }
}
export const comoSeVe = (vista, d) => { const f = vista.ban.foto, yo = f && f.j.find((q) => q.id === vista.miId); return d.dz && yo && yo.eq !== d.eq ? { eq: yo.eq, info: vista.jugadoresSala.get(d.co), dz: d.co || 'x' } : null; };

export function hud(ctx, vista, f, yoD, W, H, t) {
  const B = vista.ban, L = B.cl; if (!L || !yoD || yoD.m) return; if (yoD.dz) M.rotulo(ctx, '🎭 DISFRAZADO (no dispares)', W / 2, H * 0.26, 15, '#d9ccff', 0.8 + Math.sin(t * 5) * 0.2); if (L.monto) M.barra(ctx, W * 0.3, H - 52, W * 0.22, 9, L.monto.vida / 100, '#ffb52e');
}
export function efecto(vista, e) {
  const B = vista.ban, E = B.E, soyYo = e.id === vista.miId, yo = B.foto && B.foto.j.find((q) => q.id === vista.miId), v = yo && e.x !== undefined ? Math.min(1, 420 / Math.max(160, Math.hypot(e.x - yo.x, e.y - yo.y))) : 1, n = e.id ? (vista.jugadoresSala.get(e.id) || {}).nombre || '?' : '';
  switch (e.t) {
    case 'granada': sonido.fiu?.(v); return true;
    case 'granBum': M.chispas(E, e.x, e.y, 0xff7b2e, 34, m(e.z || 0) + 0.5); M.chispas(E, e.x, e.y, 0xffe27a, 18, m(e.z || 0) + 1); bola(E, e.x, e.y, e.z, m(e.r) * 0.62); sonido.boom?.(v); if (v > 0.6) vibrar(70); return true;
    case 'cura': M.chispas(E, e.x, e.y, 0x7dff9a, 26, m(e.z || 0) + 1.2); aro(E, e.x, e.y, e.z, 270, 0x7dff9a); sonido.destello?.(v); if (soyYo) C3.aviso(vista, '💚 ¡Curados!', '#7dff9a', 1.4); return true;
    case 'torreta': sonido.caja?.(v); if (soyYo) C3.aviso(vista, '🔧 Torreta puesta: 35 segundos', '#ffd23f', 1.8); return true;
    case 'torretaFin': M.chispas(E, e.x, e.y, e.roto ? 0xff7b2e : 0x999999, 18, m(e.z || 0) + 0.8); if (e.roto) sonido.pum?.(v); return true;
    case 'torHerida': M.chispas(E, e.x, e.y, 0xffe27a, 4, m(e.z)); return true;
    case 'torTiro': { const a = new THREE.Vector3(m(e.x), m(e.z), m(e.y)), b = new THREE.Vector3(m(e.a), m(e.c), m(e.b)), o = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.9 })); E.mundo.add(o); setTimeout(() => { E.mundo.remove(o); o.geometry.dispose(); o.material.dispose(); }, 70); sonido.pum?.(v * 0.35); return true; }
    case 'disfraz': case 'finDisfraz': M.chispas(E, e.x, e.y, 0xd9ccff, 22, m(e.z || 0) + 1); if (soyYo) { sonido.poder?.(); C3.aviso(vista, e.t === 'disfraz' ? '🎭 Pareces de los suyos (9 s)' : '🎭 Se te ha caído el disfraz', '#d9ccff', 1.8); } return true;
    case 'monta': if (soyYo) { sonido.fiu?.(1); C3.aviso(vista, e.v === 'caballo' ? '🐎 ¡Arre! Atropella a los rivales' : '🏍️ ¡A todo gas! Atropella a los rivales', '#ffd23f', 1.8); } return true;
    case 'atropello': sonido.plof?.(v); M.chispas(E, e.x, e.y, 0xffffff, 16, 1); if (soyYo) vibrar(140); else if (e.de === vista.miId) C3.aviso(vista, `💥 ¡Has atropellado a ${n}!`, '#ffd23f', 1.8); return true;
    case 'vehBum': M.chispas(E, e.x, e.y, 0xff7b2e, 34, m(e.z || 0) + 0.8); bola(E, e.x, e.y, e.z, 2.6); sonido.boom?.(v); return true;
    default: return false;
  }
}
const anima = (dur, fn, fin) => { const t0 = performance.now(), f = () => { const k = (performance.now() - t0) / 1000 / dur; if (k >= 1) return fin(); fn(k); requestAnimationFrame(f); }; f(); };
function bola(E, x, y, z, R) { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffc24a, transparent: true, opacity: 0.85, depthWrite: false })); o.position.set(m(x), m(z || 0) + 0.5, m(y)); E.mundo.add(o); anima(0.38, (k) => { o.scale.setScalar(R * (0.25 + 0.75 * (1 - (1 - k) ** 3))); o.material.opacity = 0.85 * (1 - k); o.material.color.setHex(k < 0.3 ? 0xffe9a8 : 0xff7b2e); }, () => { E.mundo.remove(o); o.geometry.dispose(); o.material.dispose(); }); }
function aro(E, x, y, z, r, col) { const o = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, side: THREE.DoubleSide, depthWrite: false })); o.position.set(m(x), m(z || 0) + 0.2, m(y)); E.mundo.add(o); anima(0.6, (k) => { o.scale.setScalar(m(r) * k); o.material.opacity = 0.8 * (1 - k); }, () => { E.mundo.remove(o); o.geometry.dispose(); o.material.dispose(); }); }
export function cerrar(vista) { vista?.ban?.cl?.dom?.remove(); document.getElementById('ban-clase')?.remove(); }
