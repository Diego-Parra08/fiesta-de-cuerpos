// ============================================================
//  presentacion.js — Presentación del fútbol, estilo anime
// ------------------------------------------------------------
//  Sin una sola palabra: todo son caras y gestos.
//  in = { t, o: [equipos en orden], s: semilla, te: s por equipo, tv: s del final }
//  1) PLANOS: las caras de un equipo, muy concentrados. Se quedan quietos,
//     clavan la mirada en la cámara y les brillan los ojos
//  2) EQUIPO: todos juntos a contraluz; ¡relámpago! y le hacen un gesto al rival
//  3) lo mismo con el otro equipo
//  4) CARA A CARA: los ojos de unos contra los de otros, con un rayo en medio
// ============================================================
import { prepararMunecos, dibujarMuneco, dibujarPlano, ojosDe, hayMunecos } from './munecos.js';
import { juntos, caraDe } from './provocar.js';
import { sonido, musica, vibrar } from './audio.js';

const cl = (x) => Math.max(0, Math.min(1, x)), suave = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k, frena = (x) => 1 - Math.pow(1 - cl(x), 3);
const azarDe = (s) => { s = (Math.abs(Math.floor(s)) * 7919 + 13) % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const TONO = { rojo: { hondo: '#1a0209', medio: '#8c0f2c', vivo: '#ff3b5f', claro: '#ffd0d8' }, azul: { hondo: '#020a1c', medio: '#0d4c96', vivo: '#38b6ff', claro: '#d3f1ff' } };
const T_EQUIPO = 1.45;                                   // lo que dura el plano de todos juntos

// ---------- dibujos de cómic ----------
// líneas de concentración: cuñas desde los bordes hacia un punto; cambian 14 veces por segundo
function foco(ctx, w, h, cx, cy, color, sem, n, dentro, alfa) {
  const az = azarDe(sem), R = Math.hypot(w, h); ctx.fillStyle = color; ctx.globalAlpha = alfa; ctx.beginPath();
  for (let k = 0; k < n; k++) { const a = (k + az()) / n * Math.PI * 2, g = 0.004 + az() * 0.02, r = dentro * (0.85 + az() * 0.55), ex = 1.45; ctx.moveTo(cx + Math.cos(a) * r * ex, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a - g) * R, cy + Math.sin(a - g) * R); ctx.lineTo(cx + Math.cos(a + g) * R, cy + Math.sin(a + g) * R); ctx.closePath(); }
  ctx.fill(); ctx.globalAlpha = 1;
}
// rayas de velocidad de lado a lado
function rayas(ctx, w, h, t, color, dir, n, alfa) { ctx.fillStyle = color; for (let k = 0; k < n; k++) { const az = azarDe(k * 31 + 5), y = az() * h, l = w * (0.25 + az() * 0.6), v = w * (2.4 + az() * 3), x = ((az() * w * 2 + t * v) % (w * 2)) - w * 0.6; ctx.globalAlpha = alfa * (0.35 + az() * 0.65); ctx.fillRect(dir > 0 ? x : w - x - l, y, l, 1 + az() * h * 0.012); } ctx.globalAlpha = 1; }
// llamarada del color del equipo
function aura(ctx, x, y, an, al, t, c, sem, alfa = 1) {
  for (const [e, col, a] of [[1, c.medio, 0.55], [0.8, c.vivo, 0.5], [0.55, c.claro, 0.4]]) { ctx.fillStyle = col; ctx.globalAlpha = a * alfa; ctx.beginPath(); ctx.moveTo(x - an * e, y); const n = 16; for (let k = 0; k <= n; k++) { const f = k / n * 2 - 1, pico = k % 2 ? 1 : 0.72, alt = al * e * (1 - Math.abs(f) ** 2.2 * 0.75) * pico * (0.86 + 0.16 * Math.sin(t * 13 + k * 2.1 + sem) + 0.08 * Math.sin(t * 29 + k * 5)); const px = x + f * an * e + Math.sin(t * 9 + k + sem) * an * 0.05; ctx.quadraticCurveTo(px - an * e / n * (k % 2 ? 0.2 : 1.6), y - alt * (k % 2 ? 0.7 : 0.8), px, y - alt); } ctx.lineTo(x + an * e, y); ctx.fill(); } ctx.globalAlpha = 1;
}
function chispas(ctx, w, h, t, c, n, dir = 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < n; k++) { const az = azarDe(k * 17 + 3), v = 0.25 + az() * 0.5, f = (t * v + az()) % 1, x = (az() * 1.2 - 0.1) * w + dir * f * w * 0.4 + Math.sin(t * 3 + k) * 8, y = h * (1.05 - f * 1.15), r = (1 + az() * 2.6) * h / 390; ctx.globalAlpha = Math.sin(f * Math.PI) * 0.9; ctx.fillStyle = k % 3 ? c.vivo : c.claro; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } ctx.restore(); }
// el brillo de los ojos: una estrella finísima
function brillo(ctx, x, y, r, k, color) { if (k <= 0 || k >= 1) return; const e = Math.sin(k * Math.PI), a = 0.35 + k * 0.4; ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.5 * e + 0.1); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.5 * e + 0.1, 0, 7); ctx.fill(); ctx.rotate(a); ctx.fillStyle = '#fff'; for (const [l, g2] of [[1.5, 0], [0.85, Math.PI / 2]]) { ctx.save(); ctx.rotate(g2); ctx.beginPath(); ctx.moveTo(-r * l * e, 0); ctx.quadraticCurveTo(0, -r * 0.05, r * l * e, 0); ctx.quadraticCurveTo(0, r * 0.05, -r * l * e, 0); ctx.fill(); ctx.restore(); } ctx.restore(); }
function gota(ctx, x, y, r) { ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#d9f3ff'; ctx.strokeStyle = '#0b0814'; ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.moveTo(0, -r * 1.9); ctx.bezierCurveTo(r * 0.5, -r * 0.8, r, -r * 0.3, r, r * 0.25); ctx.arc(0, r * 0.25, r, 0, Math.PI); ctx.bezierCurveTo(-r, -r * 0.3, -r * 0.5, -r * 0.8, 0, -r * 1.9); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-r * 0.35, r * 0.2, r * 0.18, r * 0.4, 0.3, 0, 7); ctx.fill(); ctx.restore(); }
function rayo(ctx, x0, y0, x1, y1, sem, gr, color) {
  const az = azarDe(sem), P = [[x0, y0]], n = 13, L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L; for (let k = 1; k < n; k++) { const f = k / n, d = (az() - 0.5) * L * 0.075; P.push([lerp(x0, x1, f) + nx * d, lerp(y0, y1, f) + ny * d]); } P.push([x1, y1]);
  const tr = () => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }; ctx.save(); ctx.lineJoin = 'miter'; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.globalAlpha = 0.35; ctx.lineWidth = gr * 5; tr(); ctx.globalAlpha = 0.8; ctx.lineWidth = gr * 2.2; tr(); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = gr; tr();
  ctx.lineWidth = gr * 0.5; for (let k = 0; k < 5; k++) { const p = P[1 + Math.floor(az() * (n - 1))]; let [x, y] = p, a = az() * 6.28; ctx.beginPath(); ctx.moveTo(x, y); for (let q = 0; q < 4; q++) { a += (az() - 0.5) * 1.6; x += Math.cos(a) * L * 0.03; y += Math.sin(a) * L * 0.03; ctx.lineTo(x, y); } ctx.stroke(); } ctx.restore();
}

export function terminarPresentacion() { musica.atenuar(1); }

export function dibujarPresentacion(ctx, vista, I, dt, W, H) {
  const t = performance.now() / 1000 - I.t0, ya = I.visto, suena = (id, f) => { if (!ya[id]) { ya[id] = 1; f(); } }, con3d = hayMunecos(), dpr = Math.min(vista.dpr, 2), q14 = Math.floor(t * 14);
  const eqDe = (e) => (vista.ultimaFoto ? vista.ultimaFoto.j.filter((q) => q.q === e).map((q) => vista.jugadoresSala.get(q.id)).filter(Boolean) : []);
  const info = (j, eq) => ({ ...j, acento: vista.colorEquipo?.[eq] || (eq === 'rojo' ? '#ff4d6d' : '#4cc9f0') }), num = Math.floor(t / I.te), B = H * 0.075;
  suena('musica', () => musica.atenuar(0.18));
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (num < I.o.length) { const te = t - num * I.te, corte = I.te - T_EQUIPO; if (te < corte) planos(I.o[num], te, corte, num); else equipo(I.o[num], te - corte, num); } else caraACara(t - I.o.length * I.te);
  // bandas de cine
  const ab = frena(t / 0.4); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, B * ab); ctx.fillRect(0, H - B * ab, W, B * ab);
  ctx.restore();

  // ------------------------------------------------------------
  //  1) Las caras. Hasta 3 jugadores, una pantalla para cada uno; si son más, en viñetas
  // ------------------------------------------------------------
  function planos(eq, te, D, num) {
    const J = eqDe(eq), N = J.length || 1, por = N <= 3 ? 1 : Math.ceil(N / 2), S = Math.ceil(N / por), dS = D / S, s = Math.min(S - 1, Math.floor(te / dS)), ts = te - s * dS, G = J.slice(s * por, s * por + por), m = G.length, c = TONO[eq], sesgo = m > 1 ? H * 0.2 : 0, lista = [], P = [];
    G.forEach((j, i) => {
      const n = s * por + i, sale = cl((ts - i * 0.09) / 0.16), az = azarDe(I.s + n * 57 + num * 11), lado = az() < 0.5 ? -1 : 1, x0 = i * W / m - (i ? sesgo / 2 : 0), x1 = (i + 1) * W / m + (i < m - 1 ? sesgo / 2 : 0), w = x1 - x0;
      const g = (ts / dS) * 1.5, clava = g > 0.75, asp = w / H, z = clava ? frena((g - 0.75) / 0.12) : 0, d = lerp(Math.max(0.98, 0.36 / (0.536 * asp)) * lerp(1.12, 1, cl(g / 0.75)), Math.max(0.53, 0.235 / (0.536 * asp)) * lerp(1.04, 0.96, (g - 0.75) / 0.75), z), tem = clava && g < 0.95 ? (Math.random() - 0.5) * 0.012 : 0;
      P.push({ j, i, n, x0, x1, w, sale, clava, g, lado, sem: q14 * 7 + n * 131 });
      lista.push({ clave: 'pr' + j.id, alta: true, anime: true, info: info(j, eq), vx: 0, vy: 0, ang: Math.PI / 2 - lado * 0.16, luz: clava ? 1 : 0.55, brillo: c.vivo, w: w * dpr, h: H * dpr, emote: { id: caraDe(I.s, n), edad: Math.max(0.01, g), dura: 60, corte: true }, cam: { corte: num + '-' + s, az: lado * lerp(0.2, 0.12, cl(g)), el: -0.1, d, fov: 30, giro: lado * lerp(0.13, 0.05, cl(g)) + tem, sube: lerp(-0.02, 0.028, z) + tem, lado: 0 } });
    });
    // mientras tanto se van creando los que saldrán después, de uno en uno (para que no haya tirones)
    ya.hechos = ya.hechos || new Set(); for (const j of G) ya.hechos.add(j.id); ya.cuenta = (ya.cuenta || 0) + 1;
    const falta = ts > 0.25 && ya.cuenta % 6 === 0 && I.o.flatMap((e) => eqDe(e).map((j) => [j, e])).find(([j]) => !ya.hechos.has(j.id)); if (falta) { ya.hechos.add(falta[0].id); lista.push({ clave: 'pr' + falta[0].id, alta: true, anime: true, info: info(falta[0], falta[1]), vx: 0, vy: 0, ang: 1.57, ppm: 8 }); }
    if (con3d && lista.length) prepararMunecos(lista, dt, 'intro');
    for (const p of P) {
      if (p.sale <= 0) continue; const { x0, x1, w, i, clava, g } = p, dy = (1 - frena(p.sale)) * H * (i % 2 ? 1 : -1) * (m > 1 ? 1 : 0);
      ctx.save(); ctx.translate(0, dy); ctx.beginPath(); const a = i ? sesgo : 0, b = i < m - 1 ? sesgo : 0; ctx.moveTo(x0 + a, 0); ctx.lineTo(x1, 0); ctx.lineTo(x1 - b, H); ctx.lineTo(x0, H); ctx.closePath(); ctx.clip(); ctx.translate(x0, 0);
      // fondo: oscuro, y al clavar la mirada estalla el color
      const o = con3d ? ojosDe('pr' + p.j.id) : [], ox = o.length ? (o[0].x + o[1].x) / 2 * w : w / 2, oy = o.length ? (o[0].y + o[1].y) / 2 * H : H * 0.45, sep = o.length ? Math.max(8, Math.hypot((o[1].x - o[0].x) * w, (o[1].y - o[0].y) * H)) : 60, f = clava ? frena((g - 0.75) / 0.15) : 0;
      const gr = ctx.createRadialGradient(ox, oy, H * 0.1, ox, oy, Math.max(w, H) * 0.8); gr.addColorStop(0, f > 0.02 ? c.vivo : c.medio); gr.addColorStop(lerp(0.4, 0.62, f), f > 0.02 ? c.medio : c.hondo); gr.addColorStop(1, c.hondo); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, H);
      foco(ctx, w, H, ox, oy, '#000', p.sem, 46, H * 0.62, 0.55); if (clava) foco(ctx, w, H, ox, oy, '#fff', p.sem + 3, 54, H * lerp(0.4, 0.6, f), 0.85); else rayas(ctx, w, H, t, c.vivo, p.lado, 14, 0.25);
      if (con3d) dibujarPlano(ctx, 'pr' + p.j.id, 0, 0, w, H);
      // sombra que tapa la mirada hasta que la levanta
      const so = lerp(0.82, 0.2, f), g2 = ctx.createLinearGradient(0, 0, 0, oy + sep * 1.4); g2.addColorStop(0, `rgba(4,2,12,${so})`); g2.addColorStop(0.72, `rgba(4,2,12,${so * 0.75})`); g2.addColorStop(1, 'rgba(4,2,12,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, w, oy + sep * 1.4);
      // la gota de sudor
      if ((p.n + I.s) % 2 === 0 && g > 0.2) { const b2 = cl((g - 0.2) / 1.3); gota(ctx, ox - p.lado * sep * 1.25, oy - sep * 0.55 + b2 * b2 * sep * 1.9, sep * 0.12); }
      if (clava) { suena(`t${num}-${p.n}`, () => { sonido.destello(m > 1 ? 0.5 : 1); if (!i) { sonido.tambor(1); vibrar(40); } }); for (const q of o) brillo(ctx, q.x * w, q.y * H, sep * (m > 1 ? 0.75 : 1.1), (g - 0.75) / 0.42, c.vivo); }
      chispas(ctx, w, H, t, c, clava ? 16 : 7, p.lado);
      if (p.sale < 1 || (clava && g < 0.82)) { ctx.fillStyle = `rgba(255,255,255,${p.sale < 1 ? 1 - p.sale : 0.75 * (1 - (g - 0.75) / 0.07)})`; ctx.fillRect(0, 0, w, H); }
      ctx.restore();
      suena(`e${num}-${p.n}`, () => { sonido.fiu(1); if (!i) sonido.latido(1); });
      if (i && p.sale > 0) { ctx.save(); ctx.translate(0, dy); ctx.lineWidth = 9; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.moveTo(x0 + sesgo, -5); ctx.lineTo(x0, H + 5); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore(); }
    }
  }

  // ------------------------------------------------------------
  //  2) Todos juntos, vistos desde abajo: silueta… relámpago… y gesto
  // ------------------------------------------------------------
  function equipo(eq, te, num) {
    const J = eqDe(eq), N = J.length || 1, c = TONO[eq], luz = te > 0.4, f = frena((te - 0.4) / 0.15), z = 1 + te * 0.05 + (luz ? 0.05 * f : 0), tem = luz && te < 0.62 ? (0.62 - te) * 40 : 0;
    suena('eq' + num, () => { sonido.tension(0.42, 1); }); if (luz) suena('luz' + num, () => { sonido.canon(); sonido.zap(); vibrar([60, 40, 90]); });
    ctx.save(); ctx.translate(W / 2 + (Math.random() - 0.5) * tem, H / 2 + (Math.random() - 0.5) * tem); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
    const gr = ctx.createRadialGradient(W / 2, H * 0.62, 5, W / 2, H * 0.62, W * 0.62); gr.addColorStop(0, luz ? '#fff' : c.vivo); gr.addColorStop(luz ? 0.22 : 0.1, c.vivo); gr.addColorStop(0.6, c.medio); gr.addColorStop(1, c.hondo); ctx.fillStyle = gr; ctx.fillRect(-60, -60, W + 120, H + 120);
    foco(ctx, W, H, W / 2, H * 0.6, luz ? '#fff' : '#000', q14 * 5 + num, luz ? 70 : 40, H * (luz ? 0.62 : 0.5), luz ? 0.7 : 0.5);
    const ppu = Math.min(H * 1.08 / 1.95, W * 0.97 / Math.max(1.6, N > 5 ? N * 0.5 : N * 0.72)), paso = Math.min(ppu * 0.98, W * 0.97 / N), L = J.map((_, k) => { const d = N <= 5 || k % 2 === 0; return { x: W / 2 + (k - (N - 1) / 2) * paso, y: Math.max(H * 1.0, H * 0.16 + ppu * 1.95) + (d ? 0 : -H * 0.09), e: d ? 1 : 0.92 }; });
    for (const [k, s] of L.entries()) aura(ctx, s.x, H * 1.05, ppu * 0.62, ppu * (luz ? 2.0 : 1.55) * s.e, t, c, k * 2.3, luz ? 0.8 : 0.5);
    if (con3d && J.length) {
      prepararMunecos(J.map((j, k) => ({ clave: 'pr' + j.id, alta: true, anime: true, info: info(j, eq), vx: 0, vy: 0, ang: Math.PI / 2 + (L[k].x - W / 2) / W * 0.5, incl: -7, luz: luz ? 1 : 0.02, brillo: c.vivo, ppm: ppu * L[k].e * dpr * z, emote: luz ? { id: juntos(I.s, num), edad: te - 0.4 + 0.12, dura: 60 } : { id: 'cn_cruzado', edad: te + 0.3, dura: 60, corte: true } })), dt, 'intro');
      J.map((_, k) => k).sort((a, b) => L[a].y - L[b].y).forEach((k) => { ctx.save(); ctx.translate(L[k].x, L[k].y); dibujarMuneco(ctx, 'pr' + J[k].id, ppu * L[k].e); ctx.restore(); });
    }
    const s = ctx.createLinearGradient(0, H * 0.7, 0, H * 1.02); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, c.hondo); ctx.fillStyle = s; ctx.fillRect(-60, H * 0.7, W + 120, H * 0.4); chispas(ctx, W, H, t, c, 34); ctx.restore();
    if (luz && te < 0.54) { ctx.fillStyle = `rgba(255,255,255,${1 - (te - 0.4) / 0.14})`; ctx.fillRect(0, 0, W, H); } if (te < 0.08) { ctx.fillStyle = `rgba(0,0,0,${1 - te / 0.08})`; ctx.fillRect(0, 0, W, H); }
    const fin = I.te - (I.te - T_EQUIPO) - te; if (fin < 0.1) { ctx.fillStyle = `rgba(255,255,255,${1 - fin / 0.1})`; ctx.fillRect(0, 0, W, H); }
  }

  // ------------------------------------------------------------
  //  3) Ojos contra ojos: cortes cada vez más rápidos y un rayo en medio
  // ------------------------------------------------------------
  function caraACara(te) {
    const cortes = [0, 0.5, 0.86, 1.12, 1.32], k = cortes.filter((x) => te >= x).length - 1, tk = te - cortes[k], inc = H * 0.1, fin = I.tv - te, junta = suave((te - I.tv + 0.38) / 0.3);
    suena('fin', () => sonido.tension(1.5, 1.3)); suena('c' + k, () => { sonido.latido(1); sonido.fiu(0.7); });
    const lados = ['rojo', 'azul'].map((eq, m) => { const J = eqDe(eq), j = J[(k + I.s) % Math.max(1, J.length)]; return { eq, m, j, c: TONO[eq] }; }), h = H / 2 + inc;
    if (con3d) prepararMunecos(lados.filter((l) => l.j).map(({ eq, m, j, c }) => ({ clave: 'pr' + j.id, alta: true, anime: true, info: info(j, eq), vx: 0, vy: 0, ang: Math.PI / 2 + (m ? 0.42 : -0.42), luz: 1, brillo: c.vivo, w: W * dpr, h: h * dpr, emote: { id: 'cn_mira', edad: te + 1, dura: 60, corte: true }, cam: { corte: 'f' + k, az: m ? 0.12 : -0.12, el: 0.02, d: lerp(0.62, 0.5, cl(te / I.tv)) - junta * 0.06, fov: 30, giro: m ? -0.1 : 0.1, sube: m ? 0.012 : -0.022, lado: (m ? -1 : 1) * lerp(0.2, 0.1, junta) } })), dt, 'intro');
    lados.forEach(({ m, j, c }) => {
      const y = m ? H - h : 0, ent = k === 0 ? 1 - frena(te / 0.2) : 0; ctx.save(); ctx.translate((m ? 1 : -1) * ent * W, 0); ctx.beginPath(); if (m) { ctx.moveTo(0, H / 2 + inc); ctx.lineTo(W, H / 2 - inc); ctx.lineTo(W, H); ctx.lineTo(0, H); } else { ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H / 2 - inc); ctx.lineTo(0, H / 2 + inc); } ctx.clip(); ctx.translate(0, y);
      const gr = ctx.createLinearGradient(m ? W : 0, 0, m ? 0 : W, 0); gr.addColorStop(0, c.hondo); gr.addColorStop(0.35, c.medio); gr.addColorStop(1, c.vivo); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, h); rayas(ctx, W, h, t, '#fff', m ? -1 : 1, 26, 0.55); rayas(ctx, W, h, t + 9, '#000', m ? -1 : 1, 18, 0.5);
      if (con3d && j) dibujarPlano(ctx, 'pr' + j.id, 0, 0, W, h); rayas(ctx, W, h, t + 4, '#fff', m ? -1 : 1, 7, 0.5);
      if (tk < 0.09) { ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - tk / 0.09)})`; ctx.fillRect(0, 0, W, h); } ctx.restore();
    });
    // la frontera: raya negra y el rayo, cada vez más gordo
    ctx.strokeStyle = '#000'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-10, H / 2 + inc * 1.02); ctx.lineTo(W + 10, H / 2 - inc * 1.02); ctx.stroke(); const gz = H * lerp(0.008, 0.026, cl(te / I.tv)), qz = Math.floor(t * 22);
    if (te > 0.2) { suena('zz', () => sonido.zap()); if (te > 0.9) suena('zz2', () => sonido.zap()); rayo(ctx, -10, H / 2 + inc, W + 10, H / 2 - inc, qz * 3 + 1, gz, '#ffe680'); rayo(ctx, -10, H / 2 + inc, W + 10, H / 2 - inc, qz * 5 + 2, gz * 0.5, '#ffffff'); const e = H * (0.1 + 0.3 * junta) * (0.85 + Math.random() * 0.3), g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, e); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,240,170,0.85)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, e, 0, 7); ctx.fill(); }
    if (fin < 0.24) { suena('pum', () => { sonido.canon(); sonido.tambor(1); vibrar([90, 40, 120]); }); ctx.fillStyle = `rgba(255,255,255,${cl(1 - fin / 0.24)})`; ctx.fillRect(0, 0, W, H); }
  }
}
