// ============================================================
//  infoModos.js — Explicación de cada modo + dibujo animado
// ------------------------------------------------------------
//  Lo que se ve en el vestíbulo al tocar un modo de juego.
//  Las "imágenes" también están dibujadas con código (Canvas),
//  usando el mismo personaje del juego.
// ============================================================

import { AnimPersonaje, dibujarPersonaje as dibujarPlano, estrella } from './personaje.js';
import { figura } from './munecos.js';
import { dibujarTitere } from './titere.js';

// Los mismos muñecos 3D del juego (y si el móvil no puede con el 3D, los dibujados)
const dibujarPersonaje = (ctx, d) => { if (!figura(ctx, d)) dibujarPlano(ctx, d); };

const LINEA = '#1b1b2f';

export const INFO_MODOS = {
  pruebas: {
    resumen: 'Un parque lleno de trastos para probar los mandos y hacer el tonto.',
    puntos: [
      'Joystick para moverte, botón SALTAR y botón EMPUJÓN.',
      'Empuja a alguien con fuerza y saldrá volando, mareado y viendo estrellitas.',
      'Hielo que resbala, barro que frena, flechas que te lanzan, trampolines, setas que rebotan y portales.',
      'Al final hay premios: el abusón, el canguro, pies de oro…',
    ],
  },
  futbol: {
    resumen: 'Cada uno lleva a su futbolista. De 1 contra 1 hasta 5 contra 5, con superpoderes.',
    puntos: [
      'Antes de empezar, presentación de los equipos: las caras de unos, las de los otros y cara a cara (se puede quitar en los ajustes).',
      'Elige personaje: Rayo, Muro, Imán, Cañón, Fantasma o Hielo. Cada uno tiene su poder.',
      'Mantén pulsado CHUTAR para cargar el disparo.',
      'Cajas sorpresa: balón gigante, portería enorme, controles al revés, dos balones…',
      'SEGADA cada 45 s: si defiendes y el balón está en tu campo, ¡cámara lenta, crac, médicos y penalti!',
      'PUNCH cada 45 s: a quien tengas al lado lo mandas volando y se queda KO 5 segundos.',
      'SALTAR para esquivar segadas, punches y balones.',
      'Penalti: el que tira elige arriba, medio o abajo, y el portero a dónde se tira.',
      'De 2 contra 2 en adelante, cada equipo tiene portero con guantes: atrapa el balón en su área, pero no puede pasar del medio campo.',
      'Mapas con obstáculos, rebotadores, hielo, barro, aceleradores y portales. Y tres campos nuevos: la PLAYA, la AZOTEA (el viento se lleva el balón) y el BARCO, que se inclina con las olas.',
      'TIEMPO LOCO (se puede quitar): viento, lluvia que hace resbalar, niebla, nieve y tormenta con rayos.',
      '3 minutos de partido y gol de oro si hay empate.',
    ],
  },
  nave: {
    resumen: 'Uno es el VILLANO y lanza meteoritos y sabotajes. Los demás manejáis UNA nave, cada uno con una pantalla distinta. ¡Hay que gritar!',
    puntos: [
      'Villano: mueve la mirilla, elige carta y lánzala (meteoritos, cazas, EMP, niebla, hackeo, jefe…).',
      'Piloto: mueve la nave… pero no ve los peligros.',
      'Radar: lo ve todo, pero tiene que mantener la sintonía y contestar preguntas o se apaga.',
      'Artillero: dispara, y para recargar pulsa los símbolos en orden.',
      'Escudos: protege el lado del golpe y carga energía al ritmo del anillo.',
      'Ingeniero: energía, averías y que no explote el reactor.',
      'Entre oleada y oleada votáis una MEJORA para la nave: cañones dobles, blindaje, torreta automática… (y el villano elige la suya).',
      'Cuatro JEFES FINALES: la Nodriza, el Ojo (esquivad su rayo y disparadle cuando lo abre), la Fortaleza (colad los tiros entre los escudos) y el Gusano estelar. La última oleada siempre acaba con uno.',
      'En cada ronda rotan TODOS los puestos. Al final: mejor villano, mejor piloto…',
    ],
  },
  marioneta: {
    resumen: 'Cada equipo mueve UN títere de madera: uno lleva un brazo, otro una pierna… ¡y hay que ponerse de acuerdo!',
    puntos: [
      'Para andar, las piernas tienen que turnarse: si la misma pierna da dos pasos seguidos, ¡de morros al suelo!',
      'Los brazos agarran cosas: llaves, palancas, peldaños, una bandeja con un vaso…',
      'Misiones obligatorias antes de la meta: puerta con llave, palanca con DOS manos, campana (¡saltad!), escalera…',
      'Todos los equipos corren a la vez; los demás se ven como fantasmas.',
      '3 circuitos: el patio, la cocina y el castillo. Opción de cambiar de extremidad cada 30 o 60 s.',
    ],
  },
  sumo: {
    resumen: 'En 3D (te ves por detrás): sois luchadores de sumo en una plataforma sobre el mar, un volcán, las nubes o el hielo. Empuja a los demás fuera: ¡el último en pie gana la ronda!',
    puntos: [
      'Elige entre 5 luchadores: Tonelada (culetazo con onda expansiva), Avispa (ráfaga de puñetazos que aturde), Roca (nadie la mueve y rebota las embestidas), Tifón (gira como una peonza) y Zarpas (te atrapa y te lanza).',
      'Todos corren y empujan igual: cada uno tiene su cuerpo y su habilidad, que tarda entre 8 y 13 segundos en recargarse.',
      'Se distinguen por el color de cada uno: el mawashi, la cinta, las muñequeras y el aro del suelo.',
      'Joystick para moverte; arrastra el dedo por la derecha para girar la cámara. El color de cada taparrabos es el que eligió cada uno en el vestíbulo.',
      'Mantén pulsado EMPUJAR para cargar y suéltalo para embestir: cuanto más cargas, más lejos los mandas.',
      'SALTAR para esquivar embestidas, plátanos y bolas.',
      'Cada ronda, una plataforma distinta: redonda, cuadrada que gira, donut, con agujeros que se mueven o que se rompe a trozos.',
      'Cajas «?»: plátano, muelle (supersalto con onda al caer), imán, guante gigante y bola de bolos.',
      'Cosas raras: viento, suelo de hielo, balancín (se inclina hacia donde hay más gente), lluvia de pelotas de playa y bola gigante.',
      'Si caes al agua te conviertes en nube y puedes tirar plátanos desde el cielo.',
      'A los 35 s la plataforma empieza a encogerse. Gana quien antes gane 3 rondas (o 2, o 4).',
    ],
  },
  infectado: {
    resumen: 'En 3D (te ves por detrás): un sitio abandonado y a oscuras. Uno empieza siendo ZOMBI: si te toca, te contagia y pasas a su bando.',
    puntos: [
      'Cuatro sitios abandonados: hospital, colegio, mansión encantada y barco fantasma (uno distinto en cada ronda).',
      'Quién empieza de zombi lo elige el admin en el vestíbulo, arrastrando jugadores entre «Zombis» y «Civiles». En las rondas siguientes va rotando.',
      'Joystick para moverte; arrastra el dedo por la derecha para girar la cámara. Los civiles llevan LINTERNA.',
      'El radar redondo enseña a quien tienes cerca: con su cara si está sano, o con un icono de zombi si está infectado.',
      'Los zombis ven en la oscuridad, y cuando un civil hace RUIDO ven sus ondas rojas a través de las paredes.',
      'Correr hace ruido. Si mueves el joystick solo un poco, andas despacio y en silencio.',
      'Botón PUERTA: los humanos abren y cierran puertas. Los zombis las rompen a golpes (botón GOLPE).',
      'Los zombis van un poco más rápido, y aún más cuando quedan pocos civiles.',
      'Caos: apagones, paredes que se mueven, trampillas (toboganes) y teletransportes.',
      'Si queda algún civil al acabar el tiempo, ganan los civiles. Laberinto nuevo en cada ronda.',
    ],
  },
  carrera: {
    resumen: 'Antes de cada carrera, tienda: elige vehículo y compra poderes y trampas. Luego, ¡3 vueltas a tope!',
    puntos: [
      'Todos tenéis el mismo dinero en cada tienda. Máximo 3 objetos (el sofá, 4).',
      'Especiales secretos: hay 14 distintos y cuanta más gente, más salen para elegir. Cada uno pide uno… y SOLO se lo lleva si nadie más lo ha pedido.',
      '11 vehículos: kart, moto, camión, patinete, monociclo, carrito, sofá, inodoro a reacción, cama, pato hinchable y cortacésped.',
      'Objetos: turbo, aceite, imán de monedas, muro, escudo, controles al revés y misil al primero.',
      'Joystick: hacia dónde quieres ir. Los botones son tus objetos.',
      'La pista tiene QUITAMIEDOS a los dos lados. Si te das contra él, pierdes velocidad.',
      '⚠️ ATAJO: un camino estrecho en cada circuito, con algo que se cruza en medio (una bola de demolición, un cangrejo gigante…). En el volcán, además, hay lava a los lados.',
      '🎢 LOOPING: entra por el centro y a toda velocidad, da la vuelta y sales disparado.',
      '👻 FANTASMA: tu mejor vuelta en cada circuito se guarda en tu móvil y corre contra ti.',
      'Circuitos: ciudad (conos), playa (charcos), volcán (lava), nieve (hielo), selva (charcos) y desierto (arena que resbala).',
      'Las monedas vuelven a salir a los 10 segundos. Puntos por puesto (10, 8, 6…) + 1 por cada 5 monedas. Gana quien sume más al final.',
    ],
  },
  bandera: {
    resumen: 'En PRIMERA PERSONA (3D): roba la bandera del otro equipo y llévala a tu base. Aquí nadie dispara por ti: ¡hay que apuntar!',
    puntos: [
      'Joystick a la izquierda para moverte; arrastra el dedo por la derecha para apuntar (también sin soltar DISPARAR). Hay otro botón FUEGO a la izquierda, para disparar mientras apuntas.',
      'APUNTAR pone la mirilla: vas más lento, pero aciertas mucho más. A la cabeza hace más daño. La sensibilidad se cambia en el panel de armas.',
      'Con ordenador: clic en el juego y mueve el ratón; clic izquierdo dispara, derecho mirilla, Espacio salta, R recarga y Q saca la espada.',
      '8 armas: rifle, ARCO (mantén para tensar y suelta; la flecha cae), sniper, escopeta, subfusil, pistolas dobles, ballesta y minigun. Más la ESPADA (de diamante azul o de rubí rojo): 70 de daño, mata por la espalda y, si acabas con alguien, lo parte por la mitad.',
      'CLASES (en el panel de armas): 🎖️ Soldado (granadas), ➕ Médico (cura a los que tiene cerca), 🔧 Ingeniero (torreta que dispara sola) y 🕵️ Espía (se disfraza del otro equipo). La habilidad tiene su propio botón y se recarga sola.',
      'VEHÍCULOS: quad, moto o caballo según el mapa, al lado de cada base. MONTAR para subir: vas el doble de rápido y atropellas a los rivales. Si le quitan la vida, explota.',
      '💣 SALA DE BOMBAS: es la caseta que hay al lado de tu base. Entra, pulsa PROGRAMAR BOMBA y toca el mapa. A los 5 segundos cae y elimina a TODOS los que sigan en el círculo, también a los tuyos. A todos les sale el aviso con la zona en rojo. Hay que esperar entre bomba y bomba.',
      'Puedes subirte a cajas, coches, rocas y murallas. En el castillo, la torre del centro tiene escaleras de mano: mientras subes, te pueden disparar.',
      'Si te eliminan con la bandera, cae al suelo: si la coge un rival la sigue llevando; si la toca uno de su equipo, vuelve a su base (y a los 5 s vuelve sola).',
      'Potenciadores: marcar, velocidad x2, disparo x2, radar, escudo, curación, invisible, munición infinita, minas, pegamento y huellas.',
      '6 mapas: bosque, laberinto, castillo, ciudad en ruinas, base polar y el puerto. Gana quien llegue a 3 capturas (o más a los 5 min).',
    ],
  },
  royale: {
    resumen: 'En PRIMERA PERSONA (3D): empiezas con la espada, buscas cofres por un mapa enorme… ¡y gana el último en pie!',
    puntos: [
      'SURVIVAL: una sola vida y una zona que se va cerrando (fuera, pierdes vida). A KILLS: reapareces y gana quien llegue antes al número de kills. Al morir sueltas todo lo que llevabas.',
      'Todos contra todos, por equipos (2, 3 o 4: toca en el vestíbulo el color que quieras) o un solo equipo contra los bots. Si sois pocos, el admin añade bots en el vestíbulo.',
      'INVENTARIO: la espada siempre va contigo y tienes 4 huecos más. Toca uno para sacarlo; mantenlo pulsado para soltarlo.',
      'COFRES: los marrones llevan cosas normales; los dorados, armas mejores y objetos raros. De vez en cuando cae una caja del cielo con lo mejor.',
      'RAREZAS: gris, azul, morado y dorado. Cuanto más rara es el arma, más daño hace y antes recarga.',
      'CURAS: hierbas (+20), vendas (+45), botiquín (toda la vida) y refresco (+40 de escudo). Mientras te curas estás indefenso: si te mueves mucho o te dan, se corta.',
      'GRANADAS (mantén para lanzar más lejos): explosiva, humo, fuego, hielo y cegadora. TRAMPAS: cepo, mina, trampolín y un cofre bomba que parece de verdad.',
      'RAROS: propulsor para volar, gancho, capa invisible, escudo burbuja, lluvia de meteoritos, varita que convierte en gallina, botas de canguro y dron espía.',
      '💎 PIEDRA DE RESURRECCIÓN: por equipos, revive a un compañero que haya caído hace menos de 30 segundos. Si juegas solo, te devuelve a la vida una vez, en otro sitio y con media vida.',
      '4 mapas con casas en las que se entra: montaña, muralla, laberinto y ciudad. Con ordenador: E coge y abre, 1-4 los objetos, Q la espada, G suelta y M el mapa.',
    ],
  },
  atraco: {
    resumen: 'En PRIMERA PERSONA (3D): ladrones contra policías. Cuatro golpes: el museo, el banco, el casino y el tren del dinero.',
    puntos: [
      'EL PLAN: antes de cada ronda veis el plano. Los ladrones tocan para marcar su ruta (sale en el minimapa y la ve el equipo) y los policías esconden un SENSOR que les avisa si alguien lo cruza. Se puede quitar en los ajustes.',
      'Hay 1 policía por cada 2 ladrones. En la primera ronda los elige el admin en el vestíbulo (arrastrando); después van rotando: todos sois policía una vez.',
      'Ladrones: COGER obras (máximo 3) y llevarlas a la furgoneta. Mantén ABRIR para forzar puertas cerradas.',
      'Cuadros (poco dinero), estatuas (mucho, pero pesan) y joyas (muchísimo, pero salta la alarma al cogerlas).',
      'Ladrones: HUMO (tapa la vista y para el taser) y DISFRAZ (los policías te ven como policía 8 s).',
      'Policías: TASER (el ladrón suelta todo y vuelve a la furgoneta), ALARMA (ves a todos 4 s) y CÁMARAS (tablet).',
      'Los policías tienen llave: atraviesan las puertas cerradas. Si sois pocos, el admin puede añadir bots de los dos bandos.',
      'En el banco hay lingotes, cajas de seguridad y diamantes; en el casino, fichas, tragaperras y una ruleta de oro; en el tren, sacas, maletas y cajas fuertes por los vagones.',
      'En el museo: vuestras fotos colgadas en las paredes y en caballetes, estatuas que giran y joyas con alarma. Cada ronda hay una OBRA ESTRELLA (vale el triple, en rojo en el mapa) y un T-rex vigilando. El museo crece con los jugadores.',
    ],
  },
  prisionero: {
    resumen: 'Dos equipos con cañones de mano que disparan bolas. Si te dan, a la cárcel que hay detrás del campo rival. Gana quien encierre a todo el otro equipo.',
    puntos: [
      'Elige entre 5 cañones: Cañonazo (equilibrado), Tirador (rapidísimo), Trabuco (tres bolas), Mortero (por encima de los obstáculos) y Rebotador (rebota en las paredes).',
      'Mantén DISPARAR para tirar más fuerte y suelta. La bola va justo donde marca la mirilla; los puntitos enseñan el camino. ZOOM para apuntar de lejos.',
      'Pasa por encima de una bola del suelo y tu personaje se agacha, la coge y la mete en el cañón.',
      'Sin bola, el botón es ATRAPAR: el cañón la aspira. Si coges en el aire una bola rival, cae quien la ha tirado y sale de la cárcel uno de los tuyos. Te avisa cuando alguien te apunta.',
      'Desde la cárcel también se dispara (y se puede cambiar de cañón): si das a alguien, quedas libre.',
      'ESQUIVAR es un acelerón corto; SALTAR también sirve para que pasen por debajo.',
      'La estela del balón es del color de quien lo ha tirado: solo te elimina la del rival.',
      'Balones especiales en el centro: 🔥 fuego (no se puede atrapar), 💣 bomba, 🎯 teledirigido y 🪀 rebotón.',
      'Ayudas: ⚡ rapidez, 🛡️ escudo y 🔑 llave (saca a un compañero).',
      'Cuatro pistas: la playa con hinchables, la fábrica, la nieve y el templo de la selva, con obstáculos que se mueven, cintas y camas elásticas.',
      'No puedes quedarte un balón más de 9 segundos.',
    ],
  },
  escondite: {
    resumen: 'Unos os convertís en objetos del mapa y los otros tienen que encontraros. ¡Quieto como un mueble!',
    puntos: [
      'Tienes 30 segundos para colocarte: los buscadores no ven nada mientras tanto.',
      'COPIAR te convierte en el objeto que tengas más cerca. Al colocarte, las veces que quieras; cuando empiezan a buscar, solo 2.',
      'ANCLAR te deja clavado y recto, como un objeto de verdad. Púlsalo otra vez para moverte.',
      'Cada 30 segundos haces un ruidito sin querer. SILBAR es a propósito: te da 1 punto… y una pista a los buscadores.',
      'Buscador: dispara a lo que te parezca raro, pero si le das a un objeto normal pierdes vida. Sin vida, 20 segundos fuera.',
      'ESCÁNER: te dice cuántos escondidos hay cerca, pero no dónde.',
      'Al que pillan pasa a buscar. Si al acabar el tiempo queda alguno, ganan los escondidos.',
      'Cuatro mapas: la mansión de noche, el jardín, el supermercado y el colegio. Los objetos cambian de sitio en cada ronda.',
    ],
  },
  topo: {
    resumen: 'Todos cocináis juntos para sacar los platos a tiempo… pero uno es el topo y sabotea la cocina a escondidas.',
    puntos: [
      'Al empezar, tu móvil te dice en secreto si eres cocinero o el topo (dos topos si sois 8 o más). ¡Que no te vean la pantalla!',
      'Coge un ingrediente de su caja. Si lleva 🔪 se corta en una tabla (mantén pulsado) y si lleva 🔥 se fríe en un fogón.',
      'Ponlo en una mesa que lo pida. Con el plato completo, cógelo y llévalo a la ventana de los camareros.',
      'No te olvides de los fogones: si lo dejas demasiado, se quema y va a la basura.',
      'El topo SABOTEA según dónde esté: quema la comida, echa una mosca, esconde ingredientes, roba de las tablas, apaga la luz o tira aceite. El efecto tarda un poco, para que pueda irse.',
      'La 🔔 campana (una vez cada uno) lo para todo: veis las pistas, habláis 45 segundos y votáis a quién echáis.',
      'Si echáis a un inocente, se convierte en fantasma: puede seguir cocinando, pero ya no vota.',
      'Ganan los cocineros si sacan todos los platos o echan al topo. Si se acaba el tiempo, gana el topo.',
      'Tres cocinas: el restaurante, el chiringuito de la playa y la del barco.',
    ],
  },
  asedio: {
    resumen: 'Dos equipos: cada uno termina su castillo y esconde dentro a su rey. Luego os asaltáis por turnos. Gana quien tarde menos en quitarle la corona al rey del otro.',
    puntos: [
      'CONSTRUIR (90 s): ya tienes dos torres y un trozo de muralla. Elige pieza abajo, apunta a tu parcela y PONER (mantén pulsado para seguir). QUITAR te devuelve las monedas.',
      'Madera 🪵 barata, piedra 🧱 dura. Trampas: pinchos 🔺, brea 🕳️ y muelle 🌀. La corona 👑 mueve al rey a donde quieras. ¿No sabes qué hacer? 🏗️ Albañil construye solo.',
      'Antes de cada asalto eliges: un objeto RARO gratis, tu ARMA y COSAS con tus monedas. Luego se usan tocándolas abajo.',
      'Raros para atacar: pértiga, gancho o polvorín. Para defender: caldero de lava, frascos de hielo o muro instantáneo.',
      'ATACAR: en tu campamento hay 🎯 catapultas (mantén LANZAR: cuanto más, más lejos), 🪵 ariete y 🪜 escaleras. Quédate junto al rey unos segundos y es vuestro.',
      'DEFENDER: dispara desde lo alto, REPARAR tapa agujeros y EMPUJAR tira a los que suben y a las escaleras.',
      'Si caes, vuelves a los pocos segundos: los que atacan, al fondo del campamento; los que defienden, en el patio de detrás del rey, lleno de escondites. Mientras esperas puedes comprar.',
      'Al caer, tus cosas se quedan en el suelo y las coge cualquiera. También van apareciendo más por el campo.',
      'Los muros se rompen de verdad: si rompes los de abajo, los de arriba se caen. Ganas monedas rompiendo muros y tumbando rivales.',
      'Tres mapas: el valle verde, el paso nevado y el desierto con pirámides.',
    ],
  },
  gato: {
    resumen: 'Uno es un GATO de cuatro metros. Los demás sois ratones en una casa enorme: robad el queso y llevadlo a la ratonera.',
    puntos: [
      'Ratones: COGER el queso (con él corres menos) y llevarlo a una de las dos ratoneras: se entrega solo. El de ⭐ ORO vale por tres, pero está en la cama del gato.',
      'Debajo de la mesa y en el centro de los muebles altos el gato no llega. Se sube por las reglas, los libros y las esponjas que rebotan.',
      'CHILLAR suelta un ratón de cuerda que despista. Y si encuentras un 🥒 PEPINO, ponlo en el suelo: el gato que pase al lado pega un bote y se queda pasmado.',
      'Si te caza, vas a la JAULA. Un amigo te saca quedándose al lado 2 segundos (+2 puntos por cada uno que saque).',
      'Gato: ZARPAZO (llega por encima de las mesas), ¡MIAU! (sueltan el queso y tiemblan) y un SALTO LARGO.',
      'Ganan los ratones si llenan la despensa; el gato, si los encierra a todos a la vez o se acaba el tiempo. Cada ronda le toca a otro ser el gato.',
      'Dos mapas: la cocina y el salón en Navidad.',
    ],
  },
  patata: {
    resumen: 'Uno lleva una patata bomba en la cabeza. Pásala tocando a otro: ¡al que le explote, fuera! Gana el último en pie.',
    puntos: [
      'Nadie sabe cuándo va a explotar: pita cada vez más deprisa.',
      'Quien la lleva corre un poco más que los demás.',
      'No se la puedes devolver enseguida al que te la acaba de dar.',
      'Si quedáis 7 o más, hay DOS patatas a la vez.',
      'IMPULSO para alcanzar a alguien o para escapar en el último momento.',
      'Coge ⚡ rapidez, 🛡️ escudo (la patata rebota) o 👻 capa (casi no se te ve).',
      'Cuatro mapas: la granja, la feria, la nieve y el parque acuático, con camas elásticas, cintas que te llevan y un tiovivo que gira de verdad.',
      'Si te explota eres un fantasma: vuela y da SUSTOS a los que quedan.',
    ],
  },
  lava: {
    resumen: 'En 3D (te ves por detrás): una casa al pie de un volcán, un supermercado, un colegio o un barco que se hunde… ¡y el suelo es lava! Salta de mueble en mueble y aguanta hasta el final.',
    puntos: [
      'Joystick para moverte; arrastra el dedo por la derecha para girar la cámara.',
      'SALTAR, y en el aire otra vez, DOBLE SALTO. El redondel blanco del suelo te dice dónde vas a caer. Si te quedas corto, te agarras al borde y subes.',
      'Si tocas la lava, ELIMINADO: te hundes y pasas a ser un fantasma.',
      '¡No te quedes quieto! El mueble en el que te paras se va hundiendo. También hay muebles frágiles que se rompen, alfombras voladoras y trampolines.',
      'Monedas: +1 punto cada una. Premios: 🪽 triple salto, ⚡ velocidad y 🪶 pluma (caes despacio).',
      'EMPUJAR: un acelerón que tira a quien tengas delante. Cuidado con los sacos de boxeo, las barras que giran, los ventiladores, los géiseres y las bolas de fuego.',
      'La lava va subiendo cada vez más deprisa. Si te eliminan, eres un FANTASMA y puedes SOPLAR para tirar a los vivos.',
      'Puntos por aguantar más que los demás; el último en pie gana la ronda. El salón crece con los jugadores.',
    ],
  },
  choques: {
    resumen: 'En 3D (te ves por detrás): todos contra todos. Revienta los coches de los demás: ¡gana el último que no explote!',
    puntos: [
      'VOLANTE (abajo a la izquierda): ponle el dedo encima y el coche anda solo; gíralo para torcer y suéltalo para parar. El botón de encima cambia entre ▲ ADELANTE y ▼ ATRÁS.',
      'Solo haces daño si das con el MORRO de tu coche. Si le das a otro por detrás o por un lado, el daño es para él. Morro contra morro, para los dos.',
      'Arriba ves la vida que te queda (empiezas con 100). Darse contra las paredes, las setas, el molino o las barreras también resta.',
      'Cuanto más rápido vas, más daño. TURBO: acelerón cada 5 s. SALTO: para esquivar o pasar el aceite.',
      '👑 EL REY es el que tiene más vida: lleva una corona que brilla y todos van a por él. Reventarlo da +3 puntos (los demás, +1).',
      'Los coches se abollan, pierden piezas, echan humo… y al llegar a 0, ¡BUM! Si explotas, ves la partida desde detrás del rey.',
      'Cuatro pistas: la feria, el HIELO (se patina), la AZOTEA sin bordes (si te caes, adiós) y el desguace. Y se puede jugar POR EQUIPOS.',
      'Cajas «?»: reparar (+25), escudo, ariete (golpes casi el doble), turbo y aceite.',
      'A los 80 segundos empieza la MUERTE SÚBITA: los golpes duelen más y los coches se van gastando solos.',
    ],
  },
};

// ------------------------------------------------------------
//  Ilustraciones animadas. Cada una guarda sus propios personajes.
// ------------------------------------------------------------
const estados = new Map();
function personajes(clave, n) {
  if (!estados.has(clave)) estados.set(clave, Array.from({ length: n }, () => new AnimPersonaje()));
  return estados.get(clave);
}

export function dibujarIlustracion(modo, ctx, w, h, t, dt) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, w, h, 14); ctx.clip();
  const f = { pruebas, futbol, nave, marioneta, sumo, infectado, carrera, bandera, atraco, lava, choques }[modo];
  if (f) f(ctx, w, h, t, dt);
  ctx.restore();
}

function cesped(ctx, w, h) {
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#52b788' : '#5fc495';
    ctx.fillRect((w / 8) * i, 0, w / 8 + 1, h);
  }
}

function balon(ctx, x, y, r, giro) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = LINEA; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.clip(); ctx.rotate(giro); ctx.fillStyle = LINEA;
  for (let k = 0; k < 5; k++) { const a = k * 1.256; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.3, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, 7); ctx.fill();
  ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  ctx.restore();
}

// --- Zona de pruebas: uno salta en un trampolín, otro empuja ---
function pruebas(ctx, w, h, t, dt) {
  cesped(ctx, w, h);
  const [a, b, c] = personajes('pruebas', 3);
  const s = h / 230;
  // trampolín
  const tx = w * 0.25, ty = h * 0.88;
  ctx.fillStyle = '#ff5a8a'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(tx, ty, 42 * s, 16 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.ellipse(tx, ty, 30 * s, 10 * s, 0, 0, 7); ctx.fill();
  const fase = (t % 1.2) / 1.2;
  const z = Math.sin(fase * Math.PI) * 90 * s;
  a.actualizar(dt, { z, expr: z > 60 * s ? 'susto' : 'feliz' });
  ctx.save(); ctx.translate(tx, ty); dibujarPersonaje(ctx, { color: '#ffd23f', sombrero: 'fiesta', anim: a, z: z / (s * 0.75), expr: z > 60 * s ? 'susto' : 'feliz', escala: s * 0.75 }); ctx.restore();
  // empujón en bucle
  const ciclo = t % 2.4;
  const empuja = ciclo > 1 && ciclo < 1.3;
  const mareado = ciclo > 1.15 && ciclo < 2.2;
  const bx = w * 0.58 + (empuja ? (ciclo - 1) * 120 * s : 0);
  const cx = w * 0.82 + (mareado ? Math.min(1, (ciclo - 1.15) * 4) * 30 * s : 0);
  b.actualizar(dt, { vx: empuja ? 300 : 0, expr: empuja ? 'esfuerzo' : 'feliz', mirar: { x: 1, y: 0 } });
  c.actualizar(dt, { expr: mareado ? 'mareo' : 'feliz', mirar: { x: -1, y: 0 } });
  ctx.save(); ctx.translate(bx, h * 0.92); dibujarPersonaje(ctx, { color: '#ff5a5f', anim: b, expr: empuja ? 'esfuerzo' : 'feliz', escala: s * 0.75 }); ctx.restore();
  ctx.save(); ctx.translate(cx, h * 0.92); dibujarPersonaje(ctx, { color: '#3ec1ff', sombrero: 'copa', anim: c, expr: mareado ? 'mareo' : 'feliz', escala: s * 0.75 }); ctx.restore();
}

// --- Fútbol: chut cargado a puerta y el portero se asusta ---
function futbol(ctx, w, h, t, dt) {
  cesped(ctx, w, h);
  const s = h / 230;
  const [del, por] = personajes('futbol', 2);
  // portería
  const gx = w - 30 * s, gy = h * 0.25, gh = h * 0.65;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
  for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(gx, gy + (gh / 8) * k); ctx.lineTo(w, gy + (gh / 8) * k); ctx.stroke(); }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * s;
  ctx.beginPath(); ctx.moveTo(w, gy); ctx.lineTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(w, gy + gh); ctx.stroke();

  const ciclo = t % 2.6;
  const cargando = ciclo < 1;
  const vuelo = Math.max(0, Math.min(1, (ciclo - 1) / 0.5));
  // delantero con rayos de poder
  del.actualizar(dt, { expr: cargando ? 'esfuerzo' : ciclo > 1.6 ? 'celebra' : 'feliz', mirar: { x: 1, y: 0 } });
  ctx.save(); ctx.translate(w * 0.2, h * 0.9);
  dibujarPersonaje(ctx, { color: '#ff5a5f', sombrero: 'gorra', anim: del, expr: cargando ? 'esfuerzo' : ciclo > 1.6 ? 'celebra' : 'feliz', escala: s * 0.75 });
  ctx.restore();
  if (cargando) {
    for (let k = 0; k < 4; k++) estrella(ctx, w * 0.2 + Math.cos(t * 9 + k * 1.6) * 40 * s, h * 0.55 + Math.sin(t * 9 + k * 1.6) * 30 * s, 6 * s * ciclo + 2, '#ffd23f');
  }
  // balón
  const bx0 = w * 0.32, bx1 = gx + 15 * s;
  const bx = bx0 + (bx1 - bx0) * vuelo;
  const by = h * 0.82 - Math.sin(vuelo * Math.PI) * h * 0.3;
  balon(ctx, bx, by, 11 * s, t * (cargando ? 0 : 20));
  if (vuelo > 0 && vuelo < 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(bx - k * 14 * s, by - 4 + k * 3); ctx.lineTo(bx - k * 14 * s - 12 * s, by - 4 + k * 3); ctx.stroke(); }
  }
  if (ciclo > 1.5 && ciclo < 2.4) {
    ctx.save(); ctx.translate(w * 0.5, h * 0.3); ctx.rotate(Math.sin(t * 10) * 0.1);
    ctx.font = `bold ${30 * s}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = LINEA;
    ctx.strokeText('¡GOOOL!', 0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillText('¡GOOOL!', 0, 0); ctx.restore();
  }
  // portero
  const susto = vuelo > 0.3 && vuelo < 1;
  por.actualizar(dt, { expr: susto ? 'susto' : 'feliz', mirar: { x: (bx - gx) / 200, y: (by - h * 0.6) / 200 } });
  ctx.save(); ctx.translate(gx - 25 * s + Math.sin(t * 3) * 8 * s, h * 0.86);
  dibujarPersonaje(ctx, { color: '#3ec1ff', cara: 'gafas', anim: por, expr: susto ? 'susto' : 'feliz', escala: s * 0.65 });
  ctx.restore();
}

// --- Nave a ciegas: la nave con cara, tripulantes en las ventanillas y un asteroide ---
function nave(ctx, w, h, t) {
  ctx.fillStyle = '#0d0d24'; ctx.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k++) {
    const x = ((k * 97) - t * (20 + (k % 3) * 25)) % w;
    ctx.fillStyle = k % 4 ? '#ffffff88' : '#ffd23f';
    ctx.fillRect((x + w) % w, (k * 53) % h, 2, 2);
  }
  const s = h / 230;
  const ciclo = t % 3;
  // asteroide que viene desde la derecha
  const ax = w + 40 * s - (ciclo / 1.6) * (w * 0.6);
  const choca = ciclo > 1.6 && ciclo < 2.2;
  const cx = w * 0.38 + Math.sin(t * 2) * 6, cy = h * 0.52 + Math.cos(t * 1.7) * 5;
  if (ciclo < 1.6) {
    ctx.fillStyle = '#8d6e63'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k < 9; k++) { const a = k * 0.7 + t; const r = (24 + (k % 3) * 5) * s; ctx.lineTo(ax + Math.cos(a) * r, h * 0.45 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.save(); ctx.translate(cx + (choca ? Math.sin(t * 60) * 4 : 0), cy);
  // escudo
  if (choca) {
    ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 8 * s; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(0, 0, 95 * s, -0.8, 0.8); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // cuerpo de la nave
  ctx.fillStyle = '#e0e1dd'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-90 * s, -10 * s); ctx.lineTo(-120 * s, -45 * s); ctx.lineTo(-70 * s, -30 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-90 * s, 10 * s); ctx.lineTo(-120 * s, 45 * s); ctx.lineTo(-70 * s, 30 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath(); ctx.moveTo(-95 * s, -12 * s); ctx.lineTo(-130 * s - Math.random() * 15 * s, 0); ctx.lineTo(-95 * s, 12 * s); ctx.fill();
  ctx.fillStyle = '#e0e1dd';
  ctx.beginPath(); ctx.ellipse(0, 0, 95 * s, 48 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
  // ventanillas con tripulantes
  const cols = ['#ff5a5f', '#ffd23f', '#7ae582'];
  cols.forEach((c, i) => {
    const vx = (-55 + i * 30) * s, vy = -12 * s;
    ctx.fillStyle = '#1d3557'; ctx.beginPath(); ctx.arc(vx, vy, 11 * s, 0, 7); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(vx, vy, 10 * s, 0, 7); ctx.clip();
    const bamb = Math.sin(t * 8 + i * 2) * 3 * s + (choca ? Math.sin(t * 40 + i) * 4 * s : 0);
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(vx + bamb, vy + 4 * s, 7 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(vx + bamb - 2 * s, vy + 2 * s, 2 * s, 0, 7); ctx.arc(vx + bamb + 2 * s, vy + 2 * s, 2 * s, 0, 7); ctx.fill();
    ctx.restore();
  });
  // cara de la nave (delante)
  const asustada = ciclo > 0.9 && ciclo < 1.6;
  for (const ex of [40, 64]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex * s, -10 * s, (asustada ? 12 : 10) * s, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = LINEA; ctx.beginPath(); ctx.arc(ex * s + 4 * s, -10 * s, (asustada ? 3 : 4.5) * s, 0, 7); ctx.fill();
  }
  ctx.lineWidth = 3;
  if (asustada) { ctx.fillStyle = '#5a1020'; ctx.beginPath(); ctx.ellipse(52 * s, 18 * s, 7 * s, 9 * s, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  else if (choca) { ctx.beginPath(); ctx.moveTo(40 * s, 18 * s); ctx.quadraticCurveTo(52 * s, 30 * s, 66 * s, 18 * s); ctx.stroke(); }
  else { ctx.beginPath(); ctx.moveTo(42 * s, 14 * s); ctx.quadraticCurveTo(52 * s, 24 * s, 64 * s, 14 * s); ctx.stroke(); }
  ctx.restore();
  // etiquetas de los puestos
  ctx.font = `bold ${12 * s}px "Trebuchet MS", sans-serif`; ctx.fillStyle = '#b9b9e0'; ctx.textAlign = 'left';
  ctx.fillText('PILOTO · RADAR · ARTILLERO · ESCUDOS · INGENIERO', 10, h - 10);
}

// --- Marioneta: el títere de madera con cada extremidad del color de un jugador ---
const memoTitere = {};
function marioneta(ctx, w, h, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4a2f63'); g.addColorStop(1, '#2d1f40'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#7a4b2a'; ctx.fillRect(0, h * 0.88, w, h * 0.12); ctx.fillStyle = '#936035'; ctx.fillRect(0, h * 0.88, w, 3);
  const s = h / 230, k = s * 0.8, cx = w * 0.42 + Math.sin(t * 0.8) * 26 * s, paso = Math.sin(t * 4);
  const cols = { bi: '#ff5a5f', bd: '#3ec1ff', pi: '#ffd23f', pd: '#7ae582' }, sube = (q) => Math.max(0, q) * 16;
  const P = [[0, -92], [0, -58], [0, -2], [-30, -34 + Math.sin(t * 3) * 6], [-46 + Math.sin(t * 3) * 14, -12 + Math.cos(t * 2.4) * 24], [30, -38], [52 + Math.sin(t * 2.2) * 8, -62 + Math.sin(t * 3.1) * 20],
    [-13 + paso * 8, 34 - sube(paso)], [-16 + paso * 14, 74 - sube(paso)], [13 - paso * 8, 34 - sube(-paso)], [16 - paso * 14, 74 - sube(-paso)]].map(([x, y]) => ({ x, y: y + Math.abs(paso) * 2 }));
  ctx.save(); ctx.translate(cx, h * 0.88 - 78 * k); ctx.scale(k, k);
  dibujarTitere(ctx, { P: (i) => P[i], color: '#ff9f1c', colorParte: (l) => cols[l], mias: new Set(), fa: 1, ag: [0, 0], cai: 0, t, conHilos: true, conSombrero: false, memo: memoTitere });
  ctx.restore();
  // misión: una campana a la derecha
  const bx = w * 0.85, by = h * 0.55;
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(t * 5) * 0.2);
  ctx.beginPath(); ctx.moveTo(-16 * s, 12 * s); ctx.quadraticCurveTo(-16 * s, -20 * s, 0, -22 * s); ctx.quadraticCurveTo(16 * s, -20 * s, 16 * s, 12 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 15 * s, 4 * s, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.font = `bold ${12 * s}px "Trebuchet MS", sans-serif`; ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'center';
  ctx.fillText('¡MISIÓN!', bx, by + 40 * s);
}

// --- Sumo: uno embiste y el otro sale volando al agua ---
function sumo(ctx, w, h, t, dt) {
  const s = h / 230;
  ctx.fillStyle = '#0b3d66'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) { ctx.beginPath(); for (let x = 0; x <= w; x += 12) { const y = 20 + k * 40 + Math.sin(x / 25 + t * 2 + k) * 4; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
  const cx = w * 0.45, cy = h * 0.72, rx = w * 0.34, ry = h * 0.2;
  ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.ellipse(cx, cy + 12 * s, rx, ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ecd9a8'; ctx.strokeStyle = LINEA; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#b08a4e'; ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.82, ry * 0.82, 0, 0, 7); ctx.stroke();
  const [a, b] = personajes('sumo', 2);
  const ciclo = t % 3;
  const carga = ciclo < 1;
  const golpe = ciclo >= 1 && ciclo < 1.25;
  const vuela = Math.max(0, ciclo - 1.2);
  const ax = cx - rx * 0.45 + (golpe ? (ciclo - 1) * 4 * rx * 0.35 : ciclo >= 1.25 ? rx * 0.35 : 0);
  a.actualizar(dt, { expr: carga ? 'esfuerzo' : 'feliz', mirar: { x: 1, y: 0 } });
  if (carga) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(ax, cy, 20 * s, 8 * s, 0, -Math.PI / 2, -Math.PI / 2 + ciclo * Math.PI * 2); ctx.stroke(); }
  ctx.save(); ctx.translate(ax, cy); dibujarPersonaje(ctx, { color: '#ff5a5f', traje: 'sumo', anim: a, expr: carga ? 'esfuerzo' : 'feliz', escala: s * 0.7 }); ctx.restore();
  const bx = cx + rx * 0.35 + vuela * w * 0.35, bz = vuela > 0 ? Math.sin(Math.min(1, vuela / 1.2) * Math.PI) * 60 * s - Math.max(0, vuela - 1.2) * 120 * s : 0;
  b.actualizar(dt, { expr: vuela > 0 ? 'susto' : 'feliz', mirar: { x: -1, y: 0 } });
  if (vuela < 1.7) { ctx.save(); ctx.translate(bx, cy); dibujarPersonaje(ctx, { color: '#3ec1ff', traje: 'sumo', anim: b, z: bz / (s * 0.7), expr: vuela > 0 ? 'susto' : 'feliz', escala: s * 0.7 * (vuela > 1.2 ? Math.max(0.2, 1 - (vuela - 1.2) * 1.5) : 1) }); ctx.restore(); }
  if (vuela > 1.6 && vuela < 2) { ctx.strokeStyle = 'rgba(220,240,255,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(bx, cy + 20 * s, 10 * s + (vuela - 1.6) * 80 * s, 4 * s + (vuela - 1.6) * 30 * s, 0, 0, 7); ctx.stroke(); }
}

// --- El infectado: un humano huye por el pasillo y el zombi le sigue ---
function infectado(ctx, w, h, t, dt) {
  const s = h / 230;
  ctx.fillStyle = '#353a49'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#565c70';
  ctx.fillRect(0, h * 0.2, w, 16 * s); ctx.fillRect(0, h * 0.95, w, 16 * s);
  ctx.fillRect(w * 0.12, 0, 16 * s, h * 0.2);
  const [hum, zom] = personajes('infectado', 2);
  const ciclo = (t % 4) / 4;
  const hx = w * (0.15 + ciclo * 0.95), zx = hx - w * 0.33 + Math.sin(t * 3) * 6;
  hum.actualizar(dt, { vx: 300, expr: 'susto', mirar: { x: 1, y: 0 } });
  zom.actualizar(dt, { vx: 300, expr: 'esfuerzo', mirar: { x: 1, y: 0 } });
  ctx.save(); ctx.translate(zx, h * 0.86); dibujarPersonaje(ctx, { color: '#7cc576', traje: 'zombi', anim: zom, expr: 'feliz', escala: s * 0.8 }); ctx.restore();
  ctx.save(); ctx.translate(hx, h * 0.86); dibujarPersonaje(ctx, { color: '#ffd23f', anim: hum, expr: 'feliz', escala: s * 0.8 }); ctx.restore();
  // oscuridad alrededor del humano
  const g = ctx.createRadialGradient(hx, h * 0.7, 20 * s, hx, h * 0.7, 110 * s);
  g.addColorStop(0, 'rgba(4,4,10,0)'); g.addColorStop(1, 'rgba(4,4,10,0.92)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

// --- Subasta y carrera: un kart y un pato hinchable por la carretera ---
function carrera(ctx, w, h, t, dt) {
  const s = h / 230;
  ctx.fillStyle = '#f2d59b'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, h * 0.42, w, h * 0.46);
  ctx.fillStyle = '#7a7064'; ctx.fillRect(0, h * 0.45, w, h * 0.4);
  ctx.fillStyle = '#ffffff'; for (let x = -(t * 200 % 80); x < w; x += 80) ctx.fillRect(x, h * 0.64, 40, 4 * s);
  const [a, b] = personajes('carrera', 2);
  const coche = (x, y, color, pato, anim) => {
    ctx.save(); ctx.translate(x, y);
    if (pato) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(0, 0, 36 * s, 16 * s, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(32 * s, -6 * s, 12 * s, 0, 7); ctx.fill(); }
    else { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(-34 * s, -12 * s, 68 * s, 22 * s, 8 * s); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(-28 * s, 6 * s, 14 * s, 8 * s); ctx.fillRect(14 * s, 6 * s, 14 * s, 8 * s); }
    anim.actualizar(dt, { vx: 200, expr: 'celebra', mirar: { x: 1, y: 0 } });
    dibujarPersonaje(ctx, { color, anim, expr: 'celebra', escala: s * 0.45 }); ctx.restore();
  };
  const x1 = w * 0.3 + Math.sin(t) * w * 0.1, x2 = w * 0.62 + Math.sin(t * 0.8 + 1) * w * 0.12;
  coche(x1, h * 0.58, '#ff5a5f', false, a);
  ctx.fillStyle = `rgba(255,${140 + Math.random() * 90},50,0.9)`; ctx.beginPath(); ctx.moveTo(x1 - 34 * s, h * 0.56); ctx.lineTo(x1 - 60 * s - Math.random() * 10 * s, h * 0.58); ctx.lineTo(x1 - 34 * s, h * 0.6); ctx.fill();
  coche(x2, h * 0.76, '#3ec1ff', true, b);
}

// --- Captura la bandera: vista en primera persona con la bandera al fondo ---
function bandera(ctx, w, h, t, dt) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#9ad1f5'); g.addColorStop(0.55, '#d8f0ff'); g.addColorStop(0.55, '#5a9e4b'); g.addColorStop(1, '#3f7a35');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // árboles
  for (let k = 0; k < 7; k++) { const x = ((k * 97 + t * 10) % (w + 60)) - 30, s = 0.6 + (k % 3) * 0.25; ctx.fillStyle = '#2d6a4f'; ctx.beginPath(); ctx.moveTo(x, h * 0.55 - 70 * s); ctx.lineTo(x + 22 * s, h * 0.55); ctx.lineTo(x - 22 * s, h * 0.55); ctx.fill(); }
  // bandera azul al fondo ondeando
  const bx = w * 0.62, by = h * 0.55;
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 60); ctx.stroke();
  ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.moveTo(bx, by - 60);
  for (let i = 0; i <= 10; i++) ctx.lineTo(bx + i * 4, by - 60 + Math.sin(t * 5 + i * 0.6) * 3);
  ctx.lineTo(bx + 40, by - 36); for (let i = 10; i >= 0; i--) ctx.lineTo(bx + i * 4, by - 36 + Math.sin(t * 5 + i * 0.6) * 3); ctx.fill();
  // arma en primera persona y mirilla
  ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.moveTo(w * 0.62, h); ctx.lineTo(w * 0.7, h * 0.72); ctx.lineTo(w * 0.78, h * 0.74); ctx.lineTo(w * 0.8, h); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; const cx = w / 2, cy = h * 0.45;
  ctx.beginPath(); ctx.moveTo(cx - 12, cy); ctx.lineTo(cx - 4, cy); ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 12, cy); ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy - 4); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 12); ctx.stroke();
  if (Math.floor(t * 4) % 3 === 0) { ctx.fillStyle = 'rgba(255,220,100,0.9)'; ctx.beginPath(); ctx.arc(w * 0.705, h * 0.715, 8, 0, 7); ctx.fill(); }
}

// --- Atraco al museo: un ladrón con antifaz se lleva un cuadro y le persigue un policía ---
function atraco(ctx, w, h, t, dt) {
  const s = h / 230;
  ctx.fillStyle = '#e9e2d0'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d6ccb4'; for (let x = 0; x < w; x += 40 * s) ctx.fillRect(x, h * 0.75, 20 * s, h * 0.25);
  // cuadro en la pared
  ctx.fillStyle = '#c9a227'; ctx.fillRect(w * 0.12, h * 0.12, 70 * s, 86 * s);
  ctx.fillStyle = '#6b5b3e'; ctx.fillRect(w * 0.12 + 6 * s, h * 0.12 + 6 * s, 58 * s, 74 * s);
  ctx.fillStyle = '#e0b48a'; ctx.beginPath(); ctx.ellipse(w * 0.12 + 35 * s, h * 0.12 + 36 * s, 13 * s, 17 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(w * 0.12 + 22 * s, h * 0.12 + 31 * s, 26 * s, 6 * s);
  const [lad, pol] = personajes('atraco', 2);
  const ciclo = (t % 3.5) / 3.5;
  const lx = w * (0.3 + ciclo * 0.8), px = lx - w * 0.35;
  lad.actualizar(dt, { vx: 300, expr: 'susto', mirar: { x: 1, y: 0 } });
  pol.actualizar(dt, { vx: 300, expr: 'esfuerzo', mirar: { x: 1, y: 0 } });
  ctx.save(); ctx.translate(lx, h * 0.92); dibujarPersonaje(ctx, { color: '#ff9f1c', traje: 'ladron', anim: lad, expr: 'feliz', escala: s * 0.8 }); ctx.restore();
  ctx.save(); ctx.translate(px, h * 0.92); dibujarPersonaje(ctx, { color: '#4895ef', traje: 'policia', anim: pol, expr: 'feliz', escala: s * 0.8 }); ctx.restore();
  if (Math.floor(t * 5) % 4 === 0) { ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px + 30 * s, h * 0.72); for (let k = 1; k < 6; k++) ctx.lineTo(px + 30 * s + k * (lx - px - 30 * s) / 6, h * 0.72 + (k % 2 ? -8 : 8)); ctx.stroke(); }
}

// --- El suelo es lava: uno salta de un sofá a una mesa con doble salto ---
function lava(ctx, w, h, t, dt) {
  const s = h / 230;
  const g = ctx.createLinearGradient(0, h * 0.75, 0, h); g.addColorStop(0, '#ff8c00'); g.addColorStop(1, '#e63900');
  ctx.fillStyle = '#7a4b3a'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = g; ctx.fillRect(0, h * 0.78, w, h * 0.22);
  for (let k = 0; k < 8; k++) { ctx.fillStyle = 'rgba(255,240,120,0.7)'; ctx.beginPath(); ctx.arc((k * 73 + t * 30) % w, h * (0.84 + (k % 3) * 0.05), (4 + (k % 3) * 3) * s, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#2a6f97'; ctx.fillRect(w * 0.08, h * 0.62, w * 0.28, h * 0.18); ctx.fillRect(w * 0.08, h * 0.5, w * 0.06, h * 0.3);
  ctx.fillStyle = '#8b5a2b'; ctx.fillRect(w * 0.6, h * 0.52, w * 0.3, h * 0.05); ctx.fillRect(w * 0.62, h * 0.57, w * 0.02, h * 0.22); ctx.fillRect(w * 0.86, h * 0.57, w * 0.02, h * 0.22);
  const [a] = personajes('lava', 1);
  const c = (t % 2.6) / 2.6;
  const x = w * (0.22 + c * 0.53), y = h * (0.62 - Math.sin(Math.min(1, c * 1.1) * Math.PI) * 0.14) - (c > 0.45 && c < 0.75 ? Math.sin((c - 0.45) / 0.3 * Math.PI) * h * 0.1 : 0);
  a.actualizar(dt, { vx: 200, expr: c > 0.3 && c < 0.8 ? 'susto' : 'celebra', mirar: { x: 1, y: 0 } });
  ctx.save(); ctx.translate(x, Math.min(y, c > 0.9 ? h * 0.52 : y)); dibujarPersonaje(ctx, { color: '#ffd23f', anim: a, expr: 'celebra', escala: s * 0.6, z: 0 }); ctx.restore();
  if (c > 0.45 && c < 0.55) { ctx.fillStyle = '#ffffff'; ctx.font = `bold ${14 * s}px sans-serif`; ctx.fillText('¡DOBLE SALTO!', x - 40 * s, y - 70 * s); }
}

// --- Coches de choque: un coche de policía persigue a un coche de colores ---
function choques(ctx, w, h, t, dt) {
  const s = h / 230;
  ctx.fillStyle = '#4a4f5c'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; for (let x = 0; x < w; x += 30 * s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let x = 0; x < w; x += 24 * s) { ctx.fillStyle = ['#ff3b3b', '#ffd23f', '#4cc9f0', '#80ed99'][Math.floor(x / (24 * s) + t * 4) % 4]; ctx.beginPath(); ctx.arc(x, 8 * s, 4 * s, 0, 7); ctx.fill(); }
  const coche = (x, y, col, poli, ang) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.ellipse(0, 0, 38 * s, 28 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 32 * s, 23 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(-14 * s, -10 * s, 14 * s, 20 * s);
    if (poli) { ctx.fillStyle = Math.floor(t * 6) % 2 ? '#ff2a2a' : '#2a5bff'; ctx.fillRect(-20 * s, -6 * s, 6 * s, 12 * s); }
    ctx.restore();
  };
  const c = (t % 4) / 4, a = c * Math.PI * 2;
  const lx = w / 2 + Math.cos(a) * w * 0.3, ly = h / 2 + Math.sin(a) * h * 0.25;
  const px = w / 2 + Math.cos(a - 0.7) * w * 0.3, py = h / 2 + Math.sin(a - 0.7) * h * 0.25;
  coche(lx, ly, '#f72585', false, a + Math.PI / 2);
  coche(px, py, '#f4f4f4', true, a - 0.7 + Math.PI / 2);
  if (Math.floor(t * 3) % 3 === 0) { ctx.fillStyle = '#ffd23f'; ctx.font = `bold ${16 * s}px sans-serif`; ctx.fillText('¡PILLADO!', w / 2 - 40 * s, h / 2); }
}
