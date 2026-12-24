// ============================================================
//  modos/carrera.js — Dibujo de SUBASTA Y CARRERA
// ------------------------------------------------------------
//  · TIENDA: una capa encima del juego (HTML) para elegir
//    vehículo, comprar objetos y pedir en secreto un especial.
//  · CARRERA: cámara que te sigue, carretera, peligros, monedas,
//    vehículos en 3D con tu personaje del vestíbulo conduciendo.
//  · PODIO: tabla con los puntos de la carrera.
// ============================================================

import { PISTAS, ANCHO_PISTA as ANCHO_BASE, muestras, peligros, azarSemilla, atajo, looping } from '../compartido/pistas.mjs';

// el ancho de la pista lo decide el servidor según los jugadores
let ANCHO_PISTA = ANCHO_BASE;
import * as M from '../motor3d.js';
import { construirPista, camaraPista } from '../pistas3d.js';
import { modeloVehiculo, montar, animarVehiculo } from '../vehiculos3d.js';
import { sonido, vibrar } from '../audio.js';

const LINEA = '#1b1b2f';
const TEMA = {
  ciudad: { fondo: '#5d6573', borde: '#d9d9d9', asfalto: '#3b3f48', linea: '#ffd23f' },
  playa: { fondo: '#f2d59b', borde: '#ffffff', asfalto: '#7a7064', linea: '#ffffff' },
  volcan: { fondo: '#3b2a2a', borde: '#ff7b2e', asfalto: '#2a2526', linea: '#ffb36b' },
  selva: { fondo: '#4f8a45', borde: '#f4b942', asfalto: '#7a6248', linea: '#fff0c0' },
  desierto: { fondo: '#e8c078', borde: '#d9572f', asfalto: '#8a705a', linea: '#ffffff' },
  nieve: { fondo: '#eef6ff', borde: '#d0463c', asfalto: '#6d7886', linea: '#ffffff' },
};

export function iniciar(vista) {
  ANCHO_PISTA = vista.init.anchoPista || ANCHO_BASE;
  vista.car = { locuras: vista.init.locuras, E: M.escena3d(), pistaHecha: null, foto: null, angulos: new Map(), coches: new Map(), cartel: null, avisos: [], miEspecial: null, decor: new Map(), tienda: null, firma: '', paso: 1 };
  crearTienda(vista);
}

export function ocultarMandos(vista) {
  const f = vista.car.foto;
  return !f || f.f === 'tienda' || f.f === 'podio' || f.f === 'fin';
}

export function alEstado(vista, foto) {
  vista.car.foto = foto;
  if (foto.f === 'tienda') pintarTienda(vista, foto);
  else if (vista.car.tienda) vista.car.tienda.classList.add('oculto');
}

// ============================================================
//  TIENDA (HTML)
// ============================================================
function crearTienda(vista) {
  const viejo = document.getElementById('tienda-carrera');
  if (viejo) viejo.remove();
  const d = document.createElement('div');
  d.id = 'tienda-carrera';
  d.className = 'oculto';
  (document.getElementById('pantalla-juego') || document.body).appendChild(d);
  vista.car.tienda = d;
  vista.car.firma = '';
  // deslizar la lista con el dedo no es mover el joystick
  for (const t of ['pointerdown', 'touchstart', 'touchmove']) d.addEventListener(t, (ev) => ev.stopPropagation(), { passive: true });
  d.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-acc]');
    if (!b || b.disabled) return;
    const acc = b.dataset.acc;
    sonido.clic?.();
    if (acc === 'vehiculo') vista.enviarAccion({ t: 'vehiculo', v: b.dataset.v });
    else if (acc === 'comprar') vista.enviarAccion({ t: 'comprar', o: b.dataset.o });
    else if (acc === 'vender') vista.enviarAccion({ t: 'vender', i: Number(b.dataset.i) });
    else if (acc === 'especial') {
      const e = vista.car.miEspecial === b.dataset.e ? null : b.dataset.e;
      vista.car.miEspecial = e;
      vista.enviarAccion({ t: 'especial', e });
      vista.car.firma = ''; pintarTienda(vista, vista.car.foto);
    } else if (acc === 'listo') vista.enviarAccion({ t: 'listo' });
    else if (acc === 'paso') { vista.car.paso = Number(b.dataset.n); vista.car.firma = ''; pintarTienda(vista, vista.car.foto); }
  });
}

// Fotos de los 11 vehículos (con tu color), hechas una vez con el mismo motor 3D del juego
function fotosVehiculos(vista) {
  const C = vista.car, color = (vista.jugadoresSala.get(vista.miId) || {}).color || '#ff5a5f'; if (C.fotos && C.fotos.color === color) return C.fotos;
  const F = { color }, R = C.E.renderer, esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1.5, 0.1, 50), w = 330, h = 220;
  try {
    esc.add(new THREE.HemisphereLight(0xffffff, 0x8a8fb8, 2.4)); const sol = new THREE.DirectionalLight(0xfff2dc, 2.6); sol.position.set(3, 6, 5); esc.add(sol);
    const pr = R.getPixelRatio(), fondo = R.getClearAlpha(); R.setPixelRatio(1); R.setSize(w, h, false); R.setClearColor(0x2b2a55, 1);
    for (const id of Object.keys(vista.init.vehiculos)) {
      const v = modeloVehiculo(id, color); v.rotation.y = 0.62; esc.add(v); const cj = new THREE.Box3().setFromObject(v), c = cj.getCenter(new THREE.Vector3()), t = cj.getSize(new THREE.Vector3()), d = Math.max(t.x / 1.5, t.y * 1.12, t.z * 0.7) * 2.55 + 0.7;
      cam.position.set(c.x + d * 0.12, c.y + d * 0.36, c.z + d); cam.lookAt(c); R.render(esc, cam);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(R.domElement, 0, 0, w, h); F[id] = cv.toDataURL('image/webp', 0.86); esc.remove(v);
    }
    R.setPixelRatio(pr); R.setClearColor(0x000000, fondo); C.E.ancho = 0;                 // que la partida vuelva a su tamaño
  } catch { /* sin fotos: se ven los emojis */ }
  C.fotos = F; return F;
}
const PASOS = [['1', 'Vehículo'], ['2', 'Objetos'], ['3', 'Especial secreto']];
const rayitas = (v, a, b) => { const n = Math.max(1, Math.min(5, Math.round((v - a) / (b - a) * 4) + 1)); return `<i class="tc-ray">${'<u></u>'.repeat(n)}${'<s></s>'.repeat(5 - n)}</i>`; };

function pintarTienda(vista, f) {
  const C = vista.car, d = C.tienda, I = vista.init;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!d || !yo) return;
  d.classList.remove('oculto');
  if (f.tf < 0.2) { C.miEspecial = null; C.paso = 1; }
  const firma = JSON.stringify([yo.v, yo.inv, yo.din, yo.li, f.tt, f.oferta, C.miEspecial, f.j.map((q) => q.li), C.paso]);
  if (firma === C.firma) return;
  // (no se repinta la lista si solo ha cambiado el reloj: así no se corta el deslizar con el dedo)
  const cuerpo = JSON.stringify([yo.v, yo.inv, yo.din, f.oferta, C.miEspecial, C.paso, yo.li]);
  C.firma = firma;
  const huecos = I.vehiculos[yo.v].huecos || 3, v = I.vehiculos[yo.v];
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?', listos = f.j.filter((q) => q.li);
  if (cuerpo !== C.firmaCuerpo) {
    C.firmaCuerpo = cuerpo; const F = fotosVehiculos(vista), viejo = d.querySelector('.tc-hoja'), scroll = viejo && viejo.dataset.paso === String(C.paso) ? viejo.scrollTop : 0;
    const hojas = {
      1: () => `<div class="tc-reja tc-r-veh">${Object.entries(I.vehiculos).map(([id, q]) => `
        <button class="tc-carta tc-veh ${yo.v === id ? 'sel' : ''}" data-acc="vehiculo" data-v="${id}">${F[id] ? `<img src="${F[id]}" alt="">` : `<span class="tc-emo">${q.emoji}</span>`}
          <b>${q.nombre}</b><div class="tc-datos"><em>Velocidad</em>${rayitas(q.vmax, 8.6, 10.1)}<em>Aceleración</em>${rayitas(q.acel, 0.22, 0.42)}<em>Giro</em>${rayitas(q.giro, 0.055, 0.12)}</div></button>`).join('')}</div>`,
      2: () => `<div class="tc-reja tc-r-obj">${Object.entries(I.objetos).map(([id, o]) => {
        const lleno = yo.inv.length >= huecos, caro = yo.din < o.precio;
        return `<button class="tc-carta tc-obj ${lleno || caro ? 'no' : ''}" data-acc="comprar" data-o="${id}" ${lleno || caro ? 'disabled' : ''}><span class="tc-emo">${o.emoji}</span><div><b>${o.nombre}</b><small>${o.desc}</small></div><span class="tc-precio">💰 ${o.precio}</span></button>`; }).join('')}</div>`,
      3: () => `<div class="tc-reja tc-r-esp${(f.oferta || []).length > 8 ? ' muchos' : ''}">${(f.oferta || []).map((id) => { const e = I.especiales[id]; return `<button class="tc-carta tc-esp ${C.miEspecial === id ? 'sel' : ''}" data-acc="especial" data-e="${id}"><span class="tc-emo">${e.emoji}</span><div><b>${e.nombre}</b><small>${e.desc}</small></div></button>`; }).join('')}</div>`,
    };
    const ayuda = { 1: `${v.emoji} <b>${v.nombre}:</b> ${v.desc}`, 2: yo.inv.length ? 'Toca un objeto de abajo para devolverlo' : `Tienes ${I.dinero} monedas y ${huecos} huecos`, 3: 'Elige uno. Solo te lo llevas si <b>nadie más</b> lo pide' };
    const slots = Array.from({ length: huecos }, (_, k) => yo.inv[k] ? `<button class="tc-slot lleno" data-acc="vender" data-i="${k}" title="Tocar para devolver">${I.objetos[yo.inv[k]].emoji}</button>` : '<span class="tc-slot"></span>').join('');
    d.innerHTML = `
      <div class="tc-cab"><span class="tc-tit">Carrera ${f.n}/${I.carreras} · ${PISTAS[f.pista].nombre}</span>
        <div class="tc-pasos">${PASOS.map(([n, t]) => `<button class="${C.paso === Number(n) ? 'sel' : ''}" data-acc="paso" data-n="${n}"><b>${n}</b> ${t}${n === '3' && C.miEspecial ? ' ✓' : ''}</button>`).join('')}</div>
        <span class="tc-tiempo"></span></div>
      <div class="tc-hoja" data-paso="${C.paso}">${hojas[C.paso]()}</div>
      <div class="tc-pie"><span class="tc-dinero">💰 ${yo.din}</span><div class="tc-slots">${slots}${C.miEspecial ? `<span class="tc-slot esp" title="Tu especial (si nadie más lo pide)">${I.especiales[C.miEspecial].emoji}</span>` : ''}</div>
        <p class="tc-desc">${ayuda[C.paso]}</p>
        ${C.paso < 3 && !yo.li ? `<button class="btn tc-sig" data-acc="paso" data-n="${C.paso + 1}">SIGUIENTE ▸</button>` : `<button class="btn ${yo.li ? 'gris' : ''}" data-acc="listo">${yo.li ? 'ESPERANDO…' : '¡LISTO!'}</button>`}</div>`;
    d.querySelector('.tc-hoja').scrollTop = scroll;
  }
  d.querySelector('.tc-tiempo').innerHTML = `⏱ ${f.tt} s <small>✓ ${listos.length}/${f.j.length}</small>`;
  d.querySelector('.tc-tiempo').title = listos.map((q) => nombre(q.id)).join(', ');
}

// ============================================================
//  CARRERA (dibujo con cámara propia)
// ============================================================
function prepararPista(C, id) {
  C.pistaHecha = id; C.coches.clear(); M.limpiar(C.E); construirPista(C.E, id, ANCHO_PISTA, C.locuras !== false); C.cosas = cosas3d(C.E); C.bicho = C.locuras !== false && atajo(id) ? bicho(C.E, atajo(id).tipo) : null; C.fan = null; C.vuelta = null;
}

// ------------------------------------------------------------
//  Monedas, aceite, muros y misiles en 3D (se reutilizan siempre los mismos)
// ------------------------------------------------------------
const THREE = M.THREE, m = (px) => px / 40;
// Lo que se mueve se ve un poco de lado (como desde una grúa): así se les ve la cara a los pilotos
const LADEO = 0.78;
function cosas3d(E) {
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o }), oro = L(0xffcf33, { emissive: 0x5a3d00 }), can = L(0xb8860b, { emissive: 0x2a1c00 });
  const monedas = new THREE.Group(), lista = (crear, padre = E.mundo) => { const q = []; return (n) => { while (q.length < n) { const o = crear(); padre.add(o); q.push(o); } q.forEach((o, i) => { o.visible = i < n; }); return q; }; };
  E.mundo.add(monedas); const gm = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 22).rotateX(Math.PI / 2), g2 = new THREE.TorusGeometry(0.4, 0.06, 8, 24), g3 = new THREE.BoxGeometry(0.1, 0.4, 0.13), gs = new THREE.CircleGeometry(0.4, 16).rotateX(-Math.PI / 2), ms = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  const ladr = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#d9c3b4'; c.fillRect(0, 0, 128, 64); for (let f = 0; f < 4; f++) for (let k = -1; k < 4; k++) { c.fillStyle = ['#b5523b', '#a8462f', '#c25f45'][(f * 2 + k + 3) % 3]; c.fillRect(k * 34 + (f % 2) * 17 + 1, f * 16 + 1, 31, 13); } const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; return x; })();
  const aceiteG = (() => { const s = new THREE.CircleGeometry(1, 28), P = s.attributes.position; for (let k = 1; k < P.count; k++) { const f = 0.86 + Math.sin(k * 1.35) * 0.1 + Math.sin(k * 3.1) * 0.05; P.setXY(k, P.getX(k) * f, P.getY(k) * f); } return s.rotateX(-Math.PI / 2); })();
  return {
    monedas: lista(() => { const o = new THREE.Group(), g = new THREE.Group(); const s = new THREE.Mesh(gs, ms); s.position.y = 0.07; o.add(s, g); g.position.y = 0.85; g.rotation.x = -LADEO; const e = new THREE.Group(); g.add(e); e.add(new THREE.Mesh(gm, oro), new THREE.Mesh(g2, can), new THREE.Mesh(g3, can)); o.userData.e = e; return o; }, monedas),
    aceites: lista(() => { const o = new THREE.Group(); const a = new THREE.Mesh(aceiteG, new THREE.MeshBasicMaterial({ color: 0x121016, transparent: true, opacity: 0.92, depthWrite: false })); a.scale.setScalar(1.45); a.position.y = 0.085; const b = new THREE.Mesh(aceiteG, new THREE.MeshBasicMaterial({ color: 0x7a5cff, transparent: true, opacity: 0.4, depthWrite: false })); b.scale.set(0.6, 1, 0.3); b.position.set(-0.3, 0.09, -0.3); b.rotation.y = 0.4; o.add(a, b); return o; }),
    muros: lista(() => { const o = new THREE.Mesh(new THREE.BoxGeometry(3, 1.15, 0.9), new THREE.MeshLambertMaterial({ map: ladr })); return o; }),
    misiles: lista(() => { const o = new THREE.Group(), r = L(0xe63946), c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.95, 14), L(0xf4f4f6)), p = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 14), r); c.rotation.z = p.rotation.z = -Math.PI / 2; p.position.x = 0.68; o.add(c, p); for (let k = 0; k < 4; k++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.03), r); a.position.set(-0.38, Math.cos(k * Math.PI / 2) * 0.24, Math.sin(k * Math.PI / 2) * 0.24); a.rotation.x = k * Math.PI / 2; o.add(a); } const f = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.8, 10), new THREE.MeshBasicMaterial({ color: 0xffa52e })); f.rotation.z = Math.PI / 2; f.position.x = -0.85; o.add(f); o.userData.f = f; o.rotation.order = 'YXZ'; return o; }),
  };
}
// lo que se cruza en medio del atajo: bola de demolición, cangrejo, roca ardiendo, bola de nieve, tronco o escarabajo
function bicho(E, tipo) {
  const g = new THREE.Group(), q = new THREE.Group(), L = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e }), esf = new THREE.SphereGeometry(1, 22, 16), pon = (geo, mt, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = true; q.add(o); return o; };
  if (tipo === 'demolicion') { pon(esf, L(0x33363f), 0, 0, 0, 1.05, 1.05, 1.05); for (let k = 0; k < 10; k++) pon(new THREE.TorusGeometry(0.16, 0.05, 6, 12), L(0x9aa4b2), 0, 1.15 + k * 0.28, 0, 1, 1, 1, 0, k % 2 ? Math.PI / 2 : 0); }
  if (tipo === 'cangrejo') { const c = L(0xff5a3a); pon(esf, c, 0, 0, 0, 1.0, 0.62, 0.8); for (const s of [-1, 1]) { pon(esf, c, 0.75, 0.15, s * 0.95, 0.42, 0.34, 0.3); pon(new THREE.TorusGeometry(0.28, 0.11, 8, 14, 4.4), c, 1.2, 0.2, s * 1.0, 1, 1, 1, Math.PI / 2); pon(esf, L(0xffffff), 0.55, 0.72, s * 0.28, 0.17, 0.17, 0.17); pon(esf, L(0x111118), 0.66, 0.76, s * 0.28, 0.08, 0.08, 0.08); for (let k = 0; k < 3; k++) pon(new THREE.CylinderGeometry(0.07, 0.04, 0.9, 6), c, -0.5 + k * 0.4, -0.2, s * 0.95, 1, 1, 1, s * 1.0); } }
  if (tipo === 'roca') { pon(new THREE.IcosahedronGeometry(1.05, 1), L(0x3a2622, 0x2a0a00), 0, 0, 0); for (let k = 0; k < 9; k++) pon(new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: 0xff8a2a }), Math.cos(k * 2.4) * 0.8, Math.sin(k * 1.7) * 0.8, Math.sin(k * 2.4) * 0.8, 1, 0.6, 1); }
  if (tipo === 'nieve') { pon(esf, L(0xf4faff), 0, 0, 0, 1.1, 1.1, 1.1); for (let k = 0; k < 7; k++) pon(esf, L(0xdce9f8), Math.cos(k * 2.2) * 0.95, Math.sin(k * 1.9) * 0.9, Math.sin(k * 2.2) * 0.95, 0.32, 0.28, 0.32); pon(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), L(0x8a5a34), 0.3, 0.5, 0.7, 1, 1, 1, 0.8, 0, 0.5); }
  if (tipo === 'tronco') { pon(new THREE.CylinderGeometry(0.62, 0.68, 2.6, 18), L(0x9a6a3e), 0, 0, 0, 1, 1, 1, Math.PI / 2); for (const s of [-1, 1]) pon(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 18), L(0xe0bd8a), 0, 0, s * 1.32, 1, 1, 1, Math.PI / 2); for (let k = 0; k < 14; k++) pon(new THREE.ConeGeometry(0.1, 0.42, 6), L(0xd8dde4), Math.cos(k * 1.26) * 0.8, Math.sin(k * 1.26) * 0.8, (k % 5 - 2) * 0.5, 1, 1, 1, 0, 0, k * 1.26 - Math.PI / 2); }
  if (tipo === 'escarabajo') { const c = L(0x2a5a7a, 0x0a1a2a); pon(esf, c, 0, 0, 0, 1.2, 0.72, 0.9); pon(esf, L(0x1b2a3a), 1.05, -0.05, 0, 0.45, 0.36, 0.5); pon(new THREE.BoxGeometry(2.1, 0.04, 0.05), L(0x111820), -0.05, 0.71, 0); for (const s of [-1, 1]) { pon(esf, L(0xffd23f), 1.3, 0.12, s * 0.26, 0.1, 0.12, 0.1); for (let k = 0; k < 3; k++) pon(new THREE.CylinderGeometry(0.08, 0.05, 1.0, 6), L(0x1b2a3a), -0.6 + k * 0.6, -0.25, s * 0.95, 1, 1, 1, s * 1.0); } }
  q.position.y = 1.1; const s = sombra(); s.scale.set(3.2, 3.0, 1); g.add(q, s); g.userData.q = q; g.userData.rueda = ['roca', 'nieve', 'tronco'].includes(tipo); E.mundo.add(g); return g;
}
// EL FANTASMA de tu mejor vuelta: se graba en este móvil y sale en la siguiente vuelta, medio transparente
const guardaFan = (id, d) => { try { localStorage.setItem('fc-fant-' + id, JSON.stringify(d)); } catch {} }, leeFan = (id) => { try { return JSON.parse(localStorage.getItem('fc-fant-' + id)); } catch { return null; } };
function fantasma(C, vista, f, yo, yoD, a, dt) {
  if (!yoD || f.f !== 'juego' || yoD.ac) { if (C.fan) C.fan.g.visible = false; if (yoD && yoD.ac && C.vuelta && !C.vuelta.fin) { C.vuelta.fin = true; cerrarVuelta(C, vista, f); } return; }
  const V = C.vuelta; if (!V || V.n !== yoD.vu) { if (V && yoD.vu > V.n) cerrarVuelta(C, vista, f); C.vuelta = { n: yoD.vu, t0: f.tc, p: [], v: yoD.v, u: -1 }; C.mejor = C.mejorDe === f.pista ? C.mejor : leeFan(f.pista); C.mejorDe = f.pista; }
  const W = C.vuelta, t = f.tc - W.t0; C.tVuelta = t; if (t - W.u >= 0.1) { W.u = t; W.p.push([Math.round(yo.x), Math.round(yo.y), Math.round(a * 100) / 100, yoD.ef?.loop || 0]); }
  const m2 = C.mejor; if (!m2 || !m2.p || m2.p.length < 20) { if (C.fan) C.fan.g.visible = false; return; }
  if (!C.fan || C.fan.v !== m2.v || C.fan.m !== m2) { if (C.fan) C.E.mundo.remove(C.fan.g); const g = new THREE.Group(), lad = new THREE.Group(), gi = new THREE.Group(), v = modeloVehiculo(m2.v, '#ffffff'), mt = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.34, depthWrite: false }); v.traverse((o) => { if (o.isMesh) { o.material = mt; o.castShadow = false; } }); lad.rotation.x = -LADEO; lad.position.y = 1.05; gi.rotation.order = 'YXZ'; gi.scale.setScalar(1.16); gi.add(v); lad.add(gi); g.add(lad); C.E.mundo.add(g); C.fan = { g, gi, v: m2.v, m: m2 }; }
  const k = t / 0.1, i = Math.floor(k), A = m2.p[i], B = m2.p[i + 1], F = C.fan; F.g.visible = !!B; if (!B) return; const q = k - i; let da = B[2] - A[2]; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; F.g.position.set(m(A[0] + (B[0] - A[0]) * q), 0, m(A[1] + (B[1] - A[1]) * q) + 0.35); F.gi.rotation.y = -(A[2] + da * q); enLooping(F.g, F.gi, A[3] && B[3] ? A[3] + (B[3] - A[3]) * q : 0, A[2]); void dt;
}
function cerrarVuelta(C, vista, f) { const V = C.vuelta, t = f.tc - V.t0; if (t < 5 || V.p.length < 20) return; C.ultima = t; const antes = C.mejor && C.mejor.t; if (!antes || t < antes) { C.mejor = { t: Math.round(t * 10) / 10, p: V.p, v: V.v }; C.mejorDe = f.pista; guardaFan(f.pista, C.mejor); aviso(vista, antes ? `👻 ¡Tu mejor vuelta! ${t.toFixed(1)} s (antes ${antes.toFixed(1)})` : `👻 Vuelta en ${t.toFixed(1)} s: ahora verás tu fantasma`, '#bfe8ff'); } }
// sube por el aro: e = 0…1
function enLooping(base, giro, e, ang) { const a = e * Math.PI * 2, R = 2.55; giro.rotation.z = a; if (!e) return; base.position.x += Math.cos(ang) * Math.sin(a) * R; base.position.z += Math.sin(ang) * Math.sin(a) * R; base.position.y = R * (1 - Math.cos(a)); }

function pintarCosas(C, f, t) {
  if (C.bicho && f.pe) { const g = C.bicho, nx = m(f.pe[0]), nz = m(f.pe[1]), dx = nx - g.position.x, dz = nz - g.position.z, d = Math.hypot(dx, dz); if (d < 5) { const k = 0.4; g.position.x += dx * k; g.position.z += dz * k; } else g.position.set(nx, 0, nz); const q = g.userData.q; if (g.userData.rueda) { if (d > 0.01) { q.rotation.order = 'YXZ'; q.rotation.y = -Math.atan2(dz, dx); q.rotation.z -= d * 0.4 * 0.9; } } else { q.rotation.x = -0.35; q.rotation.y = Math.sin(t * 6) * 0.14 + (Math.abs(dx) > Math.abs(dz) ? 0 : Math.PI / 2); q.position.y = 1.0 + Math.abs(Math.sin(t * 9)) * 0.08; } }
  const X = C.cosas, mon = X.monedas((f.mm || []).length), ac = X.aceites((f.ac || []).length), mu = X.muros((f.mu || []).length), mi = X.misiles((f.mi || []).length);
  (f.mm || []).forEach(([x, y, k = 1], i) => { mon[i].position.set(m(x), Math.sin(t * 3 + x) * 0.05 + (1 - k) * 0.6, m(y)); mon[i].scale.setScalar(Math.max(0.02, k < 1 ? k * (1 + Math.sin(k * Math.PI) * 0.6) : 1)); mon[i].userData.e.rotation.y = t * 3 + x * 0.01; });
  (f.ac || []).forEach(([x, y], i) => ac[i].position.set(m(x), 0, m(y)));
  (f.mu || []).forEach(([x, y, a, w], i) => { mu[i].position.set(m(x), 0.575, m(y)); mu[i].scale.x = w ? m(w) / 3 : 1; mu[i].rotation.y = -a; });
  (f.mi || []).forEach(([x, y, a], i) => { mi[i].position.set(m(x), 1.3, m(y)); mi[i].rotation.set(t * 8, -a, 0); mi[i].userData.f.scale.y = 0.7 + Math.random() * 0.6; });
}

let texSombra = null;
function sombra() {
  if (!texSombra) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 6, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.6, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); texSombra = new THREE.CanvasTexture(cv); texSombra.eterna = true; }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = 0.1; return o;
}
// Un coche de carreras: { base (posición), ladeo, giro, vehículo + piloto, escudo, fuego }
function crearCoche(C, vista, id, veh) {
  const info = vista.jugadoresSala.get(id) || { color: '#cccccc', nombre: '?' }, V = vista.init.vehiculos[veh] || { radio: 34 };
  const base = new THREE.Group(), lad = new THREE.Group(), giro = new THREE.Group(), v = modeloVehiculo(veh, info.color), s = sombra(); s.scale.set(m(V.radio) * 3.1, m(V.radio) * 2.6, 1);
  const pil = M.crearPersonaje(info.color, info.nombre, '#ffffff', info.quien); M.vestirJugador(pil, info); if (pil.userData.nombreSp) pil.userData.nombreSp.visible = false; montar(v, pil);
  lad.rotation.x = -LADEO; lad.position.y = 1.05; giro.add(v); giro.scale.setScalar(1.16); lad.add(giro); base.add(s, lad); C.E.mundo.add(base);
  const esc = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x7adcff, transparent: true, opacity: 0.28, depthWrite: false })); esc.scale.setScalar(m(V.radio) + 0.65); esc.position.y = 0.75; esc.visible = false; lad.add(esc);
  const fu = new THREE.Group(), e = v.userData.escape; for (const [c, k] of [[0xff7b2e, 1], [0xffe27a, 0.6]]) { const o = new THREE.Mesh(new THREE.ConeGeometry(0.2 * k, 1.15 * k, 10), new THREE.MeshBasicMaterial({ color: c })); o.rotation.z = Math.PI / 2; o.position.x = -0.5 * k; fu.add(o); } fu.position.set(e[0], e[1], 0); fu.visible = false; v.add(fu);
  return { base, lad, giro, v, esc, fu, s, veh, firma: `${veh}|${info.color}|${info.traje}|${info.quien}`, alfa: 1, antA: null, vol: 0, x: 0, y: 0 };
}
function transparentar(g, a) { g.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const q = o.material; if (q.userData.op === undefined) { q.userData.op = q.opacity; q.userData.tr = q.transparent; } q.opacity = q.userData.op * a; const tr = q.userData.tr || a < 1; if (tr !== q.transparent) { q.transparent = tr; q.needsUpdate = true; } }); }

function trazarPista(ctx, L) {
  ctx.beginPath(); ctx.moveTo(L[0].x, L[0].y);
  for (const q of L) ctx.lineTo(q.x, q.y);
  ctx.closePath();
}

export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const C = vista.car, f = C.foto;
  if (!f || f.f === 'tienda') {
    ctx.fillStyle = '#1b1b2f'; ctx.fillRect(0, 0, W, H);
    if (f && C.pistaHecha !== f.pista) prepararPista(C, f.pista);      // mientras compráis, se construye el circuito
    return true;
  }
  const id = f.pista, def = PISTAS[id], tema = TEMA[id], L = muestras(id);
  if (C.pistaHecha !== id) prepararPista(C, id);
  const t = performance.now() / 1000;
  const jugadores = estado ? estado.jugadores : [];
  const yo = jugadores.find((q) => q.id === vista.miId) || { x: L[0].x, y: L[0].y };

  // cámara: te sigue, un poco por delante de hacia donde vas
  const verAlto = 780;
  const escala = Math.min(H / verAlto, W / (verAlto * 1.5));
  if (!C.cam) C.cam = { x: yo.x, y: yo.y };
  const angYo = C.angulos.get(vista.miId) ?? 0;
  const ade = 60 + Math.min(150, Math.hypot(yo.vx || 0, yo.vy || 0) * 0.25), ox = yo.x + Math.cos(angYo) * ade * 1.3, oy = yo.y + Math.sin(angYo) * ade;
  C.cam.x += (ox - C.cam.x) * Math.min(1, dt * 4); C.cam.y += (oy - C.cam.y) * Math.min(1, dt * 4);
  let tx = 0, ty = 0;
  if (vista.temblor > 0) { tx = (Math.random() - 0.5) * vista.temblor; ty = (Math.random() - 0.5) * vista.temblor; vista.temblor = Math.max(0, vista.temblor - dt * 40); }
  // ---- vehículos en 3D, con su piloto ----
  const datos = new Map(f.j.map((q) => [q.id, q]));
  const lista = jugadores.map((p) => ({ p, d: datos.get(p.id) })).filter((o) => o.d);
  for (const { p, d } of lista) {
    // ángulo suavizado (llega a 30 fotos/s)
    let a = C.angulos.get(p.id);
    if (a === undefined) a = d.an;
    let dif = d.an - a; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
    a += dif * Math.min(1, dt * 14);
    C.angulos.set(p.id, a);
    vehiculo(C, vista, p, d, a, dif, dt, t);
  }
  for (const [id2, c] of C.coches) if (!datos.has(id2)) { C.E.mundo.remove(c.base); C.coches.delete(id2); }
  pintarCosas(C, f, t); fantasma(C, vista, f, yo, datos.get(vista.miId), C.angulos.get(vista.miId) ?? 0, dt);
  // el circuito en 3D, visto desde arriba, justo debajo de los rótulos
  camaraPista(C.E, C.cam.x - tx / escala, C.cam.y - ty / escala, H / escala);
  M.renderizar(C.E, W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2 + tx, H / 2 + ty);
  ctx.scale(escala, escala);
  ctx.translate(-C.cam.x, -C.cam.y);
  for (const { p, d } of lista) { const ef = d.ef || {}; if (!ef.invertido && !ef.lento && !ef.patina && !ef.clavado && !ef.elefante) continue; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(ef.clavado ? '🔒' : ef.invertido ? '🔄' : ef.elefante ? '🐘' : ef.patina ? '❄️' : '⚡', p.x, p.y - 125 - (ef.elefante ? 45 : 0)); }
  for (const { p } of lista) vista.dibujarNombre(ctx, { ...p, z: -88 });
  vista.dibujarParticulas(ctx, dt);
  vista.dibujarTextos(ctx, dt);
  ctx.restore();

  pantalla(ctx, vista, f, W, H, dt, L);
  return true;
}

function vehiculo(C, vista, p, d, a, dif, dt, t) {
  let c = C.coches.get(p.id); const info = vista.jugadoresSala.get(p.id) || { color: '#cccccc' };
  if (!c || c.firma !== `${d.v}|${info.color}|${info.traje}|${info.quien}`) { if (c) C.E.mundo.remove(c.base); c = crearCoche(C, vista, p.id, d.v); C.coches.set(p.id, c); }
  const ef = d.ef || {}, V = vista.init.vehiculos[d.v] || { vmax: 9.6 }, vel = Math.min(1.4, Math.hypot(p.vx, p.vy) / 60 / V.vmax);
  // la pantalla se inclina: el fondo de la rampa cae un poco más abajo para que las ruedas pisen donde toca
  c.base.position.set(m(p.x), 0, m(p.y) + 0.35); c.giro.rotation.y = -a;
  c.giro.rotation.order = 'YXZ'; c.base.position.y = 0; c.loop = ef.loop ? (c.loop ? Math.max(c.loop, Math.min(1, c.loop + dt / 1.05)) * 0.7 + ef.loop * 0.3 : ef.loop) : 0; enLooping(c.base, c.giro, c.loop, a); c.s.visible = !c.loop;
  const gi = Math.max(-1, Math.min(1, dif * 3.2)); c.vol += (gi - c.vol) * Math.min(1, dt * 10);
  animarVehiculo(c.v, { vel, giro: c.vol, t: t + p.id.length + (p.id.charCodeAt(0) % 7), dt, mareo: !!ef.trompo, turbo: !!ef.turbo });
  c.esc.visible = !!ef.escudo; if (ef.escudo) c.esc.material.opacity = 0.24 + Math.sin(t * 10) * 0.08;
  c.fu.visible = !!ef.turbo; if (ef.turbo) c.fu.scale.set(0.8 + Math.random() * 0.7, 1, 1);
  const al = ef.fantasma ? 0.42 : 1; if (al !== c.alfa) { transparentar(c.v, al); c.alfa = al; }
  // caerse a la lava: se hunde dando vueltas
  const cae = ef.caido ? Math.min(1, (1.4 - ef.caido) * 1.4) : 0; c.ele = (c.ele || 0) + ((ef.elefante ? 1 : 0) - (c.ele || 0)) * Math.min(1, dt * 7); c.lad.scale.setScalar(Math.max(0.02, 1 - cae) * (1 + c.ele * 0.65)); if (ef.oro && Math.random() < 0.35) vista.particulasEn(p.x, p.y, 1, ['#ffd23f', '#fff3b0'], 130); if (cae) c.giro.rotation.y += cae * 5; c.s.visible = !cae;
  if (d.v === 'cesped' && vel > 0.2 && Math.random() < 0.5) vista.particulasEn(p.x - Math.cos(a) * 40, p.y - Math.sin(a) * 40, 1, ['#52b788', '#95d5b2'], 80);
}

// ------------------------------------------------------------
//  En pantalla: posición, vuelta, minimapa, cuenta atrás, avisos
// ------------------------------------------------------------
function rotulo(ctx, txt, x, y, tam, color = '#ffffff', alfa = 1) {
  ctx.save(); ctx.globalAlpha = alfa;
  ctx.font = `bold ${tam}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = tam / 6; ctx.strokeStyle = LINEA; ctx.strokeText(txt, x, y);
  ctx.fillStyle = color; ctx.fillText(txt, x, y); ctx.restore();
}

function pantalla(ctx, vista, f, W, H, dt, L) {
  const C = vista.car, I = vista.init, base = Math.min(W, H);
  const yo = f.j.find((q) => q.id === vista.miId);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  // minimapa
  const def = PISTAS[f.pista];
  const mw = Math.min(170, W * 0.18), k = mw / def.ancho, mh = def.alto * k, x0 = 10, y0 = 34;
  ctx.save(); ctx.globalAlpha = 0.85;
  ctx.fillStyle = 'rgba(20,20,35,0.8)'; ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, mw + 8, mh + 8, 8); ctx.fill();
  ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 60; ctx.lineJoin = 'round'; trazarPista(ctx, L); ctx.stroke(); if (C.locuras !== false) { const at = atajo(f.pista), lo = looping(f.pista); if (at) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 34; ctx.setLineDash([60, 40]); ctx.beginPath(); at.P.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); ctx.setLineDash([]); } if (lo) { ctx.strokeStyle = '#b388ff'; ctx.lineWidth = 34; ctx.beginPath(); ctx.arc(lo.x, lo.y, 70, 0, 7); ctx.stroke(); } }
  for (const q of f.j) {
    const c = (vista.jugadoresSala.get(q.id) || {}).color || '#ccc';
    ctx.fillStyle = c; ctx.strokeStyle = LINEA; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.id === vista.miId ? 75 : 55, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  if (yo && f.f !== 'podio' && f.f !== 'fin') {
    // posición y vuelta (abajo a la izquierda, encima del joystick)
    const n = f.j.length;
    rotulo(ctx, `${yo.pu}º`, W - base * 0.12, H * 0.2, base * 0.12, yo.pu === 1 ? '#ffd23f' : '#ffffff');
    rotulo(ctx, `/${n}`, W - base * 0.03, H * 0.23, base * 0.05);
    rotulo(ctx, yo.ac ? '¡META!' : `Vuelta ${Math.min(I.vueltas, yo.vu + 1)}/${I.vueltas}`, W - base * 0.1, H * 0.31, base * 0.04);
    if (C.tVuelta !== undefined && f.f === 'juego' && !yo.ac) rotulo(ctx, `⏱ ${C.tVuelta.toFixed(1)}${C.mejor && C.mejor.t ? `  👻 ${C.mejor.t.toFixed(1)}` : ''}`, W - base * 0.17, H * 0.37, base * 0.036, '#bfe8ff');
    rotulo(ctx, `🪙 ${yo.mo}${yo.ef && yo.ef.oro ? ' x2' : ''}`, x0 + 60, y0 + mh + 26, base * 0.045, '#ffd23f');
  }
  if (f.f === 'salida') {
    const n = Math.max(1, 3 - Math.floor(f.tf));
    rotulo(ctx, String(n), W / 2, H * 0.4, base * 0.2, '#ffffff', 1 - (f.tf % 1) * 0.5);
    rotulo(ctx, PISTAS[f.pista].nombre, W / 2, H * 0.2, base * 0.06, '#ffd23f');
  }
  // tinta de calamar
  if (yo && yo.ef && yo.ef.tinta) {
    const az = (s) => { const x = Math.sin(s * 999) * 10000; return x - Math.floor(x); };
    ctx.fillStyle = `rgba(15,10,25,${Math.min(0.92, yo.ef.tinta)})`;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(az(i + 1) * W, az(i + 7) * H, base * (0.15 + az(i + 3) * 0.15), 0, 7); ctx.fill(); }
  }
  if (yo && yo.ef && yo.ef.invertido) rotulo(ctx, '🔄 ¡CONTROLES AL REVÉS!', W / 2, H * 0.84, base * 0.045, '#ff8080');
  // avisos ("Andrés te ha invertido los controles")
  C.avisos = C.avisos.filter((q) => (q.t += dt) < 3);
  C.avisos.forEach((q, i) => rotulo(ctx, q.txt, W / 2, H * 0.16 + i * base * 0.07, base * 0.045, q.color, Math.min(1, (3 - q.t) * 2)));
  if (C.cartel) {
    C.cartel.t += dt;
    if (C.cartel.t > C.cartel.dur) C.cartel = null;
    else rotulo(ctx, C.cartel.txt, W / 2, H * 0.3, base * 0.08, C.cartel.color, Math.min(1, (C.cartel.dur - C.cartel.t) * 2));
  }
  // podio: tabla de la carrera
  if (f.f === 'podio' || f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,10,30,0.85)'; ctx.fillRect(W * 0.15, H * 0.08, W * 0.7, H * 0.84);
    rotulo(ctx, `Carrera ${f.n}/${I.carreras} · Resultados`, W / 2, H * 0.15, base * 0.055, '#ffd23f');
    const orden = [...f.j].sort((a, b) => (a.ul?.puesto || 99) - (b.ul?.puesto || 99));
    orden.forEach((q, i) => {
      const y = H * 0.27 + i * Math.min(base * 0.075, (H * 0.6) / orden.length);
      const u = q.ul || { puesto: i + 1, pos: 0, monedas: 0 };
      ctx.save(); ctx.font = `bold ${base * 0.042}px "Trebuchet MS", sans-serif`; ctx.textBaseline = 'middle';
      ctx.fillStyle = q.id === vista.miId ? '#ffd23f' : '#ffffff';
      ctx.textAlign = 'left'; ctx.fillText(`${u.puesto}º  ${nombre(q.id)}`, W * 0.2, y);
      ctx.textAlign = 'right'; ctx.fillText(`+${u.pos}  +${u.mon ?? 0} (${u.monedas}🪙)   = ${q.pts}`, W * 0.8, y);
      ctx.restore();
    });
  }
}

function cartel(vista, txt, color = '#ffffff', dur = 1.6) { vista.car.cartel = { txt, color, t: 0, dur }; }
function aviso(vista, txt, color = '#ffffff') { vista.car.avisos.push({ txt, color, t: 0 }); if (vista.car.avisos.length > 3) vista.car.avisos.shift(); }

// ============================================================
//  Efectos
// ============================================================
export function efecto(vista, e) {
  const I = vista.init, soyYo = e.id === vista.miId;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  switch (e.t) {
    case 'tienda': vista.car.miEspecial = null; vista.car.paso = 1; vista.car.firma = vista.car.firmaCuerpo = ''; return true;
    case 'especiales': {
      const mio = e.res.find((r) => r.piden.includes(vista.miId));
      if (mio) {
        const es = I.especiales[mio.e];
        if (mio.quien === vista.miId) aviso(vista, `${es.emoji} ¡Te llevas el ${es.nombre}!`, '#80ed99');
        else aviso(vista, `${es.emoji} Sin ${es.nombre}: también lo pidió ${mio.piden.filter((x) => x !== vista.miId).map(nombre).join(', ')}`, '#ff8080');
      }
      return true;
    }
    case 'carrera': vista.car.cam = null; vista.car.angulos.clear(); vista.car.coches.forEach((c) => vista.car.E.mundo.remove(c.base)); vista.car.coches.clear(); return true;
    case 'ya': cartel(vista, '¡YA!', '#80ed99', 1.2); sonido.pitido?.(); vibrar(80); return true;
    case 'loop': sonido.fiu(soyYo ? 1 : 0.4); if (soyYo) { cartel(vista, '🎢 ¡LOOPING!', '#b388ff', 1.2); vibrar(60); } return true;
    case 'loopFin': vista.particulasEn(vista.car.foto?.j.find((q) => q.id === e.id)?.x || 0, vista.car.foto?.j.find((q) => q.id === e.id)?.y || 0, 14, ['#b388ff', '#ffd23f', '#ffffff'], 340); if (soyYo) sonido.destello?.(1); return true;
    case 'loopNo': if (soyYo) aviso(vista, '🎢 ¡Más rápido para el looping!', '#b388ff'); return true;
    case 'atajo': if (soyYo) aviso(vista, '⚠️ ¡Atajo conseguido!', '#ffd23f'); else aviso(vista, `⚠️ ${nombre(e.id)} ha atajado`, '#ffffff'); return true;
    case 'moneda': if (soyYo) sonido.caja?.(); return true;
    case 'vuelta': if (soyYo) cartel(vista, e.v === I.vueltas ? '¡ÚLTIMA VUELTA!' : `Vuelta ${e.v}`, '#ffd23f'); return true;
    case 'meta':
      if (soyYo) { cartel(vista, e.puesto === 1 ? '🏆 ¡HAS GANADO!' : `¡META! ${e.puesto}º`, '#ffd23f', 2.5); sonido.gol?.(); vibrar(200); }
      else aviso(vista, `🏁 ${nombre(e.id)} llega ${e.puesto}º`);
      return true;
    case 'usa':
      if (e.o === 'turbo') sonido.fiu(soyYo ? 1 : 0.4);
      else if (e.o === 'muro' || e.o === 'aceite') sonido.toc(0.6);
      else if (e.o === 'escudo') sonido.poder?.();
      return true;
    case 'especial': {
      const es = I.especiales[e.e];
      aviso(vista, soyYo ? `${es.emoji} ¡${es.nombre}!` : `${es.emoji} ${nombre(e.id)} usa ${es.nombre}`, '#b388ff');
      sonido.poder?.();
      if (e.e === 'onda') { vista.particulasEn(e.x, e.y, 40, ['#ffd23f', '#ffffff', '#ff7b2e'], 760); vista.temblor = Math.max(vista.temblor, 14); sonido.boom?.(0.8); }
      if (e.e === 'oro') vista.particulasEn(e.x, e.y, 24, ['#ffd23f', '#fff3b0'], 420);
      if (e.e === 'frio' && !soyYo) aviso(vista, '❄️ ¡Te patinan las ruedas!', '#9be7ff');
      return true;
    }
    case 'cambiazo': vista.particulasEn(e.x, e.y, 16, ['#b388ff', '#ffffff'], 320); vista.particulasEn(e.x2, e.y2, 16, ['#b388ff', '#ffffff'], 320); sonido.portal?.(); if (soyYo || e.a === vista.miId) { vista.car.cam = null; vibrar(150); } if (e.a === vista.miId) aviso(vista, `🌀 ¡${nombre(e.id)} te ha robado el sitio!`, '#ff8080'); return true;
    case 'te': {
      if (e.a !== vista.miId) return true;
      const txt = e.que === 'misil' ? `🎯 ¡${nombre(e.de)} te ha lanzado un misil!` : e.que === 'freno' ? `🔒 ¡${nombre(e.de)} te ha echado el freno de mano!` : `🔄 ${nombre(e.de)} te ha invertido los controles`;
      aviso(vista, txt, '#ff8080'); vibrar(150); sonido.alarma?.();
      return true;
    }
    case 'trompo':
      vista.texto(e.que === 'atajo' ? '¡PUM!' : e.que === 'aceite' ? '¡RESBALÓN!' : e.que === 'misil' ? '¡BOOM!' : e.que === 'elefante' ? '¡APLASTADO!' : e.que === 'onda' ? '¡FUERA!' : '¡TROMPO!', e.x, e.y - 100, '#ffd23f');
      if (soyYo) { vibrar(200); if (e.de && e.de !== vista.miId && e.que === 'aceite') aviso(vista, `🛢️ Has pisado el aceite de ${nombre(e.de)}`, '#ff8080'); }
      sonido.plof(0.7);
      return true;
    case 'boom': vista.particulasEn(e.x, e.y, 18, ['#ff7b2e', '#ffd23f', '#555'], 360, true); vista.temblor = Math.max(vista.temblor, 10); sonido.boom?.(); return true;
    case 'valla': vista.particulasEn(e.x, e.y, soyYo ? 5 : 3, ['#ffd23f', '#ffffff', '#ff9f1c'], 120 + e.f * 30); if (soyYo && e.f > 2) { sonido.toc(Math.min(0.7, e.f * 0.1)); vibrar(20); } return true;
    case 'rompe': vista.particulasEn(e.x, e.y, 16, ['#b5523b', '#7a3324', '#e0a080'], 320, true); vista.temblor = Math.max(vista.temblor, 6); sonido.toc(0.8); return true;
    case 'lava': vista.particulasEn(e.x, e.y, 16, ['#ff7b2e', '#ffd23f'], 300); vista.texto('¡LAVA!', e.x, e.y - 100, '#ff7b2e'); sonido.plof(0.8); return true;
    case 'escudo': sonido.toc(0.5); return true;
    case 'choque': sonido.toc(0.4); return true;
    case 'podio': cartel(vista, 'Fin de la carrera', '#ffd23f', 1.2); return true;
    default: return false;
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.car.foto;
  if (!f) return '';
  const yo = f.j.find((q) => q.id === vista.miId);
  return `<span>🏁 Carrera ${f.n}/${vista.init.carreras}</span>` + (yo ? `<span class="meta">⭐ ${yo.pts} puntos</span>` : '');
}

export function estadoBotones(vista) {
  const f = vista.car.foto, I = vista.init;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  const res = {};
  ['a', 'b', 'c', 'd', 'e'].forEach((b, k) => {
    if (k < yo.inv.length) { const o = I.objetos[yo.inv[k]]; res[b] = { texto: `${o.emoji} ${o.nombre.toUpperCase()}` }; }
    else if (k === yo.inv.length && yo.es) res[b] = { texto: '⭐ ESPECIAL', resaltado: true };
    else res[b] = { oculto: true };
  });
  return res;
}
