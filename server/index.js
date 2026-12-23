// ============================================================
//  server/index.js  —  Punto de entrada del servidor
// ------------------------------------------------------------
//  1. Carga el código de física compartido con el móvil.
//  2. Sirve los archivos de la carpeta public/ (la web del juego).
//  3. Abre Socket.IO para hablar en tiempo real con los móviles.
//  4. Le pasa cada conexión nueva al gestor de salas (rooms.js).
// ============================================================

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const compartido = require('./compartido');

// Render/Railway nos dicen en qué puerto escuchar con la variable PORT.
// En tu ordenador no existe, así que usamos el 3000.
const PUERTO = process.env.PORT || 3000;

async function arrancar() {
  await compartido.cargar();
  // rooms.js se carga después, cuando la física compartida ya está lista
  const { GestorSalas } = require('./rooms');

  const app = express();
  app.use(express.static(path.join(__dirname, '..', 'public'), {
    // que el navegador sepa que .mjs es JavaScript
    setHeaders(res, ruta) { if (ruta.endsWith('.mjs')) res.setHeader('Content-Type', 'text/javascript'); },
  }));

  // Ruta sencilla para comprobar que el servidor está vivo
  app.get('/salud', (req, res) => res.send('ok'));

  const servidor = http.createServer(app);
  const io = new Server(servidor, {
    // Cada 10 s el servidor comprueba que el móvil sigue ahí.
    // Si en 20 s no responde, lo da por desconectado.
    pingInterval: 10000,
    pingTimeout: 20000,
    // Lo que se manda durante la partida va COMPRIMIDO: el juego es exactamente el mismo, pero gasta
    // unas 10 veces menos datos (Render solo regala 5 GB al mes). El navegador lo descomprime solo.
    // Nivel 1 = el que menos trabajo da al servidor. Los mensajes muy cortos van tal cual.
    perMessageDeflate: { threshold: 200, zlibDeflateOptions: { level: 1, memLevel: 7 }, serverMaxWindowBits: 13 },
  });
  // Los iPhone con iOS 15 tienen un fallo con los mensajes comprimidos: a esos se les manda sin comprimir
  servidor.prependListener('upgrade', (req) => {
    if (/(iPhone|CPU) OS 15_|Version\/15\./.test(req.headers['user-agent'] || '')) delete req.headers['sec-websocket-extensions'];
  });

  const gestor = new GestorSalas(io);
  io.on('connection', (socket) => gestor.nuevaConexion(socket));

  servidor.listen(PUERTO, () => {
    console.log(`Servidor listo en http://localhost:${PUERTO}`);
  });
}

arrancar();
