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

const compartido = { fisica: null, sumo: null, pistas: null, fps: null, lava: null, choques: null, bandera: null, royale: null, mini: null, escondite: null, topo: null, prisionero: null, asedio: null };

compartido.cargar = async function () {
  const dir = path.join(__dirname, '..', 'public', 'js', 'compartido');
  compartido.fisica = await import(pathToFileURL(path.join(dir, 'fisica.mjs')).href);
  compartido.sumo = await import(pathToFileURL(path.join(dir, 'sumo.mjs')).href);
  compartido.pistas = await import(pathToFileURL(path.join(dir, 'pistas.mjs')).href);
  compartido.fps = await import(pathToFileURL(path.join(dir, 'fps.mjs')).href);
  compartido.lava = await import(pathToFileURL(path.join(dir, 'lava.mjs')).href);
  compartido.choques = await import(pathToFileURL(path.join(dir, 'choques.mjs')).href);
  compartido.bandera = await import(pathToFileURL(path.join(dir, 'bandera.mjs')).href);
  compartido.royale = await import(pathToFileURL(path.join(dir, 'royale.mjs')).href);
  compartido.escondite = await import(pathToFileURL(path.join(dir, 'escondite.mjs')).href);
  compartido.topo = await import(pathToFileURL(path.join(dir, 'topo.mjs')).href);
  compartido.asedio = await import(pathToFileURL(path.join(dir, 'asedio.mjs')).href);
  compartido.prisionero = await import(pathToFileURL(path.join(dir, 'prisionero.mjs')).href);
  compartido.mini = await import(pathToFileURL(path.join(dir, 'mini.mjs')).href);
};

module.exports = compartido;
