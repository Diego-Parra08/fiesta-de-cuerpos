// ============================================================
//  modos/futbol.js — Lo que se ve del fútbol en el móvil
// ------------------------------------------------------------
//  juego.js hace lo común (interpolar, predecir, personajes,
//  partículas...). Aquí está lo propio del fútbol:
//    - el campo, las porterías y el público
//    - los balones, las cajas sorpresa y los muros del poder "Muro"
//    - el aspecto de cada futbolista y sus poderes activos
//    - los efectos: ¡GOOOL!, chutes, poderes, objetos...
//    - el marcador y el estado de los botones PODER, OBJETO y SEGADA
//    - la SEGADA (cámara lenta, ¡crac!, médicos en cámara rápida)
//    - el PENALTI con su propia cámara: detrás del que chuta, en perspectiva,
//      como en los videojuegos de fútbol
// ============================================================

import { dibujarElementosSuelo, objetosMapa, dibujarMuro } from '../mapa.js';
import { dibujarPresentacion, terminarPresentacion } from '../presentacion.js';
import { hornearEstadio, anuncios, banderin, banderas, nieve, porteria, gradaDeFrente, TEMAS, olas, tiempoLoco } from '../estadio.js';
import { paredesFutbol } from '../compartido/fisica.mjs';
import { estrella, AnimPersonaje, dibujarPersonaje } from '../personaje.js';
import { hayMunecos, prepararMunecos, dibujarMuneco, patada } from '../munecos.js';
import { sonido, vibrar, grada, musica } from '../audio.js';

const LINEA = '#1b1b2f';
const COLOR = { rojo: '#ff4d6d', azul: '#4cc9f0' };
const NOMBRE = { rojo: 'ROJOS', azul: 'AZULES' };

export const margenLado = 110;   // que se vean las porterías enteras

export function iniciar(vista) {
  const W = vista.mapa.ancho, H = vista.mapa.alto;
  vista.fut = {
    porterias: vista.init.porterias.slice(),
    marcador: { rojo: 0, azul: 0 },
    oro: false,
    fase: 'juego',
    giros: new Map(),
    manchas: [],         // charcos de sangre de las segadas (se secan poco a poco)
    medicos: [new AnimPersonaje(), new AnimPersonaje()],
    cine: null,
    ultimoPenalti: null, // para seguir viendo el penalti un momento tras el gol
    penaltiHasta: 0,
    anuncio: null,       // texto grande dentro de la cámara del penalti
    animTirador: new AnimPersonaje(),
    animPortero: new AnimPersonaje(),
    tGol: -10,           // cuándo fue el último gol (para que salte el público)
    // público: cabezas de colores alrededor del campo (posiciones fijas al azar)
    publico: Array.from({ length: 140 }, (_, i) => {
      const arriba = i % 2 === 0;
      return {
        x: -80 + Math.random() * (W + 160),
        y: arriba ? -150 + Math.random() * 90 : H + 70 + Math.random() * 80,
        color: ['#ff4d6d', '#4cc9f0', '#ffd23f', '#ffffff', '#b388ff'][i % 5],
        fase: Math.random() * 6,
      };
    }),
  };
  prepararPenalti(vista);
}

// ---------- botones para elegir lado en el penalti (capa encima del juego) ----------
function prepararPenalti(vista) {
  const capa = document.getElementById('capa-penalti');
  if (!capa || capa.dataset.listo) return;
  capa.dataset.listo = '1';
  capa.querySelectorAll('[data-lado]').forEach((b) => b.addEventListener('click', () => {
    vista.enviarAccion?.({ tipo: 'penalti', lado: b.dataset.lado });
    capa.querySelectorAll('[data-lado]').forEach((x) => x.classList.toggle('sel', x === b));
    sonido.clic();
  }));
}

function actualizarCapaPenalti(vista, cine) {
  const capa = document.getElementById('capa-penalti');
  if (!capa) return;
  const soyTirador = cine && cine.tipo === 'penalti' && cine.tirador === vista.miId;
  const soyPortero = cine && cine.tipo === 'penalti' && cine.portero === vista.miId;
  const ver = cine && cine.tipo === 'penalti' && cine.etapa === 'elegir' && (soyTirador || soyPortero);
  const yaElegi = ver && ((soyTirador && cine.eligioT) || (soyPortero && cine.eligioP));
  if (!ver) {
    capa.classList.add('oculto');
    capa.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
    return;
  }
  capa.classList.remove('oculto');
  capa.querySelector('#pen-texto').textContent = yaElegi
    ? '¡Elegido! Esperando al otro…'
    : `${soyTirador ? '¿A dónde chutas?' : '¿A dónde te tiras?'} (${cine.quedan} s)`;
  capa.classList.toggle('esperando', !!yaElegi);
}

// Cada foto del servidor: porterías (pueden crecer), muros temporales, marcador
export function alEstado(vista, foto) {
  if (foto.cl) vista.mapa.mojado = foto.cl.t === 'lluvia' || foto.cl.t === 'tormenta';
  const f = vista.fut;
  if (foto.pt[0] !== f.porterias[0] || foto.pt[1] !== f.porterias[1]) {
    f.porterias = foto.pt.slice();
    // la predicción tiene que chocar con las paredes nuevas
    vista.mapa.paredes = paredesFutbol(vista.mapa.ancho, vista.mapa.alto, f.porterias[0], f.porterias[1], vista.init.profundidad);
  }
  // Si soy portero, para la predicción hay una "pared invisible" en el medio campo
  const yo = foto.j.find((q) => q.id === vista.miId);
  const extras = [...(foto.mt || [])];
  if (yo && yo.gk) {
    const W = vista.mapa.ancho;
    extras.push({ x: yo.q === 'rojo' ? W / 2 + 100 : W / 2 - 100, y: vista.mapa.alto / 2, w: 200, h: vista.mapa.alto * 4 });
  }
  vista.extrasChoque = extras;
  // Si el penalti acaba en gol, seguimos con la cámara del penalti un poco más
  if (f.cine && f.cine.tipo === 'penalti' && !foto.cine && foto.f === 'gol') f.penaltiHasta = performance.now() + 2200;
  if (foto.cine && foto.cine.tipo === 'penalti') f.ultimoPenalti = foto.cine;
  // por si el penalti acaba de otra forma: que la grada no se quede sonando
  if (f.cine && f.cine.tipo === 'penalti' && !foto.cine && foto.f !== 'gol') { grada.parar(); musica.atenuar(1); }
  f.cine = foto.cine;
  f.meta = foto.meta;
  // Últimos 30 segundos del partido: música de cuenta atrás
  musica.cuentaAtras(foto.tiempo != null && foto.tiempo <= 30 && foto.tiempo > 0);
  actualizarCapaPenalti(vista, foto.cine);
  f.marcador = foto.mc;
  f.oro = foto.oro;
  f.fase = foto.f;
  // el reloj de la presentación corre en el móvil (el del servidor solo lo corrige)
  if (foto.in) { const ya = performance.now() / 1000; if (!f.intro || Math.abs(ya - f.intro.t0 - foto.in.t) > 0.25) f.intro = { ...foto.in, t0: ya - foto.in.t, visto: f.intro?.visto || {} }; } else if (f.intro) { terminarPresentacion(); f.intro = null; }
  // El del punch: cuando vuelve a tocar el suelo -> ¡PLOF!
  if (f.volando) {
    const v = foto.j.find((q) => q.id === f.volando.id);
    if (!v) f.volando = null;
    else if (v.z > 40) f.volando.subio = true;
    else if (f.volando.subio && v.z <= 1) {
      vista.texto('¡PLOF!', v.x, v.y - 120, '#ffffff', 1, 1.2);
      vista.particulasEn(v.x, v.y, 14, ['#c9b79c', '#ffffff'], 260);
      sonido.plof(1);
      f.volando = null;
    }
  }
}

// Antes de cada paso de la predicción: velocidad según sprint/carga y controles invertidos
export function antesDePredecir(vista, p, entrada) {
  const yo = vista.yoServidor;
  p.mult = (yo && yo.s ? 1.8 : 1) * (entrada.a ? 0.6 : 1);
  p.invertido = yo && yo.iv ? 1 : 0;
  const cl = vista.ultimaFoto && vista.ultimaFoto.cl; if (cl) { p.vx += cl.x * 2.4; p.vy += cl.y * 2.4; }      // viento y cubierta inclinada (igual que en el servidor)
}
// el barco se balancea: la cámara también
export function ladear(vista) { const cl = vista.ultimaFoto && vista.ultimaFoto.cl, f = vista.fut; if (!cl || !vista.mapa.inclina || !f) return 0; f.lad = (f.lad || 0) + (cl.i * 0.05 - (f.lad || 0)) * 0.08; return f.cine ? 0 : f.lad; }
const CLIMA = { sol: ['☀️ Sale el sol', '#ffd23f'], viento: ['💨 ¡Viento! Se lleva el balón', '#dff3ff'], lluvia: ['🌧️ ¡Llueve! El campo resbala', '#9fd4ff'], nieve: ['❄️ ¡Nieva! El balón rueda menos', '#ffffff'], niebla: ['🌫️ Niebla: no se ve ni torta', '#e8eef4'], tormenta: ['⛈️ ¡Tormenta! Apártate de los círculos', '#ffe14d'], calor: ['🥵 Qué calor…', '#ffb03a'] };

// ============================================================
//  Campo
// ============================================================
// El estadio se fotografía una vez (y otra si cambia el tamaño de la pantalla)
function estadio(vista) {
  const f = vista.fut, W = vista.mapa.ancho, H = vista.mapa.alto, e = vista.escala, k = Math.min(e * vista.dpr, 2.2), clave = [vista.ancho, vista.alto, vista.dpr, vista.mapa.id, W].join();
  if (f.estadio && f.estadio.clave === clave) return f.estadio;
  // qué trozo de mundo se ve en la pantalla (lo mismo que calcula juego.js)
  const cx = W / 2, cy = H / 2 - 65, mx = vista.ancho / e / 2 + 14, my = vista.alto / e / 2 + 14, tema = TEMAS[vista.mapa.id] ? vista.mapa.id : 'champinon';
  f.estadio = hornearEstadio({ tema, W, H, F: vista.init.profundidad, gI: vista.init.porterias[0], gD: vista.init.porterias[1], x0: cx - mx, x1: cx + mx, y0: cy - my, y1: cy + my, k });
  f.estadio.clave = clave; f.estadio.tema = tema; return f.estadio;
}

export function dibujarFondo(ctx, vista, t) {
  const W = vista.mapa.ancho, H = vista.mapa.alto, F = vista.init.profundidad;
  const f = vista.fut, cy = H / 2, [gI, gD] = f.porterias, S = estadio(vista), neon = S.tema === 'laberinto';
  const euforia = Math.max(0, 1 - (performance.now() / 1000 - f.tGol) / 4);
  ctx.drawImage(S.cv, S.x0, S.y0, S.an, S.al);
  // el público bota (dos fotogramas) y, si hay gol, se vuelve loco
  if (S.capas.length) { const ft = Math.floor(t * (euforia ? 7 : 2.4)) % 2; ctx.drawImage(S.capas[(euforia > 0 ? 2 : 0) + ft], S.x0, S.y0 , S.an, S.al); }
  banderas(ctx, W, H, F, t, [COLOR.rojo, COLOR.azul], euforia);
  anuncios(ctx, W, F, t, S.tema, euforia, f.colorGol || '#ffd23f');
  // porterías (pueden crecer con la caja sorpresa)
  if (!porteria(ctx, 0, cy, gI, -1, F, COLOR.rojo, neon)) dibujarPorteria(ctx, 0, cy, gI, -1, F, COLOR.rojo);
  if (!porteria(ctx, W, cy, gD, 1, F, COLOR.azul, neon)) dibujarPorteria(ctx, W, cy, gD, 1, F, COLOR.azul);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  dibujarElementosSuelo(ctx, vista.mapa, t);
  // charcos de las segadas
  const ahora = performance.now() / 1000;
  f.manchas = f.manchas.filter((m) => ahora - m.t0 < 40);
  for (const m of f.manchas) {
    ctx.globalAlpha = Math.max(0, 0.8 - (ahora - m.t0) / 50);
    ctx.fillStyle = '#b5001f';
    for (const g of m.gotas) { ctx.beginPath(); ctx.ellipse(m.x + g.x, m.y + g.y, g.r, g.r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  olas(ctx, S, W, H, F, t);
  const ry = f.rayo; if (ry) { const q = (performance.now() - ry.t0) / 1000; if (!ry.cae && q < 1.5) { ctx.strokeStyle = `rgba(255,225,77,${0.6 + 0.4 * Math.sin(q * 26)})`; ctx.lineWidth = 9; ctx.fillStyle = 'rgba(255,225,77,0.2)'; ctx.beginPath(); ctx.ellipse(ry.x, ry.y, 150, 150, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(ry.x, ry.y, 150 * Math.max(0, 1 - q / 1.3), 0, 7); ctx.stroke(); } else if (ry.cae && q < 6) { ctx.fillStyle = `rgba(25,18,12,${0.5 * (1 - q / 6)})`; ctx.beginPath(); ctx.ellipse(ry.x, ry.y, 92, 70, 0.3, 0, 7); ctx.fill(); } }
  // La línea de gol, bien marcada
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
  for (const [x, g] of [[0, gI], [W, gD]]) { ctx.beginPath(); ctx.moveTo(x, cy - g); ctx.lineTo(x, cy + g); ctx.stroke(); }
}

function dibujarPorteria(ctx, xLinea, cy, g, lado, F, color) {
  const x0 = lado < 0 ? xLinea - F : xLinea;
  // fondo con red
  ctx.fillStyle = 'rgba(20,20,40,0.85)';
  ctx.fillRect(x0, cy - g, F, 2 * g);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
  for (let y = cy - g; y <= cy + g; y += 18) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + F, y); ctx.stroke(); }
  for (let x = x0; x <= x0 + F; x += 18) { ctx.beginPath(); ctx.moveTo(x, cy - g); ctx.lineTo(x, cy + g); ctx.stroke(); }
  // postes (blanco con rayas del color del equipo que la defiende)
  for (const y of [cy - g - 30, cy + g]) {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(x0, y, F, 30, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    for (let k = 0; k < F; k += 24) ctx.fillRect(x0 + k + 4, y + 4, 10, 22);
  }
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = LINEA;
  const xFondo = lado < 0 ? x0 - 14 : x0 + F;
  ctx.beginPath(); ctx.roundRect(xFondo, cy - g - 30, 14, 2 * g + 60, 6); ctx.fill(); ctx.stroke();
}

// ============================================================
//  Objetos ordenados por profundidad: mapa, balones, cajas, muros del poder
// ============================================================
export function objetos(ctx, vista, estado, dt, cosas, t) {
  objetosMapa(ctx, vista.mapa, t, cosas);
  const f = vista.fut, W = vista.mapa.ancho, H = vista.mapa.alto;
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) cosas.push({ y, dibujar: () => banderin(ctx, x, y, t, x ? COLOR.azul : COLOR.rojo) });
  for (const b of estado.balones) {
    const giro = (f.giros.get(b.id) || 0) + (b.vx * dt) / b.r;
    f.giros.set(b.id, giro);
    cosas.push({ y: b.y, dibujar: () => dibujarBalon(ctx, b, giro, t) });
  }
  for (const k of estado.foto.cj || []) {
    cosas.push({ y: k.y, dibujar: () => dibujarCaja(ctx, k, t) });
  }
  for (const m of estado.foto.mt || []) {
    cosas.push({ y: m.y + m.h / 2, dibujar: () => dibujarMuro(ctx, m.x, m.y, m, COLOR[m.e]) });
  }
}

function dibujarBalon(ctx, b, giro, t) {
  const r = b.r;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(b.x, b.y - r);
  if (b.loco) ctx.scale(1 + Math.sin(t * 25) * 0.12, 1 - Math.sin(t * 25) * 0.12);
  ctx.fillStyle = b.loco ? `hsl(${(t * 400) % 360},90%,65%)` : '#ffffff';
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.clip(); ctx.rotate(giro); ctx.fillStyle = LINEA;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  if (b.loco) { // ojitos locos
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.2, r * 0.25, 0, 7); ctx.arc(r * 0.3, -r * 0.2, r * 0.25, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = LINEA;
    ctx.beginPath(); ctx.arc(-r * 0.3 + Math.cos(t * 20) * 3, -r * 0.2, r * 0.1, 0, 7); ctx.arc(r * 0.3 + Math.sin(t * 17) * 3, -r * 0.2, r * 0.1, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function dibujarCaja(ctx, k, t) {
  const bote = Math.abs(Math.sin(t * 3 + k.id)) * 12;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(k.x, k.y, 26, 10, 0, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(k.x, k.y - 30 - bote);
  ctx.rotate(Math.sin(t * 2 + k.id) * 0.15);
  ctx.fillStyle = `hsl(${(t * 120 + k.id * 70) % 360},85%,60%)`;
  ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-24, -24, 48, 48, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 36px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 6; ctx.strokeText('?', 0, 2); ctx.fillText('?', 0, 2);
  ctx.restore();
}

// ============================================================
//  Cada futbolista: su aspecto y los poderes activos
// ============================================================
export function opcionesJugador(vista, p, info) {
  return {
    tipo: p.p,
    camiseta: COLOR[info.equipo],
    transparencia: p.f ? 0.45 : 1,    // poder Fantasma activo: aún más transparente
    guantes: !!p.gk,                  // portero
    rotas: !!p.rt,                    // ¡le acaban de hacer una segada!
    yeso: !!p.ys,                     // ya le han curado (escayola)
    tam: p.p === 'muro' ? 1.14 : 1,   // Muro es más grandote
    muneco: { guantes: !!p.gk, yeso: !!p.ys, pose: p.sl ? 'segada' : p.es ? 'estirada' : p.rt ? 'roto' : p.gk ? 'portero' : null, ...(p.sl ? { ang: p.vx >= 0 ? 0 : Math.PI } : p.es ? { ang: Math.PI / 2 } : {}) },
  };
}
// el poder que lleva cada uno, junto a su nombre
const INSIGNIA = { rayo: '⚡', muro: '🧱', iman: '🧲', canon: '💣', fantasma: '👻', hielo: '❄️' };
export function insignia(vista, p) { return INSIGNIA[p.p] || ''; }

export function decorarJugador(ctx, vista, p, capa) {
  const t = performance.now() / 1000;
  if (capa === 'detras') {
    if (p.sl) {
      // deslizándose: tumbado con los pies por delante y levantando polvo
      const lado = p.vx >= 0 ? 1 : -1;
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = `rgba(160,120,80,${0.5 - k * 0.07})`;
        ctx.beginPath(); ctx.arc(-lado * (30 + k * 22), -4 - Math.sin(t * 20 + k) * 4, 14 + k * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.translate(0, -20);
      ctx.rotate(-lado * 1.35);
      ctx.translate(0, 20);
    }
    if (p.es) {
      // estirada del portero: se tumba hacia el lado al que se tira
      ctx.translate(0, -45);
      ctx.rotate(p.es * 1.3);
      ctx.translate(0, 45);
    }
    if (p.im) { // imán: ondas magnéticas
      for (let k = 0; k < 3; k++) {
        const r = ((t * 120 + k * 60) % 180) + 30;
        ctx.strokeStyle = `rgba(230,57,70,${1 - r / 210})`; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (p.cn) { // cañón cargado: brillo naranja en el suelo
      ctx.fillStyle = `rgba(255,159,28,${0.35 + Math.sin(t * 10) * 0.15})`;
      ctx.beginPath(); ctx.ellipse(0, 0, 46, 18, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (p.s) { // sprint: rayas de velocidad
      const v = Math.hypot(p.vx, p.vy) || 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const off = (k - 1.5) * 22;
        ctx.beginPath();
        ctx.moveTo(-p.vx / v * 40 - p.vy / v * off, -50 - p.vy / v * 40 + p.vx / v * off);
        ctx.lineTo(-p.vx / v * (90 + k * 10) - p.vy / v * off, -50 - p.vy / v * (90 + k * 10) + p.vx / v * off);
        ctx.stroke();
      }
    }
    return;
  }
  // delante
  if (p.rt) { // gotas de sangre saltando (dibujos animados)
    for (let k = 0; k < 5; k++) {
      const f = (t * 2 + k * 0.2) % 1;
      ctx.fillStyle = '#d90429';
      ctx.beginPath(); ctx.arc(Math.sin(k * 2.3) * 30 * f, -20 - f * 30 + f * f * 60, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (p.g) { // congelado: bloque de hielo
    ctx.fillStyle = 'rgba(180,230,255,0.55)'; ctx.strokeStyle = '#e0f7ff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-48, -160, 96, 165, 14); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-30, -140); ctx.lineTo(-10, -100); ctx.moveTo(20, -60); ctx.lineTo(35, -30); ctx.stroke();
  }
  if (p.k > 0) { // barra de carga del chute
    const w = 80;
    ctx.fillStyle = LINEA; ctx.beginPath(); ctx.roundRect(-w / 2 - 3, 14, w + 6, 16, 8); ctx.fill();
    ctx.fillStyle = `hsl(${60 - p.k * 60},100%,55%)`;
    ctx.beginPath(); ctx.roundRect(-w / 2, 17, w * p.k, 10, 5); ctx.fill();
  }
  if (p.iv) { // controles invertidos
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ff70c8'; ctx.strokeStyle = LINEA; ctx.lineWidth = 6;
    for (let k = 0; k < 2; k++) {
      const a = t * 4 + k * Math.PI;
      ctx.strokeText('?', Math.cos(a) * 40, -150 + Math.sin(a) * 10);
      ctx.fillText('?', Math.cos(a) * 40, -150 + Math.sin(a) * 10);
    }
  }
}

// ============================================================
//  Efectos de los eventos del servidor
// ============================================================
const NOMBRE_PODER = { rayo: '¡SPRINT!', muro: '¡PARED!', iman: '¡IMÁN!', canon: '¡CARGADO!', fantasma: '¡BUUU!', hielo: '¡CONGELA!' };

export function efecto(vista, e) {
  const soyYo = e.id === vista.miId;
  const W = vista.mapa.ancho, H = vista.mapa.alto;
  const objetos = vista.init.objetos;
  switch (e.t) {
    case 'clima': vista.fut.avisoClima = { t0: performance.now(), k: e.c }; if (e.c === 'viento') sonido.fiu(0.7); else sonido.clic?.(); return true;
    case 'rayoAviso': vista.fut.rayo = { x: e.x, y: e.y, t0: performance.now(), cae: 0 }; sonido.toc(0.5); return true;
    case 'rayoCae': vista.fut.rayo = { x: e.x, y: e.y, t0: performance.now(), cae: 1 }; vista.temblor = Math.max(vista.temblor, 16); sonido.pum(1); vibrar?.(60); return true;
    case 'gol': {
      const color = COLOR[e.equipo];
      vista.texto(e.penalti ? '¡GOL DE PENALTI!' : '¡GOOOL!', W / 2, H / 2 - 60, color, e.penalti ? 1.8 : 2.6, 2.5);
      const quien = e.por ? (e.autogol ? `Autogol de ${e.por}` : `de ${e.por}`) : '';
      if (quien) vista.texto(quien, W / 2, H / 2 + 50, '#ffffff', 1.2, 2.5);
      if (e.asistente) vista.texto(`asistencia de ${e.asistente}`, W / 2, H / 2 + 115, '#c0ff3e', 0.8, 2.5);
      if (e.penalti) { vista.fut.anuncio = { txt: '¡GOOOL!', color, t0: performance.now() }; grada.parar('gol'); setTimeout(() => musica.atenuar(1), 2500); }
      if (e.oro) vista.texto('¡GOL DE ORO!', W / 2, H / 2 + 130, '#ffd23f', 1.3, 2.5);
      vista.particulasEn(e.x, e.y, 40, ['#ffd23f', color, '#ffffff', '#ff70c8'], 700, true);
      vista.temblor = 22;
      vista.fut.tGol = performance.now() / 1000;
      sonido.gol();
      vibrar([80, 60, 80]);
      return true;
    }
    case 'chute':
      patada(e.id);
      vista.particulasEn(e.x, e.y, e.canon ? 20 : 6, e.canon ? ['#ff9f1c', '#555', '#ffd23f'] : ['#ffffff'], e.canon ? 500 : 200);
      if (e.canon) { vista.texto('¡BUM!', e.x, e.y - 90, '#ff9f1c', 1.4); vista.temblor = 16; sonido.canon(); }
      else sonido.pum(Math.min(1, 0.4 + e.f / 25));
      if (soyYo) vibrar(e.canon ? 90 : 30);
      return true;
    case 'fallo':
      patada(e.id);
      vista.texto('¡al aire!', e.x, e.y - 150, '#ffffff', 0.7);
      sonido.fiu(soyYo ? 1 : 0.4);
      return true;
    case 'poder':
      vista.texto(NOMBRE_PODER[e.p] || '¡PODER!', e.x, e.y - 190, '#ffd23f', 0.9);
      vista.particulasEn(e.x, e.y, 10, ['#ffd23f', '#ffffff'], 250);
      sonido.poder(e.p, soyYo ? 1 : 0.5);
      return true;
    case 'congelar':
      vista.particulasEn(e.x, e.y, 18, ['#e0f7ff', '#a2d2ff', '#ffffff'], 300, true);
      vista.texto('¡CONGELADO!', e.x, e.y - 190, '#a2d2ff', 0.9);
      sonido.hielo();
      if (soyYo) vibrar(150);
      return true;
    case 'nada':
      vista.texto('…nadie cerca', e.x, e.y - 190, '#ffffff', 0.6);
      return true;
    case 'cajaNueva':
      vista.particulasEn(e.x, e.y, 10, ['#ffd23f', '#ff70c8', '#4cc9f0'], 200);
      sonido.clic();
      return true;
    case 'caja':
      vista.particulasEn(e.x, e.y, 12, ['#ffd23f', '#ffffff'], 250, true);
      vista.texto(soyYo ? objetos[e.o] : '?', e.x, e.y - 170, '#ffd23f', soyYo ? 0.8 : 1);
      sonido.caja(soyYo ? 1 : 0.4);
      return true;
    case 'objeto':
      vista.texto(`¡${objetos[e.o]}!`, e.x, e.y - 190, '#ff70c8', 0.9);
      vista.particulasEn(e.x, e.y, 14, ['#ff70c8', '#ffffff', '#ffd23f'], 300, true);
      sonido.caja(1);
      if (e.a === vista.miId) vibrar(100);
      return true;
    case 'oro':
      vista.texto('¡GOL DE ORO!', W / 2, H / 2, '#ffd23f', 2, 2.5);
      vista.texto('el próximo gol gana', W / 2, H / 2 + 90, '#ffffff', 1, 2.5);
      sonido.pitido();
      return true;
    case 'saque':
      sonido.pitido();
      return true;
    case 'atrapa':
      vista.texto('¡ATRAPADA!', e.x, e.y - 150, '#c0ff3e', 0.8);
      sonido.clic();
      return true;
    case 'punch': {
      vista.texto('¡POW!', e.x, e.y - 170, '#ff4d6d', 1.2, 1.8);
      vista.particulasEn(e.x, e.y - 60, 24, ['#ffd23f', '#ffffff', '#ff9f1c'], 520);
      sonido.pum(1); sonido.plof(0.8);
      vista.temblor = Math.max(vista.temblor || 0, 18);
      if (e.de === vista.miId || e.a === vista.miId) vibrar(e.a === vista.miId ? [200, 80, 200] : 80);
      // cuando cae al suelo: ¡PLOF! y estrellitas (lo detecta alEstado)
      vista.fut.volando = { id: e.a, t: performance.now() };
      return true;
    }
    case 'punchNadie':
      if (e.id === vista.miId) vista.texto('¡Acércate a alguien!', vista.yoServidor?.x || 0, (vista.yoServidor?.y || 0) - 190, '#ffffff', 0.9, 0.8);
      return true;
    case 'segada':
      vista.texto('¡SEGADA!', e.x, e.y - 200, '#ff9f1c', 1.6, 1.6);
      sonido.fiu(1);
      return true;
    case 'crack': {
      vista.texto('¡CRACK!', e.x, e.y - 150, '#ffffff', 2, 1.4);
      vista.particulasEn(e.x, e.y, 45, ['#d90429', '#9d0208', '#ff4d6d'], 650);
      vista.particulasEn(e.x, e.y, 8, ['#ffffff'], 300, true);   // ¡estrellitas!
      const gotas = Array.from({ length: 14 }, () => ({ x: (Math.random() - 0.5) * 120, y: (Math.random() - 0.5) * 60, r: 6 + Math.random() * 22 }));
      vista.fut.manchas.push({ x: e.x, y: e.y, t0: performance.now() / 1000, gotas });
      vista.temblor = 28;
      sonido.crack();
      vibrar(e.id === vista.miId ? [200, 80, 200] : 60);
      return true;
    }
    case 'medicos':
      sonido.sirena();
      return true;
    case 'penalti':
      vista.texto('¡PENALTI!', W / 2, H / 2 - 40, '#ffd23f', 2.2, 2);
      sonido.pitido();
      // la grada murmura cada vez más fuerte y la música baja
      grada.empezar(); musica.atenuar(0.2);
      return true;
    case 'penaltiTiro':
      sonido.pitido();
      return true;
    case 'parada':
      vista.fut.anuncio = { txt: '¡PARADÓN!', color: '#c0ff3e', t0: performance.now() };
      grada.parar('uh'); setTimeout(() => musica.atenuar(1), 2000);
      vista.texto('¡PARADÓN!', e.x + (e.x < W / 2 ? 250 : -250), e.y - 160, '#c0ff3e', 1.8, 2);
      vista.particulasEn(e.x, e.y, 20, ['#c0ff3e', '#ffffff', '#ffd23f'], 450, true);
      vista.temblor = 12;
      sonido.gol();
      if (e.id === vista.miId) vibrar([60, 40, 60]);
      return true;
    case 'final':
      return true;
    default:
      return false;  // los demás (toque, choque, boing, portal) los hace juego.js
  }
}

// ============================================================
//  Marcador y botones
// ============================================================
// Durante la segada, el penalti y la celebración de un gol escondemos los botones
// (no hacen falta y taparían la portería de la derecha)
export function ocultarMandos(vista) {
  return !!vista.fut.cine || vista.fut.fase === 'gol' || vista.fut.fase === 'intro';
}

export function hud(vista) {
  if (vista.fut.fase === 'intro') return '';
  const m = vista.fut.marcador;
  return `<span style="color:${COLOR.rojo}">${NOMBRE.rojo} ${m.rojo}</span>`
    + `<span class="guion">–</span>`
    + `<span style="color:${COLOR.azul}">${m.azul} ${NOMBRE.azul}</span>`
    + (vista.fut.oro ? '<div class="aviso-oro">¡GOL DE ORO!</div>' : '')
    + (vista.fut.meta && !vista.fut.oro ? `<span class="meta">${vista.fut.meta}</span>` : '');
}

export function estadoBotones(vista) {
  const yo = vista.yoServidor;
  if (!yo) return null;
  const per = (vista.init.personajes || []).find((p) => p.id === yo.p);
  // ¿hay alguien al lado para el PUNCH? (lo mismo que comprueba el servidor)
  const foto = vista.ultimaFoto;
  const alcance = 30 * 2 + 34;
  const cerca = !!foto && foto.j.some((o) => o.id !== yo.id && o.z <= 8 && Math.hypot(o.x - yo.x, o.y - yo.y) < alcance + 10);
  return {
    a: { texto: 'CHUTAR' },
    b: { texto: per ? per.poder.toUpperCase() : 'PODER', recarga: yo.pc || 0, apagado: !vista.init.poderes },
    c: { texto: 'SALTAR' },
    d: { texto: 'SEGADA', recarga: yo.sg || 0, apagado: !yo.so, resaltado: !!yo.so },
    e: { texto: 'PUNCH', recarga: yo.pu || 0, apagado: (yo.pu || 0) > 0 || !cerca, resaltado: !(yo.pu > 0) && cerca },
    f: yo.o ? { texto: vista.init.objetos[yo.o], resaltado: true } : { oculto: true },
  };
}

// ============================================================
//  Cine: médicos (en el mundo) y bandas de película (en pantalla)
// ============================================================
// bata blanca, pantalón blanco y cruz roja en el pecho, la espalda y la gorra
const cruz = (g, T) => {
  const J = g.userData.J, rojo = new T.MeshLambertMaterial({ color: 0xd90429 }), blanco = new T.MeshLambertMaterial({ color: 0xffffff });
  const pon = (p, x, y, z, e, m, dx, dy) => { const o = new T.Mesh(new T.BoxGeometry(0.03, dy, dx), m); o.position.set(x, y, z); o.scale.setScalar(e); p.add(o); };
  for (const s of [-1, 1]) { pon(J.pecho, s * 0.165, 0.1, 0, 1, blanco, 0.2, 0.2); pon(J.pecho, s * 0.172, 0.1, 0, 1, rojo, 0.05, 0.16); pon(J.pecho, s * 0.172, 0.1, 0, 1, rojo, 0.16, 0.05); }
};
const MEDICO = [0, 1].map((i) => ({ nombre: 'Médico ' + i, color: '#ffffff', acento: '#ffffff', sombrero: 'gorra', alCrear: cruz }));

// el tiempo que hace, por encima de todos (y el rayo)
function encimaClima(ctx, vista) {
  const f = vista.fut, cl = vista.ultimaFoto && vista.ultimaFoto.cl, t = performance.now() / 1000; if (!f.estadio) return; tiempoLoco(ctx, cl, f.estadio, t);
  const ry = f.rayo, q = ry ? (performance.now() - ry.t0) / 1000 : 9;
  if (ry && ry.cae && q < 0.35) { const S = f.estadio; ctx.save(); ctx.fillStyle = `rgba(255,255,255,${0.75 * (1 - q / 0.35)})`; ctx.fillRect(S.x0, S.y0, S.an, S.al); for (const [lw, c] of [[26, 'rgba(150,190,255,0.7)'], [9, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath(); let x = ry.x + 120; ctx.moveTo(x, S.y0); for (let k = 1; k <= 7; k++) { const y = S.y0 + (ry.y - S.y0) * k / 7; x = ry.x + (k < 7 ? Math.sin(k * 41.7 + ry.x) * 70 + 120 * (1 - k / 7) : 0); ctx.lineTo(x, y); } ctx.stroke(); } ctx.restore(); }
}
export function encima(ctx, vista, estado, dt) {
  encimaClima(ctx, vista);
  const c = vista.fut.cine;
  if (!c || c.tipo !== 'segada' || c.t < 2.0 || c.t > 4.3 || !estado) return;
  const v = estado.jugadores.find((q) => q.id === c.a);
  if (!v) return;
  // Médicos en CÁMARA RÁPIDA: entran corriendo, nube de curación y se van
  const f = (c.t - 2.0) / 2.3;                  // 0 -> 1
  const desdeY = -140;
  let y;
  if (f < 0.3) y = desdeY + (v.y - 30 - desdeY) * (f / 0.3);
  else if (f < 0.7) y = v.y - 30;
  else y = v.y - 30 + (desdeY - (v.y - 30)) * ((f - 0.7) / 0.3);
  const carrera = f < 0.3 || f >= 0.7;
  const t = performance.now() / 1000;
  const con3d = vista.con3d && prepararMunecos([0, 1].map((i) => ({ clave: 'medico' + i, info: MEDICO[i], vx: 0, vy: carrera ? (f < 0.3 ? 420 : -420) : 0, z: 0, expr: 'feliz', mirar: { x: i ? -1 : 1, y: 0 }, ppm: 70 * vista.escala * vista.dpr })), dt * 2.5);
  vista.fut.medicos.forEach((anim, i) => {
    const x = v.x + (i ? 55 : -55);
    if (con3d) { ctx.save(); ctx.translate(x, y + (i ? 6 : 0)); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 30, 12, 0, 0, 7); ctx.fill(); dibujarMuneco(ctx, 'medico' + i, 70); ctx.restore(); return; }
    anim.actualizar(dt * 4, { vx: carrera ? 400 : 0, vy: 0, expr: carrera ? 'esfuerzo' : 'feliz' });
    ctx.save(); ctx.translate(x, y + (i ? 6 : 0));
    dibujarPersonaje(ctx, { color: '#f8f9fa', anim, expr: carrera ? 'esfuerzo' : 'feliz', escala: 0.8 });
    // cruz roja en la gorra
    ctx.fillStyle = '#d90429';
    ctx.fillRect(-5, -118, 10, 26); ctx.fillRect(-13, -110, 26, 10);
    ctx.restore();
  });
  // camilla entre los dos
  ctx.fillStyle = '#f1faee'; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(v.x - 45, y - 48, 90, 22, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d90429'; ctx.fillRect(v.x - 6, y - 45, 12, 16);
  // nube de curación (como en los dibujos: polvo, estrellas y vendas volando)
  if (!carrera) {
    for (let k = 0; k < 9; k++) {
      const a = t * 9 + k * 0.7;
      ctx.fillStyle = k % 2 ? '#e9ecef' : '#ced4da';
      ctx.beginPath(); ctx.arc(v.x + Math.cos(a) * 45, v.y - 60 + Math.sin(a * 1.3) * 35, 30, 0, Math.PI * 2); ctx.fill();
    }
    for (let k = 0; k < 4; k++) estrella(ctx, v.x + Math.cos(t * 12 + k) * 60, v.y - 70 + Math.sin(t * 10 + k) * 50, 10, '#ffd23f');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
    for (let k = 0; k < 3; k++) {
      const a = t * 14 + k * 2;
      ctx.beginPath(); ctx.moveTo(v.x + Math.cos(a) * 30, v.y - 60); ctx.lineTo(v.x + Math.cos(a) * 80, v.y - 90 + Math.sin(a) * 20); ctx.stroke();
    }
  }
}

export function dibujarPantalla(ctx, vista, estado, W, H) {
  const c = vista.fut.cine, av = vista.fut.avisoClima;
  if (av && !c) { const q = (performance.now() - av.t0) / 1000; if (q < 2.6) { const [txt, col] = CLIMA[av.k] || ['', '#fff'], a = Math.min(1, q * 6, (2.6 - q) * 3); ctx.save(); ctx.globalAlpha = a; ctx.font = `bold ${Math.min(24, W / 24)}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const an = ctx.measureText(txt).width + 34; ctx.fillStyle = 'rgba(20,20,42,0.82)'; ctx.beginPath(); ctx.roundRect(W / 2 - an / 2, H * 0.27 - 20, an, 40, 20); ctx.fill(); ctx.fillStyle = col; ctx.fillText(txt, W / 2, H * 0.27 + 1); ctx.restore(); } }
  if (!c) return;
  const t = performance.now() / 1000;
  // bandas negras de cine arriba y abajo
  const banda = Math.min(H * 0.11, 45);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, banda);
  ctx.fillRect(0, H - banda, W, banda);
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const nombre = (id) => vista.jugadoresSala.get(id)?.nombre || '?';
  const yTexto = H - banda / 2;   // los rótulos van en la banda de abajo (arriba está el marcador)
  if (c.tipo === 'segada') {
    if (c.t < 2.0) {
      // grabando a cámara lenta
      ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff2d2d' : '#550000';
      ctx.beginPath(); ctx.arc(24, yTexto, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText('CÁMARA LENTA', 40, yTexto);
      ctx.textAlign = 'right';
      ctx.fillText(`${nombre(c.de)} → ${nombre(c.a)}`, W - 16, yTexto);
      // viñeta oscura alrededor
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = g; ctx.fillRect(0, banda, W, H - 2 * banda);
    } else {
      ctx.fillStyle = '#7ae582';
      ctx.fillText('▶▶ ×8  ASISTENCIA MÉDICA', 16, yTexto);
    }
  } else if (c.tipo === 'penalti') {
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'center';
    let txt = `PENALTI: ${nombre(c.tirador)} contra ${nombre(c.portero)}`;
    if (c.etapa === 'elegir') {
      const quien = [!c.eligioT && nombre(c.tirador), !c.eligioP && nombre(c.portero)].filter(Boolean).join(' y ');
      txt += quien ? `  ·  eligiendo: ${quien} (${c.quedan} s)` : '';
    }
    ctx.fillText(txt, W / 2, H - banda / 2);
  }
}

// ============================================================
//  CÁMARA DEL PENALTI (vista en perspectiva desde detrás del que chuta)
// ------------------------------------------------------------
//  Idea: cada punto del campo (x, y) y su altura h se pasan a dos
//  medidas desde el punto de vista del que chuta:
//     d = distancia a la línea de gol (hacia el que chuta)
//     u = desplazamiento a los lados (derecha del que chuta = positivo)
//  y luego se proyectan como en una foto: lo lejano se ve pequeño.
//     x_pantalla = centro + u * FOCAL / profundidad
//     y_pantalla = horizonte + (alturaCamara - h) * FOCAL / profundidad
//  Todo se dibuja en una pantalla "virtual" de 780x360 que luego se escala.
// ============================================================
const VW = 780, VH = 360;
const FOCAL = 1530, ALTURA_CAM = 75, HORIZONTE = 147, DETRAS = 640;
const K_PERSONAJE = 0.35;      // los muñecos un poco más pequeños de lo "real", para que quepa todo
const ALTO_PORTERIA = 120, FONDO_PORTERIA = 70;

export function dibujarEspecial(ctx, vista, estado, dt, W, H) {
  const f = vista.fut;
  if (f.intro) { dibujarPresentacion(ctx, vista, f.intro, dt, W, H); return true; }
  const c = f.cine && f.cine.tipo === 'penalti' ? f.cine
    : (performance.now() < f.penaltiHasta ? f.ultimoPenalti : null);
  if (!c || c.x0 === undefined || !estado) return false;
  dibujarPenalti(ctx, vista, estado, c, dt, W, H);
  return true;
}

function dibujarPenalti(ctx, vista, estado, c, dt, W, H) {
  const f = vista.fut;
  const t = performance.now() / 1000;
  const cy = vista.mapa.alto / 2;
  const g = c.x0 === 0 ? f.porterias[0] : f.porterias[1];
  const dP = Math.abs(c.punto.x - c.x0);           // distancia del punto de penalti
  const CAMD = dP + DETRAS;                          // la cámara está detrás del que chuta
  const area = Math.min(vista.mapa.ancho * 0.13, 220);

  // de coordenadas del campo a (d, u)
  const aDU = (x, y) => ({ d: (x - c.x0) * c.dir, u: (y - cy) * -c.dir });
  // de (u, d, h) a la pantalla virtual
  const P = (u, d, h = 0) => {
    const prof = Math.max(30, CAMD - d);
    const k = FOCAL / prof;
    return { x: VW / 2 + u * k, y: HORIZONTE + (ALTURA_CAM - h) * k, k };
  };

  // pantalla virtual centrada y escalada
  const esc = Math.max(W / VW, H / VH);   // "cover": rellena toda la pantalla
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(esc, esc);
  ctx.translate(-VW / 2, -VH / 2);

  // ---- cielo y gradas ----
  const cielo = ctx.createLinearGradient(0, 0, 0, VH * 0.6);
  cielo.addColorStop(0, '#0b132b'); cielo.addColorStop(1, '#3a506b');
  ctx.fillStyle = cielo; ctx.fillRect(-200, -200, VW + 400, VH + 400);
  for (const lx of [60, VW - 60]) {   // focos del estadio
    const luz = ctx.createRadialGradient(lx, 10, 2, lx, 10, 90);
    luz.addColorStop(0, 'rgba(255,255,220,0.9)'); luz.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = luz; ctx.beginPath(); ctx.arc(lx, 10, 90, 0, Math.PI * 2); ctx.fill();
  }
  const yGrada = P(0, -220).y;
  const euforia = Math.max(0, 1 - (performance.now() / 1000 - f.tGol) / 3);
  const tema = TEMAS[vista.mapa.id] ? vista.mapa.id : 'champinon';
  if (!gradaDeFrente(ctx, tema, -200, VW + 200, yGrada + 6, 150, t, euforia)) for (let fila = 0; fila < 7; fila++) {
    const y = yGrada - 12 - fila * 15;
    for (let k = 0; k < 40; k++) {
      const x = -40 + k * 22 + (fila % 2) * 11;
      const salto = Math.abs(Math.sin(t * (3 + euforia * 9) + k * 1.7 + fila)) * (1 + euforia * 7);
      ctx.fillStyle = ['#ff4d6d', '#4cc9f0', '#ffd23f', '#ffffff', '#b388ff'][(k + fila * 3) % 5];
      ctx.beginPath(); ctx.arc(x, y - salto, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  // vallas de publicidad
  const yVallaArriba = P(0, -200, 28).y, yVallaAbajo = P(0, -200, 0).y;
{ const an = 170, des = (t * 20) % (an * 4), h = yVallaAbajo - yVallaArriba, L = [['BAR MANOLO: MENÚ 9 €', '#0f5a3a'], ['CHAPA Y PINTURA PACO', '#e9b83a'], ['🍕 PIZZA FRÍA', '#4a2a86'], ['SE VENDE OPEL CORSA', '#0f2f5a']]; ctx.font = `bold ${h * 0.5}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let k = -6; k < 12; k++) { const [x, c] = L[((k % 4) + 4) % 4], px = k * an - des; ctx.fillStyle = c; ctx.fillRect(px, yVallaArriba, an - 1.5, h); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(px, yVallaArriba, an - 1.5, h * 0.16); ctx.fillStyle = c === '#e9b83a' ? '#1b1b2f' : '#ffffff'; ctx.fillText(x, px + an / 2, yVallaArriba + h * 0.56, an - 14); } }

  // ---- césped con rayas en perspectiva ----
  for (let d = -200, i = 0; d < CAMD; d += 70, i++) {
    const a = P(0, d), b = P(0, d + 70);
    ctx.fillStyle = i % 2 ? TEMAS[tema].a : TEMAS[tema].b;
    ctx.fillRect(-200, a.y, VW + 400, b.y - a.y + 1);
  }
  // ---- líneas ----
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineCap = 'round';
  const linea = (u1, d1, u2, d2) => {
    const a = P(u1, d1), b = P(u2, d2);
    ctx.lineWidth = 2.5 * a.k; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  };
  linea(-2000, 0, 2000, 0);                                // línea de gol
  linea(-(g + 90), 0, -(g + 90), area);                    // área
  linea(g + 90, 0, g + 90, area);
  linea(-(g + 90), area, g + 90, area);
  const ps = P(0, dP);                                     // punto de penalti
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(ps.x, ps.y, 4 * ps.k, 1.5 * ps.k, 0, 0, Math.PI * 2); ctx.fill();

  // ---- portería: red del fondo y laterales ----
  const red = (puntos) => {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); puntos.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.fill();
  };
  const atras = [P(-g, -FONDO_PORTERIA, 0), P(g, -FONDO_PORTERIA, 0), P(g, -FONDO_PORTERIA, ALTO_PORTERIA), P(-g, -FONDO_PORTERIA, ALTO_PORTERIA)];
  red(atras);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
  for (let k = 0; k <= 16; k++) {                          // cuadrícula de la red
    const u = -g + (2 * g * k) / 16;
    const a = P(u, -FONDO_PORTERIA, 0), b = P(u, -FONDO_PORTERIA, ALTO_PORTERIA);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let k = 0; k <= 8; k++) {
    const h = (ALTO_PORTERIA * k) / 8;
    const a = P(-g, -FONDO_PORTERIA, h), b = P(g, -FONDO_PORTERIA, h);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (const s of [-1, 1]) red([P(s * g, 0, ALTO_PORTERIA), P(s * g, -FONDO_PORTERIA, ALTO_PORTERIA), P(s * g, -FONDO_PORTERIA, 0), P(s * g, 0, 0)]);

  // ---- personajes y balón (de lejos a cerca) ----
  const sala = vista.jugadoresSala;
  const tirador = estado.jugadores.find((q) => q.id === c.tirador);
  const portero = estado.jugadores.find((q) => q.id === c.portero);
  const balon = estado.balon;
  const cosas = [];
  // los dos, con su muñeco del vestíbulo (el portero de frente, el que chuta de espaldas)
  const con3d = hayMunecos(), pet = [], PM = 66 * K_PERSONAJE;
  const eq = (id) => { const i = sala.get(id) || { color: '#cccccc', nombre: '?' }; return { ...i, acento: COLOR[i.equipo] || i.color }; };
  if (con3d && portero) { const pd = aDU(portero.x, portero.y), des = pd.u / (0.65 * g); pet.push({ clave: portero.id, info: eq(portero.id), vx: 0, vy: 0, z: 0, ang: Math.PI / 2, incl: 5, expr: portero.c === 'celebra' ? 'celebra' : 'feliz', guantes: true, pose: Math.abs(des) > 0.15 ? 'estirada' : 'portero', ppm: P(pd.u, pd.d, 0).k * PM * esc * vista.dpr }); }
  if (con3d && tirador) { const td = aDU(tirador.x, tirador.y); pet.push({ clave: tirador.id, info: eq(tirador.id), vx: 0, vy: c.etapa === 'tiro' && c.t < 0.8 ? -300 : 0, z: 0, ang: -Math.PI / 2, incl: 8, expr: tirador.c === 'celebra' ? 'celebra' : 'feliz', yeso: !!tirador.ys, ppm: P(td.u, td.d, 0).k * PM * esc * vista.dpr }); }
  if (pet.length) prepararMunecos(pet, dt);
  const sombra = (k) => { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 17 * k, 5 * k, 0, 0, 7); ctx.fill(); };

  if (balon) {
    const bd = aDU(balon.x, balon.y);
    // altura del balón: sube según se acerca a la portería
    const prog = Math.max(0, Math.min(1.3, (dP - bd.d) / Math.max(1, dP)));
    const h = c.etapa === 'elegir' ? 0 : 55 * Math.sin(Math.min(1, prog) * Math.PI * 0.5);
    cosas.push({ d: bd.d, dibujar: () => {
      const suelo = P(bd.u, bd.d, 0), p = P(bd.u, bd.d, h + 11);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(suelo.x, suelo.y, 11 * suelo.k, 3.5 * suelo.k, 0, 0, Math.PI * 2); ctx.fill();
      const r = 11 * p.k;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * (c.etapa === 'tiro' ? 25 : 0));
      ctx.fillStyle = '#fff'; ctx.strokeStyle = LINEA; ctx.lineWidth = Math.max(1.5, r * 0.15);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = LINEA;
      for (let k = 0; k < 5; k++) { const a = k * 1.256; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.28, 0, 7); ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } });
  }
  // postes y larguero (en d = 0)
  cosas.push({ d: 0.01, dibujar: () => {
    for (const s of [-1, 1]) {
      const a = P(s * g, 0, 0), b = P(s * g, 0, ALTO_PORTERIA);
      ctx.strokeStyle = LINEA; ctx.lineWidth = 7 * a.k; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * a.k; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    const a = P(-g, 0, ALTO_PORTERIA), b = P(g, 0, ALTO_PORTERIA);
    ctx.strokeStyle = LINEA; ctx.lineWidth = 7 * a.k; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * a.k; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  } });
  if (portero) {
    const pd = aDU(portero.x, portero.y);
    const info = sala.get(portero.id) || {};
    // mientras elige, el portero se mueve de lado a lado para poner nervioso
    const baile = c.etapa === 'elegir' ? Math.sin(t * 3) * 18 : 0;
    const desvio = pd.u / (0.65 * g);                     // -1 izquierda … 1 derecha
    f.animPortero.actualizar(dt, { expr: portero.c, mirar: { x: 0, y: 1 } });
    cosas.push({ d: pd.d, dibujar: () => {
      const p = P(pd.u + baile, pd.d, 0);
      ctx.save(); ctx.translate(p.x, p.y);
      if (con3d) sombra(p.k);
      if (Math.abs(desvio) > 0.15) {                     // ¡estirada!
        ctx.translate(0, -50 * p.k * K_PERSONAJE);
        ctx.rotate(Math.max(-1, Math.min(1, desvio)) * 1.25);
        ctx.translate(0, 50 * p.k * K_PERSONAJE);
      }
      if (con3d) { ctx.translate(0, -portero.z * p.k * K_PERSONAJE); dibujarMuneco(ctx, portero.id, p.k * PM); }
      else dibujarPersonaje(ctx, { ...info, tipo: portero.p, camiseta: COLOR[info.equipo], guantes: true,
        expr: portero.c, anim: f.animPortero, z: portero.z, escala: p.k * K_PERSONAJE });
      ctx.restore();
    } });
  }
  if (tirador) {
    const td = aDU(tirador.x, tirador.y);
    const info = sala.get(tirador.id) || {};
    const corriendo = c.etapa === 'tiro' && c.t < 0.8;
    f.animTirador.actualizar(dt, { vx: corriendo ? 300 : 0, expr: 'esfuerzo' });
    cosas.push({ d: td.d, dibujar: () => {
      const p = P(td.u, td.d, 0);
      ctx.save(); ctx.translate(p.x, p.y);
      if (con3d) { sombra(p.k); dibujarMuneco(ctx, tirador.id, p.k * PM); }
      else dibujarPersonaje(ctx, { ...info, tipo: tirador.p, camiseta: COLOR[info.equipo], yeso: tirador.ys,
        espaldas: true, dorsal: 7, expr: 'esfuerzo', anim: f.animTirador, z: 0, escala: p.k * K_PERSONAJE });
      ctx.restore();
    } });
  }
  cosas.sort((a, b) => a.d - b.d);   // lo más lejano primero
  for (const k of cosas) k.dibujar();

  // ---- rótulo grande (¡GOOOL! / ¡PARADÓN!) ----
  const an = f.anuncio;
  if (an) {
    const edad = (performance.now() - an.t0) / 1000;
    if (edad < 2.2) {
      const s = edad < 0.3 ? 0.4 + (edad / 0.3) * 0.9 : 1.3 - Math.min(0.3, (edad - 0.3) * 0.6);
      ctx.save(); ctx.translate(VW / 2, VH * 0.42); ctx.rotate(Math.sin(edad * 10) * 0.05); ctx.scale(s, s);
      ctx.font = 'bold 64px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = LINEA;
      ctx.strokeText(an.txt, 0, 0); ctx.fillStyle = an.color; ctx.fillText(an.txt, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}
