// ============================================================
//  mundo3d.js — La base de los minijuegos nuevos en 3D
//  (patata bomba, balón prisionero, escondite, el topo, asedio)
// ------------------------------------------------------------
//  Aquí está lo que comparten:
//    · predicción de tu personaje (compartido/mini.mjs)
//    · los demás, con su outfit, animados y sin dibujar lo tapado
//    · cámara por detrás que no se mete en las paredes (o en primera persona)
//    · avisos grandes, cuenta atrás, caras de los que quedan, mirilla…
//  Cada juego le pasa sus opciones en «iniciar» (op) y dibuja lo suyo
//  en op.antes / op.despues / op.hud.
// ============================================================
import * as M from './motor3d.js';
import * as R3 from './royale3d.js';
import { girarEntrada } from './compartido/fps.mjs';
import { BAN, rayoMapa, sueloBan } from './compartido/bandera.mjs';
import { pasoMini, pasoFantasma, moverCajas } from './compartido/mini.mjs';
import { fotoCara } from './personaje.js';
import { sonido, vibrar } from './audio.js';

export const { THREE } = M, m = M.m, V = (x, y, z) => new THREE.Vector3(x, y, z);
export { M, R3, BAN, rayoMapa, sueloBan };
export const corto = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const info = (vista, id) => vista.jugadoresSala.get(id) || { color: '#cccccc', nombre: '?' };
export const nombreDe = (vista, id) => info(vista, id).nombre;
export const mio = (vista) => { const f = vista.ban && vista.ban.foto; return (f && f.mapa.get(vista.miId)) || null; };

// ============================================================
//  Empezar
//  op: { construir(E, mapa, vista) -> cajas sueltas, dist, alto, lado, limite, sens, raton, botonesMirar, primera(d),
//        vestir(g, info, d), clave(d), postura(vista, g, p, d, dt, t), mira(d) -> ángulo, ver(d), color(d), mult(d),
//        dash (botón), antes, despues, hud, incl }
// ============================================================
export function iniciar(vista, op) {
  const E = M.escena3d(), I = vista.init;
  const B = vista.ban = { E, op, mira: { giro: 0, incl: op.incl ?? -0.1 }, foto: null, modelos: new Map(), giros: new Map(), avisos: [], letrero: null, temblor: 0, dist: op.dist || 5, zCam: null, primera: true, R: { fx: [] }, linea: [], sueltas: [], sitio: -1 };
  E.mano.visible = false; E.mano.clear?.(); B.sueltas = op.construir(E, I.mapa, vista) || [];
  M.controlMirar(vista, B.mira, { botonesMirar: op.botonesMirar || [], raton: !!op.raton, limite: op.limite || 0.75, sensibilidad: op.sens || 0.0068, factor: op.factor, rueda: op.rueda, zonaMapa: op.zonaMapa, alTocarMapa: op.alTocarMapa });
  return B;
}

export function alEstado(vista, foto) {
  const B = vista.ban; B.foto = foto; const yo = mio(vista);
  // al empezar (o si me recolocan), la cámara mira hacia donde toca
  if (yo && yo.ns !== B.sitio) { B.sitio = yo.ns; B.mira.giro = yo.gi; B.mira.incl = B.op.incl ?? -0.1; B.zCam = null; B.camV = null; vista.extraEntrada = { r: B.mira.giro, p: B.mira.incl }; vista.enviarEntradaAhora?.(); }
  B.op.alEstado?.(vista, foto, yo);
}

// ============================================================
//  Predicción de mi personaje
// ============================================================
export function crearPrediccion(vista, yo) { return { x: yo.x, y: yo.y, z: yo.z, vx: yo.vx, vy: yo.vy, vz: yo.vz || 0, suelo: yo.su < 0 ? null : yo.su, antB: !!vista.entrada?.b?.b, antDash: true, cdDash: yo.cd || 0, empujon: 0, mult: yo.mul || 1, quieto: !!yo.q, esc: false, sinEsc: 0, ns: yo.ns }; }
export function pasoPropio(vista, p, entrada, dt) {
  const B = vista.ban, yo = mio(vista), op = B.op, b = vista.entrada.b || {}; if (!yo) return;
  if (vista.init.mapa.moviles) moverCajas(vista.init.mapa, vista.tiempoJuegoAhora());
  if (yo.fa) { const e = girarEntrada({ x: entrada.x, y: entrada.y, b: !!b.b }, B.mira.giro); pasoFantasma(p, e, vista.init.mapa, dt); return; }
  p.mult = op.mult ? op.mult(yo) : yo.mul; p.quieto = !!yo.q;
  const ent = girarEntrada({ x: entrada.x, y: entrada.y, b: !!b.b }, B.mira.giro); ent.dash = op.dash ? !!b[op.dash] : false; if (op.antesDePaso) op.antesDePaso(vista, p, ent, yo, dt);
  for (const s of pasoMini(p, ent, op.mapaDe ? op.mapaDe(vista, yo) : vista.init.mapa, dt, op.fisica || {})) { if (s === 'salto') sonido.boing(0.45); if (s === 'aterriza') sonido.toc(0.6); if (s === 'dash') { sonido.fiu(0.7); vibrar(20); } if (s === 'muelle') sonido.boing(0.9); }
}
export function reconciliar(vista, p, yo, h) {
  const ex = yo.x - h.x, ey = yo.y - h.y, ez = yo.z - (h.z ?? p.z), err = Math.hypot(ex, ey);
  if (err > 140 || Math.abs(ez) > 110 || yo.ns !== p.ns) { const { antB, antDash } = p; Object.assign(p, crearPrediccion(vista, yo), { antB, antDash }); vista.historial = []; return; }
  if (yo.fa) { p.x += ex * 0.15; p.y += ey * 0.15; p.z += ez * 0.2; return; }
  // me han dado un empujón: manda el servidor un momento
  const k = yo.em && !(p.empujon > 0) ? 0.35 : err > 40 ? 0.3 : 0.1; p.x += ex * k; p.y += ey * k; if (yo.em && !(p.empujon > 0)) { p.vx = yo.vx; p.vy = yo.vy; if (yo.su < 0 && p.suelo !== null) { p.suelo = null; p.vz = yo.vz; } } for (const q of vista.historial) { q.x += ex * k; q.y += ey * k; }
  if (Math.abs(ez) > 40 && yo.su >= 0 && p.suelo !== null) { p.z = yo.z; p.suelo = yo.su; }
}

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const B = vista.ban, E = B.E, f = B.foto, op = B.op; if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000, yoD = mio(vista), yo = estado.jugadores.find((q) => q.id === vista.miId) || null;
  if (vista.init.mapa.moviles && !vista.pred) moverCajas(vista.init.mapa, vista.tiempoJuegoAhora()); for (const s of B.sueltas) { const r = vista.init.mapa.cajas[s.i]; if (r) s.g.position.set(m(r.x), 0, m(r.y)); }
  op.antes?.(vista, f, yo, yoD, dt, t, estado);
  personajes(vista, estado, f, dt, t);
  camara(vista, yo, yoD, dt, t, estado);
  op.despues?.(vista, f, yo, yoD, dt, t, estado);
  R3.pasoFx(vista, dt); M.actualizarEfectos(E, dt); M.renderizar(E, W, H);
  ctx.clearRect(0, 0, W, H); op.hud?.(ctx, vista, f, yo, yoD, W, H, dt, t); avisos(ctx, vista, f, W, H, dt, t);
  return true;
}

const geoSombra = new THREE.CircleGeometry(0.42, 18).rotateX(-Math.PI / 2);
function personajes(vista, estado, f, dt, t) {
  const B = vista.ban, E = B.E, op = B.op, mapa = vista.init.mapa, vistos = new Set();
  for (const p of estado.jugadores) {
    const d = f.mapa.get(p.id); if (!d) continue; vistos.add(p.id); const soyYo = p.id === vista.miId, clave = op.clave ? String(op.clave(d)) : '';
    let g = B.modelos.get(p.id);
    if (g && g.userData.clave !== clave) { quitar(vista, g); B.modelos.delete(p.id); g = null; }
    if (!g) {
      const i = info(vista, p.id), propio = op.modelo && op.modelo(vista, d, i);
      if (propio) g = propio; else { g = M.crearPersonaje(i.color, i.nombre, soyYo ? '#ffd23f' : op.color ? op.color(d) : '#ffffff', i.quien); if (op.vestir) op.vestir(g, i, d); else M.vestirJugador(g, i, op.color ? op.color(d) : i.color); const s = new THREE.Mesh(geoSombra, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); g.userData.sombra = s; E.mundo.add(s); if (g.userData.nombreSp) { g.userData.nombreSp.scale.multiplyScalar(0.62); g.userData.nombreSp.position.y = 2.1; } }
      g.userData.clave = clave; g.userData.propio = !!propio; E.mundo.add(g); B.modelos.set(p.id, g);
    }
    const u = g.userData, primera = soyYo && (B.enPrimera || (!B.camLejos && B.camV)), cam = E.camera.position, tapado = !soyYo && !(op.siempre && op.siempre(d)) && (Math.hypot(m(p.x) - cam.x, m(p.y) - cam.z) < 1.5 && Math.abs(m(p.z || 0) + 1 - cam.y) < 1.8 || R3.tapado(vista, u, p, t)), ver = !primera && !tapado && !(op.ver && !op.ver(d, soyYo));
    g.visible = ver; if (u.sombra) u.sombra.visible = ver; if (u.nombreSp) u.nombreSp.visible = !soyYo && !(op.sinNombre && op.sinNombre(d));
    g.position.set(m(p.x), m(p.z || 0), m(p.y)); if (!ver) { B.giros.set(p.id, d.r); continue; }
    // hacia dónde mira: a donde apunta (si el juego lo dice) o a donde anda
    const vel = Math.hypot(p.vx, p.vy), pm = soyYo && vista.pred && !vista.pred.siguiendoServidor ? vista.pred : null, fijo = op.mira ? op.mira(d, soyYo, B) : null; let a = B.giros.get(p.id) ?? d.gi ?? 0;
    const obj = fijo !== null && fijo !== undefined ? fijo : vel > 35 ? Math.atan2(p.vy, p.vx) : a; a = corto(a + corto(obj - a) * Math.min(1, dt * (fijo != null ? 16 : 12))); B.giros.set(p.id, a); g.rotation.y = -a;
    const aire = (pm ? pm.suelo === null : d.su < 0);
    if (!u.propio) { M.animarPersonaje(g, aire || d.q ? 0 : vel / 40, dt); if (aire) saltando(u, pm ? pm.vz : d.vz || 0); else if ((pm ? pm.empujon > 0 : d.em) && u.J) { u.J.torso.rotation.z = -0.5; u.J.hombroI.rotation.z = -0.9; u.J.hombroD.rotation.z = -0.9; } }
    if (op.cristal) { const dc = Math.hypot(m(p.x) - cam.x, m(p.y) - cam.z, m(p.z || 0) + 1 - cam.y), di = soyYo ? 0 : B.dist; transparente(g, soyYo ? (op.cristalYo ? Math.max(0.28, Math.min(1, (dc - 1.1) / 1.5)) : 1) : dc < di - 0.3 ? Math.max(0.16, Math.min(1, (dc - 1.6) / 2.2)) : 1); }
    op.postura?.(vista, g, p, d, dt, t, soyYo); if (u.real) u.real.actualizar?.();
    if (u.sombra) { const z = sueloBan(mapa, p.x, p.y, (p.z || 0) + 10); u.sombra.position.set(m(p.x), m(z) + 0.025, m(p.y)); u.sombra.scale.setScalar(Math.max(0.4, 1 - ((p.z || 0) - z) / 320)); }
    if (u.nombreSp && u.nombreSp.isSprite) { const c = E.camera.position, q = c.distanceTo(g.position); if (!u.nomEsc) u.nomEsc = u.nombreSp.scale.clone(); u.nombreSp.scale.copy(u.nomEsc).multiplyScalar(Math.max(0.35, Math.min(2.4, q / 7))); }
  }
  for (const [id, g] of B.modelos) if (!vistos.has(id)) { quitar(vista, g); B.modelos.delete(id); }
}
// Poner un personaje medio transparente (k = 1: normal). Los materiales se copian solo si hace falta
export function transparente(g, k) {
  const u = g.userData; if (k > 0.985) { if (u.crist) { g.traverse((o) => { if (o.userData.matN) o.material = o.userData.matN; }); u.crist = false; } return; }
  const copia = (q) => { const n = q.clone(); n.transparent = true; n.userData.op0 = q.opacity ?? 1; return n; };
  if (!u.crist) { u.crist = true; g.traverse((o) => { if (!o.material || o.isSprite) return; if (!o.userData.matN) { o.userData.matN = o.material; o.userData.matC = Array.isArray(o.material) ? o.material.map(copia) : copia(o.material); } o.material = o.userData.matC; }); }
  if (Math.abs((u.cristK ?? -1) - k) < 0.02) return; u.cristK = k; g.traverse((o) => { if (o.userData.matC && !o.isSprite) for (const q of Array.isArray(o.userData.matC) ? o.userData.matC : [o.userData.matC]) q.opacity = q.userData.op0 * k; });
}
function quitar(vista, g) { const E = vista.ban.E; E.mundo.remove(g); if (g.userData.sombra) E.mundo.remove(g.userData.sombra); vista.ban.op.alQuitar?.(vista, g); }
export function saltando(u, vz) { const J = u.J; if (!J) return; const s = Math.max(-1, Math.min(1, vz / 500)); J.hombroI.rotation.set(-0.5, 0, 1.3 + s * 0.8); J.hombroD.rotation.set(0.5, 0, 1.0 + s * 0.8); J.codoI.rotation.z = J.codoD.rotation.z = 0.5; J.musloI.rotation.z = 0.7 + s * 0.3; J.rodillaI.rotation.z = -1.0 - s * 0.3; J.musloD.rotation.z = -0.1 + s * 0.3; J.rodillaD.rotation.z = -0.75; }

// ---------- cámara: por detrás y sin atravesar nada; o en primera persona ----------
const _d = { x: 0, y: 0, z: 0 }, _q = new THREE.Vector3();
export function camara(vista, yo, yoD, dt, t, estado) {
  const B = vista.ban, E = B.E, op = B.op, mapa = vista.init.mapa; let q = yo, giro = B.mira.giro, incl = B.mira.incl;
  const sigo = op.sigue ? op.sigue(vista, yoD, estado) : null; if (sigo) q = sigo; if (!q) return;      // eliminado: mira a otro
  B.enPrimera = !sigo && !!(op.primera && op.primera(yoD));
  B.zCam = B.zCam === null || Math.abs(B.zCam - (q.z || 0)) > 260 ? q.z || 0 : B.zCam + ((q.z || 0) - B.zCam) * Math.min(1, dt * 11);
  if (B.enPrimera) { M.ponerCamara(E, q.x, q.y, giro, incl, 1.55, q.z || 0); B.camV = null; } else {
    const dist = (op.distAhora ? op.distAhora(vista, yoD) : op.dist) || 5, alto = (op.altoAhora ? op.altoAhora(vista, yoD) : op.alto) ?? 1.75, lado = op.lado || 0, ci = Math.cos(incl), si = Math.sin(incl);
    // el punto al que mira (la cabeza, un poco al hombro) y de ahí hacia atrás
    const hx = q.x + -Math.sin(giro) * lado * 40, hy = q.y + Math.cos(giro) * lado * 40, hz = B.zCam + alto * 40; _d.x = -Math.cos(giro) * ci; _d.y = -Math.sin(giro) * ci; _d.z = -si;
    let L = dist * 40; L = Math.min(L, Math.max(26, rayoMapa(mapa, q.x, q.y, hz, _d, L + 14) - 14)); if (_d.z < 0) L = Math.min(L, Math.max(26, (hz - 12) / -_d.z));
    B.dist = L < B.dist * 40 ? L / 40 : B.dist + (L / 40 - B.dist) * Math.min(1, dt * 5);
    _q.set(m(hx + _d.x * B.dist * 40), m(hz + _d.z * B.dist * 40), m(hy + _d.y * B.dist * 40)); if (op.dentro) { const g = 0.35; _q.x = Math.max(g, Math.min(m(mapa.ancho) - g, _q.x)); _q.z = Math.max(g, Math.min(m(mapa.alto) - g, _q.z)); }
    B.camLejos = B.dist > (B.camLejos === false ? 1.15 : 0.95);
    // con una pared detrás la cámara se queda pegada: entonces sube y mira hacia abajo
    const falta = op.sube ? Math.max(0, Math.min(1, (op.sube - B.dist) / op.sube)) : 0; B.subo = (B.subo || 0) + (falta - (B.subo || 0)) * Math.min(1, dt * 6); if (B.subo > 0.01) _q.y = Math.min(_q.y + B.subo * (op.subeM || 2.4), op.techo || 99);
    if (!B.camV || B.camV.distanceTo(_q) > 6) B.camV = _q.clone(); else B.camV.lerp(_q, Math.min(1, dt * 26));
    E.camera.position.copy(B.camV); E.camera.rotation.set(incl - B.subo * (op.subeG || 0.62), -giro - Math.PI / 2, 0);
  }
  if (B.temblor > 0) { B.temblor = Math.max(0, B.temblor - dt * 1.8); const k = B.temblor * 0.16; E.camera.position.x += (Math.random() - 0.5) * k; E.camera.position.y += (Math.random() - 0.5) * k; E.camera.position.z += (Math.random() - 0.5) * k; }
  const fov = (op.fov || 66) - (op.zoom ? op.zoom(vista, yoD) : 0); if (Math.abs(E.camera.fov - fov) > 0.1) { E.camera.fov += (fov - E.camera.fov) * Math.min(1, dt * 10); E.camera.updateProjectionMatrix(); }
}
// a quién mira un eliminado: al de «lista» que haya elegido (B.otro)
export function espectador(vista, estado, vivos) { const B = vista.ban, l = estado.jugadores.filter((q) => vivos(vista.ban.foto.mapa.get(q.id))); if (!l.length) return null; let k = l.findIndex((q) => q.id === B.otro); if (k < 0) { k = 0; B.otro = l[0].id; } return l[k]; }
export function siguienteEspectador(vista, vivos, n = 1) { const B = vista.ban, l = B.foto.j.filter(vivos); if (!l.length) return; const k = l.findIndex((q) => q.id === B.otro); B.otro = l[(k + n + l.length) % l.length].id; }

// ============================================================
//  Lo que se pinta encima
// ============================================================
export function aviso(vista, txt, color = '#ffffff', dura = 2.2, grande = false) { const B = vista.ban; if (grande) { B.letrero = { txt, color, t: 0, dura }; return; } B.avisos = B.avisos.filter((a) => a.txt !== txt).slice(-2); B.avisos.push({ txt, color, t: 0, dura }); }
export function temblar(vista, k) { vista.ban.temblor = Math.max(vista.ban.temblor, k); }
function avisos(ctx, vista, f, W, H, dt, t) {
  const B = vista.ban, u = Math.min(W, H);
  B.avisos = B.avisos.filter((a) => (a.t += dt) < a.dura); B.avisos.forEach((a, k) => M.rotulo(ctx, a.txt, W / 2, H * (B.op.yAvisos || 0.3) + k * u * 0.062, Math.min(u * 0.046, W / Math.max(12, a.txt.length) * 1.5), a.color, Math.min(1, (a.dura - a.t) * 2.5, a.t * 8)));
  if (B.letrero) { const a = B.letrero; a.t += dt; if (a.t > a.dura) B.letrero = null; else { const s = 1 + Math.max(0, 0.18 - a.t) * 4; M.rotulo(ctx, a.txt, W / 2, H * Math.max(0.42, (B.op.yAvisos || 0) + 0.17), Math.min(u * 0.1, W / Math.max(8, a.txt.length) * 1.5) * s, a.color, Math.min(1, (a.dura - a.t) * 3)); } }
  // cuenta atrás de inicio
  if (f.f === 'cuenta' && f.cu !== undefined) { const n = Math.ceil(f.cu); if (n !== B.ultCuenta) { B.ultCuenta = n; if (n > 0) sonido.toc(1); B.tCuenta = 0; } B.tCuenta = (B.tCuenta || 0) + dt; if (n > 0) M.rotulo(ctx, String(n), W / 2, H * 0.44, u * (0.2 + Math.max(0, 0.2 - B.tCuenta) * 0.5), '#ffd23f', 1); } else B.ultCuenta = 0;
}
// fila de caras arriba en el centro (quién queda). l = [{ id, fuera, color, marca }]
export function caras(ctx, vista, l, W, y, r = 13) {
  const x0 = W / 2 - (l.length - 1) * r * 1.2;
  l.forEach((q, i) => { const x = x0 + i * r * 2.4, inf = info(vista, q.id), fo = !inf.bot && fotoCara(inf.quien); ctx.save(); ctx.globalAlpha = q.fuera ? 0.4 : 1; ctx.fillStyle = q.color || inf.color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = q.id === vista.miId ? '#ffffff' : '#1b1b2f'; ctx.lineWidth = 2; ctx.stroke(); if (fo) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, 7); ctx.clip(); ctx.drawImage(fo, x - r, y - r, r * 2, r * 2); ctx.restore(); } else { ctx.fillStyle = '#1b1b2f'; ctx.font = `bold ${r}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(inf.bot ? '🤖' : (inf.nombre || '?')[0].toUpperCase(), x, y + 0.5); }
    if (q.fuera) { ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.6); ctx.lineTo(x + r * 0.6, y + r * 0.6); ctx.moveTo(x + r * 0.6, y - r * 0.6); ctx.lineTo(x - r * 0.6, y + r * 0.6); ctx.stroke(); } if (q.marca) { ctx.font = `${r * 1.1}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 1; ctx.fillText(q.marca, x + r * 0.75, y + r * 0.75); } ctx.restore(); });
}
// flecha en el borde hacia algo que no se ve (o encima, si se ve). Devuelve la posición en pantalla
const _w = new THREE.Vector3();
export function enPantalla(vista, x, y, z, W, H) { const c = vista.ban.E.camera; _w.set(m(x), z, m(y)).project(c); const det = _w.z > 1; return { x: (_w.x * (det ? -1 : 1) + 1) / 2 * W, y: (1 - _w.y * (det ? -1 : 1)) / 2 * H, detras: det }; }
export function flecha(ctx, vista, x, y, z, W, H, icono, color, op = {}) {
  const q = enPantalla(vista, x, y, z, W, H), mg = 46, dentro = !q.detras && q.x > mg && q.x < W - mg && q.y > mg && q.y < H - mg; let px = q.x, py = q.y;
  if (!dentro) { let dx = q.x - W / 2, dy = q.y - H / 2; if (q.detras) dy = Math.abs(dy) + H * 0.2; const k = Math.min((W / 2 - mg) / Math.abs(dx || 1), (H / 2 - mg) / Math.abs(dy || 1)); px = W / 2 + dx * k; py = H / 2 + dy * k; ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(dy, dx)); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(13, -9); ctx.lineTo(13, 9); ctx.fill(); ctx.restore(); }
  if (dentro && op.soloFuera) return q; ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = 'rgba(20,20,36,0.7)'; ctx.beginPath(); ctx.arc(px, py, 14, 0, 7); ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke(); ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(icono, px, py + 1); if (op.txt) { ctx.font = 'bold 11px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#1b1b2f'; ctx.strokeText(op.txt, px, py + 23); ctx.fillText(op.txt, px, py + 23); } ctx.restore(); return q;
}
// dibujo de un emoji (o un texto) como cartel dentro del mundo
const _emo = new Map();
export function emoji(txt, tam = 0.7) { if (!_emo.has(txt)) { const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'); c.font = '70px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 48, 54); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.eterna = true; _emo.set(txt, t); } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _emo.get(txt), transparent: true, depthWrite: false })); s.scale.setScalar(tam); return s; }
// lista de cosas del servidor -> objetos 3D (crear, poner en su sitio y quitar)
export function lista(vista, tabla, filas, crear, poner) { const E = vista.ban.E, hay = new Set(); for (const q of filas || []) { hay.add(q[0]); let o = tabla.get(q[0]); if (!o) { o = crear(q); E.mundo.add(o); tabla.set(q[0], o); } poner(o, q); } for (const [id, o] of tabla) if (!hay.has(id)) { E.mundo.remove(o); tabla.delete(id); } }
export const cerca = (vista, x, y, R = 1400) => { const c = vista.ban.E.camera.position; return Math.max(0, 1 - Math.hypot(x / 40 - c.x, y / 40 - c.z) * 40 / R); };

// un eliminado: su mismo personaje, transparente y con una sábana de fantasma
export function fantasma(vista, d, i) {
  const g = M.crearPersonaje(i.color, `👻 ${i.nombre}`, d.id === vista.miId ? '#ffd23f' : '#ffffff', i.quien); M.vestirJugador(g, i); M.animarPersonaje(g, 0, 0.01);
  g.traverse((o) => { if (o.material && !o.isSprite) { const tr = (q) => { const n = q.clone(); n.transparent = true; n.opacity = Math.min(0.4, q.opacity); n.depthWrite = false; return n; }; o.material = Array.isArray(o.material) ? o.material.map(tr) : tr(o.material); } });
  const s = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 14, 1, true), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); s.position.y = 0.2; s.rotation.x = Math.PI; g.add(s); g.userData.esFantasma = true; if (g.userData.nombreSp) { g.userData.nombreSp.scale.multiplyScalar(0.62); g.userData.nombreSp.position.y = 2.1; } return g;
}
// objetos que se cogen: el dibujo flotando y girando sobre un aro de luz
export function premio(icono, color = 0xffd23f, tam = 0.8) { const g = new THREE.Group(), s = emoji(icono, tam); s.position.y = 0.85; g.add(s); const a = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); a.position.y = 0.05; g.add(a); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 1.5, 18, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); l.position.y = 0.75; g.add(l); g.userData.s = s; return g; }
// borde de la pantalla de un color (peligro)
export function vineta(ctx, W, H, color, k) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},${k})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }

// foto de un modelo (para tarjetas): se dibuja una vez con la misma tarjeta gráfica y se guarda
const _fotos = new Map();
export function fotoModelo(E, clave, crear, { W = 240, H = 150, giro = [0.18, -0.55, 0], margen = 0.56 } = {}) {
  if (_fotos.has(clave)) return _fotos.get(clave); const r = E.renderer, ob = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace }), sc = new THREE.Scene(), g = crear(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 2.4)); const s = new THREE.DirectionalLight(0xffffff, 2.4); s.position.set(-1, 2, 3); sc.add(s); const v = new THREE.Group(); v.add(g); v.rotation.set(...giro); sc.add(v); v.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(v), c = bb.getCenter(new THREE.Vector3()), t = bb.getSize(new THREE.Vector3()), q = Math.max(t.x / W, t.y / H) * margen, cam = new THREE.OrthographicCamera(-W * q, W * q, H * q, -H * q, 0.01, 20); cam.position.set(c.x, c.y, c.z + 6);
  const antes = r.getRenderTarget(), col = new THREE.Color(), alfa = r.getClearAlpha(); r.getClearColor(col); const som = r.shadowMap.needsUpdate; r.setRenderTarget(ob); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam); const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(ob, 0, 0, W, H, px); r.setRenderTarget(antes); r.setClearColor(col, alfa); r.shadowMap.needsUpdate = som; ob.dispose();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); const url = cv.toDataURL(); _fotos.set(clave, url); return url;
}
