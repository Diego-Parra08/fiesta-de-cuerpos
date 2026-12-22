// ============================================================
//  compartido/sumo.mjs — Reglas del SUMO que usan los dos lados
// ------------------------------------------------------------
//  - el servidor (física de verdad)
//  - el móvil (para predecir tu movimiento sin esperar a la red)
//
//  Aquí están:
//    · el EMPUJÓN CON CARGA (mantén pulsado, suelta para embestir)
//    · la forma de cada plataforma (¿este punto está encima?)
//    · las losetas de la plataforma que se rompe a trozos
// ============================================================

export const SUMO = {
  CARGA_MAX: 1,          // segundos de carga como máximo
  VEL_MIN: 12,           // velocidad de la embestida sin cargar (px/paso)
  VEL_MAX: 20,           // ... y con la carga completa
  T_EMBESTIDA: 0.22,     // segundos que dura la embestida
  RECARGA: 0.55,         // segundos entre embestidas
  MULT_CARGANDO: 0.55,   // mientras cargas vas más lento
  R_PLATAFORMA: 380,     // tamaño "normal" de una plataforma
  LOSETA: 104,           // lado de cada loseta en la plataforma que se rompe
};

// ------------------------------------------------------------
//  Embestida con carga. Se llama en cada paso (1/60 s) ANTES de
//  pasoJugador(). Usa el botón "a". Devuelve 'embestida' si sale.
//  j: {carga, antCarga, recargaEmb, empujon, vx, vy, dir, mareo, mult, fuerza}
// ------------------------------------------------------------
export function pasoCarga(j, e, dt, multExtra = 1) {
  j.recargaEmb = Math.max(0, (j.recargaEmb || 0) - dt);
  const pulsado = !!e.a;
  let evento = null;
  const puede = j.recargaEmb === 0 && !(j.mareo > 0) && !(j.empujon > 0);
  if (pulsado && puede) {
    j.carga = Math.min(SUMO.CARGA_MAX, (j.carga || 0) + dt);
  } else if (!pulsado && j.antCarga && (j.carga || 0) > 0) {
    // ¡Suelta! Embestida proporcional a la carga
    const f = Math.min(1, j.carga / SUMO.CARGA_MAX);
    const vel = SUMO.VEL_MIN + (SUMO.VEL_MAX - SUMO.VEL_MIN) * f;
    j.empujon = SUMO.T_EMBESTIDA;
    j.vx = j.dir.x * vel;
    j.vy = j.dir.y * vel;
    j.fuerza = f;
    j.recargaEmb = SUMO.RECARGA;
    j.carga = 0;
    evento = 'embestida';
  } else if (!pulsado) {
    j.carga = 0;
  }
  j.antCarga = pulsado;
  j.mult = (j.carga > 0 ? SUMO.MULT_CARGANDO : 1) * multExtra;
  return evento;
}

// ------------------------------------------------------------
//  Losetas de la plataforma "a trozos": una cuadrícula recortada
//  en círculo. El índice de cada loseta es el mismo en los dos lados.
// ------------------------------------------------------------
const cacheLosetas = new Map();
export function losetas(cx, cy, R) {
  const clave = `${cx},${cy},${R}`;
  if (cacheLosetas.has(clave)) return cacheLosetas.get(clave);
  const L = SUMO.LOSETA, lista = [];
  const n = Math.ceil(R / L) + 1;
  for (let i = -n; i <= n; i++) {
    for (let k = -n; k <= n; k++) {
      const x = cx + i * L, y = cy + k * L;
      if (Math.hypot(x - cx, y - cy) <= R - L * 0.15) lista.push({ x, y });
    }
  }
  cacheLosetas.set(clave, lista);
  return lista;
}

// ------------------------------------------------------------
//  ¿El punto (x,y) está encima de la plataforma?
//  pl = {tipo, x, y, r, ang, ag: [[x,y,r]...] (agujeros), rotas: Set|Array de índices}
//    tipo: 'redonda' | 'cuadrada' | 'donut' | 'agujeros' | 'trozos'
//  margen: cuánto puedes "sobresalir" (el centro del personaje puede
//  pisar un poco fuera sin caerse, como de puntillas)
// ------------------------------------------------------------
export function sobrePlataforma(pl, x, y, margen = 8) {
  const dx = x - pl.x, dy = y - pl.y;
  const d = Math.hypot(dx, dy);
  switch (pl.tipo) {
    case 'cuadrada': {
      const c = Math.cos(-pl.ang), s = Math.sin(-pl.ang);
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      const h = pl.r * 0.86 + margen;
      return Math.abs(lx) <= h && Math.abs(ly) <= h;
    }
    case 'donut':
      return d <= pl.r + margen && d >= pl.r * 0.34 - margen;
    case 'agujeros':
      if (d > pl.r + margen) return false;
      for (const [hx, hy, hr] of pl.ag || []) if (Math.hypot(x - hx, y - hy) < hr - margen) return false;
      return true;
    case 'trozos': {
      if (d > pl.r + margen) return false;
      const L = SUMO.LOSETA;
      const rotas = pl.rotas instanceof Set ? pl.rotas : new Set(pl.rotas || []);
      const lista = losetas(pl.x, pl.y, pl.r0 || pl.r);
      // la loseta que hay debajo (la más cercana)
      let mejor = -1, dm = Infinity;
      for (let i = 0; i < lista.length; i++) {
        const q = lista[i];
        const dd = Math.max(Math.abs(q.x - x), Math.abs(q.y - y));
        if (dd < dm) { dm = dd; mejor = i; }
      }
      return mejor >= 0 && dm <= L / 2 + margen && !rotas.has(mejor);
    }
    default: // redonda
      return d <= pl.r + margen;
  }
}
