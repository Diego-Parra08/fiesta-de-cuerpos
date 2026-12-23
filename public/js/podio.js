// ============================================================
//  podio.js — Podio animado con los personajes
// ------------------------------------------------------------
//  Se usa en los resultados de cada partida y en la pantalla
//  del "campeón de la noche". Recibe GRUPOS (los empatados van
//  juntos en el mismo escalón):
//     [[ganadores...], [segundos...], [terceros...]]
//  Los del primer escalón bailan, saltan y les cae confeti;
//  los demás aplauden más o menos contentos.
// ============================================================

import { AnimPersonaje, dibujarPersonaje } from './personaje.js';
import { hayMunecos, prepararMunecos, dibujarMuneco } from './munecos.js';

const LINEA = '#1b1b2f';
const COLORES_ESCALON = ['#ffd23f', '#d9dde8', '#e09f5a'];
const ALTURA_ESCALON = [1, 0.66, 0.42];
const CONFETI = ['#ff4d6d', '#ffd23f', '#4cc9f0', '#7ae582', '#b388ff', '#ffffff'];

export class Podio {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.grupos = [];
    this.anims = new Map();
    this.confeti = [];
    this.corriendo = false;
    this.t = 0;
  }

  // grupos: [[jugador, ...], ...] con {id, nombre, color, sombrero, cara, personaje?}
  // extra: {etiqueta(jugador) -> texto debajo del nombre (p. ej. "+5")}
  mostrar(grupos, extra = {}) {
    this.grupos = (grupos || []).slice(0, 3).filter((g) => g && g.length);
    this.extra = extra;
    this.confeti = [];
    this.t = 0;
    if (!this.corriendo) {
      this.corriendo = true;
      this.ultimo = performance.now();
      const bucle = (ahora) => {
        if (!this.corriendo) return;
        requestAnimationFrame(bucle);
        const dt = Math.min(0.05, (ahora - this.ultimo) / 1000);
        this.ultimo = ahora;
        this.dibujar(dt);
      };
      requestAnimationFrame(bucle);
    }
  }

  parar() { this.corriendo = false; }

  animDe(id) {
    let a = this.anims.get(id);
    if (!a) { a = new AnimPersonaje(); this.anims.set(id, a); }
    return a;
  }

  dibujar(dt) {
    const c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = c.clientWidth, H = c.clientHeight;
    if (!W || !H) return;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    this.t += dt;
    const t = this.t;
    if (!this.grupos.length) return;

    // orden en pantalla: 2º a la izquierda, 1º en el centro, 3º a la derecha
    const orden = [1, 0, 2].filter((i) => this.grupos[i]);
    const anchoEsc = Math.min(W / 3.3, 220);
    const altoMax = H * 0.3;
    const suelo = H - 6;
    const x0 = W / 2 - (orden.length * anchoEsc) / 2;
    // focos de luz sobre el ganador
    const xg = x0 + orden.indexOf(0) * anchoEsc + anchoEsc / 2;
    const foco = ctx.createRadialGradient(xg, suelo - altoMax, 10, xg, suelo - altoMax, H * 0.8);
    foco.addColorStop(0, 'rgba(255,230,120,0.35)'); foco.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = foco; ctx.fillRect(0, 0, W, H);

    // los muñecos 3D con su outfit: el primero baila, el segundo aplaude y el tercero da saltitos
    const con3d = hayMunecos(), escalaDe = (n) => Math.min(0.68, (H * 0.52) / 165, (anchoEsc / Math.max(1, n)) / 88);
    const saltoDe = (pos, i) => (pos === 0 ? Math.max(0, Math.sin(t * 2.2 + i) - 0.85) * 160 : pos === 2 ? Math.max(0, Math.sin(t * 5 + i)) * 14 : 0);
    if (con3d) {
      prepararMunecos(orden.flatMap((pos) => this.grupos[pos].map((j, i) => ({
        clave: 'podio' + j.id, info: j, vx: 0, vy: 0, z: 0, ang: Math.PI / 2 - (pos === 1 ? -0.3 : pos === 2 ? 0.3 : 0), incl: 6, expr: pos === 0 ? 'celebra' : 'feliz',
        emote: pos === 1 ? { id: 'aplauso', edad: 0.3 + (t * 1 % 1.9) } : null, ppm: 76 * escalaDe(this.grupos[pos].length) * dpr,
      }))), dt);
    }
    orden.forEach((pos, k) => {
      const grupo = this.grupos[pos];
      const x = x0 + k * anchoEsc;
      // el escalón sube como un ascensor al principio
      const sube = Math.min(1, Math.max(0, (t - pos * 0.25) * 2.5));
      const alto = altoMax * ALTURA_ESCALON[pos] * (1 - Math.pow(1 - sube, 3));
      const top = suelo - alto;
      ctx.fillStyle = COLORES_ESCALON[pos]; ctx.strokeStyle = LINEA; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x + 4, top, anchoEsc - 8, alto, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = LINEA; ctx.font = `bold ${Math.max(18, alto * 0.45)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (alto > 20) ctx.fillText(String(pos + 1), x + anchoEsc / 2, top + alto / 2);
      if (sube < 1) return;

      // personajes encima del escalón
      const n = grupo.length;
      const escala = con3d ? escalaDe(n) : Math.min(0.55, (H * 0.5) / 165, (anchoEsc / Math.max(1, n)) / 95);
      grupo.forEach((j, i) => {
        const px = x + anchoEsc * ((i + 0.5) / n);
        const anim = this.animDe(j.id);
        // los ganadores saltan y bailan; los segundos aplauden; los terceros saludan
        let z = 0, expr = 'feliz';
        if (con3d) z = saltoDe(pos, i);
        else if (pos === 0) { expr = 'celebra'; z = Math.max(0, Math.sin(t * 5 + i)) * 45; }
        else if (pos === 1) { z = Math.max(0, Math.sin(t * 3 + i)) * 12; }
        if (!con3d) anim.actualizar(dt, { expr, z, vx: pos === 0 ? Math.sin(t * 4 + i) * 60 : 0 });
        ctx.save();
        ctx.translate(px, top - z * escala);
        if (con3d) dibujarMuneco(ctx, 'podio' + j.id, 76 * escala);
        else dibujarPersonaje(ctx, { ...j, tipo: j.tipo || null, anim, expr, escala });
        ctx.restore();
        // nombre (y texto extra)
        ctx.font = `bold ${Math.max(11, 15 * escala * 2)}px "Trebuchet MS", sans-serif`;
        ctx.lineWidth = 4; ctx.strokeStyle = LINEA; ctx.fillStyle = j.color || '#fff';
        const yN = top - 175 * escala - z * escala;
        ctx.strokeText(j.nombre, px, yN); ctx.fillText(j.nombre, px, yN);
        const ex = this.extra.etiqueta ? this.extra.etiqueta(j) : '';
        if (ex) {
          ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffd23f';
          ctx.strokeText(ex, px, yN - 15); ctx.fillText(ex, px, yN - 15);
        }
      });
      // confeti para el primero
      if (pos === 0 && Math.random() < 0.6) {
        this.confeti.push({ x: x + Math.random() * anchoEsc, y: -10, vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 80,
          r: 3 + Math.random() * 4, giro: Math.random() * 6, color: CONFETI[Math.floor(Math.random() * CONFETI.length)] });
      }
    });

    // confeti
    this.confeti = this.confeti.filter((p) => p.y < H + 10);
    for (const p of this.confeti) {
      p.x += (p.vx + Math.sin(t * 3 + p.giro) * 30) * dt; p.y += p.vy * dt; p.giro += dt * 6;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.giro);
      ctx.fillStyle = p.color; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
  }
}
