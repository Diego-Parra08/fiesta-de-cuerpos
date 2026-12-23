// ============================================================
//  controles.js — Joystick virtual + botones (multitáctil)
// ------------------------------------------------------------
//  Usamos "Pointer Events": cada dedo tiene su propio
//  pointerId, así que podemos seguir varios dedos a la vez:
//    - el primer dedo que toca la mitad IZQUIERDA es el joystick
//      (aparece justo donde pones el pulgar)
//    - los dedos que tocan un botón lo mantienen pulsado
//  En el ordenador también funciona con teclado (para probar):
//    WASD / flechas = mover,  Espacio/J = botón A,
//    Shift/K = botón B,  L = botón C,  U = botón D
// ============================================================

const RADIO_JOY = 55;     // px que puede alejarse el pomo
const ZONA_MUERTA = 0.12;  // movimientos muy pequeños no cuentan

const COLORES_BOTON = ['#ffd23f', '#ff5a8a', '#4cc9f0', '#ff9f1c', '#b388ff', '#7ae582'];
const TECLAS = {
  KeyW: 'arriba', ArrowUp: 'arriba', KeyS: 'abajo', ArrowDown: 'abajo',
  KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der',
  Space: 'a', KeyJ: 'a', ShiftLeft: 'b', ShiftRight: 'b', KeyK: 'b', KeyL: 'c', KeyQ: 'c', KeyU: 'd', KeyE: 'e', KeyO: 'f',
};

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
    raiz.append(this.base, this.pomo, this.pista, this.botonera);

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
    this.botonera.innerHTML = '';
    this.raiz.querySelectorAll('.boton-izq').forEach((el) => el.remove());
    this.teclasModo = op.teclas || {}; this.raton = !!op.raton;
    this.externos.clear(); this.alternas.clear(); this.defs = new Map(botones.map((b) => [b.id, b]));
    this.pista.textContent = 'Pon el pulgar aquí para moverte';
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
      const el = document.createElement('div'); el.className = 'boton-juego boton-izq'; el.dataset.boton = b.id; el.textContent = b.texto; el.style.top = `calc(50% - ${34 - i * 76}px)`;
      this.textosBoton[b.id] = b.texto; this.raiz.appendChild(el);
    });
    botones.filter((b) => b.lado !== 'izq').slice(0, 6).forEach((b, i) => {
      const el = document.createElement('div');
      el.className = 'boton-juego';
      el.dataset.boton = b.id;
      el.textContent = b.texto;
      const s = sitios[i];
      Object.assign(el.style, {
        right: s.right + 'px', bottom: s.bottom + 'px',
        width: s.tam + 'px', height: s.tam + 'px',
        backgroundColor: COLORES_BOTON[i],
        fontSize: (b.texto.length > 6 ? 13 : 16) + 'px',
      });
      this.textosBoton[b.id] = b.texto;
      this.botonera.appendChild(el);
      this.estado.b[b.id] = false;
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
        el.style.fontSize = Math.max(10, Math.min(16, (tam / e.texto.length) * 1.3)) + 'px';
      }
      // recarga: un "quesito" oscuro que se va haciendo pequeño
      const rec = e.recarga || 0;
      el.style.backgroundImage = rec > 0.01 ? `conic-gradient(rgba(27,27,47,0.65) ${rec * 360}deg, transparent 0deg)` : 'none';
      el.classList.toggle('apagado', !!e.apagado);
      el.classList.toggle('resaltado', !!e.resaltado);
    }
  }

  activar() { this.activo = true; this.pista.classList.remove('oculto'); }
  desactivar() { this.activo = false; this.soltarTodo(); }

  // ---------- dedos ----------
  alBajar(e) {
    if (!this.activo) return;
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
    if (this.joyId === null && e.clientX < window.innerWidth * 0.55) {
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

  alMover(e) {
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
    if (!accion || !this.activo) return;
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
    this.joyId = null;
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
