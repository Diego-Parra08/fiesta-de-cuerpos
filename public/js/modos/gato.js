// ============================================================
//  modos/gato.js — El gato gigante (lo que ve cada móvil)
// ============================================================
import * as D from '../mundo3d.js';
import { mapaGato, modeloGato, animarGato, modeloQueso, modeloCuerda, modeloPepino } from '../mapas-gato3d.js';
import { sonido, vibrar } from '../audio.js';

const { THREE, M, m, R3 } = D, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const { alEstado, crearPrediccion, pasoPropio, reconciliar, dibujarEspecial } = D;
const elGato = (vista) => (vista.ban && vista.ban.foto ? vista.ban.foto.j.find((q) => q.ga) : null), soyGato = (vista) => { const y = D.mio(vista); return !!(y && y.ga); };

// orejas y cola de ratón encima del outfit de cada uno
function orejas(g, color) {
  const c = new THREE.Group(), J = g.userData.J, mt = new THREE.MeshLambertMaterial({ color: 0x9a93a6 }), ro = new THREE.MeshLambertMaterial({ color: 0xffa6bf }), geo = new THREE.SphereGeometry(1, 16, 12);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(geo, mt); a.position.set(-0.04, 0, s * 0.24); a.scale.set(0.06, 0.2, 0.19); c.add(a); const b = new THREE.Mesh(geo, ro); b.position.set(0.0, 0, s * 0.24); b.scale.set(0.045, 0.15, 0.14); c.add(b); }
  c.position.y = 1.98; g.add(c); const cola = new THREE.Group(); let p = cola; for (let k = 0; k < 7; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03 - k * 0.003, 0.033 - k * 0.003, 0.2, 6).rotateZ(Math.PI / 2), ro); const n = new THREE.Group(); n.position.x = k ? -0.18 : 0; t.position.x = -0.09; n.add(t); p.add(n); p = n; } cola.position.set(-0.16, 0.86, 0); g.add(cola); g.userData.colaR = cola; g.userData.orejas = c; void J; void color;
}

export function iniciar(vista) {
  const B = D.iniciar(vista, {
    construir: (E, mapa) => mapaGato(E, mapa), dist: 5.6, alto: 1.9, incl: -0.2, limite: 1.0, fov: 70, dash: 'd', cristal: true, dentro: true, botonesMirar: ['a'], raton: true, sube: 2.4, subeM: 1.4, yAvisos: 0.35,
    distAhora: (v, d) => (d && d.ga ? 11 : d && d.pr ? 7 : 5.6), altoAhora: (v, d) => (d && d.ga ? 4.6 : 1.9), mapaDe: (v, d) => (d && d.ga ? v.init.mapaG : v.init.mapa), fisica: { cdDash: 3.2 }, clave: (d) => (d.ga ? 'g' : 'r'), modelo: (v, d, i) => (d.ga ? conNombre(modeloGato(i.color), i) : null),
    antesDePaso: (v, p, e, yo) => { v.ban.op.fisica.cdDash = yo.ga ? 4.2 : 3.2; v.ban.op.fisica.dash = yo.ga ? 1.5 : 1; }, vestir: (g, i, d) => { M.vestirJugador(g, i, i.color); orejas(g, i.color); void d; }, siempre: (d) => !!d.ga, postura, despues, hud: pintarHud,
  });
  B.quesos = new Map(); B.cuerdas = new Map(); B.pepinos = new Map(); B.cosas = new Map(); B.tPaso = 0; vista.esModo3D = true;
}
function conNombre(g, i) { void i; return g; }

function postura(vista, g, p, d, dt, t) {
  const u = g.userData, vel = Math.hypot(p.vx, p.vy) / 40; if (d.ga) { animarGato(g, d, vel, dt, t); return; }
  if (u.colaR) { u.colaR.rotation.y = Math.sin(t * 5 + p.x) * 0.35; u.colaR.children[0].rotation.z = 0.3; } if (u.orejas) u.orejas.rotation.z = d.su2 ? 0.7 : 0;
  if (d.su2) { g.position.x += Math.sin(t * 60) * 0.03; } const J = u.J; if (!J) return;
  if (d.ll) { const k = Math.sin(t * 13) * 0.08; J.hombroI.rotation.set(0.12, 0, 2.6 + k); J.hombroD.rotation.set(-0.12, 0, 2.6 - k); J.codoI.rotation.z = J.codoD.rotation.z = 0.7; }
  else if (d.pr) { J.hombroI.rotation.set(0, 0, 1.4 + Math.sin(t * 9) * 0.3); J.hombroD.rotation.set(0, 0, 1.4 - Math.sin(t * 9) * 0.3); J.codoI.rotation.z = J.codoD.rotation.z = 0.9; }
}

const pon = (E, mapa, id, crear) => { let o = mapa.get(id); if (!o) { o = crear(); E.mundo.add(o); mapa.set(id, o); } return o; }, quita = (E, mapa, hay) => { for (const [id, o] of mapa) if (!hay.has(id)) { E.mundo.remove(o); mapa.delete(id); } };
function despues(vista, f, yo, yoD, dt, t, estado) {
  const B = vista.ban, E = B.E, pos = new Map(estado.jugadores.map((q) => [q.id, q])), h1 = new Set(), h2 = new Set(), h3 = new Set(), h4 = new Set(), gato = f.j.find((q) => q.ga);
  for (const [id, x, y, z, oro, por] of f.q) { h1.add(id); const o = pon(E, B.quesos, id, () => modeloQueso(oro)), p = por && pos.get(por), g = por && B.modelos.get(por); if (p) { o.position.set(m(p.x), m(p.z) + 2.15 + Math.abs(Math.sin(t * 9)) * 0.05, m(p.y)); if (g) o.rotation.y = g.rotation.y; o.scale.setScalar(0.95); o.visible = !g || g.visible; if (oro || (yoD && yoD.ga)) { if (Math.random() < dt * 5) R3.soplo(vista, V(m(p.x), m(p.z) + 2.4, m(p.y)), 0xffd95a, 0.5, 1.4, true); } } else { o.visible = true; o.position.set(m(x), m(z) + 0.12 + Math.sin(t * 2.2 + id) * 0.08, m(y)); o.rotation.y = t * 0.8 + id; o.scale.setScalar(1.15); if (oro && Math.random() < dt * 6) R3.soplo(vista, V(m(x) + Math.random() - 0.5, m(z) + 0.8, m(y) + Math.random() - 0.5), 0xffe27a, 0.3, 0.8, true); } } quita(E, B.quesos, h1);
  for (const [id, x, y, a] of f.c) { h2.add(id); const o = pon(E, B.cuerdas, id, modeloCuerda), v = V(m(x), 0, m(y)); if (!o.userData.ya) { o.position.copy(v); o.userData.ya = 1; } o.position.lerp(v, Math.min(1, dt * 14)); o.position.y = Math.abs(Math.sin(t * 18)) * 0.06; o.rotation.y = -a + Math.sin(t * 22) * 0.12; } quita(E, B.cuerdas, h2);
  for (const [id, x, y, z] of f.p) { h3.add(id); const o = pon(E, B.pepinos, id, modeloPepino); o.position.set(m(x), m(z), m(y)); } quita(E, B.pepinos, h3);
  for (const [id, x, y] of f.o) { h4.add(id); const o = pon(E, B.cosas, id, () => { const g = new THREE.Group(), p = modeloPepino(), a = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.9, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fe06a, transparent: true, opacity: 0.7, depthWrite: false })); a.position.y = 0.06; p.position.y = 0.9; g.add(p, a); g.userData.p = p; return g; }); o.position.set(m(x), 0, m(y)); o.userData.p.rotation.y = t * 1.6; o.userData.p.position.y = 0.8 + Math.sin(t * 2.4) * 0.14; } quita(E, B.cosas, h4);
  // los pasos del gato retumban
  if (gato && f.f === 'juego') { const p = pos.get(gato.id), v = p ? Math.hypot(p.vx, p.vy) : 0; if (p && v > 60 && gato.su >= 0) { B.tPaso -= dt * v / 250; if (B.tPaso <= 0) { B.tPaso = 0.34; const c = D.cerca(vista, p.x, p.y, 900); if (c > 0.05) { sonido.toc(c * 0.9); if (!yoD?.ga) D.temblar(vista, c * 0.28); } if (Math.random() < 0.7) R3.soplo(vista, V(m(p.x), 0.2, m(p.y)), 0xe8dcc8, 0.6, 0.6, true); } } }
}

function pintarHud(ctx, vista, f, yo, yoD, W, H, dt, t) {
  const u = Math.min(W, H), g = f.j.find((q) => q.ga), J = vista.init.mapa.jaula, presos = f.j.filter((q) => q.pr).length;
  D.caras(ctx, vista, [...f.j].sort((a, b) => b.ga - a.ga).map((q) => ({ id: q.id, fuera: !!q.pr, marca: q.ga ? '🐱' : q.pr ? '🔒' : q.ll ? '🧀' : q.pe ? '🥒' : '' })), W, 74, W < 700 ? 11 : 13);
  // el queso que falta
  const w = Math.min(230, W * 0.3), x = W / 2 - w / 2, y = 92; ctx.fillStyle = 'rgba(20,16,30,0.62)'; ctx.beginPath(); ctx.roundRect(x - 4, y - 4, w + 8, 22, 11); ctx.fill(); ctx.fillStyle = '#ffd95a'; ctx.beginPath(); ctx.roundRect(x, y, Math.max(12, w * Math.min(1, f.h / f.me)), 14, 7); ctx.fill(); M.rotulo(ctx, `🧀 ${f.h} / ${f.me}`, W / 2, y + 7, 12, '#ffffff');
  if (f.f === 'cuenta' && yoD && g) { M.rotulo(ctx, yoD.ga ? '🐱 ¡ERES EL GATO!' : `🐭 Eres un ratón · El gato es ${D.nombreDe(vista, g.id)}`, W / 2, H * 0.66, u * 0.07, yoD.ga ? '#ffb03a' : '#ffffff'); M.rotulo(ctx, yoD.ga ? 'Caza a los ratones antes de que se lleven el queso' : 'Roba queso y llévalo a la ratonera. ¡Que no te pille!', W / 2, H * 0.75, u * 0.042, '#ffe27a'); }
  if (f.f !== 'juego' || !yoD) return;
  if (yoD.ga) {
    for (const q of f.j) if (q.ll) { const p = f.mapa.get(q.id); D.flecha(ctx, vista, p.x, p.y, m(p.z) + 2.8, W, H, '🧀', '#ffd95a', {}); } if (presos) D.flecha(ctx, vista, J.x, J.y, 4.4, W, H, '🔒', '#ffb03a', { soloFuera: true });
    if (yoD.pa) { D.vineta(ctx, W, H, '90,220,90', 0.45); M.rotulo(ctx, '🥒 ¡¡UN PEPINO!!', W / 2, H * 0.52, u * 0.075, '#9dff7a'); }
  } else {
    if (yoD.pr) { M.rotulo(ctx, '🔒 ¡A la jaula! Un amigo puede sacarte', W / 2, H * 0.36, u * 0.05, '#ffd23f'); return; }
    if (yoD.ll) { M.rotulo(ctx, '🧀 ¡Llévalo a la ratonera!', W / 2, H * 0.32, u * 0.046, '#ffe27a', 0.95); let c = null; for (const q of vista.init.mapa.casas) if (!c || (yo && Math.hypot(q.x - yo.x, q.y - yo.y) < Math.hypot(c.x - yo.x, c.y - yo.y))) c = q; if (c) D.flecha(ctx, vista, c.x, c.y, 2.6, W, H, '🏠', '#ffd23f', {}); }
    else if (yo) { let q = null, md = 1e9; for (const o of f.q) if (!o[5]) { const d = Math.hypot(o[1] - yo.x, o[2] - yo.y) + Math.abs(o[3] - (yo.z || 0)) * 1.5; if (d < md) { md = d; q = o; } } if (q && md < 90) M.rotulo(ctx, 'Pulsa COGER', W / 2, H * 0.62, u * 0.04, '#ffffff'); for (const o of f.q) if (!o[5] && (o === q || o[4])) D.flecha(ctx, vista, o[1], o[2], m(o[3]) + 1.6, W, H, o[4] ? '⭐' : '🧀', '#ffe27a', {}); }
    if (presos) D.flecha(ctx, vista, J.x, J.y, 4.4, W, H, '🔒', '#ff9f4a', {}); if (yoD.sc > 0) { M.rotulo(ctx, '🗝️ Abriendo la jaula…', W / 2, H * 0.54, u * 0.04, '#7dff9a'); M.barra(ctx, W / 2 - 80, H * 0.58, 160, 12, yoD.sc, '#7dff9a'); }
    if (g && yo) { const p = f.mapa.get(g.id), d = Math.hypot(p.x - yo.x, p.y - yo.y); if (d < 620) { D.vineta(ctx, W, H, '255,50,20', 0.42 * (1 - d / 620) * (0.75 + 0.25 * Math.sin(t * 9))); D.flecha(ctx, vista, p.x, p.y, 5.6, W, H, '🐱', '#ff5a4a', { soloFuera: true }); if (d < 330 && (vista.ban.tLat = (vista.ban.tLat || 0) - dt) <= 0) { vista.ban.tLat = 0.3 + d / 700; vibrar(18); } } }
    if (yoD.su2) M.rotulo(ctx, '🙀 ¡Tiemblas del susto!', W / 2, H * 0.42, u * 0.05, '#d9ccff');
  }
}

export function efecto(vista, e) {
  if (!vista.ban) return true; const soyYo = e.id === vista.miId, n = e.id ? D.nombreDe(vista, e.id) : '', v = e.x !== undefined ? D.cerca(vista, e.x, e.y, 1300) : 1, yoG = soyGato(vista), G = elGato(vista), mg = G && vista.ban.modelos.get(G.id);
  switch (e.t) {
    case 'ronda': return true;
    case 'ya': sonido.pitido(); D.aviso(vista, yoG ? '¡A CAZAR!' : '¡A POR EL QUESO!', '#7dff9a', 1.1, true); return true;
    case 'coge': sonido.caja(soyYo ? 0.8 : v * 0.3); if (soyYo) vibrar(20); return true;
    case 'suelta': sonido.toc(0.5); return true;
    case 'entrega': sonido.moneda ? sonido.moneda(soyYo ? 1 : 0.6) : sonido.caja(1); R3.chispazo(vista, e.x, e.y, 60, 0xffd95a, 26, 0.6); D.aviso(vista, soyYo ? `🧀 ¡Queso guardado! +${e.v * 2}` : `🧀 ${n} ha guardado ${e.v > 1 ? 'el queso de ORO' : 'un queso'}`, '#ffe27a', 1.9); if (soyYo) vibrar([30, 30, 30]); return true;
    case 'zarpa': if (mg) { mg.userData.za = 1; mg.userData.lado = !mg.userData.lado; } sonido.fiu(Math.max(0.2, v)); return true;
    case 'aire': if (G) { const p = G; R3.soplo(vista, V(m(p.x + Math.cos(p.r) * 130), 0.4, m(p.y + Math.sin(p.r) * 130)), 0xe8dcc8, 1, 0.6, true); } sonido.toc(v * 0.7); return true;
    case 'caza': sonido.plof(Math.max(0.4, v)); R3.chispazo(vista, e.x, e.y, (e.z || 0) + 50, 0xffffff, 26, 0.5); if (soyYo) { vibrar([140, 50, 90]); D.temblar(vista, 1.4); D.aviso(vista, '🐾 ¡TE HA CAZADO!', '#ff5a4a', 1.8, true); } else D.aviso(vista, e.de === vista.miId ? `🐾 ¡Has cazado a ${n}!` : `🐾 El gato ha cazado a ${n}`, e.de === vista.miId ? '#7dff9a' : '#ffb03a', 2.2); return true;
    case 'libre': sonido.destello(1); R3.chispazo(vista, e.x, e.y, 60, 0x7dff9a, 30, 0.7); D.aviso(vista, e.id ? (soyYo ? '🗝️ ¡Los has liberado!' : `🗝️ ¡${n} ha abierto la jaula!`) : '🗝️ ¡Se han escapado de la jaula!', '#7dff9a', 2.4, (e.l || []).includes(vista.miId)); return true;
    case 'chillo': sonido.bip(2300, Math.max(0.15, v * 0.7)); setTimeout(() => sonido.bip(2700, Math.max(0.1, v * 0.5)), 90); if (soyYo) D.aviso(vista, '🐭 ¡Ratón de cuerda al ataque!', '#ffffff', 1.4); return true;
    case 'muelle': R3.chispazo(vista, e.x, e.y, 20, 0x9aa6b8, 14, 0.4); if (e.gato) { sonido.crac?.(v); if (yoG) D.aviso(vista, '😾 ¡Era un ratón de cuerda!', '#ffb03a', 1.8); } return true;
    case 'miau': maullido(Math.max(0.35, v)); if (mg) mg.userData.mi = 1.1; onda(vista, e); if (!yoG && v > 0.2) { D.temblar(vista, v); vibrar(120); } return true;
    case 'pepino': sonido.toc(0.7); if (soyYo) D.aviso(vista, '🥒 Pepino colocado… ¡a esperar!', '#9dff7a', 1.8); return true;
    case 'hayPepino': return true;
    case 'cogeP': sonido.caja(soyYo ? 1 : 0.2); if (soyYo) D.aviso(vista, '🥒 ¡Tienes un PEPINO! Ponlo cerca del gato', '#9dff7a', 2.4); return true;
    case 'bote': maullido(1, 1.5); sonido.boing(1); R3.chispazo(vista, e.x, e.y, 30, 0x7ad84a, 30, 0.6); D.aviso(vista, e.de === vista.miId ? '🥒 ¡El gato ha saltado con TU pepino!' : soyYo ? '🥒 ¡¡AAAH!!' : '🥒 ¡El gato se ha asustado de un pepino!', '#9dff7a', 2.6, soyYo || e.de === vista.miId); if (soyYo) { vibrar([200, 60, 200]); D.temblar(vista, 1.5); } return true;
    case 'gana': sonido.gol(); if (e.por) D.aviso(vista, e.por, '#ffffff', 3.6); D.aviso(vista, e.g === 'gato' ? '🐱 ¡GANA EL GATO!' : e.g === 'ratones' ? '🐭 ¡GANAN LOS RATONES!' : 'Fin de la ronda', '#ffd23f', 3.8, true); return true;
    case 'fin': return true;
    default: return undefined;
  }
}
// un maullido hecho con el sintetizador
const maullido = (v = 1, tono = 1) => sonido.maullido(v, tono);
function onda(vista, e) { for (let k = 0; k < 3; k++) { const a = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, side: THREE.DoubleSide, depthWrite: false })); a.position.set(m(e.x), 0.5 + k * 0.5, m(e.y)); a.visible = false; R3.fx(vista, [a], 0.8 + k * 0.15, (t) => { const q = Math.max(0, t - k * 0.14) / 0.66; a.visible = q > 0; a.scale.setScalar(0.5 + q * 11); a.material.opacity = Math.max(0, 0.7 * (1 - q)); }); } }

export function ocultarMandos(vista) { const f = vista.ban && vista.ban.foto; return !f || f.f === 'cuenta' || f.f === 'fin'; }
export function hud(vista) { const f = vista.ban.foto; if (!f) return ''; return `<span>${soyGato(vista) ? '🐱 Gato' : '🐭 Ratón'}${vista.init.rondas > 1 ? ` · Ronda ${f.ro}/${vista.init.rondas}` : ''}</span>`; }
export function tiempo(vista) { const f = vista.ban && vista.ban.foto; return f ? f.tiempo : null; }
export function estadoBotones(vista) {
  const yo = D.mio(vista); if (!yo) return null; const p = vista.pred;
  if (yo.ga) return { a: { texto: '🐾\nZARPAZO', recarga: yo.ka / 1.15, resaltado: !yo.ka }, b: { texto: 'SALTAR' }, c: { texto: '😾\n¡MIAU!', recarga: yo.kc / 14 }, d: { texto: '💨\nSALTO LARGO', recarga: (p ? p.cdDash : yo.cd) / 4.2 } };
  return { a: { texto: yo.ll ? '👐\nSOLTAR' : '🧀\nCOGER', resaltado: !yo.ll }, b: { texto: 'SALTAR' }, c: yo.pe ? { texto: '🥒\nPEPINO', resaltado: true, recarga: yo.kc / 3 } : { texto: '🐭\nCHILLAR', recarga: yo.kc / 11 }, d: { texto: '💨\nACELERÓN', recarga: (p ? p.cdDash : yo.cd) / 3.2 } };
}
