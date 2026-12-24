// ============================================================
//  torneo.js — Pantallas del TORNEO con eliminatorias
// ------------------------------------------------------------
//  El servidor (server/torneo.js) lleva el cuadro. Aquí se enseña:
//   · antes de cada ronda: quién sigue, quién ha caído y qué toca
//   · al final: el campeón, con su podio
//  Y el botón de los eliminados para elegir a quién miran.
// ============================================================
import { Podio } from './podio.js';
import { sonido } from './audio.js';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class PantallaTorneo {
  constructor(socket, app, paraDibujo) {
    this.socket = socket; this.app = app; this.paraDibujo = paraDibujo; this.caja = document.getElementById('torneo'); this.clave = ''; this.podio = null;
    this.caja.addEventListener('click', (e) => { const b = e.target.closest('[data-to]'); if (!b) return; if (b.dataset.to === 'parar' && !confirm('¿Terminar el torneo y volver al vestíbulo?')) return; sonido.clic(); socket.emit('admin:torneo', { accion: b.dataset.to === 'salir' ? 'parar' : b.dataset.to }, (r) => { if (r && !r.ok) app.toast(r.error); }); });
    setInterval(() => this.tic(), 200);
  }
  j(id) { return this.sala.jugadores.find((q) => q.id === id) || { nombre: '(se fue)', color: '#999' }; }
  ficha(id, cls = '') { const q = this.j(id); return `<span class="to-ficha ${cls}" style="--c:${q.color}">${q.bot ? '🤖 ' : ''}${esc(q.nombre)}</span>`; }
  actualizar(sala) {
    this.sala = sala; const t = this.t = sala && sala.torneo; if (!t || t.fase === 'juego' || sala.fase === 'partida') { this.cerrar(); return; }
    this.tFin = t.falta === null ? null : performance.now() + t.falta; const clave = `${t.fase}|${t.ronda}|${t.i}|${sala.adminId === this.app.miId}`; if (clave !== this.clave) { this.clave = clave; this.desde = performance.now(); this.pintar(); } this.tic();
  }
  cerrar() { if (!this.clave) return; this.clave = ''; this.caja.className = 'oculto'; this.caja.innerHTML = ''; this.podio?.parar(); this.podio = null; }
  tic() {
    if (!this.clave || !this.t) return; if (this.t.fase === 'entre') this.caja.classList.toggle('oculto', performance.now() - this.desde < 4500);      // primero se ven los resultados
    const n = this.caja.querySelector('[data-cuenta]'); if (n && this.tFin !== null) { const s = String(Math.max(0, Math.ceil((this.tFin - performance.now()) / 1000))); if (n.textContent !== s) n.textContent = s; }
  }
  cuadro() {
    const t = this.t;
    if (t.porEquipos) return `<div class="to-cuadro">${t.partidos.map((p, k) => `<div class="to-partido ${k === t.i && !t.campeon ? 'ahora' : ''}"><i>${p.t}</i>${[p.a, p.b].map((e) => (e === null ? '<div class="to-eq vacio">por decidir</div>' : `<div class="to-eq ${p.gana !== undefined ? (p.gana === e ? 'gana' : 'cae') : ''}" style="--c:${t.eq[e].color}"><b>${esc(t.eq[e].nombre)}</b><small>${t.eq[e].nombres.map(esc).join(', ')}</small></div>`)).join('')}</div>`).join('')}</div>`;
    return `<div class="to-vivos">${t.vivos.map((id) => this.ficha(id)).join('')}</div>${t.fuera.length ? `<p class="to-sub">Eliminados</p><div class="to-vivos">${t.fuera.map((id) => this.ficha(id, 'cae')).join('')}</div>` : ''}`;
  }
  pintar() {
    const t = this.t, sala = this.sala, admin = sala.adminId === this.app.miId, modo = sala.catalogo.find((m) => m.id === t.modo)?.nombre || t.modo, u = t.historia[t.historia.length - 1]; this.podio?.parar(); this.podio = null; this.caja.className = 'fi-capa to-capa';
    if (t.fase === 'fin') {
      this.caja.classList.add('fi-final'); const camp = t.campeon, seg = t.porEquipos ? t.eq[u.pierde].ids : u.caen, ter = t.porEquipos ? [] : (t.historia[t.historia.length - 2]?.caen || []).slice(0, 1);
      this.caja.innerHTML = `<h1 class="titulo">🏆 Campeón del torneo 🏆</h1><p class="fi-campeon">${t.porEquipos ? `${esc(t.eq[u.gana].nombre)}: ` : ''}${camp.map((id) => esc(this.j(id).nombre)).join(' y ')}</p><p class="fi-sub">${esc(modo)}${u.sorteo ? ' · empate resuelto por sorteo' : ''}</p><canvas class="podio"></canvas>${this.cuadro()}${admin ? '<div class="fi-botones"><button class="btn grande" data-to="salir">Volver al vestíbulo</button></div>' : '<p class="ayuda">Esperando al admin…</p>'}`;
      this.podio = new Podio(this.caja.querySelector('canvas')); this.podio.mostrar([camp, seg, ter].filter((g) => g.length).map((g) => g.map((id) => this.paraDibujo(sala, id)).filter(Boolean))); sonido.gol(); setTimeout(() => sonido.pitido?.(), 600); return;
    }
    const yo = this.app.miId, juego = t.porEquipos ? [t.partidos[t.i].a, t.partidos[t.i].b].some((e) => t.eq[e].ids.includes(yo)) : t.vivos.includes(yo), caigo = t.fase === 'entre' && u && (t.porEquipos ? t.eq[u.pierde].ids : u.caen).includes(yo);
    this.caja.innerHTML = `<h1 class="titulo">🏆 ${esc(t.titulo)}</h1><p class="fi-sub">${esc(modo)} · ${t.porEquipos ? 'el que gana, pasa' : t.vivos.length > 2 ? `quedan ${t.vivos.length}: los últimos, fuera` : 'uno contra uno'}</p>
      ${caigo ? '<p class="to-aviso mal">Has quedado eliminado. ¡A mirar y a animar!</p>' : juego ? '<p class="to-aviso">¡Te toca jugar!</p>' : '<p class="to-aviso gris">Esta ronda la ves desde fuera</p>'}${t.sorteo ? '<p class="to-sub">Había empate: se ha decidido por sorteo</p>' : ''}${this.cuadro()}
      <p class="fi-cuenta">Empieza en <b data-cuenta></b></p>${admin ? '<div class="fi-botones"><button class="btn" data-to="ya">¡Ya!</button><button class="btn gris" data-to="parar">Terminar el torneo</button></div>' : ''}`; sonido.fiu(0.6);
  }
}
// Eliminado: ves la partida con los ojos de otro
export function botonMirar(vista, app, ids) {
  document.getElementById('ver-otro')?.remove(); if (!ids) return; const el = document.createElement('button'); el.id = 'ver-otro';
  const pon = () => { el.innerHTML = `👁 Viendo a <b>${esc(app.sala?.jugadores.find((j) => j.id === vista.miId)?.nombre || '')}</b> <i>cambiar ▸</i>`; }; pon();
  el.addEventListener('click', () => { const l = ids.filter((id) => app.sala?.jugadores.some((j) => j.id === id)); vista.verA(l[(l.indexOf(vista.miId) + 1) % l.length]); pon(); }); document.body.appendChild(el);
}
