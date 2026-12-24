// ============================================================
//  tutorial.js — 20 segundos la PRIMERA vez que juegas a cada modo
// ------------------------------------------------------------
//  La partida espera (el servidor la para) mientras alguien lo está
//  viendo. Enseña el objetivo, cómo moverse y qué hace cada botón,
//  señalando el botón de verdad donde lo tengas puesto.
//  Lo visto se guarda en el móvil. En Ajustes se puede quitar o repetir.
// ============================================================
import { mandos } from './mandos.js';
import { sonido } from './audio.js';

const MIRA = 'Arrastra el dedo por la derecha para girar la cámara.';
// meta = qué hay que hacer · mover/mirar = con qué · b = lo que hace cada botón · extra = pasos sueltos
const T = {
  pruebas: { ic: '🏞️', meta: 'Es un parque para probar los mandos. ¡Haz el tonto!', b: { a: 'Saltar', b: 'Empujar a quien tengas delante' } },
  futbol: { ic: '⚽', meta: 'Mete más goles que el otro equipo. Cada futbolista tiene su superpoder.', b: { a: 'Mantén para chutar más fuerte', b: 'Tu superpoder', c: 'Saltar para esquivar', d: 'Segada (si defiendes)', e: 'Puñetazo: lo manda volando' } },
  nave: { ic: '🚀', meta: 'Entre todos manejáis UNA nave y cada móvil ve cosas distintas. ¡Hay que hablar!', extra: [['🗣️', 'Mira arriba cuál es tu puesto: piloto, radar, artillero, escudos o ingeniero.'], ['🔁', 'Los puestos cambian en cada ronda.'], ['😈', 'Si eres el villano, lanza cartas para destruirlos.']] },
  marioneta: { ic: '🪆', meta: 'Cada equipo mueve un títere: a ti te toca un brazo o una pierna.', extra: [['🦵', 'Las piernas se turnan: izquierda, derecha, izquierda… Si repites, ¡al suelo!'], ['🤲', 'Los brazos agarran llaves, palancas y peldaños.'], ['🏁', 'Haced todas las misiones y llegad a la meta antes que el otro equipo.']] },
  sumo: { ic: '🥋', meta: 'Tira a los demás al agua. El último en pie gana la ronda.', mirar: MIRA, b: { a: 'Mantén y suelta para embestir', b: 'Saltar', c: 'Usar el objeto que lleves', d: 'La habilidad de tu luchador' } },
  infectado: { ic: '🧟', meta: 'Uno empieza de zombi y contagia al tocar. Si eres humano, ¡que no te pillen!', mover: 'Mueve el joystick solo un poco para andar en silencio.', mirar: MIRA, b: { a: 'Abrir y cerrar puertas (los zombis las rompen)' } },
  carrera: { ic: '🏎️', meta: 'Primero compras vehículo y objetos. Luego, 3 vueltas a tope.', mover: 'Apunta con el joystick hacia donde quieres ir: acelera solo.', b: { a: 'Tu primer objeto', b: 'Tu segundo objeto', c: 'Tu tercer objeto' }, extra: [['🪙', 'Las monedas dan puntos. Los atajos son más cortos… pero arriesgados.']] },
  bandera: { ic: '🚩', meta: 'Roba la bandera del otro equipo y llévala a tu base.', mirar: 'Arrastra el dedo por la derecha para apuntar.', b: { a: 'Disparar', d: 'Mirilla: aciertas más', b: 'Saltar', c: 'Sacar la espada', e: 'Recargar' }, extra: [['🎖️', 'Elige tu clase al coger el arma: cada una tiene su aparato. Y si ves un vehículo, ¡súbete!']] },
  royale: { ic: '🪂', meta: 'Busca armas en los cofres y sé el último en pie. ¡La zona se cierra!', mirar: 'Arrastra el dedo por la derecha para apuntar.', b: { a: 'Atacar con lo que lleves', c: 'Coger cosas y abrir cofres', d: 'Mirilla', b: 'Saltar' }, extra: [['🎒', 'Abajo está tu inventario: toca una cosa para sacarla y mantenla para soltarla.']] },
  atraco: { ic: '💰', meta: 'Los ladrones roban y huyen a la furgoneta. Los policías los pillan.', mirar: MIRA, b: { a: 'Coger, abrir o usar el táser', b: 'Humo (ladrón) o alarma (policía)', c: 'Disfraz (ladrón) o cámaras (policía)' } },
  lava: { ic: '🌋', meta: 'El suelo es lava. Salta de mueble en mueble y aguanta más que nadie.', mirar: MIRA, b: { a: 'Saltar. En el aire, otra vez: doble salto', b: 'Empujón para tirar a otro' }, extra: [['⬇️', 'El mueble donde te paras se hunde: ¡no te quedes quieto!']] },
  choques: { ic: '🚗', meta: 'Dale a los demás con el MORRO de tu coche. El último que no explote gana.', volante: 'Pon el pulgar en el volante: acelera solo. Encima está la marcha atrás.', b: { a: 'Turbo', b: 'Saltar' } },
  patata: { ic: '🥔', meta: 'Si llevas la patata bomba, toca a otro para pasársela antes de que explote.', mirar: MIRA, b: { a: 'Acelerón, para alcanzar a alguien o escapar', b: 'Saltar obstáculos' } },
  prisionero: { ic: '🏐', meta: 'Dispara bolas al otro equipo. Si te dan, vas a la cárcel que hay detrás de ellos.', mirar: 'Arrastra el dedo por la derecha para apuntar.', b: { a: 'Con bola: mantén y suelta para disparar. Sin bola: atrápala en el aire', c: 'Esquivar', b: 'Saltar', d: 'Zoom' } },
  escondite: { ic: '🪑', meta: 'Unos se convierten en objetos y los otros los buscan.', mirar: MIRA, b: { c: 'Copiar el objeto que tengas cerca', a: 'Anclarte y quedarte quieto (o disparar, si buscas)', d: 'Silbar (si buscas, el escáner)' } },
  topo: { ic: '🍳', meta: 'Sacad los platos entre todos… pero uno es el topo y lo sabotea en secreto.', mirar: MIRA, b: { a: 'Coger, cortar, freír y servir', c: 'Sabotear (solo el topo)', b: 'Saltar' }, extra: [['🔔', 'Toca la campana para parar la cocina y votar quién es el topo.']] },
  asedio: { ic: '🏰', meta: 'Primero construyes tu castillo. Luego asaltas el del rival y llegas a su rey.', mirar: MIRA, b: { a: 'Poner piezas, disparar o usar la catapulta', c: 'Quitar piezas', d: 'Acelerón', b: 'Saltar' }, extra: [['🏗️', '¿No sabes qué construir? Pulsa ALBAÑIL y lo hace solo.']] },
  gato: { ic: '🐱', meta: 'Uno es el gato GIGANTE y los demás, ratones que roban queso.', mirar: MIRA, b: { a: 'Ratón: coger y soltar el queso. Gato: zarpazo', b: 'Saltar', c: 'Ratón: chillido que despista. Gato: maullido que asusta', d: 'Acelerón' }, extra: [['🕳️', 'Lleva el queso a la ratonera. Si el gato te caza, un amigo puede sacarte de la jaula.']] },
};

// si el botón ya se llama igual que su explicación, se cuenta algo más útil
const MAS = { SALTAR: 'Para esquivar y subirte a las cosas', DISPARAR: 'Mantenlo pulsado para seguir disparando', RECARGAR: 'Llena el cargador antes de quedarte sin balas', TURBO: 'Un acelerón corto: úsalo para embestir', ESQUIVAR: 'Un salto rápido hacia un lado', ESPADA: 'De cerca es lo más fuerte' };

const CV = 'fc-tuto', leer = () => { try { return JSON.parse(localStorage.getItem(CV)) || {}; } catch { return {}; } };
const guardar = (o) => { try { localStorage.setItem(CV, JSON.stringify(o)); } catch { /* sin almacenamiento */ } };
export const tutorial = {
  activo() { return leer().no !== 1; },
  alternar() { const o = leer(); o.no = o.no === 1 ? 0 : 1; guardar(o); return o.no !== 1; },
  repetir() { const o = leer(); o.v = []; o.no = 0; guardar(o); },
  toca(modo) { if (!T[modo]) return false; if (navigator.webdriver && !window.__tuto) return false; const o = leer(); return o.no !== 1 && !(o.v || []).includes(modo); },
  visto(modo) { const o = leer(); o.v = [...new Set([...(o.v || []), modo])]; guardar(o); },
};

let quitar = null;
export function cerrarTutorial() { quitar?.(false); }
/** init = lo que manda el servidor al empezar · alAcabar() */
export function verTutorial(init, nombre, alAcabar) {
  cerrarTutorial(); const t = T[init.modo]; if (!t) return;
  const el = document.createElement('div'); el.id = 'tutorial'; document.body.appendChild(el);
  const pasos = [{ ic: t.ic, tit: nombre, txt: t.meta, foto: true }], bots = new Map((init.botones || []).map((b) => [b.id, b]));
  if (init.volante) pasos.push({ mano: 'volante', txt: t.volante, tit: 'Conducir' }); else if (!t.extra || t.b) pasos.push({ mano: 'joy', tit: 'Moverte', txt: t.mover || 'Pon el pulgar a este lado y muévelo hacia donde quieras ir.' });
  if (t.mirar) pasos.push({ mano: 'mirar', tit: 'Mirar', txt: t.mirar });
  for (const [id, txt] of Object.entries(t.b || {})) if (bots.has(id)) { const tit = bots.get(id).texto.replace('\n', ' '); pasos.push({ boton: id, tit, txt: tit.toUpperCase() === txt.toUpperCase() ? MAS[tit.toUpperCase()] || txt : txt }); }
  for (const [ic, txt] of t.extra || []) pasos.push({ ic, txt });
  const dura = 20000 / pasos.length; let i = -1, tmr = null;
  const poner = () => {
    i++; clearTimeout(tmr); if (i >= pasos.length) { quitar(true); return; }
    const p = pasos[i], z = mandos.zurdo; let marca = '';
    if (p.boton) {
      const b = document.querySelector(`#controles .botonera [data-boton="${p.boton}"]`), caja = document.getElementById('controles'), oc = caja.classList.contains('sin-mandos'); if (oc) caja.classList.remove('sin-mandos'); const disp = b && b.style.display; if (disp === 'none') b.style.display = ''; const r = b && b.getBoundingClientRect(); if (disp === 'none') b.style.display = 'none'; if (oc) caja.classList.add('sin-mandos');
      if (r && r.width) { const c = getComputedStyle(b); marca = `<div class="tu-boton" style="left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:${c.backgroundColor};font-size:${c.fontSize}">${b.textContent || p.tit}</div>`; }
    } else if (p.mano) marca = `<div class="tu-mano ${p.mano} ${(p.mano === 'mirar') !== z ? 'der' : 'izq'}"><i></i><b>👆</b></div>`;
    el.innerHTML = `${marca}<div class="tu-caja${p.foto ? ' con-foto' : ''}">${p.foto ? `<img src="/modos/${init.modo}.jpg" alt="" onerror="this.remove()">` : ''}<div class="tu-ic">${p.ic || ''}</div><h3>${p.tit || ''}</h3><p>${p.txt}</p>
      <div class="tu-pie"><button class="tu-saltar">Saltar</button><div class="tu-puntos">${pasos.map((_, k) => `<i class="${k < i ? 'ya' : k === i ? 'es' : ''}"></i>`).join('')}</div><button class="tu-sig">${i === pasos.length - 1 ? '¡A jugar!' : 'Siguiente ▸'}</button></div></div>`;
    el.querySelector('.tu-puntos .es')?.style.setProperty('--d', dura + 'ms'); sonido.clic?.();
    tmr = setTimeout(poner, dura);
  };
  el.addEventListener('click', (e) => { if (e.target.closest('.tu-saltar')) quitar(true); else if (e.target.closest('.tu-sig')) poner(); });
  quitar = (bien) => { clearTimeout(tmr); el.remove(); quitar = null; if (bien) tutorial.visto(init.modo); alAcabar(); };
  poner();
}
// Cartel para los demás: a quién se espera
export function esperandoTutorial(nombres) {
  let el = document.getElementById('espera-tuto'); if (!nombres.length || document.getElementById('tutorial')) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'espera-tuto'; document.body.appendChild(el); }
  el.innerHTML = `<b>Empezamos enseguida…</b><span>${nombres.length > 2 ? `${nombres.length} jugadores están` : `${nombres.join(' y ')} ${nombres.length > 1 ? 'están' : 'está'}`} viendo cómo se juega</span>`;
}
export { T as TEXTOS_TUTORIAL };
