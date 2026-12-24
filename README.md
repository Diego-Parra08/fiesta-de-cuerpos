# Fiesta de Cuerpos · versión 1.1

Party game para jugar desde el navegador del móvil.

## Novedades de la versión 1.1
- **Fútbol**
  - **SEGADA** ya no es una por partido: cada jugador tiene una **cada 45 s** (el botón se va cargando como el poder). Siguen las condiciones: tu equipo defiende y el balón está en tu campo.
  - Botón **SALTAR**: mientras estás en el aire esquivas segadas, punches y balones.
  - Botón **PUNCH**: si tienes a alguien al lado, cámara lenta, ¡POW!, sale volando, cae con un ¡PLOF! y se queda **KO 5 s** (no se mueve y suelta el balón). Recarga de **45 s**. El que está KO no puede recibir otro punch hasta levantarse.
  - **OBJETO** solo aparece cuando llevas uno. Botones: CHUTAR · PODER · SALTAR · SEGADA · PUNCH (· OBJETO).
  - En los **penaltis** la música baja y se oye la **grada**: murmullo que crece, rugido si es gol y «¡uuuh!» si lo para.
- **Nave**: barra de **cuánto queda de oleada** junto a la vida de la nave (con villano es tiempo; sin villano, los enemigos que quedan).
- **Marioneta**: la bandeja ya no se inclina. Ahora hay una **barra de equilibrio**: sube si andáis rápido, saltáis, tropezáis o movéis mucho la mano, y baja si vais despacio o paráis. Si llega arriba, ¡crash!
  - **Bandeja con vaso** (cocina y castillo): se coge con una mano; **la otra mano puede agarrar el vaso para sujetarlo** (se tambalea mucho menos).
  - **Huevo en la cuchara** (nuevo, en el patio): con una sola mano y más delicado.
  - Se entrega manteniéndolo 1 s dentro del recuadro (o soltándolo dentro).
- **Emotes** (en todos los juegos): colección de 12 (contento, enfadado, triste, peineta, 67, risa, sorpresa, aplauso, pulgar, burla, dormido, baile). En la sala de espera eliges **tus 4 favoritos**; en la partida, el botón 😀 los muestra directos y el resto en «Más». En el fútbol y la zona de pruebas **el propio personaje hace el gesto**; en la nave y la marioneta sale un bocadillo con tu nombre. Uno cada 1,5 s como mucho.
- **Chat** en la sala de espera y en los resultados (mensajes de hasta 120 letras, uno por segundo).
- **Música nueva**: samba brasileña en el fútbol (batucada con surdo, caja, agogô y silbato) y épica espacial en la nave (melodía original con fanfarria, acordes largos y timbales).
- **Teclado** (ordenador): Q saltar · E punch · O objeto · 1-4 tus emotes.

## Novedades de la fase 5 (pulido)
- **Accesorios nuevos**: sombreros vikingo, pirata, chef, gorra con hélice (gira), cresta punk y mago; caras con barba, monóculo, parche y gafas 3D. Ahora salen también:
  - en **la marioneta**: ¡una torre con los sombreros de todo el equipo! (y la cara del primero que lleve algo),
  - en **la nave**: el sombrero de cada tripulante asoma por su ventanilla,
  - en el **podio**.
- **Resultados con podio animado**: los escalones suben, los ganadores bailan y saltan con confeti, los segundos se alegran. Debajo de cada uno, los puntos que ha ganado para la noche.
- **Anti-premios** (en gris y torcidos): *Turista* (fútbol, el que menos tocó el balón), *La estatua* (marioneta) y *De vacaciones* (nave). No dan puntos.
- **Música de fondo** hecha con código, distinta en el vestíbulo, en cada modo y en los resultados. Botón **♪ Música** en el vestíbulo y **♪** en la partida para quitarla (el móvil lo recuerda).
- **Marcador de la noche** (en el vestíbulo y en los resultados): cada partida reparte puntos:
  - 1º: 5 · 2º: 3 · 3º: 2 · el resto: 1 por jugar,
  - empate o partida cooperativa (nave sin villano): 2 para todos,
  - +1 por cada premio (los anti-premios no cuentan).
  - Fútbol: gana el equipo. Nave con villano: cada uno por sus puntos. Marioneta: por equipos según el orden de llegada.
  - El admin pulsa **🏆 Coronar al campeón** y a todos les sale la pantalla del **campeón de la noche** (podio, confeti, tabla). Luego puede **seguir jugando** sin borrar o empezar una **noche nueva**.
- **Limpieza**: se ha quitado todo el código del saboteador (votaciones y mensajes secretos), que ya no se usaba.

### Qué probar de la fase 5
1. Ponte un sombrero y una cara en el vestíbulo y entra en la marioneta con tu equipo: la torre de sombreros.
2. Termina una partida: podio con baile y «+5 pts».
3. Vuelve al vestíbulo: el marcador de la noche. Juega otra y mira cómo se suman.
4. Admin: «Coronar al campeón» → todos ven el campeón. «Seguir jugando» la cierra.
5. Música: toca la pantalla una vez (los navegadores no dejan sonar nada sin un toque) y quítala con ♪.

### Errores típicos de la fase 5
- **No suena la música**: el móvil está en silencio (en iPhone, el interruptor lateral silencia la web) o aún no has tocado la pantalla.
- **El marcador de la noche se ha borrado**: el servidor gratuito de Render se reinicia si pasan 15 min sin nadie conectado, y la sala desaparece con sus puntos.
- **Alguien sale como «(se fue)» en el marcador**: se salió de la sala; sus puntos se quedan.

## Novedades de la fase 4: La Marioneta
Cada equipo mueve **un títere de madera** visto de lado. Cada jugador lleva una parte del cuerpo y **cada extremidad se pinta del color de quien la lleva** (la tuya brilla y pone «TÚ»).

| Jugadores en el equipo | Reparto |
|---|---|
| 1 | Todo (para probar): joystick = manos · A/B = pasos · C = agarrar · D = saltar |
| 2 | Los 2 brazos · las 2 piernas |
| 3 | Brazo izq. · brazo der. · las 2 piernas |
| 4 | Una extremidad cada uno |
| 5 o más | Dos jugadores comparten una extremidad (se hace la media de sus joysticks) |

### Controles
- **Piernas**: botón **PASO**. Las piernas se tienen que **turnar** (izquierda, derecha, izquierda…). Si la misma pierna da dos pasos seguidos, **la marioneta tropieza y se cae de morros** (1,5 s en el suelo). El botón de la pierna a la que le toca se ilumina.
  - Joystick ↑ al dar el paso: **paso alto** (para subir escalones, repisas…). Joystick ←: andar hacia atrás.
  - **SALTAR**: si las piernas las llevan dos personas, **las dos tienen que pulsar SALTAR casi a la vez**.
- **Brazos**: el joystick mueve la mano. **AGARRAR** coge lo que toque (llave, palanca, bandeja, peldaño); pulsando otra vez se suelta. Si sueltas el joystick, el brazo cuelga sin control.

### Misiones (hay que hacerlas todas para que se abra la puerta de la meta)
- **Llave**: cogerla de la repisa y llevarla a la cerradura de la puerta.
- **Palanca**: solo se mueve si la agarran **las dos manos**; luego joystick hacia delante.
- **Campana**: está alta: hay que **saltar** con la mano hacia arriba y darle un golpe.
- **Escalera**: agarrar un peldaño y tirar del joystick hacia abajo para subir; agarrar el siguiente con la otra mano, soltar la de abajo… Los pasos (altos) también ayudan a trepar.
- **Bandeja con vaso**: cogerla con las **dos manos** (una en cada punta), andar con cuidado (si la bandeja se inclina, el vaso resbala) y mantenerla un segundo dentro del recuadro «¡AQUÍ EL VASO!». Si el vaso cae: ¡crash! y vuelve a la repisa.
- **Plataformas**: cruzar el foso sobre plataformas que se mueven. Si caes, vuelves al último punto de control.

### Circuitos y opciones
- **El patio** (fácil): llave, escalones, campana, palanca.
- **La cocina**: bandeja, escalones, palanca, plataformas, campana.
- **El castillo** (difícil): escalera, llave, plataformas, bandeja, campana.
- Opciones del admin: circuito (o al azar), número de equipos (1 = contra el reloj), **cambiar de extremidad cada 30 o 60 s** y tiempo máximo.
- Cuando un equipo llega a la meta, los demás tienen **45 s** para llegar.
- Premios: MVP, Pies de plomo (más tropiezos), Manos de mantequilla (vasos rotos), El bailarín, Campanero mayor, Canguro, Pulpo, Escalador.

### Decisiones de esta fase (y por qué)
- **Mismo circuito, pero las marionetas no chocan**: cada equipo tiene su propio «mundo» y los demás se ven como fantasmas. Si chocaran, el primero que llega a la escalera o a la palanca taparía al resto y nadie podría hacer misiones.
- **Física propia en vez de Matter.js para la marioneta**: un muñeco hecho de puntos unidos por palitos (se llama «Verlet»). Con Matter.js los muñecos articulados tiemblan y se descoyuntan; así queda blandito, como de trapo, y la controlamos mejor (por ejemplo, para que se mantenga de pie con «hilos» invisibles).
- **El saboteador secreto no está**: en la nave lo cambiamos por un villano porque funcionaba mejor. Para la marioneta, propongo dejarlo fuera o hacer una versión nueva en la fase 5 (ver el mensaje del chat).

### Qué probar de la marioneta
1. Con 4 pestañas en 1 equipo: cada uno debe ver «ERES: …» y su extremidad brillando.
2. Piernas: alternad PASO y la marioneta anda. Repetid pierna y se cae.
3. Brazos: coged la llave y llevadla a la cerradura.
4. Palanca con una sola mano → sale «¡Con las DOS manos!».
5. Campana: saltad a la vez con el brazo arriba.
6. Truco para probar un tramo concreto: `MARIONETA_X=2000 npm start` hace que las marionetas empiecen en esa x.

## Novedades de la fase 3: La Nave a Ciegas (con VILLANO)
Un jugador es el **villano** (todo el mundo lo sabe) y los demás forman la **tripulación** de una nave. Cada tripulante ve una pantalla distinta y **tiene su propio minijuego** para que su puesto funcione. Sin hablar mucho y rápido, no se sobrevive.

### Rondas y rotación
- La partida tiene **rondas**. En cada ronda **todos los puestos rotan**: con 5 jugadores y 5 rondas, cada uno habrá sido villano, piloto, radar, artillero y escudos una vez.
- Cada ronda son X oleadas (2, 3, 4 o 6; por defecto 3) de **45 s**. Si la nave aguanta todas, gana la tripulación; si la destruyen, gana el villano.
- **Todas las oleadas son "difíciles"**: el villano tiene **todas las cartas desde el principio** y la misma energía en cada ronda, así el primer villano tiene las mismas opciones que el último.
- Entre ronda y ronda (9 s) sale quién ganó, **qué te toca ahora** y la clasificación provisional.

### El villano
Mueve una mirilla por el mapa, elige carta (◀ ▶) y LANZA. Cada carta cuesta energía (se recarga sola) y tiene tiempo de espera:
meteorito · caza · kamikaze · lluvia de meteoritos · mina · **EMP** (avería en la nave) · **niebla** (tapa el radar) · torreta · **hackeo** (invierte los mandos del piloto) · agujero negro · **jefe** (1 por ronda, desde la oleada 2).

Reglas para que la tripulación tenga tiempo de arreglar: no puede lanzar nada a menos de 350 px de la nave (círculo rojo), hay un máximo de enemigos, minas y asteroides, el EMP no se puede usar si ya hay 2 averías o en los últimos 15 s, etc. Si no puede, la carta sale apagada y dice por qué.

### Los puestos y su minijuego
| Puesto | Qué ve | Qué tiene que hacer |
|---|---|---|
| **Piloto** | Estrellas y bordes, **ningún peligro** | Mover la nave según lo que le digan. Si le hackean, los mandos van al revés |
| **Radar** | Todo el mapa | Mantener la **sintonía** (aguja dentro de la franja verde) o la imagen se borra. Le salen **preguntas** (A/B/C); si falla o tarda, el radar se apaga 4 s. D = ¡ALERTA! |
| **Artillero** | La nave y los enemigos, sin fondo | Apuntar y disparar. Tiene 12 balas; para **recargar** hay que pulsar los símbolos en el orden que salen |
| **Escudos** | Solo lo que está muy cerca | Poner el escudo al lado del golpe. La energía se carga pulsando **CARGAR cuando el anillo está en verde**. Si lo pones justo antes del golpe → **parada perfecta** (devuelve la bala) |
| **Ingeniero** | Un panel | Repartir energía (A/B/C), reparar averías con las flechas y **ventilar el reactor** (D) antes de que llegue a 100 |
| **Artillero trasero** (6+) | Como el artillero | Cubrir la parte de atrás |

Las **cápsulas** (casco/energía) solo las ven el radar y el villano: el radar tiene que guiar al piloto hasta ellas.

### Puntos y premios
Cada uno suma puntos **en el puesto que tenía en cada ronda** (villano: daño hecho y bonus si destruye la nave pronto; piloto: tiempo vivo, cápsulas, sin chocar; radar: respuestas y buena sintonía; artillero: lo que destruye; escudos: golpes parados y paradas perfectas; ingeniero: reparaciones y reactor controlado; todos: bonus por oleada superada y por victoria).
Al final: **MVP** y **mejor villano / piloto / radar / artillero / escudos / ingeniero**, cada premio para quien más puntos sacó en ese puesto (si alguien es muy bueno, puede llevarse varios). También sale la tabla de puntos por puesto y el resumen de cada ronda.

### Opciones del admin
Villano sí/no (sin villano es el modo clásico de aguantar oleadas, con récord de la sala), número de rondas (una por jugador, 1 o 3), oleadas por ronda y dificultad.

**5 niveles de dificultad**: Fácil, Normal, Difícil, Muy difícil y 💀 Hardcore. Cada nivel cambia a la vez:
- el daño que recibe la nave y la velocidad y vida de los enemigos,
- la energía del villano y lo que tardan en recargarse sus cartas,
- lo cerca de la nave que puede lanzar (450 px en Fácil → 220 px en Hardcore) y cuántos enemigos puede tener a la vez,
- cada cuánto puede usar el EMP,
- los minijuegos: segundos para contestar al radar (9 → 4) y cuánto se apaga si falla (3 → 7 s).

Idea para equilibrar: empezad en Normal. Si gana casi siempre la tripulación, subid un nivel; si gana casi siempre el villano, bajad. Hardcore está hecho para que casi nunca se gane.

### Qué probar de la nave
1. Con 5 pestañas: villano ON, oleadas 2. Cada uno ve una pantalla distinta y el cartel «ERES: …».
2. Villano: lanza cartas cerca de la nave → sale el aviso de "demasiado cerca". Prueba EMP y hackeo.
3. Radar: deja la aguja fuera de lo verde y mira cómo se borra; contesta mal una pregunta → se apaga.
4. Artillero: gasta las 12 balas y recarga con la secuencia.
5. Escudos: carga con el anillo en verde; pon el escudo justo antes de un golpe.
6. Entre rondas: comprueba que a todos les cambia el puesto y que sale "TÚ SERÁS…".
7. Al final: tabla de puntos por puesto y premios.
8. Truco para probar rápido: arranca el servidor con `NAVE_OLEADA_SEG=5 npm start` (oleadas de 5 s).

## Fase 2: Fútbol con superpoderes

## Novedades de la fase 2: Fútbol con superpoderes
- **Cada uno lleva a su futbolista**, visto desde arriba. Botones: **CHUTAR** (mantén pulsado para cargar; sale una barra bajo tu personaje), **PODER**, **OBJETO** y **SEGADA**.
- **6 personajes, y su aspecto delata su poder** (se eligen en el vestíbulo):
  | Personaje | Aspecto | Poder | Recarga |
  |---|---|---|---|
  | Rayo | flaco, con el pelo de punta | Sprint durante 2,5 s | 7 s |
  | Muro | cuadrado y enorme | Levanta una pared delante durante 4 s | 10 s |
  | Imán | imán en la cabeza | Atrae el balón durante 2,5 s | 9 s |
  | Cañón | mecha de bomba encendida | El siguiente chut sale brutal | 8 s |
  | Fantasma | medio transparente, con cola | Atraviesa a los jugadores 3 s | 8 s |
  | Hielo | carámbanos en la frente | Congela 2 s al rival más cercano | 11 s |
- **Cajas sorpresa** (máximo 2 en el campo): balón gigante, portería rival gigante, balón loco, controles al revés al rival más cercano y dos balones a la vez.
- **3 mapas**: *Estadio Champiñón*, *Pista de Hielo* y *Laberinto Loco* (con portales para el balón). Los dos campos son simétricos, así que es justo para los dos equipos.
- **3 tamaños de campo**: pequeño (1c1), mediano (3c3) y grande (5c5). En «Automático» se elige según el equipo más numeroso.
- **Goles con cámara lenta**: el balón entra a cámara lenta, el público salta, todos celebran o se asustan y luego hay saque.
- **Gol de oro**: si al acabar el tiempo hay empate, gana el siguiente gol.
- **SEGADA (una por partido)**: solo si tu equipo está defendiendo (el último que tocó el balón es rival) y el balón está en tu campo. Da igual dónde estés. Hay cámara lenta, un deslizamiento por el suelo y un ¡CRACK! con sangre de dibujos animados que deja un charco en el césped. Después vienen los médicos en cámara rápida, con camilla y nube de curación, y el lesionado sigue jugando con escayola. Al final hay **penalti**.
- **Penalti**: el que tira y el portero eligen en secreto **arriba, medio o abajo** (8 segundos). Si coinciden, hay **¡PARADÓN!** con estirada; si no, gol.
- **Portero** (en equipos de 2 o más): lleva **guantes** y no puede pasar del medio campo. Su ventaja es que **atrapa el balón con las manos dentro de su área** (llega un poco más lejos que los demás) y, mientras lo tiene, **nadie se lo puede quitar**. Lo saca chutando. Si lo retiene más de 5 segundos, se le cae. Además, es él quien para los penaltis. En el vestíbulo puedes ofrecerte como portero; si nadie se ofrece, se elige al azar.
- **Premios**: MVP, Pichichi, Traidor (autogoles), El que más estorbó (choques con tu propio equipo), Pies de mantequilla (chutes al aire), Superpoderoso, Coleccionista, Carnicero (segadas) y Manos de oro (paradas).

### Añadido en la versión 2.1
- **Cámara del penalti**: durante el penalti la vista cambia a una cámara en perspectiva detrás del que chuta, como en los videojuegos de fútbol. Se ven la portería con su red, el portero de frente, el que chuta de espaldas con su dorsal, las gradas, las vallas de publicidad y los focos. Al terminar, vuelve la cámara de arriba (si es gol, se queda un momento para ver el balón en la red). Los lados se eligen desde el punto de vista del que chuta: **IZQUIERDA, CENTRO o DERECHA**. El portero ve la misma cámara, así que «izquierda» es lo mismo para los dos.
- **Se gana…**: por tiempo, **a 3, a 5 o a 10 goles**, y opción **«ganar por 2 goles de diferencia»**. La duración puede ser también «Sin límite». Si hay goles y tiempo, se acaba con lo primero que se cumpla (y si se acaba el tiempo con empate, hay gol de oro).
- **Asistencias**: el compañero que tocó el balón justo antes del gol (en los 8 segundos anteriores).
- **Campeonato** (ajuste «Campeonato (liga + final)»): una liga en la que los equipos se reparten de forma que cada pareja juegue al menos una vez **junta** y una vez **en contra**. Con 10 jugadores salen 5 partidos de 5 contra 5. Después hay **final: 1º y 4º contra 2º y 3º** (con 2 o 3 jugadores, 1º contra 2º). Entre partido y partido se ve la **clasificación**: partidos jugados, ganados, empatados y perdidos, goles, asistencias, paradas, segadas y autogoles. Para la final solo cuentan los partidos ganados; si hay empate, los empatados y luego goles + asistencias. Los equipos del vestíbulo no se usan: los decide el calendario.

## Lo que ya había (fases 1 y 1.1)

- Pantalla de inicio: escribes tu nombre y eliges **Crear sala** o **Unirse con código**.
- Vestíbulo con lista de jugadores, accesorios y panel del admin (expulsar, modo, equipos arrastrando o aleatorios, ajustes, empezar).
- Pausar, terminar y volver al vestíbulo. Pantalla de resultados con premios sencillos.
- Reconexión: si se corta la conexión o recargas la página, vuelves a tu sitio. Si el admin se va, el admin pasa a otro jugador.
- Mandos táctiles: joystick que aparece donde pones el pulgar y botones, con multitáctil y sin zoom ni scroll. El móvil vibra si te golpean (solo en Android).
- **Zona de pruebas**: un parque donde correr, saltar, empujar y chutar un balón, con setas que rebotan, cajas, muros que se mueven, hielo, barro, flechas aceleradoras, trampolines y portales. El fútbol de la fase 2 reutilizará todas estas piezas.
- **Vestíbulo con todos los juegos**: cualquiera puede tocar un juego y ver un dibujo animado con su explicación, y pulsar **«¡Quiero jugar a este!»**. Todos ven quién pide cada juego, al admin le sale un aviso y es él quien elige.
- **Más fluidez**: tu propio personaje se mueve **al instante** gracias a la predicción, y el servidor envía 30 actualizaciones por segundo (antes, 20).
- El personaje base gracioso: cabeza enorme, ojos saltones que se mueven solos y miran al balón, expresiones (feliz, susto, esfuerzo, mareo con ojos en espiral y estrellitas, celebración), cuerpo de gelatina y brazos de goma.

---

## 1. Estructura del proyecto

```
juego-fiesta/
├── package.json            ← nombre del proyecto y librerías que usa (express, socket.io, matter-js)
├── .gitignore              ← le dice a Git que NO suba node_modules
├── README.md               ← este archivo
│
├── server/                 ← LO QUE SE EJECUTA EN EL SERVIDOR (Node.js)
│   ├── index.js            ← arranca la web y Socket.IO
│   ├── compartido.js       ← carga la física compartida (public/js/compartido/fisica.mjs)
│   ├── rooms.js            ← salas, jugadores, admin, peticiones de juego, reconexión y el bucle del juego
│   ├── mapa.js             ← convierte un mapa (setas, cajas, muros, portales…) en cuerpos de Matter.js
│   └── modos/
│       ├── index.js        ← lista de modos (aquí se irán añadiendo nave y marioneta)
│       ├── pruebas.js      ← física y reglas de la Zona de pruebas (Matter.js)
│       ├── futbol.js       ← FÚTBOL: chutes, poderes, cajas, goles, segada, penalti, portero
│       └── futbol-mapas.js ← los 3 mapas del fútbol y los 3 tamaños de campo
│
└── public/                 ← LO QUE DESCARGA EL MÓVIL (HTML, CSS, JavaScript)
    ├── index.html          ← las 4 pantallas: inicio, vestíbulo, partida y resultados
    ├── manifest.json       ← para "Añadir a pantalla de inicio" (se abre en horizontal y sin barras)
    ├── personajes.html     ← página de ayuda: muestra todas las caras y accesorios
    ├── css/style.css       ← aspecto de los botones, tarjetas, etc.
    └── js/
        ├── compartido/
        │   └── fisica.mjs  ← REGLAS DE MOVIMIENTO que usan a la vez el servidor y el móvil
        ├── main.js         ← el "director": conexión, cambio de pantallas, reconexión, ping
        ├── vestibulo.js    ← el vestíbulo (accesorios, equipos, arrastrar, juegos, ajustes)
        ├── infoModos.js    ← explicación de cada juego y sus dibujos animados
        ├── mapa.js         ← dibuja los elementos de un mapa (sirve para todos los modos)
        ├── controles.js    ← joystick y botones táctiles (+ teclado para probar en el PC)
        ├── juego.js        ← recibe el estado, predice tu personaje, interpola a los demás y dibuja
        ├── personaje.js    ← EL PERSONAJE: animaciones blanditas y dibujo
        ├── audio.js        ← sonidos generados con Web Audio (boing, plof, pitido…)
        └── modos/
            ├── pruebas.js  ← lo propio de la Zona de pruebas (el balón)
            └── futbol.js   ← campo, porterías, público, poderes, segada, médicos, penalti, marcador
```

### Cómo funciona por dentro (la idea importante)

```
   MÓVIL                                    SERVIDOR
 ┌──────────┐   "entrada": joystick y      ┌────────────────────┐
 │ mandos   │ ───────── botones ─────────► │ física (Matter.js) │
 │          │                              │ 60 pasos/segundo   │
 │ dibujo   │ ◄──── "estado": posiciones ─ │                    │
 └──────────┘       20 veces/segundo       └────────────────────┘
```

- **El servidor manda (autoritativo).** El móvil nunca decide dónde está un personaje: solo dice "estoy empujando el joystick a la derecha". Así nadie puede hacer trampas y todos ven lo mismo.
- **Interpolación (para los demás).** Llegan 30 "fotos" por segundo, pero la pantalla se dibuja 60 veces por segundo o más. El móvil dibuja a los demás jugadores y el balón **80 ms en el pasado**, mezclando las dos fotos que tiene alrededor de ese instante. Por eso se ven fluidos.
- **Predicción (para ti).** Tu personaje no espera al servidor: el móvil lo mueve en cuanto tocas el joystick, con **las mismas reglas** que usa el servidor (`compartido/fisica.mjs`, un archivo que cargan los dos). Cuando llega una foto, el móvil compara dónde dice el servidor que estabas con dónde creía él que estabas en ese momento (hace un "ping" de tiempo). Si no coincide, por ejemplo porque alguien te ha empujado, corrige poco a poco. En las pruebas, el error medio fue de unos 3 píxeles. Mientras estás mareado manda el servidor, porque es él quien sabe cómo te han empujado.
- **Mapas como datos.** Un mapa es un objeto con listas: `setas`, `cajas`, `muros` (móviles), `zonas` (hielo/barro), `aceleradores`, `trampolines` y `portales`. `server/mapa.js` lo convierte en física y `public/js/mapa.js` lo dibuja. Para hacer un mapa nuevo solo hay que escribir otra lista. Así se harán los 3 mapas del fútbol.
- **Muelles.** Toda la animación blandita (gelatina, ojos, brazos de goma, tambaleo al frenar) usa la misma fórmula de un muelle: `aceleración = −rigidez·(posición − objetivo) − freno·velocidad`. Con poco freno, se pasa del objetivo y rebota. Está explicado en `personaje.js`.
- **Modos enchufables.** Cada modo es un archivo en `server/modos/` (física y reglas) y otro en `public/js/modos/` (dibujo). Las salas, el vestíbulo y los mandos no cambian al añadir un modo.

---

## 2. Probarlo en tu ordenador

### La forma fácil (Windows): doble clic en JUGAR
Para jugar con la pandilla **sin internet y sin gastar el uso de Render**. La carpeta se prepara así: `JUGAR.bat` y `LEEME.txt` (están en `ordenador/`) y, al lado, una carpeta `juego` con el resto del proyecto y sus `node_modules`. Al hacer doble clic:
1. si no hay Node.js, descarga el oficial de nodejs.org y comprueba que es auténtico (solo la primera vez),
2. enciende el servidor (`ordenador/encender.js`),
3. abre una página con la dirección y un **código QR** para que entren los móviles del mismo wifi.

Lo de abajo es lo mismo hecho a mano.

### Una sola vez: instalar Node.js
1. Descarga la versión **LTS** de https://nodejs.org e instálala (siguiente, siguiente…).
2. Abre una terminal (en Windows: "Símbolo del sistema" o PowerShell) y comprueba que funciona: `node -v`. Debe salir algo como `v22.x.x`.

### Cada vez que quieras jugar
```bash
cd ruta/a/juego-fiesta
npm install      # solo la primera vez (o si cambia package.json): descarga las librerías
npm start        # arranca el servidor
```
Debe salir: `Servidor listo en http://localhost:3000`. Para pararlo: `Ctrl + C`.

### Varias pestañas = varios jugadores
1. Abre `http://localhost:3000` en una pestaña, escribe un nombre y pulsa **Crear sala**. Apunta el código de 4 letras.
2. Abre más pestañas (o ventanas) con la misma dirección, pon **otros nombres** y únete con el código.
3. Cada pestaña es un jugador. En el ordenador se juega con el **teclado**:
   - Mover: `W A S D` o flechas
   - Saltar: `Espacio` (o `J`)
   - Empujón: `Shift` (o `K`)
   - En el fútbol: CHUTAR = `Espacio` (mantener para cargar), PODER = `Shift`/`K`, OBJETO = `L`, SEGADA = `U`
4. Truco: pulsa `F12` → icono de móvil ("Toggle device toolbar") para ver la pestaña como si fuera un móvil en horizontal. Así también puedes probar el joystick con el ratón.

> Ojo: el teclado solo mueve al jugador de la pestaña que tiene el foco. Para mover a otro, haz clic en su pestaña.

### Probarlo con móviles de verdad (misma wifi)
1. Averigua la IP de tu ordenador en la red de casa:
   - Windows: `ipconfig` → "Dirección IPv4" (algo como `192.168.1.35`)
   - Mac: Ajustes → Wi-Fi → Detalles, o `ipconfig getifaddr en0`
2. En el móvil (conectado a la **misma wifi**) abre `http://192.168.1.35:3000` (con tu IP).
3. Si Windows pregunta si Node puede usar la red, dale a **Permitir** (redes privadas).

> La wifi de la universidad (eduroam) suele bloquear las conexiones entre dispositivos. Para jugar allí, usa la versión subida a Render.

---

## 3. Subirlo gratis a Render (para jugar desde cualquier sitio)

### Paso A: subir el código a GitHub
1. Crea una cuenta en https://github.com si no tienes.
2. Botón **New** (nuevo repositorio) → nombre `juego-fiesta` → **Public** o **Private** (las dos valen) → **Create repository**.
3. La forma más fácil, sin comandos: en la página del repositorio vacío, pulsa **"uploading an existing file"** y arrastra **todo lo que hay dentro** de la carpeta `juego-fiesta` **excepto `node_modules`**. Luego **Commit changes**.
   - Con Git (si ya lo usas):
     ```bash
     git init
     git add .
     git commit -m "Fase 1"
     git branch -M main
     git remote add origin https://github.com/TU_USUARIO/juego-fiesta.git
     git push -u origin main
     ```

### Paso B: crear el servicio en Render
1. Entra en https://render.com y regístrate **con tu cuenta de GitHub**.
2. **New +** → **Web Service** → elige el repositorio `juego-fiesta` (si no aparece, "Configure account" y dale permiso).
3. Rellena:
   - **Runtime / Language:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** **Free**
4. **Create Web Service** y espera a que salga "Live" (2–4 minutos).
5. Tu juego estará en una dirección como `https://juego-fiesta-xxxx.onrender.com`. Pásasela a tus amigos (o usa el botón **Invitar** del vestíbulo).

Cada vez que subas cambios a GitHub, Render vuelve a desplegar solo.

### Limitaciones del plan gratuito (importante)
- **Se duerme:** si pasan 15 minutos sin que nadie entre ni juegue, el servidor se apaga. La primera persona que entre después esperará **alrededor de 1 minuto** a que despierte. Mientras estéis jugando no se duerme, porque los mandos cuentan como actividad.
- **Se pierden las salas** cuando se duerme, se reinicia o subes cambios: hay que crear una sala nueva. (Las salas se guardan en memoria, no en una base de datos.)
- **750 horas gratis al mes**: de sobra para un servidor que se duerme cuando no lo usáis.
- **Latencia:** el servidor está lejos (normalmente en EE. UU. o Fráncfort; elige **Frankfurt** como región si te deja). Con 50–150 ms de ping se juega bien, pero notarás un pequeño retraso en tu personaje.

---

## 4. Qué probar en esta fase

1. **Salas:** crear sala, unirse con el código, intentar entrar con un nombre repetido (debe dar error), con un código que no existe y con la sala llena (10).
2. **Accesorios:** cambiar sombrero y cara y ver que los demás lo ven en la lista.
3. **Admin:** arrastrar jugadores entre equipos, "Equipos aleatorios", cambiar a 3 equipos, cambiar ajustes, expulsar a alguien. Un jugador normal no debe poder tocar nada de eso.
4. **Juegos en el vestíbulo:** desde un móvil que NO es admin, toca cada juego: debe salir su dibujo animado y la explicación. Pulsa «¡Quiero jugar a este!»: todos ven tu bolita de color en ese juego y al admin le sale un aviso. Pulsa otra vez para quitarlo. Solo el admin ve «Elegir este modo». Los juegos de fases futuras se ven pero no se pueden pedir todavía.
5. **Partida:** empezar, moverse, saltar (aletea los brazos), empujar a otro (se marea, sale volando, estrellitas, temblor de pantalla y vibración en Android), chocar contra la pared con el empujón, chutar el balón (los personajes lo miran y se asustan si viene rápido hacia ellos).
6. **El mapa:** resbalar en el hielo, ir lento en el barro, pisar las flechas (te lanzan y también lanzan el balón), botar en un trampolín (sale muy alto), entrar por un portal (sales por el otro; el balón también), rebotar en las setas, que te arrastre un muro que se mueve, esconderte detrás de una caja.
7. **Fluidez:** tu personaje debe responder al momento aunque el ping sea alto. Si ves que tu personaje "da tirones" hacia atrás, apunta el ping que sale arriba a la derecha y dímelo.
8. **Pausa y terminar:** solo el admin ve los botones ⏸ y ■. Al terminar sale la pantalla de premios.
9. **Reconexión:** recarga una pestaña a mitad de partida → debe volver a la partida. Cierra la pestaña del admin → el admin pasa a otro. Vuelve a entrar con el mismo nombre → recuperas tu color y equipo.
10. **Móvil:** en horizontal, botón "¡Toca para jugar!" (pone pantalla completa en Android), multitáctil (moverte y pulsar a la vez), que no haga zoom.
11. **Personajes:** abre `/personajes.html` para ver todas las caras y accesorios juntos.

### Qué probar del fútbol (fase 2)
1. **Vestíbulo:** elige «Fútbol con superpoderes» (admin). Cada uno elige futbolista: el dibujo cambia y sale la explicación del poder. Ofrécete como portero: sale 🧤 junto a tu nombre.
2. **Chutar:** acércate al balón, mantén CHUTAR (vas más lento y sale la barra) y suelta. Pulsar y soltar rápido es un pase flojo. Si no estás cerca: «¡al aire!».
3. **Poderes:** prueba los 6. El botón PODER muestra el nombre del poder y un «quesito» oscuro mientras se recarga.
4. **Cajas:** cada 7-12 s aparece una caja con «?». Cógela y el botón OBJETO late con el nombre del objeto. Prueba los 5.
5. **Goles:** cámara lenta, «¡GOOOL!», el público salta y luego saque. Mete un gol en propia para ver el «Autogol».
6. **Gol de oro:** pon 2 minutos y no marquéis: debe salir «¡GOL DE ORO!».
7. **Portero (2c2 o más):** no puede cruzar el medio campo; si el balón entra en su área y lo toca, lo atrapa («¡ATRAPADA!»).
8. **Cámara del penalti:** al llegar el penalti debe cambiar a la vista desde detrás del que chuta. Prueba a elegir lo mismo (parada) y lados distintos (gol).
9. **A X goles:** pon «A 3 goles» con «ganar por 2» y comprueba que 3-2 no termina pero 4-2 sí.
10. **Campeonato:** con 4 o 5 jugadores, activa «Campeonato», juega y mira la clasificación entre partidos. Al final, «¡Jugar la FINAL!» y los campeones.
11. **Segada:** un equipo toca el balón y lo lleva al campo rival; un rival pulsa SEGADA (el botón late cuando se puede). Debe verse la cámara lenta, el ¡CRACK!, los médicos y luego el penalti con botones ARRIBA/MEDIO/ABAJO para el que tira y para el portero. Si eligen lo mismo: ¡PARADÓN!
9. **Mapas y tamaños:** prueba los 3 mapas y los 3 tamaños de campo.

## 5. Errores típicos y cómo arreglarlos

| Qué pasa | Por qué | Solución |
|---|---|---|
| `'node' no se reconoce como un comando` | Node no está instalado o falta reiniciar la terminal | Instálalo y abre una terminal nueva |
| `Cannot find module 'express'` | No has hecho `npm install` | Ejecuta `npm install` en la carpeta del proyecto |
| `EADDRINUSE: address already in use :::3000` | Ya hay un servidor abierto | Cierra la otra terminal o usa `Ctrl + C`. O cambia de puerto: `PORT=3001 npm start` (en PowerShell: `$env:PORT=3001; npm start`) |
| El móvil no carga `http://192.168…:3000` | Otra wifi, IP equivocada o el firewall | Misma wifi, revisa `ipconfig`, permite Node en el firewall |
| "Reconectando…" todo el rato | El servidor se ha parado o se ha dormido (Render) | Mira la terminal o espera ~1 min en Render |
| No hay sonido | Los navegadores solo dejan sonar tras tocar la pantalla; o el móvil está en silencio (iPhone) | Toca la pantalla; quita el modo silencio |
| En iPhone no se pone a pantalla completa ni vibra | Safari no lo permite en páginas web | Compartir → **Añadir a pantalla de inicio** y abrirlo desde el icono (se ve casi a pantalla completa). La vibración no tiene solución en iPhone |
| Tras subir cambios a Render, la sala ha desaparecido | Al desplegar se reinicia el servidor | Crea una sala nueva |
| Los cambios en el código no se ven | El navegador guarda la versión vieja | Recarga forzada (`Ctrl + Shift + R`) y reinicia `npm start` si cambiaste algo de `server/` |
| La consola del navegador (F12) dice `Failed to load module script` | Abriste `index.html` con doble clic | Ábrelo siempre a través de `http://localhost:3000` |
| Tu personaje va a tirones o "vuelve atrás" | Ping muy alto o variable (wifi mala, datos móviles) | Acércate al router. Si pasa siempre, dime el ping que sale arriba a la derecha |
| El botón SEGADA está apagado | Solo se puede si defiendes (el último que tocó el balón es rival), el balón está en tu campo y no la has gastado | Es normal: espera a que el botón lata |
| Tras una segada no me deja moverme | Durante la cámara lenta, los médicos y el penalti, el juego está en "cine" | Espera; el partido sigue solo |
| Ves que te mueves pero los demás te ven más tarde | Es normal: los demás te ven con ~80 ms + ping de retraso | Nada; así funcionan todos los juegos online |

---

## 6. Decisiones que he tomado (y por qué)

- **Zona de pruebas** como primer modo (no estaba en tu lista): para poder probar ya los mandos, la red y el personaje en una partida de verdad. El fútbol reutilizará este código.
- **Nombre del juego "Fiesta de Cuerpos"**: es provisional; cámbialo en `index.html` y `manifest.json` si se te ocurre otro.
- **Reconexión con "ficha" secreta**: además del nombre, el móvil guarda una ficha invisible. Así, si cambias de wifi a datos y el servidor aún cree que sigues conectado, te deja entrar igualmente. Sin ficha, el mismo nombre solo sirve cuando el jugador antiguo ya está desconectado.
- **Si el admin original vuelve**, no recupera el admin: se queda con quien lo tenga (así no cambia de manos todo el rato).
- **Un jugador desconectado 3 minutos** desaparece de la sala; una sala sin nadie conectado se borra a los 2 minutos.
- **Arrastrar en el móvil**: el "arrastrar y soltar" normal de HTML no funciona con el dedo, así que está hecho a mano con Pointer Events.
- **Predicción solo de lo que no se mueve**: el móvil predice tus choques con bordes, cajas, setas y muros, pero no con otros jugadores ni con el balón (sería mucho más complicado y casi no se nota). Esos choques los corrige el servidor en unas centésimas.
- **Los muros móviles se dibujan "en el presente"** (igual que tu personaje predicho) para que choques justo donde los ves. Por eso van despacio: así casi no se nota la diferencia con los demás jugadores, que se ven 80 ms en el pasado.
- **Formato del fútbol**: el tamaño del campo se adapta (1c1, 3c3, 5c5), pero no obligo a que los equipos sean iguales. Si sois 7, juegan 4 contra 3. Me pareció mejor que dejar a alguien sin jugar.
- **Penalti «izquierda, centro, derecha»**: con la cámara detrás del que chuta, los lados se ven igual que en la tele.
- **Campeonato**: si alguien entra a mitad de un partido del campeonato, mira (no está en el calendario). Si el admin pulsa «Abandonar campeonato», se vuelve al vestíbulo y se pierde la clasificación.
- **El que hace la segada puede ser el portero** si su equipo no tiene otro. En 1c1 el que hace la segada es el que se pone de portero en el penalti.
- **La sangre es de dibujos animados**: gotas rojas, charco que se seca en 40 s, estrellitas y escayola. Nada realista.
- **Los botones se esconden** durante la segada, el penalti y la celebración de un gol, para que no tapen la portería de la derecha.
- **Peticiones de juego**: el admin decide igualmente, pero todos ven quién pide qué. Las peticiones se borran al empezar cada partida.

## Novedades de la versión 1.2: música de verdad

- Cada modo tiene su lista de canciones (MP3 de **Pixabay**, licencia libre para juegos): samba en el fútbol, épica espacial en la nave, circo en la marioneta y videojuego retro en la sala de espera y la zona de pruebas.
- Cada ~55 s cambia de canción con un fundido cruzado, en orden aleatorio y sin repetir seguido.
- En el fútbol, los últimos 30 s del partido suena música de cuenta atrás (si hay gol de oro, vuelve la samba).
- Los trozos están en `public/musica/` y se generan con `tools/preparar_musica.py` (busca el tramo con más energía de cada canción e iguala el volumen). Créditos en `public/musica/CREDITOS.txt`.
- Si no hay canciones para algo (por ejemplo, la pantalla de resultados), suena la música generada de antes.

## Novedades de la versión 1.3

- **iPhone:** el juego se puede instalar como app (Compartir → «Añadir a pantalla de inicio») y así se abre a pantalla completa, sin la barra de Safari. En iPhone sale un aviso que lo explica.
- **Nuevo modo: Sumo con cosas raras.** Todos contra todos sobre una plataforma en el agua; el último en pie gana la ronda.
  - EMPUJAR con carga (mantén y suelta), SALTAR y OBJETO.
  - Una plataforma distinta cada ronda: redonda, cuadrada que gira, donut, con agujeros que se mueven y que se rompe a trozos. A los 35 s empieza a encogerse.
  - Objetos: plátano, muelle (onda al caer), imán, guante gigante y bola de bolos.
  - Cosas raras: viento, suelo de hielo, balancín, lluvia de pelotas de playa y bola gigante.
  - Los eliminados son nubes que tiran plátanos.

## Novedades de la versión 2.0: cuatro modos nuevos

- **El infectado:** laberinto a oscuras (nuevo en cada ronda). Los humanos ven solo lo que alumbran y no tapan las paredes; el infectado ve todo el laberinto pero a los humanos solo de cerca o cuando hacen ruido (correr, puertas). Puertas que abren los humanos y rompe el infectado, apagones, paredes que se mueven, trampillas y teletransportes.
- **Subasta y carrera:** tienda antes de cada carrera (mismo dinero para todos, 11 vehículos, 7 objetos) y especiales secretos que solo te llevas si nadie más los pide. 4 circuitos (ciudad, playa, volcán, nieve), 3 vueltas, puntos por puesto y monedas.
- **Captura la bandera (3D, primera persona):** Three.js. 7 armas equilibradas (probadas con duelos simulados), cuchillo, 11 potenciadores, 4 mapas simétricos, radar/minimapa ampliable.
- **Atraco al museo (3D, primera persona):** ladrones contra policías con papeles que rotan, obras-parodia con distinto valor, ganzúa, humo, disfraz, taser, alarma y cámaras.
- Código común de los modos 3D: `public/js/motor3d.js` (escena, personajes, armas, mirar con el dedo) y `public/js/compartido/fps.mjs` (rayos y movimiento relativo a la mirada). Three.js está en `public/js/lib` (licencia MIT).

## Versión 2.1

- **Captura la bandera:** se puede saltar; solo llevas el arma elegida + cuchillo (botón ⇄, y el cuchillo se ve en la mano); mira telescópica con zoom en el sniper y láser rojo visible para los rivales cuando apunta; mirilla más visible con anillo de carga; botón ✕ ESCONDER con el mapa ampliado; cambiar de arma en tu base; campo de batalla con más detalle (texturas, almenas, tejados, estandartes, arbustos, escombros, farolas, cielo, montañas y nubes).
- **Sumo:** la plataforma es más grande cuantos más jugadores haya.
- **Carrera:** puntos de control (25 %, 50 %, 75 %) para que no se pueda hacer trampa yendo y viniendo por la meta o atajando.
- **Atraco:** cuadros con textura de óleo, marcos dorados, placas con nombre y precio, cordones de terciopelo y focos; tres cuadros nuevos.

## Versión 2.2

- **Atraco al museo con fotos del grupo:** los cuadros dibujados se han cambiado por 32 fotos de la pandilla enmarcadas (cada marco se ajusta a la forma de la foto) y 5 estatuas de mármol o bronce hechas recortando a la persona de una foto (siempre miran hacia ti). Se mantienen las joyas con alarma.
- **El museo crece con los jugadores:** 2 a 4 jugadores, 3 galerías; 5 a 6, 5 galerías; 7 a 10, 7 galerías; 11 o más, 9. En cada partida se elige una selección al azar de obras (la Gioconda Malota siempre está).
- Las fotos están en `public/museo/` y el catálogo (título, valor, forma) en `public/museo/catalogo.json`; lo genera `tools/preparar_museo.py`, y `tools/estatuas_marmol.py` da el acabado de las estatuas.

## Versión 2.3

- **Caras de la pandilla:** el admin activa «📸 Caras de la pandilla» en el vestíbulo y a cada jugador le sale una ventana para elegir quién es. Su cara sale en el muñeco en todos los modos: 2D (cabeza), las ventanillas de la nave y los modos 3D (disco en la cara, como un casco de astronauta). Fotos en `public/caras/` y lista en `public/caras/pandilla.json`.
- **Atraco:**
  - **Obra estrella:** cada ronda un cuadro o estatua vale el triple; sale en rojo (una estrella que late) en el mapa de todos, con aro rojo y estrella flotando en el museo, y al robarla salta una alarma especial y la policía te ve 8 s.
  - **Museo de verdad:** cuadros colgados en las paredes (con lámpara de latón) y en caballetes de madera de tres patas; los de pared solo se cogen desde su sala.
  - **Estatuas con volumen** sobre peanas giratorias, **T-rex** en la galería del centro (con el gorro amarillo), suelo de parqué, paredes con zócalo de madera y moldura dorada, plantas.
  - Las piezas fijas se fusionan en pocas mallas (`fusionar` en `motor3d.js`) para que vaya fluido en el móvil.
- **Mapas según los jugadores:** laberinto del infectado (11×7 con 4 o menos, hasta 17×10 con 9 o más), mapas de Captura la bandera (del 80 % al 112 %), pista de la carrera más ancha con 6 o más coches. (Ya lo hacían el fútbol, el sumo y el atraco.)
- **Detalles 3D:** personajes con zapatillas y cinturón, fogonazo en la boca del cañón al disparar.

## Versión 2.4

- **Caras:** fotos nuevas de Millergo, Pol y DieGoat; Martínez y Choi añadidos a la pandilla (12 en total).
- **Trajes 3D** (`vestir()` y `TRAJES` en `motor3d.js`):
  - **Captura la bandera:** cada jugador lleva un traje distinto según su puesto en la sala: samurái, rey, superhéroe, monje galáctico, vikingo, pirata, astronauta, ninja, mago, gladiador y vaquero. La capa, el fajín, la cinta o el escudo van del color de su equipo.
  - **Atraco:** los vigilantes van de policía (uniforme azul marino, gorra de plato con placa, corbata, placa en el pecho, cinturón con funda, radio y hombreras). Los ladrones van de negro (gorro, cinturón con bolsillos, antifaz si no tienen foto y brazalete del color del jugador). El saco del botín lleva un «$».

## Versión 2.5

- **Atraco:** el museo está rodeado por un jardín con calles de piedra, farolas, árboles y setos para esconderse. Se puede dar la vuelta por fuera y entrar por una salida de emergencia arriba (abierta), otra abajo (cerrada) o por la puerta trasera (cerrada); las puertas a la calle tienen un cartel verde de SALIDA. Dos cámaras nuevas fuera vigilan los caminos de atrás.
- **Romper cámaras:** un ladrón junto a una cámara mantiene el botón 1,5 s y la rompe (LED apagado, chispas). La policía recibe el aviso, la ve con ✕ en el mapa y la tablet, y se arregla con un policía al lado 2 s. Premios nuevos: Saboteador y Electricista.
- **Captura la bandera:** cada uno elige su traje en el vestíbulo (o al azar). Lista de bajas con caras y colores de equipo e icono del arma; avisos de primera baja, rachas (3, 5, 7…) y racha cortada; premio «Imparable».
- **Caras:** todas centradas y enderezadas usando la posición de los ojos.
- **2.5.1 · Zona segura:** alrededor de la furgoneta hay una zona amarilla rayada (con carteles) donde la policía no puede entrar y el taser no funciona, para que no se pueda campear la salida de los ladrones.

## Versión 3.0 — dos modos nuevos en 3D (tercera persona)

- **El suelo es lava** (`server/modos/lava.js`, `public/js/modos/lava.js`, física en `public/js/compartido/lava.mjs`): salón lleno de muebles (sofás, mesas, camas, estanterías, armarios, neveras, lavadoras, pianos, cajas, libros, cojines) con su altura de verdad. Doble salto, empujón, la lava sube cada 25 s, sacos de boxeo que se balancean y te hacen rebotar, barras que giran como la aguja de un reloj encima de las mesas grandes (hay que saltarlas) y ventiladores que empujan. Los que caen son fantasmas que vuelan y SOPLAN para tirar a los vivos. Salón según los jugadores; varias rondas con puntos por aguantar.
- **Coches de choque** (`server/modos/choques.js`, `public/js/modos/choques.js`, física en `public/js/compartido/choques.mjs`): pista con vallas acolchadas, luces de feria, techo eléctrico con chispas, columnas, flechas de turbo y aceite. Policías (blancos y azules con sirena) contra ladrones: +25 por pillar, +1 por segundo libre. El pillado da vueltas y luego tiene escudo. Turbo y saltito. Los papeles rotan; la pista crece con los jugadores.
- Cámara en tercera persona (`camaraTercera` en `motor3d.js`) y ganchos nuevos de predicción para modos con física propia (`crearPrediccion`, `pasoPropio`, `reconciliar` en `juego.js`).

## Versión 3.1

- **El suelo es lava, dificultad progresiva:** 0–30 s FÁCIL (la lava no sube, obstáculos lentos), 30–50 s NORMAL (la lava sube dos escalones, obstáculos a velocidad normal) y desde 50 s MUY DIFÍCIL (la lava sube sin parar, sacos, barras y ventiladores van rapidísimo y caen bolas de fuego con un círculo rojo de aviso). Nadie empieza en la zona de los ventiladores ni encima de las barras.
- **Coches de choque, pista muy movida:** molino central con dos brazos que barren, cuatro setas de pinball que te lanzan, barreras acolchadas que se deslizan por los lados, carriles rápidos arriba y abajo (flecha de turbo → rampa → flecha), aceite y cajas sorpresa (ladrón: escudo, turbo o soltar aceite; policía: súper turbo o un pulso que frena a los ladrones cercanos). Todo sale en el radar.

## Versión 5.8.2 — Retoques

- El cartel del reto secreto espera a que elijas luchador o arma, el texto de los botones ya no se sale del círculo, los avisos del atraco no pisan el reloj y el tutorial explica mejor algunos botones. El menú de gráficos se cierra solo al empezar y las caras de arriba no pisan el reloj en el gato.

## Versión 5.8 — Más sitios y bots para el atraco

- **Bandera**: dos mapas más, la base polar y el puerto (`public/js/mapas-bandera3d.js`).
- **Sumo**: cuatro lugares (mar de Japón, volcán, entre las nubes y mar helado). **Infectado**: cuatro sitios (hospital, colegio, mansión encantada y barco fantasma).
- **El gran atraco** ya se puede jugar con bots, de ladrones y de policías (`server/bots/atraco.js`).

## Versión 5.7 — El gato gigante

- **Modo nuevo: El gato gigante** (`server/modos/gato.js`, `gato-mapas.js`, `public/js/modos/gato.js`, `mapas-gato3d.js`, `server/bots/gato.js`). Uno es un gato de cuatro metros y los demás, ratones que roban queso. Dos mapas: la cocina y el salón en Navidad.
- **Bandera**: clases (soldado, médico, ingeniero con torreta y espía) y vehículos (`server/modos/bandera-clases.js`, `public/js/bandera-clases.js`).
- **Carreras**: atajos con peligro, looping, fantasma de tu mejor vuelta y dos circuitos nuevos: selva y desierto.
- **Nave**: cuatro jefes finales (nodriza, ojo, fortaleza y gusano) y mejoras que se votan entre oleadas (`server/modos/nave-extra.js`).

## Versión 5.6 — Nochebuena a lo grande

- **Atraco**: cuatro golpes (museo, banco, casino y tren, `public/js/mapas-atraco3d.js`), cada uno con su botín, y **el plan** antes de cada ronda (rutas de los ladrones y sensores de los policías).
- **Fútbol**: playa, azotea y barco que se inclina, y *tiempo loco* (viento, lluvia, niebla, nieve y rayos).
- **Lava**: supermercado, colegio y barco. **Choques**: hielo, azotea sin bordes, desguace y equipos.
- **Más mapas**: patata (nieve, parque acuático), prisionero (nieve, templo), escondite (súper, colegio), topo (barco), asedio (desierto). `public/js/mapas-nuevos3d.js`.
- **Torneo** con eliminatorias en casi cualquier modo (`server/torneo.js`) y **retos secretos** con interruptor (`server/retos.js`).
- **Bots** con nivel (fácil, normal, difícil), mote y personalidad (`server/bots/personas.js`).
- **Gráficos** a elegir, de *muy bajos* (cualquier móvil) a *ultra* (`public/js/calidad.js`, `graficos.js`, `post3d.js`).
- **Botones** que se mueven y agrandan, modo zurdos (`mandos.js`) y **tutorial** corto la primera vez (`tutorial.js`).
- **Música propia** para 14 modos.

## Versión 5.5 — Asedio al castillo
- **Asedio (3D, dos equipos):** los dos equipos construyen a la vez 90 s sobre un castillo ya empezado y luego se asaltan por turnos. Gana quien tarde menos en quitarle la corona al rey. `server/modos/asedio.js` + `asedio-mapas.js` (campo, patio y castillos de ejemplo), `public/js/modos/asedio.js`, `public/js/mapas-asedio3d.js` y `public/js/compartido/asedio.mjs` (piezas, objetos, armas, cuadrícula y tiros).
- **La cuadrícula:** cada parcela es un texto de 324 letras (9 × 9 casillas × 4 pisos). Viaja en la foto de la partida y las dos partes montan con él las mismas cajas (`montar`). Un bloque sin apoyo a 2 casillas se cae (`firmes`).
- **Antes de cada asalto:** un objeto raro gratis, un arma y cosas con monedas (`OBJETOS`, `ARMAS`). También se compra mientras se espera a volver y salen cosas por el campo. Al morir se queda todo en el suelo.
- **Reaparecer:** los que atacan, al fondo de su campamento; los que defienden, en el patio de detrás del rey, con dos escaleras fijas para volver a subir.
- **Bots:** construyen con planos (`PLANOS`), buscan el camino más barato hasta el rey contando lo que cuesta romper cada bloque, usan máquinas y objetos. Equilibrio medido con cientos de asaltos.

## Versión 5.4 — El topo
- **El topo (3D, 4-10):** todos cocinan y sacan platos; uno (dos si son 8 o más) sabotea. `server/modos/topo.js` + `topo-mapas.js` (las cocinas y sus «estaciones»), `public/js/modos/topo.js`, `public/js/mapas-topo3d.js` (muebles y comida en 3D) y `public/js/compartido/topo.mjs` (ingredientes, platos, tiempos y frases).
- **Quién es el topo no va nunca en el estado de la partida:** el servidor se lo manda solo a su móvil con el mensaje `secreto` (función `secretos()` del modo, `enviarEstado` en `rooms.js`).
- **La reunión:** pistas de lo que ha pasado y de quién estaba cerca (no siempre sale el topo), frases rápidas y votación de 45 segundos. Con empate no se echa a nadie.
- **Bots:** cocinan, sospechan de lo que ven, hablan y votan; el bot topo procura sabotear cuando no lo miran. Equilibrio medido con partidas entre bots (`meta` en `topo.js` es cuántos platos hay que sacar).

## Versión 5.3 — Balón prisionero con cañones
- **Cañones de mano:** cada uno elige uno de 5 (Cañonazo, Tirador, Trabuco, Mortero y Rebotador) antes de empezar y puede cambiarlo cuando está en la cárcel. Se llevan con las dos manos, apoyados en la barriga. La tabla está en `public/js/compartido/prisionero.mjs` (`CANONES`): potencia, alcance y rapidez, compensados con partidas entre bots.
- **Puntería:** la bola sale hacia donde marca la mira (el servidor corrige el lado de la cámara). Botón de zoom, y con el dedo la mira se frena un poco al pasar por encima de un rival. Al que apuntan le sale un aviso, para que le dé tiempo a atrapar la bola.
- **Recoger:** el personaje se agacha, coge la bola con la mano derecha y la mete por la boca del cañón (0,8 s, `TIRO.RECOGE`).
- `public/js/elegir.js`: el panel de elegir con foto, barras y descripción, que sirve para cualquier modo.

## Versión 5.2 — Balón prisionero y Escondite de objetos
- **Balón prisionero (3D, dos equipos):** pista en este orden: cárcel de los rojos | campo azul | campo rojo | cárcel de los azules. Lanzar con carga, atrapar en el aire (cae quien lo ha tirado y sale uno de los tuyos), esquivar, balones especiales (fuego, bomba, teledirigido, rebotón) y ayudas (rapidez, escudo, llave). `server/modos/prisionero.js` + `prisionero-mapas.js`, `public/js/modos/prisionero.js`. Dos pistas: playa hinchable y fábrica.
- **Escondite de objetos (3D):** 22 objetos que se pueden copiar (`public/js/compartido/escondite.mjs`; los dibujos, en `COSAS` de `mapas-mini3d.js`). Los del mapa y los de los jugadores salen del mismo dibujo, sin sombra los dos, para que no se note cuál es de verdad. Los objetos se reparten al azar en cada ronda. `server/modos/escondite.js` + `escondite-mapas.js`, `public/js/modos/escondite.js`.

## Versión 5.1 — Bots, Modo fiesta, la patata bomba y luchadores de sumo
- **Bots:** el admin los añade desde el vestíbulo con **+ Bot** y los quita arrastrándolos a la papelera. Juegan a fútbol, bandera, sumo, infectado, carrera, lava, coches de choque, battle royale y patata bomba con las mismas reglas que todos (`server/bots/`: cada modo tiene su «cabeza», que solo le mueve los mandos). `server/nav.js` es cómo encuentran el camino.
- **Modo fiesta:** un botón encadena varios modos al azar en versión corta, reparte puntos y saca al campeón (`server/fiesta.js`, `public/js/fiesta.js`). Cada modo dice en su `info.fiesta` con qué ajustes se juega en corto.
- **La patata bomba (3D):** `server/modos/patata.js` + `patata-mapas.js`, `public/js/modos/patata.js`. Dos mapas: granja y feria.
- **Sumo con 5 luchadores:** Tonelada, Avispa, Roca, Tifón y Zarpas. Todos pesan, corren y empujan igual; cambia la habilidad (botón D). La tabla está en `public/js/compartido/sumo.mjs` (`LUCHADORES`); el equilibrio se ha medido con cientos de partidas entre bots.
- **Personajes más ligeros:** las piezas de cada muñeco se juntan en una sola malla por articulación (`pintarJuntas` en `avatar3d.js`): se ven igual y se dibuja un 40 % menos.
- **Base de los minijuegos 3D nuevos:** `server/modos/base3d.js` (jugadores, choques, premios), `public/js/compartido/mini.mjs` (física: impulso, camas elásticas, cintas, platos que giran y cajas móviles), `public/js/mundo3d.js` (personajes, cámara, avisos) y `public/js/mapas-mini3d.js` (escenarios).

## Versión 5.0 — Battle royale, Popeye y el Griddy de verdad
**Battle royale (3D, primera persona).** Mapa abierto de 110 × 110 metros; gana quien mata mejor.
- **Dos formas de ganar:** *Survival* (una vida, gana el último en pie; la zona se cierra y hace daño) o *A kills* (el primero que llega; al morir sueltas todo y vuelves con la espada).
- **Equipos:** todos contra todos, 2, 3 o 4 equipos de color, o 1 equipo contra robots. En el vestíbulo cada uno toca el equipo que quiere y el admin puede mover a la gente. Los **robots** (ajuste del admin) rellenan si sois pocos.
- **Cuatro mapas:** Montaña, Muralla, Laberinto y Ciudad, con casas en las que se entra, cofres (normales y dorados), objetos por el suelo y una caja que cae del cielo de vez en cuando.
- **Inventario** de 4 huecos aparte de la espada: se toca un hueco para sacarlo y se mantiene pulsado para soltarlo. Con teclado: 1-4, Q espada, E coger, G soltar, M mapa.
- **Armas** en cuatro rarezas (gris, azul, morado y dorado): cuanto más rara, más daño y recarga más corta.
- **Curas:** cada una cura distinto y tarda distinto; si te mueves mucho o te dan, se corta.
- **Granadas, trampas y objetos raros:** jetpack, capa, burbuja, meteoritos, gancho, gallina, hielo, humo, fuego…
- **Piedra de la resurrección** (survival): por equipos se revive a un compañero junto a su cuerpo hasta 30 s después de caer; en solitario te revive una vez, en otro sitio y con media vida, y avisa a todos.
- **Ficheros:** `server/modos/royale.js` (reglas), `royale-mapas.js` (los mapas), `royale-bots.js` (los robots), `combate.js` (armas y disparos, compartido con Captura la bandera); `public/js/compartido/royale.mjs` (tabla de objetos), `public/js/modos/royale.js` (pantalla e inventario), `royale3d.js`, `objetos3d.js`, `mapas-royale3d.js` y `combate3d.js` (compartido con la bandera). Para tocar el equilibrio: `OBJETOS` y `RAREZAS` en `royale.mjs`, y `FLOJA` en `server/modos/royale.js`.

**5.0.1 · Mucho más ligero en el móvil:** cada imagen del battle royale se dibujaba en unos 470-590 trozos en los sitios cargados; ahora en 106-129. Las texturas del escenario van en una sola pila (`pila: true` en `obra3d.js`), los cofres y lo que hay por el suelo son una sola pieza pintada (`pintada` en `motor3d.js`) y lo que está detrás de una pared no se dibuja (`tapado` y `seVe` en `royale3d.js`).

**Popeye**, rehecho a partir de las tiras originales de 1929: barbilla enorme, un ojo guiñado, pipa de mazorca, gorra blanca, antebrazos gigantes con el ancla, pantalón ancho y zapatones. Si llevas tu foto, se respeta tu cara.

**El Griddy**, copiado de cómo se baila de verdad: pies juntos clavando el talón, brazos que se cruzan delante y se abren detrás, las gafas en los ojos, de lado a lado mirando al suelo e inclinado señalando abajo.

## Versión 4.5 — Coches de choque a muerte, estadio, nave y teatro nuevos

- **Coches de choque**, otro juego: todos contra todos y gana el último al que no le haya explotado el coche. Solo se hace daño con el **morro**; las paredes y los obstáculos también restan. Tu vida sale arriba, los coches van más lentos, y el **rey** (el que más vida tiene) lleva una corona que flota y brilla. Los eliminados ven la partida desde el rey. Al principio no hay rey. A los 80 s, muerte súbita.
- **Fútbol**: estadios nuevos en 3D (`public/js/estadio.js`: gradas con público que bota, vallas, banderas, porterías, hielo, barro…) y **presentación estilo anime** antes del partido (`public/js/presentacion.js`, 9,9 s, sin texto): primeros planos de un equipo, del otro, y ojos contra ojos. Se quita en los ajustes.
- **La Nave a Ciegas**, rehecha por fuera (`public/js/nave3d.js`): nave, enemigos, asteroides, jefe y planetas modelados en 3D, y una cabina distinta para cada puesto. La pregunta del radar ya no tapa el mapa. Las cartas del villano llevan dibujo.
- **La Marioneta**: decorados en 3D con sombras (`public/js/decorado3d.js`): patio con casa y árbol, cocina entera y castillo de noche. Suelos, puertas, palancas y llaves nuevos, y telón de teatro en los extremos.
- **Carreras**: las monedas vuelven a los 10 s (1 punto por cada 5), tienda en tres pasos con todo más grande, los 11 vehículos igualados y más **especiales secretos**: hay 4 como mínimo y, desde 3 jugadores, 3 más que jugadores (14 distintos).
- **El suelo es lava**: tocar la lava o caer al vacío te elimina. Arreglada la vista torcida al girar el móvil (en todos los modos).
- **Bandera**: ves salir tu propia flecha, y se queda clavada 12 s donde da.
- **Infectado**: se ve la mano en el pomo y la puerta girando, y ya no hay puertas encima de otras.

**4.6 · Captura la bandera, mucho más bestia:**
- **La espada** sustituye al cuchillo: de diamante azul o de rubí rojo según el equipo (`public/js/espada3d.js`). Mismo daño (70, y muerte por la espalda) y el mismo impulso; ahora flexiona las piernas, corta de lado a lado (un corte hacia cada lado) y el golpe da cuando pasa la hoja.
- **La ballesta** se recarga de verdad (1,5 s): se engancha la cuerda, se doblan las palas y se pone otro virote. **El arco:** la flecha apunta recta a la mira y la mano va en la cuerda.
- **Impactos y cuerpos** (`public/js/cuerpos3d.js`): latigazo al recibir un golpe, sangre, flechas que se quedan clavadas; al morir hay 12 formas de caer (según de dónde venga el golpe y con qué), el cuerpo se queda 18 s y con la espada se parte por la mitad. En los móviles más justos se quedan menos cuerpos a la vez.

**4.5.2 · Diez veces menos datos:** lo que manda el servidor durante la partida va comprimido (`server/empaquetar.js` lo cierra y `public/js/desempaquetar.js` lo abre). El juego no cambia; con 10 jugadores se pasa de unos 62 a unos 6 KB/s por jugador. Render regala 5 GB al mes: se ve en *Billing → Monthly Included Usage*.

## Versión 4.4 — Tu personaje en todos los juegos, sumo e infectado en 3D

- **Tu personaje, en todas partes**: fútbol, zona de pruebas, carreras, lava, bandera, coches de choque, podio, premios y ayudas usan el outfit, la cara y el color que cada uno eligió en el vestíbulo. Excepciones: atraco (policía o ladrón), sumo (luchador) y la marioneta. En los modos que se dibujan en 2D lo hace `public/js/munecos.js`: pinta los muñecos 3D en un lienzo escondido y los copia donde toca.
- **Vestíbulo**: sales con el personaje con el que vas a jugar (luchador, zombi, policía…) y los jugadores se ven repartidos según el modo: por equipos, todos contra todos, todos juntos, zombis y civiles o policías y ladrones. El admin arrastra para cambiarlos.
- **Sumo en 3D** (tercera persona, por detrás): luchadores con el taparrabos del color de cada uno, en un mar con islas, barcas de público y 5 plataformas.
- **Infectado en 3D**: hospital abandonado, linterna, zombis de verdad y radar redondo con la cara de los que tienes cerca (o un icono de zombi).
- **Carreras**: quitamiedos a los dos lados en todos los circuitos (`quitamiedos()` en `server/modos/carrera.js`) y 11 vehículos en 3D con su piloto (`public/js/vehiculos3d.js`).
- **Coches de choque**: volante abajo a la izquierda y botón de marcha adelante / atrás encima.
- **Bandera**: las dos manos en el arma (`public/js/empunar.js`) y postura de apuntar que ven los demás.
- **Marioneta**: títere de madera nuevo (`public/js/titere.js`).
- **Bailes y emotes**: sorpresa nueva, Griddy rehecho, pasito lateral y molinillo fluidos, la Macarena empieza de frente, y los bailes se paran solos a los 10 segundos más o menos.

## Versión 4.3 — Apuntar de verdad, mapas nuevos, sala de bombas y personajes clásicos

- **Captura la bandera**: disparos en 3D a mano (nada se dispara solo), mirilla, tiros en la cabeza, retroceso, ratón y teclado en ordenador, sensibilidad ajustable y **arco**. Los cuatro mapas, rehechos con alturas: torre central del castillo con escaleras de mano, ciudad en ruinas con edificios por los que se entra, y bordes sin solapes (`public/js/mapas3d.js`, `public/js/obra3d.js`, `server/modos/bandera-mapas.js`, física en `public/js/compartido/bandera.mjs`).
- **Sala de bombas** al lado de cada base (`public/js/bombas3d.js`): desde la consola se elige un punto del mapa; todos reciben el aviso con la zona en rojo y la cuenta atrás, y a los 5 s la bomba elimina a cualquiera que siga dentro (también a los propios). Espera entre bombas de 45 s por equipo (ajuste: sin bombas, 30, 45 o 60 s) y 15 s al empezar. Los que acaban de reaparecer están protegidos 2 s.
- **El suelo es lava**, rehecho: casa sin tejado al pie de un volcán (ya no hay techo con el que chocar), 3 corazones por ronda con rebote, muebles que se hunden si te paras, frágiles, alfombras voladoras, trampolines, géiseres, monedas y premios, y agarre al borde.
- **Carreras**: los cuatro circuitos en 3D vistos desde arriba, con sombras, público que bota, edificios, playa con mar, volcanes y bosque nevado (`public/js/pistas3d.js`).
- **Nueve personajes clásicos de dominio público**, con diseño propio: Popeye (el de 1929), Capitán Garfio, la Criatura de Frankenstein (la de la novela), Drácula, Sherlock Holmes, Don Quijote, Robin Hood, Pinocho (el de Collodi) y Rey Arturo.
- **Outfits**: policía, ninja, gladiador (con espada) y hombre lobo rehechos; capas con pliegues; pelo de la nuca bajo los gorros. La chica de fiesta se sustituye por las dos **chicas de playa** hechas en Blender (`public/modelos/*.glb`; `_b` es la versión ligera para las partidas).
- **Emotes y bailes** rehechos, con manos y expresiones de verdad; fuera el Y.M.C.A. **Caras** centradas y con el tono de piel ajustado a la foto.
- **Arrastrar jugadores** entre equipos (admin): mantener pulsado y soltar en el otro lado.
- **Fotos de los modos en movimiento**: escenas de acción hechas con los muñecos del juego (`public/modos/*.jpg`) y clips cortos (`public/modos/mov/*.webp`) para el modo elegido.
- **Calidad gráfica automática** (`public/js/calidad.js`): si el móvil va justo, baja sola la resolución, las sombras y los adornos; también se puede fijar a mano en ajustes.

## Versión 4.2 — Vestíbulo más limpio y muñeco más grande

- **Fuera la columna amarilla de MODOS**: los modos se eligen desde la tarjeta del *Modo elegido* (con su botón amarillo ▦ MODOS). El resto se ha recolocado y **tu muñeco se ve bastante más grande**.
- **Botón nuevo «Tu cara»** en tu personaje: eliges quién eres y si quieres **con tu cara real o sin ella**. Color y Accesorios van ahora en botones separados.
- **Caras reales mejoradas**: vuelve la foto con su propio pelo (se reconoce mejor), sobre una malla con un poco de relieve y fundida por los bordes.
- **Chica de fiesta rehecha**: figura con cintura y caderas, vestido ajustado con vuelo, melena larga lisa, tacones finos, pendientes de aro y maquillaje.

## Versión 4.1 — Más outfits, bailes famosos, tu cara y fotos de los mapas

- **Pantalla completa y horizontal desde el vestíbulo**: botón ⛶ arriba; en Android se pone sola al primer toque. En el móvil en vertical sale un aviso para girarlo (en iPhone, instala el juego como app desde Safari).
- **Los desplegables (Emotes, Bailes, Color, Outfits) salen al lado**, en la zona de jugadores, y el muñeco se sigue viendo entero.
- **Outfits nuevos**: Fantasma, Futbolista, Chica de fiesta, Hombre lobo, Payaso, Robot, Zombi y Bombero. Gladiador y Gigante verde con músculos esculpidos (pectorales, abdominales, bíceps…). Pirata rehecho (garfio, tricornio con calavera, parche con cinta, loro, sable). La máscara del superhéroe ya no tapa los ojos.
- **Bailes famosos**: La Macarena, Fiebre del sábado noche, Griddy, Floss, Caballito, Dab, Y.M.C.A., Twist y Moonwalk (solo los movimientos, sin canciones).
- **Emotes en una sola lista**: al tocar uno, el muñeco lo hace y pasa a tus 4 de la partida.
- **Tu cara real, si quieres**: en *Color y accesorios* eliges quién eres y si sale tu cara. La cara va sobre una máscara con relieve (nariz, cejas, pómulos) y el muñeco toma tu tono de piel, color de pelo y peinado.
- **Fotos reales de cada modo y mapa** (`public/modos/*.jpg`): bosque, laberinto, castillo, ciudad, playa, volcán, nieve… La Marioneta tiene ahora decorado propio en cada circuito (columpios y árboles, cocina con nevera y fogones, castillo con torres y antorchas).

## Versión 4.0 — Vestíbulo nuevo y personajes 3D

- **Vestíbulo por zonas:** código de la sala arriba a la izquierda; marcador, chat y ajustes de la sala (engranaje) arriba a la derecha; **MODOS** a la izquierda del todo; tu personaje en el centro; los jugadores por equipos a la derecha; abajo, el modo elegido (con su dibujo y su mapa) y sus ajustes.
- **MODOS:** carrusel de minijuegos que se desliza a los lados, cada uno con su foto, su nombre y una **?** que explica de qué va. El admin elige el minijuego y luego su mapa; los demás lo **piden** y en su muñeco sale «Quiere …».
- **¡TODO LISTO!:** la partida empieza sola cuando todos los conectados están listos (cuenta atrás de 3 s). Al cambiar de modo o volver al vestíbulo, los «listos» se borran. Al lado de cada nombre sale un tick verde si está listo.
- **Personajes 3D articulados** (`public/js/avatar3d.js`): cadera, tronco, pecho, cuello, cabeza, hombros, codos, muñecas, rodillas y tobillos. Cara con ojos que parpadean, pelo de varios estilos y la foto de la pandilla pegada a la forma de la cabeza (con el tono de piel sacado de la foto). En el vestíbulo, con luces de estudio y reflejos; en las partidas, con materiales ligeros.
- **Girar con el dedo:** arrastrando encima de cualquier muñeco (el tuyo o el de los demás), gira en esa dirección.
- **Desplegables:** Emotes (tu muñeco los hace en 3D, todos lo ven, y eliges tus 4 de la partida), **Bailes** (nuevo: el robot, la gallina, el gusano, saltos de rana, pasito lateral, el molinillo, el aspersor, brazos de fideo, la conga y el mareo), Color y accesorios (color, cabeza, cara y quién eres) y **Outfits** (`public/js/avatar3d-trajes.js`): policía, ladrón, pirata, Papá Noel, samurái, rey, vikingo, ninja, astronauta, mago, vaquero, gladiador, chef, esqueleto, disfraz de dino, gigante verde, superhéroe y monje galáctico. Se tiñen del color del equipo.
- Los outfits salen también en Captura la bandera, El suelo es lava y Coches de choque (en el Atraco, policías y ladrones siguen con su uniforme).
- Con el móvil en vertical, todo se pone en columna y se desliza hacia abajo.
