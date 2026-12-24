// ============================================================
//  server/rooms.js  —  Salas, jugadores y administrador
// ------------------------------------------------------------
//  Aquí vive TODO lo que no es física:
//   - crear salas con código de 4 letras
//   - unirse, salir, reconectarse con el mismo nombre
//   - el admin: expulsar, elegir modo, equipos, ajustes,
//     empezar / pausar / terminar
//   - el "bucle de juego": 60 pasos de física por segundo y
//     20 envíos de estado por segundo a los móviles
// ============================================================

const crypto = require('crypto');
const { MODOS, CATALOGO } = require('./modos');
const { Campeonato } = require('./campeonato');
const { Empaquetador } = require('./empaquetar');
const { crearCerebros } = require('./bots');
const { sortearFiesta, ajustesFiesta } = require('./fiesta');
const { PERSONAS, NIVELES, azar } = require('./bots/personas');
const { Retos } = require('./retos');
const { Torneo, sePuede } = require('./torneo');

const MAX_JUGADORES = 10;
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O para no confundir con 1 y 0
const COLORES = ['#ff5a5f', '#3ec1ff', '#ffd23f', '#7ae582', '#b388ff',
                 '#ff9f1c', '#ff70c8', '#2ee6c9', '#c0ff3e', '#f4f1de'];
const SOMBREROS = ['ninguno', 'copa', 'gorra', 'corona', 'fiesta', 'peluca', 'vikingo', 'pirata', 'chef', 'helice', 'cresta', 'mago'];
const CARAS = ['ninguno', 'bigote', 'gafas', 'nariz', 'barba', 'monoculo', 'parche', 'gafas3d'];
// Outfits (trajes) de los personajes 3D; los modelos están en public/js/avatar3d.js
const TRAJES = ['policia', 'ladron', 'pirata', 'papanoel', 'samurai', 'rey', 'vikingo', 'ninja', 'astronauta', 'mago',
                'vaquero', 'gladiador', 'chef', 'esqueleto', 'dinosaurio', 'gigante', 'superheroe', 'monje',
                'fantasma', 'futbolista', 'playa1', 'playa2', 'hombrelobo', 'payaso', 'robot', 'zombi', 'bombero',
                'popeye', 'garfio', 'frankenstein', 'dracula', 'sherlock', 'quijote', 'robinhood', 'pinocho', 'arturo'];
// Bailes del vestíbulo (public/js/avatar3d.js)
const BAILES = ['robot', 'gallina', 'gusano', 'rana', 'lateral', 'molinillo', 'aspersor', 'fideo', 'conga', 'mareo',
                'macarena', 'disco', 'griddy', 'floss', 'caballito', 'dab', 'twist', 'moonwalk'];
const DURA_BAILE = { macarena: 9150, moonwalk: 11200 };   // ms (los demás, 10 s): que acaben en su final
const CUENTA_ATRAS_MS = 3000;   // cuando todos están listos, la partida empieza a los 3 s
// La pandilla: fotos de las caras en public/caras (las elige cada uno si el admin lo activa)
const PANDILLA = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../public/caras/pandilla.json'), 'utf8')).map((p) => p.id);
// Emotes (la misma lista que public/js/emotes.js)
const EMOTES = ['contento', 'enfadado', 'triste', 'peineta', '67', 'risa', 'sorpresa', 'aplauso', 'pulgar', 'burla', 'dormido', 'baile'];
const EMOTES_DEFECTO = ['contento', 'enfadado', 'triste', 'peineta'];
const MAX_CHAT = 50;

const PASO_MS = 1000 / 60;            // un paso de física = 1/60 s
const ENVIO_MS = 33;                  // enviamos el estado cada 33 ms (30 veces/s)
const BORRAR_DESCONECTADO_MS = 3 * 60 * 1000; // si no vuelve en 3 min, se le quita
const BORRAR_SALA_VACIA_MS = 2 * 60 * 1000;   // sala sin nadie conectado: 2 min

function limpiarNombre(n) {
  if (typeof n !== 'string') return '';
  return n.replace(/[<>"'&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
}
const mismoNombre = (a, b) => a.toLowerCase() === b.toLowerCase();
const fichaAleatoria = () => crypto.randomBytes(12).toString('hex');
const nuevoId = () => crypto.randomBytes(6).toString('hex');

// ------------------------------------------------------------
//  Una sala
// ------------------------------------------------------------
// lista en orden al azar (Fisher-Yates)
function barajar(l) { const b = [...l]; for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; }

class Sala {
  constructor(gestor, codigo) {
    this.gestor = gestor;
    this.io = gestor.io;
    this.codigo = codigo;
    this.jugadores = [];        // en orden de llegada
    this.adminId = null;
    this.fase = 'vestibulo';    // 'vestibulo' | 'partida' | 'resultados'
    this.modo = 'pruebas';
    this.ajustes = valoresPorDefecto(MODOS[this.modo].info);
    this.juego = null;
    this.bucle = null;
    this.empaquetador = new Empaquetador();
    this.pausa = false;
    this.resultados = null;
    this.campeonato = null;      // liga + final (solo fútbol)
    this.records = {};           // mejor puntuación de la sala en cada modo (p. ej. oleada de la nave)
    this.chat = [];              // mensajes del chat de la sala (los últimos 50)
    this.noche = {};             // marcador de la noche: id -> {puntos, victorias, podios, premios, partidas}
    this.partidasNoche = 0;
    this.campeonNoche = null;    // cuando el admin cierra la noche: la clasificación final
    this.fiesta = null;          // MODO FIESTA: { modos, i, fase, puntos, tSig } (ver server/fiesta.js)
    this.torneo = null;          // TORNEO con eliminatorias (ver server/torneo.js)
    this.nivelBots = 'normal';   // facil | normal | dificil
    this.conRetos = true;        // retos secretos (se quitan en Ajustes)
    this.retos = null;
    this.viendoTuto = new Map(); // quién está viendo el tutorial: la partida espera (id -> hasta cuándo)
    this.timerBorrarSala = null;
  }

  // ---------- utilidades ----------
  jugador(id) { return this.jugadores.find((j) => j.id === id); }
  conectados() { return this.jugadores.filter((j) => j.conectado); }      // (los bots cuentan como conectados)
  humanos() { return this.jugadores.filter((j) => j.conectado && !j.bot); }
  conBots() { return !!MODOS[this.modo].info.bots; }                     // ¿los bots saben jugar a este modo?
  equiposDelModo() { return MODOS[this.modo].info.equipos(this.ajustes); }

  colorLibre() {
    const usados = new Set(this.jugadores.map((j) => j.color));
    return COLORES.find((c) => !usados.has(c)) || COLORES[0];
  }

  // Lo que ven todos los móviles de la sala (nunca mandamos las fichas secretas)
  publico() {
    const info = MODOS[this.modo].info;
    return {
      codigo: this.codigo,
      adminId: this.adminId,
      fase: this.fase,
      pausa: this.pausa,
      modo: this.modo,
      ajustes: this.ajustes,
      carasPandilla: !!this.carasPandilla, nivelBots: this.nivelBots, conRetos: this.conRetos, tuto: this.fase === 'partida' ? [...this.viendoTuto.keys()] : [],
      catalogo: CATALOGO_PUBLICO,
      colores: COLORES,
      // ms que faltan para empezar (cuando todos han dado a "¡TODO LISTO!")
      cuentaAtras: this.tCuenta ? Math.max(0, this.tCuenta - Date.now()) : null,
      modoInfo: {
        nombre: info.nombre,
        equipos: this.equiposDelModo(),
        // cómo se juega: 'equipos', 'roles' (zombis y civiles, policías y ladrones…), 'individual' o 'juntos'
        tipo: info.tipo || (this.equiposDelModo().length ? 'equipos' : 'individual'),
        pistaGrupos: info.pistaGrupos || null, eligenEquipo: !!info.eligenEquipo,
        ajustes: info.ajustes,
        minJugadores: info.minJugadores, bots: !!info.bots, botones: info.botones, volante: !!info.volante, torneo: sePuede(this.modo),
        personajes: info.personajes || null, tituloPersonajes: info.tituloPersonajes || null,
      },
      jugadores: this.jugadores.map((j) => ({
        id: j.id, nombre: j.nombre, color: j.color,
        sombrero: j.sombrero, cara: j.cara, emotes: j.emotes,
        quien: j.conCara ? j.quien || null : null,   // la cara que sale en el muñeco
        quienElegido: j.quien || null, conCara: !!j.conCara,
        traje: j.traje || null,
        baile: j.baile || null,
        listo: !!j.listo,
        equipo: j.equipo, conectado: j.conectado,
        voto: j.voto,
        personaje: (j.persModo || {})[this.modo] || null,
        portero: j.portero, bot: !!j.bot,
      })),
      fiesta: this.fiestaPublica(), torneo: this.torneo ? this.torneo.publico((id) => this.jugador(id)?.nombre || '(se fue)') : null,
      resultados: this.resultados,
      campeonato: this.campeonato ? this.campeonato.publico((id) => this.jugador(id)?.nombre || '(se fue)') : null,
      records: this.records,
      chat: this.chat,
      noche: this.nochePublica(),
      partidasNoche: this.partidasNoche,
      campeonNoche: this.campeonNoche,
    };
  }

  // ---------- marcador de la noche ----------
  // Cada partida reparte puntos según el "ranking" que da el modo (grupos de empatados):
  //   1º grupo: 5 · 2º: 3 · 3º: 2 · resto: 1 (por jugar)  +1 por cada premio
  apuntarNoche(res, participantes) {
    const PUNTOS = [5, 3, 2];
    const ranking = (res.ranking && res.ranking.length) ? res.ranking : [participantes];
    const ganados = {};
    // un solo grupo = empate o partida cooperativa: 2 puntos para todos
    ranking.forEach((grupo, i) => {
      for (const id of grupo) ganados[id] = (ganados[id] || 0) + (ranking.length === 1 ? 2 : (PUNTOS[i] ?? 1));
    });
    for (const id of participantes) if (ganados[id] === undefined) ganados[id] = 1;
    // +1 por premio (los anti-premios, como Turista, no dan puntos)
    for (const p of res.premios || []) if (p.id && !p.anti && ganados[p.id] !== undefined) ganados[p.id] += 1;
    // y +2 a quien haya cumplido su reto secreto
    for (const q of res.retos || []) if (q.ok && ganados[q.id] !== undefined) ganados[q.id] += q.pts;
    for (const [id, pts] of Object.entries(ganados)) {
      const j = this.jugador(id);
      if (!j || j.bot) continue;
      const n = this.noche[id] || (this.noche[id] = { puntos: 0, victorias: 0, podios: 0, premios: 0, partidas: 0 });
      n.puntos += pts; n.partidas++;
      const pos = ranking.findIndex((g) => g.includes(id));
      if (pos === 0 && ranking.length > 1) n.victorias++;
      if (pos >= 0 && pos < 3 && ranking.length > 1) n.podios++;
      n.premios += (res.premios || []).filter((p) => p.id === id && !p.anti).length;
    }
    this.partidasNoche++;
    res.puntosNoche = ganados;
    // el podio de esta partida (los 3 primeros grupos, con sus nombres)
    res.podio = ranking.length > 1 ? ranking.slice(0, 3).map((g) => g.filter((id) => this.jugador(id))) : null;
  }

  nochePublica() {
    return Object.entries(this.noche)
      .map(([id, n]) => ({ id, nombre: this.jugador(id)?.nombre || '(se fue)', ...n }))
      .sort((a, b) => b.puntos - a.puntos || b.victorias - a.victorias || b.premios - a.premios);
  }

  cerrarNoche() {
    if (this.fase === 'partida') return 'Termina antes la partida';
    const tabla = this.nochePublica();
    if (!tabla.length) return 'Todavía no se ha jugado ninguna partida';
    this.campeonNoche = { tabla, partidas: this.partidasNoche };
  }

  nuevaNoche() {
    this.noche = {}; this.partidasNoche = 0; this.campeonNoche = null;
  }

  enviarSala() { if (this.fase === 'vestibulo') this.asegurarGrupos(); this.io.to(this.codigo).emit('sala', this.publico()); }

  // ---------- entrar / salir ----------
  anadirJugador(nombre, socket) {
    const j = {
      id: nuevoId(),
      ficha: fichaAleatoria(),   // "contraseña" invisible para reconectarse
      nombre,
      color: this.colorLibre(),
      sombrero: 'ninguno',
      cara: 'ninguno',
      quien: null,               // quién es de la pandilla (para ponerle su cara)
      conCara: false,            // ¿quiere que salga su cara real en el muñeco?
      traje: null,               // outfit en los modos 3D (null = ropa normal / el que toque)
      baile: null,               // baile que hace en el vestíbulo
      listo: false,              // ha dado a "¡TODO LISTO!"
      emotes: [...EMOTES_DEFECTO],   // sus 4 emotes favoritos
      tEmote: 0, tChat: 0,          // para que nadie los use sin parar
      voto: null,                // a qué modo quiere jugar
      personaje: null,           // futbolista elegido (null = al azar)
      portero: false,            // se ofrece para ser portero
      equipo: null,
      conectado: false,
      socketId: null,
      timerBorrar: null,
    };
    this.jugadores.push(j);
    if (!this.adminId) this.adminId = j.id;
    this.colocarEnEquipo(j);
    this.conectar(j, socket);
    this.revisarListos();   // alguien nuevo: hay que esperarle
    // En un campeonato, quien llega a mitad de partido mira (no está en el calendario)
    if (this.fase === 'partida' && this.juego && !this.campeonato && !this.torneo) this.juego.anadirJugador(this.datosJuego(j));
    return j;
  }

  // ---------- bots ----------
  // Un bot es un jugador más de la sala, sin móvil detrás: lo mueve server/bots.js
  anadirBot() {
    if (this.fase !== 'vestibulo') return 'Los bots se añaden en el vestíbulo';
    if (this.jugadores.length >= MAX_JUGADORES) return 'La sala está llena (10 jugadores)';
    const pe = azar(PERSONAS.filter((q) => !this.jugadores.some((j) => mismoNombre(j.nombre, q.nombre))));
    const j = {
      id: nuevoId(), ficha: fichaAleatoria(), nombre: pe.nombre, bot: true, persona: pe, color: this.colorLibre(), sombrero: pe.sombrero || 'ninguno', cara: pe.cara || 'ninguno', quien: null, conCara: false,
      traje: pe.traje || null, baile: null, listo: false, emotes: [...EMOTES_DEFECTO], tEmote: 0, tChat: 0, voto: null, personaje: null, portero: false, equipo: null, conectado: true, socketId: null, timerBorrar: null,
    };
    this.hablaBot(j, azar(pe.frases));
    this.jugadores.push(j); this.colocarEnEquipo(j); return null;
  }

  // los bots dicen cosas en el chat de la sala
  hablaBot(j, texto) { if (!texto) return; const m = { id: Date.now() + Math.random(), de: j.id, nombre: j.nombre, color: j.color, texto, t: Date.now() }; this.chat.push(m); while (this.chat.length > MAX_CHAT) this.chat.shift(); this.io.to(this.codigo).emit('chat', m); }

  conectar(j, socket) {
    // Si había otro socket "viejo" con este jugador (cambio de wifi a datos...), lo echamos
    if (j.socketId && j.socketId !== socket.id) {
      const viejo = this.io.sockets.sockets.get(j.socketId);
      if (viejo) { viejo.data.salaCodigo = null; viejo.leave(this.codigo); viejo.leave(this.codigo + '*'); viejo.disconnect(true); }
    }
    j.conectado = true;
    j.socketId = socket.id;
    clearTimeout(j.timerBorrar);
    clearTimeout(this.timerBorrarSala);
    socket.join(this.codigo);
    // Los que saben abrir la partida comprimida (todos, menos quien tenga abierta una página antigua)
    if (socket.handshake.auth && socket.handshake.auth.comprimido) socket.join(this.codigo + '*');
    this.empaquetador.reiniciar();
    socket.data.salaCodigo = this.codigo;
    socket.data.jugadorId = j.id;
    // Si el admin no está conectado, el admin pasa a quien llega
    const admin = this.jugador(this.adminId);
    if (!admin || !admin.conectado) this.adminId = j.id;
    // Si hay partida en marcha, le mandamos el mapa para que pueda verla
    if (this.fase === 'partida' && this.juego) { socket.emit('inicio', { ...this.juego.datosIniciales(), participantes: this.participantes }); this.retos?.mandar(j); }
  }

  desconectar(j, socketId) {
    if (j.socketId !== socketId) return; // ya se reconectó con otro socket
    j.conectado = false;
    j.socketId = null; this.viendoTuto.delete(j.id);
    if (this.adminId === j.id) this.pasarAdmin();
    this.revisarListos();   // si se va alguien, quizá ya están todos listos
    j.timerBorrar = setTimeout(() => {
      if (!j.conectado) { this.quitarJugador(j.id); this.enviarSala(); }
    }, BORRAR_DESCONECTADO_MS);
    if (this.humanos().length === 0) {
      this.timerBorrarSala = setTimeout(() => this.gestor.borrarSala(this.codigo), BORRAR_SALA_VACIA_MS);
    }
  }

  pasarAdmin() {
    const siguiente = this.humanos()[0];
    if (siguiente) this.adminId = siguiente.id;
    // si no hay nadie conectado, se queda como está; el primero que vuelva será admin
  }

  quitarJugador(id) {
    const j = this.jugador(id);
    if (!j) return;
    clearTimeout(j.timerBorrar);
    this.jugadores = this.jugadores.filter((x) => x.id !== id);
    if (this.juego) this.juego.quitarJugador(id);
    this.viendoTuto.delete(id); this.torneo?.quitar(id);
    if (this.adminId === id) { this.adminId = null; this.pasarAdmin(); }
    if (!this.jugadores.some((x) => !x.bot)) this.gestor.borrarSala(this.codigo);
    else this.revisarListos();
  }

  // ---------- "¡TODO LISTO!": la partida empieza cuando lo están todos ----------
  quitarListos() {
    for (const j of this.jugadores) j.listo = false;
    this.cancelarCuenta();
  }

  cancelarCuenta() {
    clearTimeout(this.timerCuenta);
    this.timerCuenta = null;
    this.tCuenta = null;
  }

  // Se llama cada vez que cambia algo: si todos los conectados están listos, cuenta atrás
  revisarListos() {
    if (this.fase !== 'vestibulo') { this.cancelarCuenta(); return; }
    const con = this.humanos();             // (los bots siempre están listos)
    const todos = con.length > 0 && con.every((j) => j.listo);
    if (!todos) { this.cancelarCuenta(); return; }
    if (this.timerCuenta) return;
    this.tCuenta = Date.now() + CUENTA_ATRAS_MS;
    this.timerCuenta = setTimeout(() => {
      this.timerCuenta = null; this.tCuenta = null;
      const error = this.empezar();
      if (error) {
        this.io.to(this.codigo).emit('aviso', error);
        for (const j of this.jugadores) j.listo = false;
      }
      this.enviarSala();
    }, CUENTA_ATRAS_MS);
  }

  // ---------- equipos ----------
  colocarEnEquipo(j) {
    const equipos = this.equiposDelModo();
    if (equipos.length === 0) { j.equipo = null; return; }
    // equipo reservado para los bots (battle royale: un equipo contra los bots)
    const deBots = this.equipoDeBots(); if (deBots) { j.equipo = j.bot ? deBots : equipos.find((e) => e.id !== deBots).id; return; }
    // modos con papeles (zombis, policías…): primero se llenan las plazas y los demás, al otro grupo
    const cupos = MODOS[this.modo].info.cupos;
    if (cupos) {
      const falta = equipos.find((e) => cupos[e.id] && this.jugadores.filter((x) => x.equipo === e.id).length < cupos[e.id](this.jugadores.length));
      j.equipo = (falta || equipos.find((e) => !cupos[e.id])).id;
      return;
    }
    // al equipo con menos gente
    const cuenta = equipos.map((e) => this.jugadores.filter((x) => x.equipo === e.id).length);
    j.equipo = equipos[cuenta.indexOf(Math.min(...cuenta))].id;
  }

  equipoDeBots() { const f = MODOS[this.modo].info.equipoBots; return f ? f(this.ajustes) : null; }

  revisarEquipos() {
    const ids = new Set(this.equiposDelModo().map((e) => e.id));
    for (const j of this.jugadores) {
      if (!ids.has(j.equipo)) { j.equipo = null; }
    }
    if (this.equipoDeBots()) for (const j of this.jugadores) this.colocarEnEquipo(j);
    // (en orden al azar: que no le toque siempre al admin ser el zombi)
    for (const j of barajar(this.jugadores.filter((x) => x.equipo === null))) this.colocarEnEquipo(j);
    this.asegurarGrupos();
  }

  // En los modos con papeles no puede quedar un grupo vacío (sin zombis o sin civiles no hay juego)
  asegurarGrupos() {
    const info = MODOS[this.modo].info;
    if (!info.cupos || this.jugadores.length < 2) return;
    const equipos = this.equiposDelModo(), de = (id) => this.jugadores.filter((j) => j.equipo === id);
    for (const e of equipos) if (!de(e.id).length) { const otros = barajar(equipos.filter((q) => q.id !== e.id).flatMap((q) => (de(q.id).length > 1 ? de(q.id) : []))); if (otros.length) (otros.find((j) => j.conectado) || otros[0]).equipo = e.id; }
  }

  equiposAleatorios() {
    const equipos = this.equiposDelModo();
    if (equipos.length === 0) return;
    if (MODOS[this.modo].info.cupos || this.equipoDeBots()) { for (const j of this.jugadores) j.equipo = null; this.revisarEquipos(); return; }
    const mezcla = barajar(this.jugadores);
    mezcla.forEach((j, i) => { j.equipo = equipos[i % equipos.length].id; });
  }

  // ---------- partida ----------
  datosJuego(j) {
    return { id: j.id, nombre: j.nombre, color: j.color, equipo: j.equipo, personaje: (j.persModo || {})[this.modo] || null, portero: j.portero, bot: !!j.bot, traje: j.traje };
  }

  empezar() {
    if (this.fase !== 'vestibulo') return 'Ya hay una partida en marcha';
    const def = MODOS[this.modo];
    // los bots solo juegan a los modos que saben
    let participantes = this.jugadores.filter((j) => !j.bot || def.info.bots);
    const n = participantes.filter((j) => j.conectado).length;
    if (n < def.info.minJugadores) return `Este modo necesita al menos ${def.info.minJugadores} jugadores${def.info.bots ? ' (puedes añadir bots)' : ''}`;
    if (this.equipoDeBots() && !participantes.some((j) => j.bot)) return 'Añade algún bot: pulsa «+ Bot» arriba, en JUGADORES';
    if (this.modo === 'futbol' && this.ajustes.campeonato) {
      // Campeonato: si no hay uno en marcha, se crea con los conectados
      if (!this.campeonato) {
        if (this.humanos().length < 2) return 'El campeonato necesita al menos 2 jugadores (sin contar bots)';
        this.campeonato = new Campeonato(this.humanos());
      }
      const p = this.campeonato.partidoActual();
      if (!p) { this.campeonato = null; return 'El campeonato ya ha terminado'; }
      // los equipos los decide el calendario
      for (const j of this.jugadores) j.equipo = p.rojo.includes(j.id) ? 'rojo' : p.azul.includes(j.id) ? 'azul' : j.equipo;
      participantes = this.jugadores.filter((j) => j.conectado && (p.rojo.includes(j.id) || p.azul.includes(j.id)));
    } else {
      this.campeonato = null;
    }
    if (this.torneo) { const l = new Map(this.torneo.juegan().map((q) => [q.id, q.lado])); participantes = this.jugadores.filter((j) => l.has(j.id) && j.conectado); const eq = this.equiposDelModo(); for (const j of participantes) if (l.get(j.id) !== null && eq[l.get(j.id)]) j.equipo = eq[l.get(j.id)].id; this.ladosTorneo = l; if (participantes.length < 2) return 'No quedan jugadores para seguir el torneo'; }
    this.juego = new def.Juego({ ...this.ajustes, nivelBots: this.nivelBots }, participantes.map((j) => this.datosJuego(j)));
    this.cerebros = crearCerebros(this.modo, this.juego, participantes.filter((j) => j.bot).map((j) => j.id), { nivel: this.nivelBots, personas: new Map(participantes.filter((j) => j.bot).map((j) => [j.id, j.persona])), botones: def.info.botones, emote: (id, em) => this.io.to(this.codigo).emit('emote', { de: id, id: em }) });
    this.retos = this.conRetos && participantes.length > 1 ? new Retos(this, participantes, def.info) : null; this.viendoTuto.clear();
    this.fase = 'partida';
    this.pausa = false;
    this.resultados = null;
    for (const j of this.jugadores) { j.voto = null; j.listo = false; } // peticiones y "listos" se borran al empezar
    this.cancelarCuenta();
    this.campeonNoche = null;
    this.participantes = participantes.map((j) => j.id);
    this.io.to(this.codigo).emit('inicio', { ...this.juego.datosIniciales(), participantes: this.participantes });
    for (const j of participantes) this.retos?.mandar(j);

    // Bucle con "paso fijo": aunque setInterval se retrase un poco,
    // la física siempre avanza en trozos exactos de 1/60 s.
    let acumulado = 0;
    let ultimo = Date.now();
    let ultimoEnvio = 0;
    this.bucle = setInterval(() => {
      const ahora = Date.now();
      acumulado += Math.min(ahora - ultimo, 250);
      ultimo = ahora;
      while (acumulado >= PASO_MS) {
        if (!this.pausa && !this.viendoTuto.size) { if (this.cerebros) this.cerebros.actualizar(PASO_MS / 1000); this.juego.actualizar(PASO_MS / 1000); this.retos?.paso(PASO_MS / 1000); }
        acumulado -= PASO_MS;
      }
      // nadie puede tener a los demás esperando más de la cuenta
      if (this.viendoTuto.size) { let q = false; for (const [id, fin] of this.viendoTuto) if (ahora > fin) { this.viendoTuto.delete(id); q = true; } if (q) this.enviarSala(); }
      if (ahora - ultimoEnvio >= ENVIO_MS - 5) { // -5: margen porque setInterval no es exacto
        ultimoEnvio = ahora;
        this.enviarEstado();
      }
      const efectos = this.juego.sacarEventos();
      if (efectos.length) this.io.to(this.codigo).emit('fx', { t: ahora, l: efectos });
      if (this.juego.terminado()) this.terminar();
    }, PASO_MS);
    return null;
  }

  // La "foto" de la partida, comprimida (ver empaquetar.js). Las completas no se pueden perder;
  // las demás son "volatile": si un móvil va atascado se las salta en vez de acumularlas.
  enviarEstado() {
    // lo que solo puede saber uno (quién es el topo): va a su móvil y a ninguno más
    if (this.juego.secretos) { const n = Date.now(); if (n - (this.tSecreto || 0) > 900 || this.juego.secretoNuevo) { this.tSecreto = n; this.juego.secretoNuevo = false; const S = this.juego.secretos(); for (const j of this.jugadores) if (j.socketId && S[j.id]) this.io.to(j.socketId).emit('secreto', S[j.id]); } }
    const foto = this.juego.estado();
    const salas = this.io.sockets.adapter.rooms, todos = salas.get(this.codigo), nuevos = salas.get(this.codigo + '*');
    if (nuevos) {
      const { esCompleta, paquete } = this.empaquetador.empaquetar(foto);
      const a = this.io.to(this.codigo + '*');
      (esCompleta ? a : a.volatile).emit('e', paquete);
    }
    if (todos && todos.size > (nuevos ? nuevos.size : 0)) this.io.to(this.codigo).except(this.codigo + '*').volatile.emit('estado', foto);
  }

  terminar() {
    if (this.fase !== 'partida') return;
    clearInterval(this.bucle);
    this.bucle = null;
    this.resultados = this.juego.resultados();
    if (this.campeonato) this.campeonato.registrar(this.resultados);
    if (this.retos) this.resultados.retos = this.retos.cerrar(this.resultados.ranking); this.retos = null; this.viendoTuto.clear();
    { const bots = this.jugadores.filter((j) => j.bot && (this.participantes || []).includes(j.id)); if (bots.length) { const j = azar(bots), rk = this.resultados.ranking || []; this.hablaBot(j, azar(rk.length > 1 && rk[0].includes(j.id) ? j.persona.gana : j.persona.pierde)); } }
    this.apuntarNoche(this.resultados, this.participantes || []);
    // Récord de la sala
    if (typeof this.resultados.puntuacion === 'number') {
      const antes = this.records[this.modo] || 0;
      this.resultados.nuevoRecord = this.resultados.puntuacion > antes;
      this.records[this.modo] = Math.max(antes, this.resultados.puntuacion);
      this.resultados.record = this.records[this.modo];
    }
    this.juego.destruir();
    this.juego = null; this.cerebros = null;
    this.fase = 'resultados';
    this.pausa = false;
    if (this.fiesta) this.fiestaTrasPartida();
    if (this.torneo) this.torneoTrasPartida();
    this.enviarSala();
  }

  // ============================================================
  //  MODO FIESTA: 5 juegos cortos seguidos, al azar, y un campeón
  // ============================================================
  empezarFiesta(n = 5) {
    if (this.fase !== 'vestibulo') return 'Ya hay una partida en marcha';
    if (this.humanos().length < 1) return 'No hay nadie';
    const modos = sortearFiesta(this.humanos().length, this.jugadores.filter((j) => j.bot).length, n);
    if (modos.length < 2) return 'Hacen falta más jugadores para el Modo fiesta: añade bots';
    this.fiesta = { modos, i: 0, fase: 'presenta', puntos: {}, modoAntes: this.modo, ajustesAntes: this.ajustes, tSig: 0, timer: null };
    this.quitarListos(); this.fiestaPreparar(); this.fiestaCuenta(9000); return null;
  }
  // deja la sala lista para el juego que toca (equipos mezclados cada vez)
  fiestaPreparar() { const f = this.fiesta; this.modo = f.modos[f.i]; this.ajustes = { ...valoresPorDefecto(MODOS[this.modo].info), ...ajustesFiesta(this.modo, this.jugadores.length) }; for (const j of this.jugadores) j.equipo = null; this.revisarEquipos(); }
  fiestaCuenta(ms) { const f = this.fiesta; clearTimeout(f.timer); f.tSig = Date.now() + ms; f.timer = setTimeout(() => { if (this.fiesta === f) { this.fiestaJugar(); this.enviarSala(); } }, ms); }
  fiestaJugar() {
    const f = this.fiesta; if (!f || this.fase === 'partida') return 'Todavía no'; clearTimeout(f.timer);
    if (f.fase === 'fin') return 'La fiesta ya ha terminado';
    if (f.fase === 'entre') { f.i++; this.fiestaPreparar(); }
    this.fase = 'vestibulo'; f.fase = 'juego'; const error = this.empezar();
    // si ese juego no se puede jugar (se ha ido gente), se pasa al siguiente
    if (error) { if (f.i < f.modos.length - 1) { f.fase = 'entre'; return this.fiestaJugar(); } this.fiestaFin(); }
    return null;
  }
  fiestaTrasPartida() {
    const f = this.fiesta, r = this.resultados, g = r.puntosNoche || {}, rk = r.ranking && r.ranking.length > 1 ? r.ranking : [];
    for (const j of this.jugadores) { const p = f.puntos[j.id] || (f.puntos[j.id] = { puntos: 0, victorias: 0, ult: 0 }); p.ult = g[j.id] || 0; p.puntos += p.ult; if (rk[0] && rk[0].includes(j.id)) p.victorias++; }
    if (f.i >= f.modos.length - 1) { f.fase = 'entre'; clearTimeout(f.timer); f.tSig = Date.now() + 9000; f.timer = setTimeout(() => { if (this.fiesta === f && this.fase !== 'partida') { this.fiestaFin(); this.enviarSala(); } }, 9000); }
    else { f.fase = 'entre'; this.fiestaCuenta(14000); }
  }
  fiestaFin() { const f = this.fiesta; if (!f) return; clearTimeout(f.timer); f.fase = 'fin'; if (this.fase === 'vestibulo') { this.fase = 'resultados'; this.resultados = this.resultados || { titulo: '', premios: [] }; } }
  fiestaParar() { const f = this.fiesta; if (!f) return; clearTimeout(f.timer); this.fiesta = null; if (MODOS[f.modoAntes]) { this.modo = f.modoAntes; this.ajustes = f.ajustesAntes; this.revisarEquipos(); } }
  fiestaPublica() {
    const f = this.fiesta; if (!f) return null;
    return { modos: f.modos, i: f.i, fase: f.fase, falta: f.tSig && f.fase !== 'juego' && f.fase !== 'fin' ? Math.max(0, f.tSig - Date.now()) : null, ultimo: f.i >= f.modos.length - 1,
      tabla: this.jugadores.filter((j) => f.puntos[j.id]).map((j) => ({ id: j.id, nombre: j.nombre, ...f.puntos[j.id] })).sort((a, b) => b.puntos - a.puntos || b.victorias - a.victorias) };
  }

  // ============================================================
  //  TORNEO: eliminatorias con el modo elegido, hasta que quede uno
  // ============================================================
  empezarTorneo() {
    if (this.fase !== 'vestibulo' || this.fiesta) return 'Ya hay una partida en marcha';
    if (!sePuede(this.modo)) return 'Con este modo no se puede hacer torneo: elige otro';
    const info = MODOS[this.modo].info, ids = this.jugadores.filter((j) => j.conectado && (!j.bot || info.bots)).map((j) => j.id);
    if (ids.length < 3) return `Hacen falta al menos 3 jugadores${info.bots ? ' (puedes añadir bots)' : ''}`;
    if (this.modo === 'royale') this.ajustes.equipos = 0; if (this.modo === 'futbol') this.ajustes.campeonato = false;
    if (info.fiesta) { const c = ajustesFiesta(this.modo, ids.length); for (const [k, v] of Object.entries(c)) if (k !== 'submodo' && k !== 'mapa' && k !== 'circuito') this.ajustes[k] = v; }      // partidas cortas
    this.torneo = new Torneo(this.modo, ids, (info.tipo || (this.equiposDelModo().length ? 'equipos' : 'individual')) === 'equipos');
    this.quitarListos(); this.torneoCuenta(9000); return null;
  }
  torneoCuenta(ms) { const t = this.torneo; clearTimeout(t.timer); t.tSig = Date.now() + ms; t.timer = setTimeout(() => { if (this.torneo === t) { this.torneoJugar(); this.enviarSala(); } }, ms); }
  torneoJugar() {
    const t = this.torneo; if (!t || this.fase === 'partida' || t.fase === 'fin') return 'Todavía no'; clearTimeout(t.timer);
    for (const j of this.jugadores) if (!j.conectado) t.quitar(j.id);
    this.fase = 'vestibulo'; t.fase = 'juego'; const error = this.empezar(); if (error) { this.io.to(this.codigo).emit('aviso', error); this.torneoParar(); return error; } return null;
  }
  torneoTrasPartida() { const t = this.torneo; if (t.fase !== 'juego') return; t.apuntar(this.resultados.ranking, this.ladosTorneo); if (t.campeon) { t.fase = 'fin'; for (const id of t.campeon) { const n = this.noche[id]; if (n) n.puntos += 5; } } else { t.fase = 'entre'; this.torneoCuenta(16000); } }
  torneoParar() { const t = this.torneo; if (!t) return; clearTimeout(t.timer); this.torneo = null; }

  volverAlVestibulo() {
    this.torneoParar();
    const f = this.fiesta; this.fiesta = null; if (f) clearTimeout(f.timer);
    if (this.fase === 'partida') this.terminar();
    if (f) { this.fiesta = f; this.fiestaParar(); }
    this.fase = 'vestibulo';
    this.resultados = null;
    this.campeonato = null;   // volver al vestíbulo abandona el campeonato
    this.quitarListos();
    this.enviarSala();
  }

  // Campeonato: pasar al siguiente partido directamente desde los resultados
  siguientePartido() {
    if (this.fase !== 'resultados' || !this.campeonato || this.campeonato.terminado()) return 'No hay siguiente partido';
    this.fase = 'vestibulo';
    return this.empezar();
  }

  destruir() {
    clearInterval(this.bucle);
    this.cancelarCuenta();
    if (this.fiesta) clearTimeout(this.fiesta.timer); if (this.torneo) clearTimeout(this.torneo.timer);
    if (this.juego) this.juego.destruir();
    for (const j of this.jugadores) clearTimeout(j.timerBorrar);
    clearTimeout(this.timerBorrarSala);
  }
}

// El catálogo con los mapas de cada modo (el ajuste "mapa" o "circuito", si lo tiene)
const CLAVES_MAPA = ['mapa', 'circuito'];
const CATALOGO_PUBLICO = CATALOGO.map((c) => {
  const aj = MODOS[c.id] && MODOS[c.id].info.ajustes.find((a) => CLAVES_MAPA.includes(a.clave));
  const info = MODOS[c.id] && MODOS[c.id].info, tipo = info ? info.tipo || (info.equipos(valoresPorDefecto(info)).length ? 'equipos' : 'individual') : null;
  return { ...c, tipo, mapas: aj ? { clave: aj.clave, opciones: aj.opciones } : null };
});

function valoresPorDefecto(info) {
  const r = {};
  for (const a of info.ajustes) r[a.clave] = a.defecto;
  return r;
}

function valorValido(def, valor) {
  if (def.tipo === 'interruptor') return typeof valor === 'boolean';
  if (def.tipo === 'opciones') return def.opciones.some((o) => o.v === valor);
  return false;
}

// ------------------------------------------------------------
//  El gestor: recibe los mensajes de los móviles
// ------------------------------------------------------------
class GestorSalas {
  constructor(io) {
    this.io = io;
    this.salas = new Map();
  }

  codigoNuevo() {
    let c;
    do {
      c = '';
      for (let i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
    } while (this.salas.has(c));
    return c;
  }

  borrarSala(codigo) {
    const s = this.salas.get(codigo);
    if (!s) return;
    s.destruir();
    this.salas.delete(codigo);
    console.log(`Sala ${codigo} borrada`);
  }

  salaDe(socket) { return this.salas.get(socket.data.salaCodigo); }

  salirDeSalaActual(socket, quitar) {
    const s = this.salaDe(socket);
    if (!s) return;
    const j = s.jugador(socket.data.jugadorId);
    socket.leave(s.codigo); socket.leave(s.codigo + '*');
    socket.data.salaCodigo = null;
    if (j) {
      if (quitar) s.quitarJugador(j.id); else s.desconectar(j, socket.id);
    }
    if (this.salas.has(s.codigo)) s.enviarSala();
  }

  nuevaConexion(socket) {
    // Atajo: ejecuta "fn" solo si quien manda el mensaje es el admin de su sala
    const comoAdmin = (fn) => (datos, ack) => {
      const s = this.salaDe(socket);
      if (!s || s.adminId !== socket.data.jugadorId) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Solo el admin puede hacer eso' });
        return;
      }
      const error = fn(s, datos || {});
      if (typeof ack === 'function') ack(error ? { ok: false, error } : { ok: true });
      s.enviarSala();
    };
    const responder = (ack, r) => { if (typeof ack === 'function') ack(r); };

    // ---- crear sala ----
    socket.on('crearSala', (datos, ack) => {
      const nombre = limpiarNombre(datos && datos.nombre);
      if (!nombre) return responder(ack, { ok: false, error: 'Escribe un nombre' });
      this.salirDeSalaActual(socket, true);
      const codigo = this.codigoNuevo();
      const sala = new Sala(this, codigo);
      this.salas.set(codigo, sala);
      const j = sala.anadirJugador(nombre, socket);
      console.log(`Sala ${codigo} creada por ${nombre}`);
      responder(ack, { ok: true, codigo, id: j.id, ficha: j.ficha });
      sala.enviarSala();
    });

    // ---- unirse (o reconectarse) ----
    socket.on('unirse', (datos, ack) => {
      datos = datos || {};
      const nombre = limpiarNombre(datos.nombre);
      const codigo = String(datos.codigo || '').toUpperCase().trim();
      if (!nombre) return responder(ack, { ok: false, error: 'Escribe un nombre' });
      const sala = this.salas.get(codigo);
      if (!sala) return responder(ack, { ok: false, error: 'No existe ninguna sala con ese código' });

      if (socket.data.salaCodigo && socket.data.salaCodigo !== codigo) this.salirDeSalaActual(socket, false);

      let j = sala.jugadores.find((x) => mismoNombre(x.nombre, nombre));
      if (j) {
        // Ya existe alguien con ese nombre: ¿es él mismo volviendo?
        const esElMismo = datos.ficha && datos.ficha === j.ficha;
        if (j.conectado && !esElMismo) {
          return responder(ack, { ok: false, error: 'Ese nombre ya está en uso en la sala' });
        }
        sala.conectar(j, socket);  // recupera su sitio (color, equipo, accesorios...)
      } else {
        // sala llena de bots: el último bot deja su sitio
        if (sala.jugadores.length >= MAX_JUGADORES) { const b = [...sala.jugadores].reverse().find((x) => x.bot); if (b) sala.quitarJugador(b.id); }
        if (sala.jugadores.length >= MAX_JUGADORES) {
          return responder(ack, { ok: false, error: 'La sala está llena (10 jugadores)' });
        }
        j = sala.anadirJugador(nombre, socket);
      }
      responder(ack, { ok: true, codigo, id: j.id, ficha: j.ficha });
      sala.enviarSala();
    });

    // ---- salir voluntariamente ----
    socket.on('salir', () => this.salirDeSalaActual(socket, true));

    // ---- elegir equipo (en los modos que lo permiten: cada uno el suyo) ----
    socket.on('miEquipo', (datos) => {
      const s = this.salaDe(socket), j = s && datos && s.jugador(socket.data.jugadorId);
      if (!j || s.fase !== 'vestibulo' || s.equipoDeBots() || !MODOS[s.modo].info.eligenEquipo || !s.equiposDelModo().some((e) => e.id === datos.equipo)) return;
      j.equipo = datos.equipo; s.enviarSala();
    });

    // ---- accesorios (cada jugador los suyos) ----
    socket.on('accesorio', (datos) => {
      const s = this.salaDe(socket);
      if (!s || !datos) return;
      const j = s.jugador(socket.data.jugadorId);
      if (!j) return;
      if (datos.tipo === 'sombrero' && SOMBREROS.includes(datos.valor)) j.sombrero = datos.valor;
      if (datos.tipo === 'cara' && CARAS.includes(datos.valor)) j.cara = datos.valor;
      s.enviarSala();
    });

    // ---- ¿quién eres de la pandilla? (para ponerte tu cara) ----
    socket.on('quien', (datos) => {
      const s = this.salaDe(socket);
      if (!s || !datos) return;
      const j = s.jugador(socket.data.jugadorId);
      if (!j) return;
      j.quien = PANDILLA.includes(datos.valor) ? datos.valor : null;
      j.conCara = !!j.quien;
      s.enviarSala();
    });

    // ---- poner o quitar tu cara real en el muñeco ----
    socket.on('caraReal', (datos) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j || !datos) return;
      j.conCara = !!datos.valor && !!j.quien;
      s.enviarSala();
    });

    // ---- traje para Captura la bandera ----
    socket.on('traje', (datos) => {
      const s = this.salaDe(socket);
      if (!s || !datos) return;
      const j = s.jugador(socket.data.jugadorId);
      if (!j) return;
      j.traje = TRAJES.includes(datos.valor) ? datos.valor : null;
      s.enviarSala();
    });

    // ---- baile del vestíbulo (null = parar) ----
    socket.on('baile', (datos) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j || !datos) return;
      j.baile = BAILES.includes(datos.valor) ? datos.valor : null;
      s.enviarSala();
      // dura unos 10 segundos y se para solo
      clearTimeout(j.finBaile);
      if (j.baile) j.finBaile = setTimeout(() => { j.baile = null; if (s.fase === 'vestibulo') s.enviarSala(); }, DURA_BAILE[j.baile] || 10000);
    });

    // ---- color del jugador (de los que no lleva nadie) ----
    socket.on('color', (datos) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j || !datos || !COLORES.includes(datos.valor)) return;
      if (s.jugadores.some((x) => x !== j && x.color === datos.valor)) return;
      j.color = datos.valor;
      s.enviarSala();
    });

    // ---- "¡TODO LISTO!" ----
    socket.on('listo', (datos) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j || s.fase !== 'vestibulo') return;
      j.listo = !!(datos && datos.listo);
      s.revisarListos();
      s.enviarSala();
    });

    // ---- elegir los 4 emotes favoritos ----
    socket.on('emotes', (lista) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j || !Array.isArray(lista)) return;
      const buenos = [...new Set(lista.filter((x) => EMOTES.includes(x)))].slice(0, 4);
      if (buenos.length !== 4) return;
      j.emotes = buenos;
      s.enviarSala();
    });

    // ---- hacer un emote (en cualquier momento; como mucho 1 cada 1,5 s) ----
    socket.on('emote', (id) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j || !EMOTES.includes(id)) return;
      const ahora = Date.now();
      if (ahora - j.tEmote < 1500) return;
      j.tEmote = ahora;
      s.retos?.emote(j.id, id);
      this.io.to(s.codigo).emit('emote', { de: j.id, id });
    });

    // ---- chat de la sala ----
    socket.on('chat', (texto, ack) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j || typeof texto !== 'string') return responder(ack, { ok: false });
      const limpio = texto.replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!limpio) return responder(ack, { ok: false });
      const ahora = Date.now();
      if (ahora - j.tChat < 1000) return responder(ack, { ok: false, error: 'Más despacio 🙂' });
      j.tChat = ahora;
      const m = { id: ahora + Math.random(), de: j.id, nombre: j.nombre, color: j.color, texto: limpio, t: ahora };
      s.chat.push(m);
      if (s.chat.length > MAX_CHAT) s.chat.shift();
      this.io.to(s.codigo).emit('chat', m);
      responder(ack, { ok: true });
    });

    // ---- elegir personaje (en los modos que tienen personajes, como el fútbol) ----
    socket.on('personaje', (datos) => {
      const s = this.salaDe(socket);
      if (!s || !datos) return;
      const j = s.jugador(socket.data.jugadorId);
      const lista = MODOS[s.modo].info.personajes || [];
      if (!j || !(datos.id === null || lista.some((p) => p.id === datos.id))) return;
      j.persModo = { ...j.persModo, [s.modo]: datos.id };   // cada juego recuerda el tuyo
      s.enviarSala();
    });

    // ---- ofrecerse de portero ----
    socket.on('portero', (datos) => {
      const s = this.salaDe(socket);
      const j = s && s.jugador(socket.data.jugadorId);
      if (!j) return;
      j.portero = !!(datos && datos.quiere);
      s.enviarSala();
    });

    // ---- acciones especiales durante la partida (p. ej. elegir lado en un penalti) ----
    socket.on('accion', (datos) => {
      const s = this.salaDe(socket);
      if (!s || !s.juego || !datos || typeof s.juego.accion !== 'function') return;
      if (s.viendoTuto.size || (s.torneo && !s.juego.jugadores?.has?.(socket.data.jugadorId))) return;
      s.juego.accion(socket.data.jugadorId, datos);
    });

    // ---- pedir un modo de juego (cualquiera puede) ----
    socket.on('votar', (datos) => {
      const s = this.salaDe(socket);
      if (!s || !datos || s.fase === 'partida') return;
      const j = s.jugador(socket.data.jugadorId);
      const cat = CATALOGO.find((m) => m.id === datos.modo);
      if (!j || !cat || !cat.disponible) return;
      j.voto = j.voto === cat.id ? null : cat.id;   // pulsar otra vez = quitar la petición
      if (j.voto) {
        const admin = s.jugador(s.adminId);
        if (admin && admin.socketId && admin.id !== j.id) {
          this.io.to(admin.socketId).emit('peticion', { nombre: j.nombre, modo: cat.nombre });
        }
      }
      s.enviarSala();
    });

    // ---- mandos durante la partida ----
    socket.on('entrada', (e) => {
      const s = this.salaDe(socket);
      if (!s || !s.juego || !e) return;
      const num = (v) => (typeof v === 'number' && isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
      const b = e.b || {};
      const ent = {
        x: num(e.x), y: num(e.y),
        a: !!b.a, b: !!b.b, c: !!b.c, d: !!b.d, e: !!b.e, f: !!b.f,
        // modos en 3D: hacia dónde mira (ángulos en radianes)
        r: typeof e.r === 'number' && isFinite(e.r) ? e.r : 0,
        p: typeof e.p === 'number' && isFinite(e.p) ? Math.max(-1.3, Math.min(1.3, e.p)) : 0,
        // el instante que se ve en su pantalla (para comprobar bien los disparos aunque haya retraso)
        tv: typeof e.tv === 'number' && isFinite(e.tv) ? e.tv : 0,
      };
      if (s.viendoTuto.size) return;
      if (s.torneo && !s.juego.jugadores?.has?.(socket.data.jugadorId)) return;      // un eliminado solo mira
      s.retos?.entrada(socket.data.jugadorId, ent); s.juego.entrada(socket.data.jugadorId, ent);
    });

    // ---- medir la latencia (ping) ----
    socket.on('latencia', (t, ack) => responder(ack, t));

    // ---- acciones del admin ----
    socket.on('admin:expulsar', comoAdmin((s, d) => {
      const j = s.jugador(d.id);
      if (!j || j.id === s.adminId) return 'No se puede';
      const sock = j.socketId && this.io.sockets.sockets.get(j.socketId);
      if (sock) { sock.emit('expulsado'); sock.leave(s.codigo); sock.leave(s.codigo + '*'); sock.data.salaCodigo = null; }
      s.quitarJugador(j.id);
    }));

    socket.on('admin:modo', comoAdmin((s, d) => {
      if (s.fase !== 'vestibulo' || s.fiesta || s.torneo) return 'Solo en el vestíbulo';
      const cat = CATALOGO.find((m) => m.id === d.modo);
      if (!cat || !cat.disponible || !MODOS[d.modo]) return 'Ese modo todavía no está hecho';
      const cambia = s.modo !== d.modo;
      s.modo = d.modo;
      s.ajustes = valoresPorDefecto(MODOS[d.modo].info);
      s.revisarEquipos();
      if (cambia) s.quitarListos();   // otro juego: que cada uno vuelva a confirmar
      for (const j of s.jugadores) if (j.voto === d.modo) j.voto = null;   // ya está elegido: petición cumplida
    }));

    socket.on('admin:ajuste', comoAdmin((s, d) => {
      if (s.fase !== 'vestibulo') return 'Solo en el vestíbulo';
      const def = MODOS[s.modo].info.ajustes.find((a) => a.clave === d.clave);
      if (!def || !valorValido(def, d.valor)) return 'Ajuste no válido';
      s.ajustes[d.clave] = d.valor;
      s.revisarEquipos(); // por si cambia el número de equipos
    }));

    socket.on('admin:equipo', comoAdmin((s, d) => {
      const j = s.jugador(d.id);
      if (!j || !s.equiposDelModo().some((e) => e.id === d.equipo)) return 'Equipo no válido';
      const db = s.equipoDeBots(); if (db && (d.equipo === db) !== !!j.bot) return 'En este modo, los bots van todos juntos contra vosotros';
      const cup = MODOS[s.modo].info.cupos;
      if (cup && j.equipo !== d.equipo && s.jugadores.filter((x) => x.equipo === j.equipo).length < 2) return 'Tiene que quedar al menos uno en cada grupo';
      j.equipo = d.equipo;
    }));

    socket.on('admin:caras', comoAdmin((s, d) => { s.carasPandilla = !!d.activo; for (const j of s.jugadores) j.conCara = s.carasPandilla && !!j.quien; }));
    socket.on('admin:aleatorio', comoAdmin((s) => { s.equiposAleatorios(); }));
    socket.on('admin:empezar', comoAdmin((s) => (s.fiesta ? s.fiestaJugar() : s.torneo ? s.torneoJugar() : s.empezar())));
    socket.on('admin:bot', comoAdmin((s) => s.anadirBot()));
    socket.on('admin:fiesta', comoAdmin((s, d) => { if (d.accion === 'empezar') return s.empezarFiesta(d.n === 3 ? 3 : d.n === 7 ? 7 : 5); if (d.accion === 'ya') return s.fiestaJugar(); if (d.accion === 'parar') { s.volverAlVestibulo(); } return null; }));
    socket.on('admin:nivel', comoAdmin((s, d) => { if (!NIVELES[d.nivel]) return 'Nivel no válido'; s.nivelBots = d.nivel; return null; }));
    socket.on('admin:retos', comoAdmin((s, d) => { s.conRetos = !!d.activo; }));
    socket.on('admin:torneo', comoAdmin((s, d) => { if (d.accion === 'empezar') return s.empezarTorneo(); if (d.accion === 'ya') return s.torneoJugar(); if (d.accion === 'parar') s.volverAlVestibulo(); return null; }));
    // el tutorial de la primera vez: la partida espera un poco a quien lo está viendo
    socket.on('tuto', (d) => { const s = this.salaDe(socket), id = socket.data.jugadorId; if (!s || !s.juego || !d) return; const antes = s.viendoTuto.size; if (d.viendo) { if (!s.tutoHecho) s.tutoHecho = new Set(); const k = `${s.modo}|${id}`; if (s.tutoHecho.has(k)) return; s.tutoHecho.add(k); s.viendoTuto.set(id, Date.now() + 23000); } else s.viendoTuto.delete(id); if (antes !== s.viendoTuto.size) s.enviarSala(); });
    socket.on('admin:pausa', comoAdmin((s, d) => { if (s.fase === 'partida') s.pausa = !!d.pausa; }));
    socket.on('admin:terminar', comoAdmin((s) => { s.terminar(); }));
    socket.on('admin:vestibulo', comoAdmin((s) => { s.volverAlVestibulo(); }));
    socket.on('admin:siguiente', comoAdmin((s) => s.siguientePartido()));
    socket.on('admin:cerrarNoche', comoAdmin((s) => s.cerrarNoche()));
    socket.on('admin:nuevaNoche', comoAdmin((s) => { s.nuevaNoche(); }));
    socket.on('admin:seguirNoche', comoAdmin((s) => { s.campeonNoche = null; }));

    // ---- se cae la conexión ----
    socket.on('disconnect', () => {
      const s = this.salaDe(socket);
      if (!s) return;
      const j = s.jugador(socket.data.jugadorId);
      if (j) s.desconectar(j, socket.id);
      if (this.salas.has(s.codigo)) s.enviarSala();
    });
  }
}

module.exports = { GestorSalas };
