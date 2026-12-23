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
import { BAN, pasoBandera, direccion, primera3, rayoJugador, posFlecha, FLECHA, escaleraEn } from '../compartido/bandera.mjs';
import * as Bombas from '../bombas3d.js';
import * as Cuerpos from '../cuerpos3d.js';
import { empunar, empezarCorte, soltar } from '../empunar.js';
import { sonido, vibrar } from '../audio.js';
import { fotoCara } from '../personaje.js';

const ICONO_ARMA = { cuchillo: '⚔️', mina: '💣', bomba: '💣', sniper: '🎯', escopeta: '💥', ballesta: '🏹', arco: '🏹', minigun: '🔫', rifle: '🔫', subfusil: '🔫', pistolas: '🔫' };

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
  construirBandera(E, I.mapa);
  const B = vista.ban = {
    E, foto: null, mira: { giro: 0, incl: 0 }, modelos: new Map(), giros: new Map(), mapaGrande: false,
    avisos: [], muertes: [], flash: 0, marca: 0, armaMano: null, huellas: new Map(), tHuella: 0, minas: new Map(),
    primeraFoto: true, panel: null, panelFirma: '',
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
}

const leerSens = () => { try { const v = parseFloat(localStorage.getItem('fc-sens')); return v >= 0.3 && v <= 3 ? v : 1; } catch { return 1; } };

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
  const firma = yo.pr + (yo.m ? '1' : enBase ? 'b' : '0') + B.sens;
  if (yo.m && document.pointerLockElement) document.exitPointerLock();   // con ratón: que se pueda elegir arma
  if (firma === B.panelFirma) return;
  B.panelFirma = firma;
  const A = vista.init.armas;
  d.innerHTML = `<div class="ea-tit">${yo.m ? 'Elige arma para reaparecer' : enBase && f.tj >= 10 ? 'Estás en tu base: puedes cambiar de arma' : 'Elige tu arma (o cámbiala luego en tu base)'}
      ${yo.m ? '' : '<button data-cerrar>✕</button>'}</div>
    <div class="ea-lista">${Object.entries(A).map(([id, a]) => `<button data-arma="${id}" class="${yo.pr === id ? 'sel' : ''}"><b>${a.nombre}</b><small>${a.desc}</small></button>`).join('')}</div>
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

  // ---------- cámara ----------
  // el culatazo sube la mira un poco y vuelve solo (casi todo)
  if (B.culatazo > 0) { const q = Math.min(B.culatazo, B.culatazo * dt * 7 + 0.0004); B.culatazo -= q; B.mira.incl = Math.max(-BAN.INCL, B.mira.incl - q * 0.75); B.mandaMira = true; }
  const muerto = !!(yoD && yoD.m); if (!muerto) { B.C.mia = false; B.C.cam = null; }
  if (yo && !(muerto && B.C.mia && Cuerpos.camaraMuerte(vista, yo, dt))) { M.ponerCamara(E, yo.x, yo.y, B.mira.giro, B.mira.incl, BAN.OJO / 40, yo.z || 0); if (!muerto) { M.camaraCorte(E); Cuerpos.sacudirCamara(vista, dt); } }
  if (yo && !muerto && f.tj > 3) Cuerpos.miCuerpo(vista);      // mi cuerpo, preparado y escondido
  Bombas.dibujar(vista, f, yoD, yo, dt, t);
  // ---------- apuntar con la mirilla (botón APUNTAR) y tensar el arco ----------
  const mandos = (vista.entrada && vista.entrada.b) || {}, A = yoD && I.armas[yoD.ar], vivo = !!(yoD && !yoD.m), recargando = !!(yoD && yoD.rc);
  if (!vivo || !A) { if (mandos.d) vista.alternar?.('d', false); }
  const apunto = vivo && !!A && !!mandos.d && !recargando;
  const puls = vivo && !!A && !!mandos.a && !recargando;
  B.cargaLocal = puls && A.arranque ? (B.cargaLocal || 0) + dt : 0;
  B.tension = puls && A.tensa && yoD.mu[0] > 0 && !(B.cdArco > 0) ? Math.min(1, (B.tension || 0) + dt / 0.9) : 0;
  B.cdArco = Math.max(0, (B.cdArco || 0) - dt);
  const aum = apunto ? A.mira || 1.3 : 1 + (B.tension || 0) * 0.12;
  B.aumento = (B.aumento || 1) + (aum - (B.aumento || 1)) * Math.min(1, dt * 13);
  const fov = 2 * Math.atan(Math.tan(72 * Math.PI / 360) / B.aumento) * 180 / Math.PI;
  if (Math.abs(E.camera.fov - fov) > 0.05) { E.camera.fov = fov; E.camera.updateProjectionMatrix(); }
  B.zoom = apunto && yoD.ar === 'sniper' && B.aumento > 2.2;
  E.mano.visible = vivo && !B.zoom && !(yo && vista.pred && vista.pred.esc);
  if (yoD && yoD.ar !== B.armaMano) { B.armaMano = yoD.ar; E.colorManga = new THREE.Color(COLOR[yoD.eq]).multiplyScalar(0.75).getHex(); M.ponerArmaMano(E, yoD.ar, yoD.eq); }
  M.animarMano(E, dt, yo && Math.hypot(yo.vx, yo.vy) > 60 && !(yo.z > 0 && yoD.su < 0), { apunta: apunto, tension: B.tension, recarga: recargando ? 1 : 0, prog: recargando ? 1 - yoD.rc : 0, dur: recargando ? I.armas[yoD.pr].recarga : 1, gira: puls, flecha: !!(yoD && yoD.mu[0] > 0) });
  if (yoD && yoD.ar === 'ballesta') { const q = E.mano.userData.q || 0, a = B.qAnt || 0; if (a < 0.52 && q >= 0.52) sonido.clac(0.9); if (a < 0.79 && q >= 0.79) sonido.toc?.(0.35); B.qAnt = q; }
  // ¿a quién apunto? (la mirilla se pone roja)
  B.sobreRival = vivo && A && yo ? apuntando(vista, estado, datos, yo, yoD) : null;
  // el instante que veo en pantalla viaja con cada disparo (así el servidor acierta aunque haya retraso)
  if (B.mandaMira || puls || mandos.a) { B.mandaMira = false; B.mira.mandar?.(); }

  // ---------- los demás ----------
  const vistos = new Set();
  for (const p of estado.jugadores) {
    if (p.id === vista.miId) continue;
    const d = datos.get(p.id);
    if (!d) continue;
    vistos.add(p.id);
    let g = B.modelos.get(p.id);
    // su cuerpo está cayendo: lo mueve cuerpos3d.js. Si reaparece antes de que acabe, se acaba de golpe
    if (g && g.userData.cayendo) { if (d.m) continue; Cuerpos.terminar(vista, g.userData.cayendo); }
    if (!g) {
      const info = vista.jugadoresSala.get(p.id) || { color: '#ccc', nombre: '?' };
      g = M.crearPersonaje(info.color, info.nombre, COLOR[d.eq], info.quien);
      // cada uno con un traje distinto (según su puesto en la sala), con detalles del color de su equipo
      const puesto = Math.max(0, [...vista.jugadoresSala.keys()].indexOf(p.id));
      M.vestirJugador(g, info, COLOR[d.eq]);
      E.mundo.add(g); B.modelos.set(p.id, g);
    }
    // la noticia de que ha muerto llega un pelín antes que la caída: mientras tanto se le deja de pie
    if (d.m && g.userData.vivo && (g.userData.tEspera = (g.userData.tEspera || 0) + dt) < 0.7) continue;
    g.visible = !d.m; g.userData.vivo = !d.m; g.userData.tEspera = 0;
    if (d.m) { Cuerpos.despegar(g.userData); if (g.userData.sombra) g.userData.sombra.visible = false; if (g.userData.laser) g.userData.laser.visible = false; continue; }
    g.position.set(M.m(p.x), M.m(p.z || 0), M.m(p.y));
    // láser rojo cuando un sniper está apuntando (¡cuidado!)
    const apunta = d.ar === 'sniper' && d.ap;
    if (apunta && !g.userData.laser) {
      g.userData.laser = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), new THREE.LineBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.7 }));
      g.userData.laser.frustumCulled = false; E.mundo.add(g.userData.laser);
    }
    if (g.userData.laser) {
      g.userData.laser.visible = !!apunta;
      if (apunta) {
        const di = direccion(d.r, d.p || 0), z0 = (p.z || 0) + BAN.OJO - 6, largo = primera3(I.mapa.cajas, p.x, p.y, z0, di, 3000);
        const pos = g.userData.laser.geometry.attributes.position;
        pos.setXYZ(0, M.m(p.x + di.x * 30), M.m(z0 + di.z * 30), M.m(p.y + di.y * 30)); pos.setXYZ(1, M.m(p.x + di.x * largo), M.m(z0 + di.z * largo), M.m(p.y + di.y * largo));
        pos.needsUpdate = true;
      }
    }
    // giro suavizado
    let a = B.giros.get(p.id) ?? d.r;
    let dif = d.r - a; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
    a += dif * Math.min(1, dt * 15); B.giros.set(p.id, a);
    const u = g.userData, esc = d.es3 ? escaleraEn(I.mapa, { x: p.x, y: p.y, z: p.z || 0 }) : null;
    g.rotation.y = esc ? -Math.atan2(esc.dy, esc.dx) : -a;
    if (u.enMano !== d.ar) { u.mano.clear(); u.mano.add(M.modeloArma(d.ar, d.eq)); u.enMano = d.ar; if (u.estela) { u.estela.quitar(); u.estela = null; } u.atq = null; if (u.pistola2) { u.pistola2.parent.remove(u.pistola2); u.pistola2 = null; } }
    M.animarPersonaje(g, esc || d.su < 0 ? 0 : Math.hypot(p.vx, p.vy) / 40, dt);
    const dolor = Cuerpos.reaccionar(g, dt);
    posturaCombate(u, d, esc, p, t, dt);
    // sombra redonda a los pies (también encima de un coche o de la torre)
    if (!u.sombra) { u.sombra = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })); u.sombra.rotation.x = -Math.PI / 2; E.mundo.add(u.sombra); }
    u.sombra.visible = true; u.sombra.position.set(g.position.x, M.m(d.su >= 0 ? p.z || 0 : 0) + 0.04, g.position.z);
    // invisible (si es rival casi no se ve), marcado (brilla en rojo), protegido (parpadea)
    const enemigo = d.eq !== miEq;
    const invisible = d.pw.includes('invisible');
    const opac = invisible ? (enemigo ? 0.1 : 0.4) : 1;
    if (u.opacAnt !== opac) { u.opacAnt = opac; g.traverse((o) => { if (o.material && !o.isSprite) { if (o.material.userData.transAnt === undefined) o.material.userData.transAnt = o.material.transparent; o.material.transparent = opac < 1 || o.material.userData.transAnt; o.material.opacity = opac; } }); }
    u.nombreSp.visible = !(invisible && enemigo);
    u.mat.emissive?.setHex(d.mk && enemigo ? (Math.sin(t * 10) > 0 ? 0x880000 : 0x330000) : dolor ? 0x7a0606 : d.pt ? 0x333333 : 0x000000);
  }
  for (const [id, g] of B.modelos) if (!vistos.has(id)) { if (g.userData.cayendo) Cuerpos.terminar(vista, g.userData.cayendo); E.mundo.remove(g); if (g.userData.laser) E.mundo.remove(g.userData.laser); if (g.userData.sombra) E.mundo.remove(g.userData.sombra); B.modelos.delete(id); }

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

  moverFlechas(vista, dt);
  Cuerpos.actualizar(vista, dt);
  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);

  // ---------- HUD 2D ----------
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, yoD, yo, W, H, dt, t);
  return true;
}

// ¿Estoy apuntando a un rival? Devuelve 'cabeza', 'cuerpo' o null (para la mirilla)
function apuntando(vista, estado, datos, yo, yoD) {
  const A = vista.init.armas[yoD.ar]; if (!A) return null;
  const d = direccion(vista.ban.mira.giro, vista.ban.mira.incl), oz = (yo.z || 0) + BAN.OJO;
  let pared = null, mejor = null, tm = Infinity;
  for (const q of estado.jugadores) {
    const s = datos.get(q.id);
    if (!s || s.eq === yoD.eq || s.m || q.id === vista.miId || s.pw.includes('invisible')) continue;
    const t = rayoJugador(yo.x, yo.y, oz, d, q.x, q.y, q.z || 0, BAN.R * 0.78 + 4, BAN.ALTO + 4);
    if (t > A.alcance || t > tm) continue;
    if (pared === null) pared = primera3(vista.init.mapa.cajas, yo.x, yo.y, oz, d, A.alcance);
    if (t < pared) { tm = t; mejor = oz + d.z * t - (q.z || 0) > 52 ? 'cabeza' : 'cuerpo'; }
  }
  return mejor;
}

// los brazos (y la cabeza) siguen la inclinación con la que apunta; en la escalera, trepa
function posturaCombate(u, d, esc, p, t, dt) {
  const J = u.J;
  if (esc) {
    const q = (p.z || 0) / 14; J.hombroI.rotation.set(-0.12, 0, 2.35 + Math.sin(q) * 0.5); J.hombroD.rotation.set(0.12, 0, 2.35 - Math.sin(q) * 0.5); J.codoI.rotation.z = 0.55 + Math.sin(q) * 0.35; J.codoD.rotation.z = 0.55 - Math.sin(q) * 0.35;
    J.musloI.rotation.z = 0.75 - Math.sin(q) * 0.45; J.musloD.rotation.z = 0.75 + Math.sin(q) * 0.45; J.rodillaI.rotation.z = -1.15 + Math.sin(q) * 0.5; J.rodillaD.rotation.z = -1.15 - Math.sin(q) * 0.5;
    u.mano.visible = false; soltar(u); if (u.real) u.real.actualizar(); return;
  }
  u.mano.visible = true;
  if (d.su < 0) { J.musloI.rotation.z = 0.65; J.rodillaI.rotation.z = -0.9; J.musloD.rotation.z = -0.1; J.rodillaD.rotation.z = -0.55; }     // en el aire
  if (d.ar === 'arco') { const a = u.mano.children[0]; a?.userData.tensar?.(d.tn || 0, d.mu[0] > 0); }
  if (d.ar === 'minigun') { const a = u.mano.children[0]?.userData.giro; if (a) { u.vGiro = (u.vGiro || 0) + ((d.gm || u.golpe > 0 ? 30 : 0) - (u.vGiro || 0)) * Math.min(1, dt * 4); a.rotation.x += u.vGiro * dt; } }
  // coge el arma con las dos manos y, si apunta, se la lleva a la cara (un rato también después de disparar)
  u.tDisparo = Math.max(0, (u.tDisparo || 0) - dt);
  empunar(u, d.ar, { apunta: d.ap || u.tDisparo > 0, incl: d.p || 0, tension: d.tn || 0, recarga: d.rc || 0, flecha: d.mu[0] > 0, corre: Math.min(1, Math.hypot(p.vx, p.vy) / 90), t, dt });
  if (u.real) u.real.actualizar();
}

// ------------------------------------------------------------
//  Flechas y virotes: vuelan igual que en el servidor, dejan estela y
//  se quedan clavados un rato donde dan. La TUYA sale del arco (abajo a
//  la derecha) y se va centrando: si saliera de tus ojos la verías justo
//  por detrás, como un puntito, y parecería que no sale nada.
// ------------------------------------------------------------
const EJE = new THREE.Vector3(1, 0, 0), ARRIBA = new THREE.Vector3(0, 1, 0), T_CLAVADA = 12;
const _d = new THREE.Vector3(), _q = new THREE.Vector3(), _z = new THREE.Vector3();
function estela(E, color) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.004, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false })); o.renderOrder = 3; E.mundo.add(o); return o; }
// de lejos se dibuja más grande para que se siga viendo
const tamFlecha = (E, pos, min, max) => Math.max(min, Math.min(max, E.camera.position.distanceTo(pos) * 0.2));
function moverFlechas(vista, dt) {
  const B = vista.ban, E = B.E;
  for (const [n, f] of B.flechas) {
    f.t += dt; const en = (t, v) => {
      const q = f.recta ? { x: f.x + f.vx * t, y: f.y + f.vy * t, z: f.z + f.vz * t } : posFlecha(f, t); v.set(M.m(q.x), M.m(q.z), M.m(q.y));
      if (f.lado) { const k = Math.max(0, 1 - t / 0.55); v.addScaledVector(f.lado, k * k); } return v;
    };
    const t = f.recta ? Math.min(f.t, f.dura) : f.t; en(t, f.obj.position); en(t + 0.012, _d).sub(f.obj.position).normalize(); if (_d.lengthSq() > 0) f.obj.quaternion.setFromUnitVectors(EJE, _d);
    f.obj.scale.setScalar(tamFlecha(E, f.obj.position, 1.5, 3.2));
    en(Math.max(0, t - 0.13), _q); const L = _q.distanceTo(f.obj.position); f.est.visible = L > 0.05; f.est.position.copy(_q).add(f.obj.position).multiplyScalar(0.5); f.est.scale.set(f.obj.scale.x, L, f.obj.scale.x); f.est.quaternion.setFromUnitVectors(ARRIBA, _z.copy(f.obj.position).sub(_q).normalize());
    if (f.recta && f.t >= f.dura) { quitarFlecha(B, E, n, f); if (f.clava) clavar(vista, f.obj, f.fin, _d.clone()); else if (f.a) { f.obj.scale.set(1, 0.7, 0.7); Cuerpos.clavar(vista, f.obj, f.fin, _d.clone(), f.a, 0.25); } else E.mundo.remove(f.obj); }
    else if (f.t > 4.2) { quitarFlecha(B, E, n, f); E.mundo.remove(f.obj); }
  }
  B.clavadas = B.clavadas.filter((f) => {
    f.t -= dt; if (f.t <= 0 || !f.obj.parent) { f.obj.parent?.remove(f.obj); return false; }
    const k = tamFlecha(E, f.fin, 1.3, 4.6) * Math.min(1, f.t * 2), ed = f.dur - f.t, tiembla = ed < 0.7 ? Math.sin(ed * 75) * 0.09 * (1 - ed / 0.7) : 0;
    f.obj.scale.setScalar(k); _d.copy(f.dir); _d.y += tiembla; _d.normalize(); f.obj.quaternion.setFromUnitVectors(EJE, _d); f.obj.position.copy(f.fin).addScaledVector(_d, 0.07 - 0.38 * k);
    return true;
  });
}
function quitarFlecha(B, E, n, f) { B.flechas.delete(n); E.mundo.remove(f.est); }
// La pared que se VE no siempre está justo donde choca (piedras que sobresalen…): se busca la de verdad con un rayo
const rayo = new THREE.Raycaster();
function superficie(vista, fin, dir) {
  const B = vista.ban, E = B.E, fuera = new Set([...B.modelos.values(), ...B.clavadas.map((c) => c.obj), ...[...B.flechas.values()].flatMap((f) => [f.obj, f.est]), ...E.efectos.map((q) => q.obj), B.C.gotas, ...B.C.cuerpos.flatMap((c) => [c.obj, c.g, c.arma && c.arma.o])]);
  rayo.camera = E.camera; rayo.set(_q.copy(fin).addScaledVector(dir, -1.6), dir); rayo.near = 0; rayo.far = 2.6;
  const h = rayo.intersectObjects(E.mundo.children.filter((o) => !fuera.has(o) && o.visible), true).find((q) => q.object.isMesh && !q.object.isSkinnedMesh && !q.object.material.transparent);
  return h ? h.point.clone() : fin;
}
function clavar(vista, obj, fin, dir) {
  fin = superficie(vista, fin, dir);
  const B = vista.ban, q = B.clavadas.length * 2.4; dir.y -= 0.55; dir.x += Math.cos(q) * 0.22; dir.z += Math.sin(q) * 0.22; dir.normalize(); B.clavadas.push({ obj, fin, dir, t: T_CLAVADA, dur: T_CLAVADA }); if (B.clavadas.length > 40) { const v = B.clavadas.shift(); v.obj.parent?.remove(v.obj); }
}
function hudPantalla(ctx, vista, f, yoD, yo, W, H, dt, t) {
  const B = vista.ban, I = vista.init, base = Math.min(W, H);
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  // flash rojo al recibir daño
  if (B.flash > 0) {
    B.flash = Math.max(0, B.flash - dt * 2);
    const g = ctx.createRadialGradient(W / 2, H / 2, base * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,0,0,${B.flash * 0.6})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (yoD && !yoD.m) {
    // MIRILLA: grande y con borde oscuro (se ve sobre cualquier fondo); roja si apuntas a alguien
    const rojo = yoD.ar !== 'cuchillo' && !!B.sobreRival, p = vista.pred;
    if (B.zoom) mira(ctx, W, H, rojo);
    else if (yoD.ar === 'cuchillo') { ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(W / 2, H / 2, 9, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    else {
      const A = I.armas[yoD.ar], ap = !!(vista.entrada.b && vista.entrada.b.d), corre = yo && Math.hypot(yo.vx, yo.vy) > 150;
      // se abre según lo que se dispersan de verdad las balas ahora mismo
      const disp = (ap ? A.dispMira ?? A.disp * 0.35 : A.disp * (corre ? 1.35 : 1)) * (p && p.suelo === null && !p.esc ? 1.6 : 1);
      const abre = B.abre = (B.abre ?? 8) + (5 + disp / Math.tan(E_fov(B) / 2) * H / 2 + (B.culatazo || 0) * 160 - (B.abre ?? 8)) * Math.min(1, dt * 16);
      if (A.tensa) arcoMira(ctx, W, H, B.tension || 0, rojo);
      else {
        ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = '#1b1b2f'; ctx.globalAlpha = 0.7; ctx.beginPath();
        ctx.moveTo(W / 2 - abre - 11, H / 2); ctx.lineTo(W / 2 - abre + 1, H / 2); ctx.moveTo(W / 2 + abre - 1, H / 2); ctx.lineTo(W / 2 + abre + 11, H / 2);
        ctx.moveTo(W / 2, H / 2 - abre - 11); ctx.lineTo(W / 2, H / 2 - abre + 1); ctx.moveTo(W / 2, H / 2 + abre - 1); ctx.lineTo(W / 2, H / 2 + abre + 11); ctx.stroke(); ctx.restore();
        M.mirilla(ctx, W, H, rojo ? '#ff3b5c' : '#ffffff', abre);
      }
      if (B.sobreRival === 'cabeza') { ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W / 2, H / 2, 4, 0, 7); ctx.fill(); ctx.stroke(); }
      // la minigun tarda en girar: anillo que se llena mientras mantienes DISPARAR
      if (A.arranque && B.cargaLocal > 0) {
        const k = Math.min(1, B.cargaLocal / A.arranque);
        ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(W / 2, H / 2, abre + 18, 0, 7); ctx.stroke();
        ctx.strokeStyle = k >= 1 ? '#ff3b5c' : '#ffd23f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2, H / 2, abre + 18, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
      }
      if (yoD.mu[0] === 0 && !yoD.rc) M.rotulo(ctx, yoD.mu[1] ? 'Sin balas: RECARGAR' : 'Sin munición: busca una caja 📦', W / 2, H / 2 + 46, 15, '#ff8080');
    }
    // ¡le he dado!: aspa (amarilla si es en la cabeza) y el daño que he hecho
    if (B.marca > 0) {
      B.marca -= dt;
      const x = W / 2, y = H / 2, q = 7 + B.marca * 20; ctx.lineCap = 'round';
      for (const [lw, col] of [[6, '#1b1b2f'], [3, B.marcaCab ? '#ffd23f' : '#ffffff']]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(x + a * q, y + b * q); ctx.lineTo(x + a * (q + 10), y + b * (q + 10)); } ctx.stroke(); }
    }
    B.golpes = B.golpes.filter((q) => (q.t += dt) < 0.8);
    for (const q of B.golpes) M.rotulo(ctx, q.cab ? `¡${q.d}!` : String(q.d), W / 2 + 34 + q.x + q.t * 30, H / 2 - 22 - q.t * 46, q.cab ? 24 : 18, q.cab ? '#ffd23f' : '#ffffff', Math.min(1, (0.8 - q.t) * 3));
    // escalera de mano cerca
    if (p && !p.esc && p.z < 5 && escaleraEn(I.mapa, p)) M.rotulo(ctx, '🪜 Camina hacia la escalera para subir', W / 2, H * 0.66, 14, '#ffd23f');
    if (p && p.esc) M.rotulo(ctx, '🪜 Subiendo · SALTAR para soltarte', W / 2, H * 0.66, 14, '#ffffff', 0.85);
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
    if (f.tj < 14 && !B.haDisparado) { const pc = window.matchMedia('(hover: hover) and (pointer: fine)').matches; M.rotulo(ctx, pc ? '🖱️ Haz clic y mueve el ratón para apuntar · clic = disparar · clic derecho = mirilla' : '👉 Arrastra por la derecha para APUNTAR · toca DISPARAR para disparar', W / 2, H * 0.86, Math.min(16, W / 46), '#ffd23f', 0.7 + Math.sin(t * 5) * 0.3); }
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
  // lista de bajas (arriba a la derecha)
  B.muertes = B.muertes.filter((q) => (q.t += dt) < 6);
  B.muertes.slice(-4).forEach((q, i) => filaBaja(ctx, vista, q, W - 10, 64 + i * 26));
  // avisos grandes
  B.avisos = B.avisos.filter((q) => (q.t += dt) < q.dur);
  B.avisos.slice(-2).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, H * (enPeligro ? 0.58 : 0.3) + i * base * 0.07, base * 0.045, q.color, Math.min(1, (q.dur - q.t) * 2)));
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

const E_fov = (B) => B.E.camera.fov * Math.PI / 180;
// Mira del arco: marcas para calcular la caída y un arco que se llena al tensar
function arcoMira(ctx, W, H, k, rojo) {
  const x = W / 2, y = H / 2, col = rojo ? '#ff3b5c' : '#ffffff'; ctx.lineCap = 'round';
  for (const [lw, c] of [[5, '#1b1b2f'], [2.4, col]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 16, y); for (const [d, l] of [[14, 6], [28, 4.5], [44, 3]]) { ctx.moveTo(x - l, y + d); ctx.lineTo(x + l, y + d); } ctx.stroke(); }
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
  if (k > 0) { const r = 34 - k * 8; ctx.strokeStyle = 'rgba(27,27,47,0.8)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke(); ctx.strokeStyle = k >= 1 ? '#80ed99' : '#ffd23f'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * k)); ctx.stroke(); }
}

// Mira telescópica del sniper
function mira(ctx, W, H, rojo) {
  const r = Math.min(W, H) * 0.44;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.92)';
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2, true); ctx.fill('evenodd');
  ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - r, H / 2); ctx.lineTo(W / 2 + r, H / 2); ctx.moveTo(W / 2, H / 2 - r); ctx.lineTo(W / 2, H / 2 + r); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 1; k < 5; k++) { ctx.moveTo(W / 2 - 7, H / 2 + k * r * 0.12); ctx.lineTo(W / 2 + 7, H / 2 + k * r * 0.12); ctx.moveTo(W / 2 + k * r * 0.14, H / 2 - 5); ctx.lineTo(W / 2 + k * r * 0.14, H / 2 + 5); ctx.moveTo(W / 2 - k * r * 0.14, H / 2 - 5); ctx.lineTo(W / 2 - k * r * 0.14, H / 2 + 5); } ctx.stroke();
  ctx.fillStyle = rojo ? '#ff3b5c' : '#ff9f1c'; ctx.beginPath(); ctx.arc(W / 2, H / 2, rojo ? 4.5 : 3, 0, 7); ctx.fill();
  ctx.restore();
}

// ============================================================
//  Efectos
// ============================================================
// Una fila de la lista de bajas: [cara] Asesino  🔫  [cara] Víctima  (con el color de cada equipo)
function filaBaja(ctx, vista, q, xDer, y) {
  const info = (id) => vista.jugadoresSala.get(id) || { nombre: '?' };
  const col = (id) => COLOR[info(id).equipo] || '#ffffff';
  const partes = [];
  if (q.de && q.de !== q.id) partes.push({ id: q.de }, { txt: ICONO_ARMA[q.como] || '🔫' });
  else partes.push({ txt: ICONO_ARMA[q.como] || '💀' });
  partes.push({ id: q.id });
  ctx.save();
  ctx.globalAlpha = Math.min(1, (6 - q.t) * 2);
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textBaseline = 'middle';
  const ancho = (p) => (p.id ? 20 + ctx.measureText(info(p.id).nombre).width + 6 : ctx.measureText(p.txt).width + 8);
  const total = partes.reduce((a, p) => a + ancho(p), 0) + 10;
  ctx.fillStyle = q.mia ? 'rgba(255,210,63,0.35)' : 'rgba(15,15,35,0.6)';
  ctx.beginPath(); ctx.roundRect(xDer - total, y - 11, total, 22, 11); ctx.fill();
  let x = xDer - total + 6;
  for (const p of partes) {
    if (p.id) {
      const foto = fotoCara(info(p.id).quien);
      ctx.fillStyle = col(p.id); ctx.beginPath(); ctx.arc(x + 8, y, 9, 0, 7); ctx.fill();
      if (foto) { ctx.save(); ctx.beginPath(); ctx.arc(x + 8, y, 8, 0, 7); ctx.clip(); ctx.drawImage(foto, x, y - 8, 16, 16); ctx.restore(); }
      ctx.fillStyle = col(p.id); ctx.fillText(info(p.id).nombre, x + 20, y + 1);
    } else { ctx.fillStyle = '#ffffff'; ctx.fillText(p.txt, x + 2, y + 1); }
    x += ancho(p);
  }
  ctx.restore();
}

// de dónde sale mi disparo respecto a mis ojos (derecha y abajo), en metros
function ladoArma(B, der, arr) { const a = B.mira.giro; return new THREE.Vector3(-Math.sin(a) * der, arr, Math.cos(a) * der); }
function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.ban.avisos.push({ txt, color, t: 0, dur }); }

// un cuerpo da contra el suelo
export function alCaer(vista, c) { const yo = vista.ban.foto && vista.ban.foto.j.find((q) => q.id === vista.miId); sonido.cae(yo ? Math.min(0.9, 420 / Math.max(300, Math.hypot(c.x - yo.x, c.y - yo.y))) : 0.5); }

export function efecto(vista, e) {
  const B = vista.ban, E = B.E, f = B.foto;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const miEq = f && (f.j.find((q) => q.id === vista.miId) || {}).eq;
  const soyYo = e.id === vista.miId;
  const yo = f && f.j.find((q) => q.id === vista.miId);
  const lejos = (x, y) => (yo ? Math.min(1, 500 / Math.max(200, Math.hypot(x - yo.x, y - yo.y))) : 0.5);
  switch (e.t) {
    case 'disparo': {
      const z0 = (e.z || 0) + BAN.OJO, der = 9;
      if (soyYo) B.haDisparado = true;
      for (const [a, inc, d, toca, quien] of e.l) {
        const di = direccion(a, inc);
        // la trazadora sale del cañón (un poco a la derecha y abajo) y acaba donde ha dado
        const x1 = e.x + di.x * 34 - Math.sin(a) * der, y1 = e.y + di.y * 34 + Math.cos(a) * der, z1 = z0 + di.z * 34 - 9;
        const x2 = e.x + di.x * d, y2 = e.y + di.y * d, z2 = z0 + di.z * d;
        if (e.arma === 'ballesta') {
          const V = 3400, dura = Math.max(0.03, d / V), obj = M.viroteModelo(2.3); E.mundo.add(obj);
          B.flechas.set('v' + (B.nVirote = (B.nVirote || 0) + 1), { recta: true, x: e.x, y: e.y, z: z0, vx: di.x * V, vy: di.y * V, vz: di.z * V, dura, t: 0, obj, est: estela(E, 0xbfe9ff), lado: soyYo ? ladoArma(B, 0.3, -0.24) : null, clava: !toca && d < 2950, a: quien, fin: new THREE.Vector3(M.m(x2), M.m(z2), M.m(y2)) });
        } else M.trazadora(E, x1, y1, x2, y2, 0xffe066, M.m(z1), M.m(z2));
        if (!toca && z2 >= 0) M.chispas(E, x2, y2, z2 < 2 ? 0xc9b48c : 0xdddddd, 3, M.m(z2) + 0.02);
      }
      { const g = B.modelos.get(e.id); if (g) { g.userData.golpe = 1; g.userData.tDisparo = 0.7; } }
      const vol = lejos(e.x, e.y);
      if (e.arma === 'sniper') sonido.boom?.(); else if (e.arma === 'escopeta') sonido.pum(vol); else if (e.arma === 'ballesta') { sonido.fiu(vol * 0.6); sonido.cuerda(vol * 0.9); } else sonido.toc(vol * 0.6);
      if (soyYo) {
        const K = { sniper: 0.05, escopeta: 0.045, ballesta: 0.02, pistolas: 0.014, minigun: 0.004, subfusil: 0.006 }[e.arma] ?? 0.009;
        M.retroceso(E, e.arma === 'sniper' || e.arma === 'escopeta' ? 1.2 : 0.35);
        const q = (vista.entrada.b && vista.entrada.b.d ? 0.65 : 1) * K; B.mira.incl = Math.min(BAN.INCL, B.mira.incl + q); B.mira.giro += (Math.random() - 0.5) * q * 0.5; B.culatazo = Math.min(0.12, B.culatazo + q);
      }
      return true;
    }
    case 'flecha': {
      const obj = M.flechaModelo(2.3), g = B.modelos.get(e.id); E.mundo.add(obj); if (g) g.userData.tDisparo = 0.5;
      B.flechas.set(e.n, { ...e, obj, est: estela(E, 0xffffff), lado: soyYo ? ladoArma(B, 0.34, -0.26) : null, t: soyYo ? 0.02 : 0 }); sonido.fiu(soyYo ? 0.9 : lejos(e.x, e.y) * 0.6);
      if (soyYo) { B.haDisparado = true; B.tension = 0; B.cdArco = 0.35; M.retroceso(E, 0.5); }
      return true;
    }
    case 'flechaFin': {
      const q = B.flechas.get(e.n); if (!q) return true;
      quitarFlecha(B, E, e.n, q);
      const fin = new THREE.Vector3(M.m(e.x), M.m(e.z), M.m(e.y)), dir = new THREE.Vector3(q.vx, q.vz - FLECHA.G * q.t, q.vy).normalize();
      if (e.c) { clavar(vista, q.obj, fin, dir); M.chispas(E, e.x, e.y, 0xd9c7a0, 6, fin.y); sonido.toc(Math.max(0.35, lejos(e.x, e.y) * 0.8)); } else { q.obj.scale.set(1, 0.65, 0.65); Cuerpos.clavar(vista, q.obj, fin, dir, e.o); }
      return true;
    }
    case 'recarga': if (soyYo) { sonido.clic?.(); vista.alternar?.('d', false); } return true;
    case 'cuchillo': {      // empieza un corte con la espada
      const g = B.modelos.get(e.id), d = f && f.j.find((q) => q.id === e.id); if (g && !g.userData.cayendo) empezarCorte(g.userData, e.n || 0, d && d.eq);
      if (soyYo) M.estocada(E, e.n || 0); sonido.espada(soyYo ? 0.8 : lejos(e.x, e.y) * 0.55); return true;
    }
    case 'tajo': sonido.tajo(soyYo ? 0.9 : lejos(e.x, e.y) * 0.7); if (soyYo) vibrar(40); return true;
    case 'herido':
      Cuerpos.herir(vista, e); if (e.cb) M.chispas(E, e.x, e.y, 0xffd23f, 6, M.m(e.z || 0) + 1.65);
      if (soyYo) { B.flash = Math.min(1, B.flash + e.d / 40); vibrar(60); }
      if (e.de === vista.miId) { B.marca = 0.25; B.marcaCab = !!e.cb; const ult = B.golpes[B.golpes.length - 1]; if (ult && ult.t < 0.12) { ult.d += e.d; ult.cab = ult.cab || !!e.cb; } else B.golpes.push({ d: e.d, cab: !!e.cb, t: 0, x: (Math.random() - 0.5) * 16 }); if (e.cb) sonido.pitido?.(); else sonido.clic?.(); }
      return true;
    case 'baja': {
      B.muertes.push({ de: e.de, id: e.id, como: e.como, t: 0, mia: e.de === vista.miId || soyYo });
      // rachas y otros momentos
      if (e.primera) aviso(vista, `🩸 ¡Primera baja de la partida: ${nombre(e.de)}!`, '#ff8080', 2.5);
      if (e.corta >= 3 && e.de && e.de !== e.id) aviso(vista, `✂️ ${nombre(e.de)} ha cortado la racha de ${nombre(e.id)} (${e.corta})`, '#ffd23f', 3);
      if (e.racha === 3) { aviso(vista, `🔥 ¡${nombre(e.de)} está en racha! 3 seguidas`, '#ff9f1c', 3); sonido.pitido?.(); }
      else if (e.racha === 5) { aviso(vista, `⚡ ¡${nombre(e.de)} es IMPARABLE! 5 seguidas`, '#ffd23f', 3.5); sonido.pitido?.(); }
      else if (e.racha >= 7 && e.racha % 2 === 1) { aviso(vista, `👑 ¡${nombre(e.de)} es una LEYENDA! ${e.racha} seguidas`, '#ffd23f', 4); sonido.pitido?.(); }
      if (soyYo) { aviso(vista, e.como === 'bomba' ? '💣 Te ha pillado la bomba' : e.como === 'cuchillo' && e.de ? `⚔️ ${nombre(e.de)} te ha partido por la mitad` : e.de ? `☠️ Te ha eliminado ${nombre(e.de)}` : '☠️ Has muerto', '#ff8080', 2.5); vibrar(300); B.panelFirma = ''; }
      if (e.de === vista.miId) { aviso(vista, `${e.como === 'cuchillo' ? '⚔️ ¡Has partido por la mitad a' : e.cb ? '🎯 ¡En la cabeza! Has eliminado a' : '💥 Has eliminado a'} ${nombre(e.id)}${e.como === 'cuchillo' ? '!' : ''}`, e.cb ? '#ffd23f' : '#80ed99', 1.8); sonido.plof(0.8); }
      Cuerpos.morir(vista, e); if (soyYo) B.C.mia = true;
      return true;
    }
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
