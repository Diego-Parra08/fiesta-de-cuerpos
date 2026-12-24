// ============================================================
//  server/bots/personas.js — Quién es cada bot: su mote, su pinta y su carácter
// ------------------------------------------------------------
//  emotes = los que suele hacer · cada = cada cuántos segundos (más o menos)
//  frases = lo que dice en el chat al llegar · gana / pierde = al acabar
//  Carácter (de 0 a 1): furia = se pasa el rato atacando · payaso = salta sin
//  venir a cuento · vago = se queda parado de vez en cuando · prisa = no frena
// ============================================================
const P = [
  { nombre: 'Tornillo', traje: 'robot', color: 0, furia: 0.5, prisa: 0.4, emotes: ['contento', 'pulgar'], cada: 26, frases: ['Bip bop. Vengo a ganar.', 'Batería al 100 %.'], gana: ['Cálculo correcto.'], pierde: ['Error 404: victoria no encontrada.'] },
  { nombre: 'Capitán Pum', traje: 'pirata', furia: 0.9, prisa: 0.7, emotes: ['enfadado', 'burla'], cada: 15, frases: ['¡Al abordaje!', '¡Os voy a mandar a los tiburones!'], gana: ['¡El tesoro es mío!'], pierde: ['¡Rayos y truenos!'] },
  { nombre: 'Abu Turbo', sombrero: 'peluca', cara: 'gafas', furia: 0.2, prisa: 1, emotes: ['risa', 'aplauso'], cada: 20, frases: ['Abrigaos, que hace frío.', 'Yo ya corría antes de que nacierais.'], gana: ['La experiencia, majos.'], pierde: ['Ay, la cadera.'] },
  { nombre: 'Don Siesta', sombrero: 'gorra', furia: 0, vago: 0.9, emotes: ['dormido', 'triste'], cada: 14, frases: ['¿Ya empezamos? Qué pereza…', 'Despertadme cuando acabe.'], gana: ['¿He ganado? Zzz…'], pierde: ['Mejor, así duermo.'] },
  { nombre: 'Risitas', traje: 'payaso', furia: 0.4, payaso: 1, emotes: ['risa', 'burla', 'baile', '67'], cada: 8, frases: ['Jajajaja. Hola.', '¿Os sabéis el del pollo?'], gana: ['¡Jajajaja, qué risa!'], pierde: ['Me río por no llorar.'] },
  { nombre: 'Lola Rayo', traje: 'vaquero', furia: 0.7, prisa: 0.8, emotes: ['pulgar', 'contento'], cada: 18, frases: ['Este pueblo es pequeño para los dos.', 'Desenfunda.'], gana: ['Os lo dije, forasteros.'], pierde: ['Volveré al amanecer.'] },
  { nombre: 'Mordisquín', traje: 'dinosaurio', furia: 1, prisa: 0.5, emotes: ['enfadado', 'sorpresa'], cada: 13, frases: ['RAAAWR (hola).', 'Tengo los brazos cortos, pero pego.'], gana: ['¡RAAAWR!'], pierde: ['rawr…'] },
  { nombre: 'Sor Presa', traje: 'ninja', furia: 0.6, prisa: 0.6, emotes: ['sorpresa', 'burla'], cada: 22, frases: ['No me habéis visto entrar.', '…'], gana: ['Ni os habéis enterado.'], pierde: ['Era un señuelo.'] },
  { nombre: 'Baldomero', traje: 'vikingo', cara: 'barba', furia: 0.8, vago: 0.2, emotes: ['risa', 'enfadado'], cada: 17, frases: ['¡Por las barbas de Odín!', '¿Dónde está la merienda?'], gana: ['¡Esta noche, banquete!'], pierde: ['He perdido, pero con honor.'] },
  { nombre: 'Miss Mimos', sombrero: 'corona', furia: 0.1, payaso: 0.4, emotes: ['aplauso', 'contento', 'baile'], cada: 11, frases: ['¡Qué ilusión jugar con vosotros!', 'Que gane el mejor (yo).'], gana: ['¡Gracias, gracias, qué majos!'], pierde: ['Lo importante es participar. Mentira.'] },
  { nombre: 'Profe Pepe', cara: 'monoculo', sombrero: 'copa', furia: 0.3, emotes: ['pulgar', 'aplauso'], cada: 24, frases: ['Hoy hay examen sorpresa.', 'Sentaos bien.'], gana: ['Estáis todos suspendidos.'], pierde: ['Lo explico otra vez…'] },
  { nombre: 'Zombinha', traje: 'zombi', furia: 0.7, vago: 0.4, emotes: ['burla', 'triste'], cada: 16, frases: ['Cerebrooos… digo, hola.', 'Llevo muerta desde el lunes.'], gana: ['Rica, rica la victoria.'], pierde: ['Me caigo a trozos.'] },
];
const NIVELES = { facil: { t: 'fácil', min: 0.05, van: 0.25, lento: 0.86, despiste: 0.22 }, normal: { t: 'normal', min: 0.45, van: 0.5, lento: 1, despiste: 0.03 }, dificil: { t: 'difícil', min: 0.95, van: 0.1, lento: 1, despiste: 0 } };
const azar = (l) => l[Math.floor(Math.random() * l.length)];
module.exports = { PERSONAS: P, NIVELES, azar };
