// ============================================================
//  juego.js — Lo que pasa en el móvil durante una partida
// ------------------------------------------------------------
//  Dos técnicas para que se vea fluido:
//
//  1) INTERPOLACIÓN (para los DEMÁS jugadores y el balón)
//     El servidor manda 30 "fotos" por segundo. Dibujamos el mundo
//     tal como era hace 80 ms, mezclando las dos fotos que hay
//     alrededor de ese instante. Ejemplo: foto A (t=1000, x=10) y
//     foto B (t=1033, x=20): en t=1016 dibujamos x≈15.
//
//  2) PREDICCIÓN (para TU personaje)
//     Si esperáramos al servidor, tu personaje respondería tarde
//     (80 ms + lo que tarde la red). Así que el móvil mueve a tu
//     personaje él solo, con las MISMAS reglas que el servidor
//     (compartido/fisica.mjs), en cuanto tocas el joystick.
//     Cuando llega una foto, comparamos dónde dice el servidor que
//     estabas con dónde creíamos que estabas en ese momento
//     (hace un "ping" de tiempo). Si no coincide (te ha empujado
//     alguien, por ejemplo), corregimos poco a poco.
//
//  Lo propio de cada modo (el balón, etc.) está en js/modos/.
// ============================================================

import { AnimPersonaje, dibujarPersonaje, estrella } from './personaje.js';
import { hayMunecos, prepararMunecos, dibujarMuneco } from './munecos.js';
const PPM = 82;   // unidades del mapa por metro del muñeco 3D
import { DURACION_EMOTE } from './emotes.js';
import { calidad } from './calidad.js';
import { sonido, vibrar } from './audio.js';
import { pasoJugador, moverYChocar } from './compartido/fisica.mjs';
import * as modoPruebas from './modos/pruebas.js';
import * as modoFutbol from './modos/futbol.js';
import * as modoNave from './modos/nave.js';
import * as modoMarioneta from './modos/marioneta.js';
import * as modoSumo from './modos/sumo.js';
import * as modoInfectado from './modos/infectado.js';
import * as modoCarrera from './modos/carrera.js';
import * as modoBandera from './modos/bandera.js';
import * as modoRoyale from './modos/royale.js';
import * as modoAtraco from './modos/atraco.js';
import * as modoLava from './modos/lava.js';
import * as modoTopo from './modos/topo.js';
import * as modoAsedio from './modos/asedio.js';
import * as modoPatata from './modos/patata.js';
import * as modoGato from './modos/gato.js';
import * as modoPrisionero from './modos/prisionero.js';
import * as modoEscondite from './modos/escondite.js';
import * as modoChoques from './modos/choques.js';

const MODOS_CLIENTE = { pruebas: modoPruebas, futbol: modoFutbol, nave: modoNave, marioneta: modoMarioneta, sumo: modoSumo, infectado: modoInfectado, carrera: modoCarrera, bandera: modoBandera, royale: modoRoyale, atraco: modoAtraco, lava: modoLava, choques: modoChoques, patata: modoPatata, prisionero: modoPrisionero, escondite: modoEscondite, topo: modoTopo, asedio: modoAsedio, gato: modoGato };
const RETRASO = 80;          // ms de interpolación para los demás
const PASO_MS = 1000 / 60;   // la predicción va a 60 pasos/s, como el servidor

export class VistaJuego {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.corriendo = false;
    this.miId = null;
    this.pausa = false;
    this.rtt = 100;                   // ida y vuelta al servidor (ms), lo mide main.js
    this.entrada = { x: 0, y: 0, b: {} }; // main.js nos pasa el estado de los mandos
    this.jugadoresSala = new Map();   // id -> {nombre, color, sombrero, cara, equipo}
    this.coloresEquipo = new Map();
    window.addEventListener('resize', () => this.ajustarTamano());
    window.addEventListener('orientationchange', () => { for (const ms of [60, 300, 800]) setTimeout(() => this.ajustarTamano(), ms); });
  }

  /** espectador (torneo): miId es el de quien estoy mirando */
  empezar(init, miId, espectador = false) {
    this.espectador = espectador;
    this.init = init;
    this.mapa = init.mapa;
    this.extrasChoque = [];
    this.yoServidor = null;
    this.modo = MODOS_CLIENTE[init.modo];
    this.miId = miId;
    this.fotos = [];
    this.desfase = null;          // diferencia entre el reloj del servidor y el nuestro
    this.anims = new Map();       // id -> AnimPersonaje
    this.anterior = new Map();    // para detectar saltos de los demás
    this.efectosPendientes = [];
    this.particulas = [];
    this.textos = [];
    this.temblor = 0;
    this.tiempoRestante = null;
    this.pred = null;             // mi personaje predicho
    this.historial = [];          // dónde predije que estaba en cada momento
    this.acumulado = 0;
    this.ultimaFoto = null;
    // la capa 3D solo la enseñan los modos en primera persona
    document.getElementById('lienzo3d')?.classList.add('oculto');
    window.soltarMirar3d?.(); this.trasSala = null; for (const id of ['inventario', 'mirar-otro', 'topo-panel', 'as-barra', 'as-tienda', 'as-inv', 'atraco-plan', 'ban-clase', 'nave-mejoras']) document.getElementById(id)?.remove();
    this.secreto = null;
    this.modo.iniciar?.(this);
    // "generación": si se empieza otra partida, el bucle viejo se para solo
    this.generacion = (this.generacion || 0) + 1;
    this.corriendo = true;
    this.ultimoFrame = performance.now();
    const gen = this.generacion;
    requestAnimationFrame((t) => this.bucle(t, gen));
    this.ajustarTamano();
  }

  parar() { this.corriendo = false; }
  verA(id) { if (!this.espectador || !id) return; this.miId = id; this.pred = null; this.historial = []; if (this.ban) { this.ban.sitio = -1; this.ban.camV = null; this.ban.zCam = null; } }

  actualizarSala(sala) {
    this.jugadoresSala = new Map(sala.jugadores.map((j) => [j.id, j]));
    this.trasSala?.();
    this.coloresEquipo = new Map(sala.modoInfo.equipos.map((e) => [e.id, e.color]));
    this.pausa = sala.pausa || !!(sala.tuto && sala.tuto.length);
    this.records = sala.records || {};
  }

  ajustarTamano() {
    const dpr = Math.min(window.devicePixelRatio || 1, calidad.cfg.dos || 2); this.paso2d = calidad.paso;
    this.ancho = this.canvas.clientWidth;
    this.alto = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.ancho * dpr);
    this.canvas.height = Math.round(this.alto * dpr);
    this.dpr = dpr;
  }

  // ============================================================
  //  Llegan datos del servidor
  // ============================================================
  alEstado(foto) {
    if (!this.corriendo) return;
    const ahora = performance.now();
    const estimado = foto.t - ahora;
    if (this.desfase === null) this.desfase = estimado;
    // Si una foto llega "antes de lo esperado", la red va más rápida: nos adaptamos rápido.
    // Si llega tarde, nos adaptamos despacio (puede ser solo un retraso puntual).
    else this.desfase += (estimado - this.desfase) * (estimado > this.desfase ? 0.2 : 0.02);
    foto.mapa = new Map(foto.j.map((p) => [p.id, p]));
    this.fotos.push(foto);
    if (this.fotos.length > 90) this.fotos.shift();
    this.tiempoRestante = foto.tiempo;
    this.ultimaFoto = foto;
    this.ultimaRecepcion = ahora;
    this.modo.alEstado?.(this, foto);
    this.reconciliar(foto, ahora);
  }

  alEfectos(paquete) {
    // Los efectos se guardan y se ejecutan cuando el dibujo "llega" a ese instante
    for (const e of paquete.l) this.efectosPendientes.push({ ...e, cuando: paquete.t });
  }

  tiempoDibujo() { return performance.now() + (this.desfase ?? 0) - RETRASO; }

  // Tiempo de partida "ahora mismo" en el servidor (para los muros móviles)
  tiempoJuegoAhora() {
    if (!this.ultimaFoto) return 0;
    const pasado = this.pausa ? 0 : (performance.now() - this.ultimaRecepcion) / 1000;
    return this.ultimaFoto.tj + pasado + (this.pausa ? 0 : this.rtt / 2000);
  }

  // ============================================================
  //  PREDICCIÓN de mi personaje
  // ============================================================
  crearPrediccion(yo) {
    if (this.modo.crearPrediccion) return { ...this.modo.crearPrediccion(this, yo), siguiendoServidor: false };
    return {
      x: yo.x, y: yo.y, vx: yo.vx, vy: yo.vy, z: yo.z, vz: yo.vz,
      empujon: 0, recarga: 0, mareo: 0, cdTrampolin: 0,
      antA: false, antB: false, dir: { x: 1, y: 0 },
      siguiendoServidor: false,
    };
  }

  reconciliar(foto, ahora) {
    const yo = foto.mapa.get(this.miId);
    if (!yo) { this.pred = null; return; }
    if (this.espectador) { this.pred = null; const M = this.ban && this.ban.mira, r = yo.r ?? yo.gi; if (M && ['bandera', 'royale', 'atraco'].includes(this.init.modo) && typeof r === 'number') { M.giro = r; if (typeof yo.p === 'number') M.incl = yo.p; } return; }
    if (!this.pred) { this.pred = this.crearPrediccion(yo); this.historial = []; return; }
    const p = this.pred;
    this.yoServidor = yo;

    // Mareado, congelado o celebrando un gol: manda el servidor. No predecimos.
    if (yo.m > 0 || yo.g || (foto.f && foto.f !== 'juego')) { p.siguiendoServidor = true; return; }
    if (p.siguiendoServidor) {
      // Se le acaba de pasar el mareo: volvemos a predecir desde lo que dice el servidor
      const { antA, antB, dir } = p;
      this.pred = { ...this.crearPrediccion(yo), antA, antB, dir };
      this.historial = [];
      return;
    }

    // ¿Dónde creía yo que estaba cuando el servidor sacó esta foto?
    const h = this.buscarHistorial(ahora - this.rtt);
    if (!h) return;
    if (this.modo.reconciliar) { this.modo.reconciliar(this, p, yo, h); return; }
    const ex = yo.x - h.x, ey = yo.y - h.y;
    const error = Math.hypot(ex, ey);
    if (error > 150) {
      // Error enorme (portal, choque raro...): nos colocamos donde dice el servidor
      p.x = yo.x; p.y = yo.y; p.vx = yo.vx; p.vy = yo.vy;
      this.historial = [];
      return;
    }
    // Corrección suave: un trocito del error cada vez (más fuerte si el error es grande)
    const k = error > 40 ? 0.3 : 0.1;
    p.x += ex * k; p.y += ey * k;
    p.vx += (yo.vx - h.vx) * k * 0.5;
    p.vy += (yo.vy - h.vy) * k * 0.5;
    // El historial también se corrige, para no volver a corregir lo mismo dos veces
    for (const q of this.historial) { q.x += ex * k; q.y += ey * k; }
  }

  buscarHistorial(t) {
    const H = this.historial;
    if (H.length === 0 || t < H[0].t) return null;
    for (let i = H.length - 1; i >= 0; i--) {
      if (H[i].t <= t) {
        const a = H[i], b = H[i + 1];
        if (!b) return a;
        const f = (t - a.t) / Math.max(1, b.t - a.t);
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, vx: a.vx + (b.vx - a.vx) * f, vy: a.vy + (b.vy - a.vy) * f, z: (a.z ?? 0) + ((b.z ?? 0) - (a.z ?? 0)) * f };
      }
    }
    return null;
  }

  avanzarPrediccion(dtMs) {
    const p = this.pred;
    if (!p || p.siguiendoServidor || this.pausa) { this.acumulado = 0; return; }
    this.acumulado = Math.min(this.acumulado + dtMs, 200);
    const ahora = performance.now();
    while (this.acumulado >= PASO_MS) {
      this.acumulado -= PASO_MS;
      const e = this.entrada;
      const entrada = { x: e.x, y: e.y, a: !!e.b.a, b: !!e.b.b };
      const c = !!e.b.c;
      entrada.c = c;
      this.modo.antesDePredecir?.(this, p, entrada);   // el modo puede ajustar velocidad, etc.
      if (this.modo.pasoPropio) {
        // el modo tiene su propia física (lava, coches de choque…)
        this.modo.pasoPropio(this, p, entrada, 1 / 60);
        this.historial.push({ t: ahora - this.acumulado, x: p.x, y: p.y, vx: p.vx, vy: p.vy, z: p.z });
        continue;
      }
      for (const ev of pasoJugador(p, entrada, this.mapa, 1 / 60, this.init.reglas)) {
        const anim = this.anims.get(this.miId);
        if (ev === 'salto') sonido.boing(0.9);
        if (ev === 'trampolin') { sonido.boing(1); anim?.estirar(1.5); }
        if (ev === 'empujon') { sonido.fiu(1); anim?.estirar(0.8); }
      }
      moverYChocar(p, this.mapa, this.tiempoJuegoAhora(), this.extrasChoque || []);
      this.historial.push({ t: ahora - this.acumulado, x: p.x, y: p.y, vx: p.vx, vy: p.vy });
    }
    // guardamos solo el último segundo y medio
    while (this.historial.length && this.historial[0].t < ahora - 1500) this.historial.shift();
  }

  // ============================================================
  //  INTERPOLACIÓN de los demás
  // ============================================================
  interpolar() {
    const f = this.fotos;
    if (f.length === 0) return null;
    const t = this.tiempoDibujo();
    let i = f.length - 1;
    while (i > 0 && f[i - 1].t > t) i--;
    const B = f[i];
    const A = i > 0 ? f[i - 1] : B;
    let alfa = A === B ? 1 : (t - A.t) / (B.t - A.t);
    alfa = Math.max(0, Math.min(1, alfa));
    const mezcla = (a, b) => a + (b - a) * alfa;

    const jugadores = [];
    for (const pb of B.j) {
      const pa = A.mapa.get(pb.id) || pb;
      jugadores.push({
        ...pb,   // el resto de datos (personaje, poderes activos...) tal cual
        x: mezcla(pa.x, pb.x), y: mezcla(pa.y, pb.y), z: mezcla(pa.z, pb.z),
        vx: mezcla(pa.vx, pb.vx) * 60, vy: mezcla(pa.vy, pb.vy) * 60,
        c: alfa < 0.5 ? pa.c : pb.c,
      });
    }
    // Balones: el fútbol puede tener varios (lista "bs"); la zona de pruebas, uno ("b")
    const listaBalones = (foto) => foto.bs || (foto.b ? [{ id: 0, ...foto.b, r: this.init.radioBalon }] : []);
    const balonesA = new Map(listaBalones(A).map((q) => [q.id, q]));
    const dtFotos = Math.max(1, B.t - A.t) / 1000;
    const balones = listaBalones(B).map((bb) => {
      const ba = balonesA.get(bb.id) || bb;
      return { ...bb, x: mezcla(ba.x, bb.x), y: mezcla(ba.y, bb.y), r: mezcla(ba.r, bb.r),
        vx: (bb.x - ba.x) / dtFotos, vy: (bb.y - ba.y) / dtFotos };
    });
    const balon = balones[0] || null;
    while (this.fotos.length > 3 && this.fotos[1].t < t - 300) this.fotos.shift();

    // Mi personaje: si estoy prediciendo, uso la predicción en vez de la foto
    const p = this.pred;
    if (p && !p.siguiendoServidor) {
      const k = jugadores.findIndex((q) => q.id === this.miId);
      if (k >= 0) {
        jugadores[k] = {
          ...jugadores[k], x: p.x, y: p.y, z: p.z, vx: p.vx * 60, vy: p.vy * 60,
          c: p.empujon > 0 ? 'esfuerzo' : (p.z > 200 ? 'susto' : jugadores[k].c),
        };
      }
    }
    return { jugadores, balon, balones, foto: B };
  }

  // Texto del marcador y estado de los botones (los pide main.js varias veces por segundo)
  hud() { return this.corriendo ? this.modo.hud?.(this) : null; }
  ocultarMandos() { return this.corriendo && !!this.modo.ocultarMandos?.(this); }
  estadoBotones() { return this.corriendo ? this.modo.estadoBotones?.(this) : null; }

  // ============================================================
  //  Efectos ("jugo")
  // ============================================================
  procesarEfectos() {
    const t = this.tiempoDibujo();
    const quedan = [];
    for (const e of this.efectosPendientes) {
      // Los efectos de MI personaje se ven al momento (voy "adelantado")
      const mio = e.id === this.miId && this.pred && !this.pred.siguiendoServidor;
      if (e.cuando > t && !mio) { quedan.push(e); continue; }
      this.efecto(e);
    }
    this.efectosPendientes = quedan;
  }

  efecto(e) {
    if (this.modo.efecto?.(this, e)) return;   // efectos propios del modo
    const soyYo = e.id === this.miId;
    if (e.t === 'golpe') {
      this.particulasEn(e.x, e.y, 16, ['#ffe66d', '#ffffff', '#ff5a8a'], 420, true);
      this.texto(e.fuerte ? '¡PLOF!' : '¡TOING!', e.x, e.y - 120, '#ffe66d');
      this.anims.get(e.id)?.aplastar(2);
      sonido.plof(soyYo ? 1 : 0.6);
      if (e.fuerte) this.temblor = Math.max(this.temblor, 14);
      if (soyYo) vibrar(e.fuerte ? 120 : 60);
    } else if (e.t === 'choque') {
      this.particulasEn(e.x, e.y, 5, ['#ffffff'], 160);
      sonido.toc(0.5);
    } else if (e.t === 'toque') {
      this.particulasEn(e.x, e.y, 4, ['#ffffff', '#cfd2ff'], 120);
      sonido.pum(Math.min(1, 0.3 + e.f / 20));
    } else if (e.t === 'boing') {
      this.texto('boing', e.x, e.y - 60, '#ff70c8', 0.7);
      sonido.boing(0.5);
    } else if (e.t === 'trampolin') {
      if (!soyYo) { sonido.boing(0.4); this.anims.get(e.id)?.estirar(1.5); }
      this.texto('¡BOING!', e.x, e.y - 60, '#ff5a8a', 0.8);
    } else if (e.t === 'portal') {
      this.particulasEn(e.x, e.y, 10, ['#b388ff', '#ffffff'], 250);
      this.particulasEn(e.x2, e.y2, 10, ['#b388ff', '#ffffff'], 250);
      sonido.portal();
    } else if (e.t === 'empujon') {
      if (!soyYo) { this.anims.get(e.id)?.estirar(0.8); sonido.fiu(0.4); }
    }
  }

  particulasEn(x, y, n, colores, vel, estrellas = false) {
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * Math.PI * 2;
      const v = vel * (0.3 + Math.random() * 0.7);
      this.particulas.push({
        x, y, z: 40, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v * 0.6, vz: 150 + Math.random() * 250,
        vida: 0.6 + Math.random() * 0.4, color: colores[k % colores.length],
        tam: 3 + Math.random() * 5, estrella: estrellas && k % 3 === 0,
      });
    }
  }

  texto(txt, x, y, color, escala = 1, duracion = 1) {
    this.textos.push({ txt, x, y, color, t: 0, escala, dur: duracion });
  }

  // ============================================================
  //  Bucle de dibujo (tantas veces por segundo como pueda la pantalla)
  // ============================================================
  bucle(ahora, gen) {
    if (!this.corriendo || gen !== this.generacion) return;
    requestAnimationFrame((t) => this.bucle(t, gen));
    // «Muy bajo»: la mitad de imágenes por segundo (la partida va igual de rápida)
    const tope = calidad.cfg.fps; if (tope && ahora - this.ultimoFrame < 1000 / tope - 6) return;
    if (this.paso2d !== calidad.paso) this.ajustarTamano();
    const dtMs = Math.min(100, ahora - this.ultimoFrame);
    this.ultimoFrame = ahora;
    this.avanzarPrediccion(dtMs);
    this.procesarEfectos();
    const estado = this.interpolar();
    this.dibujar(estado, dtMs / 1000);
  }

  dibujar(estado, dt) {
    const ctx = this.ctx;
    // Hay móviles que avisan del giro ANTES de haber girado del todo: si nos fiamos del aviso,
    // el juego se queda con las medidas de vertical y se ve torcido. Lo comprobamos siempre.
    if (this.canvas.clientWidth !== this.ancho || this.canvas.clientHeight !== this.alto) this.ajustarTamano();
    const { ancho: W, alto: H } = this;
    if (W === 0 || H === 0) { this.ajustarTamano(); return; }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#1b1b2f';
    ctx.fillRect(0, 0, W, H);

    // Algunos momentos tienen su propia cámara (el penalti del fútbol)
    if (this.modo.dibujarEspecial?.(ctx, this, estado, dt, W, H)) {
      this.modo.dibujarPantalla?.(ctx, this, estado, W, H);
      return;
    }

    // Cámara: el campo entero cabe en la pantalla. Arriba dejamos más margen
    // porque los personajes "sobresalen" hacia arriba (cabeza, sombrero, nombre).
    const margenLado = this.modo.margenLado ?? 45, margenArriba = 175, margenAbajo = 45;
    const vistaAncho = this.mapa.ancho + margenLado * 2;
    const vistaAlto = this.mapa.alto + margenArriba + margenAbajo;
    const escala = Math.min(W / vistaAncho, H / vistaAlto);
    this.escala = escala;
    ctx.save();
    ctx.translate(W / 2, H / 2 + ((margenArriba - margenAbajo) / 2) * escala);
    const lad = this.modo.ladear?.(this); if (lad) { ctx.rotate(lad); ctx.scale(1 + Math.abs(lad) * 0.4, 1 + Math.abs(lad) * 0.4); }
    if (this.temblor > 0) {
      ctx.translate((Math.random() - 0.5) * this.temblor, (Math.random() - 0.5) * this.temblor);
      this.temblor = Math.max(0, this.temblor - dt * 40);
    }
    ctx.scale(escala, escala);
    ctx.translate(-this.mapa.ancho / 2, -this.mapa.alto / 2);

    // Los muros se dibujan en el "ahora", igual que mi personaje predicho
    const tMapa = this.tiempoJuegoAhora();
    this.modo.dibujarFondo(ctx, this, tMapa);

    if (estado) this.prepararJugadores(estado, dt, escala);
    if (estado) {
      // Todo lo que tiene "altura" se ordena por y: lo de abajo se dibuja encima
      const cosas = [];
      for (const p of estado.jugadores) cosas.push({ y: p.y, dibujar: () => this.dibujarJugador(ctx, p, estado, dt) });
      this.modo.objetos?.(ctx, this, estado, dt, cosas, tMapa);
      cosas.sort((a, b) => a.y - b.y);
      for (const c of cosas) c.dibujar();
      for (const p of estado.jugadores) this.dibujarNombre(ctx, p);
    }

    this.modo.encima?.(ctx, this, estado, dt, tMapa);   // cosas del modo por encima de todo (en el mundo)
    this.dibujarParticulas(ctx, dt);
    this.dibujarTextos(ctx, dt);
    ctx.restore();
    // cosas en coordenadas de PANTALLA (bandas de cine, rótulos...)
    this.modo.dibujarPantalla?.(ctx, this, estado, W, H);
  }

  // ---------- emotes ----------
  recibirEmote(de, id) {
    if (!this.emotes) this.emotes = new Map();
    this.emotes.set(de, { id, t0: performance.now() });
  }
  // {id, edad} si ese jugador está haciendo un emote ahora mismo
  emoteDe(jugadorId) {
    const e = this.emotes && this.emotes.get(jugadorId);
    if (!e) return null;
    const edad = (performance.now() - e.t0) / 1000;
    if (edad > DURACION_EMOTE) { this.emotes.delete(jugadorId); return null; }
    return { id: e.id, edad };
  }

  animDe(id) {
    let a = this.anims.get(id);
    if (!a) { a = new AnimPersonaje(); this.anims.set(id, a); }
    return a;
  }

  // Hacia dónde mira: al balón si está cerca; si no, al rival más cercano si está muy cerca
  miradaDe(p, estado) {
    let mirar = null, dMin = 700;
    for (const b of estado.balones) {
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
      if (d < dMin && d > 1) { dMin = d; mirar = { x: dx / d, y: dy / d }; }
    }
    if (mirar) return mirar;
    let cerca = null, mejor = 220;
    for (const o of estado.jugadores) {
      if (o.id === p.id) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < mejor) { mejor = d; cerca = o; }
    }
    return cerca ? { x: (cerca.x - p.x) / mejor, y: (cerca.y - p.y) / mejor } : null;
  }

  // El muñeco 3D del vestíbulo de cada jugador (con su outfit), listo para copiarlo al dibujo
  prepararJugadores(estado, dt, escala) {
    this.con3d = hayMunecos();
    if (!this.con3d) return;
    this.con3d = prepararMunecos(estado.jugadores.map((p) => {
      const info = this.jugadoresSala.get(p.id) || { color: '#cccccc', nombre: '?' }, op = this.modo.opcionesJugador?.(this, p, info) || {};
      return { clave: p.id, info: { ...info, acento: this.coloresEquipo.get(info.equipo) || info.color }, vx: p.vx, vy: p.vy, z: p.z, mirar: this.miradaDe(p, estado), expr: p.c, emote: this.emoteDe(p.id), ppm: PPM * escala * this.dpr * (op.tam || 1), ...(op.muneco || {}) };
    }), dt);
  }

  dibujarJugador(ctx, p, estado, dt) {
    const info = this.jugadoresSala.get(p.id) || { color: '#cccccc' };
    const anim = this.animDe(p.id);
    const mirar = this.miradaDe(p, estado);
    // Sonido de salto de los DEMÁS (el mío suena al momento en la predicción)
    const prediciendo = p.id === this.miId && this.pred && !this.pred.siguiendoServidor;
    const ant = this.anterior.get(p.id);
    if (!prediciendo && ant && ant.z <= 1 && p.z > 1 && p.z < 100) sonido.boing(p.id === this.miId ? 0.9 : 0.35);
    this.anterior.set(p.id, { z: p.z });

    const em = this.emoteDe(p.id);
    anim.actualizar(dt, { vx: p.vx, vy: p.vy, z: p.z, mirar, expr: p.c, emote: em ? em.id : null });
    ctx.save();
    ctx.translate(p.x, p.y);
    const op = this.modo.opcionesJugador?.(this, p, info) || {}, equipo = this.coloresEquipo.get(info.equipo) || null;
    if (this.con3d) {
      // sombra y aro del equipo en el suelo; encima, el muñeco 3D
      const fs = Math.max(0.35, 1 - p.z / 220);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 34 * fs, 14 * fs, 0, 0, Math.PI * 2); ctx.fill();
      if (equipo) { ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 40, 18, 0, 0, Math.PI * 2); ctx.globalAlpha = 0.35; ctx.fillStyle = equipo; ctx.fill(); ctx.globalAlpha = 1; ctx.lineWidth = 5; ctx.strokeStyle = equipo; ctx.stroke(); ctx.restore(); }
    }
    this.modo.decorarJugador?.(ctx, this, p, 'detras');
    if (this.con3d) { ctx.save(); ctx.translate(0, -p.z); dibujarMuneco(ctx, p.id, PPM * (op.tam || 1), op.transparencia ?? 1); ctx.restore(); }
    else dibujarPersonaje(ctx, {
      color: info.color, sombrero: info.sombrero, cara: info.cara, quien: info.quien,
      expr: p.c, anim, z: p.z, escala: 1.1, emote: em ? em.id : null,
      anillo: equipo, ...op,
    });
    this.modo.decorarJugador?.(ctx, this, p, 'delante');
    ctx.restore();
  }

  dibujarNombre(ctx, p) {
    const info = this.jugadoresSala.get(p.id);
    if (!info) return;
    const yo = p.id === this.miId;
    ctx.save();
    ctx.font = `bold ${yo ? 30 : 24}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1b1b2f';
    const y = p.y - p.z - 180;
    const ins = this.modo.insignia?.(this, p);   // p. ej. el poder que lleva en el fútbol
    const txt = (yo ? `▼ ${info.nombre}` : info.nombre) + (ins ? ` ${ins}` : '');
    ctx.strokeText(txt, p.x, y);
    ctx.fillStyle = yo ? '#ffd23f' : '#ffffff';
    ctx.fillText(txt, p.x, y);
    if (!info.conectado) { ctx.font = '22px sans-serif'; ctx.fillText('(sin conexión)', p.x, y + 26); }
    ctx.restore();
  }

  dibujarParticulas(ctx, dt) {
    this.particulas = this.particulas.filter((q) => (q.vida -= dt) > 0);
    for (const q of this.particulas) {
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vz -= 900 * dt; q.z = Math.max(0, q.z + q.vz * dt);
      if (q.z === 0) { q.vx *= 0.9; q.vy *= 0.9; }
      ctx.globalAlpha = Math.min(1, q.vida * 2);
      if (q.estrella) estrella(ctx, q.x, q.y - q.z, q.tam * 2, q.color);
      else { ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y - q.z, q.tam, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  dibujarTextos(ctx, dt) {
    this.textos = this.textos.filter((x) => (x.t += dt / x.dur) < 1);
    for (const x of this.textos) {
      // Escala "elástica": crece de golpe, se pasa y vuelve (rebota)
      const k = x.t < 0.35 ? 1 + Math.sin(x.t / 0.35 * Math.PI * 1.5) * 0.6 * (1 - x.t / 0.35) : 1;
      const s = Math.min(1, x.t * 8) * k * x.escala;
      ctx.save();
      ctx.translate(x.x, x.y - x.t * 40);
      ctx.rotate(Math.sin(x.t * 12) * 0.08);
      ctx.scale(s, s);
      ctx.globalAlpha = x.t > 0.75 ? (1 - x.t) * 4 : 1;
      ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 10; ctx.strokeStyle = '#1b1b2f';
      ctx.strokeText(x.txt, 0, 0);
      ctx.fillStyle = x.color;
      ctx.fillText(x.txt, 0, 0);
      ctx.restore();
    }
  }
}
