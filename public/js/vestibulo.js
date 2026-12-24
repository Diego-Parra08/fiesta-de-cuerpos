// ============================================================
//  vestibulo.js — La sala de espera antes de jugar
// ------------------------------------------------------------
//  Repartida por zonas:
//   · arriba a la izquierda: el código de la sala (e invitar)
//   · arriba a la derecha: marcador, chat y ajustes de la sala
//   · a la izquierda del todo: MODOS -> minijuegos -> sus mapas
//   · centro izquierda: TU PERSONAJE en 3D, con los desplegables
//     de emotes, bailes, color y accesorios, y outfits
//   · centro derecha: los jugadores (en 3D) en sus equipos, con un
//     tick si están listos y el modo que piden
//   · abajo: el modo elegido y sus ajustes + "¡TODO LISTO!"
//
//  El admin elige el modo; los demás lo PIDEN. La partida empieza
//  cuando todos han dado a "¡TODO LISTO!" (lo decide el servidor).
// ============================================================

import { calidad } from './calidad.js';
import { abrirGraficos } from './graficos.js';
import { SOMBREROS, CARAS, fotoCara } from './personaje.js';
import { sonido } from './audio.js';
import { EMOTES } from './emotes.js';
import { INFO_MODOS, dibujarIlustracion } from './infoModos.js';
import { Visor3D } from './vestibulo3d.js';
import { OUTFITS, BAILES } from './avatar3d.js';

// La pandilla (para ponerse su cara): se carga una vez y se precargan las fotos
let PANDILLA = [];
fetch('caras/pandilla.json').then((r) => r.json()).then((l) => { PANDILLA = l; l.forEach((p) => fotoCara(p.id)); }).catch(() => {});

const $ = (id) => document.getElementById(id);
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const TICK = '<svg viewBox="0 0 24 24" role="img" aria-label="Listo"><circle cx="12" cy="12" r="11" fill="#3ddc84"></circle><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#0f2a1a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
const NOMBRE_COLOR = { '#ff5a5f': 'Rojo', '#3ec1ff': 'Azul', '#ffd23f': 'Amarillo', '#7ae582': 'Verde', '#b388ff': 'Morado', '#ff9f1c': 'Naranja', '#ff70c8': 'Rosa', '#2ee6c9': 'Turquesa', '#c0ff3e': 'Lima', '#f4f1de': 'Blanco' };
// nombre corto de un modo (sin el "(3D)")
const corto = (n) => String(n || '').replace(/\s*\(3D\)/, '');

let FOTOS_REALES = null;   // claves de las fotos de modos y mapas que existen

const TIPOS = { equipos: '👥 Por equipos', roles: '🎭 Dos bandos', individual: '⚔️ Todos contra todos', juntos: '🤝 Todos juntos' };

export class Vestibulo {
  constructor(socket, app) {
    this.socket = socket;
    this.app = app;
    this.sala = null;
    this.visible = false;
    this.desp = null;            // desplegable abierto: 'emotes' | 'bailes' | 'color' | 'outfits'
    this.capa = null;            // ventana abierta
    this.vistaModos = 'lista';   // 'lista' o el id del modo del que se ven los mapas
    this.infoModo = null;
    this.claveEquipos = '';
    this.finCuenta = null;
    this.emotesPend = null;
    this.fotos = new Map();      // dibujos de cada modo (para las cartas)

    this.pantalla = $('pantalla-vestibulo');
    this.visor = new Visor3D(this.pantalla);
    this.visor.alTocar = (id) => { if (id === '__yo__' || id === this.app.miId) { this.visor.saltar('__yo__'); this.visor.saltar(this.app.miId); sonido.boing(); } };
    this.visor.atar($('v-yo'), '__yo__', { grande: true });

    // ---- botones fijos ----
    $('v-modo-elegido').addEventListener('click', () => this.abrirModos());
    $('v-btn-ajustes').addEventListener('click', () => this.abrirCapa('capa-ajustes'));
    $('v-btn-noche').addEventListener('click', () => this.abrirCapa('capa-noche'));
    $('v-mas-bot').addEventListener('click', () => this.masBot());
    $('v-papelera-ico').addEventListener('click', () => this.app.toast('Mantén pulsado un bot y arrástralo hasta aquí para quitarlo'));
    $('v-fiesta').addEventListener('click', () => this.abrirCapa('capa-fiesta-ini'));
    $('fi-cuantos').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (!b) return; sonido.clic(); $('fi-cuantos').querySelectorAll('button').forEach((q) => q.classList.toggle('si', q === b)); });
    $('fi-empezar').addEventListener('click', () => { const n = Number($('fi-cuantos').querySelector('.si').dataset.n); this.socket.emit('admin:fiesta', { accion: 'empezar', n }, (r) => { if (r && !r.ok) this.app.toast(r.error); else this.cerrarCapa(); }); });
    $('v-btn-chat').addEventListener('click', () => { $('v-chat-aviso').classList.add('oculto'); this.abrirCapa('capa-chat'); setTimeout(() => { const l = $('v-chat-lista'); l.scrollTop = l.scrollHeight; }, 30); });
    this.pantalla.querySelectorAll('.capa-v').forEach((c) => {
      c.addEventListener('click', (e) => { if (e.target === c || e.target.closest('.capa-cerrar')) this.cerrarCapa(); });
    });
    $('m-volver').addEventListener('click', () => { this.vistaModos = 'lista'; this.pintarModos(); sonido.clic(); });
    $('v-caras').addEventListener('click', () => this.socket.emit('admin:caras', { activo: !this.sala?.carasPandilla }));
    $('v-nivel').addEventListener('click', () => { const l = ['facil', 'normal', 'dificil']; this.socket.emit('admin:nivel', { nivel: l[(l.indexOf(this.sala?.nivelBots) + 1) % 3] }); sonido.clic(); });
    $('v-retos').addEventListener('click', () => { this.socket.emit('admin:retos', { activo: !this.sala?.conRetos }); sonido.clic(); });
    $('to-empezar').addEventListener('click', () => this.socket.emit('admin:torneo', { accion: 'empezar' }, (r) => { if (r && !r.ok) this.app.toast(r.error); else this.cerrarCapa(); }));
    for (const id of ['v-aleatorio', 'v-aleatorio2']) $(id).addEventListener('click', () => { this.socket.emit('admin:aleatorio'); sonido.clic(); });
    // calidad del 3D: automática (se adapta al móvil) o fija
    const pintaCal = () => { $('v-calidad').innerHTML = `✨ Gráficos: <b>${calidad.nombre}</b>`; $('v-graf').title = `Gráficos: ${calidad.nombre}`; }; pintaCal();
    for (const id of ['v-calidad', 'v-graf']) $(id).addEventListener('click', () => { sonido.clic(); abrirGraficos(() => { pintaCal(); this.visor.calidadGrafica?.(); }); });
    $('v-listo').addEventListener('click', () => {
      const yo = this.yo(); if (!yo) return;
      this.socket.emit('listo', { listo: !yo.listo });
      sonido.clic();
    });
    // cerrar el desplegable o el menú al tocar fuera
    this.pantalla.addEventListener('pointerdown', (e) => {
      if (this.desp && !e.target.closest('#v-panel-desp') && !e.target.closest('.v-desp')) this.cerrarDesp();
      if (!e.target.closest('#v-menu-jugador') && !e.target.closest('.v-ficha-nombre')) $('v-menu-jugador').classList.add('oculto');
    });
    this.prepararArrastre();
    window.addEventListener('resize', () => this.ajustarFichas());
    window.addEventListener('caraCargada', () => { if (this.visible && this.desp === 'color') this.pintarDesp(); });
    // la cuenta atrás y la ilustración animada
    setInterval(() => this.pintarListo(), 200);
    this.ultimo = performance.now();
  }

  mostrar() {
    if (this.visible) return;
    this.visible = true;
    this.visor.mostrar();
    this.ultimo = performance.now();
    requestAnimationFrame((t) => this.animar(t));
  }
  ocultar() { this.visible = false; this.visor.ocultar(); this.cerrarCapa(); this.cerrarDesp(); }

  yo() { return this.sala?.jugadores.find((j) => j.id === this.app.miId); }
  soyAdmin() { return this.sala && this.sala.adminId === this.app.miId; }
  equipoDe(j) { return this.sala.modoInfo.equipos.find((e) => e.id === j.equipo) || null; }

  // Un emote de alguien de la sala: su muñeco lo hace
  recibirEmote(de, id) { if (this.visible) { this.visor.emote(de, id); if (de === this.app.miId) this.visor.emote('__yo__', id); } }
  avisoChat() { if (this.capa !== 'capa-chat') $('v-chat-aviso').classList.remove('oculto'); }

  // ============================================================
  //  Pintar todo
  // ============================================================
  render(sala) {
    this.sala = sala;
    const yo = this.yo();
    if (!yo) return;
    const admin = this.soyAdmin();
    $('v-codigo').textContent = sala.codigo;
    $('v-minombre').textContent = yo.nombre;
    $('v-rol').textContent = admin ? 'ADMIN' : 'JUGADOR';
    $('v-rol').classList.toggle('gris', !admin);
    $('v-num').textContent = `${sala.jugadores.length}/10`;
    $('v-mas-bot').classList.toggle('oculto', !admin); $('v-mas-bot').disabled = sala.jugadores.length >= 10;
    $('fi-cuantos').classList.toggle('oculto', !admin); $('fi-empezar').classList.toggle('oculto', !admin); $('fi-espera').classList.toggle('oculto', admin);

    // ---- muñecos 3D (los de todos + el mío en grande) ----
    const espec = (j) => {
      const eq = this.equipoDe(j), base = { id: j.id, color: j.color, nombre: j.nombre, quien: j.quien, baile: j.baile };
      // el personaje con el que se va a jugar: luchador de sumo, policía o ladrón, zombi…
      if (sala.modo === 'sumo') return { ...base, traje: { rafaga: 'sumoAvispa', roca: 'sumoRoca', tifon: 'sumoTifon', zarpas: 'sumoZarpas' }[j.personaje] || 'sumo', acento: j.color, tinte: 1, sombrero: j.sombrero, cara: j.cara };
      if (sala.modo === 'atraco') return { ...base, traje: j.equipo === 'policia' ? 'policia' : 'ladron', acento: j.color, tinte: 0.6, sombrero: 'ninguno', cara: 'ninguno' };
      if (sala.modo === 'infectado') return { ...base, traje: j.equipo === 'zombi' ? 'zombi' : j.traje, acento: j.color, tinte: j.equipo === 'zombi' ? 0.75 : 0.6, sombrero: j.sombrero, cara: j.cara };
      return { id: j.id, color: j.color, nombre: j.nombre, quien: j.quien, sombrero: j.sombrero, cara: j.cara, traje: j.traje, acento: eq ? eq.color : j.color, tinte: 0.6, baile: j.baile };
    };
    this.visor.ponerJugadores([...sala.jugadores.map(espec), { ...espec(yo), id: '__yo__' }]);

    // ---- botones de la sala ----
    for (const id of ['v-nivel', 'v-retos', 'v-caras']) $(id).classList.toggle('oculto', !admin); $('to-empezar').classList.toggle('oculto', !admin); $('to-modo').textContent = sala.modoInfo.torneo ? `Se juega con el modo elegido: ${sala.modoInfo.nombre}` : `Con «${sala.modoInfo.nombre}» no se puede: elige otro modo`;
    $('v-nivel').textContent = `🤖 Bots: ${{ facil: 'fáciles 😴', normal: 'normales', dificil: 'difíciles 🔥' }[sala.nivelBots] || 'normales'}`; $('v-retos').textContent = `🤫 Retos secretos: ${sala.conRetos ? 'SÍ' : 'NO'}`;
    $('v-caras').textContent = sala.carasPandilla ? '📸 Caras de la pandilla: SÍ' : '📸 Caras de la pandilla: NO';
    $('v-aleatorio2').classList.toggle('oculto', !admin || !sala.modoInfo.equipos.length);
    $('v-aleatorio').classList.toggle('oculto', !admin || !sala.modoInfo.equipos.length);

    this.pintarDesplegables();
    if (this.desp) this.pintarDesp();
    this.pintarEquipos();
    this.pintarElegido();
    this.pintarAjustes();
    this.finCuenta = typeof sala.cuentaAtras === 'number' ? performance.now() + sala.cuentaAtras : null;
    this.pintarListo();
    if (this.capa === 'capa-modos') this.pintarModos();
    this.ventanaQuien(sala, yo);
  }

  // ---------- los 4 desplegables (dos a cada lado del muñeco) ----------
  pintarDesplegables() {
    const yo = this.yo();
    const nombreDe = (lista, id) => (lista.find((x) => x.id === (id || null)) || lista[0]).nombre;
    const sombrero = SOMBREROS.find((s) => s.id === yo.sombrero);
    const D = {
      emotes: { titulo: 'Emotes', valor: 'Toca uno y lo hace' },
      bailes: { titulo: 'Bailes', valor: nombreDe(BAILES, yo.baile) },
      cara: { titulo: 'Tu cara', valor: yo.conCara ? '📸 Tu cara real' : 'Sin cara real' },
      color: { titulo: 'Color', valor: NOMBRE_COLOR[yo.color] || 'Color' },
      accesorios: { titulo: 'Accesorios', valor: sombrero && sombrero.id !== 'ninguno' ? sombrero.texto : 'Ninguno' },
      outfits: { titulo: 'Outfits', valor: nombreDe(OUTFITS, yo.traje) },
    };
    if (!PANDILLA.length) delete D.cara;
    const boton = (k) => `<button class="v-desp ${this.desp === k ? 'abierto' : ''}" data-desp="${k}"><span><b>${D[k].titulo}</b><small>${esc(D[k].valor)}</small></span><span>${this.desp === k ? '▴' : '▾'}</span></button>`;
    $('v-desp-izq').innerHTML = boton('emotes') + boton('bailes') + (D.cara ? boton('cara') : '');
    $('v-desp-der').innerHTML = boton('color') + boton('accesorios') + boton('outfits');
    this.pantalla.querySelectorAll('.v-desp').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.desp;
      if (this.desp === k) this.cerrarDesp();
      else {
        this.desp = k; this.pintarDesplegables(); this.pintarDesp(); $('v-panel-desp').scrollTop = 0;
        if (window.matchMedia('(max-aspect-ratio: 1/1)').matches) $('v-panel-desp').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      sonido.clic();
    }));
  }

  cerrarDesp() {
    if (!this.desp) return;
    this.desp = null;
    $('v-panel-desp').classList.add('oculto');
    this.pantalla.classList.remove('desp-abierto');
    if (this.sala) this.pintarDesplegables();
  }

  // ---------- el contenido del desplegable abierto ----------
  pintarDesp() {
    const k = this.desp, yo = this.yo(), sala = this.sala, panel = $('v-panel-desp');
    if (!k || !yo) return;
    this.pantalla.classList.add('desp-abierto');
    const op = (sel, attrs, txt, extra = '') => `<button class="v-op ${sel ? 'sel' : ''}" ${attrs}>${txt}${extra}</button>`;
    let h = '';
    if (k === 'emotes') {
      const favs = this.emotesPend || yo.emotes || [];
      h = `<h4>Tus 4 de la partida (${favs.length}/4) · al tocarlo, tu muñeco lo hace</h4>
        <div class="v-opciones">${EMOTES.map((e) => { const n = favs.indexOf(e.id); return op(n >= 0, `data-fav="${e.id}"`, e.id === '67' ? '<b>67</b>' : `${e.emoji} ${esc(e.nombre)}`, n >= 0 ? `<span class="fav">${n + 1}</span>` : ''); }).join('')}</div>
        <p class="ayuda izq">Tócalo otra vez para quitarlo de tus 4.</p>`;
    } else if (k === 'bailes') {
      h = `<h4>Tu muñeco baila unos 10 segundos (todos lo ven)</h4><div class="v-opciones">${BAILES.map((b) => op((yo.baile || null) === b.id, `data-baile="${b.id || ''}"`, esc(b.nombre))).join('')}</div>`;
    } else if (k === 'cara') {
      const quien = PANDILLA.find((p) => p.id === yo.quienElegido);
      h = `<h4>¿Quieres que salga tu cara real (la de tu foto) en el muñeco?</h4>
        <div class="v-interruptor grande">${op(yo.conCara, 'data-cara="1"', `${quien ? `<img src="caras/${quien.id}.png" alt="">` : '📸'} Con mi cara`)}${op(!yo.conCara, 'data-cara="0"', '🙂 Sin cara real')}</div>
        <h4>¿Quién eres?</h4><div class="v-opciones">${PANDILLA.map((p) => op(p.id === yo.quienElegido, `data-quien="${p.id}"`, `<img src="caras/${p.id}.png" alt="">${esc(p.nombre)}`)).join('')}${op(!yo.quienElegido, 'data-quien=""', 'Ninguno')}</div>
        <p class="ayuda izq">${yo.quienElegido ? 'Puedes cambiarlo cuando quieras: los demás lo ven al momento.' : 'Elige quién eres para poder poner tu cara.'}</p>`;
    } else if (k === 'color') {
      const usados = new Set(sala.jugadores.filter((j) => j.id !== yo.id).map((j) => j.color));
      h = `<h4>Tu color (cada jugador tiene uno distinto)</h4><div class="v-colores">${(sala.colores || []).map((c) => `<button class="v-color ${c === yo.color ? 'sel' : ''}" style="background:${c}" data-color="${c}" ${usados.has(c) ? 'disabled' : ''} aria-label="${NOMBRE_COLOR[c] || c}"></button>`).join('')}</div>`;
    } else if (k === 'accesorios') {
      h = `<h4>En la cabeza</h4><div class="v-opciones">${SOMBREROS.map((s) => op(s.id === yo.sombrero, `data-tipo="sombrero" data-valor="${s.id}"`, esc(s.texto))).join('')}</div>
        <h4>En la cara (gafas, bigote…)</h4><div class="v-opciones">${CARAS.map((s) => op(s.id === yo.cara, `data-tipo="cara" data-valor="${s.id}"`, esc(s.texto))).join('')}</div>
        <p class="ayuda izq">Si llevas algo en la cabeza, se pone en lugar del gorro del outfit.</p>`;
    } else if (k === 'outfits') {
      const eq = this.equipoDe(yo);
      h = `<h4>Outfit ${eq ? `(del color de tu equipo: <span style="color:${eq.color}">${esc(eq.nombre)}</span>)` : '(de tu color)'}</h4>
        <div class="v-opciones">${OUTFITS.map((o) => op((yo.traje || null) === o.id, `data-traje="${o.id || ''}"`, esc(o.nombre))).join('')}</div>
        <p class="ayuda izq">${{ sumo: '🥋 En el Sumo eres un luchador con el mawashi de tu color: elige cuál aquí debajo. Tu outfit sale en los demás juegos.', atraco: '👮 En el Atraco vais de policía o de ladrón. Tu outfit sale en los demás juegos.', marioneta: '🧵 En la Marioneta movéis entre todos un muñeco de hilos. Tu outfit sale en los demás juegos.' }[sala.modo] || (sala.modo === 'infectado' && yo.equipo === 'zombi' ? '🧟 Empiezas de zombi: tu outfit se ve cuando juegas de civil.' : 'Es tu personaje en todos los juegos (menos en el Sumo, el Atraco y la Marioneta, que tienen los suyos).')}</p>`;
      const pers = sala.modoInfo.personajes;
      if (pers) {
        const elegido = pers.find((p) => p.id === yo.personaje);
        h += `<h4>${esc(sala.modoInfo.tituloPersonajes || 'Tu futbolista')}</h4><div class="v-opciones">${op(!yo.personaje, 'data-personaje=""', 'Al azar')}${pers.map((p) => op(p.id === yo.personaje, `data-personaje="${p.id}"`, esc(p.nombre))).join('')}</div>
          <p class="ayuda izq">${elegido ? `<b>${esc(elegido.poder)}:</b> ${esc(elegido.desc)}` : 'Te tocará uno al azar.'}</p>
          ${sala.modo !== 'futbol' ? '' : `<div class="v-opciones">${op(yo.portero, 'data-portero="1"', yo.portero ? '🧤 Quiero ser portero (quitar)' : '🧤 Quiero ser portero')}</div>`}`;
      }
    }
    const TIT = { emotes: 'Emotes', bailes: 'Bailes', cara: 'Tu cara', color: 'Color', accesorios: 'Accesorios', outfits: 'Outfits' };
    h = `<div class="v-panel-cab"><b>${TIT[k]}</b><button data-cerrar-desp aria-label="Cerrar">✕</button></div>` + h;
    const scroll = panel.scrollTop;
    panel.innerHTML = h;
    panel.className = 'v-panel-desp';
    panel.scrollTop = scroll;
    panel.classList.remove('oculto');
    const on = (sel, f) => panel.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => { f(b); sonido.clic(); }));
    on('[data-cerrar-desp]', () => this.cerrarDesp());
    on('[data-cara]', (b) => {
      if (b.dataset.cara === '1' && !yo.quienElegido) { const lista = panel.querySelector('.v-opciones'); if (lista) { lista.classList.add('parpadeo'); setTimeout(() => lista.classList.remove('parpadeo'), 900); } return; }
      this.socket.emit('caraReal', { valor: b.dataset.cara === '1' });
    });
    on('[data-fav]', (b) => {
      const id = b.dataset.fav;
      this.socket.emit('emote', id);   // tu muñeco lo hace
      const lista = [...(this.emotesPend || yo.emotes || [])];
      const n = lista.indexOf(id);
      if (n >= 0) lista.splice(n, 1); else if (lista.length < 4) lista.push(id);
      if (lista.length === 4) { this.emotesPend = null; this.socket.emit('emotes', lista); } else this.emotesPend = lista;
      this.pintarDesp();
    });
    on('[data-baile]', (b) => this.socket.emit('baile', { valor: b.dataset.baile || null }));
    on('[data-quien]', (b) => this.socket.emit('quien', { valor: b.dataset.quien || null }));
    on('[data-color]', (b) => this.socket.emit('color', { valor: b.dataset.color }));
    on('[data-tipo]', (b) => this.socket.emit('accesorio', { tipo: b.dataset.tipo, valor: b.dataset.valor }));
    on('[data-traje]', (b) => this.socket.emit('traje', { valor: b.dataset.traje || null }));
    on('[data-personaje]', (b) => this.socket.emit('personaje', { id: b.dataset.personaje || null }));
    on('[data-portero]', () => this.socket.emit('portero', { quiere: !yo.portero }));
  }

  // ---------- jugadores por equipos (muñecos 3D pequeños) ----------
  pintarEquipos() {
    if (this.arrastre) return;              // con alguien cogido no se repinta (se hace al soltar)
    const sala = this.sala, admin = this.soyAdmin();
    const tipo = sala.modoInfo.tipo, varios = sala.modoInfo.equipos.length > 1, pista = varios && sala.modoInfo.eligenEquipo ? `Toca un equipo para unirte${admin ? ' · mantén pulsado a alguien para moverlo' : ''}` : varios ? (admin ? sala.modoInfo.pistaGrupos || 'Mantén pulsado a un jugador y arrástralo para cambiarlo de equipo' : '') : sala.modoInfo.pistaGrupos || (tipo === 'individual' ? 'Cada uno va por su cuenta: solo puede ganar uno' : '');
    const hayBots = sala.jugadores.some((j) => j.bot), avisoBots = !hayBots ? '' : !sala.modoInfo.bots ? '🤖 Los bots no saben jugar a este modo: se quedan mirando' : '';
    $('v-pista-arrastrar').textContent = avisoBots || pista; $('v-pista-arrastrar').classList.toggle('oculto', !(avisoBots || pista)); $('v-pista-arrastrar').classList.toggle('v-aviso-bots', !!avisoBots);
    $('v-papelera-ico').classList.toggle('oculto', !(admin && hayBots));
    $('v-equipos').dataset.tipo = tipo;
    $('v-equipos').classList.toggle('se-arrastra', admin && (sala.modoInfo.equipos.length > 1 || hayBots));
    const equipos = sala.modoInfo.equipos.length ? sala.modoInfo.equipos : [tipo === 'juntos' ? { id: null, nombre: '🤝 Todos juntos', color: '#7ae582' } : { id: null, nombre: '⚔️ Todos contra todos', color: '#ffd166' }];
    const nombreModo = (id) => corto(sala.catalogo.find((m) => m.id === id)?.nombre);
    const clave = JSON.stringify([tipo, equipos.map((e) => [e.id, e.nombre, e.color]), sala.adminId, admin,
      sala.jugadores.map((j) => [j.id, j.nombre, j.color, j.equipo, j.listo, j.voto, j.conectado]), sala.modoInfo.bots]);
    if (clave === this.claveEquipos) return;
    this.claveEquipos = clave;
    const caja = $('v-equipos'), yo = sala.jugadores.find((j) => j.id === this.app.miId), unirse = (e) => varios && sala.modoInfo.eligenEquipo && yo && yo.equipo !== e.id;
    caja.innerHTML = equipos.map((e) => {
      const js = sala.jugadores.filter((j) => (e.id === null ? true : j.equipo === e.id));
      return `<div class="v-equipo" data-equipo="${e.id ?? ''}" style="background:${e.id === null ? 'rgba(255,255,255,0.05)' : e.color + '26'}">
        <h4 style="color:${e.color}">${esc(e.nombre)}${tipo === 'roles' ? ` <small>(${js.length})</small>` : ''}${unirse(e) ? `<button class="v-unirse" data-unirse="${e.id}" style="--suyo:${e.color}">UNIRME</button>` : ''}</h4>
        <div class="v-fichas">${js.map((j) => `
          <div class="v-ficha ${j.conectado ? '' : 'desconectado'} ${j.bot ? 'es-bot' : ''} ${j.bot && !sala.modoInfo.bots ? 'bot-mira' : ''}" data-id="${j.id}" style="--suyo:${j.color}">
            <div class="v-mini" data-mini="${j.id}"></div>
            <button class="v-ficha-nombre ${admin && j.id !== this.app.miId ? 'admin-puede' : ''}" data-id="${j.id}">
              ${j.id === sala.adminId ? '<span class="v-corona" title="Admin">♛</span>' : ''}<span>${esc(j.nombre)}</span>${j.listo ? TICK : ''}
            </button>
            ${j.voto ? `<span class="v-ficha-pide">Quiere ${esc(nombreModo(j.voto))}</span>` : ''}
            ${!j.conectado ? '<span class="v-ficha-pide" style="color:#b9b9e0">sin conexión</span>' : ''}
          </div>`).join('')}</div>
      </div>`;
    }).join('');
    // zombis y civiles (o policías y ladrones): más sitio para el grupo que tiene más gente
    caja.style.gridTemplateColumns = tipo === 'roles' ? equipos.map((e) => `minmax(92px, ${1 + sala.jugadores.filter((j) => j.equipo === e.id).length * 0.5}fr)`).join(' ') : '';
    caja.querySelectorAll('[data-mini]').forEach((el) => this.visor.atar(el, el.dataset.mini));
    // tocar un equipo (su botón o cualquier hueco libre) para pasarse a él
    caja.querySelectorAll('.v-equipo').forEach((el) => { el.classList.toggle('se-elige', !!el.querySelector('.v-unirse')); el.onclick = (ev) => { if (el.querySelector('.v-unirse') && !ev.target.closest('.v-ficha')) this.socket.emit('miEquipo', { equipo: el.dataset.equipo }); }; });
    caja.querySelectorAll('.v-ficha-nombre.admin-puede').forEach((b) => b.addEventListener('click', (e) => this.menuJugador(b.dataset.id, b)));
    this.ajustarFichas();
  }

  // Reparte el sitio: cuántas columnas y qué alto tienen los muñecos para que quepan todos
  ajustarFichas() {
    requestAnimationFrame(() => {
      const vertical = window.matchMedia('(max-aspect-ratio: 1/1)').matches;
      this.pantalla.querySelectorAll('.v-equipo').forEach((eq) => {
        const n = eq.querySelectorAll('.v-ficha').length || 1;
        const W = eq.clientWidth - 8, H = (vertical ? 9999 : eq.clientHeight) - (eq.querySelector('h4')?.offsetHeight || 20) - 8;
        let mejor = { cols: 1, alto: 60 };
        if (vertical) {
          const cols = Math.max(1, Math.min(n, Math.floor(W / 80) || 1));
          mejor = { cols, alto: Math.min(150, (W / cols) * 1.35) };
        } else {
          // se prueba con 1, 2, 3… columnas y gana la que deja los muñecos más grandes SIN que haya que deslizar
          const texto = eq.querySelector('.v-ficha-pide') ? 36 : 22;
          let mejorNota = -Infinity;
          for (let cols = 1; cols <= Math.min(n, 10); cols++) {
            const filas = Math.ceil(n / cols), ancho = W / cols;
            if (cols > 1 && ancho < 46) break;
            const alto = Math.max(Math.min(ancho * 1.5, H / filas - texto, 170), 40);
            const sobra = Math.max(0, filas * (alto + texto) - H);
            const nota = alto - sobra * 4 - (ancho < 74 ? (74 - ancho) * 0.35 : 0);   // (estrecho = nombre cortado)
            if (nota > mejorNota) { mejorNota = nota; mejor = { cols, alto }; }
          }
        }
        eq.style.setProperty('--cols', mejor.cols);
        eq.style.setProperty('--alto-mini', Math.round(mejor.alto) + 'px');
      });
    });
  }

  // ---------- el admin cambia a alguien de equipo: mantener y arrastrar ----------
  prepararArrastre() {
    const caja = $('v-equipos');
    caja.addEventListener('pointerdown', (e) => {
      const f = e.target.closest('.v-ficha');
      const esBot = f && this.sala.jugadores.find((x) => x.id === f.dataset.id)?.bot, papel = $('v-papelera');
      if (!f || !this.soyAdmin() || (this.sala.modoInfo.equipos.length < 2 && !esBot) || this.arrastre || e.button > 0) return;
      e.stopPropagation();                                  // (que no gire el muñeco)
      if (this.desp) this.cerrarDesp();
      const id = f.dataset.id, mini = f.querySelector('.v-mini'), origen = f.closest('.v-equipo');
      const ini = { x: e.clientX, y: e.clientY }; let cogido = false, ultX = e.clientX, destino = null, scrollT = null, py = e.clientY;
      const zona = this.pantalla;
      const empezar = () => {
        if (cogido) return; cogido = true; this.arrastre = id;
        $('v-menu-jugador').classList.add('oculto');
        f.classList.add('v-arrastrada'); caja.classList.add('arrastrando'); this.visor.coger(mini, true);
        caja.querySelectorAll('.v-equipo').forEach((q) => q.classList.toggle('v-posible', q !== origen && this.sala.modoInfo.equipos.length > 1));
        if (esBot) { papel.classList.remove('oculto'); void papel.offsetWidth; papel.classList.add('activa'); }
        try { f.setPointerCapture(e.pointerId); } catch {}
        navigator.vibrate?.(25); sonido.clic();
        // en vertical la pantalla se desliza sola al acercarse al borde
        scrollT = setInterval(() => { const h = window.innerHeight, v = py < 70 ? -9 : py > h - 70 ? 9 : 0; if (v) { const a = zona.scrollTop; zona.scrollTop += v; ini.y -= zona.scrollTop - a; colocar(ultX, py); } }, 16);
      };
      const colocar = (x, y) => {
        f.style.transform = `translate(${x - ini.x}px, ${y - ini.y}px) scale(1.12)`;
        f.style.pointerEvents = 'none';
        const deb = document.elementFromPoint(x, y), q = (esBot && deb?.closest('#v-papelera, #v-papelera-ico') && papel) || deb?.closest('.v-equipo') || null;
        f.style.pointerEvents = '';
        const nuevo = q && q !== origen && (q === papel || this.sala.modoInfo.equipos.length > 1) ? q : null;
        if (nuevo !== destino) { destino?.classList.remove('v-destino'); destino = nuevo; destino?.classList.add('v-destino'); if (destino) navigator.vibrate?.(12); }
      };
      const espera = setTimeout(empezar, 260);
      const mover = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        if (!cogido && Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) > 9) empezar();
        if (!cogido) return;
        ev.preventDefault();
        this.visor.mecer(mini, (ev.clientX - ultX) * 0.06); ultX = ev.clientX; py = ev.clientY;
        colocar(ev.clientX, ev.clientY);
      };
      const soltar = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        clearTimeout(espera); clearInterval(scrollT);
        window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
        if (!cogido) {                                      // un toque normal
          if (ev.type === 'pointerup' && ev.target.closest?.('.v-mini')) { if (id === this.app.miId) this.visor.alTocar(id); else this.menuJugador(id, f.querySelector('.v-ficha-nombre')); }
          return;
        }
        this.visor.coger(mini, false);
        f.classList.remove('v-arrastrada'); f.style.transform = '';
        papel.classList.remove('activa', 'v-destino'); papel.classList.add('oculto'); caja.classList.remove('arrastrando'); caja.querySelectorAll('.v-equipo').forEach((q) => q.classList.remove('v-posible', 'v-destino'));
        // el "click" que viene después no abre el menú
        const tragar = (c) => { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', tragar, true); setTimeout(() => window.removeEventListener('click', tragar, true), 60);
        this.arrastre = null; this.claveEquipos = '';
        if (destino === papel && ev.type === 'pointerup') { const ico = $('v-papelera-ico'); ico.classList.add('traga'); setTimeout(() => ico.classList.remove('traga'), 450); this.quitarBot(id); }
        else if (destino && ev.type === 'pointerup') {
          const eq = destino.dataset.equipo;
          this.cambiarEquipo(id, eq); sonido.boing();
          const j = this.sala.jugadores.find((x) => x.id === id); if (j && !this.unico(j)) j.equipo = eq;      // se ve al momento; el servidor lo confirma
        }
        this.pintarEquipos();
      };
      window.addEventListener('pointermove', mover, { passive: false }); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
    }, true);
    caja.addEventListener('contextmenu', (e) => { if (caja.classList.contains('se-arrastra')) e.preventDefault(); });
  }

  // en los modos con papeles (zombis, policías…) no se puede dejar un grupo vacío
  unico(j) { return this.sala.modoInfo.tipo === 'roles' && this.sala.jugadores.filter((x) => x.equipo === j.equipo).length < 2; }
  cambiarEquipo(id, equipo) {
    const j = this.sala.jugadores.find((x) => x.id === id);
    if (j && j.equipo !== equipo && this.unico(j)) { this.app.toast(`Tiene que quedar alguien en «${this.equipoDe(j)?.nombre || 'ese grupo'}»: pasa antes a otro`); this.claveEquipos = ''; this.pintarEquipos(); return; }
    this.socket.emit('admin:equipo', { id, equipo });
  }

  quitarBot(id) { this.socket.emit('admin:expulsar', { id }); this.sala.jugadores = this.sala.jugadores.filter((x) => x.id !== id); sonido.pop?.(); }
  masBot() { this.socket.emit('admin:bot', {}, (r) => { if (r && !r.ok) this.app.toast(r.error); else sonido.boing(0.6); }); }

  menuJugador(id, boton) {
    const sala = this.sala, j = sala.jugadores.find((x) => x.id === id);
    if (!j) return;
    const menu = $('v-menu-jugador');
    const otros = sala.modoInfo.equipos.filter((e) => e.id !== j.equipo);
    menu.innerHTML = `<b>${esc(j.nombre)}</b>${otros.map((e) => `<button data-eq="${e.id}">Pasar a <span style="color:${e.color}">${esc(e.nombre)}</span></button>`).join('')}<button class="rojo" data-echar="1">${j.bot ? '🗑️ Quitar bot' : 'Echar de la sala'}</button>`;
    menu.classList.remove('oculto');
    const r = boton.getBoundingClientRect();
    menu.style.left = Math.min(window.innerWidth - 200, Math.max(6, r.left - 40)) + 'px';
    menu.style.top = Math.max(6, Math.min(window.innerHeight - menu.offsetHeight - 6, r.bottom + 4)) + 'px';
    menu.querySelectorAll('[data-eq]').forEach((b) => b.addEventListener('click', () => { this.cambiarEquipo(id, b.dataset.eq); menu.classList.add('oculto'); sonido.clic(); }));
    menu.querySelector('[data-echar]').addEventListener('click', () => { menu.classList.add('oculto'); if (j.bot) this.quitarBot(id); else if (confirm(`¿Echar a ${j.nombre} de la sala?`)) this.socket.emit('admin:expulsar', { id }); });
  }

  // ---------- el modo elegido (abajo a la izquierda) ----------
  nombreMapa(sala) {
    const cat = sala.catalogo.find((m) => m.id === sala.modo);
    if (!cat || !cat.mapas) return 'Se adapta a los jugadores';
    const v = sala.ajustes[cat.mapas.clave];
    return (cat.mapas.opciones.find((o) => o.v === v) || { t: '?' }).t;
  }
  pintarElegido() {
    const sala = this.sala, cat = sala.catalogo.find((m) => m.id === sala.modo);
    $('v-elegido-nombre').textContent = corto(cat ? cat.nombre : sala.modoInfo.nombre);
    $('v-elegido-mapa').textContent = 'Mapa: ' + this.nombreMapa(sala);
    this.pintarFotoElegido();
    $('v-elegido-pista').textContent = this.soyAdmin() ? 'Toca para cambiar el modo o el mapa' : 'Solo el admin lo cambia · toca para pedir otro';
  }

  // ---------- ajustes del modo (abajo a la derecha) ----------
  pintarAjustes() {
    const sala = this.sala, admin = this.soyAdmin();
    const cat = sala.catalogo.find((m) => m.id === sala.modo);
    const claveMapa = cat && cat.mapas ? cat.mapas.clave : null;
    const lista = sala.modoInfo.ajustes.filter((a) => a.clave !== claveMapa && (!a.si || Object.entries(a.si).every(([k, v]) => sala.ajustes[k] === v)));      // si: solo sale con otro ajuste puesto
    $('v-ajustes-nota').textContent = admin ? '' : 'Solo el admin los cambia';
    if (!lista.length) { $('v-ajustes').innerHTML = '<p class="ayuda izq">Este modo no tiene ajustes.</p>'; return; }
    $('v-ajustes').innerHTML = lista.map((a) => {
      const ops = a.tipo === 'interruptor' ? [{ v: true, t: 'Sí' }, { v: false, t: 'No' }] : a.opciones;
      const k = Math.max(0, ops.findIndex((o) => o.v === sala.ajustes[a.clave]));
      return `<div class="v-aj"><small title="${esc(a.nombre)}">${esc(a.nombre)}</small><div class="v-aj-valor">
        <button data-clave="${a.clave}" data-paso="-1" ${admin ? '' : 'disabled'} aria-label="Anterior">‹</button>
        <span>${esc(ops[k].t)}</span>
        <button data-clave="${a.clave}" data-paso="1" ${admin ? '' : 'disabled'} aria-label="Siguiente">›</button></div></div>`;
    }).join('');
    $('v-ajustes').querySelectorAll('button[data-clave]').forEach((b) => b.addEventListener('click', () => {
      const a = lista.find((x) => x.clave === b.dataset.clave);
      const ops = a.tipo === 'interruptor' ? [{ v: true }, { v: false }] : a.opciones;
      const k = Math.max(0, ops.findIndex((o) => o.v === this.sala.ajustes[a.clave]));
      const nk = (k + Number(b.dataset.paso) + ops.length) % ops.length;
      this.socket.emit('admin:ajuste', { clave: a.clave, valor: ops[nk].v });
      sonido.clic();
    }));
  }

  // ---------- ¡TODO LISTO! ----------
  pintarListo() {
    if (!this.sala) return;
    const yo = this.yo(); if (!yo) return;
    const con = this.sala.jugadores.filter((j) => j.conectado && !j.bot);
    const n = con.filter((j) => j.listo).length;
    const b = $('v-listo');
    b.classList.toggle('si', !!yo.listo);
    let sub;
    if (this.finCuenta) {
      const s = Math.max(1, Math.ceil((this.finCuenta - performance.now()) / 1000));
      sub = `¡Todos listos! Empieza en ${s}…`;
      b.classList.add('cuenta');
    } else {
      b.classList.remove('cuenta');
      sub = n === con.length ? '¡Todos listos!' : `Empieza cuando estén todos listos (${n}/${con.length})`;
      if (yo.listo && n < con.length) sub += ' · toca para cancelar';
    }
    $('v-listo-txt').textContent = yo.listo ? '✓ ¡ESTOY LISTO!' : '¡TODO LISTO!';
    if ($('v-listo-sub').textContent !== sub) $('v-listo-sub').textContent = sub;
  }

  // ============================================================
  //  Ventanas
  // ============================================================
  abrirCapa(id) {
    this.cerrarCapa();
    this.cerrarDesp();
    this.capa = id;
    $(id).classList.remove('oculto');
    this.pantalla.classList.add('capa-abierta');
    sonido.clic();
  }
  cerrarCapa() {
    if (!this.capa) return;
    $(this.capa).classList.add('oculto');
    this.capa = null;
    this.infoModo = null;
    $('m-info').classList.add('oculto');
    this.pantalla.classList.remove('capa-abierta');
  }

  abrirModos() { this.vistaModos = 'lista'; this.abrirCapa('capa-modos'); this.pintarModos(); }

  // Dibujo de cada modo (el mismo de la explicación), hecho una vez como "foto"
  // Foto real del juego (public/modos/*.jpg) si la hay; si no, la ilustración
  fotoReal(clave) {
    if (!FOTOS_REALES) {
      FOTOS_REALES = new Set();
      fetch('modos/fotos.json').then((r) => r.json()).then((l) => { FOTOS_REALES = new Set(l); this.pintarFotoElegido(); if (this.capa === 'capa-modos') this.pintarModos(); }).catch(() => {});
    }
    return FOTOS_REALES.has(clave) ? `modos/${clave}.jpg` : '';
  }

  // Clip corto en movimiento (public/modos/mov/*.webp): del mapa elegido o, si no hay, del modo
  fotoViva(modo, mapa) {
    this.fotoReal('');      // (carga la lista la primera vez)
    for (const k of [mapa !== undefined ? `${modo}-${mapa}` : null, modo]) if (k && FOTOS_REALES.has('mov/' + k)) return `modos/mov/${k}.webp`;
    return this.fotoReal(modo);
  }

  // La foto del modo elegido, abajo a la izquierda
  pintarFotoElegido() {
    const img = $('v-foto-modo'), sala = this.sala; if (!img || !sala) return;
    const m = sala.catalogo.find((x) => x.id === sala.modo), url = this.fotoViva(sala.modo, m && m.mapas ? sala.ajustes[m.mapas.clave] : undefined);
    img.classList.toggle('oculto', !url); $('v-ilustracion').classList.toggle('oculto', !!url);
    if (url && img.dataset.url !== url) { img.dataset.url = url; img.src = url; }
  }

  fotoModo(id) {
    const real = this.fotoReal(id);
    if (real) return real;
    if (this.fotos.has(id)) return this.fotos.get(id);
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 272;
    const ctx = cv.getContext('2d');
    let url = '';
    try {
      for (let k = 0; k < 70; k++) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 320, 272); dibujarIlustracion(id, ctx, 320, 272, k / 60, 1 / 60); }
      url = cv.toDataURL('image/jpeg', 0.82);
    } catch { url = ''; }
    this.fotos.set(id, url);
    return url;
  }

  pintarModos() {
    const sala = this.sala, admin = this.soyAdmin(), yo = this.yo();
    const car = $('m-carrusel');
    $('m-info').classList.add('oculto');
    if (this.vistaModos === 'lista') {
      $('m-titulo').textContent = 'Minijuegos';
      $('m-sub').textContent = admin ? 'Toca uno para elegirlo (y luego su mapa)' : 'Solo el admin elige: toca uno para pedírselo';
      $('m-volver').classList.add('oculto');
      car.innerHTML = sala.catalogo.map((m) => {
        const piden = sala.jugadores.filter((j) => j.voto === m.id);
        const foto = this.fotoModo(m.id);
        return `<div class="m-carta ${m.id === sala.modo ? 'sel' : ''}">
          <button class="m-elegir" data-modo="${m.id}" ${m.disponible ? '' : 'disabled'}>
            <span class="m-foto-caja">${foto ? `<img src="${m.id === sala.modo ? this.fotoViva(m.id) : foto}" alt="">` : '<div class="m-foto"></div>'}</span>
            <span class="m-nombre">${esc(corto(m.nombre))}</span>
            <span class="m-tipo">${TIPOS[m.tipo] || ''}</span><span class="m-marcas">${m.id === sala.modo ? '<em class="m-marca">ELEGIDO</em>' : ''}${yo.voto === m.id ? '<em class="m-marca verde">LO PIDES</em>' : ''}${!m.disponible ? '<em class="m-marca">PRÓXIMAMENTE</em>' : ''}
              ${piden.map((j) => `<i class="m-pide" style="background:${j.color}" title="${esc(j.nombre)} lo pide"></i>`).join('')}</span>
          </button>
          <button class="m-interroga" data-info="${m.id}" aria-label="¿De qué va ${esc(corto(m.nombre))}?">?</button>
        </div>`;
      }).join('');
      car.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => this.tocarModo(b.dataset.modo)));
    } else {
      const m = sala.catalogo.find((x) => x.id === this.vistaModos);
      const actual = sala.modo === m.id ? sala.ajustes[m.mapas.clave] : undefined;
      $('m-titulo').textContent = 'Mapas · ' + corto(m.nombre);
      $('m-sub').textContent = 'Elige el mapa';
      $('m-volver').classList.remove('oculto');
      const foto = this.fotoModo(m.id);
      car.innerHTML = m.mapas.opciones.map((o, i) => `<div class="m-carta ${o.v === actual ? 'sel' : ''}">
          <button class="m-elegir" data-mapa="${i}">
            <span class="m-foto-caja">${(() => { const r = this.fotoReal(`${m.id}-${o.v}`); return r ? `<img src="${o.v === actual ? this.fotoViva(m.id, o.v) : r}" alt="" loading="lazy">` : foto ? `<img src="${foto}" alt="" style="filter:hue-rotate(${i * 55}deg) saturate(1.2)">` : '<div class="m-foto"></div>'; })()}</span>
            <span class="m-mapa-nombre">${/azar/.test(String(o.v)) ? '🎲' : ''}</span>
            <span class="m-nombre">${esc(o.t)}</span>
            <span class="m-marcas">${o.v === actual ? '<em class="m-marca">ELEGIDO</em>' : ''}</span>
          </button></div>`).join('');
      car.querySelectorAll('[data-mapa]').forEach((b) => b.addEventListener('click', () => {
        const o = m.mapas.opciones[Number(b.dataset.mapa)];
        this.elegirModo(m.id, () => this.socket.emit('admin:ajuste', { clave: m.mapas.clave, valor: o.v }));
        this.cerrarCapa();
        sonido.clic();
      }));
    }
    car.querySelectorAll('[data-info]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.verInfo(b.dataset.info); }));
  }

  tocarModo(id) {
    const sala = this.sala, m = sala.catalogo.find((x) => x.id === id);
    if (!m || !m.disponible) return;
    sonido.clic();
    if (this.soyAdmin()) {
      if (m.mapas) { this.vistaModos = id; this.pintarModos(); $('m-carrusel').scrollLeft = 0; return; }
      this.elegirModo(id);
      this.cerrarCapa();
      this.app.toast(`Modo: ${corto(m.nombre)}`);
    } else {
      const yo = this.yo();
      this.socket.emit('votar', { modo: id });
      this.cerrarCapa();
      this.app.toast(yo.voto === id ? 'Ya no lo pides' : `Le has pedido al admin: ${corto(m.nombre)}`);
    }
  }

  elegirModo(id, despues) {
    if (this.sala.modo === id) { if (despues) despues(); return; }
    this.socket.emit('admin:modo', { modo: id }, (r) => {
      if (r && !r.ok) { this.app.toast(r.error); return; }
      if (despues) despues();
    });
  }

  verInfo(id) {
    const sala = this.sala, m = sala.catalogo.find((x) => x.id === id);
    const info = INFO_MODOS[id] || { resumen: m.desc || '', puntos: [] };
    const caja = $('m-info');
    caja.innerHTML = `<div class="m-info-caja">
      <div class="capa-cab"><h3>${esc(corto(m.nombre))}</h3><button class="v-btn-icono" data-cerrar-info aria-label="Cerrar">✕</button></div>
      ${this.fotoViva(id) ? `<img class="m-info-foto" src="${this.fotoViva(id)}" alt="">` : '<canvas id="m-info-ilus"></canvas>'}
      <p>${esc(info.resumen)}</p>
      ${info.puntos && info.puntos.length ? `<ul>${info.puntos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    </div>`;
    caja.classList.remove('oculto');
    this.infoModo = id;
    caja.querySelector('[data-cerrar-info]').addEventListener('click', () => { caja.classList.add('oculto'); this.infoModo = null; });
    caja.addEventListener('click', (e) => { if (e.target === caja) { caja.classList.add('oculto'); this.infoModo = null; } }, { once: true });
    sonido.clic();
  }

  // ---------- la ilustración animada del modo elegido (y la de la explicación) ----------
  animar(ahora) {
    if (!this.visible) return;
    requestAnimationFrame((t) => this.animar(t));
    const dt = Math.min(0.05, (ahora - this.ultimo) / 1000);
    this.ultimo = ahora;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pinta = (c, modo) => {
      if (!c || !modo) return;
      const w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      try { dibujarIlustracion(modo, ctx, w, h, ahora / 1000, dt); } catch { /* nada */ }
    };
    if (this.sala && !this.capa && !$('v-ilustracion').classList.contains('oculto')) pinta($('v-ilustracion'), this.sala.modo);
    if (this.infoModo) pinta($('m-info-ilus'), this.infoModo);
  }

  // Cuando el admin activa las caras, a cada uno le sale una ventana para elegir quién es
  ventanaQuien(sala, yo) {
    let capa = $('capa-quien');
    const toca = sala.carasPandilla && !yo.quienElegido && !this.quienCerrado && PANDILLA.length;
    if (!sala.carasPandilla) this.quienCerrado = false;
    if (!toca) { if (capa) capa.remove(); return; }
    if (capa) return;
    capa = document.createElement('div');
    capa.id = 'capa-quien'; capa.className = 'capa-quien';
    capa.innerHTML = `<div class="caja-quien"><h2>📸 ¿Quién eres?</h2><p class="ayuda">Tu cara saldrá en tu muñeco en todos los juegos</p>
      <div class="rejilla-quien">${PANDILLA.map((p) => `<button data-q="${p.id}"><img src="caras/${p.id}.png" alt=""><span>${esc(p.nombre)}</span></button>`).join('')}</div>
      <button class="btn peq gris" data-q="">No salgo / ninguno</button></div>`;
    document.body.appendChild(capa);
    capa.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.q) this.socket.emit('quien', { valor: b.dataset.q });
      else this.quienCerrado = true;
      sonido.clic(); capa.remove();
    }));
  }
}
