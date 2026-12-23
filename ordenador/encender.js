// ============================================================
//  ordenador/encender.js  —  Jugar desde tu ordenador, sin internet
//  y sin límite (para cuando se acabe el uso gratis de Render)
// ------------------------------------------------------------
//  Lo abre JUGAR.bat con doble clic. Hace tres cosas:
//   1. enciende el servidor del juego en este ordenador
//   2. averigua la dirección del ordenador dentro del wifi
//   3. abre una página con esa dirección y su código QR, para que
//      los móviles entren escaneándolo
// ============================================================

const http = require('http');
const net = require('net');
const os = require('os');
const dgram = require('dgram');
const path = require('path');
const { spawn } = require('child_process');
const qrcode = require('./qr.js');

const PUERTO_PANEL = 3080;

// ---------- la dirección del ordenador dentro del wifi ----------
// Se le pregunta al sistema por qué tarjeta saldría a la red (no se envía nada)
function direccionPrincipal() {
  return new Promise((listo) => {
    const s = dgram.createSocket('udp4');
    const fin = (ip) => { try { s.close(); } catch { /* ya cerrado */ } listo(ip); };
    s.on('error', () => fin(null));
    s.connect(53, '8.8.8.8', (e) => { if (e) return fin(null); try { fin(s.address().address); } catch { fin(null); } });
  });
}
const esPrivada = (ip) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(ip);
const VIRTUAL = /vethernet|virtualbox|vmware|hyper-v|wsl|docker|loopback|bluetooth|tailscale|zerotier|vpn/i;

async function direcciones() {
  const lista = [];
  for (const [nombre, redes] of Object.entries(os.networkInterfaces())) {
    for (const r of redes || []) {
      if ((r.family === 'IPv4' || r.family === 4) && !r.internal && !r.address.startsWith('169.254.')) lista.push({ ip: r.address, virtual: VIRTUAL.test(nombre) });
    }
  }
  const principal = await direccionPrincipal();
  const nota = (d) => (d.ip === principal ? 4 : 0) + (esPrivada(d.ip) ? 2 : 0) - (d.virtual ? 5 : 0);
  return lista.sort((a, b) => nota(b) - nota(a)).filter((d, i) => i === 0 || !d.virtual).map((d) => d.ip);
}

// ---------- ayudas ----------
const libre = (puerto) => new Promise((listo) => {
  const s = net.createServer();
  s.once('error', () => listo(false));
  s.listen(puerto, () => s.close(() => listo(true)));
});
async function primerLibre(desde) {
  for (let p = desde; p < desde + 20; p++) if (await libre(p)) return p;
  throw new Error('No encuentro ningún puerto libre. Reinicia el ordenador y vuelve a probar.');
}
const pedir = (url) => new Promise((listo) => {
  const q = http.get(url, { timeout: 700 }, (r) => { let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => listo(t)); });
  q.on('error', () => listo(null)); q.on('timeout', () => { q.destroy(); listo(null); });
});
function abrirNavegador(url) {
  if (process.env.SIN_NAVEGADOR) return;
  const [orden, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(orden, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
function qrSvg(texto) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
}

// ---------- la página que se ve en el ordenador ----------
async function estado(puerto, juego) {
  const ips = await direcciones();
  const urls = ips.map((ip) => `http://${ip}:${puerto}`);
  const dentro = [];
  for (const s of juego.gestor.salas.values()) for (const j of s.jugadores) if (j.conectado) dentro.push(j.nombre);
  return { app: 'fiesta-de-cuerpos', url: urls[0] || null, otras: urls.slice(1), qr: urls[0] ? qrSvg(urls[0]) : '', dentro };
}

async function encender() {
  // ¿Ya estaba encendido? (doble clic dos veces): se enseña la página y ya está
  for (let p = PUERTO_PANEL; p < PUERTO_PANEL + 3; p++) {
    const r = await pedir(`http://127.0.0.1:${p}/estado`);
    if (r && r.includes('fiesta-de-cuerpos')) {
      console.log('\n  El juego ya estaba encendido en otra ventana. Te abro la página con el código QR.\n');
      abrirNavegador(`http://localhost:${p}`);
      return;
    }
  }
  const puerto = await primerLibre(3000);
  process.env.PORT = String(puerto);
  const decir = console.log; console.log = () => {};      // los mensajes técnicos del servidor no hacen falta aquí
  const juego = await require(path.join(__dirname, '..', 'server', 'index.js'));

  const pagina = require('fs').readFileSync(path.join(__dirname, 'panel.html'));
  const panel = http.createServer(async (req, res) => {
    if (req.url === '/estado') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(await estado(puerto, juego)));
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(pagina);
  });
  const puertoPanel = await primerLibre(PUERTO_PANEL);
  panel.listen(puertoPanel, '127.0.0.1', async () => {     // solo se ve desde este ordenador
    const { url } = await estado(puerto, juego);
    decir('');
    decir('  FIESTA DE CUERPOS está encendido.');
    decir('');
    decir(url ? `  Los móviles, conectados a este mismo wifi, entran en:  ${url}` : '  Este ordenador no está conectado a ningún wifi. Conéctalo y la página se actualiza sola.');
    decir('');
    decir('  Si Windows pregunta si quieres permitir el acceso a la red, di que SÍ.');
    decir('  Deja esta ventana abierta mientras juguéis. Para apagar el juego, ciérrala.');
    decir('');
    abrirNavegador(`http://localhost:${puertoPanel}`);
  });
}

encender().catch((e) => { console.error('\n  No se ha podido encender el juego:\n  ' + (e && e.message || e) + '\n'); process.exit(1); });
