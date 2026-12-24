// ============================================================
//  compartido/asedio.mjs — Asedio al castillo: piezas, cuadrícula y tiros
// ------------------------------------------------------------
//  Cada equipo construye en una parcela de 9 × 9 casillas y 4 pisos.
//  cx = 0 es la fila de delante (la que mira al enemigo) y 8 la del fondo.
//  La parcela viaja como un texto de 324 letras (una por casilla):
//    '.' nada · a b c madera (entera, tocada, a punto) · A B C piedra
//    p pinchos · r brea · m muelle
//  El servidor y el móvil convierten ese texto en las mismas cajas.
// ============================================================
export const C = 80, N = 9, PISOS = 4, MARGEN = 430, Y0 = 140, CAMPO = 560, ANCHO = 2 * (MARGEN + N * C + CAMPO), ALTO = 2 * Y0 + N * C, MEDIO = ANCHO / 2;
export const PIEZAS = {
  madera: { icono: '🪵', nombre: 'Madera', precio: 1, vida: 90, txt: 'Barata, aguanta poco' }, piedra: { icono: '🧱', nombre: 'Piedra', precio: 2, vida: 240, txt: 'Aguanta mucho' },
  pinchos: { icono: '🔺', nombre: 'Pinchos', precio: 3, txt: 'Hacen daño al que los pisa' }, brea: { icono: '🕳️', nombre: 'Brea', precio: 2, txt: 'Anda despacio quien la cruza' }, muelle: { icono: '🌀', nombre: 'Muelle', precio: 3, txt: 'Manda al enemigo a volar' }, rey: { icono: '👑', nombre: 'Rey', precio: 0, txt: 'Pon al rey donde quieras' },
};
export const LETRA = { pinchos: 'p', brea: 'r', muelle: 'm' }, TRAMPA = { p: 'pinchos', r: 'brea', m: 'muelle' };
export const solido = (l) => 'abcABC'.includes(l) && l !== '.';
export const clave = (cx, cy, l) => l * N * N + cy * N + cx, de = (k) => ({ cx: k % N, cy: Math.floor(k / N) % N, l: Math.floor(k / (N * N)) });
const LADO = MARGEN + N * C;      // x (desde el borde de su lado) donde empieza la fila de delante
export const centro = (eq, cx, cy) => { const u = LADO - (cx + 0.5) * C; return [eq === 'azul' ? u : ANCHO - u, Y0 + (cy + 0.5) * C]; };
export function celda(x, y, z = 0) { const eq = x < MEDIO ? 'azul' : 'rojo', u = LADO - (eq === 'azul' ? x : ANCHO - x), cx = Math.floor(u / C), cy = Math.floor((y - Y0) / C), l = Math.floor(z / C); return cx >= 0 && cx < N && cy >= 0 && cy < N && l >= 0 && l < PISOS ? { eq, cx, cy, l } : null; }
// pone en el mapa las cajas (y la brea y los muelles) de las dos parcelas
export function montar(mapa, base, cz) {
  const cajas = [...base], barro = [], muelles = [];
  ['azul', 'rojo'].forEach((eq, q) => { const t = cz[q] || ''; for (let k = 0; k < t.length; k++) { const s = t[k]; if (s === '.') continue; const { cx, cy, l } = de(k), [x, y] = centro(eq, cx, cy); if (solido(s)) cajas.push({ x, y, w: C, h: C, z0: l * C, z1: (l + 1) * C, t: 'bloque', eq, k }); else if (s === 'r') barro.push({ x, y, r: 44 }); else if (s === 'm') muelles.push({ x, y, z: 0, r: 34, v: 620, dx: eq === 'azul' ? 11 : -11, dy: 0 }); } });
  mapa.cajas = cajas; mapa.barro = barro; mapa.muelles = muelles; mapa._rejilla = null;
}
export const altura = (t, cx, cy) => { let l = 0; while (l < PISOS && solido(t[clave(cx, cy, l)])) l++; return l; };      // bloques seguidos desde el suelo

// ---------- mira: el punto que marca la mirilla (igual en los dos lados) ----------
export const VISTA = { LADO: 0.6, ALTO: 1.95, DIST: 4.4 };
// catapulta: sale a 45 grados; con más carga, más lejos
export const CATA = { G: 900, MIN: 260, MAX: 1500, CARGA: 1.25, CD: 3.2, ALTO: 105 };
export function tiroCata(c, giro, carga) { const v = Math.sqrt((CATA.MIN + (CATA.MAX - CATA.MIN) * carga) * CATA.G), h = v * Math.SQRT1_2; return { x: c[0] + Math.cos(giro) * 40, y: c[1] + Math.sin(giro) * 40, z: CATA.ALTO, vx: Math.cos(giro) * h, vy: Math.sin(giro) * h, vz: h }; }
export const campamento = (at) => { const s = at === 'azul' ? 1 : -1; return { s, cata: [[MEDIO - s * 150, 290], [MEDIO - s * 150, 710]], ariete: [[MEDIO - s * 40, 500], [MEDIO - s * 40, 610]], esc: [MEDIO - s * 210, 500], sale: MEDIO - s * 470 }; };
// ---------- cosas (de: quién las puede usar; sin nada, los dos) ----------
// raro: cada uno elige UNO gratis antes de cada asalto (usos: -1 = no se gasta). Lo demás se compra con monedas o se encuentra.
export const OBJETOS = {
  pertiga: { raro: 1, usos: -1, cd: 6, icono: '🤸', nombre: 'Pértiga', de: 'ataca', txt: 'Saltas por encima de un muro de 3 pisos, cada 6 s' },
  gancho: { raro: 1, usos: -1, cd: 7, icono: '🪝', nombre: 'Gancho', de: 'ataca', txt: 'Se clava donde apuntas y tira de ti, cada 7 s' },
  polvorin: { raro: 1, usos: 3, cd: 1, icono: '🧨', nombre: 'Polvorín', de: 'ataca', txt: '3 barriles enormes: abren un boquete en la piedra' },
  lava: { raro: 1, usos: 3, cd: 2, icono: '🌋', nombre: 'Caldero de lava', de: 'defiende', txt: 'Vuélcalo desde lo alto 3 veces: cae la lava y el suelo arde' },
  hielo: { raro: 1, usos: 3, cd: 2, icono: '❄️', nombre: 'Frascos de hielo', de: 'defiende', txt: '3 frascos: congelan a los que estén donde apuntas' },
  muro: { raro: 1, usos: 2, cd: 2, icono: '🏰', nombre: 'Muro instantáneo', de: 'defiende', txt: 'Levanta de golpe un muro de piedra delante de ti, 2 veces' },
  escudo: { icono: '🛡️', nombre: 'Escudo', precio: 3, txt: 'Aguanta 80 de daño' },
  pocion: { icono: '🧪', nombre: 'Poción', precio: 2, txt: 'Te cura 70' },
  fuego: { icono: '🔥', nombre: 'Flechas de fuego', precio: 3, txt: '6 flechas que prenden (arco o ballesta)' },
  barril: { icono: '🛢️', nombre: 'Barril', precio: 4, de: 'ataca', txt: 'Explota a los 3 segundos' },
  ladrillos: { icono: '🧱', nombre: 'Ladrillos', precio: 2, de: 'defiende', txt: '6 arreglos más, de piedra' },
};
export const ARMAS = {
  martillo: { icono: '🔨', nombre: 'Martillo', de: ['ataca'], txt: 'El que más rompe los muros', cd: 0.48 },
  espada: { icono: '⚔️', nombre: 'Espada', de: ['ataca', 'defiende'], txt: 'La que más daño hace de cerca', cd: 0.42 },
  ballesta: { icono: '🏹', nombre: 'Ballesta', de: ['defiende'], txt: 'Flechas fuertes, una por segundo', cd: 1 },
  arco: { icono: '🎯', nombre: 'Arco', de: ['ataca', 'defiende'], txt: 'Flechas rápidas, más flojas', cd: 0.55 },
};
export const HUECOS = 3, PRECIO_RARO = 6, T_BARRIL = 3, T_LAVA = 7, R_LAVA = 88, R_HIELO = 120, T_HIELO = 2.6;
export const sirve = (o, papel) => !OBJETOS[o].de || OBJETOS[o].de === papel, armasDe = (papel) => Object.keys(ARMAS).filter((a) => ARMAS[a].de.includes(papel)), rarosDe = (papel) => Object.keys(OBJETOS).filter((o) => OBJETOS[o].raro && OBJETOS[o].de === papel), comunesDe = (papel) => Object.keys(OBJETOS).filter((o) => !OBJETOS[o].raro && sirve(o, papel));
// la parte del castillo que ya está hecha: dos torres con sus escalones y un trozo de muralla con el hueco de la puerta
export const HECHO = (() => { const l = []; for (const [a, b, e] of [[0, 1, 1], [7, 8, 7]]) { for (let cx = 1; cx <= 2; cx++) for (let cy = a; cy <= b; cy++) for (let q = 0; q < 3; q++) l.push([cx, cy, q]); l.push([3, e, 0], [3, e, 1], [4, e, 0]); } for (const cy of [2, 3, 5, 6]) l.push([1, cy, 0], [1, cy, 1]); return l; })();
