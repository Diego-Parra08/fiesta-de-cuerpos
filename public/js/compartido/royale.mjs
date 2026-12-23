// ============================================================
//  compartido/royale.mjs — Lo común del BATTLE ROYALE
// ------------------------------------------------------------
//  Lo usan el servidor (manda) y el móvil (dibuja y predice):
//    · rarezas y tabla de objetos (curas, granadas, trampas, raros)
//    · qué tienes delante para abrir, coger o revivir
//    · cómo vuela una granada (para pintar la curva al apuntar)
// ============================================================
import { cercanas, altoEn, altoDe, alturaTerreno } from './bandera.mjs';

export const EQUIPOS = [
  { id: 'rojo', nombre: 'Rojos', color: '#ff4d6d' },
  { id: 'azul', nombre: 'Azules', color: '#4cc9f0' },
  { id: 'verde', nombre: 'Verdes', color: '#5bd66b' },
  { id: 'amarillo', nombre: 'Amarillos', color: '#ffd23f' },
];

// gris, azul, morado y dorado: cada una pega más fuerte y recarga antes
export const RAREZAS = [
  { nombre: 'Común', color: '#b9c0cc', dano: 1, recarga: 1, cargador: 1 },
  { nombre: 'Raro', color: '#4aa3ff', dano: 1.1, recarga: 0.86, cargador: 1.1 },
  { nombre: 'Épico', color: '#b264ff', dano: 1.2, recarga: 0.74, cargador: 1.2 },
  { nombre: 'Legendario', color: '#ffb52e', dano: 1.32, recarga: 0.62, cargador: 1.35 },
];

export const HUECOS = 4;
export const T_REVIVIR = 30;      // s que hay para revivir a un compañero
export const T_LEVANTAR = 3;      // s manteniendo el botón a su lado

// g: grupo (cura, granada, trampa, raro) · pila: cuántos caben en un hueco · rz: rareza (color del brillo)
export const OBJETOS = {
  // ---- curas: hay que quedarse quieto; si te mueves mucho o te dan, se corta ----
  hierbas:  { g: 'cura', nombre: 'Hierbas', icono: '🌿', rz: 0, pila: 5, vida: 20, t: 1.6, uso: 'COMER', desc: '+20 de vida · 1,6 s' },
  vendas:   { g: 'cura', nombre: 'Vendas', icono: '🩹', rz: 0, pila: 3, vida: 45, t: 3, uso: 'VENDARME', desc: '+45 de vida · 3 s' },
  botiquin: { g: 'cura', nombre: 'Botiquín', icono: '🧰', rz: 2, pila: 1, vida: 100, t: 5.5, uso: 'CURARME', desc: 'Toda la vida · 5,5 s' },
  pocima:   { g: 'cura', nombre: 'Refresco de escudo', icono: '🥤', rz: 1, pila: 3, escudo: 40, t: 2.2, uso: 'BEBER', desc: '+40 de escudo · 2,2 s' },
  // ---- granadas: mantén para lanzar más lejos y suelta ----
  granada:  { g: 'granada', nombre: 'Granada', icono: '💣', rz: 0, pila: 3, mecha: 2, desc: 'Explota a los 2 segundos' },
  humo:     { g: 'granada', nombre: 'Bote de humo', icono: '🌫️', rz: 0, pila: 3, mecha: 1.1, desc: 'Una nube para esconderse' },
  molotov:  { g: 'granada', nombre: 'Cóctel de fuego', icono: '🔥', rz: 1, pila: 2, mecha: 0, desc: 'Deja el suelo ardiendo 7 s' },
  hielo:    { g: 'granada', nombre: 'Granada de hielo', icono: '❄️', rz: 1, pila: 2, mecha: 0, desc: 'Congela 2 segundos' },
  cegadora: { g: 'granada', nombre: 'Cegadora', icono: '💡', rz: 1, pila: 2, mecha: 1.1, desc: 'Deslumbra a quien la mire' },
  // ---- trampas: se ponen en el suelo, delante de ti ----
  cepo:     { g: 'trampa', nombre: 'Cepo', icono: '🪤', rz: 0, pila: 2, desc: 'Atrapa el pie 2,5 s y hace daño' },
  mina:     { g: 'trampa', nombre: 'Mina', icono: '🧨', rz: 1, pila: 2, desc: 'Explota si la pisa un rival' },
  muelle:   { g: 'trampa', nombre: 'Trampolín', icono: '🟢', rz: 1, pila: 2, desc: 'Lanza por los aires a quien lo pise' },
  falso:    { g: 'trampa', nombre: 'Cofre bomba', icono: '🎁', rz: 2, pila: 1, desc: 'Parece un cofre… y explota al abrirlo' },
  // ---- objetos raros ----
  jetpack:  { g: 'raro', nombre: 'Propulsor', icono: '🚀', rz: 3, pila: 1, usos: 8, uso: 'VOLAR', desc: 'Mantén SALTAR en el aire para volar (8 s)' },
  gancho:   { g: 'raro', nombre: 'Gancho', icono: '🪝', rz: 2, pila: 1, usos: 6, uso: 'ENGANCHAR', desc: 'Apunta a una pared o un tejado y sube' },
  capa:     { g: 'raro', nombre: 'Capa invisible', icono: '👻', rz: 3, pila: 1, dur: 12, uso: 'PONERME', desc: '12 s sin que te vean (atacar te descubre)' },
  burbuja:  { g: 'raro', nombre: 'Escudo burbuja', icono: '🫧', rz: 2, pila: 1, dur: 12, uso: 'PONER', desc: 'Una cúpula que para las balas 12 s' },
  meteoros: { g: 'raro', nombre: 'Lluvia de meteoritos', icono: '☄️', rz: 3, pila: 1, uso: 'LANZAR', desc: 'Apunta a una zona y… ¡corre!' },
  varita:   { g: 'raro', nombre: 'Varita gallina', icono: '🐔', rz: 3, pila: 1, usos: 3, uso: 'HECHIZAR', desc: 'Convierte a un rival en gallina 6 s' },
  botas:    { g: 'raro', nombre: 'Botas de canguro', icono: '🦘', rz: 2, pila: 1, dur: 25, uso: 'PONERME', desc: '25 s corriendo y saltando mucho más' },
  dron:     { g: 'raro', nombre: 'Dron espía', icono: '📡', rz: 2, pila: 1, dur: 14, uso: 'SOLTAR', desc: 'Ves a todos los rivales durante 14 s' },
  piedra:   { g: 'raro', nombre: 'Piedra de resurrección', icono: '💎', rz: 3, pila: 1, uso: 'REVIVIR', desc: 'Por equipos, revive a un compañero' },
};

// Lo que hay al alcance de la mano: lo más cercano (y lo que tienes delante, un poco antes)
//   cofres: [{ id, x, y, z, abierto }] · suelo: [{ id, x, y, z }] · caidos: [{ id, x, y, z }] (compañeros que puedo revivir)
export function alcance(p, giro, cofres, suelo, caidos = []) {
  let mejor = null, m = 1;
  const mira = (k, l, max, extra) => { for (const o of l) { if (o.abierto) continue; const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy); if (d > max || Math.abs((o.z || 0) - p.z) > 75) continue; const frente = d < 1 ? 1 : (dx * Math.cos(giro) + dy * Math.sin(giro)) / d, n = d / max - frente * 0.35 + extra; if (n < m) { m = n; mejor = { k, o }; } } };
  mira('caido', caidos, 95, -0.7); mira('cofre', cofres, 105, -0.25); mira('suelo', suelo, 85, 0);
  return mejor;
}

// ¿hay algo sólido en este punto?
export function solido(mapa, x, y, z) {
  if (x < 4 || y < 4 || x > mapa.ancho - 4 || y > mapa.alto - 4) return true;
  if (z <= (mapa.terreno ? alturaTerreno(mapa, x, y) : 0)) return true;
  for (const r of cercanas(mapa, x, y)) if (Math.abs(x - r.x) <= r.w / 2 && Math.abs(y - r.y) <= r.h / 2 && z >= (r.z0 || 0) && z <= (r.f ? altoEn(r, x, y) : altoDe(r))) return true;
  return false;
}

// La granada: vuela, rebota en las paredes y rueda un poco
export const LANZA = { G: 1150, VMIN: 430, VMAX: 1150, T: 0.75, ALZA: 0.2 };
export function salidaGranada(giro, incl, k) {
  const v = LANZA.VMIN + (LANZA.VMAX - LANZA.VMIN) * k, i = Math.min(1.45, incl + LANZA.ALZA), c = Math.cos(i);
  return { vx: Math.cos(giro) * c * v, vy: Math.sin(giro) * c * v, vz: Math.sin(i) * v };
}
// un paso; devuelve true si ha chocado con algo
export function pasoGranada(g, mapa, dt) {
  let toca = false; g.vz -= LANZA.G * dt;
  const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt, nz = g.z + g.vz * dt;
  if (!solido(mapa, nx, ny, nz)) { g.x = nx; g.y = ny; g.z = nz; return false; }
  if (solido(mapa, nx, g.y, g.z)) { g.vx *= -0.42; toca = true; } else g.x = nx;
  if (solido(mapa, g.x, ny, g.z)) { g.vy *= -0.42; toca = true; } else g.y = ny;
  if (solido(mapa, g.x, g.y, nz)) { g.vz = Math.abs(g.vz) < 90 ? 0 : g.vz * -0.38; g.vx *= 0.72; g.vy *= 0.72; toca = true; } else g.z = nz;
  // en una cuesta puede quedarse un pelín dentro: se saca hacia arriba
  for (let k = 0; k < 6 && solido(mapa, g.x, g.y, g.z); k++) g.z += 3;
  return toca;
}

// la zona segura en el instante t: { x, y, r } (se cierra de una fase a la siguiente)
export function zonaEn(z, t) {
  const f = z.fases; let a = z.ini;
  for (const q of f) { if (t < q.t0) return { ...a, sig: q, cierra: false, quedan: q.t0 - t }; if (t < q.t1) { const k = (t - q.t0) / (q.t1 - q.t0); return { x: a.x + (q.x - a.x) * k, y: a.y + (q.y - a.y) * k, r: a.r + (q.r - a.r) * k, sig: q, cierra: true, quedan: q.t1 - t }; } a = q; }
  return { ...a, sig: null, cierra: false, quedan: 0 };
}
