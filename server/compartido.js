// ============================================================
//  server/compartido.js — Carga el código compartido con el móvil
// ------------------------------------------------------------
//  public/js/compartido/fisica.mjs está escrito como módulo de
//  navegador (con "export"). Node puede cargarlo con import(),
//  pero import() es asíncrono, así que lo cargamos UNA vez al
//  arrancar el servidor (ver index.js) y lo guardamos aquí.
// ============================================================

const path = require('path');
const { pathToFileURL } = require('url');

const compartido = { fisica: null };

compartido.cargar = async function () {
  const ruta = path.join(__dirname, '..', 'public', 'js', 'compartido', 'fisica.mjs');
  compartido.fisica = await import(pathToFileURL(ruta).href);
};

module.exports = compartido;
