// ============================================================
//  server/modos/topo-mapas.js — Las dos cocinas
// ------------------------------------------------------------
//  Además de las cajas (muebles), cada cocina tiene ESTACIONES: el
//  sitio donde se coge, se corta, se fríe, se monta y se entrega.
// ============================================================
const W = 1740, H = 1240;
const B = (x, y, w, h, t, z1, z0 = 0, mas = {}) => ({ x, y, w, h, t, z0, z1, ...mas });
function cocina(ing) {
  const l = [], E = [], est = (t, x, y, mas = {}) => E.push({ id: E.length, t, x, y, ...mas });
  // despensa: cajas de ingredientes
  [180, 330, 480, 630].forEach((y, k) => { l.push(B(62, y, 92, 126, 'cajaI', 38, 0, { v: ing[k], l: 'o' })); est('caja', 62, y, { ing: ing[k] }); });
  [300, 455, 610, 765].forEach((x, k) => { l.push(B(x, H - 62, 130, 92, 'cajaI', 38, 0, { v: ing[4 + k], l: 's' })); est('caja', x, H - 62, { ing: ing[4 + k] }); });
  // isla con las tablas de cortar y los fogones pegados a la pared
  l.push(B(720, 560, 420, 104, 'isla', 42)); for (const x of [580, 720, 860]) est('tabla', x, 560);
  for (const x of [560, 710, 860, 1010]) { l.push(B(x, 62, 126, 92, 'fogon', 42)); est('fogon', x, 62); }
  // mesas de montar y la ventana de los camareros
  for (const y of [300, 590, 880]) { l.push(B(1270, y, 122, 150, 'mesaE', 40)); est('mesa', 1270, y); }
  l.push(B(W - 40, 590, 70, 260, 'ventana', 44)); est('ventana', W - 40, 590);
  l.push(B(1010, 760, 60, 60, 'basura', 44)); est('basura', 1010, 760); l.push(B(760, 830, 74, 74, 'campanaP', 40)); est('campana', 760, 830); l.push(B(1560, H - 34, 96, 48, 'cuadroL', 84)); est('luz', 1560, H - 34);
  // tabiques, columna, neveras y estanterías (para que no se vea todo desde todas partes)
  l.push(B(330, 170, 22, 330, 'tabique', 96), B(330, 700, 22, 300, 'tabique', 96), B(1080, H - 160, 22, 320, 'tabique', 96), B(1500, 300, 320, 22, 'tabique', 96), B(1520, 60, 200, 84, 'neveraG', 100), B(1330, 60, 120, 84, 'estanteC', 92), B(440, 930, 70, 70, 'columnaC', 150), B(1500, 860, 150, 80, 'carroP', 40), B(180, 860, 100, 60, 'sacos', 36), B(1290, H - 60, 150, 80, 'fregadero', 42));
  return { cajas: l, est: E, reunion: { x: 760, y: 830 } };
}
const MAPAS = {
  restaurante: { nombre: 'Restaurante', crear: () => cocina(['tomate', 'lechuga', 'patata', 'pan', 'queso', 'carne', 'pescado', 'huevo']), espejo: false, tema: { cielo: '#ffc9a0', cieloArriba: '#6a5aa8', horizonte: '#ffe0b8', montes: 0x8a7a8e, suelo: '#d8c4a4', nieblaCerca: 60, nieblaLejos: 180, luz: 0xffecd0, sol: [0.4, 0.8, 0.35] } },
  chiringuito: { nombre: 'Chiringuito', crear: () => cocina(['pescado', 'pan', 'huevo', 'tomate', 'patata', 'lechuga', 'carne', 'queso']), espejo: true, tema: { cielo: '#a9dcf7', cieloArriba: '#2f86dc', horizonte: '#fff0d0', montes: 0x7fb8a8, suelo: '#f0dcae', nieblaCerca: 70, nieblaLejos: 220, luz: 0xfff2d6, sol: [0.5, 0.72, 0.3] } },
  barco: { nombre: 'Barco pirata', crear: () => cocina(['pescado', 'patata', 'pan', 'queso', 'carne', 'tomate', 'huevo', 'lechuga']), espejo: false, tema: { cielo: '#a9dcf7', cieloArriba: '#2f7fd0', horizonte: '#ffe6c0', montes: 0x7fb8a8, suelo: '#1d6f92', nieblaCerca: 80, nieblaLejos: 260, luz: 0xffeccc, sol: [0.5, 0.68, 0.34] } },
};
function construirMapa(id, n) {
  const def = MAPAS[id], d = def.crear(), e = n <= 6 ? 0.92 : n <= 8 ? 1 : 1.08, R = (v) => Math.round(v * e), Y = (y) => (def.espejo ? H - y : y), OP = { o: 'o', s: 'n' };
  return { id, nombre: def.nombre, tema: def.tema, semilla: 3, ancho: R(W), alto: R(H), escala: e, espejo: def.espejo, cajas: d.cajas.map((r) => ({ ...r, x: R(r.x), y: R(Y(r.y)), w: R(r.w), h: R(r.h), ...(def.espejo && r.l ? { l: OP[r.l] } : {}) })), est: d.est.map((q) => ({ ...q, x: R(q.x), y: R(Y(q.y)) })), reunion: { x: R(d.reunion.x), y: R(Y(d.reunion.y)) }, escaleras: [], moviles: [], muelles: [], cintas: [], giros: [], barro: [] };
}
module.exports = { MAPAS, construirMapa };
