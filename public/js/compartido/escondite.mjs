// ============================================================
//  compartido/escondite.mjs — Objetos en los que te puedes convertir
//  w, h: lo que ocupa en el suelo · z: altura (px, 40 = 1 m) · vida: disparos que aguanta
// ============================================================
export const OBJETOS = {
  silla: { nombre: 'Silla', w: 44, h: 44, z: 40, alto: 84, vida: 3 }, planta: { nombre: 'Planta', w: 42, h: 42, z: 40, alto: 96, vida: 3 }, cubo: { nombre: 'Cubo', w: 34, h: 34, z: 34, vida: 2 },
  lampara: { nombre: 'Lámpara', w: 36, h: 36, z: 120, vida: 3 }, caja: { nombre: 'Caja', w: 56, h: 56, z: 46, vida: 4 }, taburete: { nombre: 'Taburete', w: 40, h: 40, z: 44, vida: 2 }, jarron: { nombre: 'Jarrón', w: 34, h: 34, z: 58, vida: 2 },
  papelera: { nombre: 'Papelera', w: 36, h: 36, z: 50, vida: 2 }, libros: { nombre: 'Pila de libros', w: 46, h: 38, z: 40, vida: 2 }, pelota: { nombre: 'Balón', w: 34, h: 34, z: 34, vida: 1 }, maleta: { nombre: 'Maleta', w: 60, h: 34, z: 50, vida: 3 }, tele: { nombre: 'Tele vieja', w: 58, h: 44, z: 48, vida: 4 },
  maceta: { nombre: 'Maceta', w: 40, h: 40, z: 42, alto: 62, vida: 2 }, gnomo: { nombre: 'Gnomo', w: 36, h: 36, z: 62, vida: 2 }, regadera: { nombre: 'Regadera', w: 46, h: 32, z: 38, vida: 1 }, barril: { nombre: 'Barril', w: 52, h: 52, z: 62, vida: 4 }, seta: { nombre: 'Seta', w: 46, h: 46, z: 46, vida: 2 }, colmena: { nombre: 'Colmena', w: 50, h: 50, z: 58, vida: 3 }, farolillo: { nombre: 'Farolillo', w: 34, h: 34, z: 56, vida: 2 }, calabaza: { nombre: 'Calabaza', w: 48, h: 48, z: 38, vida: 2 }, saco: { nombre: 'Saco', w: 48, h: 40, z: 52, vida: 3 }, buzon: { nombre: 'Buzón', w: 34, h: 40, z: 84, vida: 3 },
};
export const DENTRO = ['silla', 'planta', 'cubo', 'lampara', 'caja', 'taburete', 'jarron', 'papelera', 'libros', 'pelota', 'maleta', 'tele'];
export const FUERA = ['maceta', 'gnomo', 'regadera', 'barril', 'seta', 'colmena', 'farolillo', 'calabaza', 'saco', 'buzon', 'cubo', 'caja'];
export const TIRO = { LADO: 0.55, ALTO: 1.9, CD: 0.34, DANO: 9 };
export const altoObj = (t) => OBJETOS[t].alto || OBJETOS[t].z;
