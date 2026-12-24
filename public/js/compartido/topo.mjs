// ============================================================
//  compartido/topo.mjs — Ingredientes y platos de la cocina
//  estado: 0 crudo · 1 cortado · 2 frito · 3 quemado
// ============================================================
export const INGR = {
  tomate: { icono: '🍅', nombre: 'Tomate', paso: 1 }, lechuga: { icono: '🥬', nombre: 'Lechuga', paso: 1 }, patata: { icono: '🥔', nombre: 'Patata', paso: 2 }, pan: { icono: '🍞', nombre: 'Pan', paso: 0 },
  queso: { icono: '🧀', nombre: 'Queso', paso: 1 }, carne: { icono: '🥩', nombre: 'Carne', paso: 2 }, pescado: { icono: '🐟', nombre: 'Pescado', paso: 2 }, huevo: { icono: '🥚', nombre: 'Huevo', paso: 2 },
};
export const PLATOS = {
  ensalada: { nombre: 'Ensalada', icono: '🥗', lleva: ['lechuga', 'tomate'] }, hamburguesa: { nombre: 'Hamburguesa', icono: '🍔', lleva: ['pan', 'carne', 'lechuga'] }, bocadillo: { nombre: 'Bocadillo', icono: '🥪', lleva: ['pan', 'queso', 'tomate'] },
  pescadito: { nombre: 'Pescado con patatas', icono: '🍽️', lleva: ['pescado', 'patata'] }, tortilla: { nombre: 'Tortilla', icono: '🍳', lleva: ['huevo', 'patata'] }, tostada: { nombre: 'Tostada', icono: '🥪', lleva: ['pan', 'huevo'] },
};
export const COCINA = { CORTAR: 1.7, FREIR: 6, QUEMAR: 9, LIMPIAR: 2, LUZ: 2, ALC: 104 };
export const TEXTO = { coger: 'COGER', cortar: '🔪\nCORTAR', freir: '🍳\nFREÍR', poner: 'PONER', recoger: 'COGER', plato: 'COGER PLATO', entregar: '🛎️\nENTREGAR', tirar: '🗑️\nTIRAR', campana: '🔔\nCAMPANA', limpiar: '🧽\nLIMPIAR', luz: '💡\nARREGLAR', dejar: 'DEJAR', '': 'USAR' };
export const SABOT = { quemar: ['🔥', 'QUEMAR', 'Has avivado el fuego: se quemará en un momento'], mosca: ['🪰', 'ESTROPEAR', 'Le has echado una mosca al plato'], esconder: ['📦', 'ESCONDER', 'Has escondido ese ingrediente un rato'], apagar: ['💡', 'APAGAR LUZ', 'La luz se irá en 2 segundos'], robar: ['🫳', 'ROBAR', 'Te has cargado lo que había en la tabla'], aceite: ['🛢️', 'ACEITE', 'Has dejado un charco de aceite'] };
// lo que se puede decir en la reunión con un toque ({x} = el que elijas)
export const FRASES = ['Yo no he sido', '¡Ha sido {x}!', '{x} estaba al lado', 'Yo estaba cocinando', 'No tengo ni idea', '¡Votad ya!'];
