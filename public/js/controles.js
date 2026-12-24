// ============================================================
//  controles.js — Joystick virtual + botones (multitáctil)
// ------------------------------------------------------------
//  Usamos "Pointer Events": cada dedo tiene su propio
//  pointerId, así que podemos seguir varios dedos a la vez:
//    - el primer dedo que toca la mitad IZQUIERDA es el joystick
//      (aparece justo donde pones el pulgar)
//    - los dedos que tocan un botón lo mantienen pulsado
//  Hay modos con VOLANTE en vez de joystick (coches de choque): se
//  gira con el pulgar y el botón de encima dice y cambia la marcha.
//  En el ordenador también funciona con teclado (para probar):
//    WASD / flechas = mover,  Espacio/J = botón A,
//    Shift/K = botón B,  L = botón C,  U = botón D
// ============================================================

import { mandos } from './mandos.js';

const RADIO_JOY = 55;     // px que puede alejarse el pomo
const ZONA_MUERTA = 0.12;  // movimientos muy pequeños no cuentan

const COLORES_BOTON = ['#ffd23f', '#ff5a8a', '#4cc9f0', '#ff9f1c', '#b388ff', '#7ae582'];
const TECLAS = {
  KeyW: 'arriba', ArrowUp: 'arriba', KeyS: 'abajo', ArrowDown: 'abajo',
  KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der',
  Space: 'a', KeyJ: 'a', ShiftLeft: 'b', ShiftRight: 'b', KeyK: 'b', KeyL: 'c', KeyQ: 'c', KeyU: 'd', KeyE: 'e', KeyO: 'f',
};

const TOPE = 105;           // grados que gira el volante hasta el tope
const VOLANTE = `<svg viewBox="0 0 200 200" aria-hidden="true">
  <circle cx="100" cy="100" r="86" fill="none" stroke="#0d0e16" stroke-width="27"/><circle cx="100" cy="100" r="86" fill="none" stroke="#33374a" stroke-width="20"/>
  <circle cx="100" cy="100" r="92" fill="none" stroke="#5a607a" stroke-width="2.5" opacity=".8"/>
  ${[[-62, 38], [62, 38], [142, 26], [218, 26]].map(([a, l]) => `<circle cx="100" cy="100" r="86" fill="none" stroke="#1b1d29" stroke-width="22" stroke-dasharray="${l * 1.5} 600" transform="rotate(${a - 90 - l / 2} 100 100)"/>`).join('')}
  <path d="M22 92 C50 84 62 88 74 90 L74 112 C60 114 48 116 24 112 Z M178 92 C150 84 138 88 126 90 L126 112 C140 114 152 116 176 112 Z M88 122 L112 122 L116 182 C106 186 94 186 84 182 Z" fill="#8d95ab" stroke="#0d0e16" stroke-width="4" stroke-linejoin="round"/>
  <circle cx="100" cy="103" r="31" fill="#1b1d29" stroke="#0d0e16" stroke-width="4"/><circle cx="100" cy="103" r="20" fill="#ff5a8a" stroke="#ffffff" stroke-width="3"/>
  <rect x="91" y="1" width="18" height="26" rx="4" fill="#ffd23f" stroke="#0d0e16" stroke-width="3"/></svg>`;

/** Letra del botón: la más grande que cabe dentro del círculo sin salirse */
const letra = (texto, tam) => Math.max(10, Math.min(16, (tam * 1.12) / Math.max(1, ...String(texto).split('\n').map((q) => q.length))));

export class Controles {
  constructor(raiz, alCambiar) {
    this.raiz = raiz;
    this.alCambiar = alCambiar;
    this.estado = { x: 0, y: 0, b: {} };
    this.joyId = null;
    this.joyCentro = { x: 0, y: 0 };
    this.dedosBoton = new Map();   // pointerId -> id del botón
    this.teclas = new Set();
    this.externos = new Set();     // botones que pulsa otro (el ratón en los modos de disparar)
    this.alternas = new Set();     // botones que se quedan puestos (la mirilla)
    this.teclasModo = {};
    this.raton = false;
    this.activo = false;

    // Elementos del joystick
    this.base = document.createElement('div'); this.base.className = 'joy-base oculto';
    this.pomo = document.createElement('div'); this.pomo.className = 'joy-pomo oculto';
    this.pista = document.createElement('div'); this.pista.className = 'joy-pista';
    this.pista.textContent = 'Pon el pulgar aquí para moverte';
    this.botonera = document.createElement('div'); this.botonera.className = 'botonera';
    // Volante y palanca de marchas (solo en los modos que lo piden)
    this.volante = document.createElement('div'); this.volante.className = 'volante oculto'; this.volante.innerHTML = VOLANTE;
    this.palanca = document.createElement('div'); this.palanca.className = 'palanca oculto';
    this.conVolante = false; this.marcha = 1; this.volId = null; this.volAng = 0; this.volAnt = 0;
    raiz.append(this.base, this.pomo, this.pista, this.botonera, this.volante, this.palanca);

    const opc = { passive: false };
    raiz.addEventListener('pointerdown', (e) => this.alBajar(e), opc);
    raiz.addEventListener('pointermove', (e) => this.alMover(e), opc);
    for (const tipo of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      raiz.addEventListener(tipo, (e) => this.alSubir(e), opc);
    }
    // Bloquear gestos del navegador (zoom, menú al mantener...)
    raiz.addEventListener('touchstart', (e) => e.preventDefault(), opc);
    raiz.addEventListener('touchmove', (e) => e.preventDefault(), opc);
    raiz.addEventListener('contextmenu', (e) => e.preventDefault());

    this.modo = '';
    window.addEventListener('keydown', (e) => this.alTecla(e, true));
    window.addEventListener('keyup', (e) => this.alTecla(e, false));
    window.addEventListener('blur', () => this.soltarTodo());
  }

  /** botones = [{id:'a', texto:'SALTAR'}, ...] (máximo 6 a la derecha)
   *   como: 'a'     -> hace lo mismo que otro botón
   *   lado: 'izq'   -> va a la izquierda (para disparar con la otra mano)
   *   alterna: true -> un toque lo pone y otro lo quita
   *  op = { teclas: { Space: 'b' }, raton: true } — teclas propias del modo y si se juega con ratón */
  configurar(botones, op = {}) {
    this.botonera.innerHTML = ''; this.modo = op.modo || ''; this.raiz.classList.toggle('zurdo', mandos.zurdo); const L = mandos.zurdo ? 'left' : 'right', N = mandos.zurdo ? 'right' : 'left';
    this.raiz.querySelectorAll('.boton-izq').forEach((el) => el.remove());
    this.teclasModo = op.teclas || {}; this.raton = !!op.raton;
    this.conVolante = !!op.volante; this.volante.classList.toggle('oculto', !this.conVolante); this.palanca.classList.toggle('oculto', !this.conVolante); this.ponerMarcha(1); this.girarVolante(0);
    this.externos.clear(); this.alternas.clear(); this.defs = new Map(botones.map((b) => [b.id, b]));
    this.pista.textContent = this.conVolante ? 'Pulgar en el volante: acelera y gira' : 'Pon el pulgar aquí para moverte';
    this.pista.classList.toggle('pista-volante', this.conVolante);
    this.estado.b = {};
    // Posiciones en arco, como en un mando: el principal abajo a la derecha y más grande
    const sitios = [
      { right: 0, bottom: 0, tam: 104 },
      { right: 116, bottom: 12, tam: 82 },
      { right: 30, bottom: 112, tam: 76 },
      { right: 128, bottom: 108, tam: 66 },
      { right: 214, bottom: 6, tam: 64 },     // 5º y 6º (el fútbol tiene SALTAR, SEGADA, PUNCH...)
      { right: 222, bottom: 92, tam: 58 },
    ];
    this.textosBoton = {};
    botones.filter((b) => b.lado === 'izq').forEach((b, i) => {
      const el = document.createElement('div'); el.className = 'boton-juego boton-izq'; el.dataset.boton = b.id; el.textContent = b.texto; el.style.top = `calc(50% - ${34 - i * 76 - (b.baja || 0)}px)`;
      this.textosBoton[b.id] = b.texto; this.raiz.appendChild(el);
    });
    botones.filter((b) => b.lado !== 'izq').slice(0, 6).forEach((b, i) => {
      const el = document.createElement('div');
      el.className = 'boton-juego';
      el.dataset.boton = b.id;
      el.textContent = b.texto;
      const s = sitios[i];
      Object.assign(el.style, {
        [L]: s.right + 'px', [N]: 'auto', bottom: s.bottom + 'px',
        width: s.tam + 'px', height: s.tam + 'px',
        backgroundColor: COLORES_BOTON[i],
        fontSize: letra(b.texto, s.tam) + 'px',
      });
      this.textosBoton[b.id] = b.texto;
      this.botonera.appendChild(el);
      this.estado.b[b.id] = false;
    });
    this.aplicarMandos();
  }

  /** Coloca los botones donde los ha puesto cada uno (ver mandos.js) */
  aplicarMandos() {
    this.raiz.querySelectorAll('[data-boton]').forEach((el) => {
      const p = mandos.de(this.modo, el.dataset.boton), k = (p?.k || 1) * mandos.tam;
      el.style.translate = p ? `${p.x}px ${p.y}px` : ''; el.style.scale = k !== 1 ? String(k) : '';
      // el tamaño general crece hacia dentro de la pantalla, no hacia fuera
      el.style.transformOrigin = p ? 'center' : mandos.zurdo ? '0% 100%' : '100% 100%';
    });
  }

  /**
   * Cambia el aspecto de los botones durante la partida.
   * estado = { b: {texto, recarga (0..1, lo que falta), apagado, resaltado}, ... }
   */
  actualizarBotones(estado) {
    if (!estado) return;
    if (typeof estado.pista === 'string') {
      // texto de ayuda del joystick (cambia según el puesto en la nave)
      this.pista.textContent = estado.pista || 'Pon el pulgar aquí para moverte';
    }
    for (const [id, e] of Object.entries(estado)) {
      if (id === 'pista') continue;
      const el = this.raiz.querySelector(`[data-boton="${id}"]`);
      if (!el) continue;
      el.style.display = e.oculto ? 'none' : '';
      if (e.oculto) continue;
      if (e.texto && this.textosBoton[id] !== e.texto) {
        this.textosBoton[id] = e.texto;
        el.textContent = e.texto;
        const tam = parseFloat(el.style.width) || 62;
        el.style.fontSize = letra(e.texto, tam) + 'px';
      }
      // recarga: un "quesito" oscuro que se va haciendo pequeño
      const rec = e.recarga || 0;
      el.style.backgroundImage = rec > 0.01 ? `conic-gradient(rgba(27,27,47,0.65) ${rec * 360}deg, transparent 0deg)` : 'none';
      el.classList.toggle('apagado', !!e.apagado);
      el.classList.toggle('resaltado', !!e.resaltado);
    }
  }

  /** tras cambiar los botones en mitad de la partida */
  reponer() { const z = mandos.zurdo; this.raiz.classList.toggle('zurdo', z); this.botonera.querySelectorAll('.boton-juego').forEach((el) => { const d = el.style.right !== 'auto' ? el.style.right : el.style.left; el.style.right = z ? 'auto' : d; el.style.left = z ? d : 'auto'; }); this.aplicarMandos(); }
  activar() { this.activo = true; this.pista.classList.remove('oculto'); }
  desactivar() { this.activo = false; this.soltarTodo(); }

  // ---------- dedos ----------
  alBajar(e) {
    if (!this.activo || this.editor) return;
    const boton = e.target.closest && e.target.closest('[data-boton]');
    if (this.raton && e.pointerType === 'mouse' && !boton) return;      // con ratón se apunta (motor3d.js)
    e.preventDefault();
    if (boton) {
      const def = this.defs?.get(boton.dataset.boton);
      if (def?.alterna) { this.alternar(def.id); return; }
      this.dedosBoton.set(e.pointerId, boton.dataset.boton);
      this.raiz.setPointerCapture?.(e.pointerId);
      this.recalcularBotones();
      return;
    }
    if (this.conVolante) {
      if (e.target.closest && e.target.closest('.palanca')) { this.ponerMarcha(-this.marcha); if (this.volId !== null) this.ponerEje(this.estado.x, -this.marcha); return; }
      if (this.volId !== null || !mandos.ladoMover(e.clientX)) return;
      // mientras el pulgar está en el volante, el coche acelera hacia donde diga la palanca
      this.volId = e.pointerId; this.raiz.setPointerCapture?.(e.pointerId); this.volAnt = this.anguloDedo(e); this.pista.classList.add('oculto'); this.volante.classList.add('cogido');
      this.ponerEje(this.estado.x, -this.marcha);
      return;
    }
    if (this.joyId === null && mandos.ladoMover(e.clientX)) {
      this.joyId = e.pointerId;
      this.raiz.setPointerCapture?.(e.pointerId);
      this.joyCentro = { x: e.clientX, y: e.clientY };
      this.colocar(this.base, e.clientX, e.clientY);
      this.colocar(this.pomo, e.clientX, e.clientY);
      this.base.classList.remove('oculto');
      this.pomo.classList.remove('oculto');
      this.pista.classList.add('oculto');
    }
  }

  alternar(id, v = !this.alternas.has(id)) { if (v === this.alternas.has(id)) return; if (v) this.alternas.add(id); else this.alternas.delete(id); this.recalcularBotones(); }
  // el ratón (o el propio modo) pulsa y suelta botones
  pulsar(id, v) { if (!this.activo) return; if (v) this.externos.add(id); else this.externos.delete(id); this.recalcularBotones(); }

  // ---------- volante ----------
  ponerMarcha(m) { this.marcha = m; this.palanca.innerHTML = m > 0 ? '<b>▲</b> ADELANTE' : '<b>▼</b> MARCHA ATRÁS'; this.palanca.classList.toggle('atras', m < 0); }
  girarVolante(g) { this.volAng = Math.max(-TOPE, Math.min(TOPE, g)); this.volante.firstElementChild.style.transform = `rotate(${this.volAng}deg)`; }
  anguloDedo(e) { const c = this.volante.getBoundingClientRect(), dx = e.clientX - (c.left + c.width / 2), dy = e.clientY - (c.top + c.height / 2); this.volX = e.clientX; this.volR = Math.hypot(dx, dy) / (c.width / 2); return Math.atan2(dy, dx) * 180 / Math.PI; }
  moverVolante(e) {
    e.preventDefault();
    const x0 = this.volX, a = this.anguloDedo(e); let d = a - this.volAnt; this.volAnt = a;
    while (d > 180) d -= 360; while (d < -180) d += 360;
    // cerca del centro el ángulo del dedo baila: ahí se gira moviéndolo a los lados
    if (this.volR < 0.42) d = (e.clientX - x0) * 1.5;
    this.girarVolante(this.volAng + d);
    const v = this.volAng / 80, x = Math.abs(v) < 0.05 ? 0 : Math.max(-1, Math.min(1, Math.sign(v) * Math.pow(Math.min(1, Math.abs(v)), 1.25)));
    this.ponerEje(x, -this.marcha);
  }
  // al soltarlo, vuelve solo al centro
  soltarVolante() {
    this.volId = null; this.volante.classList.remove('cogido'); this.ponerEje(0, 0);
    const volver = () => { if (this.volId !== null || Math.abs(this.volAng) < 1) { if (this.volId === null) this.girarVolante(0); return; } this.girarVolante(this.volAng * 0.78); requestAnimationFrame(volver); };
    volver();
  }

  alMover(e) {
    if (e.pointerId === this.volId) { this.moverVolante(e); return; }
    if (e.pointerId !== this.joyId) return;
    e.preventDefault();
    let dx = e.clientX - this.joyCentro.x;
    let dy = e.clientY - this.joyCentro.y;
    let d = Math.hypot(dx, dy);
    // Joystick "flotante": si el dedo se va muy lejos, la base le sigue
    if (d > RADIO_JOY * 1.6) {
      const exceso = d - RADIO_JOY * 1.6;
      this.joyCentro.x += (dx / d) * exceso;
      this.joyCentro.y += (dy / d) * exceso;
      this.colocar(this.base, this.joyCentro.x, this.joyCentro.y);
      dx = e.clientX - this.joyCentro.x; dy = e.clientY - this.joyCentro.y; d = Math.hypot(dx, dy);
    }
    const lim = Math.min(d, RADIO_JOY);
    const nx = d > 0 ? (dx / d) * lim : 0;
    const ny = d > 0 ? (dy / d) * lim : 0;
    this.colocar(this.pomo, this.joyCentro.x + nx, this.joyCentro.y + ny);
    let x = nx / RADIO_JOY, y = ny / RADIO_JOY;
    if (Math.hypot(x, y) < ZONA_MUERTA) { x = 0; y = 0; }
    this.ponerEje(x, y);
  }

  alSubir(e) {
    if (e.pointerId === this.volId) this.soltarVolante();
    if (e.pointerId === this.joyId) {
      this.joyId = null;
      this.base.classList.add('oculto');
      this.pomo.classList.add('oculto');
      this.ponerEje(0, 0);
    }
    if (this.dedosBoton.delete(e.pointerId)) this.recalcularBotones();
  }

  // ---------- teclado ----------
  alTecla(e, abajo) {
    const accion = this.teclasModo[e.code] || TECLAS[e.code];
    if (!accion || !this.activo || this.editor) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    e.preventDefault();
    if (abajo && e.repeat) return;
    if (this.defs?.get(accion)?.alterna) { if (abajo) this.alternar(accion); return; }
    if (abajo) this.teclas.add(accion); else this.teclas.delete(accion);
    if (['arriba', 'abajo', 'izq', 'der'].includes(accion)) {
      let x = (this.teclas.has('der') ? 1 : 0) - (this.teclas.has('izq') ? 1 : 0);
      let y = (this.teclas.has('abajo') ? 1 : 0) - (this.teclas.has('arriba') ? 1 : 0);
      const d = Math.hypot(x, y);
      if (d > 0) { x /= d; y /= d; }
      if (this.conVolante) { if (y) this.ponerMarcha(y < 0 ? 1 : -1); this.girarVolante(x * 75); }
      this.ponerEje(x, y);
    } else {
      this.recalcularBotones();
    }
  }

  // ---------- estado ----------
  recalcularBotones() {
    const pulsados = new Set([...this.dedosBoton.values()]);
    for (const t of this.teclas) pulsados.add(t);
    for (const t of this.externos) pulsados.add(t);
    for (const t of this.alternas) pulsados.add(t);
    for (const id of [...pulsados]) { const c = this.defs?.get(id)?.como; if (c) pulsados.add(c); }
    let cambio = false;
    for (const id of Object.keys(this.estado.b)) {
      const v = pulsados.has(id);
      if (this.estado.b[id] !== v) { this.estado.b[id] = v; cambio = true; }
      const el = this.botonera.querySelector(`[data-boton="${id}"]`);
      if (el) el.classList.toggle('pulsado', v);
    }
    this.raiz.querySelectorAll('.boton-izq').forEach((el) => el.classList.toggle('pulsado', pulsados.has(el.dataset.boton)));
    if (cambio) this.alCambiar(this.estado);
  }

  ponerEje(x, y) {
    x = Math.round(x * 100) / 100; // redondeamos para no mandar mensajes por cambios mínimos
    y = Math.round(y * 100) / 100;
    if (x === this.estado.x && y === this.estado.y) return;
    this.estado.x = x; this.estado.y = y;
    this.alCambiar(this.estado);
  }

  soltarTodo() {
    this.joyId = null; this.volId = null; this.volante.classList.remove('cogido'); this.girarVolante(0);
    this.dedosBoton.clear();
    this.teclas.clear(); this.externos.clear(); this.alternas.clear();
    this.base.classList.add('oculto');
    this.pomo.classList.add('oculto');
    this.estado.x = 0; this.estado.y = 0;
    for (const id of Object.keys(this.estado.b)) this.estado.b[id] = false;
    this.botonera.querySelectorAll('.pulsado').forEach((el) => el.classList.remove('pulsado'));
    this.alCambiar(this.estado);
  }

  colocar(el, x, y) { el.style.left = x + 'px'; el.style.top = y + 'px'; }
}
