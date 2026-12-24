// ============================================================
//  combate3d.js — El combate en primera persona, lo que SE VE
// ------------------------------------------------------------
//  Lo comparten «Captura la bandera» y «Battle royale»:
//    · la cámara, el arma en tu mano, apuntar con la mirilla
//    · los demás jugadores (con su arma, su postura, sus láseres)
//    · flechas y virotes que vuelan y se quedan clavados
//    · la mirilla, los números de daño, avisos y lista de bajas
//    · los efectos de los disparos, los golpes y las muertes
//  Cada modo guarda su estado en vista.ban y dice:
//    · B.color(eq) -> color (css) de ese equipo o jugador
//    · B.tono(eq)  -> con qué tono se pintan la espada y el arma
//    · B.enMano(d) -> (opcional) modelo de lo que lleva en la mano
//    · B.alVer(g, d, p, t, dt) -> (opcional) retoques de cada muñeco
// ============================================================

import { comoSeVe } from './bandera-clases.js';
import * as M from './motor3d.js';
import { BAN, sueloBan, direccion, rayoMapa, rayoJugador, posFlecha, FLECHA, escaleraEn } from './compartido/bandera.mjs';
import * as Cuerpos from './cuerpos3d.js';
import { empunar, empezarCorte, soltar } from './empunar.js';
import { sonido, vibrar } from './audio.js';
import { fotoCara } from './personaje.js';

const { THREE } = M;
export const ICONO_ARMA = { cuchillo: '⚔️', mina: '💣', bomba: '💣', sniper: '🎯', escopeta: '💥', ballesta: '🏹', arco: '🏹', minigun: '🔫', rifle: '🔫', subfusil: '🔫', pistolas: '🔫' };

export const leerSens = () => { try { const v = parseFloat(localStorage.getItem('fc-sens')); return v >= 0.3 && v <= 3 ? v : 1; } catch { return 1; } };

// ============================================================
//  La cámara: tus ojos, con el culatazo; al morir, tu cuerpo desde fuera
// ============================================================
export function camara(vista, f, yoD, yo, dt) {
  const B = vista.ban, E = B.E;
  // el culatazo sube la mira un poco y vuelve solo (casi todo)
  if (B.culatazo > 0) { const q = Math.min(B.culatazo, B.culatazo * dt * 7 + 0.0004); B.culatazo -= q; B.mira.incl = Math.max(-BAN.INCL, B.mira.incl - q * 0.75); B.mandaMira = true; }
  const muerto = !!(yoD && yoD.m); if (!muerto) { B.C.mia = false; B.C.cam = null; }
  if (yo && !(muerto && B.C.mia && Cuerpos.camaraMuerte(vista, yo, dt))) { M.ponerCamara(E, yo.x, yo.y, B.mira.giro, B.mira.incl, BAN.OJO / 40, yo.z || 0); if (!muerto) { M.camaraCorte(E); Cuerpos.sacudirCamara(vista, dt); } }
  if (yo && !muerto && f.tj > 3) Cuerpos.miCuerpo(vista);      // mi cuerpo, preparado y escondido
}

// ============================================================
//  Tu arma: apuntar con la mirilla, tensar el arco, recargar
// ============================================================
export function miArma(vista, estado, datos, yoD, yo, dt) {
  const B = vista.ban, E = B.E, I = vista.init;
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
  if (yoD && yoD.ar !== B.armaMano) { B.armaMano = yoD.ar; E.colorManga = new THREE.Color(B.color(yoD.eq)).multiplyScalar(0.75).getHex(); M.ponerArmaMano(E, yoD.ar, B.tono(yoD.eq), B.enMano ? B.enMano(yoD) : null); }
  M.animarMano(E, dt, yo && Math.hypot(yo.vx, yo.vy) > 60 && !(yo.z > 0 && yoD.su < 0), { apunta: apunto, tension: B.tension, recarga: recargando ? 1 : 0, prog: recargando ? 1 - yoD.rc : 0, dur: recargando ? I.armas[yoD.pr].recarga * (B.kRecarga ? B.kRecarga(yoD) : 1) : 1, gira: puls, flecha: !!(yoD && yoD.mu[0] > 0), ...(B.usando ? B.usando(yoD) : {}) });
  if (yoD && yoD.ar === 'ballesta') { const q = E.mano.userData.q || 0, a = B.qAnt || 0; if (a < 0.52 && q >= 0.52) sonido.clac(0.9); if (a < 0.79 && q >= 0.79) sonido.toc?.(0.35); B.qAnt = q; }
  // ¿a quién apunto? (la mirilla se pone roja)
  B.sobreRival = vivo && A && yo ? apuntando(vista, estado, datos, yo, yoD) : null;
  // el instante que veo en pantalla viaja con cada disparo (así el servidor acierta aunque haya retraso)
  if (B.mandaMira || puls || mandos.a) { B.mandaMira = false; B.mira.mandar?.(); }

}

// ============================================================
//  Los demás
// ============================================================
export function otros(vista, estado, datos, yoD, yo, dt, t) {
  const B = vista.ban, E = B.E, I = vista.init, miEq = yoD ? yoD.eq : null;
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
      const dz = B.cl && comoSeVe(vista, d), info = (dz && dz.info) || vista.jugadoresSala.get(p.id) || { color: '#ccc', nombre: '?' };
      g = M.crearPersonaje(info.color, info.nombre, B.color(dz ? dz.eq : d.eq), info.quien); g.userData.dz = dz ? dz.dz : '';
      // cada uno con un traje distinto (según su puesto en la sala), con detalles del color de su equipo
      const puesto = Math.max(0, [...vista.jugadoresSala.keys()].indexOf(p.id));
      M.vestirJugador(g, info, B.color(dz ? dz.eq : d.eq));
      E.mundo.add(g); B.modelos.set(p.id, g);
    }
    // la noticia de que ha muerto llega un pelín antes que la caída: mientras tanto se le deja de pie
    if (d.m && g.userData.vivo && (g.userData.tEspera = (g.userData.tEspera || 0) + dt) < 0.7) continue;
    g.visible = !d.m; g.userData.vivo = !d.m; g.userData.tEspera = 0;
    if (d.m) { Cuerpos.despegar(g.userData); if (g.userData.sombra) g.userData.sombra.visible = false; if (g.userData.laser) g.userData.laser.visible = false; continue; }
    g.position.set(M.m(p.x), M.m(p.z || 0), M.m(p.y));
    // detrás de una pared: ni se dibuja ni se anima (menos trabajo para el móvil)
    if (B.tapado && B.tapado(g.userData, p, t)) { g.visible = false; if (g.userData.sombra) g.userData.sombra.visible = false; if (g.userData.laser) g.userData.laser.visible = false; B.giros.set(p.id, d.r); continue; }
    // láser rojo cuando un sniper está apuntando (¡cuidado!)
    const apunta = d.ar === 'sniper' && d.ap;
    if (apunta && !g.userData.laser) {
      g.userData.laser = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), new THREE.LineBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.7 }));
      g.userData.laser.frustumCulled = false; E.mundo.add(g.userData.laser);
    }
    if (g.userData.laser) {
      g.userData.laser.visible = !!apunta;
      if (apunta) {
        const di = direccion(d.r, d.p || 0), z0 = (p.z || 0) + BAN.OJO - 6, largo = rayoMapa(I.mapa, p.x, p.y, z0, di, 3000);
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
    if (u.enMano !== d.ar) { u.mano.clear(); u.mano.add((B.enMano && B.enMano(d)) || M.modeloArma(d.ar, B.tono(d.eq))); u.enMano = d.ar; if (u.estela) { u.estela.quitar(); u.estela = null; } u.atq = null; if (u.pistola2) { u.pistola2.parent.remove(u.pistola2); u.pistola2 = null; } }
    M.animarPersonaje(g, esc || d.su < 0 ? 0 : Math.hypot(p.vx, p.vy) / 40, dt);
    const dolor = Cuerpos.reaccionar(g, dt);
    posturaCombate(B, u, d, esc, p, t, dt);
    // sombra redonda a los pies (también encima de un coche o de la torre)
    if (!u.sombra) { u.sombra = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })); u.sombra.rotation.x = -Math.PI / 2; E.mundo.add(u.sombra); }
    u.sombra.visible = true; u.sombra.position.set(g.position.x, M.m(d.su >= 0 ? p.z || 0 : sueloBan(I.mapa, p.x, p.y, (p.z || 0) + 8)) + 0.04, g.position.z);
    // invisible (si es rival casi no se ve), marcado (brilla en rojo), protegido (parpadea)
    const enemigo = d.eq !== miEq;
    const invisible = d.pw.includes('invisible');
    const opac = invisible ? (enemigo ? 0.1 : 0.4) : 1;
    if (u.opacAnt !== opac) { u.opacAnt = opac; g.traverse((o) => { if (o.material && !o.isSprite) { if (o.material.userData.transAnt === undefined) o.material.userData.transAnt = o.material.transparent; o.material.transparent = opac < 1 || o.material.userData.transAnt; o.material.opacity = opac; } }); }
    u.nombreSp.visible = !(invisible && enemigo) && !(B.escondeNombre && enemigo && Math.hypot(p.x - (yo ? yo.x : p.x), p.y - (yo ? yo.y : p.y)) > B.escondeNombre);
    if (yo && u.nombreSp.isSprite) { const nb = (u.nomEsc ||= u.nombreSp.scale.clone()), dn = Math.hypot(p.x - yo.x, p.y - yo.y) / 40; u.nombreSp.scale.copy(nb).multiplyScalar(Math.max(0.22, Math.min(1, dn / 4))); }   // de cerca, el nombre no tapa la pantalla
    B.alVer?.(g, d, p, t, dt);
    u.mat.emissive?.setHex(d.mk && enemigo ? (Math.sin(t * 10) > 0 ? 0x880000 : 0x330000) : dolor ? 0x7a0606 : d.pt ? 0x333333 : 0x000000);
  }
  for (const [id, g] of B.modelos) if (!vistos.has(id)) { if (g.userData.cayendo) Cuerpos.terminar(vista, g.userData.cayendo); E.mundo.remove(g); if (g.userData.laser) E.mundo.remove(g.userData.laser); if (g.userData.sombra) E.mundo.remove(g.userData.sombra); B.alQuitar?.(g); B.modelos.delete(id); }

}

// ¿Estoy apuntando a un rival? Devuelve 'cabeza', 'cuerpo' o null (para la mirilla)
export function apuntando(vista, estado, datos, yo, yoD) {
  const A = vista.init.armas[yoD.ar]; if (!A) return null;
  const d = direccion(vista.ban.mira.giro, vista.ban.mira.incl), oz = (yo.z || 0) + BAN.OJO;
  let pared = null, mejor = null, tm = Infinity;
  for (const q of estado.jugadores) {
    const s = datos.get(q.id);
    if (!s || s.eq === yoD.eq || s.m || q.id === vista.miId || s.pw.includes('invisible')) continue;
    const t = rayoJugador(yo.x, yo.y, oz, d, q.x, q.y, q.z || 0, BAN.R * 0.78 + 4, BAN.ALTO + 4);
    if (t > A.alcance || t > tm) continue;
    if (pared === null) pared = rayoMapa(vista.init.mapa, yo.x, yo.y, oz, d, A.alcance);
    if (t < pared) { tm = t; mejor = oz + d.z * t - (q.z || 0) > 52 ? 'cabeza' : 'cuerpo'; }
  }
  return mejor;
}

// los brazos (y la cabeza) siguen la inclinación con la que apunta; en la escalera, trepa
function posturaCombate(B, u, d, esc, p, t, dt) {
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
  empunar(u, B.agarre ? B.agarre(d) : d.ar, { apunta: d.ap || d.cu || d.cg || u.tDisparo > 0, incl: d.p || 0, tension: d.tn || 0, recarga: d.rc || 0, flecha: d.mu[0] > 0, corre: Math.min(1, Math.hypot(p.vx, p.vy) / 90), t, dt });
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
export function estela(E, color) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.004, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false })); o.renderOrder = 3; E.mundo.add(o); return o; }
// de lejos se dibuja más grande para que se siga viendo
const tamFlecha = (E, pos, min, max) => Math.max(min, Math.min(max, E.camera.position.distanceTo(pos) * 0.2));
export function moverFlechas(vista, dt) {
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
export function quitarFlecha(B, E, n, f) { B.flechas.delete(n); E.mundo.remove(f.est); }
// La pared que se VE no siempre está justo donde choca (piedras que sobresalen…): se busca la de verdad con un rayo
const rayo = new THREE.Raycaster();
function superficie(vista, fin, dir) {
  const B = vista.ban, E = B.E, fuera = new Set([...B.modelos.values(), ...B.clavadas.map((c) => c.obj), ...[...B.flechas.values()].flatMap((f) => [f.obj, f.est]), ...E.efectos.map((q) => q.obj), B.C.gotas, ...B.C.cuerpos.flatMap((c) => [c.obj, c.g, c.arma && c.arma.o])]);
  rayo.camera = E.camera; rayo.set(_q.copy(fin).addScaledVector(dir, -1.6), dir); rayo.near = 0; rayo.far = 2.6;
  const h = rayo.intersectObjects(E.mundo.children.filter((o) => !fuera.has(o) && o.visible), true).find((q) => q.object.isMesh && !q.object.isSkinnedMesh && !q.object.material.transparent);
  return h ? h.point.clone() : fin;
}
export function clavar(vista, obj, fin, dir) {
  fin = superficie(vista, fin, dir);
  const B = vista.ban, q = B.clavadas.length * 2.4; dir.y -= 0.55; dir.x += Math.cos(q) * 0.22; dir.z += Math.sin(q) * 0.22; dir.normalize(); B.clavadas.push({ obj, fin, dir, t: T_CLAVADA, dur: T_CLAVADA }); if (B.clavadas.length > 40) { const v = B.clavadas.shift(); v.obj.parent?.remove(v.obj); }
}
// ============================================================
//  HUD: destello al recibir daño, mirilla, daño que haces, escaleras
// ============================================================
export function hudMira(ctx, vista, yoD, yo, W, H, dt) {
  const B = vista.ban, I = vista.init, base = Math.min(W, H);
  // flash rojo al recibir daño
  if (B.flash > 0) {
    B.flash = Math.max(0, B.flash - dt * 2);
    const g = ctx.createRadialGradient(W / 2, H / 2, base * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,0,0,${B.flash * 0.6})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (yoD && !yoD.m) {
    // MIRILLA: grande y con borde oscuro (se ve sobre cualquier fondo); roja si apuntas a alguien
    const conArma = !!I.armas[yoD.ar], rojo = conArma && !!B.sobreRival, p = vista.pred;
    if (B.zoom) mira(ctx, W, H, rojo);
    else if (!conArma) { ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(W / 2, H / 2, 9, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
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
    const pe = p && !p.esc && escaleraEn(I.mapa, p); if (pe && p.z < (pe.z0 || 0) + 5) M.rotulo(ctx, '🪜 Camina hacia la escalera para subir', W / 2, H * 0.66, 14, '#ffd23f');
    if (p && p.esc) M.rotulo(ctx, '🪜 Subiendo · SALTAR para soltarte', W / 2, H * 0.66, 14, '#ffffff', 0.85);
  }
}

// lista de bajas (arriba a la derecha) y avisos grandes
export function avisosYBajas(ctx, vista, W, H, dt, abajo = false, y0 = 64) {
  const B = vista.ban, base = Math.min(W, H);
  B.muertes = B.muertes.filter((q) => (q.t += dt) < 6);
  B.muertes.slice(-(B.filasBajas || 4)).forEach((q, i) => filaBaja(ctx, vista, q, W - 10, y0 + i * 26));
  B.avisos = B.avisos.filter((q) => (q.t += dt) < q.dur);
  B.avisos.slice(-2).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, H * (abajo ? 0.58 : 0.3) + i * base * 0.07, base * 0.045, q.color, Math.min(1, (q.dur - q.t) * 2)));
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

// Una fila de la lista de bajas: [cara] Asesino  🔫  [cara] Víctima  (con el color de cada equipo)
export function filaBaja(ctx, vista, q, xDer, y) {
  const info = (id) => vista.jugadoresSala.get(id) || { nombre: '?' };
  const B = vista.ban, col = (id) => B.colorDe(id);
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
export function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.ban.avisos.push({ txt, color, t: 0, dur }); }

// un cuerpo da contra el suelo
export function alCaer(vista, c) { const yo = vista.ban.foto && vista.ban.foto.j.find((q) => q.id === vista.miId); sonido.cae(yo ? Math.min(0.9, 420 / Math.max(300, Math.hypot(c.x - yo.x, c.y - yo.y))) : 0.5); }

// ============================================================
//  Efectos comunes. Devuelve true si el evento era de los suyos
// ============================================================
export function efecto(vista, e) {
  const B = vista.ban, E = B.E, f = B.foto;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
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
      const g = B.modelos.get(e.id), d = f && f.j.find((q) => q.id === e.id); if (g && !g.userData.cayendo) empezarCorte(g.userData, e.n || 0, d && B.tono(d.eq));
      if (soyYo) M.estocada(E, e.n || 0); sonido.espada(soyYo ? 0.8 : lejos(e.x, e.y) * 0.55); return true;
    }
    case 'tajo': sonido.tajo(soyYo ? 0.9 : lejos(e.x, e.y) * 0.7); if (soyYo) vibrar(40); return true;
    case 'herido':
      Cuerpos.herir(vista, e); if (e.cb && !soyYo) M.chispas(E, e.x, e.y, 0xffd23f, 6, M.m(e.z || 0) + 1.65);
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
      if (soyYo) { aviso(vista, B.textoMuerte && B.textoMuerte(e, nombre) ? B.textoMuerte(e, nombre) : e.como === 'bomba' ? '💣 Te ha pillado la bomba' : e.como === 'cuchillo' && e.de ? `⚔️ ${nombre(e.de)} te ha partido por la mitad` : e.de ? `☠️ Te ha eliminado ${nombre(e.de)}` : '☠️ Has muerto', '#ff8080', 2.5); vibrar(300); B.panelFirma = ''; }
      if (e.de === vista.miId) { aviso(vista, `${e.como === 'cuchillo' ? '⚔️ ¡Has partido por la mitad a' : e.cb ? '🎯 ¡En la cabeza! Has eliminado a' : '💥 Has eliminado a'} ${nombre(e.id)}${e.como === 'cuchillo' ? '!' : ''}`, e.cb ? '#ffd23f' : '#80ed99', 1.8); sonido.plof(0.8); }
      Cuerpos.morir(vista, e); if (soyYo) B.C.mia = true;
      return true;
    }
    default: return false;
  }
}
