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
  });

  const gestor = new GestorSalas(io);
  io.on('connection', (socket) => gestor.nuevaConexion(socket));

  servidor.listen(PUERTO, () => {
    console.log(`Servidor listo en http://localhost:${PUERTO}`);
  });
  return { io, gestor };
}

module.exports = arrancar();   // ordenador/encender.js lo usa para saber quién ha entrado
