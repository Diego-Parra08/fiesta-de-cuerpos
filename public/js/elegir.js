// ============================================================
//  elegir.js — Panel para elegir (cañones, armas…): tarjetas con foto
// ------------------------------------------------------------
//  Sale grande al empezar y, después, como un botón «Cambiar…».
//  op: { titulo, cambiar, lista: [{id, nombre, icono, poder, desc, barras}], nombresBarras, foto(id) -> url, elegir(id) }
// ============================================================
import { sonido } from './audio.js';
export class Panel {
  constructor(op) {
    this.op = op; this.firma = ''; this.abierto = false; document.getElementById('elegir-luch')?.remove(); const d = this.d = document.createElement('div'); d.id = 'elegir-luch'; d.className = 'oculto'; (document.getElementById('pantalla-juego') || document.body).appendChild(d);
    d.addEventListener('pointerdown', (e) => e.stopPropagation()); d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (b.dataset.abre) this.abierto = !this.abierto; else if (b.dataset.l) { op.elegir(b.dataset.l); this.abierto = false; } this.firma = ''; sonido.clic(); });
  }
  // modo: '' | 'grande' (al empezar) | 'boton' (se puede cambiar) · mio = el que tengo · t = segundos que quedan · faltan
  pintar(modo, mio, t = 0, faltan = 0) {
    const d = this.d, L = this.op.lista; if (!modo) this.abierto = false; if (modo === 'boton' && this.abierto) modo = 'cambio'; const q = d.querySelector('.el-t'); if (q) q.textContent = t ? `${t} s` : ''; const firma = `${modo}|${mio}|${faltan}`; if (firma === this.firma) return; this.firma = firma;
    d.className = modo ? `el-${modo}` : 'oculto'; if (!modo) { d.innerHTML = ''; return; } const m = L.find((l) => l.id === mio);
    if (modo === 'boton') { d.innerHTML = `<button data-abre="1">🔁 ${this.op.cambiar} (${m ? m.nombre : ''})</button>`; return; }
    const N = this.op.nombresBarras || [];
    d.innerHTML = `<div class="el-tit"><b>${modo === 'grande' ? this.op.titulo : this.op.cambiar}</b><span class="el-t"></span><span class="el-f">${modo === 'grande' ? (faltan ? `Falta${faltan > 1 ? 'n' : ''} ${faltan} por elegir` : '¡Todos listos!') : '<button data-abre="1">✕</button>'}</span></div><div class="el-lista">${L.map((l) => `<button data-l="${l.id}" class="${l.id === mio ? 'sel' : ''}"><img class="el-foto" src="${this.op.foto(l.id)}" alt=""><b>${l.nombre}</b><i>${l.icono} ${l.poder}</i>${l.barras ? `<span class="el-barras">${l.barras.map((v, k) => `<span><em>${N[k] || ''}</em>${'<u></u>'.repeat(v)}${'<s></s>'.repeat(5 - v)}</span>`).join('')}</span>` : ''}<small>${l.desc}</small></button>`).join('')}</div>`;
  }
  quitar() { this.d.remove(); }
}
