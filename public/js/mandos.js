// ============================================================
//  mandos.js — Cada uno coloca los botones a su gusto
// ------------------------------------------------------------
//  · mover cada botón y cambiarle el tamaño (se guarda por modo)
//  · tamaño general de todos los botones
//  · ZURDOS: los botones a la izquierda y el joystick a la derecha
//  Se guarda en el móvil (localStorage), así que cada uno tiene lo suyo.
//  El editor usa unos mandos «de mentira», iguales que los del juego.
// ============================================================
const CLAVE = 'fc-mandos';
function leer() { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } }
const g = leer();
export const mandos = {
  zurdo: !!g.zurdo, tam: Math.max(0.7, Math.min(1.5, Number(g.tam) || 1)), pos: g.pos && typeof g.pos === 'object' ? g.pos : {},
  guardar() { try { localStorage.setItem(CLAVE, JSON.stringify({ zurdo: this.zurdo, tam: this.tam, pos: this.pos })); } catch { /* sin almacenamiento */ } },
  /** ¿ese punto de la pantalla es el lado del joystick? */
  ladoMover(x) { const W = window.innerWidth; return this.zurdo ? x > W * 0.45 : x < W * 0.55; },
  de(modo, id) { return (this.pos[modo] || {})[id] || null; },
  poner(modo, id, v) { (this.pos[modo] || (this.pos[modo] = {}))[id] = v; },
};

let Controles = null;                          // (lo da main.js: así no se importan en círculo)
export function prepararEditor(C) { Controles = C; }

export function abrirEditorMandos({ modo, nombre, botones, volante, alCerrar }) {
  document.getElementById('editor-mandos')?.remove();
  const el = document.createElement('div'); el.id = 'editor-mandos';
  el.innerHTML = `<div class="em-lienzo"></div>
    <div class="em-barra"><b>Mis botones · ${nombre}</b><span>Arrastra cada botón a donde quieras</span>
      <div class="em-fila"><span id="em-cual">Todos los botones</span><button class="em-b" data-a="menos" aria-label="Más pequeño">−</button><i id="em-tam">100%</i><button class="em-b" data-a="mas" aria-label="Más grande">+</button></div>
      <div class="em-fila"><button class="em-b ancho" data-a="zurdo"></button><button class="em-b ancho" data-a="reset">Como estaban</button><button class="em-b ancho listo" data-a="listo">¡Listo!</button></div></div>`;
  document.body.appendChild(el);
  const lienzo = el.querySelector('.em-lienzo'), c = new Controles(lienzo, () => {}); c.editor = true;
  let sel = null, arr = null;
  const armar = () => { c.configurar(botones, { volante, modo }); lienzo.querySelectorAll('[data-boton]').forEach((b) => b.classList.toggle('elegido', b.dataset.boton === sel)); pintar(); };
  const pintar = () => {
    const p = sel && mandos.de(modo, sel); el.querySelector('#em-cual').textContent = sel ? `Botón ${(c.textosBoton[sel] || sel).replace('\n', ' ')}` : 'Todos los botones';
    el.querySelector('#em-tam').textContent = Math.round((sel ? (p?.k || 1) : mandos.tam) * 100) + '%';
    el.querySelector('[data-a=zurdo]').textContent = mandos.zurdo ? '🫲 Zurdo: SÍ' : '🫱 Zurdo: NO';
  };
  armar();
  el.querySelector('.em-barra').addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'menos' || a === 'mas') { const d = a === 'mas' ? 0.1 : -0.1; if (sel) { const p = mandos.de(modo, sel) || { x: 0, y: 0, k: 1 }; p.k = Math.round(Math.max(0.6, Math.min(1.8, (p.k || 1) + d)) * 10) / 10; mandos.poner(modo, sel, p); } else mandos.tam = Math.round(Math.max(0.7, Math.min(1.5, mandos.tam + d)) * 10) / 10; armar(); }
    if (a === 'zurdo') { mandos.zurdo = !mandos.zurdo; delete mandos.pos[modo]; armar(); }
    if (a === 'reset') { delete mandos.pos[modo]; mandos.tam = 1; sel = null; armar(); }
    if (a === 'listo') { mandos.guardar(); el.remove(); alCerrar?.(); }
  });
  lienzo.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-boton]'); e.preventDefault(); if (!b) { sel = null; armar(); return; }
    sel = b.dataset.boton; lienzo.querySelectorAll('[data-boton]').forEach((q) => q.classList.toggle('elegido', q === b)); pintar();
    const p = mandos.de(modo, sel) || { x: 0, y: 0, k: 1 }; arr = { id: sel, b, x: e.clientX, y: e.clientY, p: { ...p } }; try { lienzo.setPointerCapture(e.pointerId); } catch { /* da igual */ }
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!arr) return; const q = { ...arr.p, x: Math.round(arr.p.x + e.clientX - arr.x), y: Math.round(arr.p.y + e.clientY - arr.y) }; mandos.poner(modo, arr.id, q); c.aplicarMandos();
    // que no se salga de la pantalla
    const r = arr.b.getBoundingClientRect(); let dx = 0, dy = 0; if (r.left < 4) dx = 4 - r.left; if (r.right > innerWidth - 4) dx = innerWidth - 4 - r.right; if (r.top < 4) dy = 4 - r.top; if (r.bottom > innerHeight - 4) dy = innerHeight - 4 - r.bottom;
    if (dx || dy) { q.x += Math.round(dx); q.y += Math.round(dy); c.aplicarMandos(); }
  });
  for (const t of ['pointerup', 'pointercancel']) lienzo.addEventListener(t, () => { arr = null; });
}
