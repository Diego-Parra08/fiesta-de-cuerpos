// ============================================================
//  modos/bandera.js — CAPTURA LA BANDERA en primera persona (3D)
// ------------------------------------------------------------
//  El 3D lo pone motor3d.js; aquí está lo propio del modo:
//    · personajes de los demás, banderas, potenciadores, munición
//    · tu arma en la mano, disparos y efectos
//    · HUD: mirilla, vida, munición, minimapa (tócalo para verlo
//      en grande), avisos ("Diego ha cogido la bandera: ¡protégelo!")
//    · panel para elegir arma (al empezar y cuando mueres)
// ============================================================

import * as M from '../motor3d.js';
import { construirBandera } from '../mapas3d.js';
import { girarEntrada } from '../compartido/fps.mjs';
import { BAN, pasoBandera } from '../compartido/bandera.mjs';
import * as C3 from '../combate3d.js';
import * as Bombas from '../bombas3d.js';
import * as Cuerpos from '../cuerpos3d.js';
import { sonido, vibrar } from '../audio.js';

import { construirBanderaNueva, esNuevo } from '../mapas-bandera3d.js';
import * as Clases from '../bandera-clases.js';
const { aviso, leerSens } = C3;
export const { alCaer } = C3;

const { THREE } = M;
const COLOR = { rojo: '#ff4d6d', azul: '#4cc9f0' };
const NOMBRE_EQ = { rojo: 'rojo', azul: 'azul' };
const COLOR_POT = {
  marcar: 0xff5a5f, veloz: 0x80ed99, rafaga: 0xffd23f, radar: 0x4cc9f0, escudo: 0x78dcff, curacion: 0xff70c8,
  invisible: 0xcccccc, infinita: 0xffa500, minas: 0x8d6e63, pegamento: 0xb5e48c, huellas: 0x9b7bff,
};
const ICONO_POT = {
  marcar: '🎯', veloz: '⚡', rafaga: '🔥', radar: '📡', escudo: '🛡️', curacion: '❤️', invisible: '👻', infinita: '♾️',
  minas: '💣', pegamento: '🍯', huellas: '👣',
};
const R = 30;

export function iniciar(vista) {
  const E = M.escena3d();
  const I = vista.init;
  (esNuevo(I.mapa.id) ? construirBanderaNueva : construirBandera)(E, I.mapa);
  const B = vista.ban = {
    E, foto: null, mira: { giro: 0, incl: 0 }, modelos: new Map(), giros: new Map(), mapaGrande: false,
    avisos: [], muertes: [], flash: 0, marca: 0, armaMano: null, huellas: new Map(), tHuella: 0, minas: new Map(),
    primeraFoto: true, panel: null, panelFirma: '',
    color: (eq) => COLOR[eq], tono: (eq) => eq, colorDe: (id) => COLOR[(vista.jugadoresSala.get(id) || {}).equipo] || '#ffffff',
  };
  // bases (círculos de color en el suelo) y banderas
  B.banderas = {};
  for (const eq of ['rojo', 'azul']) {
    const b = I.mapa.bases[eq];
    const disco = new THREE.Mesh(new THREE.CircleGeometry(M.m(90), 32), new THREE.MeshBasicMaterial({ color: COLOR[eq], transparent: true, opacity: 0.45 }));
    disco.rotation.x = -Math.PI / 2; disco.position.set(M.m(b.x), 0.02, M.m(b.y));
    E.mundo.add(disco);
    B.banderas[eq] = crearBandera(COLOR[eq]);
    E.mundo.add(B.banderas[eq]);
  }
  // potenciadores (formas que flotan y giran) y cajas de munición
  B.pots = I.puntosPot.map((p) => {
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 }));
    o.position.set(M.m(p.x), 1.1, M.m(p.y)); o.userData.z = M.m(p.z || 0); E.mundo.add(o); return o;
  });
  B.muns = I.municion.map((p) => {
    const g = new THREE.Group();
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: 0x5f8a48 }));
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.52), new THREE.MeshLambertMaterial({ color: 0xffd23f }));
    tapa.position.y = 0.25; g.add(caja, tapa);
    g.position.set(M.m(p.x), 0.25, M.m(p.y)); E.mundo.add(g); return g;
  });
  // huellas: un montón de "pisadas" reutilizables
  B.pisadas = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 8), new THREE.MeshBasicMaterial({ color: 0x9b7bff, transparent: true, opacity: 0.7 }), 160);
  B.pisadas.count = 0; E.mundo.add(B.pisadas);
  // el minimapa se amplía al tocarlo; ampliado, se esconde con el botón ESCONDER (o tocando el mapa)
  B.zonaMapa = { x: 0, y: 28, w: 250, h: 172 };
  Cuerpos.iniciar(vista);
  B.flechas = new Map(); B.clavadas = []; B.golpes = []; B.culatazo = 0; B.sens = leerSens();
  M.controlMirar(vista, B.mira, {
    zonaMapa: (x, y) => { const z = B.zonaMapa; return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h; },
    alTocarMapa: () => { B.mapaGrande = !B.mapaGrande; },
    limite: BAN.INCL, raton: true, botonesMirar: ['a', 'd', 'b'],       // también se apunta arrastrando desde DISPARAR
    // más fina con la mirilla y, con el dedo, un poco más lenta al pasar por encima de un rival (no apunta sola: solo frena)
    factor: (raton) => B.sens * (B.aumento ? 1 / B.aumento : 1) * (!raton && B.sobreRival ? 0.62 : 1),
    extra: () => ({ tv: Math.round(vista.tiempoDibujo()) }),
  });
  crearPanel(vista);
  Bombas.iniciar(vista, pintarMapaPlano);
  Clases.iniciar(vista);
}

function crearBandera(color) {
  const g = new THREE.Group();
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), new THREE.MeshLambertMaterial({ color: 0xdddddd }));
  palo.position.y = 1.3;
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7, 6, 2), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  tela.position.set(0.55, 2.2, 0);
  g.add(palo, tela);
  g.userData.tela = tela;
  return g;
}

// ------------------------------------------------------------
//  Panel para elegir arma (HTML)
// ------------------------------------------------------------
function crearPanel(vista) {
  document.getElementById('elegir-arma')?.remove();
  const d = document.createElement('div');
  d.id = 'elegir-arma'; d.className = 'oculto';
  (document.getElementById('pantalla-juego') || document.body).appendChild(d);
  d.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-arma]');
    const c = ev.target.closest('[data-clase]'); if (c) { vista.enviarAccion({ t: 'clase', clase: c.dataset.clase }); vista.ban.claseQuiero = c.dataset.clase; sonido.clic?.(); vista.ban.panelFirma = ''; }
    if (b) { vista.enviarAccion({ t: 'arma', arma: b.dataset.arma }); sonido.clic?.(); vista.ban.panelFirma = ''; }
    const s = ev.target.closest('[data-sens]'); if (s) { const B = vista.ban; B.sens = Math.round(Math.max(0.4, Math.min(2.6, B.sens + (s.dataset.sens === '+' ? 0.15 : -0.15))) * 100) / 100; try { localStorage.setItem('fc-sens', B.sens); } catch {} B.panelFirma = ''; sonido.clic?.(); }
    if (ev.target.closest('[data-cerrar]')) { vista.ban.panelCerrado = true; vista.ban.cerradoBase = true; d.classList.add('oculto'); }
  });
  vista.ban.panel = d;
}

function pintarPanel(vista, yo, f) {
  const B = vista.ban, d = B.panel;
  if (!d || !yo) return;
  // se ve: al morir, al empezar, y cuando estás en tu base (se puede cerrar con ✕)
  const b = vista.init.mapa.bases[yo.eq];
  const enBase = !yo.m && Math.hypot(yo.x - b.x, yo.y - b.y) < 250;
  if (!enBase) B.cerradoBase = false;
  const mostrar = (yo.m && yo.mt < vista.init.tReaparecer - 1.4) ||      // primero se ve la caída y luego el panel
    (f.tj < 10 && !B.panelCerrado) || (enBase && !B.cerradoBase && f.tj >= 10);
  d.classList.toggle('oculto', !mostrar);
  if (!mostrar) return;
  if (B.claseQuiero === yo.cl) B.claseQuiero = null;
  const firma = yo.cl + (B.claseQuiero || '') + yo.pr + (yo.m ? '1' : enBase ? 'b' : '0') + B.sens;
  if (yo.m && document.pointerLockElement) document.exitPointerLock();   // con ratón: que se pueda elegir arma
  if (firma === B.panelFirma) return;
  B.panelFirma = firma;
  const A = vista.init.armas;
  d.innerHTML = `<div class="ea-tit">${yo.m ? 'Elige arma para reaparecer' : enBase && f.tj >= 10 ? 'Estás en tu base: puedes cambiar de arma' : 'Elige tu arma (o cámbiala luego en tu base)'}
      ${yo.m ? '' : '<button data-cerrar>✕</button>'}</div>
    ${Clases.htmlClases(vista, yo)}<div class="ea-lista">${Object.entries(A).map(([id, a]) => `<button data-arma="${id}" class="${yo.pr === id ? 'sel' : ''}"><b>${a.nombre}</b><small>${a.desc}</small></button>`).join('')}</div>
    <div class="ea-pie"><span>${window.matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Clic en el juego para apuntar con el ratón · clic izquierdo: disparar · derecho: mirilla · Espacio: saltar · R: recargar · Q: espada' : 'Arrastra el dedo por la derecha para apuntar y pulsa DISPARAR (puedes seguir apuntando sin soltarlo)'}</span>
      <span class="ea-sens">Sensibilidad <button data-sens="-">−</button><b>${Math.round(B.sens * 100)}%</b><button data-sens="+">+</button></span></div>`;
}

// ============================================================
//  Estado y predicción
// ============================================================
export function alEstado(vista, foto) {
  const B = vista.ban;
  B.foto = foto;
  const yo = foto.j.find((q) => q.id === vista.miId);
  if (yo && B.primeraFoto) {
    B.primeraFoto = false;
    B.mira.giro = yo.eq === 'rojo' ? 0 : Math.PI;   // mirando hacia el rival
    vista.extraEntrada = { r: B.mira.giro, p: 0 };
    vista.enviarEntradaAhora?.();
  }
  // al reaparecer, mirando hacia el campo rival
  if (yo && B.yoMuerto && !yo.m) B.mira.giro = yo.eq === 'rojo' ? 0 : Math.PI;
  B.yoMuerto = yo ? !!yo.m : false;
  pintarPanel(vista, yo, foto);
}

export function crearPrediccion(vista, yo) {
  return { x: yo.x, y: yo.y, z: yo.z, vx: yo.vx, vy: yo.vy, vz: yo.vz || 0, suelo: yo.su < 0 ? null : yo.su, antB: !!vista.entrada?.b?.b, empujon: 0, mult: yo.mul || 1, esc: !!yo.es3, sinEsc: 0 };
}

export function pasoPropio(vista, p, entrada, dt) {
  const B = vista.ban, yo = B.foto && B.foto.j.find((q) => q.id === vista.miId);
  if (yo) p.mult = yo.mul;
  const ent = girarEntrada({ x: entrada.x, y: entrada.y, b: entrada.b }, B.mira.giro);
  for (const s of pasoBandera(p, ent, vista.init.mapa, dt)) {
    if (s === 'salto') sonido.boing(0.45);
    if (s === 'aterriza') sonido.toc?.(0.6);
  }
  if (p.esc) { const q = Math.floor(p.z / 22); if (q !== B.peldano) { B.peldano = q; sonido.toc?.(0.35); } }
}

export function reconciliar(vista, p, yo, h) {
  const ex = yo.x - h.x, ey = yo.y - h.y, ez = yo.z - (h.z ?? p.z), err = Math.hypot(ex, ey);
  if (err > 130 || Math.abs(ez) > 60) { Object.assign(p, crearPrediccion(vista, yo), { antB: p.antB }); vista.historial = []; return; }
  const k = err > 40 ? 0.3 : 0.1;
  p.x += ex * k; p.y += ey * k;
  for (const q of vista.historial) { q.x += ex * k; q.y += ey * k; }
  // la altura solo se corrige si de verdad estamos en sitios distintos (uno arriba y otro abajo)
  if (Math.abs(ez) > 14 && yo.su >= 0 && p.suelo !== null) { p.z = yo.z; p.suelo = yo.su; }
}

export function ocultarMandos(vista) {
  const f = vista.ban.foto, yo = f && f.j.find((q) => q.id === vista.miId);
  return !yo || !!yo.m || f.f !== 'juego';
}

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const B = vista.ban, E = B.E, f = B.foto, I = vista.init;
  if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000;
  const datos = new Map(f.j.map((q) => [q.id, q]));
  const yoD = datos.get(vista.miId);
  const yo = estado.jugadores.find((q) => q.id === vista.miId);
  const miEq = yoD ? yoD.eq : 'rojo';

  C3.camara(vista, f, yoD, yo, dt);
  Bombas.dibujar(vista, f, yoD, yo, dt, t);
  C3.miArma(vista, estado, datos, yoD, yo, dt);
  Clases.disfraces(vista, f, yoD);
  C3.otros(vista, estado, datos, yoD, yo, dt, t);
  Clases.dibujar(vista, f, yoD, yo, estado, dt, t);

  // ---------- banderas ----------
  for (const eq of ['rojo', 'azul']) {
    const [estadoB, x, y, por, , zB] = f.ban[eq];
    const band = B.banderas[eq];
    band.userData.tela.rotation.y = Math.sin(t * 3) * 0.3;
    if (estadoB === 1 && por) {
      const g = por === vista.miId ? null : B.modelos.get(por);
      if (g) { band.position.set(0, 0, 0); band.rotation.set(0, 0, 0); if (band.parent !== g.userData.extra) g.userData.extra.add(band); band.position.set(-0.45, 0.3, 0); band.scale.setScalar(0.8); }
      else { if (band.parent !== E.mundo) E.mundo.add(band); band.visible = false; }
      if (por === vista.miId) band.visible = false; else band.visible = true;
    } else {
      if (band.parent !== E.mundo) E.mundo.add(band);
      band.visible = true; band.scale.setScalar(1);
      band.position.set(M.m(x), M.m(zB || 0) + (estadoB === 0 ? 0.12 : 0), M.m(y));
    }
  }
  // ---------- potenciadores y munición ----------
  B.pots.forEach((o, i) => {
    const tipo = f.pot[i];
    o.visible = !!tipo;
    if (!tipo) return;
    o.material.color.setHex(COLOR_POT[tipo] || 0xffffff);
    o.rotation.y = t * 1.5; o.rotation.x = t * 0.7;
    o.position.y = o.userData.z + 1.1 + Math.sin(t * 2 + i) * 0.15;
  });
  B.muns.forEach((g, i) => { g.visible = !!f.mun[i]; });
  // ---------- minas (solo ves las de tu equipo) ----------
  const ids = new Set();
  for (const [id, x, y, eq, zM] of f.mi) {
    if (eq !== miEq) continue;
    ids.add(id);
    if (!B.minas.has(id)) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.1, 10), new THREE.MeshLambertMaterial({ color: COLOR[eq], emissive: 0x330000 }));
      o.position.set(M.m(x), M.m(zM || 0) + 0.05, M.m(y)); E.mundo.add(o); B.minas.set(id, o);
    }
  }
  for (const [id, o] of B.minas) if (!ids.has(id)) { E.mundo.remove(o); B.minas.delete(id); }
  // ---------- huellas de los rivales (potenciador) ----------
  const conHuellas = yoD && yoD.pw.includes('huellas');
  B.tHuella -= dt;
  if (B.tHuella <= 0) {
    B.tHuella = 0.3;
    for (const q of f.j) {
      if (q.eq === miEq || q.m) continue;
      const l = B.huellas.get(q.id) || [];
      const ult = l[l.length - 1];
      if (!ult || Math.hypot(ult.x - q.x, ult.y - q.y) > 40) l.push({ x: q.x, y: q.y, t });
      while (l.length && t - l[0].t > 7) l.shift();
      B.huellas.set(q.id, l);
    }
  }
  let n = 0;
  if (conHuellas) {
    const mat = new THREE.Matrix4(), rot = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    for (const l of B.huellas.values()) for (const h of l) {
      if (n >= 160) break;
      mat.copy(rot); mat.setPosition(M.m(h.x), 0.03, M.m(h.y));
      B.pisadas.setMatrixAt(n++, mat);
    }
    B.pisadas.instanceMatrix.needsUpdate = true;
  }
  B.pisadas.count = n;

  C3.moverFlechas(vista, dt);
  Cuerpos.actualizar(vista, dt);
  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);

  // ---------- HUD 2D ----------
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, yoD, yo, W, H, dt, t);
  return true;
}

function hudPantalla(ctx, vista, f, yoD, yo, W, H, dt, t) {
  const B = vista.ban, I = vista.init, base = Math.min(W, H);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  C3.hudMira(ctx, vista, yoD, yo, W, H, dt);
  Clases.hud(ctx, vista, f, yoD, W, H, t);
  if (yoD && !yoD.m) {
    // vida y escudo (abajo, centro-izquierda)
    const bx = W * 0.3, by = H - 34, bw = W * 0.22;
    M.barra(ctx, bx, by, bw, 16, yoD.v / 100, yoD.v > 35 ? '#80ed99' : '#ff4d6d');
    M.rotulo(ctx, `❤ ${yoD.v}`, bx + bw / 2, by + 8, 13);
    if (yoD.es > 0) M.barra(ctx, bx, by - 12, bw * (yoD.es / 50), 8, 1, '#78dcff');
    // munición (encima de los botones)
    if (yoD.ar === 'cuchillo') M.rotulo(ctx, '⚔️ Espada', W - base * 0.38, H * 0.42, 15, '#ffffff', 0.95, 'right');
    else {
      M.rotulo(ctx, `${I.armas[yoD.ar].nombre}`, W - base * 0.38, H * 0.42, 14, '#ffffff', 0.9, 'right');
      M.rotulo(ctx, yoD.rc ? 'Recargando…' : `${yoD.mu[0]} / ${yoD.mu[1]}`, W - base * 0.38, H * 0.42 + 20, 18, yoD.mu[0] === 0 ? '#ff4d6d' : '#ffd23f', 1, 'right');
    }
    // potenciadores activos
    yoD.pw.forEach((p, i) => M.rotulo(ctx, `${ICONO_POT[p]} ${I.potenciadores[p].nombre}`, W / 2, H * 0.72 - i * 18, 13, '#ffffff', 0.9));
    if (yoD.pt) M.rotulo(ctx, '🛡️ Protegido (dispara y se quita)', W / 2, H * 0.78, 13, '#78dcff');
    // la primera vez: cómo se apunta y se dispara
    if (f.tj < 14 && !B.haDisparado) { const pc = window.matchMedia('(hover: hover) and (pointer: fine)').matches; M.rotulo(ctx, pc ? '🖱️ Haz clic y mueve el ratón para apuntar · clic = disparar · clic derecho = mirilla' : '👉 Arrastra por la derecha para APUNTAR · toca DISPARAR para disparar', W / 2, H * 0.65, Math.min(16, W / 46), '#ffd23f', 0.7 + Math.sin(t * 5) * 0.3); }
    // ¿llevo la bandera?
    for (const eq of ['rojo', 'azul']) if (f.ban[eq][0] === 1 && f.ban[eq][3] === vista.miId) M.rotulo(ctx, '🚩 ¡LLEVAS LA BANDERA! Vuelve a tu base', W / 2, H * 0.2, base * 0.045, '#ffd23f', 0.75 + Math.sin(t * 6) * 0.25);
  }
  // muerto
  if (yoD && yoD.m) {
    ctx.fillStyle = 'rgba(40,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
    M.rotulo(ctx, `Reapareces en ${Math.ceil(yoD.mt)}…`, W / 2, Math.max(H * 0.14, 78), base * 0.06, '#ffffff');
  }
  const enPeligro = Bombas.hud(ctx, vista, f, yoD, yo, W, H, dt, t);
  minimapa(ctx, vista, f, yoD, yo, W, H, t);
  C3.avisosYBajas(ctx, vista, W, H, dt, enPeligro);
  if (f.su && f.f === 'juego') M.rotulo(ctx, '⚡ MUERTE SÚBITA: la siguiente captura gana', W / 2, 62, 14, '#ff8080');
  if (f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,10,30,0.6)'; ctx.fillRect(0, H * 0.3, W, H * 0.25);
    M.rotulo(ctx, f.gana ? `🏆 ¡GANAN LOS ${f.gana === 'rojo' ? 'ROJOS' : 'AZULES'}!` : '¡EMPATE!', W / 2, H * 0.42, base * 0.08, f.gana ? COLOR[f.gana] : '#ffffff');
  }
}

// ------------------------------------------------------------
//  Minimapa (radar). Tócalo para verlo en grande.
// ------------------------------------------------------------
// el mapa visto desde arriba, en coordenadas del mundo (lo usan el minimapa y la sala de bombas)
function pintarMapaPlano(ctx, vista, f, yoD, yo, t) {
  const B = vista.ban, I = vista.init, map = I.mapa, miEq = yoD ? yoD.eq : 'rojo', base = ctx.globalAlpha;
  ctx.fillStyle = '#3f97b5'; for (const r of map.agua || []) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  // lo alto, claro; lo que se puede saltar, oscuro; árboles, redondos
  for (const r of map.cajas) { ctx.fillStyle = r.t === 'arbol' ? '#4f8a55' : r.t === 'puente' ? '#b98c5e' : r.t === 'torreon' ? '#ffe08a' : r.z1 > 100 ? '#9aa3b8' : '#5d6579'; if (r.t === 'arbol') { ctx.beginPath(); ctx.arc(r.x, r.y, r.w, 0, 7); ctx.fill(); } else if (!(r.z0 > 40 && r.t !== 'losa') && r.t !== 'losa') ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); }
  for (const s of map.escaleras || []) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(s.x - 26, s.y - 14 - s.dy * 14, 52, 28); }
  const punto = (x, y, color, r, borde = '#1b1b2f') => { ctx.fillStyle = color; ctx.strokeStyle = borde; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); };
  // bases
  for (const eq of ['rojo', 'azul']) { const b = map.bases[eq]; ctx.globalAlpha = base * 0.5; punto(b.x, b.y, COLOR[eq], 90); ctx.globalAlpha = base; }
  // potenciadores
  I.puntosPot.forEach((p, i) => { if (f.pot[i]) { ctx.font = '70px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ICONO_POT[f.pot[i]], p.x, p.y); } });
  // banderas
  for (const eq of ['rojo', 'azul']) {
    const [e, x, y] = f.ban[eq];
    ctx.fillStyle = COLOR[eq]; ctx.font = '90px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (e !== 1) ctx.fillText('🚩', x, y - 20);
  }
  Bombas.enMapa(ctx, vista, f, t);
  // jugadores
  const radar = yoD && yoD.pw.includes('radar');
  for (const q of f.j) {
    if (q.m || q.id === vista.miId) continue;
    const lleva = ['rojo', 'azul'].some((eq) => f.ban[eq][0] === 1 && f.ban[eq][3] === q.id);
    const amigo = q.eq === miEq;
    const verlo = amigo || lleva || q.mk || (radar && !q.pw.includes('invisible') && yo && Math.hypot(q.x - yo.x, q.y - yo.y) < 1100);
    if (!verlo) continue;
    if (lleva) { // el que lleva la bandera, bien remarcado para TODOS
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(q.x, q.y, 110 + Math.sin(t * 8) * 25, 0, 7); ctx.stroke();
      ctx.font = '80px sans-serif'; ctx.fillText('🚩', q.x, q.y - 120);
    }
    punto(q.x, q.y, COLOR[q.eq], 55, q.mk && !amigo ? '#ffffff' : '#1b1b2f');
  }
  // yo (con flecha de hacia dónde miro)
  if (yo && yoD && !yoD.m) {
    const a = B.mira.giro;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(yo.x + Math.cos(a) * 110, yo.y + Math.sin(a) * 110);
    ctx.lineTo(yo.x + Math.cos(a + 2.5) * 70, yo.y + Math.sin(a + 2.5) * 70);
    ctx.lineTo(yo.x + Math.cos(a - 2.5) * 70, yo.y + Math.sin(a - 2.5) * 70); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function minimapa(ctx, vista, f, yoD, yo, W, H, t) {
  const B = vista.ban, I = vista.init, map = I.mapa;
  const grande = B.mapaGrande;
  const ancho = grande ? Math.min(W * 0.8, (H * 0.8) * (map.ancho / map.alto)) : Math.min(230, W * 0.26);
  const k = ancho / map.ancho, alto = map.alto * k;
  const x0 = grande ? (W - ancho) / 2 : 10, y0 = grande ? (H - alto) / 2 : 34;
  const miEq = yoD ? yoD.eq : 'rojo';
  ctx.save();
  ctx.globalAlpha = grande ? 0.95 : 0.85;
  ctx.fillStyle = 'rgba(25,28,40,0.9)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, ancho + 8, alto + 8, 8); ctx.fill(); ctx.stroke();
  ctx.translate(x0, y0); ctx.scale(k, k);
  pintarMapaPlano(ctx, vista, f, yoD, yo, t);
  ctx.restore();
  if (!grande) {
    M.rotulo(ctx, 'tocar = ampliar', x0 + ancho / 2, y0 + alto + 12, 10, '#ffffff', 0.6);
    B.zonaMapa = { x: 0, y: 28, w: x0 + ancho + 10, h: alto + 30 };
  } else {
    // botón para esconderlo, arriba a la izquierda (donde estaba el mapa pequeño)
    ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(10, 32, 140, 38, 10); ctx.fill(); ctx.stroke();
    M.rotulo(ctx, '✕ ESCONDER', 80, 51, 16, '#ffffff');
    // la zona que se puede tocar: el botón y todo el mapa grande
    B.zonaMapa = { x: 0, y: 28, w: Math.max(160, x0 + ancho), h: Math.max(48, y0 + alto - 28) };
  }
}

// ============================================================
//  Efectos
// ============================================================
export function efecto(vista, e) {
  const B = vista.ban, E = B.E, f = B.foto;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const miEq = f && (f.j.find((q) => q.id === vista.miId) || {}).eq;
  const soyYo = e.id === vista.miId;
  const yo = f && f.j.find((q) => q.id === vista.miId);
  const lejos = (x, y) => (yo ? Math.min(1, 500 / Math.max(200, Math.hypot(x - yo.x, y - yo.y))) : 0.5);
  if (Clases.efecto(vista, e)) return true;
  if (C3.efecto(vista, e)) return true;      // disparos, flechas, golpes, bajas… (combate3d.js)
  switch (e.t) {
    case 'banderaCogida': {
      const ladron = vista.jugadoresSala.get(e.id) || {};
      if (e.id === vista.miId) aviso(vista, '🚩 ¡Tienes la bandera! Llévala a tu base', '#ffd23f');
      else if (ladron.equipo === miEq) aviso(vista, `🚩 ${nombre(e.id)} ha cogido la bandera: ¡PROTÉGELO!`, '#80ed99');
      else aviso(vista, `🚩 ${nombre(e.id)} ha cogido vuestra bandera: ¡ATÁCALO!`, '#ff8080');
      sonido.alarma?.();
      return true;
    }
    case 'banderaSuelta': aviso(vista, `La bandera ${NOMBRE_EQ[e.eq] === 'rojo' ? 'roja' : 'azul'} está en el suelo`, '#ffffff', 2); return true;
    case 'banderaVuelve': if (e.id) aviso(vista, `↩️ ${nombre(e.id)} ha devuelto su bandera`, '#ffffff', 2); return true;
    case 'captura': {
      const nuestro = e.eq === miEq;
      aviso(vista, nuestro ? `🏆 ¡${nombre(e.id)} HA CAPTURADO LA BANDERA!` : `😱 ${nombre(e.id)} ha capturado vuestra bandera`, nuestro ? '#ffd23f' : '#ff8080', 3.5);
      sonido.gol?.(); vibrar(nuestro ? 200 : 80);
      return true;
    }
    case 'potenciador':
      if (soyYo) { const p = vista.init.potenciadores[e.tipo]; aviso(vista, `${ICONO_POT[e.tipo]} ${p.nombre}${p.desc ? ': ' + p.desc : ''}`, '#b388ff', 2.2); sonido.poder?.(); }
      M.chispas(E, e.x, e.y, COLOR_POT[e.tipo] || 0xffffff, 10, 1.1);
      return true;
    case 'municion': if (soyYo) { aviso(vista, '📦 ¡Munición!', '#80ed99', 1.2); sonido.caja?.(); } return true;
    case 'mina': M.chispas(E, e.x, e.y, 0xff7b2e, 20, M.m(e.z || 0) + 0.5); sonido.boom?.(); return true;
    case 'bombaAviso': {
      const nuestra = e.eq === miEq;
      aviso(vista, soyYo ? '💣 ¡Bomba en camino! Cae en 5 segundos' : nuestra ? `💣 ${nombre(e.id)} ha lanzado una bomba: mirad el mapa` : `🚨 ¡BOMBA RIVAL de ${nombre(e.id)}! Mirad el mapa`, nuestra ? '#ffd23f' : '#ff8080', 2.6);
      sonido.alarma?.(); vibrar(120); return true;
    }
    case 'bombaCae': Bombas.explota(vista, e); return true;
    case 'reaparece': return true;
    case 'cambia': if (soyYo) sonido.clic?.(); return true;
    case 'subita': aviso(vista, '⚡ ¡MUERTE SÚBITA! La siguiente captura gana', '#ff8080', 4); return true;
    case 'fin': sonido.gol?.(); return true;
    default: return false;
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
export function hud(vista) {
  const f = vista.ban.foto;
  if (!f) return '';
  return `<span style="color:${COLOR.rojo}">🚩 ${f.sc.rojo}</span><span class="guion">–</span><span style="color:${COLOR.azul}">${f.sc.azul} 🚩</span>`
    + `<span class="meta">a ${vista.init.capturas}</span>`;
}

export function estadoBotones(vista) {
  const f = vista.ban.foto;
  if (!f) return null;
  const yo = f.j.find((q) => q.id === vista.miId);
  if (!yo) return null;
  const A = vista.init.armas;
  const cuchillo = yo.ar === 'cuchillo';
  const B = vista.ban, arma = A[yo.pr], ap = !!(vista.entrada.b && vista.entrada.b.d), vacio = yo.mu[0] === 0;
  const fuego = cuchillo ? { texto: 'CORTAR', recarga: yo.cc, resaltado: !yo.cc } : { texto: yo.rc ? 'RECARGA…' : arma.tensa ? (B.tension > 0 ? '¡SUELTA!' : 'TENSAR') : 'DISPARAR', recarga: yo.rc, apagado: vacio && !yo.mu[1], resaltado: !yo.rc && !!B.sobreRival };
  return {
    a: fuego, a2: { ...fuego, texto: cuchillo ? '⚔️' : arma.tensa ? '🏹' : 'FUEGO' },
    b: { texto: 'SALTAR' },
    c: { texto: cuchillo ? `⇄ ${arma.nombre.split(' ')[0].toUpperCase()}` : '⇄ ESPADA' },
    d: { texto: ap ? 'QUITAR MIRA' : '🎯 APUNTAR', resaltado: false, apagado: cuchillo },
    e: { texto: `RECARGAR ${cuchillo ? '' : yo.mu[0]}`, apagado: cuchillo || yo.mu[0] >= arma.cargador || !yo.mu[1], resaltado: !cuchillo && !yo.rc && yo.mu[0] <= arma.cargador * 0.2 && yo.mu[1] > 0 && arma.cargador > 1 },
  };
}
