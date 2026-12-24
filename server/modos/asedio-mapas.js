// ============================================================
//  server/modos/asedio-mapas.js — El campo del asedio y castillos de ejemplo
// ============================================================
const { asedio } = require('../compartido');
const B = (x, y, w, h, t, z1, z0 = 0, mas = {}) => ({ x, y, w, h, t, z0, z1, ...mas });
const MAPAS = {
  valle: { nombre: 'Valle verde', tema: { cielo: '#a9d8f5', cieloArriba: '#3b86d8', horizonte: '#fff3d6', montes: 0x7a9a6a, suelo: '#a8c474', nieblaCerca: 80, nieblaLejos: 260, luz: 0xfff2d6, sol: [0.45, 0.75, 0.35] } },
  nevado: { nombre: 'Paso nevado', tema: { cielo: '#dbe6f4', cieloArriba: '#7f9cc8', horizonte: '#ffe9dc', montes: 0xb8c4d8, suelo: '#e8eef6', nieblaCerca: 60, nieblaLejos: 210, luz: 0xffeedd, sol: [-0.5, 0.6, 0.4] } },
  desierto: { nombre: 'Desierto', tema: { cielo: '#ffd9a0', cieloArriba: '#4f8fd0', horizonte: '#ffedc4', montes: 0xd8a868, suelo: '#ecc98a', nieblaCerca: 75, nieblaLejos: 250, luz: 0xffe0a8, sol: [0.5, 0.7, 0.35] } },
};
// el patio de atrás (detrás del rey): sitios donde esconderse. x = distancia al borde de su lado
const PATIO = [
  // dos casetas con techo, abiertas hacia el castillo
  ...[170, 830].flatMap((y) => [B(46, y, 22, 170, 'pc', 112), B(125, y - 80, 160, 20, 'pc', 112), B(125, y + 80, 160, 20, 'pc', 112), B(125, y, 196, 190, 'techoC', 128, 112)]),
  B(70, 500, 90, 120, 'heno', 88), B(140, 440, 70, 64, 'heno', 46), B(262, 560, 140, 74, 'carreta', 66), B(258, 400, 72, 72, 'toneles', 62), B(345, 205, 24, 130, 'murete', 58), B(345, 795, 24, 130, 'murete', 58), B(300, 100, 72, 72, 'toneles', 62), B(300, 900, 90, 70, 'heno', 46), B(190, 650, 64, 64, 'toneles', 62), B(200, 330, 80, 24, 'murete', 58),
];
function construirMapa(id) {
  const def = MAPAS[id], { ANCHO: W, ALTO: H, MEDIO: M } = asedio, m = [...PATIO, B(M - 330, 230, 150, 40, 'barricada', 54), B(M - 330, 770, 150, 40, 'barricada', 54), B(M - 440, 500, 40, 160, 'barricada', 54), B(M - 250, 60, 120, 70, 'tienda', 78), B(M - 250, H - 60, 120, 70, 'tienda', 78), B(M - 470, 90, 90, 80, 'rocaA', 62), B(M - 470, H - 90, 90, 80, 'rocaA', 62)];
  return { id, nombre: def.nombre, tema: def.tema, semilla: 5, ancho: W, alto: H, escala: 1, cajas: [...m, ...m.map((r) => ({ ...r, x: W - r.x, esp: 1 }))], escaleras: [], moviles: [], muelles: [], cintas: [], giros: [], barro: [] };
}
// ---------- planos: listas de [pieza, cx, cy, piso] en el orden en que se ponen (para los bots y el albañil) ----------
const anillo = (p, x0, y0, x1, y1, l) => { const o = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (x === x0 || x === x1 || y === y0 || y === y1) o.push([p, x, y, l]); return o; };
const lleno = (p, x0, y0, x1, y1, l) => { const o = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) o.push([p, x, y, l]); return o; };
const fila = (p, x, y0, y1, l) => { const o = []; for (let y = y0; y <= y1; y++) o.push([p, x, y, l]); return o; };
const PLANOS = [
  // torreón: el rey en una caja de piedra con techo, y una muralla cerrada alrededor
  () => ({ rey: [6, 4], l: [...anillo('piedra', 5, 3, 7, 5, 0), ...anillo('piedra', 5, 3, 7, 5, 1), ...anillo('madera', 3, 1, 8, 7, 0), ...fila('madera', 3, 1, 7, 1), ['pinchos', 2, 4, 0], ['pinchos', 2, 2, 0], ['pinchos', 2, 6, 0], ...lleno('madera', 5, 3, 7, 5, 2), ['muelle', 4, 4, 0], ['brea', 1, 3, 0], ['brea', 1, 5, 0], ...anillo('madera', 3, 1, 8, 7, 1), ['pinchos', 4, 3, 0], ['pinchos', 4, 5, 0], ...fila('madera', 3, 1, 7, 2)] }),
  // cebolla: dos anillos de piedra y trampas entre medias
  () => ({ rey: [5, 4], l: [...anillo('piedra', 4, 3, 6, 5, 0), ...anillo('madera', 4, 3, 6, 5, 1), ...anillo('piedra', 2, 1, 8, 7, 0), ...lleno('madera', 4, 3, 6, 5, 2), ['pinchos', 3, 4, 0], ['muelle', 3, 3, 0], ['muelle', 3, 5, 0], ...fila('madera', 2, 1, 7, 1), ['brea', 1, 4, 0], ['brea', 1, 3, 0], ['brea', 1, 5, 0], ['pinchos', 1, 2, 0], ['pinchos', 1, 6, 0], ...anillo('madera', 2, 1, 8, 7, 1)] }),
  // escalonado: el rey arriba del todo de una pirámide maciza
  () => ({ rey: [6, 4, 2], l: [...lleno('piedra', 5, 3, 7, 5, 0), ...lleno('piedra', 5, 3, 7, 5, 1), ...anillo('madera', 5, 3, 7, 5, 2), ...anillo('madera', 3, 1, 8, 7, 0), ...fila('madera', 3, 1, 7, 1), ['pinchos', 4, 4, 0], ['pinchos', 4, 3, 0], ['pinchos', 4, 5, 0], ...lleno('madera', 5, 3, 7, 5, 3), ['pinchos', 2, 2, 0], ['pinchos', 2, 6, 0], ['muelle', 2, 4, 0], ['brea', 1, 4, 0], ...anillo('madera', 3, 1, 8, 7, 1)] }),
];
// nada encima de los escalones de las torres (si no, no se puede subir)
const ESCALON = new Set(['3,1', '4,1', '3,7', '4,7', '5,1', '5,7']);
module.exports = { MAPAS, construirMapa, PLANOS: PLANOS.map((f) => () => { const p = f(); return { ...p, l: p.l.filter(([, x, y]) => !ESCALON.has(`${x},${y}`)) }; }) };
