// ============================================================
//  modos/patata.js — La patata bomba (lo que ve cada móvil)
// ============================================================
import * as D from '../mundo3d.js';
import { mapaPatata } from '../mapas-mini3d.js';
import { geoBlanda } from '../obra3d.js';
import { sonido, vibrar } from '../audio.js';

const { THREE, M, m, R3 } = D, ICONO = { rayo: '⚡', escudo: '🛡️', capa: '👻' }, COLOR = { rayo: 0xffd23f, escudo: 0x5fc8ff, capa: 0xc9a6ff }, NOMBRE = { rayo: 'Rapidez', escudo: 'Escudo', capa: 'Capa' };
export const { alEstado, crearPrediccion, pasoPropio, reconciliar, dibujarEspecial } = D;

// ---------- la patata: con cara de mala leche, mecha y una luz que parpadea ----------
let _pat = null;
export function modeloPatata() {
  if (!_pat) {
    const g = new THREE.Group(), L = (c) => new THREE.MeshLambertMaterial({ color: c }), pon = (geo, mt, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0, rx = 0) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, 0, rz); g.add(o); return o; };
    const geo = new THREE.SphereGeometry(0.42, 26, 18), P = geo.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), f = 1 + 0.07 * Math.sin(x * 9 + 1) * Math.cos(y * 7) + 0.05 * Math.sin(z * 11 + y * 5); P.setXYZ(k, x * f * 0.94, y * f * 1.2 + x * 0.12, z * f * 0.94); } geo.computeVertexNormals(); const bola = new THREE.SphereGeometry(1, 12, 8), piel = L(0xc98f4e), osc = L(0x8a5a2b), negro = L(0x231a16), blanco = L(0xffffff);
    pon(geo, piel, 0, 0, 0); for (const [x, y, z] of [[0.3, 0.3, 0.22], [-0.28, 0.2, 0.26], [0.1, -0.38, 0.3], [-0.3, -0.2, -0.2], [0.24, 0.05, -0.32], [-0.08, 0.36, -0.24], [0.02, -0.3, -0.34]]) pon(bola, osc, x, y, z, 0.05, 0.035, 0.05);
    // cara (mira hacia +x, como los personajes)
    for (const s of [-1, 1]) { pon(bola, blanco, 0.335, 0.1, s * 0.13, 0.07, 0.1, 0.09); pon(bola, negro, 0.395, 0.09, s * 0.115, 0.03, 0.05, 0.045); const c = pon(new THREE.BoxGeometry(0.06, 0.045, 0.2), negro, 0.37, 0.225, s * 0.13); c.rotation.x = -s * 0.5; }
    pon(new THREE.BoxGeometry(0.05, 0.09, 0.24), negro, 0.36, -0.12, 0); for (const s of [-1, 0, 1]) pon(new THREE.BoxGeometry(0.055, 0.035, 0.05), blanco, 0.365, -0.09, s * 0.075);
    // correa con el temporizador y la mecha
    pon(new THREE.TorusGeometry(0.415, 0.035, 8, 30), negro, 0, -0.26, 0, 0.98, 0.98, 1.6, 0, Math.PI / 2); pon(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12), negro, 0.05, 0.52, 0); pon(new THREE.TorusGeometry(0.12, 0.022, 6, 12, 2.6), L(0xe8d9b0), 0.16, 0.6, 0, 1, 1, 1, 0.5);
    _pat = M.pintada(g);
  }
  const g = _pat(), luz = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); luz.position.set(-0.36, 0.1, 0); g.add(luz); const ch = R3.sprite(R3.texturas().luz, 0xffc24a, { blending: THREE.AdditiveBlending }); ch.position.set(0.22, 0.74, 0); g.add(ch); const hal = R3.sprite(R3.texturas().luz, 0xff3020, { blending: THREE.AdditiveBlending }); g.add(hal); g.userData = { luz, ch, hal }; return g;
}

export function iniciar(vista) {
  const B = D.iniciar(vista, {
    construir: (E, mapa) => mapaPatata(E, mapa), dist: 5.4, alto: 1.9, incl: -0.2, limite: 0.9, fov: 68, dash: 'a', cristal: true, yAvisos: 0.38, botonesMirar: ['a'], raton: false,
    mult: null, fisica: { cdDash: 2.6 }, clave: (d) => (d.fa ? 'f' : 'v'), modelo: (v, d, i) => (d.fa ? D.fantasma(v, d, i) : null),
    antesDePaso: (v, p, e, yo) => { v.ban.op.fisica.cdDash = tengo(v) ? 1.7 : 2.6; void p; void e; void yo; },
    ver: (d, yo) => !(d.ca && !yo && d.v) || Math.random() < 0.12, sinNombre: (d) => !!d.ca, postura, despues, hud: pintarHud,
  });
  B.bombas = new Map(); B.cosas = new Map(); B.escudos = new Map(); B.tBip = 0; vista.esModo3D = true;
}
const tengo = (vista, id = vista.miId) => (vista.ban.foto ? vista.ban.foto.b : []).find((b) => b[1] === id);

// el que la lleva corre con los brazos en alto, sujetándola
function postura(vista, g, p, d, dt, t) {
  const u = g.userData; if (d.fa) { g.position.y += Math.sin(t * 2.4 + p.x) * 0.12; return; }
  if (u.J && tengo(vista, d.id)) { const J = u.J, k = Math.sin(t * 13) * 0.1; J.hombroI.rotation.set(0.12, 0, 2.62 + k); J.hombroD.rotation.set(-0.12, 0, 2.62 - k); J.codoI.rotation.z = J.codoD.rotation.z = 0.75; J.torso.rotation.z = Math.sin(t * 11) * 0.05; }
}

function despues(vista, f, yo, yoD, dt, t, estado) {
  const B = vista.ban, E = B.E, pos = new Map(estado.jugadores.map((q) => [q.id, q])), hay = new Set();
  // las patatas en las cabezas
  for (const [id, de, ri] of f.b) {
    hay.add(id); let o = B.bombas.get(id); if (!o) { o = modeloPatata(); E.mundo.add(o); B.bombas.set(id, o); o.userData.y = 9; o.userData.de = null; } const p = pos.get(de), g = B.modelos.get(de); if (!p) continue; const u = o.userData;
    if (u.de !== de) { u.v0 = o.position.clone(); u.k = u.de === null ? 0 : 0.35; u.de = de; if (!u.k) u.v0.set(m(p.x), m(p.z) + 9, m(p.y)); } u.k = Math.min(1, u.k + dt * 3.2);
    const k = 1 - (1 - u.k) ** 2, alto = 2.12 + (g && g.visible ? Math.abs(Math.sin(t * 9)) * 0.04 : 0), px = m(p.x), py = m(p.z) + alto, pz = m(p.y); o.position.set(u.v0.x + (px - u.v0.x) * k, u.v0.y + (py - u.v0.y) * k + Math.sin(k * Math.PI) * 0.7, u.v0.z + (pz - u.v0.z) * k); if (g) o.rotation.y = g.rotation.y;
    const per = 0.62 - ri * 0.052; u.f = (u.f || 0) + dt / per; const on = u.f % 1 < 0.45, s = 1 + (on ? 0.05 + ri * 0.012 : 0); o.scale.set(s, s, s); u.luz.material.color.set(on ? 0xff2a2a : 0x4a0d0d); u.hal.scale.setScalar(on ? 1.4 + ri * 0.12 : 0.01); u.hal.material.opacity = 0.35 + ri * 0.05; u.ch.scale.setScalar(0.35 + Math.random() * 0.3);
    if (Math.floor(u.f) !== u.n) { u.n = Math.floor(u.f); const v = de === vista.miId ? 1 : D.cerca(vista, p.x, p.y, 1100) * 0.6; if (v > 0.03 && f.f === 'juego') sonido.bip(700 + ri * 70, v); if (de === vista.miId && ri > 6) vibrar(15); }
    o.visible = !(p.id !== vista.miId && g && !g.visible && !g.userData.nombreSp) && f.f === 'juego';
  }
  for (const [id, o] of B.bombas) if (!hay.has(id)) { E.mundo.remove(o); B.bombas.delete(id); }
  // premios y escudos
  D.lista(vista, B.cosas, f.o, (q) => D.premio(ICONO[q[1]], COLOR[q[1]]), (o, q) => { o.position.set(m(q[2]), 0, m(q[3])); o.userData.s.position.y = 0.85 + Math.sin(t * 2.6 + q[0]) * 0.1; });
  for (const d of f.j) { let o = B.escudos.get(d.id); if (d.es && d.v) { if (!o) { o = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), new THREE.MeshBasicMaterial({ color: 0x5fc8ff, transparent: true, opacity: 0.24, depthWrite: false })); E.mundo.add(o); B.escudos.set(d.id, o); } const p = pos.get(d.id); if (p) o.position.set(m(p.x), m(p.z) + 0.95, m(p.y)); o.scale.setScalar(1 + Math.sin(t * 5) * 0.04); } else if (o) { E.mundo.remove(o); B.escudos.delete(d.id); }
    if (d.ry && d.v) { const p = pos.get(d.id); if (p && Math.hypot(p.vx, p.vy) > 150 && Math.random() < dt * 18) R3.soplo(vista, new THREE.Vector3(m(p.x), m(p.z) + 0.3, m(p.y)), 0xffe27a, 0.35, 0.5, true); } }
}

function pintarHud(ctx, vista, f, yo, yoD, W, H, dt, t) {
  const u = Math.min(W, H), mia = tengo(vista);
  D.caras(ctx, vista, [...f.j].sort((a, b) => b.v - a.v).map((q) => ({ id: q.id, fuera: !q.v, marca: f.b.some((b) => b[1] === q.id) ? '🥔' : q.es ? '🛡️' : '' })), W, 58, W < 700 ? 11 : 13);
  if (f.f === 'juego' && yoD) {
    if (mia) { const k = 0.5 + 0.5 * Math.sin(t * (4 + mia[2] * 1.6)); D.vineta(ctx, W, H, '255,40,20', 0.2 + mia[2] * 0.03 + k * 0.16); M.rotulo(ctx, '🥔 ¡LA TIENES TÚ! ¡Pásala!', W / 2, H * 0.24, u * 0.062 * (1 + k * 0.05), '#ff5a4a', 1); if (yoD.no) M.rotulo(ctx, `A ${D.nombreDe(vista, yoD.no)} todavía no`, W / 2, H * 0.31, u * 0.036, '#ffffff', 0.9); }
    else if (yoD.v) for (const b of f.b) { const p = f.mapa.get(b[1]); if (!p || !yo) continue; const d = Math.hypot(p.x - yo.x, p.y - yo.y); if (d < 420) D.vineta(ctx, W, H, '255,140,20', 0.28 * (1 - d / 420)); D.flecha(ctx, vista, p.x, p.y, m(p.z) + 2.6, W, H, '🥔', d < 420 ? '#ff5a4a' : '#ffb03a', { soloFuera: true }); }
    else M.rotulo(ctx, '👻 Eres un fantasma: ¡da sustos!', W / 2, H * 0.25, u * 0.045, '#d9ccff', 0.9);
  }
}

export function efecto(vista, e) {
  const soyYo = e.id === vista.miId, n = e.id ? D.nombreDe(vista, e.id) : ''; if (!vista.ban) return true; const v = e.x !== undefined ? D.cerca(vista, e.x, e.y) : 1, B = vista.ban;
  switch (e.t) {
    case 'ronda': D.aviso(vista, e.de > 1 ? `Ronda ${e.n} de ${e.de}` : '¡Que no te pille la patata!', '#ffd23f', 2.4, false); return true;
    case 'ya': sonido.pitido(); D.aviso(vista, '¡CORRE!', '#7dff9a', 1, true); return true;
    case 'toca': sonido.susurro(0.8); if (soyYo) { sonido.alarma(); vibrar([60, 40, 60]); D.aviso(vista, '¡TE HA CAÍDO LA PATATA!', '#ff5a4a', 1.5, true); } else D.aviso(vista, `🥔 La patata le ha caído a ${n}`, '#ffb03a', 2); return true;
    case 'pasa': sonido.plof(Math.max(0.25, v)); R3.chispazo(vista, e.x, e.y, e.z + 50, 0xffb03a, 10, 0.3); if (soyYo) { vibrar([80, 40, 80]); D.temblar(vista, 0.7); D.aviso(vista, `¡${D.nombreDe(vista, e.de)} te la ha pasado!`, '#ff5a4a', 1.6); } else if (e.de === vista.miId) { sonido.caja(0.9); D.aviso(vista, `¡Se la has pasado a ${n}! ¡Huye!`, '#7dff9a', 1.8); } return true;
    case 'rebota': sonido.destello(1); R3.chispazo(vista, e.x, e.y, e.z + 40, 0x5fc8ff, 24, 0.5); if (soyYo) D.aviso(vista, `🛡️ ¡Tu escudo ha rebotado a ${D.nombreDe(vista, e.de)}!`, '#5fc8ff', 2); else if (e.de === vista.miId) { D.aviso(vista, `🛡️ ¡${n} tenía escudo!`, '#5fc8ff', 2); D.temblar(vista, 0.8); } return true;
    case 'bum': R3.explosion(vista, { x: e.x, y: e.y, z: e.z + 60, r: 170 }, v); plaf(vista, e); sonido.boom(Math.max(0.35, v)); D.temblar(vista, soyYo ? 1.5 : v * 1.1); if (soyYo) { vibrar([200, 60, 200]); D.aviso(vista, '💥 ¡PURÉ DE PATATA!', '#ff5a4a', 2.2, true); } else D.aviso(vista, `💥 ¡A ${n} le ha explotado!`, '#ffb03a', 2.6); return true;
    case 'susto': sonido.susurro(Math.max(0.2, v)); R3.chispazo(vista, e.x, e.y, 40, 0xd9ccff, 18, 0.5); { const a = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd9ccff, transparent: true, side: THREE.DoubleSide, depthWrite: false })); a.position.set(m(e.x), 0.4, m(e.y)); R3.fx(vista, [a], 0.45, (t) => { a.scale.setScalar(0.4 + t / 0.45 * 3.6); a.material.opacity = 1 - t / 0.45; }); } return true;
    case 'coge': sonido.caja(soyYo ? 1 : v * 0.4); R3.chispazo(vista, e.x, e.y, 20, COLOR[e.q], 12, 0.35); if (soyYo) D.aviso(vista, `${ICONO[e.q]} ${NOMBRE[e.q]}`, '#ffffff', 1.6); return true;
    case 'gana': sonido.gol(); if (e.id) D.aviso(vista, soyYo ? '🏆 ¡ERES EL ÚLTIMO EN PIE!' : `🏆 ¡${n} gana la ronda!`, '#ffd23f', 3.4, true); return true;
    case 'fin': return true;
    default: return void B;
  }
}
// trozos de puré que saltan y se quedan un rato en el suelo
function plaf(vista, e) { const geo = new THREE.SphereGeometry(1, 7, 5), mt = [new THREE.MeshLambertMaterial({ color: 0xf6dc8a }), new THREE.MeshLambertMaterial({ color: 0xc98f4e })], l = Array.from({ length: 22 }, (_, k) => { const o = new THREE.Mesh(geo, mt[k % 3 ? 0 : 1]), a = Math.random() * 6.28, s = 0.07 + Math.random() * 0.14; o.scale.setScalar(s); o.position.set(m(e.x), m(e.z) + 1.9, m(e.y)); o.userData.v = new THREE.Vector3(Math.cos(a) * (1 + Math.random() * 5), 2 + Math.random() * 5, Math.sin(a) * (1 + Math.random() * 5)); return o; }); R3.fx(vista, l, 5, (t, dt) => { for (const o of l) { const q = o.userData; if (q.fin) { if (t > 4) o.scale.multiplyScalar(0.94); continue; } q.v.y -= 13 * dt; o.position.addScaledVector(q.v, dt); if (o.position.y < 0.05) { o.position.y = 0.03; o.scale.y *= 0.3; o.scale.x *= 1.5; o.scale.z *= 1.5; q.fin = true; } } }); }

export function ocultarMandos(vista) { const f = vista.ban && vista.ban.foto; return !f || f.f === 'cuenta' || f.f === 'fin'; }
export function hud(vista) { const f = vista.ban.foto; if (!f) return ''; const v = f.j.filter((q) => q.v).length; return `<span>🥔 ${vista.init.rondas > 1 ? `Ronda ${f.ro}/${vista.init.rondas} · ` : ''}${v} en pie</span>`; }
export function estadoBotones(vista) { const yo = D.mio(vista); if (!yo) return null; if (yo.fa) return { a: { texto: '👻\nSUSTO', recarga: yo.cs / 5, resaltado: !yo.cs }, b: { texto: 'SUBIR' } }; const p = vista.pred; return { a: { texto: '💨\nIMPULSO', recarga: (p ? p.cdDash : yo.cd) / (tengo(vista) ? 1.7 : 2.6), resaltado: !!tengo(vista) && !(p && p.cdDash > 0) }, b: { texto: 'SALTAR' } }; }
void geoBlanda;
