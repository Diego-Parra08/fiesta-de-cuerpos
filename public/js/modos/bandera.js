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
import { girarEntrada, rayoCirculo, primeraPared } from '../compartido/fps.mjs';
import { sonido, vibrar } from '../audio.js';
import { fotoCara } from '../personaje.js';

const ICONO_ARMA = { cuchillo: '🔪', mina: '💣', sniper: '🎯', escopeta: '💥', ballesta: '🏹', minigun: '🔫', rifle: '🔫', subfusil: '🔫', pistolas: '🔫' };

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
  M.construirMapa(E, I.mapa, I.mapa.tema);
  M.decorarMapa(E, I.mapa, I.mapa.id, I.mapa.tema, { rojo: 0xff4d6d, azul: 0x4cc9f0 });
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
    o.position.set(M.m(p.x), 1.1, M.m(p.y)); E.mundo.add(o); return o;
  });
  B.muns = I.municion.map((p) => {
    const g = new THREE.Group();
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: 0x4b6b3a }));
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.52), new THREE.MeshLambertMaterial({ color: 0xffd23f }));
    tapa.position.y = 0.25; g.add(caja, tapa);
    g.position.set(M.m(p.x), 0.25, M.m(p.y)); E.mundo.add(g); return g;
  });
  // huellas: un montón de "pisadas" reutilizables
  B.pisadas = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 8), new THREE.MeshBasicMaterial({ color: 0x9b7bff, transparent: true, opacity: 0.7 }), 160);
  B.pisadas.count = 0; E.mundo.add(B.pisadas);
  // el minimapa se amplía al tocarlo; ampliado, se esconde con el botón ESCONDER (o tocando el mapa)
  B.zonaMapa = { x: 0, y: 28, w: 250, h: 172 };
  M.controlMirar(vista, B.mira, {
    zonaMapa: (x, y) => { const z = B.zonaMapa; return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h; },
    alTocarMapa: () => { B.mapaGrande = !B.mapaGrande; },
  });
  crearPanel(vista);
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
    if (b) { vista.enviarAccion({ t: 'arma', arma: b.dataset.arma }); sonido.clic?.(); vista.ban.panelFirma = ''; }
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
  const mostrar = yo.m || (f.tj < 10 && !B.panelCerrado) || (enBase && !B.cerradoBase && f.tj >= 10);
  d.classList.toggle('oculto', !mostrar);
  if (!mostrar) return;
  const firma = yo.pr + (yo.m ? '1' : enBase ? 'b' : '0');
  if (firma === B.panelFirma) return;
  B.panelFirma = firma;
  const A = vista.init.armas;
  d.innerHTML = `<div class="ea-tit">${yo.m ? 'Elige arma para reaparecer' : enBase && f.tj >= 10 ? 'Estás en tu base: puedes cambiar de arma' : 'Elige tu arma (o cámbiala luego en tu base)'}
      ${yo.m ? '' : '<button data-cerrar>✕</button>'}</div>
    <div class="ea-lista">${Object.entries(A).map(([id, a]) => `<button data-arma="${id}" class="${yo.pr === id ? 'sel' : ''}"><b>${a.nombre}</b><small>${a.desc}</small></button>`).join('')}</div>
    <div class="ea-pie">Llevas el arma que elijas y el cuchillo (botón ⇄ para cambiar).</div>`;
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

export function antesDePredecir(vista, p, entrada) {
  const B = vista.ban;
  const r = girarEntrada(entrada, B.mira.giro);
  entrada.x = r.x; entrada.y = r.y; entrada.a = false; entrada.c = false;   // B (saltar) se queda: se predice
  const yo = B.foto && B.foto.j.find((q) => q.id === vista.miId);
  if (yo) p.mult = yo.mul;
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
  if (yo) M.ponerCamara(E, yo.x, yo.y, B.mira.giro, B.mira.incl, yoD && yoD.m ? 3.5 : undefined, yo.z || 0);
  // ---------- apuntar: el sniper hace zoom mientras mantienes DISPARAR ----------
  const pulsando = !!(vista.entrada && vista.entrada.b && vista.entrada.b.a) && yoD && !yoD.m && yoD.ar !== 'cuchillo';
  B.cargaLocal = pulsando ? (B.cargaLocal || 0) + dt : 0;
  const zoom = pulsando && yoD.ar === 'sniper';
  const fov = zoom ? 26 : 72;
  if (Math.abs(E.camera.fov - fov) > 0.3) { E.camera.fov += (fov - E.camera.fov) * Math.min(1, dt * 10); E.camera.updateProjectionMatrix(); }
  B.zoom = zoom && E.camera.fov < 40;
  E.mano.visible = !!(yoD && !yoD.m) && !B.zoom;
  if (yoD && yoD.ar !== B.armaMano) { B.armaMano = yoD.ar; M.ponerArmaMano(E, yoD.ar); }
  M.animarMano(E, dt, yo && Math.hypot(yo.vx, yo.vy) > 60);

  // ---------- los demás ----------
  const vistos = new Set();
  for (const p of estado.jugadores) {
    if (p.id === vista.miId) continue;
    const d = datos.get(p.id);
    if (!d) continue;
    vistos.add(p.id);
    let g = B.modelos.get(p.id);
    if (!g) {
      const info = vista.jugadoresSala.get(p.id) || { color: '#ccc', nombre: '?' };
      g = M.crearPersonaje(info.color, info.nombre, COLOR[d.eq], info.quien);
      // cada uno con un traje distinto (según su puesto en la sala), con detalles del color de su equipo
      const puesto = Math.max(0, [...vista.jugadoresSala.keys()].indexOf(p.id));
      M.vestir(g, M.TRAJES.includes(info.traje) ? info.traje : M.TRAJES[puesto % M.TRAJES.length], { acento: COLOR[d.eq], tinte: 0.6 });
      E.mundo.add(g); B.modelos.set(p.id, g);
    }
    g.visible = !d.m;
    if (d.m) continue;
    g.position.set(M.m(p.x), M.m(p.z || 0), M.m(p.y));
    // láser rojo cuando un sniper está apuntando (¡cuidado!)
    const apunta = d.ar === 'sniper' && d.gm > 0;
    if (apunta && !g.userData.laser) {
      g.userData.laser = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), new THREE.LineBasicMaterial({ color: 0xff2020 }));
      E.mundo.add(g.userData.laser);
    }
    if (g.userData.laser) {
      g.userData.laser.visible = apunta;
      if (apunta) {
        const dx = Math.cos(d.r), dy = Math.sin(d.r);
        const largo = primeraPared(I.mapa.cajas, p.x, p.y, dx, dy, 2400);
        const pos = g.userData.laser.geometry.attributes.position;
        pos.setXYZ(0, M.m(p.x + dx * 30), 1.3 + M.m(p.z || 0), M.m(p.y + dy * 30));
        pos.setXYZ(1, M.m(p.x + dx * largo), 1.25, M.m(p.y + dy * largo));
        pos.needsUpdate = true;
      }
    }
    // giro suavizado
    let a = B.giros.get(p.id) ?? d.r;
    let dif = d.r - a; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
    a += dif * Math.min(1, dt * 15); B.giros.set(p.id, a);
    g.rotation.y = -a;
    M.animarPersonaje(g, Math.hypot(p.vx, p.vy) / 40, dt);
    const u = g.userData;
    if (u.arma !== d.ar) { u.mano.clear(); u.mano.add(M.modeloArma(d.ar)); u.arma = d.ar; }
    // invisible (si es rival casi no se ve), marcado (brilla en rojo), protegido (parpadea)
    const enemigo = d.eq !== miEq;
    const invisible = d.pw.includes('invisible');
    const opac = invisible ? (enemigo ? 0.1 : 0.4) : 1;
    g.traverse((o) => { if (o.material && !o.isSprite) { o.material.transparent = opac < 1; o.material.opacity = opac; } });
    u.nombreSp.visible = !(invisible && enemigo);
    u.mat.emissive?.setHex(d.mk && enemigo ? (Math.sin(t * 10) > 0 ? 0x880000 : 0x330000) : d.pt ? 0x333333 : 0x000000);
  }
  for (const [id, g] of B.modelos) if (!vistos.has(id)) { E.mundo.remove(g); if (g.userData.laser) E.mundo.remove(g.userData.laser); B.modelos.delete(id); }

  // ---------- banderas ----------
  for (const eq of ['rojo', 'azul']) {
    const [estadoB, x, y, por] = f.ban[eq];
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
      band.position.set(M.m(x), 0, M.m(y));
    }
  }
  // ---------- potenciadores y munición ----------
  B.pots.forEach((o, i) => {
    const tipo = f.pot[i];
    o.visible = !!tipo;
    if (!tipo) return;
    o.material.color.setHex(COLOR_POT[tipo] || 0xffffff);
    o.rotation.y = t * 1.5; o.rotation.x = t * 0.7;
    o.position.y = 1.1 + Math.sin(t * 2 + i) * 0.15;
  });
  B.muns.forEach((g, i) => { g.visible = !!f.mun[i]; });
  // ---------- minas (solo ves las de tu equipo) ----------
  const ids = new Set();
  for (const [id, x, y, eq] of f.mi) {
    if (eq !== miEq) continue;
    ids.add(id);
    if (!B.minas.has(id)) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.1, 10), new THREE.MeshLambertMaterial({ color: COLOR[eq], emissive: 0x330000 }));
      o.position.set(M.m(x), 0.05, M.m(y)); E.mundo.add(o); B.minas.set(id, o);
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

  M.actualizarEfectos(E, dt);
  M.renderizar(E, W, H);

  // ---------- HUD 2D ----------
  ctx.clearRect(0, 0, W, H);
  hudPantalla(ctx, vista, f, yoD, yo, W, H, dt, t);
  return true;
}

// ¿Estoy apuntando a un rival? (para poner la mirilla en rojo)
function apuntando(vista, f, yo, yoD) {
  if (!yo || !yoD) return false;
  const A = vista.init.armas[yoD.ar];
  const dx = Math.cos(vista.ban.mira.giro), dy = Math.sin(vista.ban.mira.giro);
  const pared = primeraPared(vista.init.mapa.cajas, yo.x, yo.y, dx, dy, A.alcance);
  return f.j.some((q) => q.eq !== yoD.eq && !q.m && !q.pw.includes('invisible') && rayoCirculo(yo.x, yo.y, dx, dy, q.x, q.y, R + 14) < pared);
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
    const rojo = yoD.ar !== 'cuchillo' && apuntando(vista, f, yo, yoD);
    if (B.zoom) mira(ctx, W, H);
    else if (yoD.ar === 'cuchillo') { ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(W / 2, H / 2, 9, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    else {
      const A = I.armas[yoD.ar];
      const abre = 7 + (A.disp || 0) * 170;
      M.mirilla(ctx, W, H, '#1b1b2f', abre); ctx.lineWidth = 5;   // sombra
      ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = '#1b1b2f'; ctx.globalAlpha = 0.7; ctx.beginPath();
      ctx.moveTo(W / 2 - abre - 11, H / 2); ctx.lineTo(W / 2 - abre + 1, H / 2); ctx.moveTo(W / 2 + abre - 1, H / 2); ctx.lineTo(W / 2 + abre + 11, H / 2);
      ctx.moveTo(W / 2, H / 2 - abre - 11); ctx.lineTo(W / 2, H / 2 - abre + 1); ctx.moveTo(W / 2, H / 2 + abre - 1); ctx.lineTo(W / 2, H / 2 + abre + 11); ctx.stroke(); ctx.restore();
      M.mirilla(ctx, W, H, rojo ? '#ff3b5c' : '#ffffff', abre);
      // carga (sniper / minigun): anillo que se llena mientras mantienes DISPARAR
      if (A.arranque && B.cargaLocal > 0) {
        const k = Math.min(1, B.cargaLocal / A.arranque);
        ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(W / 2, H / 2, abre + 18, 0, 7); ctx.stroke();
        ctx.strokeStyle = k >= 1 ? '#ff3b5c' : '#ffd23f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2, H / 2, abre + 18, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
        if (k < 1) M.rotulo(ctx, yoD.ar === 'sniper' ? 'apuntando…' : 'girando…', W / 2, H / 2 + abre + 38, 14, '#ffd23f');
      }
    }
    if (B.marca > 0) {
      B.marca -= dt;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; const x = W / 2, y = H / 2;
      ctx.beginPath(); ctx.moveTo(x - 16, y - 16); ctx.lineTo(x - 7, y - 7); ctx.moveTo(x + 16, y - 16); ctx.lineTo(x + 7, y - 7);
      ctx.moveTo(x - 16, y + 16); ctx.lineTo(x - 7, y + 7); ctx.moveTo(x + 16, y + 16); ctx.lineTo(x + 7, y + 7); ctx.stroke();
    }
    // vida y escudo (abajo, centro-izquierda)
    const bx = W * 0.3, by = H - 34, bw = W * 0.22;
    M.barra(ctx, bx, by, bw, 16, yoD.v / 100, yoD.v > 35 ? '#80ed99' : '#ff4d6d');
    M.rotulo(ctx, `❤ ${yoD.v}`, bx + bw / 2, by + 8, 13);
    if (yoD.es > 0) M.barra(ctx, bx, by - 12, bw * (yoD.es / 50), 8, 1, '#78dcff');
    // munición (encima de los botones)
    if (yoD.ar === 'cuchillo') M.rotulo(ctx, '🔪 Cuchillo', W - base * 0.38, H * 0.42, 15, '#ffffff', 0.95, 'right');
    else {
      M.rotulo(ctx, `${I.armas[yoD.ar].nombre}`, W - base * 0.38, H * 0.42, 14, '#ffffff', 0.9, 'right');
      M.rotulo(ctx, yoD.rc ? 'Recargando…' : `${yoD.mu[0]} / ${yoD.mu[1]}`, W - base * 0.38, H * 0.42 + 20, 18, yoD.mu[0] === 0 ? '#ff4d6d' : '#ffd23f', 1, 'right');
    }
    // potenciadores activos
    yoD.pw.forEach((p, i) => M.rotulo(ctx, `${ICONO_POT[p]} ${I.potenciadores[p].nombre}`, W / 2, H * 0.72 - i * 18, 13, '#ffffff', 0.9));
    if (yoD.pt) M.rotulo(ctx, '🛡️ Protegido (dispara y se quita)', W / 2, H * 0.78, 13, '#78dcff');
    // ¿llevo la bandera?
    for (const eq of ['rojo', 'azul']) if (f.ban[eq][0] === 1 && f.ban[eq][3] === vista.miId) M.rotulo(ctx, '🚩 ¡LLEVAS LA BANDERA! Vuelve a tu base', W / 2, H * 0.2, base * 0.045, '#ffd23f', 0.75 + Math.sin(t * 6) * 0.25);
  }
  // muerto
  if (yoD && yoD.m) {
    ctx.fillStyle = 'rgba(40,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
    M.rotulo(ctx, `Reapareces en ${Math.ceil(yoD.mt)}…`, W / 2, H * 0.14, base * 0.06, '#ffffff');
  }
  minimapa(ctx, vista, f, yoD, yo, W, H, t);
  // lista de bajas (arriba a la derecha)
  B.muertes = B.muertes.filter((q) => (q.t += dt) < 6);
  B.muertes.slice(-4).forEach((q, i) => filaBaja(ctx, vista, q, W - 10, 64 + i * 26));
  // avisos grandes
  B.avisos = B.avisos.filter((q) => (q.t += dt) < q.dur);
  B.avisos.slice(-2).forEach((q, i) => M.rotulo(ctx, q.txt, W / 2, H * 0.3 + i * base * 0.07, base * 0.045, q.color, Math.min(1, (q.dur - q.t) * 2)));
  if (f.su && f.f === 'juego') M.rotulo(ctx, '⚡ MUERTE SÚBITA: la siguiente captura gana', W / 2, 62, 14, '#ff8080');
  if (f.f === 'fin') {
    ctx.fillStyle = 'rgba(10,10,30,0.6)'; ctx.fillRect(0, H * 0.3, W, H * 0.25);
    M.rotulo(ctx, f.gana ? `🏆 ¡GANAN LOS ${f.gana === 'rojo' ? 'ROJOS' : 'AZULES'}!` : '¡EMPATE!', W / 2, H * 0.42, base * 0.08, f.gana ? COLOR[f.gana] : '#ffffff');
  }
}

// ------------------------------------------------------------
//  Minimapa (radar). Tócalo para verlo en grande.
// ------------------------------------------------------------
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
  ctx.fillStyle = '#8a93a8';
  for (const r of map.cajas) ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  const punto = (x, y, color, r, borde = '#1b1b2f') => { ctx.fillStyle = color; ctx.strokeStyle = borde; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); };
  // bases
  for (const eq of ['rojo', 'azul']) { const b = map.bases[eq]; ctx.globalAlpha = 0.5; punto(b.x, b.y, COLOR[eq], 90); ctx.globalAlpha = 1; }
  // potenciadores
  I.puntosPot.forEach((p, i) => { if (f.pot[i]) { ctx.font = '70px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ICONO_POT[f.pot[i]], p.x, p.y); } });
  // banderas
  for (const eq of ['rojo', 'azul']) {
    const [e, x, y] = f.ban[eq];
    ctx.fillStyle = COLOR[eq]; ctx.font = '90px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (e !== 1) ctx.fillText('🚩', x, y - 20);
  }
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

// Mira telescópica del sniper
function mira(ctx, W, H) {
  const r = Math.min(W, H) * 0.44;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.92)';
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2, true); ctx.fill('evenodd');
  ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - r, H / 2); ctx.lineTo(W / 2 + r, H / 2); ctx.moveTo(W / 2, H / 2 - r); ctx.lineTo(W / 2, H / 2 + r); ctx.stroke();
  ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W / 2, H / 2, 4, 0, 7); ctx.stroke();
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
  else partes.push({ txt: '💀' });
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

function aviso(vista, txt, color = '#ffffff', dur = 3) { vista.ban.avisos.push({ txt, color, t: 0, dur }); }

export function efecto(vista, e) {
  const B = vista.ban, E = B.E, f = B.foto;
  const nombre = (id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
  const miEq = f && (f.j.find((q) => q.id === vista.miId) || {}).eq;
  const soyYo = e.id === vista.miId;
  const yo = f && f.j.find((q) => q.id === vista.miId);
  const lejos = (x, y) => (yo ? Math.min(1, 500 / Math.max(200, Math.hypot(x - yo.x, y - yo.y))) : 0.5);
  switch (e.t) {
    case 'disparo': {
      const alto = soyYo ? 1.25 : 1.15;
      for (const [a, d, toca] of e.l) {
        const x2 = e.x + Math.cos(a) * d, y2 = e.y + Math.sin(a) * d;
        const x1 = e.x + Math.cos(a) * 30, y1 = e.y + Math.sin(a) * 30;
        M.trazadora(E, x1, y1, x2, y2, e.arma === 'ballesta' ? 0xffffff : 0xffe066, alto, toca ? 1.1 : 1.2);
        if (!toca) M.chispas(E, x2, y2, 0xcccccc, 3, 1.2);
      }
      const vol = lejos(e.x, e.y);
      if (e.arma === 'sniper') sonido.boom?.(); else if (e.arma === 'escopeta') sonido.pum(vol); else if (e.arma === 'ballesta') sonido.fiu(vol * 0.7); else sonido.toc(vol * 0.6);
      if (soyYo) M.retroceso(E, e.arma === 'sniper' || e.arma === 'escopeta' ? 1.2 : 0.35);
      return true;
    }
    case 'cuchillo': sonido.fiu(soyYo ? 1 : lejos(e.x, e.y) * 0.6); if (soyYo) M.estocada(E); if (e.toca) sonido.plof(soyYo ? 0.8 : 0.4); return true;
    case 'herido':
      M.chispas(E, e.x, e.y, 0xff3b3b, 6, 1.2);
      if (soyYo) { B.flash = Math.min(1, B.flash + e.d / 40); vibrar(60); }
      if (e.de === vista.miId) { B.marca = 0.25; sonido.clic?.(); }
      return true;
    case 'baja': {
      B.muertes.push({ de: e.de, id: e.id, como: e.como, t: 0, mia: e.de === vista.miId || soyYo });
      // rachas y otros momentos
      if (e.primera) aviso(vista, `🩸 ¡Primera baja de la partida: ${nombre(e.de)}!`, '#ff8080', 2.5);
      if (e.corta >= 3 && e.de && e.de !== e.id) aviso(vista, `✂️ ${nombre(e.de)} ha cortado la racha de ${nombre(e.id)} (${e.corta})`, '#ffd23f', 3);
      if (e.racha === 3) { aviso(vista, `🔥 ¡${nombre(e.de)} está en racha! 3 seguidas`, '#ff9f1c', 3); sonido.pitido?.(); }
      else if (e.racha === 5) { aviso(vista, `⚡ ¡${nombre(e.de)} es IMPARABLE! 5 seguidas`, '#ffd23f', 3.5); sonido.pitido?.(); }
      else if (e.racha >= 7 && e.racha % 2 === 1) { aviso(vista, `👑 ¡${nombre(e.de)} es una LEYENDA! ${e.racha} seguidas`, '#ffd23f', 4); sonido.pitido?.(); }
      if (soyYo) { aviso(vista, e.de ? `☠️ Te ha eliminado ${nombre(e.de)}` : '☠️ Has muerto', '#ff8080', 2.5); vibrar(300); B.panelFirma = ''; }
      if (e.de === vista.miId) { aviso(vista, `💥 Has eliminado a ${nombre(e.id)}`, '#80ed99', 1.6); sonido.plof(0.8); }
      M.chispas(E, e.x, e.y, 0xffffff, 12, 1);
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
    case 'mina': M.chispas(E, e.x, e.y, 0xff7b2e, 20, 0.5); sonido.boom?.(); return true;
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
  return {
    a: cuchillo ? { texto: 'APUÑALAR', recarga: yo.cc, resaltado: !yo.cc } : { texto: yo.rc ? 'RECARGA' : 'DISPARAR', recarga: yo.rc, resaltado: !yo.rc },
    b: { texto: 'SALTAR' },
    c: { texto: cuchillo ? `⇄ ${A[yo.pr].nombre.split(' ')[0].toUpperCase()}` : '⇄ CUCHILLO' },
  };
}
