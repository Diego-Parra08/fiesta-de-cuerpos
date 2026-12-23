// ============================================================
//  vestibulo3d.js — Los personajes 3D del vestíbulo
// ------------------------------------------------------------
//  UN solo <canvas> WebGL encima de toda la pantalla (sin recibir
//  toques). Cada hueco de la página que quiere un muñeco (tu
//  personaje en grande, los de cada equipo en pequeño) es un <div>
//  vacío: cada fotograma se dibuja su muñeco justo en el rectángulo
//  de ese <div> (con "scissor"). Así hay un solo WebGL para todos.
//
//  · Arrastrar el dedo encima de un muñeco lo hace girar
//  · Tocar sin arrastrar -> visor.alTocar(id)
//  · Bailes y emotes en 3D (avatar3d.js)
// ============================================================

import { THREE, crearAvatar, vestirAvatar, animarAvatar, liberarAvatar } from './avatar3d.js';
import { calidad } from './calidad.js';
import { emoteInfo, DURACION_EMOTE } from './emotes.js';

const CAJA = new THREE.Box3();
const SEP = 14;  // metros entre muñecos (en fila hacia un lado: fuera de la vista de los demás) dentro de la escena (para que no se vean unos a otros)

// "Habitación" suave para los reflejos y la luz ambiente (como un estudio de fotos)
function entornoEstudio(renderer) {
  const esc = new THREE.Scene();
  const geoE = new THREE.SphereGeometry(20, 32, 16);
  const col = [];
  const p = geoE.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const y = p.getY(k) / 20;
    const c = new THREE.Color(0x2a2a4a).lerp(new THREE.Color(0xfff1e0), Math.max(0, y) * 0.9).lerp(new THREE.Color(0x4a3a6a), Math.max(0, -y) * 0.6);
    col.push(c.r, c.g, c.b);
  }
  geoE.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  esc.add(new THREE.Mesh(geoE, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (x, y, z, w, h, c, k) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 1, 0); esc.add(o); };
  panel(8, 9, 6, 8, 6, 0xffffff, 3.2);      // ventana grande delante-derecha
  panel(-9, 5, -6, 6, 6, 0xbfd8ff, 1.6);    // luz azulada detrás
  panel(2, 14, -8, 10, 3, 0xffe0c0, 1.5);   // techo
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(esc, 0.035).texture;
  pm.dispose();
  return env;
}

function texturaSombra() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const gr = c.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

// Bocadillo con el emoji (sprite encima de la cabeza)
const cacheBocadillo = new Map();
function texturaBocadillo(id) {
  if (cacheBocadillo.has(id)) return cacheBocadillo.get(id);
  const e = emoteInfo(id);
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 150;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffffff'; c.strokeStyle = '#1b1b2f'; c.lineWidth = 7;
  c.beginPath(); c.roundRect(8, 8, 144, 108, 34); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(62, 112); c.lineTo(80, 142); c.lineTo(98, 112); c.closePath(); c.fill(); c.stroke();
  c.fillRect(64, 104, 32, 12);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (!e || e.id === '67') { c.fillStyle = '#1b1b2f'; c.font = 'bold 62px "Trebuchet MS", sans-serif'; c.fillText(e ? '67' : '?', 80, 64); }
  else { c.font = '70px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.fillText(e.emoji, 80, 66); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  cacheBocadillo.set(id, t);
  return t;
}

export class Visor3D {
  constructor(padre = document.body) {
    this.padre = padre;
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'visor3d';
    padre.appendChild(this.canvas);
    this.ok = true;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { this.ok = false; console.warn('Sin WebGL en el vestíbulo', e); return; }
    const R = this.renderer;
    this.calidadGrafica();
    R.setClearColor(0x000000, 0);
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.05;
    R.autoClear = false;
    this.escena = new THREE.Scene();
    this.escena.environment = entornoEstudio(R);
    this.escena.environmentIntensity = 0.55;
    // luces de estudio: principal, de relleno y de contorno
    this.escena.add(new THREE.HemisphereLight(0xfff4e6, 0x30304a, 0.7));
    const clave = new THREE.DirectionalLight(0xfff0dc, 2.4); clave.position.set(5, 7, 4); this.escena.add(clave);
    const relleno = new THREE.DirectionalLight(0xb8d0ff, 0.8); relleno.position.set(3, 2, -5); this.escena.add(relleno);
    const contorno = new THREE.DirectionalLight(0xffffff, 1.6); contorno.position.set(-6, 5, 0); this.escena.add(contorno);
    this.camara = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
    this.texSombra = texturaSombra();
    this.avatares = new Map();     // id -> { holder, g, clave, giro, vgiro, emote, tEmote, salto, sitio }
    this.huecos = new Map();       // elemento -> { id, grande }
    this.libres = [];
    this.siguienteSitio = 0;
    this.visible = false;
    this.alTocar = null;
    this.ultimo = performance.now();
    this.bucle = (t) => this.fotograma(t);
  }

  // resolución de los muñecos según la calidad elegida (o la que haya aguantado el móvil en la partida)
  calidadGrafica() { const n = calidad.modo === 'alta' ? 2 : calidad.modo === 'baja' ? 1 : calidad.modo === 'media' ? 1.5 : calidad.paso >= 4 ? 1.1 : calidad.paso >= 2 ? 1.5 : 2; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, n)); this.canvas.width = 0; }

  mostrar() { if (!this.ok) return; this.calidadGrafica(); this.visible = true; this.canvas.classList.remove('oculto'); this.ultimo = performance.now(); requestAnimationFrame(this.bucle); }
  ocultar() { this.visible = false; if (this.canvas) this.canvas.classList.add('oculto'); }

  // ---------- los jugadores de la sala ----------
  // lista: [{ id, color, nombre, quien, sombrero, cara, traje, acento, tinte, baile }]
  ponerJugadores(lista) {
    if (!this.ok) return;
    const vistos = new Set();
    for (const j of lista) {
      vistos.add(j.id);
      let a = this.avatares.get(j.id);
      const claveCuerpo = [j.color, j.quien || '', j.nombre].join('|');
      const claveRopa = [j.traje || '', j.acento, j.tinte, j.sombrero || '', j.cara || ''].join('|');
      if (!a || a.claveCuerpo !== claveCuerpo) {
        if (a) { a.holder.remove(a.g); liberarAvatar(a.g); }
        const g = crearAvatar({ calidad: this.calidad || 'alta', ligero: j.id !== '__yo__', color: j.color, nombre: j.nombre, semilla: j.nombre, quien: j.quien, conNombre: false, traje: j.traje, acento: j.acento, tinte: j.tinte, sombrero: j.sombrero, cara: j.cara });
        if (!a) {
          const holder = new THREE.Group();
          const sitio = this.libres.length ? this.libres.pop() : this.siguienteSitio++;
          holder.position.set(0, 0, sitio * SEP);
          const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: this.texSombra, transparent: true, depthWrite: false }));
          sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.004; holder.add(sombra);
          const bocadillo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
          bocadillo.scale.set(0.62, 0.58, 1); bocadillo.position.y = 2.32; bocadillo.visible = false; bocadillo.renderOrder = 10; holder.add(bocadillo);
          this.escena.add(holder);
          a = { holder, sombra, bocadillo, sitio, giro: 0, vgiro: 0, emote: null, tEmote: 0, salto: 0 };
          this.avatares.set(j.id, a);
        }
        a.g = g; a.claveCuerpo = claveCuerpo; a.claveRopa = claveRopa;
        a.holder.add(g);
      } else if (a.claveRopa !== claveRopa) {
        vestirAvatar(a.g, j.traje, { acento: j.acento, tinte: j.tinte, sombrero: j.sombrero, cara: j.cara });
        a.claveRopa = claveRopa;
      }
      a.baile = j.baile || null;
    }
    for (const [id, a] of this.avatares) {
      if (vistos.has(id)) continue;
      this.escena.remove(a.holder); liberarAvatar(a.g);
      this.libres.push(a.sitio);
      this.avatares.delete(id);
    }
  }

  emote(id, emote) {
    const a = this.avatares.get(id);
    if (!a) return;
    a.emote = emote; a.tEmote = 0;
    a.bocadillo.material.map = texturaBocadillo(emote); a.bocadillo.material.needsUpdate = true;
  }
  saltar(id) { const a = this.avatares.get(id); if (a && a.salto <= 0) a.salto = 0.0001; }

  // ---------- huecos de la página donde va un muñeco ----------
  atar(el, id, op = {}) {
    if (!this.ok) return;
    const viejo = this.huecos.get(el);
    this.huecos.set(el, { id, grande: !!op.grande, cara: !!op.cara });
    if (viejo) return;
    el.classList.add('hueco3d');
    el.addEventListener('pointerdown', (e) => {
      const h = this.huecos.get(el); if (!h) return;
      const a = this.avatares.get(h.id); if (!a) return;
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      const ini = { x: e.clientX, y: e.clientY, t: performance.now(), giro: a.giro, ultX: e.clientX, ultT: performance.now(), movido: false };
      a.arrastrando = true; a.vgiro = 0;
      const mover = (ev) => {
        const dx = ev.clientX - ini.x;
        if (Math.abs(dx) > 6 || Math.abs(ev.clientY - ini.y) > 6) ini.movido = true;
        const w = Math.max(60, el.clientWidth);
        a.giro = ini.giro + dx / w * Math.PI * 1.6;
        const ahora = performance.now();
        if (ahora > ini.ultT) a.vgiro = ((ev.clientX - ini.ultX) / w * Math.PI * 1.6) / ((ahora - ini.ultT) / 1000);
        ini.ultX = ev.clientX; ini.ultT = ahora;
      };
      const soltar = (ev) => {
        el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', soltar); el.removeEventListener('pointercancel', soltar);
        a.arrastrando = false;
        if (performance.now() - ini.ultT > 80) a.vgiro = 0;
        if (!ini.movido && ev.type === 'pointerup' && this.alTocar) this.alTocar(h.id, el);
      };
      el.addEventListener('pointermove', mover); el.addEventListener('pointerup', soltar); el.addEventListener('pointercancel', soltar);
    });
  }
  // coger / soltar un muñeco (el admin lo arrastra a otro equipo)
  coger(el, si) { const h = this.huecos.get(el), a = h && this.avatares.get(h.id); if (!a) return; h.cogido = si; a.colgado = si ? { vx: 0 } : null; a.balanceo = 0; if (!si) a.salto = 0.0001; }
  mecer(el, vx) { const h = this.huecos.get(el), a = h && this.avatares.get(h.id); if (a && a.colgado) a.colgado.vx = vx; }
  // olvida los huecos que ya no están en la página
  limpiarHuecos() {
    for (const el of [...this.huecos.keys()]) if (!el.isConnected) this.huecos.delete(el);
  }

  // ---------- cada fotograma ----------
  fotograma(ahora) {
    if (!this.visible) return;
    requestAnimationFrame(this.bucle);
    const dt = Math.min(0.05, (ahora - this.ultimo) / 1000);
    this.ultimo = ahora;
    const R = this.renderer, cv = this.canvas;
    const caja = this.canvas.getBoundingClientRect();
    const W = Math.round(caja.width), H = Math.round(caja.height), OX = caja.left, OY = caja.top;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * R.getPixelRatio()) || cv.height !== Math.round(H * R.getPixelRatio())) R.setSize(W, H, false);
    R.setScissorTest(false); R.clear(); R.setScissorTest(true);

    // animar a todos (aunque no se vean, que sigan el ritmo)
    for (const a of this.avatares.values()) {
      if (a.emote) { a.tEmote += dt; if (a.tEmote > DURACION_EMOTE) a.emote = null; }
      if (a.salto > 0) { a.salto += dt * 2.2; if (a.salto >= 1) a.salto = 0; }
      if (!a.arrastrando && Math.abs(a.vgiro) > 0.01) { a.giro += a.vgiro * dt; a.vgiro *= Math.pow(0.04, dt); }
      a.g.rotation.y = a.giro;
      animarAvatar(a.g, dt, { baile: a.baile, emote: a.emote, tEmote: a.tEmote, salto: a.salto });
      // el admin lo lleva cogido: se balancea y patalea en el aire
      if (a.colgado) {
        const J = a.g.userData.J, q = performance.now() / 1000; a.balanceo = (a.balanceo || 0) * 0.86 + (a.colgado.vx || 0) * 0.14; a.colgado.vx *= 0.8;
        a.g.rotation.x = Math.max(-0.7, Math.min(0.7, a.balanceo)) + Math.sin(q * 5) * 0.05;
        J.hombroI.rotation.set(-0.35, 0, 2.7 + Math.sin(q * 11) * 0.15); J.hombroD.rotation.set(0.35, 0, 2.7 + Math.cos(q * 11) * 0.15);
        J.musloI.rotation.set(0, 0, 0.5 * Math.sin(q * 13) + 0.2); J.musloD.rotation.set(0, 0, -0.5 * Math.sin(q * 13) + 0.2);
        J.rodillaI.rotation.z = -0.6 - 0.4 * Math.sin(q * 13); J.rodillaD.rotation.z = -0.6 + 0.4 * Math.sin(q * 13);
        if (a.g.userData.real) a.g.userData.real.actualizar();
      } else if (a.g.rotation.x) a.g.rotation.x = 0;
      // lo que ocupa el muñeco (cada pocos fotogramas, suavizado)
      a.nCaja = (a.nCaja || 0) + 1;
      if (a.nCaja % 4 === 1 || !a.encuadre) {
        a.holder.updateMatrixWorld(true);
        CAJA.setFromObject(a.g);
        const obj = { cy: (CAJA.min.y + CAJA.max.y) / 2, cz: (CAJA.min.z + CAJA.max.z) / 2 - a.holder.position.z, alto: CAJA.max.y - Math.min(0, CAJA.min.y), ancho: CAJA.max.z - CAJA.min.z };
        if (!a.encuadre) a.encuadre = obj;
        else for (const k in obj) a.encuadre[k] += (obj[k] - a.encuadre[k]) * Math.min(1, dt * 4 * 4);
      }
      const vis = !!a.emote;
      a.bocadillo.visible = vis;
      if (vis) { const k = Math.min(1, a.tEmote / 0.15) * Math.min(1, (DURACION_EMOTE - a.tEmote) / 0.3); a.bocadillo.scale.set(0.62 * k, 0.58 * k, 1); a.bocadillo.position.y = 2.32 + Math.sin(a.tEmote * 6) * 0.03; }
    }

    this.limpiarHuecos();
    // el que se está arrastrando se dibuja el último (encima de todos) y sin recortar
    const orden = [...this.huecos].sort((p, q) => (p[1].cogido ? 1 : 0) - (q[1].cogido ? 1 : 0));
    for (const [el, h] of orden) {
      const a = this.avatares.get(h.id);
      if (!a) continue;
      const rr = el.getBoundingClientRect();
      if (rr.width < 4 || rr.height < 4) continue;
      const r = { left: rr.left - OX, top: rr.top - OY, right: rr.right - OX, bottom: rr.bottom - OY, width: rr.width, height: rr.height };
      // recortar con las cajas que lo contienen (si se pueden desplazar)
      let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
      for (let caja = h.cogido ? null : el.closest('[data-recorte]'); caja; caja = caja.parentElement && caja.parentElement.closest('[data-recorte]')) {
        const c = caja.getBoundingClientRect();
        x0 = Math.max(x0, c.left - OX); y0 = Math.max(y0, c.top - OY); x1 = Math.min(x1, c.right - OX); y1 = Math.min(y1, c.bottom - OY);
      }
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
      if (x1 - x0 < 2 || y1 - y0 < 2) continue;
      // si hay una ventana encima (modos, ajustes…), no se dibuja
      if (this.padre.classList.contains('capa-abierta') && !el.closest('.capa-v')) continue;
      // los jugadores quedan debajo del desplegable abierto: no hace falta dibujarlos
      if (this.padre.classList.contains('desp-abierto') && el.closest('.v-zona-jugadores')) continue;
      // cámara que encuadra el cuerpo entero dentro del rectángulo del hueco
      // (si se tumba o se mueve bailando, la cámara le sigue y se aleja)
      const asp = r.width / r.height;
      const f = a.encuadre;
      if (h.cara) {   // primer plano de la cara (para revisar las caras)
        this.camara.aspect = r.width / r.height; this.camara.updateProjectionMatrix();
        const cz0 = a.holder.position.z;
        this.camara.position.set(1.45, 1.74, cz0 + 0.25); this.camara.lookAt(0, 1.68, cz0);
        R.setViewport(r.left, H - r.bottom, r.width, r.height); R.setScissor(x0, H - y1, x1 - x0, y1 - y0);
        R.render(this.escena, this.camara);
        continue;
      }
      const extra = a.emote ? (h.grande ? 0.45 : 0.6) : 0;      // sitio para el bocadillo del emote
      // tu muñeco (grande) va muy ajustado al hueco para que se vea lo más grande posible
      const altoM = h.grande ? Math.max(2.06, f.alto + 0.16) + extra : Math.max(2.45, f.alto + 0.35) + extra;
      const anchoM = h.grande ? Math.max(0.72, f.ancho + 0.1) : Math.max(1.2, f.ancho + 0.35);
      const tg = Math.tan(THREE.MathUtils.degToRad(this.camara.fov / 2));
      const dist = Math.max((altoM / 2) / tg, (anchoM / 2) / (tg * asp)) * 1.02;
      this.camara.aspect = asp; this.camara.updateProjectionMatrix();
      const cz = a.holder.position.z + f.cz, mira = Math.max(f.cy + extra / 2, altoM / 2 - 0.12);
      this.camara.position.set(dist * 0.985, mira + dist * 0.09, cz + dist * 0.17);
      this.camara.lookAt(0, mira, cz);
      R.setViewport(r.left, H - r.bottom, r.width, r.height);
      R.setScissor(x0, H - y1, x1 - x0, y1 - y0);
      R.render(this.escena, this.camara);
    }
  }
}
