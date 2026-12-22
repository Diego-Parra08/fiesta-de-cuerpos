// ============================================================
//  vestibulo.js — La pantalla de espera antes de jugar
// ------------------------------------------------------------
//  - Tu personaje animado (tócalo y salta) + accesorios
//  - Lista de jugadores repartidos en equipos
//      el admin puede ARRASTRAR a un jugador a otro equipo,
//      pulsar "aleatorio" y expulsar (✕)
//  - Modos de juego: TODOS pueden tocarlos para ver la explicación
//    (con un dibujo animado) y pedir a cuál quieren jugar.
//    El admin ve las peticiones y elige.
//  - Ajustes del modo (solo el admin los cambia)
// ============================================================

import { AnimPersonaje, dibujarPersonaje, retrato, SOMBREROS, CARAS, fotoCara } from './personaje.js';

// La pandilla (para ponerse su cara): se carga una vez y se precargan las fotos
let PANDILLA = [];
fetch('caras/pandilla.json').then((r) => r.json()).then((l) => { PANDILLA = l; l.forEach((p) => fotoCara(p.id)); }).catch(() => {});
import { sonido } from './audio.js';
import { EMOTES, DURACION_EMOTE } from './emotes.js';
import { INFO_MODOS, dibujarIlustracion } from './infoModos.js';

const $ = (id) => document.getElementById(id);

// Para escribir nombres en HTML sin peligro (que nadie se llame "<script>")
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export class Vestibulo {
  constructor(socket, app) {
    this.socket = socket;
    this.app = app;           // para saber mi id
    this.sala = null;
    this.arrastrando = null;
    this.renderPendiente = false;
    this.modoAbierto = null;   // el modo cuya explicación se está viendo

    // ---- previsualización de mi personaje ----
    this.preview = $('v-preview');
    this.anim = new AnimPersonaje();
    this.salto = { z: 0, vz: 0 };
    this.expr = 'feliz';
    this.exprHasta = 0;
    this.preview.addEventListener('pointerdown', () => this.tocarPreview());
    this.visible = false;

    $('v-aleatorio').addEventListener('click', () => this.socket.emit('admin:aleatorio'));
    $('v-caras').addEventListener('click', () => this.socket.emit('admin:caras', { activo: !this.sala?.carasPandilla }));
    $('v-empezar').addEventListener('click', () => {
      this.socket.emit('admin:empezar', {}, (r) => { if (r && !r.ok) this.app.toast(r.error); });
    });

    // Arrastrar jugadores (eventos globales para seguir el dedo)
    window.addEventListener('pointermove', (e) => this.moverArrastre(e));
    window.addEventListener('pointerup', (e) => this.soltarArrastre(e));
    window.addEventListener('pointercancel', () => this.cancelarArrastre());
    window.addEventListener('caraCargada', () => { if (this.visible && this.sala) { clearTimeout(this.tCara); this.tCara = setTimeout(() => this.render(this.sala), 150); } });
  }

  mostrar() {
    if (this.visible) return;
    this.visible = true;
    this.ultimo = performance.now();
    requestAnimationFrame((t) => this.animarPreview(t));
  }
  ocultar() { this.visible = false; this.cancelarArrastre(); }

  // En los modos con personajes, el dibujo muestra el futbolista, la camiseta y los guantes
  extrasFutbol(j) {
    if (!this.sala || !this.sala.modoInfo.personajes) return {};
    const eq = this.sala.modoInfo.equipos.find((e) => e.id === j.equipo);
    return { tipo: j.personaje, camiseta: eq ? eq.color : null, guantes: j.portero };
  }

  yo() { return this.sala?.jugadores.find((j) => j.id === this.app.miId); }
  soyAdmin() { return this.sala && this.sala.adminId === this.app.miId; }

  // ---------- el personaje del vestíbulo ----------
  tocarPreview() {
    if (this.salto.z > 0) return;
    this.salto.vz = 520;
    const exprs = ['susto', 'esfuerzo', 'mareo', 'celebra'];
    this.expr = exprs[Math.floor(Math.random() * exprs.length)];
    this.exprHasta = performance.now() + 1400;
    sonido.boing();
  }

  animarPreview(ahora) {
    if (!this.visible) return;
    requestAnimationFrame((t) => this.animarPreview(t));
    const dt = Math.min(0.05, (ahora - this.ultimo) / 1000);
    this.ultimo = ahora;
    const c = this.preview;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    // saltito
    if (this.salto.z > 0 || this.salto.vz > 0) {
      this.salto.vz -= 1500 * dt;
      this.salto.z = Math.max(0, this.salto.z + this.salto.vz * dt);
      if (this.salto.z === 0) this.salto.vz = 0;
    }
    if (ahora > this.exprHasta) this.expr = 'feliz';
    // emote de prueba (al tocar uno en la lista)
    const em = this.emotePrueba && (performance.now() - this.emotePrueba.t0) / 1000 < DURACION_EMOTE ? this.emotePrueba.id : null;
    this.anim.actualizar(dt, { z: this.salto.z, expr: this.expr, emote: em });

    this.animarIlustracion(ahora / 1000, dt, dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const yo = this.yo();
    if (!yo) return;
    const escala = (h - 10) / 190;
    ctx.translate(w / 2, h - 10);
    dibujarPersonaje(ctx, { ...yo, ...this.extrasFutbol(yo), anim: this.anim, z: this.salto.z / 2, expr: this.expr, escala, emote: em });
  }

  animarIlustracion(t, dt, dpr) {
    const c = document.getElementById('v-ilustracion');
    if (!c || !this.modoAbierto) return;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    dibujarIlustracion(this.modoAbierto, ctx, w, h, t, dt);
  }

  // ---------- pintar todo el vestíbulo ----------
  render(sala) {
    this.sala = sala;
    if (this.arrastrando) { this.renderPendiente = true; return; } // no romper el arrastre
    const admin = this.soyAdmin();
    const yo = this.yo();

    $('v-codigo').textContent = sala.codigo;
    $('v-num').textContent = `(${sala.jugadores.length}/10)`;

    // --- accesorios ---
    if (yo) {
      const fila = (tipo, lista, actual) => `
        <div class="fila-chips"><span class="etiqueta">${tipo === 'sombrero' ? 'Cabeza' : 'Cara'}</span>
          ${lista.map((o) => `<button class="chip ${o.id === actual ? 'sel' : ''}" data-tipo="${tipo}" data-valor="${o.id}">${o.texto}</button>`).join('')}
        </div>`;
      let extra = '';
      const pers = sala.modoInfo.personajes;
      if (pers) {
        // Modos con personajes (fútbol): elegir futbolista y ofrecerse de portero
        const elegido = pers.find((p) => p.id === yo.personaje);
        extra = `<div class="fila-chips"><span class="etiqueta">Futbolista</span>
            <button class="chip ${!yo.personaje ? 'sel' : ''}" data-personaje="">Al azar</button>
            ${pers.map((p) => `<button class="chip ${p.id === yo.personaje ? 'sel' : ''}" data-personaje="${p.id}">${esc(p.nombre)}</button>`).join('')}
          </div>
          <p class="ayuda izq">${elegido ? `<b>${esc(elegido.poder)}:</b> ${esc(elegido.desc)}` : 'Te tocará uno al azar.'}</p>
          <div class="fila-chips"><span class="etiqueta">Portero (en partidos de más de 1 contra 1)</span>
            <button class="chip ${yo.portero ? 'sel' : ''}" id="v-portero">${yo.portero ? '¡Quiero ser portero! (quitar)' : 'Quiero ser portero'}</button>
          </div>`;
      }
      // Emotes: 4 favoritos de la colección (los que salen directos en la partida)
      const favs = this.emotesPend || yo.emotes || [];
      const filaEmotes = `<div class="fila-chips"><span class="etiqueta">Tus emotes (elige 4: ${favs.length}/4) · los demás salen en «Más»</span>
          ${EMOTES.map((e) => {
            const n = favs.indexOf(e.id);
            return `<button class="chip emote-chip ${n >= 0 ? 'sel' : ''}" data-emote="${e.id}">${n >= 0 ? `<b>${n + 1}</b> ` : ''}${e.id === '67' ? '67' : `${e.emoji} ${e.nombre}`}</button>`;
          }).join('')}
        </div>`;
      const filaQuien = sala.carasPandilla && PANDILLA.length ? `<div class="fila-chips"><span class="etiqueta">¿Quién eres? (tu cara sale en el muñeco)</span>
          ${PANDILLA.map((p) => `<button class="chip chip-cara ${p.id === yo.quien ? 'sel' : ''}" data-quien="${p.id}"><img src="caras/${p.id}.png" alt="">${esc(p.nombre)}</button>`).join('')}
          <button class="chip ${!yo.quien ? 'sel' : ''}" data-quien="">Ninguno</button>
        </div>` : '';
      const TRAJES_V = [['samurai', '⚔️ Samurái'], ['rey', '👑 Rey'], ['superheroe', '🦸 Superhéroe'], ['monje', '🧘 Monje galáctico'], ['vikingo', '🪓 Vikingo'], ['pirata', '🏴‍☠️ Pirata'], ['astronauta', '🚀 Astronauta'], ['ninja', '🥷 Ninja'], ['mago', '🧙 Mago'], ['gladiador', '🛡️ Gladiador'], ['vaquero', '🤠 Vaquero']];
      const filaTraje = sala.modo === 'bandera' ? `<div class="fila-chips"><span class="etiqueta">Tu traje en Captura la bandera</span>
          <button class="chip ${!yo.traje ? 'sel' : ''}" data-traje="">🎲 Al azar</button>
          ${TRAJES_V.map(([id, t]) => `<button class="chip ${id === yo.traje ? 'sel' : ''}" data-traje="${id}">${t}</button>`).join('')}
        </div>` : '';
      $('v-accesorios').innerHTML = filaQuien + filaTraje + extra + fila('sombrero', SOMBREROS, yo.sombrero) + fila('cara', CARAS, yo.cara) + filaEmotes;
      $('v-accesorios').querySelectorAll('[data-traje]').forEach((b) => b.addEventListener('click', () => {
        this.socket.emit('traje', { valor: b.dataset.traje || null }); sonido.clic();
      }));
      $('v-accesorios').querySelectorAll('[data-quien]').forEach((b) => b.addEventListener('click', () => {
        this.socket.emit('quien', { valor: b.dataset.quien || null }); sonido.clic();
      }));
      this.ventanaQuien(sala, yo);
      $('v-accesorios').querySelectorAll('[data-emote]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.emote;
        const lista = [...(this.emotesPend || yo.emotes || [])];
        const k = lista.indexOf(id);
        if (k >= 0) lista.splice(k, 1); else if (lista.length < 4) lista.push(id);
        this.emotePrueba = { id, t0: performance.now() };   // tu personaje lo hace para que lo veas
        sonido.clic();
        if (lista.length === 4) { this.emotesPend = null; this.socket.emit('emotes', lista); }
        else this.emotesPend = lista;
        this.render(this.sala);
      }));
      $('v-accesorios').querySelectorAll('[data-personaje]').forEach((b) => b.addEventListener('click', () => {
        this.socket.emit('personaje', { id: b.dataset.personaje || null });
        sonido.clic();
      }));
      $('v-portero')?.addEventListener('click', () => { this.socket.emit('portero', { quiere: !yo.portero }); sonido.clic(); });
      $('v-accesorios').querySelectorAll('.chip[data-tipo]').forEach((b) => b.addEventListener('click', () => {
        this.socket.emit('accesorio', { tipo: b.dataset.tipo, valor: b.dataset.valor });
        sonido.clic();
      }));
    }

    // --- jugadores por equipos ---
    const equipos = sala.modoInfo.equipos.length
      ? sala.modoInfo.equipos
      : [{ id: null, nombre: 'Jugadores', color: '#ffffff' }];
    $('v-equipos').innerHTML = equipos.map((e) => `
      <div class="equipo" data-equipo="${e.id ?? ''}" style="background: ${e.color}22">
        <h4 style="color:${e.color}">${esc(e.nombre)}</h4>
        ${sala.jugadores.filter((j) => (e.id === null ? true : j.equipo === e.id)).map((j) => this.htmlJugador(j, admin)).join('')}
      </div>`).join('');
    $('v-equipos').querySelectorAll('.jugador').forEach((el) => {
      const j = sala.jugadores.find((x) => x.id === el.dataset.id);
      retrato(el.querySelector('canvas'), { ...j, ...this.extrasFutbol(j) });
      if (admin && sala.modoInfo.equipos.length) {
        el.addEventListener('pointerdown', (e) => this.empezarArrastre(e, el));
      }
    });
    $('v-equipos').querySelectorAll('.expulsar').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const j = sala.jugadores.find((x) => x.id === b.dataset.id);
      if (j && confirm(`¿Expulsar a ${j.nombre}?`)) this.socket.emit('admin:expulsar', { id: j.id });
    }));
    $('v-ayuda-equipos').textContent = admin && sala.modoInfo.equipos.length
      ? 'Arrastra a un jugador para cambiarlo de equipo' : '';
    $('v-aleatorio').classList.toggle('oculto', !admin || !sala.modoInfo.equipos.length);
    $('v-caras').classList.toggle('oculto', !admin);
    $('v-caras').textContent = sala.carasPandilla ? '📸 Caras de la pandilla: SÍ' : '📸 Caras de la pandilla: NO';
    $('v-caras').classList.toggle('gris', !sala.carasPandilla);

    // --- modos: lista + explicación del que está abierto ---
    if (!this.modoAbierto) this.modoAbierto = sala.modo;
    this.renderModos();

    // --- ajustes ---
    $('v-ajustes').innerHTML = sala.modoInfo.ajustes.map((a) => {
      const actual = sala.ajustes[a.clave];
      const opciones = a.tipo === 'interruptor'
        ? [{ v: true, t: 'Sí' }, { v: false, t: 'No' }]
        : a.opciones;
      return `<div class="fila-chips"><span class="etiqueta">${esc(a.nombre)}</span>
        ${opciones.map((o) => `<button class="chip ${o.v === actual ? 'sel' : ''}" ${admin ? '' : 'disabled'}
           data-clave="${a.clave}" data-valor='${JSON.stringify(o.v)}'>${esc(o.t)}</button>`).join('')}
      </div>`;
    }).join('');
    $('v-ajustes').querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
      this.socket.emit('admin:ajuste', { clave: b.dataset.clave, valor: JSON.parse(b.dataset.valor) });
    }));

    // --- pie ---
    $('v-empezar').classList.toggle('oculto', !admin);
    $('v-espera').classList.toggle('oculto', admin);
  }

  renderModos() {
    const sala = this.sala;
    const admin = this.soyAdmin();
    const yo = this.yo();
    const quienPide = (id) => sala.jugadores.filter((j) => j.voto === id);

    $('v-modos').innerHTML = sala.catalogo.map((m) => {
      const piden = quienPide(m.id);
      const info = INFO_MODOS[m.id] || { resumen: '' };
      return `<button class="modo ${m.id === sala.modo ? 'sel' : ''} ${m.id === this.modoAbierto ? 'abierto' : ''}" data-modo="${m.id}">
        <b>${esc(m.nombre)}</b>
        ${m.id === sala.modo ? '<em class="marca">ELEGIDO</em>' : ''}
        ${!m.disponible ? '<em class="marca gris">PRÓXIMAMENTE</em>' : ''}
        <span>${esc(info.resumen)}</span>
        ${piden.length ? `<span class="piden">${piden.map((j) => `<i style="background:${j.color}"></i>`).join('')}
          ${piden.length === 1 ? `${esc(piden[0].nombre)} lo pide` : `${piden.length} lo piden`}</span>` : ''}
      </button>`;
    }).join('');
    $('v-modos').querySelectorAll('.modo').forEach((b) => b.addEventListener('click', () => {
      this.modoAbierto = b.dataset.modo;
      sonido.clic();
      this.renderModos();
    }));

    // Detalle del modo abierto
    const m = sala.catalogo.find((x) => x.id === this.modoAbierto) || sala.catalogo[0];
    const info = INFO_MODOS[m.id] || { puntos: [] };
    const pedido = yo && yo.voto === m.id;
    const piden = quienPide(m.id);
    $('v-detalle').innerHTML = `
      <canvas id="v-ilustracion" class="ilustracion"></canvas>
      <h3>${esc(m.nombre)}</h3>
      <ul>${info.puntos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      ${piden.length ? `<p class="ayuda">Lo piden: ${piden.map((j) => esc(j.nombre)).join(', ')}</p>` : ''}
      <div class="acciones">
        ${!m.disponible ? '<p class="ayuda">Este modo llegará en una próxima fase.</p>' : `
          <button class="btn peq ${pedido ? 'gris' : ''}" id="v-pedir">${pedido ? 'Ya lo has pedido (quitar)' : '¡Quiero jugar a este!'}</button>
          ${admin && m.id !== sala.modo ? '<button class="btn peq" id="v-elegir">Elegir este modo</button>' : ''}`}
      </div>`;
    $('v-pedir')?.addEventListener('click', () => { this.socket.emit('votar', { modo: m.id }); sonido.clic(); });
    $('v-elegir')?.addEventListener('click', () => { this.socket.emit('admin:modo', { modo: m.id }); sonido.clic(); });
  }

  // Cuando el admin activa las caras, a cada uno le sale una ventana para elegir quién es
  ventanaQuien(sala, yo) {
    let capa = $('capa-quien');
    const toca = sala.carasPandilla && !yo.quien && !this.quienCerrado && PANDILLA.length;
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

  htmlJugador(j, admin) {
    const esAdmin = j.id === this.sala.adminId;
    const yo = j.id === this.app.miId;
    const clases = ['jugador'];
    if (!j.conectado) clases.push('desconectado');
    if (yo) clases.push('yo');
    if (admin && this.sala.modoInfo.equipos.length) clases.push('arrastrable');
    return `<div class="${clases.join(' ')}" data-id="${j.id}">
      <canvas></canvas>
      <span class="nombre" style="color:${j.color}">${esc(j.nombre)}</span>
      ${esAdmin ? '<span class="corona" title="Admin">♛</span>' : ''}
      ${j.portero && this.sala.modoInfo.personajes ? '<small title="Quiere ser portero">🧤</small>' : ''}
      ${!j.conectado ? '<small>sin conexión</small>' : ''}
      ${admin && !yo ? `<button class="expulsar" data-id="${j.id}">✕</button>` : ''}
    </div>`;
  }

  // ---------- arrastrar jugadores entre equipos (con el dedo) ----------
  empezarArrastre(e, el) {
    if (e.target.closest('.expulsar')) return;
    this.arrastrando = { id: el.dataset.id, el, x0: e.clientX, y0: e.clientY, activo: false, fantasma: null, pointerId: e.pointerId };
  }

  moverArrastre(e) {
    const a = this.arrastrando;
    if (!a || e.pointerId !== a.pointerId) return;
    if (!a.activo) {
      if (Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 8) return;
      a.activo = true;
      a.fantasma = a.el.cloneNode(true);
      a.fantasma.classList.add('fantasma-arrastre');
      a.fantasma.style.width = a.el.offsetWidth + 'px';
      // el canvas clonado sale vacío: copiamos el dibujo
      const origen = a.el.querySelector('canvas'), copia = a.fantasma.querySelector('canvas');
      copia.width = origen.width; copia.height = origen.height;
      copia.getContext('2d').drawImage(origen, 0, 0);
      document.body.appendChild(a.fantasma);
      a.el.style.opacity = '0.3';
    }
    a.fantasma.style.left = e.clientX + 'px';
    a.fantasma.style.top = e.clientY + 'px';
    document.querySelectorAll('.equipo.destino').forEach((x) => x.classList.remove('destino'));
    this.equipoBajo(e.clientX, e.clientY)?.classList.add('destino');
  }

  equipoBajo(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.closest ? el.closest('.equipo') : null;
  }

  soltarArrastre(e) {
    const a = this.arrastrando;
    if (!a || e.pointerId !== a.pointerId) return;
    if (a.activo) {
      const destino = this.equipoBajo(e.clientX, e.clientY);
      if (destino && destino.dataset.equipo) {
        this.socket.emit('admin:equipo', { id: a.id, equipo: destino.dataset.equipo });
        sonido.clic();
      }
    }
    this.cancelarArrastre();
  }

  cancelarArrastre() {
    const a = this.arrastrando;
    if (!a) return;
    a.fantasma?.remove();
    a.el.style.opacity = '';
    document.querySelectorAll('.equipo.destino').forEach((x) => x.classList.remove('destino'));
    this.arrastrando = null;
    if (this.renderPendiente) { this.renderPendiente = false; this.render(this.sala); }
  }
}
