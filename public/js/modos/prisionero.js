// ============================================================
//  modos/prisionero.js — Balón prisionero (lo que ve cada móvil)
// ============================================================
import * as D from '../mundo3d.js';
import { mapaPrisionero } from '../mapas-mini3d.js';
import { mano, pie } from '../avatar3d-gestos.js';
import { sonido, vibrar } from '../audio.js';

const { THREE, M, m, R3 } = D, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const { alEstado, crearPrediccion, pasoPropio, reconciliar, dibujarEspecial } = D;
const COL = { azul: '#4aa3ff', rojo: '#ff5a5f' }, HEX = { azul: 0x4aa3ff, rojo: 0xff5a5f }, NOM = { azul: 'Azules', rojo: 'Rojos' };
const TIPO = { normal: ['🏐', '', 0xffffff], fuego: ['🔥', 'Balón de fuego', 0xff7a1a], bomba: ['💣', 'Balón bomba', 0x33333d], iman: ['🎯', 'Teledirigido', 0xb06bf0], rebote: ['🪀', 'Rebotón', 0x5fe08a] }, AYU = { rayo: ['⚡', 0xffd23f, 'Rapidez'], escudo: ['🛡️', 0x5fc8ff, 'Escudo'], llave: ['🔑', 0xffb02e, 'Llave: sale uno de los tuyos'] };

// ---------- balones ----------
const geoB = new THREE.SphereGeometry(0.33, 22, 16); let texs = {};
function texBalon(t) { if (texs[t]) return texs[t]; const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d'), k = { normal: ['#fff6e2', '#ff8c2a'], fuego: ['#ff7a1a', '#ffe066'], bomba: ['#2c2c36', '#ff4d4d'], iman: ['#b06bf0', '#ffffff'], rebote: ['#5fe08a', '#fff36b'] }[t]; c.fillStyle = k[0]; c.fillRect(0, 0, 256, 128); c.strokeStyle = k[1]; c.lineWidth = 15; if (t === 'iman') { for (const x of [64, 192]) for (const r of [44, 18]) { c.beginPath(); c.arc(x, 64, r, 0, 7); c.stroke(); } } else { for (const x of [0, 85, 170, 256]) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 34, 64, x, 128); c.stroke(); } c.beginPath(); c.moveTo(0, 64); c.lineTo(256, 64); c.stroke(); } const q = new THREE.CanvasTexture(cv); q.colorSpace = THREE.SRGBColorSpace; q.eterna = true; return (texs[t] = q); }
export function modeloBalon(tipo) { const g = new THREE.Group(), b = new THREE.Mesh(geoB, new THREE.MeshLambertMaterial({ map: texBalon(tipo), emissive: tipo === 'fuego' ? 0x7a2a00 : 0x000000 })); g.add(b); const h = R3.sprite(R3.texturas().luz, TIPO[tipo][2], { blending: THREE.AdditiveBlending }); h.scale.setScalar(1.5); h.material.opacity = tipo === 'normal' ? 0 : 0.55; g.add(h); g.userData = { b, h, x: null }; return g; }

export function iniciar(vista) {
  const eq = (d) => COL[d.eq], z = (vista.init.mapa);
  const B = D.iniciar(vista, {
    construir: (E, mapa) => mapaPrisionero(E, mapa), dist: 4.3, alto: 1.95, lado: 0.6, incl: -0.08, limite: 0.85, fov: 66, dash: 'c', botonesMirar: ['a'], raton: true, yAvisos: 0.37, sens: 0.0062,
    fisica: { cdDash: 2 }, clave: (d) => d.eq, color: eq, vestir: (g, i, d) => M.vestirJugador(g, i, COL[d.eq]),
    antesDePaso: (v, p, e, yo) => { const a = yo.eq === 'azul', C = z.carcel, W = z.ancho, md = z.medio, q = 32; p.zona = yo.pr ? (a ? [W - C + q, W - q] : [q, C - q]) : a ? [C + q, md - q] : [md + q, W - C - q]; },
    mira: (d, yo, B2) => (d.ba || d.at || yo ? (yo ? B2.mira.giro : d.r) : null), postura, despues, hud: pintarHud, zoom: (v, yo) => (yo && yo.ca > 0 ? 7 * yo.ca : 0),
  });
  B.balones = new Map(); B.ayudas = new Map(); B.escudos = new Map(); B.miCarga = 0; void pie;
}

// ---------- posturas ----------
function postura(vista, g, p, d, dt, t, soyYo) {
  const u = g.userData, J = u.J; if (!J) return;
  if (d.ko) { u.tKo = (u.tKo || 0) + dt; J.raiz.rotation.z = Math.min(1.5, u.tKo * 5); J.raiz.position.y = Math.max(-0.72, -u.tKo * 2.4); J.hombroI.rotation.set(1.6, 0, 0.6); J.hombroD.rotation.set(-1.6, 0, 0.6); return; } u.tKo = 0; J.raiz.rotation.z = 0;
  const ca = soyYo ? Math.max(d.ca, vista.ban.miCarga || 0) : d.ca;
  if (d.at) { for (let i = 0; i < 2; i++) mano(J, i, V(0.42, 0.24, (i ? 1 : -1) * 0.15), V(-0.3, -1, (i ? 1 : -1)), V(0.4, 1, 0), V(1, 0, -(i ? 1 : -1) * 0.4)); J.torso.rotation.z = -0.2; } else if (d.ti) { mano(J, 1, V(0.62, 0.28, 0.02), V(-0.2, -0.5, 1), V(1, -0.2, 0), V(0, -1, 0)); J.torso.rotation.y = 0.35; J.torso.rotation.z = -0.3; } else if (d.ba) { const k = Math.min(1, ca * 1.4); mano(J, 1, V(0.34 - k * 0.5, 0.1 + k * 0.5, 0.2 + k * 0.1), V(-0.3, -0.6, 1), V(0.5, 0.8, 0), V(0.8, -0.5, 0)); if (k > 0.05) { mano(J, 0, V(0.5, 0.2, -0.16), V(-0.2, -1, -0.6), V(1, 0, 0), V(0, -1, 0)); J.torso.rotation.y = -0.4 * k; J.torso.rotation.z = 0.12 * k; } else mano(J, 0, V(0.36, 0.05, -0.02), V(-0.3, -0.7, -1), V(0.5, 0.6, 0.4), V(0, 0, 1)); }
}

const _h = new THREE.Vector3();
function despues(vista, f, yo, yoD, dt, t, estado) {
  const B = vista.ban, E = B.E, pos = new Map(estado.jugadores.map((q) => [q.id, q])), hay = new Set(); if (E.euforia > 0) E.euforia -= dt;
  // mi carga, sin esperar a la red
  const a = !!(vista.entrada?.b || {}).a; B.miCarga = yoD && yoD.ba && f.f === 'juego' && a && !B.sinSoltar ? Math.min(1, B.miCarga + dt / 0.8) : 0; if (yoD && !yoD.ba) B.sinSoltar = a; else if (!a) B.sinSoltar = false;
  for (const [id, tipo, x, y, z, vx, vy, vz, est, eq] of f.b) {
    hay.add(id); let o = B.balones.get(id); if (!o) { o = modeloBalon(tipo); E.mundo.add(o); B.balones.set(id, o); } const u = o.userData;
    if (typeof est === 'string') { // en la mano de alguien
      const g = B.modelos.get(est), J = g && g.userData.J; o.visible = !!(g && g.visible); u.x = null; if (!J) continue; J.munecaD.updateWorldMatrix(true, false); _h.set(0.02, -0.2, 0); J.munecaD.localToWorld(_h); o.position.lerp(_h, u.enMano === est ? 1 : 0.5); u.enMano = est; u.h.material.opacity = tipo === 'normal' ? 0 : 0.45; continue;
    }
    o.visible = true; u.enMano = null; const k = Math.min(0.12, (performance.now() - (vista.ultimaRecepcion || 0)) / 1000), tx = m(x + vx * k), ty = Math.max(0.33, m(z + vz * k)), tz = m(y + vy * k);
    if (u.x === null || Math.hypot(o.position.x - tx, o.position.z - tz) > 5) o.position.set(tx, ty, tz); else { const q = 1 - Math.exp(-dt * 22); o.position.x += (tx - o.position.x) * q; o.position.y += (ty - o.position.y) * q; o.position.z += (tz - o.position.z) * q; } u.x = 1;
    const v = Math.hypot(vx, vy) / 40; if (v > 0.2) { _h.set(vy, 0, -vx).normalize(); u.b.rotateOnWorldAxis(_h, v * dt * 2.4); }
    // en vuelo: estela del color del equipo que lo ha tirado (para saber si te puede dar)
    const eqn = eq === 1 ? 'azul' : eq === 2 ? 'rojo' : null; if (est === 1 && eqn) { u.h.material.color.setHex(HEX[eqn]); u.h.material.opacity = 0.85; u.h.scale.setScalar(1.9); u.te = (u.te || 0) + dt; if (u.te > 0.028) { u.te = 0; R3.soplo(vista, o.position, tipo === 'fuego' ? 0xff8a2a : HEX[eqn], tipo === 'fuego' ? 0.75 : 0.42, 0.34, true); } } else { u.h.material.color.setHex(TIPO[tipo][2]); u.h.material.opacity = tipo === 'normal' ? 0 : 0.4 + Math.sin(t * 6) * 0.15; u.h.scale.setScalar(1.5); }
  }
  for (const [id, o] of B.balones) if (!hay.has(id)) { E.mundo.remove(o); B.balones.delete(id); }
  D.lista(vista, B.ayudas, f.o, (q) => D.premio(AYU[q[1]][0], AYU[q[1]][1]), (o, q) => { o.position.set(m(q[2]), 0, m(q[3])); o.userData.s.position.y = 0.85 + Math.sin(t * 2.6 + q[0]) * 0.1; });
  for (const d of f.j) { let o = B.escudos.get(d.id); if (d.es || d.iv) { if (!o) { o = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), new THREE.MeshBasicMaterial({ color: 0x5fc8ff, transparent: true, opacity: 0.22, depthWrite: false })); E.mundo.add(o); B.escudos.set(d.id, o); } o.material.color.setHex(d.es ? 0x5fc8ff : 0xffffff); o.material.opacity = d.es ? 0.22 : 0.1 + Math.abs(Math.sin(t * 9)) * 0.14; const p = pos.get(d.id); if (p) o.position.set(m(p.x), m(p.z) + 0.95, m(p.y)); } else if (o) { E.mundo.remove(o); B.escudos.delete(d.id); } }
}

function pintarHud(ctx, vista, f, yo, yoD, W, H, dt, t) {
  const u = Math.min(W, H), B = vista.ban, r = W < 700 ? 10 : 12, y = 76; if (!yoD) return;
  // las caras: azules a la izquierda y rojos a la derecha; los presos, tachados
  for (const [eq, s] of [['azul', -1], ['rojo', 1]]) { const l = f.j.filter((q) => q.eq === eq).sort((a, b) => a.pr - b.pr); l.forEach((q, i) => { ctx.save(); ctx.translate(s * (46 + r + i * r * 2.35), 0); D.caras(ctx, vista, [{ id: q.id, fuera: !!(q.pr || q.ko), marca: q.pr ? '⛓️' : q.ba ? '🏐' : '' }], W, y, r); ctx.restore(); }); }
  if (f.f === 'juego') {
    // mirilla
    const cx = W / 2, cy = H / 2, c = B.miCarga; ctx.save(); ctx.strokeStyle = 'rgba(20,20,36,0.55)'; ctx.lineWidth = 5; const cruz = () => { ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 7); ctx.moveTo(cx - 3, cy); ctx.lineTo(cx + 3, cy); ctx.stroke(); }; cruz(); ctx.strokeStyle = yoD.ba ? '#ffd23f' : '#ffffff'; ctx.lineWidth = 2.4; cruz(); if (c > 0) { ctx.strokeStyle = c >= 1 ? '#ff5a4a' : '#ffd23f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, 22, -Math.PI / 2, -Math.PI / 2 + c * Math.PI * 2); ctx.stroke(); } if (yoD.at) { ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.stroke(); } ctx.restore();
    // un balón rival viene hacia mí
    if (yo && !yoD.pr) for (const b of f.b) if (b[8] === 1 && b[9] !== (yoD.eq === 'azul' ? 1 : 2)) { const dx = yo.x - b[2], dy = yo.y - b[3], v = Math.hypot(b[5], b[6]) || 1, tt = (dx * b[5] + dy * b[6]) / (v * v); if (tt > 0 && tt < 0.9 && Math.abs(dx * b[6] - dy * b[5]) / v < 90) { D.vineta(ctx, W, H, '255,60,40', 0.35); M.rotulo(ctx, yoD.ba ? '¡CUIDADO!' : '¡ATRÁPALO O ESQUIVA!', W / 2, H * 0.33, u * 0.05, '#ff6a5a', 0.6 + Math.sin(t * 20) * 0.4); break; } }
    if (yoD.ba) { const b = f.b.find((q) => q[0] === yoD.ba); if (b && b[1] !== 'normal') M.rotulo(ctx, `${TIPO[b[1]][0]} ${TIPO[b[1]][1]}`, W / 2, H * 0.62, u * 0.045, '#ffd23f'); if (yoD.tm < 3.2) M.rotulo(ctx, `¡Tíralo! ${Math.ceil(yoD.tm)}`, W / 2, H * 0.69, u * 0.05, '#ff6a5a'); }
    else if (yo) { let q = null, md = 1e9; const z = vista.pred?.zona; for (const b of f.b) if (b[8] === 0 && (!z || (b[2] > z[0] - 40 && b[2] < z[1] + 40))) { const d = Math.hypot(b[2] - yo.x, b[3] - yo.y); if (d < md) { md = d; q = b; } } if (q) D.flecha(ctx, vista, q[2], q[3], 0.9, W, H, TIPO[q[1]][0], '#ffd23f'); }
    if (yoD.pr) M.rotulo(ctx, '⛓️ Estás en la cárcel: dale a un rival y quedas libre', W / 2, H * 0.28, u * 0.042, '#ffd23f', 0.95); else if (f.j.filter((q) => q.eq === yoD.eq && !q.pr && !q.ko).length === 1 && f.j.filter((q) => q.eq === yoD.eq).length > 1) M.rotulo(ctx, '¡Solo quedas tú!', W / 2, H * 0.28, u * 0.045, '#ff6a5a', 0.7 + Math.sin(t * 6) * 0.3);
  }
}

export function efecto(vista, e) {
  if (!vista.ban) return true; const soyYo = e.id === vista.miId, n = e.id ? D.nombreDe(vista, e.id) : '', v = e.x !== undefined ? D.cerca(vista, e.x, e.y) : 1, B = vista.ban, yo = D.mio(vista), de = e.de ? D.nombreDe(vista, e.de) : '';
  switch (e.t) {
    case 'ronda': D.aviso(vista, `Ronda ${e.n}`, '#ffd23f', 2.4); if (yo) D.aviso(vista, `Vas con los ${NOM[yo.eq].toUpperCase()}`, COL[yo.eq], 2.8); return true;
    case 'ya': sonido.pitido(); D.aviso(vista, '¡A POR LOS BALONES!', '#ffffff', 1.1, true); return true;
    case 'tira': sonido.fiu(Math.max(0.15, soyYo ? 1 : v * 0.8) * (0.7 + e.f * 0.6)); if (e.b === 'fuego') sonido.chisporroteo(v); if (soyYo) vibrar(25); return true;
    case 'agarra': if (soyYo) { sonido.toc(1); vibrar(15); if (e.b !== 'normal') D.aviso(vista, `${TIPO[e.b][0]} ${TIPO[e.b][1]}`, '#ffd23f', 1.4); } return true;
    case 'bote': sonido.pelotazo(v * 0.35 * e.v); return true;
    case 'manos': if (soyYo) sonido.fiu(0.35); return true;
    case 'dado': sonido.pelotazo(Math.max(0.3, v)); B.E.euforia = 1.2; R3.chispazo(vista, e.x, e.y, e.z + 40, 0xffffff, 14, 0.4); if (soyYo) { vibrar([120, 50, 120]); D.temblar(vista, 1); D.aviso(vista, '¡A LA CÁRCEL!', '#ff5a4a', 1.5, true); if (de) D.aviso(vista, `Te ha dado ${de}`, '#ffffff', 2.2); } else if (e.de === vista.miId) { sonido.caja(1); vibrar(60); D.aviso(vista, `🎯 ¡Le has dado a ${n}!`, '#7dff9a', 2); } else D.aviso(vista, de ? `🎯 ${de} le ha dado a ${n}` : `${n}, ¡a la cárcel!`, '#ffffff', 1.8); return true;
    case 'atrapado': sonido.atrapa(Math.max(0.4, v)); B.E.euforia = 1.6; R3.chispazo(vista, e.x, e.y, e.z + 50, 0x7dff9a, 22, 0.5); D.aviso(vista, soyYo ? `🧤 ¡ATRAPADO! ${de} a la cárcel` : e.de === vista.miId ? `🧤 ¡${n} te lo ha atrapado!` : `🧤 ¡${n} atrapa el balón de ${de}!`, soyYo ? '#7dff9a' : '#ffd23f', 2.4); if (soyYo) vibrar([40, 30, 40]); return true;
    case 'libre': sonido.destello(soyYo ? 1 : 0.5); if (soyYo) { D.aviso(vista, '🔓 ¡LIBRE!', '#7dff9a', 1.4, true); vibrar(80); } else D.aviso(vista, `🔓 ${n} vuelve a la pista`, '#7dff9a', 1.8); return true;
    case 'preso': return true;
    case 'escudo': sonido.crack(); R3.chispazo(vista, e.x, e.y, e.z + 40, 0x5fc8ff, 22, 0.5); if (soyYo) { D.aviso(vista, '🛡️ ¡El escudo te ha salvado!', '#5fc8ff', 2); vibrar(80); } return true;
    case 'bum': R3.explosion(vista, { x: e.x, y: e.y, z: e.z, r: 165 }, v); sonido.boom(Math.max(0.3, v)); D.temblar(vista, v * 1.2); return true;
    case 'puf': R3.chispazo(vista, e.x, e.y, e.z, 0xffd23f, 10, 0.4); return true;
    case 'especial': sonido.susurro(0.7); D.aviso(vista, `${TIPO[e.b][0]} ¡${TIPO[e.b][1]} en el centro!`, '#ffd23f', 2.2); return true;
    case 'coge': sonido.caja(soyYo ? 1 : v * 0.3); if (soyYo) D.aviso(vista, `${AYU[e.q][0]} ${AYU[e.q][2]}`, '#ffffff', 1.8); return true;
    case 'canon': sonido.pum(v * 0.4); R3.soplo(vista, V(m(e.x), 0.4, m(e.y)), 0xffffff, 0.8, 0.5); return true;
    case 'tarde': if (soyYo) D.aviso(vista, '¡Demasiado tiempo con el balón!', '#ff6a5a', 1.8); return true;
    case 'oro': sonido.alarma(); D.aviso(vista, '¡Empate! El próximo que dé, decide', '#ffd23f', 3); return true;
    case 'gana': sonido.gol(); B.E.euforia = 4; D.aviso(vista, e.eq ? `🏆 ¡RONDA PARA LOS ${NOM[e.eq].toUpperCase()}!` : '¡Ronda empatada!', e.eq ? COL[e.eq] : '#ffffff', 3.6, true); return true;
    default: return true;
  }
}
export function ocultarMandos(vista) { const f = vista.ban && vista.ban.foto; return !f || f.f === 'cuenta' || f.f === 'fin'; }
export function hud(vista) { const f = vista.ban.foto; if (!f) return ''; return `<span style="color:${COL.azul}">${f.g[0]}</span><span class="guion">–</span><span style="color:${COL.rojo}">${f.g[1]}</span><span class="meta">a ${vista.init.meta}</span>`; }
export function estadoBotones(vista) { const yo = D.mio(vista); if (!yo) return null; const p = vista.pred; return { a: yo.ba ? { texto: vista.ban.miCarga > 0 ? '¡SUELTA!' : '🏐\nLANZAR', resaltado: true } : { texto: '🧤\nATRAPAR', recarga: yo.ct, resaltado: !!yo.at }, b: { texto: 'SALTAR' }, c: { texto: 'ESQUIVAR', recarga: (p ? p.cdDash : yo.cd) / 2 } }; }
