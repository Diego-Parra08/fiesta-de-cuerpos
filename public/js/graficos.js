// ============================================================
//  graficos.js — Elegir los gráficos y los ajustes de la partida
// ------------------------------------------------------------
//  · ventana de GRÁFICOS: Automático, Muy bajo, Bajo, Medio, Alto, Ultra
//    (cada uno en su móvil; se nota al momento)
//  · el botón ⚙ de la partida: botones, gráficos y música
// ============================================================
import { calidad, OPCIONES } from './calidad.js';
import { musica, sonido } from './audio.js';

const NIVEL = { auto: 0, muybaja: 1, baja: 2, media: 3, alta: 4, ultra: 5 };
export function abrirGraficos(alCambiar) {
  document.getElementById('v-graficos')?.remove(); const el = document.createElement('div'); el.id = 'v-graficos'; document.body.appendChild(el); let tic = 0;
  const pintar = () => { el.innerHTML = `<div class="gr-caja"><div class="gr-cab"><h2>✨ Gráficos</h2><span id="gr-fps"></span><button class="gr-x" aria-label="Cerrar">✕</button></div><div class="gr-lista">${OPCIONES.map(([id, n, d]) => `<button class="gr-op ${calidad.modo === id ? 'si' : ''}" data-g="${id}"><i>${id === 'auto' ? '🪄' : '▮'.repeat(NIVEL[id]) + '<u>' + '▮'.repeat(5 - NIVEL[id]) + '</u>'}</i><b>${n}</b><small>${d}</small></button>`).join('')}</div></div>`; };
  const cerrar = () => { clearInterval(tic); el.remove(); }; pintar();
  tic = setInterval(() => { const f = el.querySelector('#gr-fps'); if (f && calidad.fps && window.__escena3d && document.querySelector('#pantalla-juego.activa')) f.textContent = `Ahora: ${Math.round(Math.min(120, calidad.fps))} imágenes por segundo`; }, 700);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.gr-x')) { cerrar(); return; } const b = e.target.closest('[data-g]'); if (!b) return; calidad.poner(b.dataset.g); sonido.clic(); pintar(); alCambiar?.(); });
}
export function menuPartida(op) {
  const ya = document.getElementById('menu-partida'); if (ya) { ya.remove(); return; } const el = document.createElement('div'); el.id = 'menu-partida';
  const pintar = () => { el.innerHTML = `<button data-m="botones">🎮 Colocar mis botones</button><button data-m="graficos">✨ Gráficos: <b>${calidad.nombre}</b></button><button data-m="musica">${musica.activa() ? '♪ Música: SÍ' : '♪ Música: NO'}</button>`; }; pintar(); document.body.appendChild(el);
  const fuera = (e) => { if (!el.contains(e.target) && !e.target.closest('#h-ajustes')) { el.remove(); document.removeEventListener('pointerdown', fuera, true); } }; document.addEventListener('pointerdown', fuera, true);
  el.addEventListener('click', (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; if (m === 'musica') { op.musica(); pintar(); return; } el.remove(); if (m === 'botones') op.botones(); else abrirGraficos(); });
}
