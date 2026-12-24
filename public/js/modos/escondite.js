// ============================================================
//  modos/escondite.js — Escondite de objetos (lo que ve cada móvil)
// ============================================================
import * as D from '../mundo3d.js';
import { mapaEscondite, modeloCosa } from '../mapas-mini3d.js';
import { OBJETOS, TIRO, altoObj } from '../compartido/escondite.mjs';
import { mano } from '../avatar3d-gestos.js';
import { sonido, vibrar } from '../audio.js';

const { THREE, M, m, R3 } = D, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const { alEstado, crearPrediccion, pasoPropio, reconciliar, dibujarEspecial } = D;
const busco = (vista) => { const yo = D.mio(vista); return !yo || !!yo.bu; };

// el lanzador de pintura de los buscadores
let _arma = null;
export function modeloLanzador() { if (!_arma) { const g = new THREE.Group(), L = (c) => new THREE.MeshLambertMaterial({ color: c }), P = (geo, c, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, L(c)); o.position.set(x, y, z); o.rotation.z = rz; g.add(o); }; P(new THREE.BoxGeometry(0.46, 0.13, 0.1), 0xff8c2a, 0.1, 0.03, 0); P(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 12), 0x3a4048, 0.44, 0.05, 0, Math.PI / 2); P(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 12), 0x4cc9f0, 0.62, 0.05, 0, Math.PI / 2); P(new THREE.BoxGeometry(0.09, 0.2, 0.08), 0x3a4048, -0.06, -0.12, 0, -0.25); P(new THREE.SphereGeometry(0.12, 14, 10), 0x4cc9f0, 0.02, 0.18, 0); P(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 10), 0xffffff, 0.02, 0.1, 0); P(new THREE.BoxGeometry(0.14, 0.1, 0.07), 0x3a4048, 0.28, -0.06, 0); _arma = M.pintada(g); } return _arma(); }

export function iniciar(vista) {
  const op = {
    construir: (E, mapa) => mapaEscondite(E, mapa), dist: 4.4, alto: 1.3, lado: 0, incl: -0.22, limite: 1.0, fov: 66, botonesMirar: ['a'], raton: true, yAvisos: 0.37, sens: 0.0064, dentro: true, cristal: true, cristalYo: true, sube: 3.4, subeM: 2.1, subeG: 0.6,
    clave: (d) => `${d.bu}|${d.ob}|${busco(vista) ? 1 : 0}`, modelo: (v, d) => { if (d.bu || !d.ob) return null; const g = modeloCosa(d.ob); if (!busco(vista) && d.id !== vista.miId) { const n = M.cartelNombre(D.nombreDe(vista, d.id), '#9fe8ff'); n.scale.multiplyScalar(0.62); n.position.y = m(altoObj(d.ob)) + 0.5; g.add(n); g.userData.nombreSp = n; } return g; },
    mira: (d, yo, B) => (d.bu ? (yo ? B.mira.giro : d.r) : d.ag), ver: (d) => !(d.bu && d.fu), siempre: (d) => !d.bu, postura, antes, despues, hud: pintarHud, alQuitar: (v, g) => { if (g.userData.lanz) v.ban.E.mundo.remove(g.userData.lanz); },
  };
  const B = D.iniciar(vista, op); B.pistas = []; B.manchas = []; B.manchados = 0;
}
function antes(vista, f, yo, yoD) { const op = vista.ban.op, b = !!(yoD && yoD.bu); op.lado = b ? TIRO.LADO : 0; op.alto = b ? TIRO.ALTO : 1.35; op.dist = b ? 3.7 : 4.4; op.sube = b ? 0 : 3.4; op.cristalYo = !b; }

const _h = new THREE.Vector3();
function postura(vista, g, p, d, dt, t, soyYo) {
  const u = g.userData;
  if (!d.bu) { const v = Math.hypot(p.vx, p.vy); u.paso = v > 35 && !d.an ? (u.paso || 0) + dt * 13 : 0; g.position.y += Math.abs(Math.sin(u.paso)) * 0.1; g.rotation.z = Math.sin(u.paso) * 0.07; g.rotation.x = Math.cos(u.paso * 0.5) * (u.paso ? 0.03 : 0); u.cre = busco(vista) ? 1 : Math.min(1, (u.cre ?? 0) + dt * 4); const k = 1 - (1 - u.cre) ** 3; g.scale.setScalar(0.25 + 0.75 * k); return; }
  const J = u.J; if (!J) return; const inc = soyYo ? vista.ban.mira.incl : d.p, re = d.ti ? 0.08 : 0, y = 0.2 + inc * 0.45; mano(J, 1, V(0.44 - re, y, 0.1), V(-0.3, -1, 0.7), V(1, inc, 0), V(0, 0, -1)); mano(J, 0, V(0.56 - re, y + 0.02, 0.02), V(-0.2, -1, -0.8), V(1, inc, 0), V(0, 1, 0)); J.cuello.rotation.z = inc * 0.5; J.torso.rotation.y = 0;
  if (!u.lanz) { u.lanz = modeloLanzador(); vista.ban.E.mundo.add(u.lanz); } g.updateWorldMatrix(true, true); J.munecaD.getWorldPosition(_h); const a = -g.rotation.y; u.lanz.visible = g.visible; u.lanz.position.copy(_h).add(V(Math.cos(a) * 0.1, 0.06, Math.sin(a) * 0.1)); u.lanz.rotation.set(0, g.rotation.y, inc, 'YXZ');
}

function despues(vista, f, yo, yoD, dt, t) {
  const B = vista.ban, E = B.E; for (const [, g] of B.modelos) if (g.userData.lanz && !g.visible) g.userData.lanz.visible = false;
  B.pistas = B.pistas.filter((q) => (q.t += dt) < q.dura);
  // corazón acelerado si un buscador está muy cerca
  if (yoD && !yoD.bu && yo && f.fa === 'buscar') { let md = 1e9; for (const q of f.j) if (q.bu && !q.fu) md = Math.min(md, Math.hypot(q.x - yo.x, q.y - yo.y)); B.cerca = md; if (md < 420) { B.tLat = (B.tLat || 0) - dt; if (B.tLat <= 0) { B.tLat = 0.45 + md / 420 * 0.75; sonido.latido(0.5 * (1 - md / 520)); } } } else B.cerca = 1e9; void E; void t;
}

function pintarHud(ctx, vista, f, yo, yoD, W, H, dt, t) {
  const u = Math.min(W, H), B = vista.ban; if (!yoD) return; const b = !!yoD.bu, l = [...f.j].sort((a, q) => a.bu - q.bu);
  if (b && f.fa === 'esconder') {        // los buscadores no ven nada: a contar
    const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.6); g.addColorStop(0, '#2b2a55'); g.addColorStop(1, '#0d0d1f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); M.rotulo(ctx, '🙈', W / 2, H * 0.3, u * 0.2, '#ffffff'); M.rotulo(ctx, 'Tápate los ojos: se están escondiendo', W / 2, H * 0.5, u * 0.06, '#ffd23f'); M.rotulo(ctx, String(f.tiempo ?? ''), W / 2, H * 0.67, u * 0.15, '#ffffff'); M.rotulo(ctx, 'Uno de los muebles va a ser mentira. Si disparas a uno de verdad, pierdes vida', W / 2, H * 0.82, u * 0.036, '#cfd3e6'); return;
  }
  D.caras(ctx, vista, l.map((q) => ({ id: q.id, fuera: !!q.fu, marca: q.bu ? '🔎' : '🪑' })), W, 74, W < 700 ? 10 : 12);
  if (f.f !== 'juego') return;
  if (b) {
    if (yoD.fu) { ctx.fillStyle = 'rgba(20,10,20,0.6)'; ctx.fillRect(0, 0, W, H); M.rotulo(ctx, `Has disparado a demasiados muebles inocentes`, W / 2, H * 0.4, u * 0.055, '#ff6a5a'); M.rotulo(ctx, `Vuelves en ${yoD.fu} s`, W / 2, H * 0.52, u * 0.07, '#ffffff'); return; }
    if (yoD.pa) { M.rotulo(ctx, '¡Ahora buscas tú!', W / 2, H * 0.45, u * 0.09, '#ffd23f'); return; }
    const cx = W / 2, cy = H / 2; ctx.save(); for (const [c, w] of [['rgba(20,20,36,0.6)', 5], [yoD.ti ? '#ffd23f' : '#ffffff', 2.4]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(cx + x * 9, cy + y * 9); ctx.lineTo(cx + x * 18, cy + y * 18); } ctx.stroke(); } ctx.restore();
    // vida
    const bw = Math.min(260, W * 0.34), x0 = (W - bw) / 2, y0 = H - 26; ctx.fillStyle = 'rgba(20,20,36,0.7)'; ctx.fillRect(x0 - 3, y0 - 3, bw + 6, 18); ctx.fillStyle = yoD.vi > 50 ? '#7ae582' : yoD.vi > 25 ? '#ffd23f' : '#ff5a4a'; ctx.fillRect(x0, y0, bw * yoD.vi / 100, 12); M.rotulo(ctx, `❤ ${yoD.vi}`, W / 2, y0 + 6, 13, '#ffffff');
    if (B.escaner && (B.escaner.t += dt) < 4) M.rotulo(ctx, B.escaner.n ? `📡 Hay ${B.escaner.n} cerca de ti` : '📡 Por aquí no hay nadie', W / 2, H * 0.3, u * 0.05, B.escaner.n ? '#7dff9a' : '#cfd3e6', Math.min(1, 4 - B.escaner.t));
  } else {
    const O = OBJETOS[yoD.ob], busc = f.fa === 'buscar'; M.rotulo(ctx, `${O.nombre.toUpperCase()}  ${'❤'.repeat(Math.max(0, yoD.hp))}`, W / 2, H - u * 0.115, u * 0.048, '#9fe8ff'); M.rotulo(ctx, yoD.an ? '⚓ Anclado: no te muevas' : 'Colócate y pulsa ANCLAR', W / 2, H - u * 0.055, u * 0.036, yoD.an ? '#7dff9a' : '#ffd23f');
    if (!busc) M.rotulo(ctx, 'Acércate a un objeto y pulsa COPIAR', W / 2, H * 0.3, u * 0.042, '#ffffff', 0.9); else { if (yoD.ru <= 5) M.rotulo(ctx, `🔔 Ruidito en ${yoD.ru}…`, W / 2, H * 0.3, u * 0.044, '#ffb03a', 0.95); if (B.cerca < 420) D.vineta(ctx, W, H, '255,60,40', 0.4 * (1 - B.cerca / 420)); }
    // dónde están los buscadores (solo una flecha si no se ven)
    if (busc) for (const q of f.j) if (q.bu && !q.fu && yo && Math.hypot(q.x - yo.x, q.y - yo.y) < 700) D.flecha(ctx, vista, q.x, q.y, 2.3, W, H, '🔎', '#ff6a5a', { soloFuera: true });
  }
  for (const q of B.pistas) if (b) { ctx.save(); ctx.globalAlpha = Math.min(1, (q.dura - q.t) * 1.5); D.flecha(ctx, vista, q.x, q.y, 1.1, W, H, '♪', '#ffd23f'); ctx.restore(); }
}

const RUIDO = { silla: 'toc', taburete: 'toc', caja: 'toc', barril: 'toc', libros: 'clic', maleta: 'clic', cubo: 'timbre', papelera: 'timbre', regadera: 'timbre', farolillo: 'timbre', lampara: 'timbre', jarron: 'timbre', buzon: 'timbre', pelota: 'boing', seta: 'boing', gnomo: 'silbido', tele: 'zap', colmena: 'zap' };
function nota(vista, e, txt, col) { const s = D.emoji(txt, 0.7); s.position.set(m(e.x), m(e.z || 0) + 1.5, m(e.y)); R3.fx(vista, [s], 1.4, (q) => { s.position.y += 0.012; s.material.opacity = 1 - q / 1.4; }, true); R3.chispazo(vista, e.x, e.y, (e.z || 0) + 20, col, 6, 0.22); }
export function efecto(vista, e) {
  if (!vista.ban) return true; const soyYo = e.id === vista.miId, n = e.id ? D.nombreDe(vista, e.id) : '', v = e.x !== undefined ? D.cerca(vista, e.x, e.y, 1500) : 1, B = vista.ban, b = busco(vista);
  switch (e.t) {
    case 'ronda': if (e.datos) { Object.assign(vista.init, e.datos); const f = B.foto; iniciar(vista); D.alEstado(vista, f); } if (e.de > 1) D.aviso(vista, `Ronda ${e.n} de ${e.de}`, '#ffd23f', 2.2); { const yo = D.mio(vista); if (yo && !yo.bu) D.aviso(vista, '¡Escóndete! Tienes 30 segundos', '#7dff9a', 3); } return true;
    case 'ya': sonido.campana(0.8); D.aviso(vista, b ? '¡A BUSCAR!' : '¡YA BUSCAN! QUIETO', b ? '#ffd23f' : '#ff6a5a', 1.6, true); if (!b) vibrar([60, 60, 60]); return true;
    case 'cambia': if (soyYo || !b) { sonido.atrapa(soyYo ? 1 : v * 0.4); R3.chispazo(vista, e.x, e.y, (e.z || 0) + 10, 0x9fe8ff, 14, 0.35); } if (soyYo) D.aviso(vista, `Ahora eres: ${OBJETOS[e.o].nombre}`, '#9fe8ff', 1.8); return true;
    case 'nada': if (soyYo) { sonido.toc(0.5); D.aviso(vista, e.c ? 'Ya has gastado tus 2 cambios' : 'No hay ningún objeto distinto cerca', '#ffffff', 1.6); } return true;
    case 'ancla': if (soyYo) { sonido.toc(0.8); vibrar(20); } return true;
    case 'ruido': case 'silbo': { const s = e.t === 'silbo' ? 'silbido' : RUIDO[e.o] || 'toc'; if (v > 0.02 || soyYo) sonido[s]?.(Math.max(soyYo ? 0.6 : 0, v)); if (soyYo) { D.aviso(vista, e.t === 'silbo' ? '🎵 +1 punto por silbar' : '🔔 ¡Has hecho ruido!', '#ffb03a', 1.6); nota(vista, e, '🎵', 0xffd23f); } else if (b && v > 0.05) { const q = e.t === 'silbo' ? 40 : 70; B.pistas.push({ x: e.x + (Math.random() - 0.5) * q, y: e.y + (Math.random() - 0.5) * q, t: 0, dura: e.t === 'silbo' ? 2.4 : 1.6 }); } return true; }
    case 'tiro': {
      sonido.fiu(soyYo ? 0.9 : v * 0.5); sonido.pelotazo((soyYo ? 0.5 : v * 0.35)); const g = B.modelos.get(e.id), o = g && g.userData.lanz ? g.userData.lanz.position : null; if (o) M.trazadora(B.E, o.x * 40, o.z * 40, e.x, e.y, 0x4cc9f0, o.y + 0.05, m(e.z)); R3.chispazo(vista, e.x, e.y, e.z - 16, e.q === 2 ? 0x7dff9a : 0x4cc9f0, 8, 0.28); mancha(vista, e);
      if (e.q === 1) { if (soyYo) { sonido.alarma(); vibrar(60); D.aviso(vista, `❌ Era de verdad: −${TIRO.DANO} de vida`, '#ff6a5a', 1.4); D.temblar(vista, 0.4); } const s = D.emoji('❌', 0.5); s.position.set(m(e.x), m(e.z) + 0.6, m(e.y)); R3.fx(vista, [s], 0.9, (q) => { s.position.y += 0.01; s.material.opacity = 1 - q / 0.9; }, true); } return true; }
    case 'toque': if (soyYo) { D.temblar(vista, 0.9); vibrar([90, 40, 90]); D.aviso(vista, '¡TE HAN DADO! ¡HUYE!', '#ff5a4a', 1.4, true); sonido.crack(); } else if (e.de === vista.miId) { sonido.caja(1); vibrar(50); D.aviso(vista, '¡Ese se ha quejado! ¡Sigue!', '#7dff9a', 1.4); } return true;
    case 'pillado': sonido.gol(); R3.chispazo(vista, e.x, e.y, e.z + 20, 0xffd23f, 26, 0.6); if (soyYo) D.aviso(vista, '¡PILLADO!', '#ff5a4a', 1.6, true); D.aviso(vista, soyYo ? `${D.nombreDe(vista, e.de)} te ha encontrado` : `🔎 ¡${D.nombreDe(vista, e.de)} ha encontrado a ${n}! Era: ${OBJETOS[e.o].nombre}`, '#ffd23f', 3); return true;
    case 'escaner': if (soyYo) { B.escaner = { n: e.n, t: 0 }; sonido.destello(1); } if (soyYo || v > 0.3) { const a = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, side: THREE.DoubleSide, depthWrite: false })); a.position.set(m(e.x), 0.12, m(e.y)); R3.fx(vista, [a], 0.8, (q) => { a.scale.setScalar(0.3 + q / 0.8 * 8.2); a.material.opacity = 1 - q / 0.8; }); } return true;
    case 'fuera': if (!soyYo) D.aviso(vista, `${n} se ha quedado sin vida: 20 s fuera`, '#cfd3e6', 2); else sonido.trombon(); return true;
    case 'gana': sonido.gol(); D.aviso(vista, e.s ? '🪑 ¡GANAN LOS ESCONDIDOS!' : '🔎 ¡LOS HAN PILLADO A TODOS!', '#ffd23f', 3.4, true); if (e.s && e.l.length) D.aviso(vista, `Se han salvado: ${e.l.map((q) => D.nombreDe(vista, q)).join(', ')}`, '#7dff9a', 4.5); return true;
    default: return true;
  }
}
// manchas de pintura que se quedan (como mucho 40)
let geoM = null; function mancha(vista, e) { const B = vista.ban; geoM = geoM || new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2); if (e.z > 4) return; const o = new THREE.Mesh(geoM, new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.75, depthWrite: false })); o.scale.setScalar(0.12 + Math.random() * 0.1); o.position.set(m(e.x), 0.02 + Math.random() * 0.01, m(e.y)); B.E.mundo.add(o); B.manchas.push(o); if (B.manchas.length > 40) B.E.mundo.remove(B.manchas.shift()); }

export function ocultarMandos(vista) { const f = vista.ban && vista.ban.foto; if (!f || f.f === 'fin') return true; const yo = D.mio(vista); return !!(yo && yo.bu && f.fa === 'esconder'); }
export function hud(vista) { const f = vista.ban.foto; if (!f) return ''; return `<span style="color:#9fe8ff">🪑 ${f.j.filter((q) => !q.bu).length}</span><span class="guion">·</span><span style="color:#ff8a7a">🔎 ${f.j.filter((q) => q.bu).length}</span>${vista.init.rondas > 1 ? `<span class="meta">Ronda ${f.ro}/${vista.init.rondas}</span>` : ''}`; }
export function estadoBotones(vista) { const f = vista.ban.foto, yo = D.mio(vista); if (!yo) return null; if (yo.bu) return { a: { texto: 'DISPARAR', apagado: !!yo.fu }, b: { texto: 'SALTAR' }, c: { texto: '📡\nESCÁNER', recarga: yo.te / 22, resaltado: !yo.te }, d: { oculto: true } }; const b = f.fa === 'buscar'; return { a: { texto: yo.an ? '⚓\nSOLTAR' : '⚓\nANCLAR', resaltado: !yo.an && Math.hypot(yo.vx, yo.vy) < 0.4 }, b: { texto: 'SALTAR' }, c: { texto: b ? `COPIAR\n(${yo.ch})` : 'COPIAR', apagado: b && !yo.ch }, d: { texto: '🎵\nSILBAR', recarga: yo.ts / 12, oculto: !b } }; }
