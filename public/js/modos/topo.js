// ============================================================
//  modos/topo.js — El topo (lo que ve cada móvil)
// ------------------------------------------------------------
//  · la cocina: ingredientes, sartenes, platos, pedidos y campana
//  · el papel de cada uno (tarjeta del principio) y los sabotajes
//  · la reunión: pistas, frases rápidas y votación
//  Quién es el topo llega por vista.secreto, solo a su móvil.
// ============================================================
import * as D from '../mundo3d.js';
import { mapaTopo, comida, emplatado, platoVacio, modeloMosca } from '../mapas-topo3d.js';
import { INGR, PLATOS, COCINA, TEXTO, SABOT, FRASES } from '../compartido/topo.mjs';
import { mano } from '../avatar3d-gestos.js';
import { sonido, vibrar } from '../audio.js';

const { THREE, M, m, R3, esc } = D, V = (x, y, z) => new THREE.Vector3(x, y, z), lado = (i) => (i ? 1 : -1);
export const { alEstado, crearPrediccion, pasoPropio, reconciliar, dibujarEspecial } = D;
const soyTopo = (vista) => !!(vista.secreto && vista.secreto.topo), esPlato = (q) => !!PLATOS[q], ing = (q) => q.slice(0, -1), pto = (q) => +q.slice(-1);
const objeto = (q) => (esPlato(q) ? emplatado(q) : comida(ing(q), pto(q)));

export function iniciar(vista) {
  const B = D.iniciar(vista, {
    construir: (E, mapa) => mapaTopo(E, mapa), dist: 5, alto: 2.05, incl: -0.32, limite: 0.8, fov: 68, dentro: true, cristal: true, sube: 2.6, subeM: 1.1, subeG: 0.34, techo: 2.75, yAvisos: 0.3, botonesMirar: [], raton: false,
    clave: (d) => (d.fn ? 'f' : 'v'), modelo: (v, d, i) => (d.fn ? D.fantasma(v, d, i) : null), mira: (d) => { const e = trabaja(d) ? vista.init.mapa.est[d.ae] : null; return e ? Math.atan2(e.y - d.y, e.x - d.x) : null; }, postura, despues, hud: pintarHud,
  });
  const E = B.E; B.st = vista.init.mapa.est.map((e) => ({ e })); B.charcos = new Map(); B.luz = 1; B.solo = E.sol.intensity; B.hemi = E.hemi.intensity; B.fuego = 0; B.bg = E.scene.background; B.campT = 0;
  for (const s of B.st) { const e = s.e; if (e.t === 'caja') { const q = D.emoji(INGR[e.ing].icono, 0.62); q.position.set(m(e.x), 1.85, m(e.y)); E.mundo.add(q); s.icono = q; const n = D.emoji('❓', 0.8); n.position.set(m(e.x), 1.2, m(e.y)); n.visible = false; E.mundo.add(n); s.nada = n; } }
  // marco luminoso de lo que tengo delante
  B.marco = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, depthTest: false })); B.marco.renderOrder = 5; B.marco.visible = false; E.mundo.add(B.marco);
  B.panel = new Panel(vista);
}
const trabaja = (d) => d.u > 0 && (d.ac === 'cortar' || d.ac === 'limpiar' || d.ac === 'luz');

// ---------- posturas: lo que se lleva se coge con las dos manos ----------
const _cuch = () => { const g = new THREE.Group(), h = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.014), new THREE.MeshLambertMaterial({ color: 0xeef3f6 })), k = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.035), new THREE.MeshLambertMaterial({ color: 0x24242c })); h.position.x = 0.2; k.position.x = -0.03; g.add(h, k); return g; };
function postura(vista, g, p, d, dt, t) {
  const u = g.userData, J = u.J; if (!J) return; if (d.fn) g.position.y += Math.sin(t * 2.4 + p.x) * 0.1;
  // lo que lleva en las manos
  if (u.lleva !== d.m) { if (u.obj) J.pecho.remove(u.obj); u.obj = d.m ? objeto(d.m) : null; u.lleva = d.m; if (u.obj) { u.obj.scale.setScalar(esPlato(d.m) ? 0.82 : 0.86); J.pecho.add(u.obj); u.tG = 0.22; } }
  J.raiz.rotation.z = 0; J.cadera.rotation.z = 0; u.tG = Math.max(0, (u.tG || 0) - dt);
  if (d.ko) { u.tKo = (u.tKo || 0) + dt; const k = Math.min(1, u.tKo * 4); J.raiz.rotation.z = 1.45 * k; J.raiz.position.y = 0.16 * k + Math.sin(k * Math.PI) * 0.45; J.hombroI.rotation.set(1.4 + Math.sin(t * 16) * 0.3, 0, 0.8); J.hombroD.rotation.set(-1.4 - Math.sin(t * 16) * 0.3, 0, 0.8); J.musloI.rotation.z = 0.9 + Math.sin(t * 18) * 0.3; J.musloD.rotation.z = 0.7 - Math.sin(t * 18) * 0.3; if (u.obj) u.obj.visible = false; return; } u.tKo = 0; if (u.obj) u.obj.visible = true;
  const tr = trabaja(d); if (u.cuch) u.cuch.visible = tr && d.ac === 'cortar';
  if (tr) {
    J.torso.rotation.z = -0.22; J.cuello.rotation.z = -0.25;
    if (d.ac === 'cortar') { if (!u.cuch) { u.cuch = _cuch(); J.munecaD.add(u.cuch); u.cuch.position.set(0.03, -0.1, 0); u.cuch.rotation.set(0, 0, 0); } const k = Math.abs(Math.sin(t * 13)); mano(J, 1, V(0.42, -0.2 + k * 0.17, 0.1), V(-0.4, -0.5, 1), V(1, -0.25, 0), V(0, -0.2, -1)); mano(J, 0, V(0.4, -0.22, -0.16 + Math.sin(t * 2) * 0.03), V(-0.4, -0.5, -1), V(1, -0.5, 0), V(0, -1, 0)); }
    else if (d.ac === 'limpiar') { const a = t * 8; mano(J, 1, V(0.44 + Math.cos(a) * 0.08, -0.22, Math.sin(a) * 0.17), V(-0.4, -0.5, 1), V(1, -0.2, 0), V(0, -1, 0)); mano(J, 0, V(0.3, -0.2, -0.24), V(-0.4, -0.5, -1), V(1, -0.3, 0), V(0, -1, 0)); }
    else for (const i of [0, 1]) mano(J, i, V(0.44, 0.06 + Math.sin(t * 11 + i * 2) * 0.05, lado(i) * 0.13), V(-0.3, -0.8, lado(i)), V(1, 0.3, 0), V(0, 0, -lado(i)));
  } else if (u.obj) {
    const pl = esPlato(d.m), sube = u.tG > 0 ? Math.sin(u.tG / 0.22 * Math.PI) * 0.09 : 0, y = -0.17 + sube, z = pl ? 0.27 : 0.17; u.obj.position.set(0.41, y + 0.02, 0); J.torso.rotation.z = Math.max(J.torso.rotation.z, 0.02);
    for (const i of [0, 1]) mano(J, i, V(pl ? 0.4 : 0.38, y - 0.01, lado(i) * z), V(-0.6, -0.8, lado(i)), V(1, 0.1, -lado(i) * 0.4), V(0, pl ? 1 : 0.6, -lado(i)));
  } else if (u.tG > 0) { const k = Math.sin(u.tG / 0.22 * Math.PI); mano(J, 1, V(0.2 + k * 0.32, -0.15, 0.14), V(-0.4, -0.7, 1), V(1, -0.2, 0), V(0, -1, -0.3)); }
}

// ---------- la cocina, viva ----------
function rueda() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.setScalar(0.62); s.userData = { cv, t, k: '' }; return s; }
function pintaRueda(s, p, color, txt) { const u = s.userData, k = `${Math.round(p * 24)}${color}${txt}`; if (k === u.k) return; u.k = k; const c = u.cv.getContext('2d'); c.clearRect(0, 0, 64, 64); c.fillStyle = 'rgba(20,20,36,0.8)'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.strokeStyle = color; c.lineWidth = 8; c.beginPath(); c.arc(32, 32, 24, -Math.PI / 2, -Math.PI / 2 + Math.max(0.01, p) * 6.283); c.stroke(); c.font = '24px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(txt, 32, 35); u.t.needsUpdate = true; }
// tarjeta del pedido que flota encima de cada mesa
function tarjeta() { const cv = document.createElement('canvas'); cv.width = 384; cv.height = 216; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(2.5, 1.4, 1); s.userData = { cv, t, k: '' }; return s; }
const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
function pintaTarjeta(s, rec, tiene, mosca) {
  const u = s.userData, k = rec + tiene + mosca; if (k === u.k) return; u.k = k; const c = u.cv.getContext('2d'), P = PLATOS[rec], lista = !tiene.includes('0'); c.clearRect(0, 0, 384, 216); const R = (x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  R(4, 4, 376, 208, 26, mosca ? '#ff6a5a' : lista ? '#5fd08a' : '#1b1b2f'); R(12, 12, 360, 192, 20, '#fff8ea'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1b1b2f'; c.font = `bold ${P.nombre.length > 14 ? 27 : 34}px sans-serif`; c.fillText(P.nombre, 220, 48); c.font = `44px ${EMO}`; c.fillText(P.icono, 48, 52);
  if (mosca) { c.font = `64px ${EMO}`; c.fillText('🪰', 100, 146); c.font = 'bold 30px sans-serif'; c.fillStyle = '#c8322a'; c.fillText('¡Hay que', 250, 128); c.fillText('limpiarlo!', 250, 164); }
  else P.lleva.forEach((q, i) => { const n = P.lleva.length, x = 192 + (i - (n - 1) / 2) * 116, si = tiene[i] === '1'; R(x - 50, 86, 100, 106, 16, si ? '#c9f2d5' : '#efe6d4'); c.globalAlpha = si ? 0.55 : 1; c.font = `52px ${EMO}`; c.fillStyle = '#000'; c.fillText(INGR[q].icono, x - (si || !INGR[q].paso ? 0 : 14), 142); c.globalAlpha = 1; if (si) { c.font = 'bold 60px sans-serif'; c.fillStyle = '#1f9a4a'; c.fillText('✓', x + 20, 160); } else if (INGR[q].paso) { c.font = `32px ${EMO}`; c.fillText(INGR[q].paso === 1 ? '🔪' : '🔥', x + 28, 170); } }); u.t.needsUpdate = true;
}
const PONE = [[-0.24, -0.02], [0.22, -0.16], [0.08, 0.22]];
function despues(vista, f, yo, yoD, dt, t) {
  const B = vista.ban, E = B.E, C = E.coc; B.panel.pintar(f, yoD); B.fuego += dt;
  B.st.forEach((s, k) => {
    const e = s.e, d = f.e[k], x = m(e.x), z = m(e.y);
    if (e.t === 'caja') { const no = !!d; C.montones[e.id].visible = !no; s.icono.visible = !no; s.nada.visible = no; s.nada.position.y = 1.2 + Math.sin(t * 3 + k) * 0.08; }
    else if (e.t === 'tabla' || e.t === 'fogon') {
      const [it, p] = d, fo = e.t === 'fogon'; if (s.it !== it) { if (s.o) E.mundo.remove(s.o); s.o = it ? objeto(it) : null; s.it = it; if (s.o) { s.o.position.set(x, fo ? 1.24 : 1.15, z); s.o.scale.setScalar(fo ? 0.98 : 1.05); s.o.rotation.y = k * 1.3; E.mundo.add(s.o); } }
      if (it && !s.r) { s.r = rueda(); s.r.position.set(x, fo ? 2.25 : 2.0, z); E.mundo.add(s.r); } if (s.r) s.r.visible = !!it && (fo || p > 0 || pto(it) === 1);
      if (it && !fo) { pintaRueda(s.r, p || 1, '#ffd23f', '🔪'); if (p > 0 && s.p !== p) { s.tb = 0.15; } s.p = p; s.tb = Math.max(0, (s.tb || 0) - dt); s.o.position.y = 1.15 + (s.tb > 0 ? Math.abs(Math.sin(t * 26)) * 0.05 : 0); }
      if (it && fo) {
        const q = pto(it), pel = q === 2 && p > 1.45, col = q === 3 ? '#ff4d3a' : q === 0 ? '#ffd23f' : pel ? (Math.sin(t * 14) > 0 ? '#ff4d3a' : '#ffffff') : '#6bff8e'; pintaRueda(s.r, q === 0 ? p : q === 3 ? 1 : 2 - p, col, q === 0 ? '🍳' : q === 3 ? '💀' : pel ? '⚠️' : '✅'); s.o.position.y = 1.24 + Math.abs(Math.sin(t * 17 + k)) * 0.018;
        if (!s.ll) { s.ll = R3.sprite(R3.texturas().luz, 0xff8a2a, { blending: THREE.AdditiveBlending }); E.mundo.add(s.ll); } s.ll.visible = true; s.ll.position.set(x, 1.12, z); s.ll.scale.setScalar(1.25 + Math.sin(t * 23 + k) * 0.12); s.ll.material.opacity = 0.55; if (Math.random() < dt * (q === 3 ? 9 : pel ? 7 : 2.5)) R3.soplo(vista, V(x + (Math.random() - 0.5) * 0.4, 1.45, z), q === 3 || pel ? 0x3a3a40 : 0xf4f4f8, q === 3 ? 0.7 : 0.45, 1.1, false); if (q !== 3 && Math.random() < dt * 1.6 && Math.hypot(x - E.camera.position.x, z - E.camera.position.z) < 9) sonido.chisporroteo(0.1);
      } else if (s.ll) s.ll.visible = false;
    } else if (e.t === 'mesa') {
      const [rec, tiene, mos] = d, kk = rec + tiene; if (!s.tar) { s.tar = tarjeta(); s.tar.position.set(x, 2.75, z); E.mundo.add(s.tar); s.g = new THREE.Group(); s.g.position.set(x, 1.03, z); E.mundo.add(s.g); } pintaTarjeta(s.tar, rec, tiene, mos); const lejos = Math.hypot(x - E.camera.position.x, z - E.camera.position.z); s.tar.scale.set(2.5, 1.4, 1).multiplyScalar(Math.max(0.7, Math.min(1.5, lejos / 9)));
      if (s.kk !== kk) { s.kk = kk; s.g.clear(); if (!tiene.includes('0')) { const o = emplatado(rec); o.scale.setScalar(1.35); s.g.add(o); s.tP = 0.35; } else { const o = platoVacio(); o.scale.setScalar(1.5); s.g.add(o); PLATOS[rec].lleva.forEach((q, i) => { if (tiene[i] === '1') { const c = comida(q, INGR[q].paso); c.position.set(PONE[i][0], 0.07, PONE[i][1]); c.scale.setScalar(0.82); s.g.add(c); } }); if (tiene.includes('1')) s.tP = 0.25; } } s.tP = Math.max(0, (s.tP || 0) - dt); s.g.scale.setScalar(1 + Math.sin(s.tP / 0.3 * Math.PI) * 0.16);
      if (mos && !s.mo) { s.mo = [0, 1, 2].map(() => { const o = modeloMosca(); E.mundo.add(o); return o; }); } if (s.mo) s.mo.forEach((o, i) => { o.visible = !!mos; const a = t * (3.4 + i * 0.7) + i * 2.1; o.position.set(x + Math.cos(a) * (0.35 + i * 0.09), 1.5 + Math.sin(a * 2.3) * 0.16 + i * 0.06, z + Math.sin(a) * (0.35 + i * 0.09)); o.rotation.y = -a - Math.PI / 2; });
    }
  });
  // la campana se mueve al tocarla
  B.campT = Math.max(0, B.campT - dt); C.campana.rotation.z = Math.sin(t * 22) * 0.35 * Math.min(1, B.campT);
  // charcos de aceite
  D.lista(vista, B.charcos, f.ch, () => { const o = new THREE.Mesh(new THREE.CircleGeometry(0.8, 22).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0xb8901e, transparent: true, opacity: 0.62, shininess: 160, specular: 0xffffff, depthWrite: false })); o.scale.set(1, 1, 0.8); return o; }, (o, q) => o.position.set(m(q[1]), 0.04, m(q[2])));
  // lo que tengo delante
  const e = yoD && yoD.ac && yoD.ae >= 0 ? vista.init.mapa.est[yoD.ae] : null; B.marco.visible = !!e && f.fa === 'cocina'; if (e) { B.marco.position.set(m(e.x), e.t === 'luz' ? 0.06 : 1.18, m(e.y)); B.marco.scale.setScalar(0.95 + Math.sin(t * 6) * 0.06); }
  // la luz
  B.luz += ((f.luz ? 1 : 0) - B.luz) * Math.min(1, dt * (f.luz ? 5 : 9)); E.sol.intensity = B.solo * (0.12 + 0.88 * B.luz); E.hemi.intensity = B.hemi * (0.2 + 0.8 * B.luz);
}

// ---------- lo que se pinta encima ----------
const cont = (vista, d) => {      // qué sabotaje puedo hacer aquí (igual que en el servidor)
  let r = 'aceite', md = 1e9; const f = vista.ban.foto, yo = vista.pred || d; vista.init.mapa.est.forEach((e, k) => { const q = f.e[k], si = (e.t === 'fogon' && q[0] && pto(String(q[0])) < 3) || (e.t === 'mesa' && !q[2] && q[1].includes('1')) || (e.t === 'caja' && !q) || (e.t === 'luz' && f.luz) || (e.t === 'tabla' && q[0]); if (!si) return; const l = Math.hypot(e.x - yo.x, e.y - yo.y); if (l < COCINA.ALC + 10 && l < md) { md = l; r = { fogon: 'quemar', mesa: 'mosca', caja: 'esconder', luz: 'apagar', tabla: 'robar' }[e.t]; } }); return r;
};
const cdSab = (vista) => (vista.secreto ? Math.max(0, vista.secreto.cs - (vista.ban.foto && vista.ban.foto.fa === 'cocina' ? (performance.now() - vista.secreto.t0) / 1000 : 0)) : 0);
// dónde llevar lo que tengo en las manos: [estaciones, texto]
function adonde(vista, d) {
  const f = vista.ban.foto, E = vista.init.mapa.est, L = (fn) => E.filter((e, k) => fn(e, f.e[k])); if (!d.m) { const l = L((e, q) => e.t === 'mesa' && !q[1].includes('0') && !q[2]); return l.length ? [l, '¡Hay un plato listo! Cógelo', '🍽️'] : null; }
  if (esPlato(d.m)) return [L((e) => e.t === 'ventana'), 'Llévalo a la ventana de los camareros', '🛎️']; const i = ing(d.m), e0 = pto(d.m), P = INGR[i].paso;
  if (e0 === P) { const l = L((e, q) => e.t === 'mesa' && !q[2] && PLATOS[q[0]].lleva.some((w, k) => w === i && q[1][k] === '0')); return l.length ? [l, 'Ponlo en una mesa que lo pida', '🍽️'] : [L((e) => e.t === 'basura'), 'Nadie lo pide ahora: a la basura', '🗑️']; }
  if (e0 === 0 && P === 1) return [L((e, q) => e.t === 'tabla' && !q[0]), 'Córtalo en una tabla (mantén pulsado)', '🔪']; if (e0 === 0 && P === 2) return [L((e, q) => e.t === 'fogon' && !q[0]), 'Fríelo en un fogón libre', '🔥']; return [L((e) => e.t === 'basura'), e0 === 3 ? 'Está quemado: a la basura' : 'A la basura', '🗑️'];
}
const estadoDe = (i, e) => { const f = ['lechuga', 'patata', 'carne'].includes(i) ? 'a' : 'o'; return [` (crud${f})`, ` cortad${f}`, ` hech${f}`, ` quemad${f}`][e] || ''; };
function caja(ctx, x, y, w, h, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function pintarHud(ctx, vista, f, yo, yoD, W, H, dt, t) {
  const u = Math.min(W, H), B = vista.ban, topo = soyTopo(vista); if (!yoD) return;
  // a oscuras (el topo ve algo más)
  if (B.luz < 0.97 && f.fa === 'cocina') { const k = 1 - B.luz, r = topo ? 0.34 : 0.16, g = ctx.createRadialGradient(W / 2, H * 0.56, H * r * 0.5, W / 2, H * 0.56, H * (r + 0.42)); g.addColorStop(0, `rgba(4,4,18,${0.12 * k})`); g.addColorStop(1, `rgba(4,4,18,${(topo ? 0.72 : 0.96) * k})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (f.fa !== 'cocina') return;
  D.caras(ctx, vista, [...f.j].sort((a, b) => a.fn - b.fn).map((q) => ({ id: q.id, fuera: q.fn, marca: topo && (q.id === vista.miId || vista.secreto.otros.includes(q.id)) ? '🐀' : '' })), W, 80, W < 700 ? 11 : 13);
  // mi papel y los pedidos
  ctx.save(); ctx.textBaseline = 'middle'; const y0 = 84, an = 168; caja(ctx, 12, y0, an, 24, 8, topo ? 'rgba(200,40,60,0.9)' : 'rgba(40,110,160,0.88)'); ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(yoD.fn ? '👻 Expulsado: sigue ayudando' : topo ? '🐀 ERES EL TOPO' : '👨‍🍳 Cocinero', 20, y0 + 13);
  let y = y0 + 29; vista.init.mapa.est.forEach((e, k) => { if (e.t !== 'mesa') return; const [rec, tiene, mos] = f.e[k], P = PLATOS[rec], li = !tiene.includes('0'); caja(ctx, 12, y, an, 27, 8, mos ? 'rgba(190,60,50,0.85)' : li ? 'rgba(40,140,80,0.88)' : 'rgba(20,20,36,0.72)'); ctx.font = `18px ${EMO}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(P.icono, 17, y + 15); if (mos || li) { ctx.font = 'bold 12px sans-serif'; ctx.fillText(mos ? '🪰 ¡A limpiar!' : '¡Listo! A la ventana', 46, y + 14); } else P.lleva.forEach((q, i) => { const x = 50 + i * 42; ctx.globalAlpha = tiene[i] === '1' ? 0.4 : 1; ctx.font = `17px ${EMO}`; ctx.fillText(INGR[q].icono, x, y + 15); ctx.globalAlpha = 1; if (tiene[i] === '1') { ctx.font = 'bold 17px sans-serif'; ctx.fillStyle = '#7dff9a'; ctx.fillText('✓', x + 13, y + 15); ctx.fillStyle = '#fff'; } else if (INGR[q].paso) { ctx.font = `11px ${EMO}`; ctx.fillText(INGR[q].paso === 1 ? '🔪' : '🔥', x + 20, y + 18); } }); y += 31; });
  ctx.restore();
  // qué hago con lo que llevo
  const a = yoD.ko ? null : adonde(vista, yoD); if (a) { const cx = yo || yoD, l = [...a[0]].sort((p, q) => Math.hypot(p.x - cx.x, p.y - cx.y) - Math.hypot(q.x - cx.x, q.y - cx.y)).slice(0, yoD.m && !esPlato(yoD.m) ? 2 : 1); for (const e of l) if (Math.hypot(e.x - cx.x, e.y - cx.y) > 130) D.flecha(ctx, vista, e.x, e.y, 1.7, W, H, a[2], '#7dff9a'); }
  if (!f.luz && !topo) { const e = vista.init.mapa.est.find((q) => q.t === 'luz'); D.flecha(ctx, vista, e.x, e.y, 1.7, W, H, '💡', '#ffd23f', { txt: 'ARREGLAR' }); }
  if (yoD.m) { const n = esPlato(yoD.m) ? PLATOS[yoD.m].nombre : `${INGR[ing(yoD.m)].nombre}${estadoDe(ing(yoD.m), INGR[ing(yoD.m)].paso ? pto(yoD.m) : 9)}`, i = esPlato(yoD.m) ? PLATOS[yoD.m].icono : INGR[ing(yoD.m)].icono, tx = a ? a[1] : ''; ctx.save(); ctx.font = 'bold 14px sans-serif'; const w = Math.max(ctx.measureText(n).width + 44, ctx.measureText(tx).width * 0.88 + 20), x = W / 2 - w / 2, yy = H - 62; caja(ctx, x, yy, w, 46, 12, 'rgba(20,20,36,0.76)'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.fillText(`${i} ${n}`, W / 2, yy + 15); ctx.font = '12px sans-serif'; ctx.fillStyle = '#b9ffcb'; ctx.fillText(tx, W / 2, yy + 34); ctx.restore(); }
  if (trabaja(yoD)) { const w = 150, x = W / 2 - w / 2, yy = H * 0.63; caja(ctx, x - 3, yy - 3, w + 6, 18, 9, 'rgba(20,20,36,0.8)'); caja(ctx, x, yy, Math.max(12, w * yoD.u), 12, 6, '#ffd23f'); }
}

// ============================================================
//  La tarjeta de papel y la reunión
// ============================================================
const cara = (vista, id, c = '') => { const i = D.info(vista, id); return `<span class="tp-cara ${c}" style="background:${esc(i.color)}">${i.bot ? '🤖' : i.quien ? `<img src="caras/${esc(i.quien)}.png" alt="">` : esc((i.nombre || '?')[0].toUpperCase())}</span>`; };
class Panel {
  constructor(vista) {
    this.v = vista; this.firma = ''; this.dichos = []; this.fr = null; document.getElementById('topo-panel')?.remove(); const d = this.d = document.createElement('div'); d.id = 'topo-panel'; d.className = 'oculto'; (document.getElementById('pantalla-juego') || document.body).appendChild(d);
    d.addEventListener('pointerdown', (e) => e.stopPropagation()); d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; e.preventDefault(); e.stopPropagation(); sonido.clic(); if (b.dataset.f !== undefined) { const k = +b.dataset.f; if (FRASES[k].includes('{x}')) { this.fr = this.fr === k ? null : k; } else { this.fr = null; vista.enviarAccion({ t: 'frase', v: k }); } this.firma = null; return; } if (b.dataset.v) { if (this.fr !== null && b.dataset.v !== 'nadie') { vista.enviarAccion({ t: 'frase', v: this.fr, a: b.dataset.v }); this.fr = null; } else vista.enviarAccion({ t: 'voto', v: b.dataset.v }); this.firma = null; } });
  }
  decir(id, txt) { this.dichos.push([id, txt]); if (this.dichos.length > 9) this.dichos.shift(); this.firma = null; }
  pintar(f, yo) {
    const v = this.v, d = this.d, S = v.secreto, F = f.fa; const q = d.querySelector('.tp-t'); if (q) q.textContent = F === 'papel' ? Math.ceil(f.tr) : `${f.tr} s`; if (F !== 'reunion' && F !== 'veredicto' && this.dichos.length) this.dichos = [];
    const firma = F === 'papel' ? `p${S ? S.topo + S.otros.join() : '?'}` : F === 'reunion' ? `r${f.j.map((j) => j.vo + '' + j.fn).join()}${yo ? yo.vo : ''}${this.miVoto || ''}${this.fr}${this.dichos.length}` : F === 'veredicto' ? 'v' : ''; if (firma === this.firma) return; this.firma = firma; d.className = firma ? `tp-${F}` : 'oculto'; if (!firma) { d.innerHTML = ''; return; }
    if (F === 'papel') {
      if (!S) { d.innerHTML = '<div class="tp-caja"><h2>Repartiendo papeles…</h2></div>'; return; }
      d.innerHTML = S.topo ? `<div class="tp-caja malo"><i class="tp-gr">🐀</i><div><h2>ERES EL TOPO</h2><p>Que <b>no</b> saquen los platos a tiempo… y que no te descubran.</p><ul><li>Cocina como uno más para disimular.</li><li>Pulsa <b>SABOTEAR</b>: según dónde estés quemas la comida, echas una mosca, escondes ingredientes, apagas la luz o tiras aceite.</li><li>El efecto tarda un poco: ¡da tiempo a irse!</li></ul>${S.otros.length ? `<p class="tp-otro">Tu compañero topo: <b>${S.otros.map((o) => esc(D.nombreDe(v, o))).join(', ')}</b></p>` : ''}</div><span class="tp-t"></span></div>` : `<div class="tp-caja bueno"><i class="tp-gr">👨‍🍳</i><div><h2>ERES COCINERO</h2><p>Sacad <b>${v.init.meta} platos</b> entre todos antes de que acabe el tiempo.</p><ul><li>Coge ingredientes, córtalos 🔪 o fríelos 🔥 y ponlos en la mesa que los pida.</li><li>${v.init.nt > 1 ? 'Dos de vosotros son <b>topos</b>' : 'Uno de vosotros es <b>el topo</b>'} y sabotea la cocina: fíjate en quién hace cosas raras.</li><li>Toca la 🔔 <b>campana</b> (una vez cada uno) para parar y votar a quién echáis.</li></ul></div><span class="tp-t"></span></div>`; return;
    }
    if (F === 'reunion') {
      const vivos = f.j.filter((j) => !j.fn), puedo = yo && !yo.fn && !yo.vo, si = vivos.filter((j) => j.vo).length;
      d.innerHTML = `<div class="tp-reu"><div class="tp-cab"><b>🔔 ${esc(D.nombreDe(v, f.q))} ha tocado la campana</b><span class="tp-n">${si}/${vivos.length} han votado</span><span class="tp-t">${f.tr} s</span></div><div class="tp-cols"><div class="tp-izq"><h3>🔎 Qué ha pasado</h3>${f.pi.length ? f.pi.map((p) => `<div class="tp-pista"><b>${esc(p.txt)}</b><small>Estaban cerca:</small><span>${p.l.map((i) => `${cara(v, i, 'mini')}${esc(D.nombreDe(v, i))}`).join(' ')}</span></div>`).join('') : '<p class="tp-nada">Todavía no hay pistas. ¿Quién sospecha de alguien?</p>'}<div class="tp-dichos">${this.dichos.map(([i, x]) => `<p>${cara(v, i, 'mini')}<b>${esc(D.nombreDe(v, i))}:</b> ${esc(x)}</p>`).join('')}</div></div><div class="tp-der"><h3>${this.fr !== null ? '¿De quién hablas? Toca su nombre' : yo && yo.fn ? 'Estás expulsado: solo puedes mirar' : puedo ? '¿A quién echáis? Toca para votar' : '✅ Ya has votado'}</h3><div class="tp-votos">${f.j.map((j) => `<button data-v="${esc(j.id)}" ${j.fn || (!puedo && this.fr === null) || (this.fr !== null && j.id === v.miId) ? 'disabled' : ''} class="${j.fn ? 'fuera' : ''} ${this.miVoto === j.id ? 'sel' : ''} ${soyTopo(v) && S.otros.includes(j.id) ? 'amigo' : ''}">${cara(v, j.id)}<b>${esc(D.nombreDe(v, j.id))}${j.id === v.miId ? ' (tú)' : ''}</b><em>${j.fn ? '👻' : j.vo ? '✅' : '…'}</em></button>`).join('')}</div><button class="tp-nadie" data-v="nadie" ${puedo ? '' : 'disabled'}>No echar a nadie</button></div></div>${yo && !yo.fn ? `<div class="tp-frases">${FRASES.map((x, k) => `<button data-f="${k}" class="${this.fr === k ? 'sel' : ''}">${esc(x.replace('{x}', '…'))}</button>`).join('')}</div>` : ''}</div>`; const l = d.querySelector('.tp-izq'); if (l) l.scrollTop = 1e4; return;
    }
    const w = f.vt; if (!w) return; const n = w.x ? esc(D.nombreDe(v, w.x)) : '';
    d.innerHTML = `<div class="tp-ver ${w.x ? (w.t ? 'bien' : 'mal') : ''}">${w.x ? `${cara(v, w.x, 'gran')}<h2>Habéis echado a ${n}</h2><h1>${w.t ? '🐀 ¡ERA EL TOPO!' : '😇 NO era el topo…'}</h1>` : '<h1>🤷 No se echa a nadie</h1><h2>El topo sigue en la cocina</h2>'}<div class="tp-rec">${w.d.map(([a, b]) => `<span>${cara(v, a, 'mini')} → ${b === 'nadie' ? '🤷' : cara(v, b, 'mini')}</span>`).join('')}</div></div>`;
  }
}

const FX = { quemar: 0xff8a2a, mosca: 0x3a3a48, esconder: 0xb98550, apagar: 0xffd23f, robar: 0xffffff, aceite: 0xb8901e };
export function efecto(vista, e) {
  if (!vista.ban) return true; const B = vista.ban, soyYo = e.id === vista.miId, n = e.id ? D.nombreDe(vista, e.id) : '', v = e.x !== undefined ? D.cerca(vista, e.x, e.y, 1000) : 1, vol = soyYo ? 1 : v * 0.5, g = e.id && B.modelos.get(e.id); if (g && ['coge', 'pone', 'frie', 'entrega', 'tira'].includes(e.t)) g.userData.tG = 0.22;
  switch (e.t) {
    case 'ya': sonido.pitido(); D.aviso(vista, '¡A COCINAR!', '#ffd23f', 1.3, true); return true;
    case 'sigue': sonido.pitido(); B.panel.miVoto = null; D.aviso(vista, '¡Seguid cocinando!', '#ffd23f', 1.6); return true;
    case 'coge': sonido.toc(0.7 * vol); return true;
    case 'cortado': sonido.clac(vol); R3.chispazo(vista, e.x, e.y, 48, 0xffe9a0, 8, 0.25); return true;
    case 'frie': sonido.chisporroteo(vol); return true;
    case 'frito': if (v > 0.2) sonido.timbre(v * 0.5); return true;
    case 'quemado': sonido.zap(0.4 * v); R3.chispazo(vista, e.x, e.y, 60, 0x3a3a40, 14, 0.5); D.aviso(vista, '🔥 ¡Se ha quemado algo en los fogones!', '#ff8a5a', 2.4); return true;
    case 'pone': sonido.caja(0.6 * vol); if (e.l) { R3.chispazo(vista, e.x, e.y, 60, 0x7dff9a, 20, 0.5); if (soyYo) D.aviso(vista, '¡Plato completo! Llévalo a la ventana', '#7dff9a', 1.8); } return true;
    case 'plato': sonido.toc(vol); return true;
    case 'entrega': sonido.campana(0.55); sonido.atrapa(0.5); R3.chispazo(vista, e.x, e.y, 60, 0xffd23f, 26, 0.6); D.aviso(vista, `🛎️ ${n} ha sacado ${PLATOS[e.r].icono} (${e.n}/${vista.init.meta})`, '#7dff9a', 2.2); return true;
    case 'tira': sonido.plof(0.6 * vol); return true;
    case 'limpio': sonido.destello(0.6 * vol); return true;
    case 'luz': if (e.si) { sonido.clac(1); D.aviso(vista, e.id ? `💡 ${n} ha arreglado la luz` : '💡 Ha vuelto la luz', '#ffe27a', 1.8); } else { sonido.zap(0.8); vibrar(60); D.aviso(vista, '💡 ¡Han apagado la luz! Arregladla en el cuadro', '#ffe27a', 3); } return true;
    case 'mosca': if (v > 0.25) sonido.zap(v * 0.2); R3.chispazo(vista, e.x, e.y, 60, 0x3a3a48, 10, 0.4); return true;
    case 'esconde': sonido.plof(v * 0.5); R3.chispazo(vista, e.x, e.y, 40, 0xb98550, 14, 0.4); D.aviso(vista, `📦 ¡Ha desaparecido: ${INGR[e.i].nombre.toLowerCase()}!`, '#ffb03a', 2.6); return true;
    case 'roba': sonido.plof(v * 0.4); return true;
    case 'sab': if (soyYo) { const q = SABOT[e.s]; sonido.susurro(1); vibrar([30, 40, 30]); D.aviso(vista, `${q[0]} ${q[2]}`, '#ff8aa0', 2.6); R3.chispazo(vista, e.x, e.y, 40, FX[e.s], 8, 0.3); } return true;
    case 'resbala': sonido.silbido(vol); sonido.cae(vol); if (soyYo) { D.temblar(vista, 0.8); vibrar([80, 30, 80]); D.aviso(vista, e.m ? '🛢️ ¡Has resbalado y se te ha caído todo!' : '🛢️ ¡Has resbalado con aceite!', '#ffb03a', 2.2); } return true;
    case 'reunion': B.campT = 2.4; B.panel.miVoto = null; B.panel.dichos = []; sonido.campana(1); setTimeout(() => sonido.campana(0.8), 500); vibrar([100, 60, 100]); return true;
    case 'dice': B.panel.decir(e.id, e.txt); sonido.plof(0.35); return true;
    case 'vota': sonido.toc(0.8); return true;
    case 'expulsa': if (e.topo) { sonido.gol(); } else sonido.trombon(); return true;
    case 'nadie': sonido.trombon(0.6); return true;
    case 'gana': { const t = e.g === 'topo', mio = soyTopo(vista) === t; (mio ? sonido.gol : sonido.trombon).call(sonido); D.aviso(vista, t ? '🐀 ¡GANA EL TOPO!' : '👨‍🍳 ¡GANAN LOS COCINEROS!', mio ? '#7dff9a' : '#ff8a7a', 5, true); D.aviso(vista, `${e.l.length > 1 ? 'Los topos eran' : 'El topo era'} ${e.l.map((q) => D.nombreDe(vista, q)).join(' y ')}`, '#ffd23f', 6); return true; }
    default: return true;
  }
}

export function ocultarMandos(vista) { const f = vista.ban && vista.ban.foto; return !f || f.fa !== 'cocina'; }
export function hud(vista) { const f = vista.ban.foto; if (!f) return ''; return `<span style="color:#7dff9a">🍽️ ${f.h}/${vista.init.meta} platos</span>`; }
export function estadoBotones(vista) {
  const f = vista.ban.foto, yo = D.mio(vista); if (!yo || !f) return null; const tp = soyTopo(vista) && !yo.fn, cs = cdSab(vista), ca = yo.ac === 'campana';
  return { a: { texto: TEXTO[yo.ac] || 'USAR', apagado: !yo.ac, resaltado: !!yo.ac && !ca }, b: { texto: 'SALTAR' }, c: tp ? { texto: `${SABOT[cont(vista, yo)][0]}\n${SABOT[cont(vista, yo)][1]}`, recarga: cs / 17, resaltado: !cs } : { oculto: true } };
}
void M;
