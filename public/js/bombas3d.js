// ============================================================
//  bombas3d.js — La SALA DE BOMBAS de «Captura la bandera»
// ------------------------------------------------------------
//  · el botón que sale al entrar en vuestra sala y el panel con el
//    mapa para elegir dónde cae (HTML + canvas)
//  · el aviso: cortina roja que marca la zona, cuenta atrás, flecha
//    para salir y sirena
//  · la bomba cayendo y la explosión
//  Quién muere lo decide el servidor (server/modos/bandera.js).
// ============================================================
import * as M from './motor3d.js';
import { sonido, vibrar } from './audio.js';
const { THREE } = M;
const ROJO = 0xff3030;
let texHumo = null, texBrillo = null, texCortina = null;
const lienzo = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.eterna = true; return t; };
function texturas() {
  if (texHumo) return;
  const radial = (p) => (c) => { const g = c.createRadialGradient(32, 32, 1, 32, 32, 31); p.forEach(([a, q]) => g.addColorStop(a, q)); c.fillStyle = g; c.fillRect(0, 0, 64, 64); };
  texHumo = lienzo(64, 64, radial([[0, 'rgba(255,255,255,0.75)'], [0.6, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]));
  texBrillo = lienzo(64, 64, radial([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]));
  texCortina = lienzo(8, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.95)'); c.fillStyle = g; c.fillRect(0, 0, 8, 64); });
}

export const dentroSala = (vista, yo, yoD) => { const s = vista.init.mapa.salas && yoD && vista.init.mapa.salas[yoD.eq]; return !!(s && yo && !yoD.m && (yo.z || 0) < 60 && Math.abs(yo.x - s.x) < s.w / 2 && Math.abs(yo.y - s.y) < s.h / 2); };

// ------------------------------------------------------------
//  Montar: pantallas de las salas, botón y panel
// ------------------------------------------------------------
export function iniciar(vista, pintarMapa) {
  texturas();
  const B = vista.ban, I = vista.init, map = I.mapa, S = B.sala = { zonas: new Map(), explosiones: [], punto: null, abierto: false, pantallas: [], temblor: 0, blanco: 0, pintarMapa };
  document.getElementById('btn-bomba')?.remove(); document.getElementById('panel-bombas')?.remove();
  if (S.quitarTeclas) S.quitarTeclas();
  if (!map.salas) return;
  // la pantalla de cada sala: dice si la bomba está lista (o cuánto falta)
  for (const eq of ['rojo', 'azul']) {
    const s = map.salas[eq], cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const w = M.m(s.w) * 0.56, o = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map: t })), z = M.m(s.y - s.h / 2 + 20 * map.escala) + 0.05; o.position.set(M.m(s.x), 1.95, z);
    const marco = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, w / 2 + 0.12, 0.06), new THREE.MeshLambertMaterial({ color: 0x1b1f28 })); marco.position.set(M.m(s.x), 1.95, z - 0.035); B.E.mundo.add(o, marco);
    // cartel encima de la puerta
    const ct = lienzo(256, 64, (c) => { c.fillStyle = '#1b1b2f'; c.fillRect(0, 0, 256, 64); c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.strokeRect(4, 4, 248, 56); c.fillStyle = '#ffd23f'; c.font = '900 34px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('💣 BOMBAS', 128, 34); }); ct.eterna = false;
    const car = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), new THREE.MeshBasicMaterial({ map: ct, side: THREE.DoubleSide })); car.position.set(M.m(s.x), 3.6, M.m(s.y + s.h / 2) + 0.12); B.E.mundo.add(car);
    S.pantallas.push({ eq, cv, t, dice: '' });
  }
  const caja = document.getElementById('pantalla-juego') || document.body;
  const btn = document.createElement('button'); btn.id = 'btn-bomba'; btn.className = 'oculto'; caja.appendChild(btn);
  const d = document.createElement('div'); d.id = 'panel-bombas'; d.className = 'oculto';
  d.innerHTML = '<div class="pb-cab"><b>💣 SALA DE BOMBAS</b><span>Toca en el mapa dónde quieres que caiga</span><button data-cerrar aria-label="Cerrar">✕</button></div><div class="pb-mapa"><canvas></canvas></div><div class="pb-pie"><span class="pb-info"></span><button data-lanzar>LANZAR</button></div>';
  caja.appendChild(d); S.btn = btn; S.panel = d; S.cv = d.querySelector('canvas');
  const abrir = (si) => { S.abierto = si; d.classList.toggle('oculto', !si); if (si) { S.punto = null; if (document.pointerLockElement) document.exitPointerLock(); vista.controles?.soltarTodo?.(); } sonido.clic?.(); };
  S.abrir = abrir;
  const lanzar = () => { if (!S.punto || S.espera > 0) return; vista.enviarAccion({ t: 'bomba', x: Math.round(S.punto.x), y: Math.round(S.punto.y) }); abrir(false); };
  btn.addEventListener('click', () => abrir(true));
  d.addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]')) abrir(false); else if (e.target.closest('[data-lanzar]')) lanzar(); });
  const elegir = (e) => { const r = S.cv.getBoundingClientRect(); S.punto = { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * map.ancho, y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * map.alto }; };
  S.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); S.cv.setPointerCapture?.(e.pointerId); elegir(e); sonido.clic?.(); });
  S.cv.addEventListener('pointermove', (e) => { if (e.buttons) elegir(e); });
  for (const n of ['pointerdown', 'mousedown', 'touchstart']) for (const o of [d, btn]) o.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
  const tecla = (e) => { if (!S.btn.isConnected) { window.removeEventListener('keydown', tecla); return; } if (e.repeat) return; if (e.code === 'KeyB' && (S.dentro || S.abierto)) abrir(!S.abierto); else if (S.abierto && e.code === 'Escape') abrir(false); else if (S.abierto && e.code === 'Enter') lanzar(); };
  window.addEventListener('keydown', tecla);
}

// ------------------------------------------------------------
//  Cada fotograma: panel, zonas marcadas, bombas y explosiones
// ------------------------------------------------------------
export function dibujar(vista, f, yoD, yo, dt, t) {
  const B = vista.ban, S = B.sala, I = vista.init; if (!S || !I.mapa.salas) return;
  const E = B.E, miEq = yoD ? yoD.eq : 'rojo', [er, ea] = f.eb || [0, 0]; S.espera = miEq === 'rojo' ? er : ea;
  for (const p of S.pantallas) { const q = p.eq === 'rojo' ? er : ea, dice = q > 0 ? String(q) : 'ok'; if (dice === p.dice) continue; p.dice = dice; const c = p.cv.getContext('2d'); c.fillStyle = q ? '#2a0f14' : '#0f2a18'; c.fillRect(0, 0, 256, 128); c.strokeStyle = q ? '#ff5a5f' : '#7ae582'; c.lineWidth = 6; c.strokeRect(5, 5, 246, 118); c.fillStyle = q ? '#ff8080' : '#80ed99'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 26px "Trebuchet MS", sans-serif'; c.fillText(q ? 'RECARGANDO' : 'BOMBA', 128, 34); c.font = '900 56px "Trebuchet MS", sans-serif'; c.fillText(q ? `${q} s` : 'LISTA', 128, 84); p.t.needsUpdate = true; }
  // botón y panel
  S.dentro = f.f === 'juego' && dentroSala(vista, yo, yoD);
  if (!S.dentro && S.abierto) { S.abierto = false; S.panel.classList.add('oculto'); }
  const verBtn = S.dentro && !S.abierto; S.btn.classList.toggle('oculto', !verBtn);
  if (verBtn) { const pc = window.matchMedia('(hover: hover) and (pointer: fine)').matches, tx = (S.espera > 0 ? `💣 Bomba lista en ${S.espera} s` : '💣 PROGRAMAR BOMBA') + (pc ? ' (tecla B)' : ''); if (S.btn.textContent !== tx) S.btn.textContent = tx; S.btn.classList.toggle('espera', S.espera > 0); }
  if (S.abierto) pintarPanel(vista, f, yoD, yo, t);
  // zonas
  const vistas = new Set();
  for (const [id, x, y, falta, eq] of f.bo || []) {
    vistas.add(id); let z = S.zonas.get(id);
    if (!z) { z = crearZona(E, x, y, M.m(I.bomba.radio), eq); S.zonas.set(id, z); }
    // el servidor manda lo que falta; entre foto y foto se descuenta aquí
    if (z.ult !== falta) { z.ult = falta; z.falta = Math.min(z.falta ?? 9, falta); } else z.falta = Math.max(0, z.falta - dt);
    const s = Math.ceil(z.falta); if (s !== z.seg) { z.seg = s; if (s > 0) sonido.pitido?.(); }
    const lat = 0.5 + 0.5 * Math.sin(t * (6 + (5 - z.falta) * 3)); z.cortina.material.opacity = 0.35 + lat * 0.4; z.disco.material.opacity = 0.13 + lat * 0.16; z.aro.material.opacity = 0.65 + lat * 0.35; z.rayo.material.opacity = 0.16 + lat * 0.14; z.dentro.scale.setScalar(Math.max(0.02, z.falta / I.bomba.aviso));
    const cae = 1.5; z.bomba.visible = z.falta < cae; if (z.bomba.visible) { const k = z.falta / cae; z.bomba.position.y = 0.8 + k * 58; z.bomba.rotation.y = t * 6; if (!z.silbo) { z.silbo = true; sonido.fiu?.(1); } }
  }
  for (const [id, z] of S.zonas) if (!vistas.has(id)) { E.mundo.remove(z.g); z.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); S.zonas.delete(id); }
  // explosiones
  S.explosiones = S.explosiones.filter((q) => { q.t += dt; moverExplosion(q); if (q.t < q.dura) return true; E.mundo.remove(q.g); q.g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); o.material?.dispose(); }); return false; });
  if (S.temblor > 0) { S.temblor = Math.max(0, S.temblor - dt * 1.6); const k = S.temblor * 0.22; E.camera.position.x += (Math.random() - 0.5) * k; E.camera.position.y += (Math.random() - 0.5) * k; E.camera.position.z += (Math.random() - 0.5) * k; }
}

function crearZona(E, x, y, R, eq) {
  const g = new THREE.Group(); g.position.set(M.m(x), 0, M.m(y)); E.mundo.add(g);
  const mt = (o) => new THREE.MeshBasicMaterial({ color: ROJO, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o }), pon = (geo, m, yy) => { const o = new THREE.Mesh(geo, m); o.position.y = yy; o.renderOrder = 3; g.add(o); return o; };
  const disco = pon(new THREE.CircleGeometry(R, 56).rotateX(-Math.PI / 2), mt({ opacity: 0.2 }), 0.07), aro = pon(new THREE.RingGeometry(R - 0.22, R, 64).rotateX(-Math.PI / 2), mt({}), 0.09), dentro = pon(new THREE.RingGeometry(R - 0.16, R - 0.02, 56).rotateX(-Math.PI / 2), mt({ color: 0xffd23f }), 0.1);
  const cortina = pon(new THREE.CylinderGeometry(R, R, 3.4, 56, 1, true), mt({ map: texCortina }), 1.7), rayo = pon(new THREE.CylinderGeometry(0.5, 0.5, 70, 14, 1, true), mt({ blending: THREE.AdditiveBlending }), 35);
  // la bomba: gorda, negra y con aletas
  const b = new THREE.Group(), L = (c) => new THREE.MeshLambertMaterial({ color: c }); b.visible = false; g.add(b);
  const cu = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), L(0x2b2f38)); cu.scale.y = 1.35; const fr = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 24).rotateX(Math.PI / 2), L(eq === 'rojo' ? 0xff4d6d : 0x4cc9f0)), co = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 0.6, 14), L(0x3a404b)); co.position.y = 1.0; b.add(cu, fr, co); for (let k = 0; k < 4; k++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), L(0xffd23f)); a.position.set(Math.cos(k * 1.571) * 0.3, 1.15, Math.sin(k * 1.571) * 0.3); a.rotation.y = -k * 1.571; b.add(a); }
  const br = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); br.scale.setScalar(3); br.position.y = 1.7; b.add(br);
  return { g, disco, aro, dentro, cortina, rayo, bomba: b, falta: undefined };
}

function moverExplosion(q) {
  const { t, R } = q, f = Math.min(1, t / 0.75);
  q.fuego.forEach((o, k) => { const e = Math.min(1, t / (0.5 + (k % 3) * 0.1)); o.visible = t < 0.95; const a = k * 2.4, d = R * 0.55 * Math.sqrt(e) * ((k % 4) / 3); o.position.set(Math.cos(a) * d, 0.8 + e * R * (0.2 + (k % 3) * 0.12), Math.sin(a) * d); o.scale.setScalar(R * (0.35 + Math.sqrt(e) * 0.75)); o.material.opacity = Math.max(0, 1 - t / 0.95); });
  q.humo.forEach((o, k) => { const e = t / 3.4; o.visible = t > 0.08 && e < 1; const a = k * 2.4 + 0.7, d = R * (0.25 + 0.55 * Math.sqrt(e)) * (0.35 + (k % 5) / 6); o.position.set(Math.cos(a) * d, 1 + Math.sqrt(e) * R * (0.5 + (k % 4) * 0.28), Math.sin(a) * d); o.scale.setScalar(R * (0.4 + e * 0.9)); o.material.opacity = Math.min(1, t * 5) * (1 - e) * 0.8; o.material.rotation = k + t * 0.2; });
  q.onda.scale.setScalar(R * (0.2 + 1.2 * Math.sqrt(f))); q.onda.material.opacity = 1 - f; q.onda.visible = f < 1; q.crater.material.opacity = Math.min(0.72, (q.dura - t) * 0.25);
}

export function explota(vista, e) {
  const B = vista.ban, S = B.sala; if (!S) return; texturas();
  const E = B.E, R = M.m(vista.init.bomba.radio), g = new THREE.Group(); g.position.set(M.m(e.x), 0, M.m(e.y)); E.mundo.add(g);
  const sp = (map, color, op) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, fog: false, ...op })); g.add(o); return o; };
  const fuego = Array.from({ length: 11 }, (_, k) => sp(texBrillo, [0xfff3b0, 0xffc040, 0xff7a20, 0xff4818][k % 4], { blending: THREE.AdditiveBlending })), humo = Array.from({ length: 14 }, (_, k) => sp(texHumo, [0x4a4440, 0x6a625c, 0x8a817a][k % 3], {}));
  const onda = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, side: THREE.DoubleSide, depthWrite: false })); onda.position.y = 0.3; const crater = new THREE.Mesh(new THREE.CircleGeometry(R * 0.72, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texHumo, color: 0x120c0a, transparent: true, opacity: 0.72, depthWrite: false })); crater.position.y = 0.09; g.add(onda, crater);
  const q = { g, fuego, humo, onda, crater, t: 0, dura: 16, R }; S.explosiones.push(q); moverExplosion(q); M.chispas(E, e.x, e.y, 0xffb040, 34, 1.2); M.chispas(E, e.x, e.y, 0x5a4a40, 18, 0.6);
  const yo = B.foto && B.foto.j.find((j) => j.id === vista.miId), d = yo ? Math.hypot(yo.x - e.x, yo.y - e.y) / 40 : 30; S.temblor = Math.max(S.temblor, Math.max(0.25, 1.7 - d / 24)); S.blanco = Math.max(0, 0.85 - d / 30); sonido.boom?.(Math.max(0.35, 1.2 - d / 60)); if (d < 25) vibrar(260);
}

// ------------------------------------------------------------
//  Avisos en pantalla y en los mapas
// ------------------------------------------------------------
export function hud(ctx, vista, f, yoD, yo, W, H, dt, t) {
  const B = vista.ban, S = B.sala; if (!S || !vista.init.mapa.salas) return;
  if (S.blanco > 0) { ctx.fillStyle = `rgba(255,240,210,${S.blanco})`; ctx.fillRect(0, 0, W, H); S.blanco = Math.max(0, S.blanco - dt * 2.2); }
  const R = vista.init.bomba.radio, base = Math.min(W, H); let fila = 0, peligro = null;
  for (const [id, x, y, , eq] of f.bo || []) {
    const z = S.zonas.get(id); if (!z) continue; const s = Math.max(1, Math.ceil(z.falta)), mia = yoD && eq === yoD.eq, d = yo ? Math.hypot(yo.x - x, yo.y - y) : 9e9, dentro = yoD && !yoD.m && d < R + 12; if (dentro && (!peligro || z.falta < peligro.falta)) peligro = { x, y, d, s, falta: z.falta };
    if (!dentro) { const met = Math.max(0, Math.round((d - R) / 40)); M.rotulo(ctx, `💣 Bomba ${mia ? 'vuestra' : 'RIVAL'} en ${s} s${yo && !yoD.m ? ` · la zona está a ${met} m` : ''}`, W / 2, H * 0.245 + fila++ * 22, 15, mia ? '#80ed99' : '#ff9f8a', 0.95);
      // dónde está, si cae en la pantalla
      const v = new THREE.Vector3(M.m(x), 2.4, M.m(y)).project(B.E.camera); if (v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9) { const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H; M.rotulo(ctx, `💣 ${s}`, px, py, 20, '#ffffff', 0.95); } }
  }
  if (peligro) {   // ¡estás dentro!
    const p = 0.55 + 0.45 * Math.sin(t * 14); ctx.save(); ctx.strokeStyle = `rgba(255,40,40,${0.45 + p * 0.5})`; ctx.lineWidth = 14; ctx.strokeRect(0, 0, W, H); ctx.restore();
    M.rotulo(ctx, `💣 ¡SAL DE LA ZONA! ${peligro.s}`, W / 2, H * 0.245, base * 0.082, p > 0.5 ? '#ffffff' : '#ff5050');
    // la flecha señala la salida más corta
    const a = (peligro.d > 4 ? Math.atan2(yo.y - peligro.y, yo.x - peligro.x) : B.mira.giro) - B.mira.giro, falta = Math.max(1, Math.ceil((R - peligro.d) / 40)), cx = W / 2, cy = H * 0.37, r = base * 0.07; ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, r * 0.1); ctx.lineTo(r * 0.34, r * 0.1); ctx.lineTo(r * 0.34, r * 0.8); ctx.lineTo(-r * 0.34, r * 0.8); ctx.lineTo(-r * 0.34, r * 0.1); ctx.lineTo(-r * 0.8, r * 0.1); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); M.rotulo(ctx, `${falta} m`, cx + r * 1.9, cy, 16, '#ffd23f');
  }
  return !!peligro;
}

// en los dos mapas (el pequeño y el de la sala), en coordenadas del mundo
export function enMapa(ctx, vista, f, t) {
  const S = vista.ban.sala, map = vista.init.mapa; if (!S || !map.salas) return;
  for (const eq of ['rojo', 'azul']) { const s = map.salas[eq]; ctx.fillStyle = eq === 'rojo' ? '#ff4d6d' : '#4cc9f0'; ctx.globalAlpha *= 0.55; ctx.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h); ctx.globalAlpha /= 0.55; ctx.font = '110px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('💣', s.x, s.y); }
  for (const [, x, y, falta] of f.bo || []) { const k = 0.5 + 0.5 * Math.sin(t * 12); ctx.fillStyle = `rgba(255,40,40,${0.3 + k * 0.3})`; ctx.strokeStyle = '#ff3030'; ctx.lineWidth = 20; ctx.beginPath(); ctx.arc(x, y, vista.init.bomba.radio, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.font = '900 190px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.max(1, Math.ceil(falta))), x, y + 10); }
}

function pintarPanel(vista, f, yoD, yo, t) {
  const S = vista.ban.sala, map = vista.init.mapa, cv = S.cv, sitio = cv.parentElement, k0 = Math.min(sitio.clientWidth / map.ancho, sitio.clientHeight / map.alto), w = Math.max(60, Math.floor(map.ancho * k0)), h = Math.max(40, Math.floor(map.alto * k0)), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  const ctx = cv.getContext('2d'), k = cv.width / map.ancho; ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#232a3a'; ctx.fillRect(0, 0, map.ancho, map.alto); S.pintarMapa(ctx, vista, f, yoD, yo, t);
  if (S.punto) { const { x, y } = S.punto, R = vista.init.bomba.radio, p = 0.5 + 0.5 * Math.sin(t * 7); ctx.fillStyle = `rgba(255,210,63,${0.22 + p * 0.16})`; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 18; ctx.setLineDash([60, 34]); ctx.lineDashOffset = -t * 90; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + a * 34, y + b * 34); ctx.lineTo(x + a * R * 0.62, y + b * R * 0.62); } ctx.stroke(); }
  const b = S.panel.querySelector('[data-lanzar]'), i = S.panel.querySelector('.pb-info'), tb = S.espera > 0 ? `Lista en ${S.espera} s` : 'LANZAR', ti = S.espera > 0 ? 'La sala se está recargando' : S.punto ? `Cae a los ${vista.init.bomba.aviso} s y elimina a TODOS los que sigan en el círculo, también a los tuyos` : 'Elige un punto del mapa'; b.disabled = S.espera > 0 || !S.punto; if (b.textContent !== tb) b.textContent = tb; if (i.textContent !== ti) i.textContent = ti;
}
