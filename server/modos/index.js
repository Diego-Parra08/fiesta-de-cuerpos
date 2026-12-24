// ============================================================
//  server/modos/index.js  —  Lista de modos de juego
// ------------------------------------------------------------
//  Cada modo es un archivo que exporta:
//    info  -> nombre, botones, ajustes, equipos...
//    Juego -> clase con la simulación (física, reglas, puntos)
//  En cada fase añadiremos aquí un modo nuevo.
// ============================================================

const pruebas = require('./pruebas');
const futbol = require('./futbol');
const nave = require('./nave');
const marioneta = require('./marioneta');
const sumo = require('./sumo');
const infectado = require('./infectado');
const carrera = require('./carrera');
const bandera = require('./bandera');
const atraco = require('./atraco');
const lava = require('./lava');
const choques = require('./choques');
const royale = require('./royale');
const patata = require('./patata');
const prisionero = require('./prisionero');
const escondite = require('./escondite');
const topo = require('./topo');
const asedio = require('./asedio');
const gato = require('./gato');

const MODOS = {
  pruebas,
  futbol,
  nave,
  marioneta,
  sumo,
  infectado,
  carrera,
  bandera,
  royale,
  atraco,
  lava,
  choques,
  patata,
  prisionero,
  escondite,
  topo,
  asedio,
  gato,
};

// Lo que ve el admin en el vestíbulo (los no disponibles salen en gris)
const CATALOGO = [
  { id: 'pruebas', nombre: 'Zona de pruebas', disponible: true,
    desc: 'Corre, salta y empuja a tus amigos para probar los controles.' },
  { id: 'futbol', nombre: 'Fútbol con superpoderes', disponible: true,
    desc: 'Cada uno lleva a su futbolista, con superpoderes y cajas sorpresa.' },
  { id: 'nave', nombre: 'La Nave a Ciegas', disponible: true,
    desc: 'Todos manejáis una nave y cada uno ve una pantalla distinta.' },
  { id: 'marioneta', nombre: 'La Marioneta', disponible: true,
    desc: 'Cada equipo mueve un títere de madera: uno lleva cada brazo y cada pierna.' },
  { id: 'sumo', nombre: 'Sumo con cosas raras (3D)', disponible: true,
    desc: 'Todos contra todos en una plataforma sobre el agua. ¡El último en pie gana!' },
  { id: 'infectado', nombre: 'El infectado (3D)', disponible: true,
    desc: 'Un hospital a oscuras. Si un zombi te toca, te contagia. ¡Sobrevive!' },
  { id: 'carrera', nombre: 'Subasta y carrera', disponible: true,
    desc: 'Compra trampas y poderes, elige vehículo… ¡y a correr!' },
  { id: 'bandera', nombre: 'Captura la bandera (3D)', disponible: true,
    desc: 'En primera persona: roba la bandera rival y llévala a tu base.' },
  { id: 'royale', nombre: 'Battle royale (3D)', disponible: true,
    desc: 'Cofres, armas y una zona que se cierra. Solo o por equipos: ¡gana el último en pie!' },
  { id: 'atraco', nombre: 'El gran atraco (3D)', disponible: true,
    desc: 'Ladrones contra policías en el museo, el banco, el casino y el tren del dinero.' },
  { id: 'lava', nombre: 'El suelo es lava (3D)', disponible: true,
    desc: 'Salta de mueble en mueble con doble salto. La lava sube… ¡el último en pie gana!' },
  { id: 'choques', nombre: 'Coches de choque (3D)', disponible: true,
    desc: 'Todos contra todos: dale con el morro. ¡Gana el último coche que no explote!' },
  { id: 'patata', nombre: 'La patata bomba (3D)', disponible: true,
    desc: 'Llevas una bomba en la cabeza: ¡pásala tocando a otro antes de que explote!' },
  { id: 'prisionero', nombre: 'Balón prisionero (3D)', disponible: true,
    desc: 'Dos equipos y balones volando: si te dan, a la cárcel. ¡Atrápalo y cae él!' },
  { id: 'gato', nombre: 'El gato gigante (3D)', disponible: true,
    desc: 'Uno es un gato enorme. Los demás, ratones robando queso. ¡Que no os pille!' },
  { id: 'escondite', nombre: 'Escondite de objetos (3D)', disponible: true,
    desc: 'Conviértete en silla, planta o cubo y que no te pillen. ¡O busca al mueble impostor!' },
  { id: 'topo', nombre: 'El topo (3D)', disponible: true,
    desc: 'Sacad los platos entre todos… pero uno es el topo y sabotea la cocina. ¿Quién?' },
  { id: 'asedio', nombre: 'Asedio al castillo (3D)', disponible: true,
    desc: 'Levanta tu castillo en 90 segundos, esconde al rey y arrasa el del rival con catapultas.' },
];

module.exports = { MODOS, CATALOGO };
