// ============================================================
//  modos/royale.js — BATTLE ROYALE en primera persona (3D)
// ------------------------------------------------------------
//  El combate (armas, flechas, los demás, mirilla) es el mismo de la
//  bandera: combate3d.js. Lo que hay por el mapa (cofres, zona, humo…)
//  está en royale3d.js y las casas en mapas-royale3d.js. Aquí:
//    · el inventario (espada + 4 huecos), usar, coger y soltar
//    · la vida, el escudo, quién queda vivo, las kills y la zona
//    · el mapa (de cerca y, al tocarlo, entero)
//    · mirar a los demás cuando te eliminan
// ============================================================

import * as M from '../motor3d.js';
import * as C3 from '../combate3d.js';
import * as R3 from '../royale3d.js';
import * as O from '../objetos3d.js';
import * as Cuerpos from '../cuerpos3d.js';
import { construirRoyale } from '../mapas-royale3d.js';
import { girarEntrada } from '../compartido/fps.mjs';
import { BAN, pasoBandera, direccion, rayoMapa, alturaTerreno } from '../compartido/bandera.mjs';
import { RAREZAS, OBJETOS, HUECOS, T_LEVANTAR, alcance, zonaEn, LANZA } from '../compartido/royale.mjs';
import { sonido, vibrar } from '../audio.js';
import { fotoCara } from '../personaje.js';

const { aviso, leerSens } = C3, { THREE } = M;
export const { alCaer } = C3;
const COLOR = { rojo: '#ff4d6d', azul: '#4cc9f0', verde: '#5bd66b', amarillo: '#ffd23f', robots: '#9aa3b8' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nombreDe = (vista, id) => (vista.jugadoresSala.get(id) || {}).nombre || '?';
const enPC = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function iniciar(vista) {
  const E = M.escena3d(), I = vista.init;
  // los robots son "jugadores" que no están en la sala: se añaden para que todo el mundo los vea con su nombre
  const meter = () => { for (const b of I.bots || []) if (!vista.jugadoresSala.has(b.id)) vista.jugadoresSala.set(b.id, b); }; meter(); vista.trasSala = meter;
  construirRoyale(E, I.mapa);
  const solo = !I.nEq, B = vista.ban = {
    E, foto: null, mira: { giro: 0, incl: 0 }, modelos: new Map(), giros: new Map(), mapaGrande: false, avisos: [], muertes: [], flash: 0, marca: 0, armaMano: null, primeraFoto: true,
    flechas: new Map(), clavadas: [], golpes: [], culatazo: 0, sens: leerSens(), escondeNombre: 900, filasBajas: 3, disparos: [], dolor: [], sacude: 0, cegado: 0,
    // cómo se pinta cada uno: del color de su equipo o, si es todos contra todos, del suyo
    color: (eq) => COLOR[eq] || (vista.jugadoresSala.get(eq) || {}).color || '#ffffff', tono: (eq) => (solo ? B.color(eq) : eq === 'robots' ? COLOR.robots : eq),
    colorDe: (id) => { const q = B.foto && B.foto.mapa && B.foto.mapa.get(id); return B.color(q ? q.eq : id); },
    tapado: (u, p, t) => R3.tapado(vista, u, p, t),
    enMano: (d) => (OBJETOS[d.ar] ? O.modeloObjeto(d.ar) : null), agarre: (d) => (OBJETOS[d.ar] ? 'objeto' : d.ar), kRecarga: (d) => RAREZAS[d.rz || 0].recarga, usando: (d) => ({ usa: d.cu || (d.rv ? 1 : 0), carga: B.cargaG || 0 }),
    alVer: (g, d, p, t, dt) => R3.alVer(vista, g, d, p, t, dt), alQuitar: (g) => { for (const [id, q] of B.modelos) if (q === g) R3.alQuitar(vista, id); },
    textoMuerte: (e, n) => ({ zona: '🌀 Te ha matado la zona', molotov: '🔥 Te has quemado', meteoro: '☄️ Te ha caído un meteorito', falso: '🎁 ¡Ese cofre era una bomba!', cepo: '🪤 Has caído en un cepo', hielo: '❄️ Te has quedado helado' })[e.como] || (e.de === e.id ? '💥 Te has volado tú solo' : e.como === 'granada' && e.de ? `💣 Una granada de ${n(e.de)}` : null),
  };
  Cuerpos.iniciar(vista); R3.iniciar(vista);
  B.planta = pintarPlanta(I.mapa); B.zonaMapa = { x: 0, y: 28, w: 190, h: 190 };
  M.controlMirar(vista, B.mira, {
    zonaMapa: (x, y) => { const z = B.zonaMapa; return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h; }, alTocarMapa: () => { B.mapaGrande = !B.mapaGrande; }, limite: BAN.INCL + 0.12, raton: true, botonesMirar: ['a', 'd', 'b'],
    factor: (raton) => B.sens * (B.aumento ? 1 / B.aumento : 1) * (!raton && B.sobreRival ? 0.62 : 1), extra: () => ({ tv: Math.round(vista.tiempoDibujo()) }), rueda: (s) => ciclar(vista, s),
  });
  crearInventario(vista);
}

// ============================================================
//  INVENTARIO (HTML): tocar = sacar, mantener pulsado = soltar
// ============================================================
function crearInventario(vista) {
  document.getElementById('inventario')?.remove(); document.getElementById('mirar-otro')?.remove();
  const caja = document.getElementById('pantalla-juego') || document.body, d = document.createElement('div'); d.id = 'inventario'; d.innerHTML = Array.from({ length: HUECOS + 1 }, (_, k) => `<button class="hueco" data-hueco="${k - 1}"><kbd>${k ? k : 'Q'}</kbd><img alt=""><span></span><i></i></button>`).join(''); caja.appendChild(d);
  let t = null, cual = null, soltado = false; const para = () => { clearTimeout(t); t = null; cual?.classList.remove('soltando'); };
  d.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-hueco]'); if (!b) return; e.preventDefault(); e.stopPropagation(); soltado = false; cual = b; const n = +b.dataset.hueco; if (n >= 0 && b.classList.contains('lleno')) { b.classList.add('soltando'); t = setTimeout(() => { soltado = true; para(); vista.enviarAccion({ t: 'soltar', n }); sonido.plof?.(0.4); vibrar(40); }, 520); } }, { passive: false });
  d.addEventListener('pointerup', (e) => { const b = e.target.closest('[data-hueco]'); para(); if (b && !soltado) sacar(vista, +b.dataset.hueco); }); d.addEventListener('pointercancel', para); d.addEventListener('pointerleave', para); d.addEventListener('contextmenu', (e) => e.preventDefault());
  const m = document.createElement('div'); m.id = 'mirar-otro'; m.className = 'oculto'; m.innerHTML = '<button data-otro="-1">◀</button><span></span><button data-otro="1">▶</button>'; caja.appendChild(m);
  m.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-otro]'); if (b) { e.preventDefault(); e.stopPropagation(); cambiarVista(vista, +b.dataset.otro); } });
  const B = vista.ban; B.inv = d; B.otroEl = m; B.invFirma = ''; B.centro = document.getElementById('hud-centro');
  // teclado: 1-4 los huecos, Q la espada, G soltar lo de la mano, V cambiar a quién miras
  const tecla = (e) => { if (!d.isConnected) { window.removeEventListener('keydown', tecla); return; } if (e.repeat || (e.target && e.target.tagName === 'INPUT') || vista.modo !== B.modo) return; const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyQ: -1 }[e.code]; if (n !== undefined) sacar(vista, n); if (e.code === 'KeyG') { const yo = mio(vista); if (yo && yo.mn >= 0) vista.enviarAccion({ t: 'soltar', n: yo.mn }); } if (e.code === 'KeyV') cambiarVista(vista, 1); if (e.code === 'KeyM') B.mapaGrande = !B.mapaGrande; };
  B.modo = vista.modo; window.addEventListener('keydown', tecla);
}
const mio = (vista) => { const f = vista.ban.foto; return f && f.mapa.get(vista.miId); };
function sacar(vista, n) { const yo = mio(vista); if (!yo || yo.m || yo.ga || (n >= 0 && !yo.iv[n])) return; vista.enviarAccion({ t: 'mano', n: yo.mn === n ? (n === -1 ? yo.iv.findIndex(Boolean) : -1) : n }); vista.alternar?.('d', false); sonido.clic?.(); }
function ciclar(vista, s) { const yo = mio(vista); if (!yo || yo.m) return; let n = yo.mn; for (let k = 0; k < HUECOS + 1; k++) { n += s; if (n >= HUECOS) n = -1; if (n < -1) n = HUECOS - 1; if (n === -1 || yo.iv[n]) break; } if (n !== yo.mn) sacar(vista, n); }

function pintarInventario(vista, yo) {
  const B = vista.ban, d = B.inv; if (!d) return; const ver = !!yo && !yo.m && B.foto.f === 'juego' && !B.mapaGrande; d.classList.toggle('oculto', !ver); if (!ver) return;
  const firma = JSON.stringify([yo.iv, yo.mn, yo.ga ? 1 : 0]); if (firma === B.invFirma) return; B.invFirma = firma;
  [...d.children].forEach((b, k) => {
    const q = k ? yo.iv[k - 1] : null, o = q && OBJETOS[q[0]], rz = q ? (q[1] >= 0 ? q[1] : o.rz) : 0; b.classList.toggle('lleno', !!q); b.classList.toggle('sel', yo.mn === k - 1); b.disabled = !!yo.ga;
    b.style.setProperty('--rz', q ? RAREZAS[rz].color : k ? 'rgba(255,255,255,0.18)' : B.color(yo.eq)); const im = b.querySelector('img'), s = b.querySelector('span'); if (!k) { const c = B.tono(yo.eq); if (im.dataset.de !== c) { im.dataset.de = c; im.src = O.icono(B.E, 'cuchillo', c); } return; } im.style.visibility = q ? '' : 'hidden'; if (q && im.dataset.de !== q[0]) { im.dataset.de = q[0]; im.src = O.icono(B.E, q[0]); }
    s.textContent = !q ? '' : q[1] >= 0 ? q[2] : q[3] ? (q[0] === 'jetpack' ? `${q[3]} s` : `x${q[3]}`) : q[2] > 1 ? `x${q[2]}` : ''; b.title = q ? (o ? `${o.nombre}: ${o.desc}` : `${vista.init.armas[q[0]].nombre} (${RAREZAS[rz].nombre})`) : '';
  });
}

// ============================================================
//  Estado y predicción
// ============================================================
export function alEstado(vista, foto) {
  const B = vista.ban, I = vista.init; B.foto = foto; const yo = foto.mapa.get(vista.miId);
  if (I.zona) B.zona = zonaEn(I.zona, foto.tj);
  if (yo && B.primeraFoto) { B.primeraFoto = false; B.mira.giro = yo.r; vista.extraEntrada = { r: yo.r, p: 0 }; vista.enviarEntradaAhora?.(); }
  if (yo && B.yoMuerto && !yo.m) B.mira.giro = yo.r; if (yo && yo.m && !B.yoMuerto) { B.tMuerto = performance.now(); B.sigo = null; } B.yoMuerto = yo ? !!yo.m : true;
  pintarInventario(vista, yo); R3.limpiarMuertos(vista, foto);
}

export function crearPrediccion(vista, yo) { return { x: yo.x, y: yo.y, z: yo.z, vx: yo.vx, vy: yo.vy, vz: yo.vz || 0, suelo: yo.su < 0 ? null : yo.su, antB: !!vista.entrada?.b?.b, empujon: 0, mult: yo.mul || 1, esc: !!yo.es3, sinEsc: 0, brinco: yo.br || 1, jet: yo.jt ? yo.jt[0] : 0, gan: null, tSalto: 0 }; }

export function pasoPropio(vista, p, entrada, dt) {
  const B = vista.ban, f = B.foto, yo = mio(vista); let e = entrada;
  if (yo) {
    p.mult = yo.mul; p.brinco = yo.br || 1; p.jet = yo.jt ? yo.jt[0] : 0; if (yo.at || yo.hi) e = { ...e, x: 0, y: 0, b: false };
    const volar = yo.ar === 'jetpack' && e.a; if (volar) e = { ...e, b: true };
    // el gancho se dispara aquí a la vez que en el servidor (con la misma cuenta), para que no haya tirón
    if (yo.ar === 'gancho' && e.a && !B.antGan && !p.gan && !yo.hi) { const d = direccion(B.mira.giro, B.mira.incl), oz = p.z + BAN.OJO, t = rayoMapa(vista.init.mapa, p.x, p.y, oz, d, 1300); if (t < 1295 && t > 60) { p.gan = { x: p.x + d.x * t, y: p.y + d.y * t, z: Math.max(oz + d.z * t, 20), t: 1.8 }; p.esc = false; B.miGan = performance.now(); } }
    B.antGan = !!entrada.a; if (yo.gn && !p.gan && performance.now() - (B.miGan || 0) > 2200) p.gan = { x: yo.gn[0], y: yo.gn[1], z: yo.gn[2], t: yo.gn[3] };
    // trampolines
    B.cdMuelle = Math.max(0, (B.cdMuelle || 0) - dt); if (!B.cdMuelle && p.suelo !== null) for (const q of f.tr) if (q[1] === 'muelle' && Math.hypot(q[2] - p.x, q[3] - p.y) < 40 && Math.abs((q[4] || 0) - p.z) < 14) { p.vz = 1050; p.suelo = null; p.vx *= 1.6; p.vy *= 1.6; B.cdMuelle = 0.4; }
  }
  const ent = girarEntrada({ x: e.x, y: e.y, b: e.b }, B.mira.giro);
  for (const s of pasoBandera(p, ent, vista.init.mapa, dt)) { if (s === 'salto') sonido.boing(0.4); if (s === 'aterriza') sonido.toc?.(0.6); }
  if (p.esc) { const q = Math.floor(p.z / 22); if (q !== B.peldano) { B.peldano = q; sonido.toc?.(0.35); } }
  if (p.vuela) { B.tJet = (B.tJet || 0) + dt; if (B.tJet > 0.12) { B.tJet = 0; sonido.fiu(0.35); } }
}

export function reconciliar(vista, p, yo, h) {
  const ex = yo.x - h.x, ey = yo.y - h.y, ez = yo.z - (h.z ?? p.z), err = Math.hypot(ex, ey), rapido = p.gan || yo.gn || p.vuela;
  if (err > (rapido ? 320 : 130) || Math.abs(ez) > (rapido ? 260 : 90)) { const { antB, tSalto } = p; Object.assign(p, crearPrediccion(vista, yo), { antB, tSalto }); vista.historial = []; return; }
  const k = rapido ? 0.06 : err > 40 ? 0.3 : 0.1; p.x += ex * k; p.y += ey * k; for (const q of vista.historial) { q.x += ex * k; q.y += ey * k; }
  if (Math.abs(ez) > 44 && yo.su >= 0 && p.suelo !== null) { p.z = yo.z; p.suelo = yo.su; }
}

export function ocultarMandos(vista) { const f = vista.ban.foto, yo = mio(vista); return !yo || !!yo.m || f.f !== 'juego'; }

// ============================================================
//  Dibujo
// ============================================================
export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const B = vista.ban, E = B.E, f = B.foto; if (!f || !estado) { ctx.clearRect(0, 0, W, H); return true; }
  const t = performance.now() / 1000, datos = f.mapa, yoD = datos.get(vista.miId), yo = estado.jugadores.find((q) => q.id === vista.miId);
  const muerto = !yoD || !!yoD.m, fin = f.f === 'fin';
  if (B.sacude > 0) B.sacude = Math.max(0, B.sacude - dt * 2.4);
  // ---------- cámara: la mía; si estoy muerto, mi cuerpo unos segundos y luego los demás ----------
  const espera = vista.init.survival ? 3.6 : 99, mirarOtros = (muerto && (performance.now() - (B.tMuerto || 0)) / 1000 > espera) || (fin && f.gana !== null && f.gana !== undefined) || !yoD;
  if (mirarOtros) camaraOtro(vista, estado, datos, dt, t, fin); else { C3.camara(vista, f, yoD, yo, dt); if (yoD && yoD.ga && !muerto) E.camera.position.y -= 0.75; }
  if (B.sacude > 0) { E.camera.rotation.z += Math.sin(t * 61) * 0.02 * B.sacude; E.camera.position.y += Math.sin(t * 47) * 0.05 * B.sacude; }
  B.otroEl?.classList.toggle('oculto', !(mirarOtros && !fin));
  const mandos = (vista.entrada && vista.entrada.b) || {}, ob = yoD && !muerto && OBJETOS[yoD.ar];
  // fuerza del lanzamiento (igual que en el servidor)
  if (ob && ob.g === 'granada' && mandos.a && !yoD.hi && !yoD.ga && (B.cargaG > 0 || !B.antA)) B.cargaG = Math.min(1, (B.cargaG || 0.01) + dt / LANZA.T); else B.cargaG = 0; B.antA = !!mandos.a;
  C3.miArma(vista, estado, datos, yoD, yo, dt); if (yoD && (yoD.ga || yoD.hi || mirarOtros)) E.mano.visible = false;
  C3.otros(vista, estado, datos, yoD, yo, dt, t);
  R3.actualizar(vista, f, yoD, yo, dt, t); C3.moverFlechas(vista, dt); Cuerpos.actualizar(vista, dt); M.actualizarEfectos(E, dt); M.renderizar(E, W, H);
  ctx.clearRect(0, 0, W, H); hudRoyale(ctx, vista, f, estado, yoD, yo, W, H, dt, t, mirarOtros); return true;
}

function cambiarVista(vista, s) { const B = vista.ban, l = candidatos(vista); if (!l.length) return; const k = l.findIndex((q) => q.id === B.sigo); B.sigo = l[(k + s + l.length) % l.length].id; sonido.clic?.(); }
function candidatos(vista) { const f = vista.ban.foto, yo = mio(vista), v = f.j.filter((q) => !q.m && q.id !== vista.miId), eq = yo && vista.init.nEq ? v.filter((q) => q.eq === yo.eq) : []; return eq.length ? eq : v; }
function camaraOtro(vista, estado, datos, dt, t, fin) {
  const B = vista.ban, E = B.E, f = B.foto; let id = B.sigo; const l = fin ? f.j.filter((q) => q.eq === f.gana && !q.m) : candidatos(vista);
  if (!l.length) { const c = vista.init.mapa.ancho / 80; E.camera.position.set(c + Math.cos(t * 0.05) * 30, 34, c + Math.sin(t * 0.05) * 30); E.camera.lookAt(c, 4, c); B.mirandoA = null; return; }
  if (!l.some((q) => q.id === id)) { const ase = B.asesino && l.find((q) => q.id === B.asesino); id = B.sigo = (ase || l[0]).id; } const p = estado.jugadores.find((q) => q.id === id), d = datos.get(id); if (!p || !d) return; B.mirandoA = id;
  // por detrás y un poco a la derecha, sin meterse en las paredes
  const g = fin ? t * 0.5 : B.giros.get(id) ?? d.r, dist = fin ? 150 : 135, dir = { x: -Math.cos(g), y: -Math.sin(g), z: 0.16 }, L = Math.max(36, rayoMapa(vista.init.mapa, p.x, p.y, (p.z || 0) + 74, dir, dist) - 14), x = M.m(p.x + dir.x * L) - Math.sin(g) * (fin ? 0 : 0.45), z = M.m(p.y + dir.y * L) + Math.cos(g) * (fin ? 0 : 0.45), y = M.m((p.z || 0) + 74 + dir.z * L) + 0.25;
  const v = new THREE.Vector3(x, y, z); if (!B.camOtro || B.camId !== id) { B.camOtro = v; B.camId = id; } else B.camOtro.lerp(v, Math.min(1, dt * 10)); E.camera.position.copy(B.camOtro); E.camera.lookAt(M.m(p.x) + Math.cos(g) * 2, M.m(p.z || 0) + 1.35 + Math.sin(d.p || 0) * 2, M.m(p.y) + Math.sin(g) * 2);
  if (Math.abs(E.camera.fov - 72) > 0.1) { E.camera.fov = 72; E.camera.updateProjectionMatrix(); }
  const s = B.otroEl.querySelector('span'), tx = `👁 ${nombreDe(vista, id)}`; if (s.textContent !== tx) { s.textContent = tx; s.style.color = B.color(d.eq); }
}

const _p = new THREE.Vector3();
// dónde cae en la pantalla un punto del mundo (null si queda a la espalda)
function enPantalla(E, x, y, z, W, H) { _p.set(M.m(x), M.m(z), M.m(y)).project(E.camera); if (_p.z > 1) return null; return [(_p.x * 0.5 + 0.5) * W, (0.5 - _p.y * 0.5) * H]; }

function hudRoyale(ctx, vista, f, estado, yoD, yo, W, H, dt, t, mirando) {
  const B = vista.ban, I = vista.init, E = B.E, base = Math.min(W, H), vivo = yoD && !yoD.m && f.f === 'juego', z = B.zona, rot = M.rotulo;
  // ---------- lo que tapa la vista: humo, deslumbrado, hielo, fuera de la zona ----------
  if (B.R.enHumo > 0.02 && !mirando) { ctx.fillStyle = `rgba(205,210,216,${Math.min(0.86, B.R.enHumo * 0.95)})`; ctx.fillRect(0, 0, W, H); }
  const lej = yo && z ? Math.hypot(yo.x - z.x, yo.y - z.y) - z.r : -1, fuera = vivo && z && z.r < 3000 && lej > 0;
  if (fuera) { const g = ctx.createRadialGradient(W / 2, H / 2, base * 0.2, W / 2, H / 2, Math.max(W, H) * 0.65); g.addColorStop(0, 'rgba(140,70,255,0.1)'); g.addColorStop(1, `rgba(140,70,255,${0.42 + Math.sin(t * 5) * 0.12})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (vivo && yoD.hi) { const g = ctx.createRadialGradient(W / 2, H / 2, base * 0.15, W / 2, H / 2, Math.max(W, H) * 0.6); g.addColorStop(0, 'rgba(180,235,255,0.25)'); g.addColorStop(1, 'rgba(150,225,255,0.9)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (vivo && yoD.pw.includes('invisible')) { const g = ctx.createRadialGradient(W / 2, H / 2, base * 0.4, W / 2, H / 2, Math.max(W, H) * 0.65); g.addColorStop(0, 'rgba(120,90,255,0)'); g.addColorStop(1, 'rgba(120,90,255,0.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (vivo && !yoD.ga) C3.hudMira(ctx, vista, yoD, yo, W, H, dt); else if (B.flash > 0) B.flash = Math.max(0, B.flash - dt * 2);
  // ---------- marcadores en el mundo: compañeros, caídos, dron ----------
  if (yoD) for (const q of estado.jugadores) {
    if (q.id === vista.miId || q.id === B.mirandoA) continue; const d = f.mapa.get(q.id); if (!d) continue; const amigo = I.nEq && d.eq === yoD.eq, radar = vivo && yoD.pw.includes('radar') && !amigo && !d.m;
    if (amigo && d.m && d.tr && vivo) { const s = enPantalla(E, q.x, q.y, (q.z || 0) + 60, W, H); if (s) { rot(ctx, `💀 ${nombreDe(vista, q.id)} · ${d.tr} s`, s[0], s[1], 13, '#ff8080'); if (yoD.iv.some((v) => v && v[0] === 'piedra')) rot(ctx, '💎 ¡puedes revivirle!', s[0], s[1] + 16, 12, '#5dffb0'); } }
    if (!amigo && !radar) continue; if (d.m) continue; const s = enPantalla(E, q.x, q.y, (q.z || 0) + 96, W, H); if (!s) continue; const dist = yo ? Math.hypot(q.x - yo.x, q.y - yo.y) : 0;
    ctx.save(); ctx.globalAlpha = radar ? 0.95 : dist > 700 ? 0.8 : 0.5; ctx.fillStyle = radar ? '#ff3b5c' : B.color(d.eq); ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s[0], s[1] + 7); ctx.lineTo(s[0] - 7, s[1] - 4); ctx.lineTo(s[0] + 7, s[1] - 4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    if (radar || dist > 700) rot(ctx, `${radar ? '' : nombreDe(vista, q.id) + ' '}${Math.round(dist / 40)} m`, s[0], s[1] - 13, 11, '#ffffff', 0.9);
  }
  // ---------- de dónde me dan ----------
  B.dolor = B.dolor.filter((q) => (q.t += dt) < 1.4); if (vivo) for (const q of B.dolor) { const a = Math.atan2(q.y - yo.y, q.x - yo.x) - B.mira.giro - Math.PI / 2, r = base * 0.27; ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(a + Math.PI / 2); ctx.globalAlpha = Math.min(1, (1.4 - q.t) * 1.5); ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3); ctx.stroke(); ctx.restore(); }
  // ---------- vida, escudo y lo que llevo en la mano ----------
  if (vivo && !B.mapaGrande) {
    const r = B.inv.getBoundingClientRect(), bx = r.left, bw = r.width || 240, by = r.top - 24;
    M.barra(ctx, bx, by, bw, 15, yoD.v / 100, yoD.v > 35 ? '#80ed99' : '#ff4d6d'); rot(ctx, `❤ ${yoD.v}`, bx + bw / 2, by + 8, 12); M.barra(ctx, bx, by - 11, bw, 8, yoD.es / 100, '#4aa3ff'); if (yoD.es > 0) rot(ctx, String(yoD.es), bx + bw - 12, by - 7, 9);
    const A = I.armas[yoD.ar], o = OBJETOS[yoD.ar], xD = W - base * 0.38, yD = H * 0.4;
    if (yoD.ga) rot(ctx, `🐔 ¡ERES UNA GALLINA! ${Math.ceil(yoD.ga)}`, W / 2, H * 0.42, base * 0.07, '#ffd23f'); else if (yoD.hi) rot(ctx, `❄️ CONGELADO ${Math.ceil(yoD.hi)}`, W / 2, H * 0.4, base * 0.07, '#ffffff'); else if (yoD.at) rot(ctx, `🪤 ¡ATRAPADO! ${Math.ceil(yoD.at)}`, W / 2, H * 0.4, base * 0.06, '#ff8080');
    else if (A) { rot(ctx, A.nombre, xD, yD, 14, RAREZAS[yoD.rz].color, 1, 'right'); rot(ctx, yoD.rc ? 'Recargando…' : `${yoD.mu[0]} / ${yoD.mu[1]}`, xD, yD + 20, 18, yoD.mu[0] === 0 ? '#ff4d6d' : '#ffd23f', 1, 'right'); } else if (o) { rot(ctx, o.nombre, xD, yD, 14, RAREZAS[o.rz].color, 1, 'right'); rot(ctx, o.desc, xD, yD + 18, 11, '#ffffff', 0.95, 'right'); } else rot(ctx, '⚔️ Espada', xD, yD, 14, '#ffffff', 0.9, 'right');
    // curándose o reviviendo: un anillo que se llena
    const k = yoD.cu || yoD.rv; if (k) { const x = W / 2, y = H / 2, col = yoD.rv ? '#5dffb0' : '#80ed99'; for (const [lw, c, a] of [[10, 'rgba(27,27,47,0.8)', 1], [6, col, k]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + a * 6.283); ctx.stroke(); } rot(ctx, yoD.rv ? 'Reviviendo…' : 'Quieto: si te mueves mucho se corta', x, y + 54, 13, '#ffffff'); }
    if (yoD.ar === 'gancho' && !(vista.pred && vista.pred.gan)) { const d = direccion(B.mira.giro, B.mira.incl), q = rayoMapa(I.mapa, yo.x, yo.y, (yo.z || 0) + BAN.OJO, d, 1300); rot(ctx, q < 1295 ? `🪝 ${Math.round(q / 40)} m` : 'demasiado lejos', W / 2, H / 2 + 28, 12, q < 1295 ? '#80ed99' : '#ff8080'); }
    if (yoD.jt) { M.barra(ctx, bx + bw / 2 - 50, by - 27, 100, 7, yoD.jt[0] / 8, '#ffa62b'); rot(ctx, enPC() ? '🚀 mantén Espacio en el aire' : '🚀 mantén SALTAR en el aire', bx + bw / 2, by - 34, 9, '#ffffff', 0.85); }
    ['invisible', 'botas', 'radar'].filter((p) => yoD.pw.includes(p)).forEach((p, i) => rot(ctx, { invisible: '👻 Invisible', botas: '🦘 Botas de canguro', radar: '📡 Dron espía' }[p], W / 2, H * 0.7 + i * 16, 12, '#ffffff', 0.9)); if (yoD.pt) rot(ctx, '🛡️ Protegido un momento', W / 2, H * 0.76, 12, '#78dcff');
    // qué puedo coger
    const a = B.alcance; if (a && !yoD.ga && !yoD.hi) { const tx = enPC() ? '[E] ' : '', y = H * 0.6; if (a.k === 'cofre') rot(ctx, `${tx}ABRIR ${a.o.c === 1 ? 'el cofre DORADO' : a.o.c === 2 ? 'la caja del cielo' : 'el cofre'}`, W / 2, y, 15, a.o.c === 1 ? '#ffc23f' : '#ffffff'); else if (a.k === 'caido') rot(ctx, `${tx}Mantén para REVIVIR a ${nombreDe(vista, a.o.id)}`, W / 2, y, 15, '#5dffb0'); else { const rz = a.o.arma ? a.o.rz : OBJETOS[a.o.tipo].rz, n = a.o.arma ? I.armas[a.o.tipo].nombre : OBJETOS[a.o.tipo].nombre + (a.o.n > 1 ? ` x${a.o.n}` : ''), lleno = yoD.iv.every(Boolean) && !yoD.iv.some((q) => q && q[0] === a.o.tipo); rot(ctx, `${tx}${lleno ? 'CAMBIAR por' : 'COGER'} ${n}`, W / 2, y, 15, RAREZAS[rz].color); if (lleno && yoD.mn < 0) rot(ctx, 'Inventario lleno: saca antes lo que quieras dejar', W / 2, y + 17, 11, '#ff8080'); else if (!a.o.arma) rot(ctx, OBJETOS[a.o.tipo].desc, W / 2, y + 17, 11, '#ffffff', 0.9); } }
    if (f.tj < 13 && !B.mapaGrande) (enPC() ? ['Clic para apuntar con el ratón · E coger o abrir', '1-4 objetos · Q espada · G soltar · M mapa'] : ['Busca cofres y armas · toca un objeto para sacarlo', 'mantenlo pulsado para soltarlo']).forEach((l, i) => rot(ctx, l, W / 2, H * 0.31 + i * 17, 13, '#ffd23f', 0.75 + Math.sin(t * 5) * 0.25));
  }
  if (yoD && yoD.m && !mirando) { ctx.fillStyle = 'rgba(40,0,0,0.4)'; ctx.fillRect(0, 0, W, H); if (yoD.mt > 0) rot(ctx, `Reapareces en ${Math.ceil(yoD.mt)}…`, W / 2, Math.max(H * 0.2, 96), base * 0.06); else if (yoD.mt < 0) rot(ctx, '💎 La piedra te está devolviendo a la vida…', W / 2, H * 0.24, base * 0.055, '#5dffb0'); }
  if (vivo && fuera) rot(ctx, `🌀 ¡FUERA DE LA ZONA! Corre ${Math.ceil(lej / 40)} m ${flecha(z, yo, B.mira.giro)}`, W / 2, H * 0.3, base * 0.05, '#d9b8ff', 0.8 + Math.sin(t * 8) * 0.2);
  // deslumbrado (por encima de todo)
  if (vivo && yoD.ci) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, yoD.ci / 1.1)})`; ctx.fillRect(0, 0, W, H); }
  mapa(ctx, vista, f, yoD, yo, W, H, t); vivosArriba(ctx, vista, f, yoD, W, t);
  C3.avisosYBajas(ctx, vista, W, H, dt, false, 74);
  if (f.f === 'fin') { ctx.fillStyle = 'rgba(10,10,30,0.55)'; ctx.fillRect(0, H * 0.62, W, H * 0.24); const g = f.gana, mia = yoD && g === yoD.eq, eq = I.equipos.find((q) => q.id === g); rot(ctx, g === null || g === undefined ? '¡EMPATE!' : mia ? '👑 ¡VICTORIA!' : `👑 ${eq ? `¡GANAN LOS ${eq.nombre.toUpperCase()}!` : `¡Gana ${nombreDe(vista, g)}!`}`, W / 2, H * 0.72, base * 0.1, g ? B.color(g) : '#ffffff'); if (mia) rot(ctx, I.nEq ? 'Habéis quedado los últimos en pie' : 'El último en pie', W / 2, H * 0.81, base * 0.045, '#ffffff', I.survival ? 1 : 0); }
}
// flecha hacia un punto según hacia dónde miro
function flecha(p, yo, giro) { let a = Math.atan2(p.y - yo.y, p.x - yo.x) - giro; while (a > Math.PI) a -= 6.283; while (a < -Math.PI) a += 6.283; return Math.abs(a) < 0.5 ? '⬆' : Math.abs(a) > 2.6 ? '⬇' : a > 0 ? '➡' : '⬅'; }

// Quién queda: una carita por jugador, con sus kills (los eliminados, tachados)
function vivosArriba(ctx, vista, f, yoD, W, t) {
  const B = vista.ban, I = vista.init, eqs = I.nEq ? I.equipos.map((e) => e.id) : null, l = [...f.j].sort((a, b) => (eqs ? eqs.indexOf(a.eq) - eqs.indexOf(b.eq) : 0) || b.k - a.k), n = l.length, r = Math.max(8, Math.min(12, (W * 0.42) / n / 2.5)), an = n * r * 2.35, rc = B.centro && B.centro.getBoundingClientRect(), x0 = (rc && rc.width ? rc.left + rc.width / 2 : W / 2) - an / 2 + r, y = (rc && rc.width ? rc.bottom : 58) + r + 4;
  l.forEach((q, i) => { const x = x0 + i * r * 2.35, info = vista.jugadoresSala.get(q.id) || {}, fo = !info.bot && fotoCara(info.quien); ctx.save(); ctx.globalAlpha = q.m && I.survival ? 0.42 : 1; ctx.fillStyle = B.color(q.eq); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = q.id === vista.miId ? '#ffffff' : '#1b1b2f'; ctx.lineWidth = 2; ctx.stroke(); if (fo) { ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, 7); ctx.clip(); ctx.drawImage(fo, x - r, y - r, r * 2, r * 2); } else { ctx.fillStyle = '#1b1b2f'; ctx.font = `bold ${r}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(info.bot ? '🤖' : (info.nombre || '?')[0].toUpperCase(), x, y + 0.5); } ctx.restore();
    if (q.m && I.survival) { ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - r * 0.7, y - r * 0.7); ctx.lineTo(x + r * 0.7, y + r * 0.7); ctx.moveTo(x + r * 0.7, y - r * 0.7); ctx.lineTo(x - r * 0.7, y + r * 0.7); ctx.stroke(); } if (q.k) M.rotulo(ctx, String(q.k), x, y + r + 6, 9, '#ffd23f'); }); void t; void yoD;
}

// ------------------------------------------------------------
//  EL MAPA: se pinta una vez y luego solo se mueve
// ------------------------------------------------------------
function pintarPlanta(map) {
  const n = 1100, k = n / map.ancho, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'); c.fillStyle = { ciudad: '#8c9099', muralla: '#86a862', laberinto: '#c9bca2', montana: '#7fae58' }[map.id]; c.fillRect(0, 0, n, n);
  if (map.terreno) { const p = 8; for (let y = 0; y < n; y += p) for (let x = 0; x < n; x += p) { const h = alturaTerreno(map, (x + p / 2) / k, (y + p / 2) / k), h2 = alturaTerreno(map, (x + p * 2.5) / k, (y + p * 2.5) / k), l = Math.max(-1, Math.min(1, (h - h2) / 60)), v = Math.min(1, h / 520), b = v < 0.55 ? [120 + v * 90, 168 - v * 20, 88 + v * 60] : [170 + (v - 0.55) * 180, 158 + (v - 0.55) * 210, 120 + (v - 0.55) * 300]; c.fillStyle = `rgb(${b.map((q) => Math.max(0, Math.min(255, q * (1 + l * 0.22)))).join(',')})`; c.fillRect(x, y, p, p); } }
  c.scale(k, k); if (map.calles) { c.fillStyle = '#5b5f6a'; for (const q of map.calles) { c.fillRect(q - 82, 0, 164, map.alto); c.fillRect(0, q - 82, map.ancho, 164); } }
  if (map.id === 'muralla') { c.fillStyle = '#cfc3a8'; c.fillRect(1080, 1080, map.ancho - 2160, map.alto - 2160); } c.fillStyle = '#4aa3c4'; for (const r of map.agua) { if (map.terreno) { c.beginPath(); c.ellipse(r.x, r.y, r.w * 0.72, r.h * 0.72, 0, 0, 7); c.fill(); } else c.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); }
  const rect = (r, col) => { c.fillStyle = col; c.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); };
  for (const r of map.casas) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(r.x - r.w / 2 + 14, r.y - r.h / 2 + 14, r.w, r.h); rect(r, '#e9d9bd'); }
  for (const r of map.cajas) { const z0 = (r.z0 || 0); if (['cs', 'ca', 'ct', 'losaP', 'cp', 'cimiento', 'losaT', 'capitel', 'marquesina', 'pretilP', 'almenas', 'poste', 'gradaE'].includes(r.t)) continue; if (r.t === 'arbol') { c.fillStyle = '#3f7d45'; c.beginPath(); c.arc(r.x, r.y, 34, 0, 7); c.fill(); continue; } if (r.t === 'grada') { rect(r, ['#d9cfe6', '#e9e0f4', '#ffffff'][r.v || 0]); continue; } if (['cm', 'cv', 'cd', 'cr'].includes(r.t)) { if (z0 && !map.terreno) continue; rect(r, r.t === 'cm' ? '#7a5a45' : r.t === 'cr' ? '#c79a6a' : '#c9b08c'); continue; } if (z0 > 150 && !map.terreno) continue; rect(r, { setoB: r.z1 > 100 ? '#3f8a4a' : '#7fb85a', muralla: '#8d8577', arco: '#8d8577', torreM: '#a59a86', roca: '#8b8f96', puenteM: '#b98c5e', coche: '#5a6273' }[r.t] || '#7b7f8c'); }
  return cv;
}

function mapa(ctx, vista, f, yoD, yo, W, H, t) {
  const B = vista.ban, I = vista.init, map = I.mapa, grande = B.mapaGrande, lado = grande ? Math.min(W * 0.92, H * 0.92) : Math.min(150, W * 0.19, H * 0.37), x0 = grande ? (W - lado) / 2 : 10, y0 = grande ? (H - lado) / 2 : 34, sigo = B.mirandoA && yoD && yoD.m ? f.mapa.get(B.mirandoA) : yo, cx = grande || !sigo ? map.ancho / 2 : sigo.x, cy = grande || !sigo ? map.alto / 2 : sigo.y, k = grande ? lado / map.ancho : lado / 2100;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x0, y0, lado, lado, grande ? 10 : 14); ctx.fillStyle = 'rgba(25,28,40,0.95)'; ctx.fill(); ctx.clip(); ctx.globalAlpha = grande ? 1 : 0.92; ctx.translate(x0 + lado / 2, y0 + lado / 2); ctx.scale(k, k); ctx.translate(-cx, -cy); ctx.drawImage(B.planta, 0, 0, map.ancho, map.alto); const px = 1 / k, g = px * (grande ? 1.25 : 1);      // px: un punto de la pantalla
  // zona: lo de fuera, morado; el próximo círculo, blanco
  const z = B.zona; if (z) { ctx.fillStyle = 'rgba(120,60,230,0.36)'; ctx.beginPath(); ctx.rect(-4000, -4000, map.ancho + 8000, map.alto + 8000); ctx.arc(z.x, z.y, Math.max(1, z.r), 0, 6.2832, true); ctx.fill('evenodd'); ctx.strokeStyle = '#b98cff'; ctx.lineWidth = 2 * g; ctx.beginPath(); ctx.arc(z.x, z.y, Math.max(1, z.r), 0, 7); ctx.stroke(); if (z.sig) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5 * g; ctx.setLineDash([5 * g, 3 * g]); ctx.beginPath(); ctx.arc(z.sig.x, z.sig.y, Math.max(4 * g, z.sig.r), 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
  const punto = (x, y, col, r, borde = '#1b1b2f') => { ctx.fillStyle = col; ctx.strokeStyle = borde; ctx.lineWidth = 1.4 * g; ctx.beginPath(); ctx.arc(x, y, r * g, 0, 7); ctx.fill(); ctx.stroke(); }, icono = (tx, x, y, s) => { ctx.font = `${s * g}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.fillText(tx, x, y); };
  // cofres cerrados (los dorados se ven siempre; los normales, solo los de cerca)
  I.cofres.forEach((c, i) => { if (f.cf[i] === '1') return; if (c.c === 1) punto(c.x, c.y, '#ffc23f', 3.6); else if (sigo && Math.hypot(c.x - sigo.x, c.y - sigo.y) < 900) punto(c.x, c.y, '#b9763a', 2.6); });
  for (const q of f.cx) if (q[4] === 2 && !q[5]) icono('📦', q[1], q[2], 13); if (f.ca) { icono('🪂', f.ca[1], f.ca[2], 15); ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 1.5 * g; ctx.beginPath(); ctx.arc(f.ca[1], f.ca[2], (6 + (t * 14) % 14) * g, 0, 7); ctx.stroke(); }
  if (grande) { ctx.lineJoin = 'round'; for (const l of map.lugares) { ctx.font = `bold ${11.5 * px}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(20,20,40,0.85)'; ctx.lineWidth = 3 * px; ctx.strokeText(l.n, l.x, l.y); ctx.fillStyle = '#ffffff'; ctx.fillText(l.n, l.x, l.y); } }
  // disparos que se oyen (rojo), compañeros, y a todos si llevas el dron o ya estás fuera
  B.disparos = B.disparos.filter((q) => t - q.t < 1.4); for (const q of B.disparos) { ctx.globalAlpha = 1 - (t - q.t) / 1.4; ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 1.8 * g; ctx.beginPath(); ctx.arc(q.x, q.y, (4 + (t - q.t) * 8) * g, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1;
  const todo = !yoD || (yoD.m && I.survival) || yoD.pw.includes('radar'); for (const q of f.j) { if (q.id === vista.miId) continue; const amigo = yoD && I.nEq && q.eq === yoD.eq; if (q.m) { if (amigo && q.tr) icono('💀', q.x, q.y, 12); continue; } if (amigo || todo) punto(q.x, q.y, B.color(q.eq), 4.4, amigo ? '#ffffff' : '#1b1b2f'); }
  if (yo && yoD && !yoD.m) { const a = B.mira.giro; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 1.4 * g; const q = 8.5 * g; ctx.beginPath(); ctx.moveTo(yo.x + Math.cos(a) * q, yo.y + Math.sin(a) * q); ctx.lineTo(yo.x + Math.cos(a + 2.5) * q * 0.75, yo.y + Math.sin(a + 2.5) * q * 0.75); ctx.lineTo(yo.x + Math.cos(a - 2.5) * q * 0.75, yo.y + Math.sin(a - 2.5) * q * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x0, y0, lado, lado, grande ? 10 : 14); ctx.stroke();
  // cuánto falta para que se cierre la zona
  if (z && !grande) { const s = Math.ceil(z.quedan), tx = z.sig ? (z.cierra ? `🌀 Se cierra: ${s} s` : `⭕ Zona en ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`) : '🌀 Final'; M.rotulo(ctx, tx, x0 + lado / 2, y0 + lado + 13, 12, z.cierra ? '#d9b8ff' : '#ffffff'); }
  if (!grande) B.zonaMapa = { x: 0, y: 28, w: x0 + lado + 8, h: lado + 26 }; else { ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(10, 32, 140, 38, 10); ctx.fill(); ctx.stroke(); M.rotulo(ctx, '✕ ESCONDER', 80, 51, 16); B.zonaMapa = { x: 0, y: 28, w: Math.max(160, x0 + lado), h: Math.max(48, H - 34) }; }
}

// ============================================================
//  Efectos (lo que manda el servidor)
// ============================================================
export function efecto(vista, e) {
  const B = vista.ban, f = B.foto, E = B.E, soyYo = e.id === vista.miId, yo = mio(vista), cam = E.camera.position, lejos = (x, y) => Math.min(1, 500 / Math.max(200, Math.hypot(x - cam.x * 40, y - cam.z * 40)));
  if (e.t === 'disparo' && !soyYo && yo && Math.hypot(e.x - yo.x, e.y - yo.y) < 2300) { const ult = B.disparos.find((q) => q.id === e.id); if (ult) { ult.x = e.x; ult.y = e.y; ult.t = performance.now() / 1000; } else B.disparos.push({ id: e.id, x: e.x, y: e.y, t: performance.now() / 1000 }); }
  if (e.t === 'herido' && soyYo && e.de && e.de !== e.id) { const q = f && f.mapa.get(e.de); if (q) B.dolor.push({ x: q.x, y: q.y, t: 0 }); }
  if (e.t === 'baja' && soyYo) { B.asesino = e.de; B.mapaGrande = false; }
  if (e.t === 'baja') B.R.saltos.push({ x: e.x, y: e.y, z: e.z, t: B.R.t });
  if (C3.efecto(vista, e)) return true;
  switch (e.t) {
    case 'abre': { B.R.saltos.push({ x: e.x, y: e.y, z: e.z, t: B.R.t }); const c = B.R.cofres.get(e.c), v = lejos(e.x, e.y); if (c) { c.abierto = true; } if (!c || c.c !== 3) R3.chispazo(vista, e.x, e.y, e.z + 14, c && c.c === 1 ? 0xffd23f : c && c.c === 2 ? 0x7ae7ff : 0xffe9a8, c && c.c ? 22 : 12); sonido.toc(v); sonido.caja(v); return true; }
    case 'coge': if (soyYo) { sonido.clic?.(); sonido.toc(0.5); const n = e.q === 'mun' ? '📦 Munición' : vista.init.armas[e.q] ? `${vista.init.armas[e.q].nombre} · ${RAREZAS[e.rz].nombre}` : `${OBJETOS[e.q].icono} ${OBJETOS[e.q].nombre}`; aviso(vista, `+ ${n}`, e.q === 'mun' ? '#ffffff' : RAREZAS[e.rz].color, 1.4); } return true;
    case 'lleno': if (soyYo) { aviso(vista, 'Inventario lleno: saca lo que quieras cambiar y vuelve a coger', '#ff8080', 2); sonido.toc(0.6); } return true;
    case 'cambia': if (soyYo) sonido.clic?.(); return true;
    case 'cura': sonido.poder?.('fantasma', soyYo ? 0.35 : lejos(yo ? yo.x : 0, yo ? yo.y : 0) * 0.05); return true;
    case 'curaMal': if (soyYo) { aviso(vista, 'Te has movido demasiado: se ha cortado la cura', '#ff8080', 1.6); sonido.toc(0.6); } return true;
    case 'curado': R3.chispazo(vista, e.x, e.y, e.z + 30, e.q === 'pocima' ? 0x4aa3ff : 0x80ed99, 14); if (soyYo) { aviso(vista, `${OBJETOS[e.q].icono} ¡Listo!`, '#80ed99', 1.2); sonido.destello?.(0.8); } return true;
    case 'sinFalta': if (soyYo) aviso(vista, OBJETOS[e.q].escudo ? 'Ya tienes el escudo al máximo' : 'Ya tienes toda la vida', '#ffffff', 1.4); return true;
    case 'lejos': if (soyYo) { aviso(vista, 'Demasiado lejos para el gancho', '#ff8080', 1); sonido.toc(0.5); } return true;
    case 'lanza': if (soyYo) M.lanzamiento(E); sonido.fiu(soyYo ? 0.8 : lejos(e.x, e.y) * 0.5); return true;
    case 'bota': sonido.toc(lejos(e.x, e.y) * 0.6); return true;
    case 'pone': if (soyYo) aviso(vista, `${OBJETOS[e.q].icono} ${OBJETOS[e.q].nombre} puesto`, '#ffffff', 1.4); sonido.clac?.(lejos(e.x, e.y) * 0.7); return true;
    case 'revienta': { const v = lejos(e.x, e.y); if (e.q === 'humo') { sonido.fiu(v); for (let k = 0; k < 6; k++) R3.soplo(vista, new THREE.Vector3(M.m(e.x), M.m(e.z) + 0.5, M.m(e.y)), 0xdfe3e8, 2, 0.9); } else if (e.q === 'molotov') { sonido.plof(v); sonido.pum(v); R3.chispazo(vista, e.x, e.y, e.z, 0xffa62b, 18); } else if (e.q === 'hielo') { sonido.hielo?.(); R3.chispazo(vista, e.x, e.y, e.z, 0x9fe8ff, 26, 0.5); } else { sonido.pum(v); sonido.destello?.(v); R3.fx(vista, [Object.assign(new THREE.PointLight(0xffffff, 60, 14), {})].map((l) => { l.position.set(M.m(e.x), M.m(e.z) + 0.6, M.m(e.y)); return l; }), 0.3, () => {}, true); R3.chispazo(vista, e.x, e.y, e.z, 0xffffff, 20, 0.6); } return true; }
    case 'explota': { R3.explosion(vista, e); const d = Math.hypot(e.x - cam.x * 40, e.y - cam.z * 40); if (d < 900) { B.sacude = Math.max(B.sacude, 1 - d / 900); if (d < 400) vibrar(120); } return true; }
    case 'cepo': sonido.clac?.(lejos(e.x, e.y)); sonido.tajo(lejos(e.x, e.y) * 0.6); if (soyYo) vibrar(160); return true;
    case 'muelle': { const g = B.R.trampas.get(e.n); if (g) g.userData.bota = 0.5; sonido.boing(soyYo ? 1 : lejos(e.x, e.y) * 0.7); return true; }
    case 'usa': if (e.q === 'burbuja') { sonido.portal?.(lejos(e.x, e.y)); if (soyYo) aviso(vista, '🫧 Las balas no entran ni salen', '#7ae7ff', 1.8); } else if (e.q === 'capa') { sonido.poder?.('fantasma', lejos(e.x, e.y)); R3.chispazo(vista, e.x, e.y, e.z + 20, 0x9b7bff, 16); if (soyYo) aviso(vista, '👻 Eres invisible: si atacas te descubres', '#c9b8ff', 2); } else if (e.q === 'botas') { sonido.boing(lejos(e.x, e.y)); if (soyYo) aviso(vista, '🦘 ¡A saltar!', '#ffa62b', 1.6); } else { sonido.pitido?.(); if (soyYo) aviso(vista, '📡 Ves a todos los rivales', '#4cc9f0', 1.8); } return true;
    case 'gancho': sonido.cuerda(soyYo ? 1 : lejos(e.x, e.y)); M.chispas(E, e.x, e.y, 0xd5dbe3, 6, M.m(e.z)); return true;
    case 'sinGas': if (soyYo) { aviso(vista, '🚀 Se ha acabado el combustible', '#ff8080', 1.8); sonido.trombon?.(); } return true;
    case 'lluvia': R3.avisoLluvia(vista, e); sonido.alarma?.(); if (yo && !yo.m && Math.hypot(e.x - yo.x, e.y - yo.y) < e.r + 120) aviso(vista, '☄️ ¡METEORITOS! ¡Sal del círculo rojo!', '#ff5a2b', 2.6); else aviso(vista, `☄️ Lluvia de meteoritos de ${nombreDe(vista, e.id)}`, '#ffa62b', 2); return true;
    case 'meteoro': R3.meteoro(vista, e); return true;
    case 'hechizo': { const g = B.modelos.get(e.id), a = soyYo ? new THREE.Vector3(0.2, -0.15, -0.8).applyMatrix4(E.camera.matrixWorld) : g ? g.position.clone().add(new THREE.Vector3(0, 1.3, 0)) : null, b = new THREE.Vector3(M.m(e.x), M.m(e.z), M.m(e.y)); if (a) R3.rayoMagico(vista, a, b); sonido.zap?.(); if (e.a) { R3.plumas(vista, e.x, e.y, e.z - 40); sonido.boing(0.8); if (soyYo) aviso(vista, `🐔 ¡${nombreDe(vista, e.a)} es una gallina!`, '#ffd23f', 2.2); if (e.a === vista.miId) { vibrar(200); vista.alternar?.('d', false); } } return true; }
    case 'desgallina': R3.plumas(vista, e.x, e.y, e.z); sonido.plof(lejos(e.x, e.y) * 0.7); return true;
    case 'zona': sonido.sirena?.(); aviso(vista, '🌀 ¡La zona se está cerrando! Mira el círculo blanco del mapa', '#d9b8ff', 3.2); return true;
    case 'cajaVa': sonido.pitido?.(); aviso(vista, '🪂 ¡Cae una caja del cielo con cosas muy buenas!', '#4cc9f0', 3); return true;
    case 'cajaCae': sonido.pum(lejos(e.x, e.y)); B.sacude = Math.max(B.sacude, 0.6 * lejos(e.x, e.y) ** 2); return true;
    case 'revive': R3.chispazo(vista, e.x, e.y, e.z + 20, 0x5dffb0, 30, 0.6); { const c = B.C.ultimo.get(e.id); if (c) Cuerpos.terminar(vista, c); } sonido.destello?.(1); sonido.caja(0.8); aviso(vista, soyYo ? `💎 ¡${nombreDe(vista, e.de)} te ha revivido!` : `💎 ${nombreDe(vista, e.de)} ha revivido a ${nombreDe(vista, e.id)}`, '#5dffb0', 2.6); return true;
    case 'piedra': sonido.destello?.(1); aviso(vista, soyYo ? '💎 ¡Has vuelto! Tienes media vida, la espada y un arma sencilla' : `💎 ¡${nombreDe(vista, e.id)} ha usado la piedra de resurrección y sigue vivo!`, '#5dffb0', 3.4); return true;
    case 'reaparece': if (soyYo) { const c = B.C.ultimo.get(e.id); B.C.mia = false; void c; } return true;
    case 'rellena': case 'coloca': return true;
    case 'fin': sonido.gol?.(); return true;
    default: return false;
  }
}

// ============================================================
//  Barra de arriba y botones
// ============================================================
export function hud(vista) {
  const f = vista.ban.foto, I = vista.init; if (!f) return ''; const B = vista.ban, yo = f.mapa.get(vista.miId), vivos = f.j.filter((q) => !q.m || q.mt < 0);
  if (I.nEq) return I.equipos.map((e) => { const l = f.j.filter((q) => q.eq === e.id); return `<span style="color:${e.color}">${I.survival ? `👤${l.filter((q) => !q.m).length}` : ''} ☠${l.reduce((a, q) => a + q.k, 0)}</span>`; }).join('<span class="guion">·</span>') + (I.survival ? '' : `<span class="meta">a ${I.kills}</span>`); void B;
  if (I.survival) return `<span style="color:#ffffff">👤 ${vivos.length} ${vivos.length === 1 ? 'vivo' : 'vivos'}</span><span class="guion">·</span><span style="color:#ffd23f">☠ ${yo ? yo.k : 0}</span>`;
  const l = [...f.j].sort((a, b) => b.k - a.k)[0]; return `<span style="color:#ffd23f">☠ ${yo ? yo.k : 0}</span>${l && l.id !== vista.miId ? `<span class="guion">·</span><span style="color:${B.color(l.eq)}">👑 ${esc(nombreDe(vista, l.id))} ${l.k}</span>` : ''}<span class="meta">a ${I.kills}</span>`;
}

export function estadoBotones(vista) {
  const B = vista.ban, yo = mio(vista), f = B.foto; if (!yo) return null; const A = vista.init.armas[yo.ar], o = OBJETOS[yo.ar], ap = !!(vista.entrada.b && vista.entrada.b.d), p = vista.pred || yo;
  // qué tengo delante (la misma cuenta que hace el servidor)
  let a = null; if (!yo.m && !yo.ga && !yo.hi) { const cs = []; for (const q of B.R.cofres.values()) if (!q.abierto && Math.abs(q.x - p.x) < 110 && Math.abs(q.y - p.y) < 110 && !(q.c === 3 && q.eq === yo.eq)) cs.push(q); const su = f.bo.filter((q) => q[4] !== 'mun' && Math.abs(q[1] - p.x) < 90 && Math.abs(q[2] - p.y) < 90).map((q) => ({ id: q[0], x: q[1], y: q[2], z: q[3], tipo: q[4], arma: q[5] >= 0, rz: q[5], n: q[6] })), ca = vista.init.nEq && yo.iv.some((q) => q && q[0] === 'piedra') ? f.j.filter((q) => q.m && q.tr && q.eq === yo.eq) : []; a = alcance(p, B.mira.giro, cs, su, ca); } B.alcance = a;
  let fuego; if (yo.ga) fuego = { texto: 'CLOC', apagado: true }; else if (o) fuego = { texto: o.g === 'granada' ? (B.cargaG > 0 ? '¡SUELTA!' : 'LANZAR') : o.g === 'trampa' ? 'PONER' : yo.cu ? 'CURANDO' : o.uso, resaltado: !yo.cu }; else if (!A) fuego = { texto: 'CORTAR', recarga: yo.cc, resaltado: !yo.cc }; else fuego = { texto: yo.rc ? 'RECARGA…' : A.tensa ? (B.tension > 0 ? '¡SUELTA!' : 'TENSAR') : 'DISPARAR', recarga: yo.rc, apagado: yo.mu[0] === 0 && !yo.mu[1], resaltado: !yo.rc && !!B.sobreRival };
  const cargador = A ? (A.cargador <= 1 ? A.cargador : Math.round(A.cargador * RAREZAS[yo.rz].cargador)) : 0;
  return { a: fuego, a2: { ...fuego, texto: A ? (A.tensa ? '🏹' : 'FUEGO') : o ? o.icono : '⚔️' }, b: { texto: yo.jt ? 'SALTAR 🚀' : 'SALTAR' }, c: { texto: !a ? 'COGER' : a.k === 'cofre' ? 'ABRIR' : a.k === 'caido' ? 'REVIVIR' : yo.iv.every(Boolean) && !yo.iv.some((q) => q && q[0] === a.o.tipo) ? 'CAMBIAR' : 'COGER', oculto: !a, resaltado: true }, d: { texto: ap ? 'QUITAR MIRA' : '🎯 APUNTAR', oculto: !A }, e: { texto: `RECARGAR ${yo.mu[0]}`, oculto: !A, apagado: yo.mu[0] >= cargador || !yo.mu[1], resaltado: !!A && !yo.rc && yo.mu[0] <= cargador * 0.2 && yo.mu[1] > 0 && cargador > 1 } };
}
void T_LEVANTAR;
