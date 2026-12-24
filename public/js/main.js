// ============================================================
//  main.js — El "director" del lado del móvil
// ------------------------------------------------------------
//  - Se conecta al servidor con Socket.IO
//  - Cambia de pantalla según la fase de la sala:
//      inicio -> vestíbulo -> partida -> resultados -> vestíbulo...
//  - Envía los mandos al servidor y le pasa a juego.js lo que llega
//  - Se reconecta solo si se corta la conexión
// ============================================================

import { Vestibulo } from './vestibulo.js';
import { VistaJuego } from './juego.js';
import { Controles } from './controles.js';
import { AnimPersonaje, dibujarPersonaje, retrato } from './personaje.js';
import { desbloquearAudio, sonido, musica } from './audio.js';
import { Fiesta } from './fiesta.js';
import { Podio } from './podio.js';
import { hayMunecos, figura, retrato3d } from './munecos.js';
import { EMOTES, EMOTES_DEFECTO, emoteInfo } from './emotes.js';
import { desempaquetar } from './desempaquetar.js';
import { PantallaTorneo, botonMirar } from './torneo.js';
import { prepararEditor, abrirEditorMandos } from './mandos.js';
import { menuPartida } from './graficos.js';
import { tutorial, verTutorial, cerrarTutorial, esperandoTutorial } from './tutorial.js';

const $ = (id) => document.getElementById(id);
const socket = io({ auth: { comprimido: 1 } });   // "io" viene de /socket.io/socket.io.js

// ---------- estado de este móvil ----------
const app = {
  miId: null,
  sesion: cargarSesion(),   // {codigo, nombre, ficha} para reconectar
  sala: null,
  toast,
};

const vestibulo = new Vestibulo(socket, app);
const podioResultados = new Podio($('r-podio'));
const podioNoche = new Podio($('cn-podio'));
const fiesta = new Fiesta(socket, app, (sala, id) => jugadorParaDibujo(sala, id));
const torneo = new PantallaTorneo(socket, app, (sala, id) => jugadorParaDibujo(sala, id));
const vista = new VistaJuego($('lienzo'));
const controles = new Controles($('controles'), enviarEntrada);
vista.entrada = controles.estado;   // la predicción lee los mandos directamente
vista.enviarAccion = (datos) => { if (!vista.espectador) socket.emit('accion', datos); };
vista.enviarEntradaAhora = () => enviarEntrada();   // los modos 3D mandan al momento hacia dónde miras
vista.pulsar = (id, v) => controles.pulsar(id, v);           // el ratón dispara y apunta
vista.alternar = (id, v) => controles.alternar(id, v);
vista.controles = controles;
prepararEditor(Controles);
window.vista = vista;               // para curiosear desde la consola (F12): escribe vista
window.__s = socket;                // (y el socket, para las pruebas automáticas)

// ============================================================
//  Pantallas
// ============================================================
let pantallaActual = 'inicio';
function mostrar(nombre) {
  if (pantallaActual === nombre) return;
  document.querySelectorAll('.pantalla').forEach((p) => p.classList.remove('activa'));
  $('pantalla-' + nombre).classList.add('activa');
  pantallaActual = nombre;
  if (nombre !== 'juego') cerrarEmotes();
  if (nombre === 'vestibulo') vestibulo.mostrar(); else vestibulo.ocultar();
  if (typeof revisarGiroVestibulo === 'function') setTimeout(revisarGiroVestibulo, 0);
  if (nombre === 'juego') { controles.activar(); vista.ajustarTamano(); pedirPantallaDespierta(); }
  else { controles.desactivar(); vista.parar(); }
  if (nombre !== 'resultados') podioResultados.parar();
  ponerMusica();
}

// ---------- música: un tema para cada pantalla / modo ----------
function ponerMusica() {
  if (pantallaActual === 'juego') musica.tocar(app.sala ? app.sala.modo : 'pruebas');
  else if (pantallaActual === 'resultados') musica.tocar('resultados');
  else if (pantallaActual === 'vestibulo') musica.tocar('vestibulo');
  else musica.tocar(null);
}
function pintarBotonMusica() {
  const on = musica.activa();
  $('v-musica').textContent = on ? '♪ Música' : '♪ Sin música';
}
for (const id of ['v-musica']) {
  $(id).addEventListener('click', () => { desbloquearAudio(); musica.alternar(); pintarBotonMusica(); });
}
pintarBotonMusica();
window.addEventListener('pointerdown', () => { desbloquearAudio(); musica.reintentar(); }, { once: true });

function toast(texto, ms = 2500) {
  const t = $('toast');
  t.textContent = texto;
  t.classList.remove('oculto');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add('oculto'), ms);
}

// ============================================================
//  Sesión guardada (para volver a entrar si recargas la página)
// ============================================================
// Usamos sessionStorage (es de cada pestaña y sobrevive a recargar la página).
// Si usáramos localStorage, todas las pestañas del mismo navegador compartirían
// la sesión y al probar con varias pestañas se "robarían" el jugador unas a otras.
function cargarSesion() {
  try { return JSON.parse(sessionStorage.getItem('fiesta-sesion')) || null; } catch { return null; }
}
function guardarSesion(s) {
  app.sesion = s;
  try {
    if (s) sessionStorage.setItem('fiesta-sesion', JSON.stringify(s));
    else sessionStorage.removeItem('fiesta-sesion');
  } catch { /* modo incógnito: da igual */ }
}

// ============================================================
//  Pantalla de inicio
// ============================================================
const params = new URLSearchParams(location.search);
$('i-nombre').value = (app.sesion && app.sesion.nombre) || localStorage.getItem('fiesta-nombre') || '';
$('i-codigo').value = params.get('sala') || '';

function leerNombre() {
  const n = $('i-nombre').value.trim();
  if (!n) { $('i-error').textContent = 'Escribe tu nombre primero'; return null; }
  try { localStorage.setItem('fiesta-nombre', n); } catch { /* nada */ }
  return n;
}

function alEntrar(r, nombre) {
  if (!r || !r.ok) {
    $('i-error').textContent = (r && r.error) || 'No se pudo conectar';
    return false;
  }
  $('i-error').textContent = '';
  app.miId = r.id;
  guardarSesion({ codigo: r.codigo, nombre, ficha: r.ficha });
  history.replaceState(null, '', '?sala=' + r.codigo); // así el enlace sirve para invitar
  return true;
}

$('i-crear').addEventListener('click', () => {
  desbloquearAudio();
  const nombre = leerNombre();
  if (!nombre) return;
  socket.emit('crearSala', { nombre }, (r) => alEntrar(r, nombre));
});

$('i-unirse').addEventListener('click', () => {
  desbloquearAudio();
  const nombre = leerNombre();
  const codigo = $('i-codigo').value.trim().toUpperCase();
  if (!nombre) return;
  if (codigo.length !== 4) { $('i-error').textContent = 'El código tiene 4 letras'; return; }
  const ficha = app.sesion && app.sesion.codigo === codigo ? app.sesion.ficha : undefined;
  socket.emit('unirse', { nombre, codigo, ficha }, (r) => alEntrar(r, nombre));
});
$('i-codigo').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('i-unirse').click(); });

// Logo animado de la portada: un personaje saludando
(function logo() {
  const c = $('inicio-logo');
  const ctx = c.getContext('2d');
  const anims = [new AnimPersonaje(), new AnimPersonaje(), new AnimPersonaje()];
  const cols = ['#ff5a5f', '#3ec1ff', '#ffd23f'];
  const sombreros = ['fiesta', 'corona', 'copa'];
  const trajes = ['pirata', null, 'astronauta'];
  let ultimo = performance.now();
  function frame(t) {
    requestAnimationFrame(frame);
    if (pantallaActual !== 'inicio' || !c.offsetParent) return;
    const dt = Math.min(0.05, (t - ultimo) / 1000); ultimo = t;
    ctx.clearRect(0, 0, c.width, c.height);
    anims.forEach((a, i) => {
      const z = Math.max(0, Math.sin(t / 300 + i * 1.3)) * 30;
      a.actualizar(dt, { z, expr: i === 1 ? 'celebra' : 'feliz' });
      ctx.save();
      ctx.translate(70 + i * 90, 190);
      const d = { color: cols[i], sombrero: sombreros[i], anim: a, z, expr: i === 1 ? 'celebra' : 'feliz', escala: 0.95 };
      if (!figura(ctx, { ...d, clave: 'portada' + i, traje: trajes[i], sombrero: trajes[i] ? null : d.sombrero, z: i === 1 ? 0 : z, escala: 1.04 })) dibujarPersonaje(ctx, d);
      ctx.restore();
    });
  }
  requestAnimationFrame(frame);
})();

// ============================================================
//  Vestíbulo: botones de la cabecera
// ============================================================
$('v-salir').addEventListener('click', () => {
  if (!confirm('¿Salir de la sala?')) return;
  socket.emit('salir');
  guardarSesion(null);
  app.miId = null;
  history.replaceState(null, '', '/');
  mostrar('inicio');
});

$('v-invitar').addEventListener('click', async () => {
  const url = `${location.origin}/?sala=${app.sala.codigo}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Fiesta de Cuerpos', text: `¡Únete a mi sala ${app.sala.codigo}!`, url });
    else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); }
  } catch { toast(`Código: ${app.sala.codigo}`); }
});

// En iPhone no existe la pantalla completa para páginas web: la única forma es
// instalar el juego como app ("Añadir a pantalla de inicio"). Allí el botón
// explica cómo hacerlo, y si ya está instalado lo escondemos.
const esIOS = /iPhone|iPod/.test(navigator.userAgent) ||
  (/iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !document.documentElement.requestFullscreen);
const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const sinPantallaCompleta = !document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen;
function avisoIOS() { $('capa-ios').classList.remove('oculto'); }
$('ios-cerrar').addEventListener('click', () => $('capa-ios').classList.add('oculto'));
$('v-completa').addEventListener('click', () => {
  desbloquearAudio();
  if (esIOS) avisoIOS(); else pantallaCompleta();
});
if (instalada || (sinPantallaCompleta && !esIOS)) { $('v-completa').classList.add('oculto'); $('v-btn-completa').classList.add('oculto'); }
$('v-btn-completa').addEventListener('click', () => { desbloquearAudio(); if (esIOS) avisoIOS(); else pantallaCompleta(); });

// Vestíbulo en el móvil: mejor en horizontal y a pantalla completa
const esTactil = matchMedia('(pointer: coarse)').matches;
let seguirVertical = false;
function revisarGiroVestibulo() {
  const ver = pantallaActual === 'vestibulo' && esTactil && !seguirVertical && matchMedia('(orientation: portrait)').matches;
  $('capa-girar-v').classList.toggle('oculto', !ver);
}
window.addEventListener('resize', revisarGiroVestibulo);
$('gv-completa').addEventListener('click', () => { desbloquearAudio(); if (esIOS) avisoIOS(); else pantallaCompleta(); });
$('gv-seguir').addEventListener('click', () => { seguirVertical = true; revisarGiroVestibulo(); });
// el primer toque en el vestíbulo pone la pantalla completa (en Android; en iPhone no se puede)
$('pantalla-vestibulo').addEventListener('pointerdown', (e) => {
  if (!esTactil || esIOS || instalada || estaEnPantallaCompleta() || e.target.closest('#gv-seguir')) return;
  pantallaCompleta();
});
// La primera vez que se abre en el navegador de un iPhone, lo explicamos solos
if (esIOS && !instalada) {
  let visto = false; try { visto = localStorage.getItem('fiesta-aviso-ios') === '1'; localStorage.setItem('fiesta-aviso-ios', '1'); } catch { /* sin almacenamiento */ }
  if (!visto) setTimeout(avisoIOS, 800);
}
// Tocar el aviso de "gira el móvil" intenta ponerlo en horizontal (en Android funciona)
$('capa-girar').addEventListener('click', () => { desbloquearAudio(); pantallaCompleta(); });

// ============================================================
//  Resultados
// ============================================================
$('r-volver').addEventListener('click', () => {
  if (app.sala && app.sala.campeonato && !app.sala.campeonato.campeones && !confirm('¿Abandonar el campeonato?')) return;
  socket.emit('admin:vestibulo');
});
$('r-siguiente').addEventListener('click', () => {
  socket.emit('admin:siguiente', {}, (r) => { if (r && !r.ok) toast(r.error); });
});

function pintarResultados(sala) {
  const res = sala.resultados || { premios: [] };
  $('r-titulo').textContent = res.titulo && res.titulo !== 'Zona de pruebas' ? res.titulo : '';
  $('r-titulo').style.color = res.ganador === 'rojo' ? '#ff4d6d' : res.ganador === 'azul' ? '#4cc9f0' : 'white';
  const caja = $('r-premios');
  if (!res.premios.length) {
    caja.innerHTML = '<p class="ayuda">Nadie ha hecho nada digno de premio… ¡vaya partida!</p>';
  } else {
    caja.innerHTML = res.premios.map((p, i) => `
      <div class="premio${p.anti ? ' anti' : ''}" style="animation-delay:${i * 0.25}s">
        <b>${p.titulo}</b>
        <canvas></canvas>
        <div class="quien"></div>
        <div class="desc">${p.desc}</div>
      </div>`).join('');
    caja.querySelectorAll('.premio').forEach((el, i) => {
      const p = res.premios[i];
      const j = sala.jugadores.find((x) => x.id === p.id) || { color: '#ccc' };
      el.querySelector('.quien').textContent = p.nombre;
      el.querySelector('.quien').style.color = j.color;
      if (!hayMunecos() || !retrato3d(el.querySelector('canvas'), j)) retrato(el.querySelector('canvas'), { ...j, tipo: sala.modo === 'futbol' ? j.personaje : null }, 'celebra');
    });
  }
  const admin = sala.adminId === app.miId, rr = $('r-retos'); rr.classList.toggle('oculto', !(res.retos && res.retos.length));
  if (res.retos) rr.innerHTML = '<h2>🤫 Retos secretos</h2>' + res.retos.map((q) => `<div class="${q.ok ? '' : 'no'}">${q.ok ? '✅' : '❌'} <b style="color:${sala.jugadores.find((j) => j.id === q.id)?.color || '#fff'}">${esc(q.nombre)}</b> ${esc(q.txt)}${q.ok ? ` <b style="color:#7ae582">+${q.pts}</b>` : ''}</div>`).join('');
  pintarCampeonato(sala, admin);
  pintarNave(res);
  pintarPodio(sala, res);
  pintarNocheResultados(sala, res);
  $('r-record').textContent = typeof res.record === 'number'
    ? (res.nuevoRecord ? `🏆 ¡NUEVO RÉCORD DE LA SALA: ${res.record}!` : `Récord de la sala: ${res.record}`) : '';
  $('r-volver').classList.toggle('oculto', !admin);
  $('r-espera').classList.toggle('oculto', admin);
}

// Nave con villano: puntos de cada uno en cada puesto y resumen de las rondas
function pintarNave(res) {
  const caja = $('r-nave');
  if (!res.tablaNave) { caja.classList.add('oculto'); return; }
  caja.classList.remove('oculto');
  const puestos = [['villano', 'Villano'], ['piloto', 'Piloto'], ['radar', 'Radar'], ['artillero', 'Artillero'], ['escudos', 'Escudos'], ['ingeniero', 'Ingeniero']]
    .filter(([k]) => res.tablaNave.some((t) => t.roles[k] !== undefined));
  const filas = res.tablaNave.map((t, i) => `<tr class="${i === 0 ? 'top' : ''}"><td>${i + 1}</td><td class="nombre">${esc(t.nombre)}</td>
      <td class="v">${t.total}</td>${puestos.map(([k]) => `<td>${t.roles[k] ?? '–'}</td>`).join('')}</tr>`).join('');
  const rondas = (res.rondasNave || []).map((r) => `Ronda ${r.ronda}: villano ${esc(r.villano)} → ${r.gano === 'villano' ? '<b style="color:#ff4d6d">gana el villano</b>' : '<b style="color:#7ae582">gana la tripulación</b>'} (oleada ${r.oleada})`).join('<br>');
  caja.innerHTML = `<h2>Puntos por puesto</h2>
    <div class="tabla-wrap"><table class="tabla">
      <tr><th>#</th><th>Jugador</th><th>Total</th>${puestos.map(([, n]) => `<th>${n}</th>`).join('')}</tr>${filas}
    </table></div><p class="siguiente">${rondas}</p>`;
}

// ---------- podio de la partida ----------
function jugadorParaDibujo(sala, id) {
  const j = sala.jugadores.find((x) => x.id === id);
  if (!j) return null;
  return { ...j, tipo: sala.modo === 'futbol' ? j.personaje : null };
}
function pintarPodio(sala, res) {
  const c = $('r-podio');
  if (!res.podio || !res.podio.length) { c.classList.add('oculto'); podioResultados.parar(); return; }
  c.classList.remove('oculto');
  const grupos = res.podio.map((g) => g.map((id) => jugadorParaDibujo(sala, id)).filter(Boolean));
  const pts = res.puntosNoche || {};
  podioResultados.mostrar(grupos, { etiqueta: (j) => (pts[j.id] ? `+${pts[j.id]} pts` : '') });
}

// ---------- marcador de la noche ----------
function tablaNoche(sala, limite = 99, resaltar = null) {
  const filas = (sala.noche || []).slice(0, limite).map((n, i) => {
    const j = sala.jugadores.find((x) => x.id === n.id);
    const mas = resaltar && resaltar[n.id] ? ` <small style="color:#7ae582">+${resaltar[n.id]}</small>` : '';
    return `<tr class="${i === 0 ? 'top' : ''}"><td>${i === 0 ? '👑' : i + 1}</td>
      <td class="nombre" style="color:${j ? j.color : '#999'}">${esc(n.nombre)}</td>
      <td class="v">${n.puntos}${mas}</td><td>${n.victorias}</td><td>${n.podios}</td><td>${n.premios}</td><td>${n.partidas}</td></tr>`;
  }).join('');
  return `<div class="tabla-wrap"><table class="tabla">
    <tr><th>#</th><th>Jugador</th><th>Puntos</th><th>Victorias</th><th>Podios</th><th>Premios</th><th>Partidas</th></tr>${filas}</table></div>`;
}
function pintarNocheResultados(sala, res) {
  const caja = $('r-noche');
  if (!sala.noche || !sala.noche.length) { caja.classList.add('oculto'); return; }
  caja.classList.remove('oculto');
  caja.innerHTML = `<h2>🏆 Marcador de la noche</h2>${tablaNoche(sala, 10, res.puntosNoche)}
    <p class="siguiente">1º: 5 puntos · 2º: 3 · 3º: 2 · por jugar: 1 · empate o cooperativo: 2 · +1 por cada premio</p>`;
}
function pintarNocheVestibulo(sala) {
  const admin = sala.adminId === app.miId;
  $('v-noche-partidas').textContent = sala.partidasNoche ? `(${sala.partidasNoche} ${sala.partidasNoche === 1 ? 'partida' : 'partidas'})` : '';
  if (!sala.noche || !sala.noche.length) {
    $('v-noche').innerHTML = '<p class="ayuda">Cada partida reparte puntos: 1º 5, 2º 3, 3º 2, por jugar 1, y +1 por premio. Al final, el admin corona al campeón de la noche.</p>';
    return;
  }
  $('v-noche').innerHTML = tablaNoche(sala, 10) + (admin ? `<div class="r-botones">
      <button class="btn peq" id="v-cerrar-noche">🏆 Coronar al campeón</button>
      <button class="btn peq gris" id="v-reiniciar-noche">Puntos a cero</button></div>` : '');
  $('v-cerrar-noche')?.addEventListener('click', () => socket.emit('admin:cerrarNoche', {}, (r) => { if (r && !r.ok) toast(r.error); }));
  $('v-reiniciar-noche')?.addEventListener('click', () => { if (confirm('¿Borrar los puntos de la noche?')) socket.emit('admin:nuevaNoche'); });
}

// ---------- campeón de la noche ----------
let campeonMostrado = false;
function pintarCampeon(sala) {
  const capa = $('capa-campeon');
  const cn = sala.campeonNoche;
  if (!cn) { capa.classList.add('oculto'); podioNoche.parar(); campeonMostrado = false; return; }
  const admin = sala.adminId === app.miId;
  capa.classList.remove('oculto');
  $('cn-seguir').classList.toggle('oculto', !admin);
  $('cn-nueva').classList.toggle('oculto', !admin);
  $('cn-espera').classList.toggle('oculto', admin);
  // grupos por puntos (los empatados comparten escalón)
  const grupos = [];
  for (const n of cn.tabla) {
    const ult = grupos[grupos.length - 1];
    if (ult && ult.puntos === n.puntos) ult.ids.push(n.id); else grupos.push({ puntos: n.puntos, ids: [n.id] });
  }
  const dib = grupos.slice(0, 3).map((g) => g.ids.map((id) => jugadorParaDibujo(sala, id)).filter(Boolean));
  const ganadores = grupos[0].ids.map((id) => sala.jugadores.find((j) => j.id === id)?.nombre || '?');
  $('cn-nombre').textContent = `${ganadores.join(' y ')} · ${grupos[0].puntos} puntos en ${cn.partidas} ${cn.partidas === 1 ? 'partida' : 'partidas'}`;
  $('cn-tabla').innerHTML = tablaNoche({ ...sala, noche: cn.tabla });
  if (!campeonMostrado) {
    campeonMostrado = true;
    sonido.gol(); setTimeout(() => sonido.trombon && sonido.pitido(), 600);
    musica.tocar('resultados');
  }
  podioNoche.mostrar(dib);
}
$('cn-seguir').addEventListener('click', () => socket.emit('admin:seguirNoche'));
$('cn-nueva').addEventListener('click', () => { if (confirm('¿Empezar una noche nueva? Los puntos se borran.')) socket.emit('admin:nuevaNoche'); });

// Campeonato: clasificación y siguiente partido
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function pintarCampeonato(sala, admin) {
  const c = sala.campeonato;
  const caja = $('r-campeonato');
  const sig = $('r-siguiente');
  if (!c) {
    caja.classList.add('oculto'); sig.classList.add('oculto');
    $('r-volver').textContent = 'Volver al vestíbulo'; $('r-volver').classList.remove('gris');
    return;
  }
  caja.classList.remove('oculto');
  const titulo = c.campeones ? '🏆 ¡Campeonato terminado!'
    : c.ultimo && c.ultimo.esFinal ? 'Final' : `Campeonato · jugados ${Math.min(c.jugados, c.totalLiga)} de ${c.totalLiga} partidos de liga`;
  const filas = c.tabla.map((t, i) => `<tr class="${i < 4 && !c.campeones ? 'top' : ''}">
      <td>${i + 1}</td><td class="nombre">${esc(t.nombre)}</td><td>${t.pj}</td><td class="v">${t.v}</td><td>${t.e}</td><td>${t.d}</td>
      <td>${t.goles}</td><td>${t.asistencias}</td><td>${t.paradas}</td><td>${t.segadas}</td><td>${t.autogoles}</td></tr>`).join('');
  let siguiente = '';
  if (c.campeones) siguiente = `<p class="campeones">Campeones: ${c.campeones.map(esc).join(' y ')}</p>`;
  else if (c.siguiente) {
    siguiente = `<p class="siguiente">${c.siguiente.esFinal ? '<b>FINAL</b> (1º y 4º contra 2º y 3º)' : `Siguiente: partido ${c.siguiente.numero} de ${c.totalLiga}`}<br>
      <span style="color:#ff4d6d">${c.siguiente.rojo.map(esc).join(', ')}</span> contra
      <span style="color:#4cc9f0">${c.siguiente.azul.map(esc).join(', ')}</span></p>`;
  }
  caja.innerHTML = `<h2>${titulo}</h2>
    <div class="tabla-wrap"><table class="tabla">
      <tr><th>#</th><th>Jugador</th><th>PJ</th><th>Ganados</th><th>E</th><th>P</th><th>Goles</th><th>Asist.</th><th>Paradas</th><th>Segadas</th><th>Autog.</th></tr>
      ${filas}
    </table></div>${siguiente}`;
  const hay = !c.campeones && c.siguiente;
  sig.classList.toggle('oculto', !admin || !hay);
  sig.textContent = hay && c.siguiente.esFinal ? '¡Jugar la FINAL!' : 'Siguiente partido';
  $('r-volver').textContent = c.campeones ? 'Volver al vestíbulo' : 'Abandonar campeonato';
  $('r-volver').classList.toggle('gris', !c.campeones);
}

// ============================================================
//  Partida: HUD, pausa, pantalla completa
// ============================================================
$('h-pausa').addEventListener('click', () => socket.emit('admin:pausa', { pausa: true }));
$('h-terminar').addEventListener('click', () => {
  if (confirm('¿Terminar la partida ahora?')) socket.emit('admin:terminar');
});
$('p-seguir').addEventListener('click', () => socket.emit('admin:pausa', { pausa: false }));
$('p-terminar').addEventListener('click', () => socket.emit('admin:terminar'));
$('btn-tocar').addEventListener('click', () => {
  desbloquearAudio();
  pantallaCompleta();
  $('capa-tocar').classList.add('oculto');
});

function estaEnPantallaCompleta() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement)
    || matchMedia('(display-mode: fullscreen)').matches
    || matchMedia('(display-mode: standalone)').matches
    || navigator.standalone;
}

async function pantallaCompleta() {
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch { /* iPhone: no se puede, no pasa nada */ }
  try { await screen.orientation.lock('landscape'); } catch { /* no todos los móviles lo permiten */ }
}

let bloqueoPantalla = null;
async function pedirPantallaDespierta() {
  // Que la pantalla no se apague mientras juegas
  try { if ('wakeLock' in navigator && !bloqueoPantalla) bloqueoPantalla = await navigator.wakeLock.request('screen'); } catch { /* nada */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { bloqueoPantalla = null; if (pantallaActual === 'juego') pedirPantallaDespierta(); }
});

// Los mandos: mandamos como mucho ~30 mensajes por segundo
let ultimoEnvio = 0;
let envioPendiente = null;
let botonesEnviados = '';
function enviarEntrada(estado) {
  const ahora = performance.now();
  const botones = JSON.stringify(controles.estado.b);
  const mandar = () => {
    botonesEnviados = botones;
    ultimoEnvio = performance.now();
    envioPendiente = null;
    // los modos en 3D añaden hacia dónde miras (r = giro, p = inclinación)
    socket.emit('entrada', { x: controles.estado.x, y: controles.estado.y, b: { ...controles.estado.b }, ...(vista.extraEntrada || {}) });
  };
  // los botones van siempre al momento: así ni el toque más rápido se pierde
  if (botones !== botonesEnviados) { clearTimeout(envioPendiente); mandar(); }
  else if (ahora - ultimoEnvio > 33) mandar();
  else if (!envioPendiente) envioPendiente = setTimeout(mandar, 33 - (ahora - ultimoEnvio));
}

// Medir el ping (ida y vuelta) cada segundo. La predicción lo necesita
// para saber "cuánto tiempo atrás" está cada foto del servidor.
function medirPing() {
  if (!socket.connected) return;
  const t0 = performance.now();
  socket.emit('latencia', t0, () => {
    const rtt = performance.now() - t0;
    vista.rtt += (Math.min(rtt, 600) - vista.rtt) * 0.3;   // media suavizada
    $('hud-ping').textContent = Math.round(vista.rtt) + ' ms';
  });
}
setInterval(() => { if (pantallaActual === 'juego') medirPing(); }, 1000);

// Marcador y botones del modo (PODER con su recarga, OBJETO...)
let ultimoHud = '';
setInterval(() => {
  if (pantallaActual !== 'juego') return;
  const h = vista.hud() || '';
  if (h !== ultimoHud) { $('hud-marcador').innerHTML = h; ultimoHud = h; }
  controles.actualizarBotones(vista.estadoBotones());
  $('controles').classList.toggle('sin-mandos', vista.ocultarMandos());
}, 100);

// Reloj de la partida
setInterval(() => {
  const t = vista.tiempoRestante;
  const el = $('hud-tiempo');
  if (t === null || t === undefined) { el.textContent = ''; return; }
  el.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  el.classList.toggle('poco', t <= 10);
}, 250);

// ============================================================
//  Mensajes del servidor
// ============================================================
socket.on('sala', (sala) => {
  const faseAntes = app.sala && app.sala.fase;
  app.sala = sala;
  if (!vista.espectador || sala.fase !== 'partida') vista.miId = app.miId;
  vista.actualizarSala(sala);
  if (!sala.jugadores.some((j) => j.id === app.miId)) return; // ya no estoy en esta sala

  const admin = sala.adminId === app.miId;
  pintarCampeon(sala);
  if (sala.fase !== 'partida') { cerrarTutorial(); esperandoTutorial([]); $('reto')?.remove(); document.getElementById('editor-mandos') && faseAntes === 'partida' && document.getElementById('editor-mandos').remove(); delete document.body.dataset.modo; }
  document.body.classList.toggle('con-fiesta', !!sala.fiesta && sala.fase === 'resultados');
  fiesta.actualizar(sala); torneo.actualizar(sala); document.body.classList.toggle('con-fiesta', (!!sala.fiesta || !!sala.torneo) && sala.fase === 'resultados'); if (sala.fase !== 'partida') { botonMirar(vista, app, null); document.body.classList.remove('mirando'); }
  if (sala.chat) { chatLocal = sala.chat.slice(); pintarChat(); }
  if (sala.fase === 'vestibulo') {
    mostrar('vestibulo');
    vestibulo.render(sala);
    pintarNocheVestibulo(sala);
  } else if (sala.fase === 'partida') {
    mostrar('juego'); esperandoTutorial((sala.tuto || []).filter((id) => id !== app.miId).map((id) => sala.jugadores.find((j) => j.id === id)?.nombre).filter(Boolean));
    $('hud-codigo').textContent = 'Sala ' + sala.codigo;
    $('h-pausa').classList.toggle('oculto', !admin);
    $('h-terminar').classList.toggle('oculto', !admin);
    $('capa-pausa').classList.toggle('oculto', !sala.pausa);
    $('pausa-admin').classList.toggle('oculto', !admin);
    $('pausa-espera').classList.toggle('oculto', admin);
  } else if (sala.fase === 'resultados') {
    if (faseAntes === 'partida') sonido.pitido();
    mostrar('resultados');
    pintarResultados(sala);
  }
});

socket.on('inicio', (init) => {
  mostrar('juego');
  document.body.dataset.modo = init.modo; document.querySelector('#v-graficos .gr-x')?.click(); // si estabas en el menú de gráficos, se cierra al empezar
  controles.configurar(init.botones, { teclas: init.teclas, raton: init.raton, volante: init.volante, modo: init.modo });
  controles.activar(); $('reto')?.remove(); cerrarTutorial();
  if (tutorial.toca(init.modo) && !(app.sala?.torneo && init.participantes && !init.participantes.includes(app.miId))) { socket.emit('tuto', { viendo: true }); verTutorial(init, app.sala?.modoInfo?.nombre || '', () => socket.emit('tuto', { viendo: false })); }
  ultimoHud = '';
  $('hud-marcador').innerHTML = '';
  for (const id of ['elegir-arma', 'btn-bomba', 'panel-bombas']) $(id)?.remove();   // paneles del modo anterior
  const mira = !!app.sala?.torneo && !!init.participantes && !init.participantes.includes(app.miId); document.body.classList.toggle('mirando', mira);
  vista.empezar(init, mira ? init.participantes[0] : app.miId, mira); botonMirar(vista, app, mira ? init.participantes : null);
  medirPing();
  sonido.pitido();
  // El navegador solo deja poner pantalla completa tras un toque del usuario
  if (!estaEnPantallaCompleta()) $('capa-tocar').classList.remove('oculto');
});

// La partida llega comprimida para gastar 10 veces menos datos (ver server/empaquetar.js)
socket.on('e', (paquete) => { const foto = desempaquetar(paquete); if (foto) vista.alEstado(foto); });
// Tu reto secreto: sale unos segundos y luego se queda en pequeño en el botón 🤫
let miReto = null, tReto = 0;
function verReto(dura = 7000) { if (!miReto) return; $('reto')?.remove(); const el = document.createElement('div'); el.id = 'reto'; el.innerHTML = `<b>🤫 Tu reto secreto (+${miReto.pts} puntos)</b>${esc(miReto.txt)}`; document.body.appendChild(el); clearTimeout(tReto); tReto = setTimeout(() => { el.classList.add('fuera'); setTimeout(() => el.remove(), 600); }, dura); }
// el cartel espera a que no haya nada importante en pantalla (tutorial, elegir luchador o arma, tienda, plano, presentación…)
const TAPA = '#tutorial, #elegir-luch, #elegir-arma, #tienda-carrera, #atraco-plan, #nave-mejoras';
function esperarReto(n) {
  if (!miReto || !document.body.dataset.modo) return;
  const ocupado = [...document.querySelectorAll(TAPA)].some((e) => e.getClientRects().length) || vista.fut?.fase === 'intro';
  if (ocupado && n < 90) tReto = setTimeout(esperarReto, 500, n + 1); else verReto();
}
socket.on('reto', (r) => { miReto = r; $('h-reto').classList.toggle('oculto', !r); clearTimeout(tReto); if (r) tReto = setTimeout(esperarReto, 1500, 0); });
$('h-reto').addEventListener('click', () => verReto(4000));
const colocarBotones = () => { const i = vista.init; if (i) abrirEditorMandos({ modo: i.modo, nombre: app.sala?.modoInfo?.nombre || '', botones: i.botones, volante: i.volante, alCerrar: () => controles.reponer() }); };
$('h-ajustes').addEventListener('click', () => menuPartida({ botones: colocarBotones, musica: () => { desbloquearAudio(); musica.alternar(); pintarBotonMusica(); } }));
$('v-mandos').addEventListener('click', () => { const q = app.sala?.modoInfo; if (q?.botones) abrirEditorMandos({ modo: app.sala.modo, nombre: q.nombre, botones: q.botones, volante: q.volante, alCerrar: () => toast('Botones guardados') }); });
const pintarTuto = () => { $('v-tuto').textContent = `🎓 Tutorial la primera vez: ${tutorial.activo() ? 'SÍ' : 'NO'}`; }; pintarTuto();
$('v-tuto').addEventListener('click', () => { tutorial.alternar(); pintarTuto(); sonido.clic(); });
$('v-tuto2').addEventListener('click', () => { tutorial.repetir(); pintarTuto(); toast('Los tutoriales volverán a salir'); });
socket.on('peticion', (d) => { toast(`${d.nombre} quiere jugar a ${d.modo}`); sonido.clic(); });
socket.on('aviso', (texto) => toast(texto, 3500));
socket.on('fx', (paquete) => vista.alEfectos(paquete));
socket.on('secreto', (d) => { vista.secreto = { ...d, t0: performance.now() }; });      // solo te llega a ti (por ejemplo, si eres el topo)

// ============================================================
//  EMOTES: rueda con tus 4 favoritos + "Más"
// ============================================================
function misEmotes() {
  const yo = app.sala && app.sala.jugadores.find((j) => j.id === app.miId);
  return (yo && yo.emotes) || EMOTES_DEFECTO;
}
function botonEmote(id, peq) {
  const e = emoteInfo(id);
  return `<button class="btn-emote ${peq ? 'peq' : ''}" data-em="${id}">${e.id === '67' ? '<b>67</b>' : e.emoji}${peq ? '' : `<small>${esc(e.nombre)}</small>`}</button>`;
}
function abrirEmotes() {
  const favs = misEmotes();
  $('em-favoritos').innerHTML = favs.map((id) => botonEmote(id, false)).join('');
  $('em-resto').innerHTML = EMOTES.filter((e) => !favs.includes(e.id)).map((e) => botonEmote(e.id, true)).join('');
  $('em-resto').classList.add('oculto');
  $('em-mas').textContent = 'Más ▾';
  $('capa-emotes').classList.remove('oculto');
}
function cerrarEmotes() { $('capa-emotes').classList.add('oculto'); }
function hacerEmote(id) {
  socket.emit('emote', id);
  cerrarEmotes();
}
$('h-emote').addEventListener('click', (ev) => {
  ev.stopPropagation();
  if ($('capa-emotes').classList.contains('oculto')) abrirEmotes(); else cerrarEmotes();
});
$('em-mas').addEventListener('click', () => {
  const resto = $('em-resto');
  resto.classList.toggle('oculto');
  $('em-mas').textContent = resto.classList.contains('oculto') ? 'Más ▾' : 'Menos ▴';
});
$('capa-emotes').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-em]');
  if (b) hacerEmote(b.dataset.em);
});
// En el ordenador: teclas 1-4 = tus 4 emotes
window.addEventListener('keydown', (ev) => {
  if (pantallaActual !== 'juego' || (ev.target && ev.target.tagName === 'INPUT')) return;
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(ev.code);
  if (n >= 0) hacerEmote(misEmotes()[n]);
});
socket.on('emote', ({ de, id }) => {
  vista.recibirEmote(de, id);
  vestibulo.recibirEmote(de, id);
  if (pantallaActual === 'juego') sonido.clic();
});

// ============================================================
//  CHAT de la sala (vestíbulo y resultados)
// ============================================================
let chatLocal = [];
function pintarChat() {
  for (const pre of ['v', 'r']) {
    const lista = $(`${pre}-chat-lista`);
    if (!lista) continue;
    const abajo = lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 30;
    lista.innerHTML = chatLocal.length
      ? chatLocal.map((m) => `<p><b style="color:${esc(m.color)}">${esc(m.nombre)}:</b>${esc(m.texto)}</p>`).join('')
      : '<p class="vacio">Nadie ha dicho nada todavía. ¡Pícalos!</p>';
    if (abajo) lista.scrollTop = lista.scrollHeight;
  }
}
for (const pre of ['v', 'r']) {
  $(`${pre}-chat-form`).addEventListener('submit', (ev) => {
    ev.preventDefault();
    const input = $(`${pre}-chat-texto`);
    const texto = input.value.trim();
    if (!texto) return;
    socket.emit('chat', texto, (r) => {
      if (r && r.ok) input.value = '';
      else if (r && r.error) toast(r.error);
    });
  });
}
socket.on('chat', (m) => {
  if (chatLocal.some((x) => x.id === m.id)) return;
  chatLocal.push(m);
  if (chatLocal.length > 50) chatLocal.shift();
  pintarChat();
  if (m.de !== app.miId && pantallaActual !== 'juego') { sonido.clic(); vestibulo.avisoChat(); }
});

socket.on('expulsado', () => {
  guardarSesion(null);
  app.miId = null;
  history.replaceState(null, '', '/');
  mostrar('inicio');
  toast('El admin te ha sacado de la sala', 4000);
});

// ---------- conexión / reconexión ----------
socket.on('disconnect', () => $('aviso-conexion').classList.remove('oculto'));
socket.on('connect', () => {
  $('aviso-conexion').classList.add('oculto');
  // Si teníamos sala (porque se cortó o porque recargamos la página), volvemos a entrar
  const s = app.sesion;
  if (!s) return;
  socket.emit('unirse', { nombre: s.nombre, codigo: s.codigo, ficha: s.ficha }, (r) => {
    if (r && r.ok) { app.miId = r.id; return; }
    // La sala ya no existe o el nombre está cogido: volvemos al inicio
    guardarSesion(null);
    app.miId = null;
    mostrar('inicio');
    $('i-codigo').value = s.codigo;
    if (r && r.error) $('i-error').textContent = r.error;
  });
});

// Evitar el zoom con gestos en iPhone
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
// Desbloquear el audio con el primer toque en cualquier sitio
