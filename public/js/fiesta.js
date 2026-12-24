// ============================================================
//  fiesta.js — Pantallas del MODO FIESTA
// ------------------------------------------------------------
//  El servidor manda (server/rooms.js): qué juegos tocan, cuándo
//  empieza el siguiente y los puntos. Aquí solo se enseña:
//   · presenta: las cartas de los juegos que han salido
//   · entre:    barra con el progreso y, al final, el siguiente juego
//   · fin:      campeón de la fiesta, con su podio
// ============================================================
import { Podio } from './podio.js';
import { INFO_MODOS } from './infoModos.js';
import { sonido } from './audio.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const corto = (n) => String(n || '').replace(/\s*\(3D\)/, '').replace(/ con (superpoderes|cosas raras)/, '');

export class Fiesta {
  constructor(socket, app, paraDibujo) {
    this.socket = socket; this.app = app; this.paraDibujo = paraDibujo; this.caja = document.getElementById('fiesta'); this.clave = ''; this.podio = null; this.tablas = 0;
    this.caja.addEventListener('click', (e) => { const b = e.target.closest('[data-fi]'); if (!b) return; if (b.dataset.fi === 'parar' && !confirm('¿Terminar la fiesta y volver al vestíbulo?')) return; sonido.clic(); socket.emit('admin:fiesta', { accion: b.dataset.fi === 'salir' ? 'parar' : b.dataset.fi }, (r) => { if (r && !r.ok) app.toast(r.error); }); });
    setInterval(() => this.tic(), 200);
  }
  nombre(id) { return corto(this.sala.catalogo.find((m) => m.id === id)?.nombre || id); }
  actualizar(sala) {
    this.sala = sala; const f = sala && sala.fiesta; this.f = f;
    if (!f || f.fase === 'juego' || sala.fase === 'partida') { this.cerrar(); return; }
    this.tFin = f.falta === null ? null : performance.now() + f.falta; this.tic(true);
  }
  cerrar() { if (this.clave === '') return; this.clave = ''; this.caja.className = 'oculto'; this.caja.innerHTML = ''; this.podio?.parar(); this.podio = null; }
  botones(ya) { return this.sala.adminId === this.app.miId ? `<div class="fi-botones">${ya ? `<button class="btn" data-fi="ya">${ya}</button>` : ''}<button class="btn gris" data-fi="parar">Terminar la fiesta</button></div>` : ''; }
  pasos(cual) { const f = this.f; return `<div class="fi-pasos">${f.modos.map((m, k) => `<i class="${k < cual ? 'hecho' : k === cual ? 'ahora' : ''}" style="background-image:url(modos/${m}.jpg)" title="${esc(this.nombre(m))}"></i>`).join('')}</div>`; }

  tic(forzar) {
    const f = this.f; if (!f || !this.sala || f.fase === 'juego' || this.sala.fase === 'partida') return;
    const s = this.tFin === null ? null : Math.max(0, Math.ceil((this.tFin - performance.now()) / 1000));
    const vista = f.fase === 'presenta' ? 'presenta' : f.fase === 'fin' ? 'fin' : !f.ultimo && s <= 6 ? 'siguiente' : 'barra', clave = `${vista}|${f.i}|${this.sala.adminId === this.app.miId}`;
    if (clave !== this.clave) { this.clave = clave; this.podio?.parar(); this.podio = null; this[vista](f); }
    const n = this.caja.querySelector('[data-cuenta]'); if (n && s !== null && n.textContent !== String(s)) { n.textContent = s; if (vista !== 'barra' && s <= 3 && s > 0) sonido.toc?.(0.5); n.classList.remove('late'); void n.offsetWidth; n.classList.add('late'); }
  }
  presenta(f) {
    this.caja.className = 'fi-capa';
    this.caja.innerHTML = `<h1 class="titulo">🎉 ¡Modo fiesta! 🎉</h1><p class="fi-sub">${f.modos.length} juegos cortos. Quien sume más puntos, campeón.</p>
      <div class="fi-cartas">${f.modos.map((m, k) => `<div class="fi-carta" style="animation-delay:${0.25 + k * 0.32}s"><span style="background-image:url(modos/${m}.jpg)"></span><b>${k + 1}. ${esc(this.nombre(m))}</b></div>`).join('')}</div>
      <p class="fi-cuenta">Empieza en <b data-cuenta>9</b></p>${this.botones('¡Empezar ya!')}`;
    f.modos.forEach((_, k) => setTimeout(() => this.clave.startsWith('presenta') && sonido.boing(0.5), 300 + k * 320));
  }
  barra(f) {
    this.caja.className = 'fi-barra';
    this.caja.innerHTML = `${this.pasos(f.i + 1)}<p>${f.ultimo ? 'Último juego jugado. <b>Campeón</b> en' : `Juego ${f.i + 1} de ${f.modos.length}. Siguiente: <b>${esc(this.nombre(f.modos[f.i + 1]))}</b> en`} <b data-cuenta></b></p>${this.sala.adminId === this.app.miId ? `<div class="fi-botones">${f.ultimo ? '' : '<button class="btn peq" data-fi="ya">Siguiente ya</button>'}<button class="btn peq gris" data-fi="parar">Terminar</button></div>` : ''}`;
  }
  siguiente(f) {
    const m = f.modos[f.i + 1], t = f.tabla.slice(0, 3); this.caja.className = 'fi-capa';
    this.caja.innerHTML = `<p class="fi-sub">Juego ${f.i + 2} de ${f.modos.length}</p><div class="fi-grande" style="background-image:url(modos/${m}.jpg)"><h1>${esc(this.nombre(m))}</h1></div>
      <p class="fi-resumen">${esc(INFO_MODOS[m]?.resumen || '')}</p><p class="fi-lideres">${t.map((j, k) => `${['🥇', '🥈', '🥉'][k]} ${esc(j.nombre)} <b>${j.puntos}</b>`).join('&nbsp;&nbsp;')}</p><p class="fi-cuenta"><b data-cuenta></b></p>`;
    sonido.fiu(0.6);
  }
  fin(f) {
    const sala = this.sala, g = []; for (const n of f.tabla) { const u = g[g.length - 1]; if (u && u.puntos === n.puntos) u.ids.push(n.id); else g.push({ puntos: n.puntos, ids: [n.id] }); }
    this.caja.className = 'fi-capa fi-final';
    this.caja.innerHTML = `<h1 class="titulo">🎉 Campeón de la fiesta 🎉</h1><p class="fi-campeon">${g.length ? esc(g[0].ids.map((id) => f.tabla.find((n) => n.id === id).nombre).join(' y ')) + ` · ${g[0].puntos} puntos` : ''}</p><canvas class="podio"></canvas>
      <div class="campeonato"><div class="tabla-wrap"><table class="tabla"><tr><th>#</th><th>Jugador</th><th>Puntos</th><th>Juegos ganados</th></tr>${f.tabla.map((n, k) => `<tr class="${k === 0 ? 'top' : ''}"><td>${k === 0 ? '👑' : k + 1}</td><td class="nombre" style="color:${sala.jugadores.find((j) => j.id === n.id)?.color || '#999'}">${esc(n.nombre)}</td><td class="v">${n.puntos}</td><td>${n.victorias}</td></tr>`).join('')}</table></div></div>
      ${sala.adminId === this.app.miId ? '<div class="fi-botones"><button class="btn grande" data-fi="salir">Volver al vestíbulo</button></div>' : '<p class="ayuda">Esperando al admin…</p>'}`;
    this.podio = new Podio(this.caja.querySelector('canvas')); this.podio.mostrar(g.slice(0, 3).map((q) => q.ids.map((id) => this.paraDibujo(sala, id)).filter(Boolean))); sonido.gol(); setTimeout(() => sonido.pitido?.(), 600);
  }
}
