// ============================================================
//  server/modos/royale-mapas.js — Mapas del BATTLE ROYALE
// ------------------------------------------------------------
//  Cuatro mapas grandes (110 x 110 metros) con casas en las que se
//  entra: puertas, ventanas por las que se dispara (y se salta),
//  escaleras de verdad, varios pisos y tejados.
//    · Montaña:   terreno con relieve, chalés, lago y refugio en la cima
//    · Muralla:   pueblo medieval amurallado; se anda por la muralla
//    · Laberinto: setos altos con casitas, torres y un templo en medio
//    · Ciudad:    manzanas con pisos, súper, iglesia, parking, obra…
//  Cada caja: {x, y, w, h, t, z0, z1} como en la bandera, y además
//    f = parte de arriba inclinada (rampa o tejado), e = estilo
//  Los equipos aparecen en las 4 esquinas.
// ============================================================

const L = 4400, G = 16, PISO = 132, LOSA = 14, TECHO = PISO - LOSA, RAMPA = 240, ANCHO_ESC = 78;

function azarSemilla(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const ent = Math.round;

class Plano {
  constructor(semilla) {
    this.az = azarSemilla(semilla); this.cajas = []; this.escaleras = []; this.agua = []; this.cofres = []; this.sueltos = []; this.lugares = []; this.casas = []; this.terreno = null; this.deco = [];
    this.esquinas = [{ x: 260, y: 260 }, { x: L - 260, y: L - 260 }, { x: L - 260, y: 260 }, { x: 260, y: L - 260 }];
  }
  // la altura del suelo en un punto (0 si el mapa es llano)
  alt(x, y) { return this.terreno ? this.altura(x, y) : 0; }
  // una caja: z1 y z0 se cuentan desde el suelo de ese sitio
  B(x, y, w, h, t, z1, z0 = 0, mas = {}) { const s = mas.s ?? 0; const r = { x: ent(x), y: ent(y), w: ent(w), h: ent(h), t, z0: ent(z0 + s), z1: ent(z1 + s), ...mas }; delete r.s; if (r.zb !== undefined) r.zb = ent(r.zb + s); if (!r.z0) delete r.z0; this.cajas.push(r); return r; }
  cofre(x, y, z = 0, r = 0, c = 0) { this.cofres.push({ x: ent(x), y: ent(y), z: ent(z), r, c }); }       // c: 0 normal, 1 dorado
  suelto(x, y, z = 0) { this.sueltos.push({ x: ent(x), y: ent(y), z: ent(z) }); }
  lugar(n, x, y) { this.lugares.push({ n, x: ent(x), y: ent(y) }); }
  mano(x, y, dx, dy, z1, z0 = 0) { this.escaleras.push({ x: ent(x), y: ent(y), dx, dy, z1: ent(z1), ...(z0 ? { z0: ent(z0) } : {}) }); }
  libre(x, y, mg, ig = []) { return !this.cajas.some((r) => !ig.includes(r.t) && Math.abs(x - r.x) < r.w / 2 + mg && Math.abs(y - r.y) < r.h / 2 + mg) && !this.agua.some((r) => Math.abs(x - r.x) < r.w / 2 + mg * 0.4 && Math.abs(y - r.y) < r.h / 2 + mg * 0.4) && !this.esquinas.some((q) => Math.hypot(q.x - x, q.y - y) < 190); }

  // ------------------------------------------------------------
  //  UNA CASA: (x, y) es su esquina de arriba a la izquierda
  //   pisos, e (estilo), z (altura del suelo), techo: 'gx' | 'gy' | 'plano'
  //   puertas: { n: [trozos], s, o, e } · mano: lado con escalera de mano hasta la azotea
  //   La escalera de dentro va pegada a la pared norte (y en el piso siguiente, a la sur)
  // ------------------------------------------------------------
  casa(x, y, w, h, { pisos = 1, e = 0, z = 0, techo = 'gx', puertas = { s: null }, mano = null, cofres = 1, dorado = false, muebles = true, alto = 84, ventanas = 0.62, nombre = null } = {}) {
    const x1 = x + w, y1 = y + h, az = this.az, s = z, mas = { e, s };
    this.casas.push({ x: x + w / 2, y: y + h / 2, w, h, e, ...(z ? { z } : {}) });
    const pared = (lado, k) => {
      const horiz = lado === 'n' || lado === 's', a = horiz ? x : y + G, b = horiz ? x1 : y1 - G, largo = b - a, n = Math.max(3, ent(largo / 92)), paso = largo / n;
      const fijo = lado === 'n' ? y + G / 2 : lado === 's' ? y1 - G / 2 : lado === 'o' ? x + G / 2 : x1 - G / 2;
      const zb = k * PISO, plan = [];
      const ps = k === 0 && puertas[lado] !== undefined ? puertas[lado] || [Math.floor(n / 2)] : [];
      for (let i = 0; i < n; i++) plan.push(ps.includes(i) || ps.includes(i - n) ? 'P' : i === 0 || i === n - 1 ? 'M' : az() < ventanas ? 'V' : 'M');
      const pon = (i, j, t, z1, z0) => { const c = a + (i + j) / 2 * paso, l = (j - i) * paso; this.B(horiz ? c : fijo, horiz ? fijo : c, horiz ? l : G, horiz ? G : l, t, z1, z0, { ...mas, l: lado }); };
      for (let i = 0; i < n;) {
        if (plan[i] === 'M') { let j = i; while (j < n && plan[j] === 'M') j++; pon(i, j, 'cm', zb + TECHO, zb); i = j; } else { if (plan[i] === 'V') pon(i, i + 1, 'cv', zb + 40, zb); else pon(i, i + 1, 'cd', zb + TECHO, zb + 100); i++; }
      }
    };
    const sube = pisos > 1 || techo === 'azotea', hx = (k) => (k % 2 ? [x + G + 80, x + G + 80 + RAMPA] : [x1 - G - 80 - RAMPA, x1 - G - 80]), hy = (k) => (k % 2 ? y1 - G - ANCHO_ESC / 2 : y + G + ANCHO_ESC / 2);
    for (let k = 0; k < pisos; k++) {
      for (const lado of ['n', 's', 'o', 'e']) pared(lado, k);
      const conEsc = sube && (k < pisos - 1 || techo === 'azotea'), zt = (k + 1) * PISO, zl = zt - LOSA, [a, b] = hx(k), cy = hy(k), ult = k === pisos - 1;
      if (conEsc) {
        const mas2 = { ...mas, f: k % 2 ? 'x-' : 'x+', zb: k * PISO }; this.B((a + b) / 2, cy, RAMPA, ANCHO_ESC, 'cr', zt, k * PISO, mas2);
        // el hueco del suelo de arriba, por donde sale la escalera
        const ha = k % 2 ? a : a + 66, hb = k % 2 ? b - 66 : b, ya = cy - ANCHO_ESC / 2, yb = cy + ANCHO_ESC / 2, t = ult ? 'ca' : 'cs';
        const tr = (xa, xb, ya2, yb2) => { if (xb - xa > 2 && yb2 - ya2 > 2) this.B((xa + xb) / 2, (ya2 + yb2) / 2, xb - xa, yb2 - ya2, t, zt, zl, mas); };
        tr(x, ha, y, y1); tr(hb, x1, y, y1); tr(ha, hb, y, ya); tr(ha, hb, yb, y1);
      } else this.B(x + w / 2, y + h / 2, w, h, ult && techo[0] !== 'g' ? 'ca' : 'cs', zt, zl, mas);
      // cofre: en el rincón que no usa la escalera (en cada piso, en uno distinto)
      const rin = k % 2 ? [x1 - G - 46, y + G + 40, Math.PI] : [x + G + 46, y1 - G - 40, 0];
      if (cofres > 0 && (k === pisos - 1 || az() < 0.45)) { this.cofre(rin[0], rin[1], z + k * PISO, rin[2], dorado && ult ? 1 : 0); cofres--; } else this.suelto(rin[0], rin[1], z + k * PISO);
      if (muebles) this.muebles(x, y, w, h, z + k * PISO, k, sube && conEsc, puertas, az);
    }
    const zt = pisos * PISO;
    if (techo === 'gx' || techo === 'gy') this.B(x + w / 2, y + h / 2, w + 28, h + 28, 'ct', zt + alto, zt, { ...mas, f: techo, zb: zt });
    else {
      // azotea con pretil (y un hueco donde llega la escalera de mano)
      const T = 14, H = zt + 34, hueco = mano ? { n: x + w / 2, s: x + w / 2, o: y + h / 2, e: y + h / 2 }[mano] : null;
      const lado = (q, a, b, f) => { const hz = q === 'n' || q === 's', tr = (p, r) => { if (r - p > 4) this.B(hz ? (p + r) / 2 : f, hz ? f : (p + r) / 2, hz ? r - p : T, hz ? T : r - p, 'cp', H, zt, { ...mas, l: q }); }; if (mano === q) { tr(a, hueco - 44); tr(hueco + 44, b); } else tr(a, b); };
      lado('n', x, x1, y + T / 2); lado('s', x, x1, y1 - T / 2); lado('o', y + T, y1 - T, x + T / 2); lado('e', y + T, y1 - T, x1 - T / 2);
      if (mano) { const [mx, my, dx, dy] = { n: [hueco, y, 0, 1], s: [hueco, y1, 0, -1], o: [x, hueco, 1, 0], e: [x1, hueco, -1, 0] }[mano]; this.mano(mx, my, dx, dy, z + zt, z); }
      if (cofres > 0) this.cofre(x + w * 0.5, y + h * 0.62, z + zt, 0, dorado ? 1 : 0);
    }
    if (nombre) this.lugar(nombre, x + w / 2, y + h / 2);
  }

  // un par de muebles por planta, sin tapar puertas ni la escalera
  muebles(x, y, w, h, z, k, conEsc, puertas, az) {
    const x1 = x + w, y1 = y + h, m = { s: z }, oeste = puertas.o === undefined || k > 0, este = puertas.e === undefined || k > 0;
    if (w >= 380 && h >= 330) this.B(x + w * 0.55, y + h * 0.56, 96, 58, k % 2 ? 'sofa' : 'mesa', k % 2 ? 26 : 30, 0, { ...m, v: ent(az() * 3) });
    if (!conEsc && oeste) this.B(x + G + 24, y + G + 60, 46, 96, az() < 0.5 ? 'estante' : 'nevera', az() < 0.5 ? 78 : 84, 0, { ...m, v: ent(az() * 3) });
    if (este && k % 2 === 0) this.B(x1 - G - 42, y1 - G - 62, 82, 120, 'cama', 24, 0, { ...m, v: ent(az() * 4) });
    if (k % 2 && oeste) this.B(x + G + 24, y + G + 70, 46, 110, 'estante', 80, 0, { ...m, v: ent(az() * 3) });
  }

  // árboles (o lo que sea) repartidos por donde quepan
  reparte(n, f, { mg = 70, x0 = 80, y0 = 80, x1 = L - 80, y1 = L - 80, si = null } = {}) { let q = 0; for (let k = 0; k < n * 30 && q < n; k++) { const x = x0 + this.az() * (x1 - x0), y = y0 + this.az() * (y1 - y0); if (!this.libre(x, y, mg) || (si && !si(x, y))) continue; f(x, y, q); q++; } return q; }
  arbol(x, y) { const z = this.alt(x, y); this.B(x, y, 36, 36, 'arbol', 260, -12, { s: z }); }
}

// ============================================================
//  CIUDAD: 16 manzanas de 860 px separadas por calles de 220
// ============================================================
function ciudad() {
  const P = new Plano(77), M = 860, C = 220, B0 = 150, az = P.az, org = (i) => B0 + i * (M + C);
  const coche = (x, y, v, girado, z = 0) => P.B(x, y, girado ? 78 : 172, girado ? 172 : 78, 'coche', 54, 0, { v, s: z });
  const T = {
    // dos casitas con jardín; la esquina de fuera queda libre para que aparezca el equipo
    casas(x, y, ex, ey, k) {
      const fx = ex ? x : x + 420, fy = ey ? y : y + 440;                             // la casa de dos pisos, lejos de la esquina
      P.casa(fx, fy, 430, 400, { pisos: 2, e: [0, 5, 1, 2][k % 4], puertas: ey ? { s: [1], e: null } : { o: null, s: [-2] }, techo: 'gx' });
      P.casa(ex ? x + 480 : x + 20, ey ? y + 20 : y + 500, 340, 330, { e: [5, 1, 0, 3][k % 4], puertas: { s: null, n: null }, techo: 'gy' });
      P.casa(ex ? x + 20 : x + 500, ey ? y + 500 : y + 20, 320, 330, { e: [2, 0, 5, 1][k % 4], puertas: ex ? { e: null, n: null } : { o: null, s: null }, techo: 'gx' });
      coche(x + (ex ? 640 : 230), y + (ey ? 620 : 340), k, 0); P.B(x + (ex ? 430 : 440), y + (ey ? 560 : 260), 24, 200, 'seto', 48);
    },
    super(x, y) {
      P.casa(x + 40, y + 30, 780, 500, { e: 7, puertas: { s: [2, 3, 5], o: null, e: null }, techo: 'plano', mano: 'n', cofres: 3, muebles: false, ventanas: 0.5, nombre: 'Supermercado' });
      for (const fx of [0.24, 0.42, 0.6]) for (const fy of [0.3, 0.62]) P.B(x + 40 + 780 * fx, y + 30 + 500 * fy, 40, 128, 'gondola', 62, 0, { v: ent(az() * 5) });
      P.B(x + 690, y + 400, 60, 170, 'mostrador', 42); P.B(x + 640, y + 70, 230, 40, 'nevera', 84, 0, { v: 3 });
      for (let k = 0; k < 4; k++) if (k !== 1) coche(x + 130 + k * 190, y + 690, k, 1);
      P.B(x + 800, y + 800, 90, 60, 'contenedor', 60, 0, { v: 1 });
    },
    pisos(x, y, k) {
      P.casa(x + 30, y + 40, 520, 420, { pisos: 3, e: k % 2 ? 2 : 0, puertas: { s: [2], o: null }, techo: 'azotea', cofres: 3, dorado: k === 1, nombre: k === 1 ? 'Rascacielos' : null });
      P.casa(x + 500, y + 540, 330, 290, { e: 5 - (k % 3), puertas: { n: null, o: null }, techo: 'plano', mano: 's' });
      coche(x + 230, y + 660, k + 1, 0); P.B(x + 640, y + 60, 90, 60, 'contenedor', 60, 0, { v: k }); P.B(x + 750, y + 300, 40, 40, 'arbol', 260); P.B(x + 90, y + 780, 40, 40, 'arbol', 260);
      P.B(x + 700, y + 420, 130, 36, 'banco', 26);
    },
    gasolinera(x, y) {
      P.casa(x + 40, y + 60, 400, 330, { e: 7, puertas: { s: null, e: null }, techo: 'plano', mano: 'o', nombre: 'Gasolinera' });
      for (const [a, b] of [[520, 520], [780, 520], [520, 780], [780, 780]]) P.B(x + a, y + b, 34, 34, 'pilar', 170);
      P.B(x + 650, y + 650, 420, 400, 'marquesina', 186, 170);
      P.B(x + 650, y + 560, 60, 40, 'surtidor', 62); P.B(x + 650, y + 740, 60, 40, 'surtidor', 62); coche(x + 640, y + 650, 1, 0);
      P.B(x + 540, y + 480, 80, 80, 'caja', 52); P.B(x + 460, y + 480, 80, 80, 'caja', 104, 0); P.mano(x + 860, y + 650, -1, 0, 186); P.B(x + 130, y + 700, 230, 90, 'contenedorG', 100, 0, { v: 1 });
      P.cofre(x + 650, y + 650, 186, 0, 0);
    },
    parque(x, y) {
      P.B(x + 430, y + 430, 200, 200, 'fuente', 40); P.B(x + 430, y + 430, 56, 56, 'fuenteC', 120); P.lugar('Parque', x + 430, y + 430);
      for (const [a, b] of [[130, 130], [730, 130], [130, 730], [730, 730], [430, 110], [430, 750], [110, 430], [750, 430], [270, 270], [600, 600]]) P.B(x + a, y + b, 40, 40, 'arbol', 260);
      for (const [a, b, g] of [[290, 430, 1], [570, 430, 1], [430, 290, 0], [430, 570, 0]]) P.B(x + a, y + b, g ? 36 : 130, g ? 130 : 36, 'banco', 26);
      P.B(x + 620, y + 250, 150, 30, 'seto', 48); P.B(x + 250, y + 620, 150, 30, 'seto', 48); P.cofre(x + 250, y + 170, 0, 1.57); P.suelto(x + 620, y + 700); P.suelto(x + 180, y + 560);
    },
    iglesia(x, y) {
      P.casa(x + 220, y + 60, 380, 620, { e: 4, puertas: { s: null, o: [1], e: [-2] }, techo: 'gy', cofres: 1, muebles: false, alto: 170, nombre: 'Iglesia' });
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) P.B(x + 410 + s * 88, y + 230 + k * 95, 120, 26, 'banco', 26);
      P.B(x + 410, y + 130, 110, 44, 'altar', 40);
      P.B(x + 690, y + 180, 150, 150, 'campanario', 430); P.mano(x + 690, y + 255, 0, -1, 430); P.cofre(x + 690, y + 160, 430, 1.57, 1);
      for (const [a, b] of [[80, 120], [80, 420], [80, 720], [760, 480], [760, 760]]) P.B(x + a, y + b, 40, 40, 'arbol', 260);
      for (let k = 0; k < 6; k++) P.B(x + 660 + (k % 3) * 70, y + 580 + (k > 2) * 90, 34, 14, 'lapida', 34, 0, { v: k });
    },
    mercado(x, y) {
      P.B(x + 430, y + 430, 90, 90, 'estatua', 170); P.lugar('Mercado', x + 430, y + 430);
      const col = [0, 1, 2, 3, 4, 5]; let k = 0;
      for (const [a, b] of [[170, 170], [430, 150], [690, 170], [170, 690], [430, 710], [690, 690], [150, 430], [710, 430]]) { P.B(x + a, y + b, 170, 56, 'puesto', 36, 0, { v: col[k++ % 6] }); }
      P.B(x + 300, y + 300, 70, 70, 'barril', 46); P.B(x + 560, y + 560, 70, 70, 'barril', 46); P.B(x + 560, y + 300, 80, 80, 'caja', 44);
      P.cofre(x + 430, y + 330, 0, 1.57, 1); P.suelto(x + 300, y + 560); P.suelto(x + 170, y + 270); P.suelto(x + 690, y + 270);
    },
    parking(x, y) {
      // dos plantas abiertas con rampas anchas
      const zt = 132, w = 760, h = 620, a = x + 50, b = y + 120; P.lugar('Parking', x + 430, y + 430);
      P.B(a + 90 + 160, b + 85, 320, 130, 'rampaP', zt, 0, { f: 'x-', zb: 0 });              // rampa: sube hacia el oeste
      P.B(a + 45, b + h / 2, 90, h, 'losaP', zt, zt - 14); P.B(a + 90 + (w - 90) / 2, b + 150 + (h - 150) / 2, w - 90, h - 150, 'losaP', zt, zt - 14);
      P.B(a + 410 + (w - 410) / 2, b + 75, w - 410, 150, 'losaP', zt, zt - 14);
      for (const fx of [30, 260, 500, w - 30]) for (const fy of [180, 400, h - 26]) P.B(a + fx, b + fy, 34, 34, 'pilar', zt - 14);
      P.B(a + 7, b + h / 2, 14, h, 'pretilP', zt + 34, zt); P.B(a + w - 7, b + h / 2, 14, h, 'pretilP', zt + 34, zt); P.B(a + w / 2, b + h - 7, w - 28, 14, 'pretilP', zt + 34, zt); P.B(a + 410 + (w - 424) / 2, b + 7, w - 424, 14, 'pretilP', zt + 34, zt);
      coche(a + 160, b + 500, 0, 1); coche(a + 390, b + 480, 1, 1); coche(a + 620, b + 300, 3, 0); coche(a + 640, b + 500, 2, 1, zt); coche(a + 170, b + 510, 1, 1, zt); coche(a + 390, b + 300, 3, 0, zt);
      P.cofre(a + 700, b + 60, zt, 3.14, 1); P.cofre(a + 380, b + 580, 0, -1.57); P.suelto(a + 520, b + 210, zt); P.suelto(a + 300, b + 300);
    },
    obra(x, y) {
      // edificio a medio hacer: pilares, forjados y rampas de tablones
      const a = x + 180, b = y + 170, w = 520, h = 460; P.lugar('Obra', x + 430, y + 400);
      for (let k = 0; k < 2; k++) {
        const z = k * PISO; for (const fx of [17, w / 2, w - 17]) for (const fy of [17, h / 2, h - 17]) if (!(k === 1 && fx === 17 && fy === 17)) P.B(a + fx, b + fy, 34, 34, 'pilar', TECHO, 0, { s: z });
        const zt = (k + 1) * PISO; P.B(a + (k ? w / 2 + 60 : w / 2), b + h / 2, k ? w - 120 : w, h, 'losaP', zt, zt - 14);
      }
      P.B(a - 45, b + 130 + 120, 80, 260, 'tablones', PISO, 0, { f: 'y-', zb: 0 }); P.B(a - 45, b + 60, 80, 120, 'tablones', PISO, PISO - 12);                      // sube al primer forjado
      P.B(a + 65, b + h - 200, 80, 260, 'tablones', PISO * 2, PISO, { f: 'y-', zb: PISO }); P.B(a + 65, b + h - 390, 110, 120, 'tablones', PISO * 2, PISO * 2 - 12);
      P.B(a + 360, b + 90, 90, 90, 'caja', 44, 0, { s: PISO }); P.B(a + w + 90, b + 120, 90, 230, 'contenedorG', 100, 0, { v: 2 }); P.B(a + w + 90, b + 400, 90, 230, 'contenedorG', 100, 0, { v: 0 });
      P.B(a + 250, b + h + 100, 160, 90, 'ladrillos', 50); P.B(a + 480, b + h + 90, 90, 90, 'arena', 40); P.B(a - 90, b + h + 80, 70, 70, 'bidon', 46); P.B(a + 420, y + 90, 60, 60, 'grua', 900);
      P.cofre(a + 440, b + 380, PISO * 2, 3.14, 1); P.cofre(a + 430, b + 60, 0, 1.57); P.suelto(a + 330, b + 190, PISO); P.suelto(a + 90, b + 380);
    },
    escuela(x, y) {
      P.casa(x + 60, y + 50, 740, 430, { pisos: 2, e: 2, puertas: { s: [2, 5], o: null }, techo: 'plano', mano: 'e', cofres: 3, nombre: 'Colegio' });
      P.B(x + 430, y + 265, 16, 160, 'cm', TECHO, 0, { e: 2 }); P.B(x + 300, y + 400, 60, 40, 'mesa', 30); P.B(x + 620, y + 380, 60, 40, 'mesa', 30); P.B(x + 560, y + 250, 60, 40, 'mesa', 30, 0, { s: PISO });
      for (const [a, b] of [[230, 640], [630, 640]]) P.B(x + a, y + b, 24, 90, 'porteria', 80); P.cofre(x + 430, y + 700, 0, -1.57); P.B(x + 90, y + 790, 40, 40, 'arbol', 260); P.B(x + 780, y + 790, 40, 40, 'arbol', 260); P.suelto(x + 430, y + 600);
    },
  };
  const plan = [['casas', 'super', 'pisos', 'casas'], ['gasolinera', 'parque', 'iglesia', 'pisos'], ['pisos', 'mercado', 'parking', 'obra'], ['casas', 'escuela', 'pisos', 'casas']];
  let np = 0, nc = 0;
  plan.forEach((fila, j) => fila.forEach((t, i) => { const x = org(i), y = org(j); if (t === 'casas') T.casas(x, y, i === 3 ? 1 : 0, j === 3 ? 1 : 0, nc++); else if (t === 'pisos') T.pisos(x, y, np++); else T[t](x, y); }));
  // calles: coches parados, un autobús, vallas y farolas
  const calle = (i) => org(i) + M + C / 2;
  P.B(calle(1), 1500, 110, 340, 'bus', 104); P.B(calle(1) - 88, 1560, 66, 80, 'caja', 48); coche(calle(0) - 40, 700, 2, 1); coche(calle(0) + 40, 2500, 1, 1); coche(calle(2) + 40, 800, 3, 1); coche(calle(2) - 40, 3300, 0, 1); coche(calle(1) + 30, 3500, 1, 1);
  coche(900, calle(0) + 40, 0, 0); coche(3300, calle(0) - 40, 2, 0); coche(700, calle(2) - 40, 3, 0); coche(2500, calle(2) + 40, 1, 0); coche(3500, calle(1) + 30, 0, 0); coche(1500, calle(1) - 40, 2, 0);
  P.B(calle(0), calle(1) - 70, 150, 34, 'barrera', 44); P.B(calle(2), calle(0) + 70, 150, 34, 'barrera', 44); P.B(calle(1) - 90, calle(2), 34, 150, 'barrera', 44); P.B(calle(1) + 90, calle(1), 34, 150, 'barrera', 44);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { P.B(calle(i) - 92, org(j) + 210, 14, 14, 'farola', 230); P.B(org(j) + 640, calle(i) - 92, 14, 14, 'farola', 230); }
  P.calles = [0, 1, 2].map(calle);
  return P;
}

// ============================================================
//  MURALLA: un pueblo medieval dentro de una muralla por la que se
//  anda, con foso, cuatro puertas y granjas fuera
// ============================================================
function muralla() {
  const P = new Plano(31), a = 1080, b = L - 1080, T = 116, Z = 198, c = L / 2, az = P.az;
  // cada lado: dos tramos y la puerta en medio (se pasa por debajo y por encima)
  const lado = (hz, f, fuera) => {
    const pon = (p, q, t, z1, z0, mas) => P.B(hz ? (p + q) / 2 : f, hz ? f : (p + q) / 2, hz ? q - p : T, hz ? T : q - p, t, z1, z0, { l: fuera, ...mas });
    pon(a + 105, c - 100, 'muralla', Z); pon(c + 100, b - 105, 'muralla', Z); pon(c - 100, c + 100, 'arco', Z, 128);
    const g = f + (fuera === 'n' || fuera === 'o' ? -1 : 1) * (T / 2 - 9), pt = (p, q) => P.B(hz ? (p + q) / 2 : g, hz ? g : (p + q) / 2, hz ? q - p : 18, hz ? 18 : q - p, 'almenas', Z + 40, Z, { l: fuera }); pt(a + 105, b - 105);
    // escalera de piedra pegada por dentro
    const s = fuera === 'n' || fuera === 'o' ? 1 : -1, d = f + s * (T / 2 + 42), r0 = fuera === 'n' || fuera === 'e' ? c - 600 : c + 240;
    P.B(hz ? r0 + 180 : d, hz ? d : r0 + 180, hz ? 360 : 84, hz ? 84 : 360, 'escalinata', Z, 0, { f: hz ? 'x+' : 'y+', zb: 0 });
    P.B(hz ? r0 + 400 : d, hz ? d : r0 + 400, hz ? 80 : 84, hz ? 84 : 80, 'murete', Z);
    // foso con puente
    const fo = f + (s === 1 ? -1 : 1) * (T / 2 + 75); P.agua.push(hz ? { x: c, y: fo, w: b - a + 420, h: 90 } : { x: fo, y: c, w: 90, h: b - a + 260 });
    P.B(hz ? c : fo, hz ? fo : c, hz ? 170 : 130, hz ? 130 : 170, 'puenteM', 14, 0, { hz: hz ? 1 : 0 });
  };
  lado(true, a, 'n'); lado(true, b, 's'); lado(false, a, 'o'); lado(false, b, 'e');
  for (const x of [a, b]) for (const y of [a, b]) {
    // torre de la esquina: plataforma a la altura de la muralla, con tejado sobre pilares
    P.B(x, y, 230, 230, 'torreM', Z); const sx = x < c ? -1 : 1, sy = y < c ? -1 : 1;
    P.B(x + sx * 106, y, 18, 230, 'almenas', Z + 40, Z, { l: sx < 0 ? 'o' : 'e' }); P.B(x, y + sy * 106, 194, 18, 'almenas', Z + 40, Z, { l: sy < 0 ? 'n' : 's' });
    for (const p of [-1, 1]) for (const q of [-1, 1]) P.B(x + p * 88, y + q * 88, 18, 18, 'poste', Z + 120, Z); P.B(x, y, 250, 250, 'capitel', Z + 230, Z + 120);
    P.cofre(x - sx * 40, y - sy * 40, Z, sx < 0 ? 0 : 3.14, (x === a) === (y === a) ? 1 : 0);
  }
  // dentro: plaza con fuente, torre del homenaje, iglesia y casas de entramado
  P.B(c, c + 40, 190, 190, 'fuente', 40); P.B(c, c + 40, 56, 56, 'fuenteC', 120); P.lugar('Plaza Mayor', c, c + 60);
  P.casa(c - 270, 1330, 540, 460, { pisos: 3, e: 4, puertas: { s: null, o: [2] }, techo: 'azotea', cofres: 3, dorado: true, nombre: 'Castillo' });
  const casas = [[1290, 1290, 440, 380, 2, { s: [1], e: null }], [2680, 1290, 440, 380, 2, { s: [-2], o: null }], [1290, 1800, 340, 320, 1, { e: null, n: null }], [2790, 1800, 340, 320, 1, { o: null, s: null }],
    [1290, 2320, 440, 380, 2, { e: null, s: [1] }], [1290, 2800, 340, 320, 1, { e: null, n: null }], [2660, 2760, 450, 380, 2, { o: null, s: [1] }], [1980, 2720, 440, 380, 2, { s: null, o: null }], [2760, 2300, 360, 340, 1, { o: null, n: null }], [1800, 2330, 300, 280, 1, { e: null, s: null }]];
  casas.forEach(([x, y, w, h, p, pu], k) => P.casa(x, y, w, h, { pisos: p, e: k % 3 === 2 ? 4 : 6, puertas: pu, techo: k % 2 ? 'gy' : 'gx', alto: 110 }));
  let k = 0; for (const [x, y] of [[1900, 2080], [1960, 2210], [2500, 2080], [2500, 2420]]) P.B(x, y, 170, 56, 'puesto', 36, 0, { v: k++ });
  for (const [x, y] of [[1830, 1500], [2560, 1560], [2120, 2560], [2560, 2620]]) P.B(x, y, 70, 70, 'barril', 46); P.B(2360, 2560, 130, 80, 'carro', 54); P.B(1800, 1950, 60, 60, 'pozo', 44); P.B(2600, 2000, 40, 40, 'arbol', 260); P.B(1240, 2240, 40, 40, 'arbol', 260);
  P.cofre(1860, 1720, 0, 0); P.suelto(2200, 1960); P.suelto(2560, 1760); P.suelto(1860, 2700);
  // fuera: una granja en cada esquina, molino, campos y catapultas
  const granja = (ex, ey, n) => {
    const X = (v) => (ex ? L - v : v), Y = (v) => (ey ? L - v : v), CX = (v, w) => (ex ? L - v - w : v), CY = (v, h) => (ey ? L - v - h : v);
    P.casa(CX(560, 420), CY(120, 370), 420, 370, { pisos: 2, e: n % 2 ? 6 : 3, puertas: ey ? { n: [0], s: null } : { s: null, o: null }, techo: 'gx', alto: 110, nombre: ['Granja de los Rojos', 'Granja vieja', 'Aserradero', 'Granja del molino'][n] });
    P.casa(CX(120, 330), CY(600, 460), 330, 460, { e: 8, puertas: { n: null, s: null }, techo: 'gy', alto: 130, muebles: false, ventanas: 0.2 });
    P.B(X(230), Y(760), 80, 80, 'heno', 50); P.B(X(230), Y(860), 80, 80, 'heno', 50); P.B(X(330), Y(860), 80, 80, 'heno', 96, 0);
    if (n % 2) { P.B(X(640), Y(720), 170, 170, 'molino', 330); P.B(X(500), Y(900), 130, 80, 'carro', 54); } else { P.casa(CX(560, 320), CY(640, 300), 320, 300, { e: 3, puertas: { n: null, o: null, e: null }, techo: 'gx' }); P.B(X(500), Y(1040), 130, 100, 'carro', 54); }
    P.B(X(1300), Y(420), 120, 100, 'catapulta', 60); P.B(X(1500), Y(250), 90, 90, 'heno', 50); P.B(X(1700), Y(560), 200, 56, 'muro', 70); P.B(X(420), Y(1500), 56, 200, 'muro', 70); P.B(X(300), Y(1750), 90, 90, 'heno', 50); P.B(X(700), Y(1700), 130, 80, 'carro', 54);
    P.suelto(X(1200), Y(700)); P.suelto(X(700), Y(1300)); P.cofre(X(1650), Y(330), 0, ey ? -1.57 : 1.57); P.cofre(X(330), Y(1640), 0, ex ? 3.14 : 0);
  };
  granja(0, 0, 0); granja(1, 1, 1); granja(1, 0, 2); granja(0, 1, 3);
  P.reparte(58, (x, y) => P.arbol(x, y), { mg: 80, si: (x, y) => x < a - 220 || x > b + 220 || y < a - 220 || y > b + 220 });
  P.reparte(14, (x, y) => P.B(x, y, 110 + az() * 60, 90 + az() * 40, 'roca', 54 + az() * 34), { mg: 100, si: (x, y) => x < a - 240 || x > b + 240 || y < a - 240 || y > b + 240 });
  return P;
}

// ============================================================
//  LABERINTO: setos altos (no se saltan), claros con casitas,
//  torres para mirar por encima y un templo en el centro
// ============================================================
function laberinto() {
  const P = new Plano(19), C = 220, N = 20, T = 40, az = P.az, c = L / 2;
  const claros = [[0, 0, 3, 3], [17, 0, 3, 3], [0, 17, 3, 3], [17, 17, 3, 3], [7, 7, 6, 6], [4, 3, 3, 3], [13, 3, 3, 3], [3, 13, 3, 3], [14, 13, 3, 3], [9, 1, 3, 3], [8, 16, 3, 3], [0, 8, 3, 3], [17, 9, 3, 3]];
  const claro = (i, j) => claros.findIndex(([x, y, w, h]) => i >= x && j >= y && i < x + w && j < y + h);
  const E = Array.from({ length: N }, () => Array(N).fill(true)), S = Array.from({ length: N }, () => Array(N).fill(true)), visto = Array.from({ length: N }, () => Array(N).fill(false));
  const pila = [[1, 1]]; visto[1][1] = true;
  while (pila.length) {
    const [i, j] = pila[pila.length - 1], v = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b, a, b]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N && !visto[x][y]);
    if (!v.length) { pila.pop(); continue; }
    const [x, y, a, b] = v[Math.floor(az() * v.length)]; if (a === 1) E[i][j] = false; else if (a === -1) E[x][y] = false; else if (b === 1) S[i][j] = false; else S[x][y] = false; visto[x][y] = true; pila.push([x, y]);
  }
  // más caminos de los justos (que no haya callejones largos) y los claros, despejados
  const tipo = () => { const q = az(); return q < 0.3 ? 0 : q < 0.42 ? 56 : 138; };
  const muroE = E.map((col, i) => col.map((m, j) => (i === N - 1 || (claro(i, j) >= 0 && claro(i, j) === claro(i + 1, j)) ? 0 : m ? tipo() : 0)));
  const muroS = S.map((col, i) => col.map((m, j) => (j === N - 1 || (claro(i, j) >= 0 && claro(i, j) === claro(i, j + 1)) ? 0 : m ? tipo() : 0)));
  // los trozos seguidos de la misma altura se juntan (hasta 4)
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N;) { const z = muroE[i][j]; if (!z) { j++; continue; } let k = j; while (k < N && muroE[i][k] === z && k - j < 4) k++; P.B((i + 1) * C, (j + k) / 2 * C, T, (k - j) * C + T, 'setoB', z); j = k; }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N;) { const z = muroS[i][j]; if (!z) { i++; continue; } let k = i; while (k < N && muroS[k][j] === z && k - i < 4) k++; P.B((i + k) / 2 * C, (j + 1) * C, (k - i) * C + T, T, 'setoB', z); i = k; }
  // TEMPLO: tres escalones gigantes con rampas a los cuatro lados y un tejado sobre columnas
  const q = [[1000, 44], [760, 88], [520, 132]];
  q.forEach(([w, z], k) => { P.B(c, c, w, w, 'grada', z, k ? q[k - 1][1] : 0, { v: k }); for (const [dx, dy, f] of [[0, -1, 'y+'], [0, 1, 'y-'], [-1, 0, 'x+'], [1, 0, 'x-']]) { const d = w / 2 + 42; P.B(c + dx * d, c + dy * d, dx ? 84 : 180, dx ? 180 : 84, 'gradaE', z, k ? q[k - 1][1] : 0, { f, zb: k ? q[k - 1][1] : 0 }); } });
  for (const p of [-1, 1]) for (const s of [-1, 1]) { P.B(c + p * 210, c + s * 210, 44, 44, 'columna', 132 + 150, 132); P.B(c + p * 210, c + s * 74, 44, 44, 'columna', 132 + 150, 132); }
  P.B(c, c, 500, 500, 'losaT', 132 + 168, 132 + 150); P.B(c, c, 520, 520, 'ct', 132 + 168 + 120, 132 + 168, { f: 'gy', zb: 132 + 168, e: 9 }); P.B(c, c, 90, 60, 'altar', 30, 0, { s: 132 }); P.cofre(c - 90, c, 132, 3.14, 1); P.cofre(c + 90, c, 132, 0, 1); P.lugar('Templo', c, c);
  P.B(c - 440, c - 440, 60, 60, 'estatua', 150); P.B(c + 440, c + 440, 60, 60, 'estatua', 150); P.B(c - 440, c + 440, 60, 60, 'estatua', 150); P.B(c + 440, c - 440, 60, 60, 'estatua', 150);
  // casitas en los claros (y una torre con escalera de mano junto a cada una de las grandes)
  claros.slice(5).forEach(([i, j, w, h], k) => {
    const x = i * C, y = j * C, grande = k < 4;
    if (grande) { P.casa(x + 110, y + 130, 440, 390, { pisos: 2, e: [3, 0, 5, 1][k], puertas: { s: null, o: null }, techo: k % 2 ? 'gy' : 'gx', cofres: 2, alto: 110, nombre: ['Casa de las Rosas', 'Casa del Búho', 'Casa del Jardinero', 'Casa Embrujada'][k] }); return; }
    P.casa(x + 60, y + 70, 340, 320, { e: [1, 5, 3, 0][k - 4], puertas: { s: null, e: null }, techo: 'gx', alto: 100 });
    P.B(x + 520, y + 500, 130, 130, 'torreta', 262); P.mano(x + 520, y + 435, 0, 1, 262); P.cofre(x + 520, y + 510, 262, -1.57, k % 2); P.suelto(x + 520, y + 180); P.lugar('Torre', x + 520, y + 500);
  });
  // cofres y cosas escondidas por los pasillos
  let n = 0; for (let k = 0; k < 400 && n < 16; k++) { const i = Math.floor(az() * N), j = Math.floor(az() * N), x = (i + 0.5) * C, y = (j + 0.5) * C; if (claro(i, j) >= 0 || !P.libre(x, y, 34) || P.cofres.some((o) => Math.hypot(o.x - x, o.y - y) < 420)) continue; P.cofre(x, y, 0, Math.floor(az() * 4) * 1.57); n++; }
  for (n = 0; n < 18;) { const x = (Math.floor(az() * N) + 0.5) * C, y = (Math.floor(az() * N) + 0.5) * C; if (P.libre(x, y, 30)) { P.suelto(x, y); n++; } }
  for (const [x, y] of [[330, 330], [L - 330, L - 330], [L - 330, 330], [330, L - 330]]) P.B(x, y, 0, 0, 'nada', 0); P.cajas = P.cajas.filter((r) => r.t !== 'nada');
  P.reparte(26, (x, y, k) => P.B(x, y, k % 2 ? 26 : 30, k % 2 ? 26 : 30, k % 2 ? 'farolillo' : 'maceta', k % 2 ? 110 : 46), { mg: 60 });
  return P;
}

// ============================================================
//  MONTAÑA: relieve de verdad. Una cima nevada con un refugio,
//  aldeas de chalés, un lago, un aserradero y torres de vigía
// ============================================================
function montana() {
  const P = new Plano(5), az = P.az, paso = 88, n = L / paso + 1, c = L / 2;
  // ruido suave
  const T = Array.from({ length: 24 * 24 }, () => az()), ru = (x, y, f) => { x = x / f + 50; y = y / f + 50; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = (q) => q * q * (3 - 2 * q), t = (a, b) => T[((b % 24 + 24) % 24) * 24 + ((a % 24 + 24) % 24)]; const a = t(i, j), b = t(i + 1, j), d = t(i, j + 1), e = t(i + 1, j + 1); return a + (b - a) * s(u) + (d - a) * s(v) + (a - b - d + e) * s(u) * s(v); };
  const cima = { x: 2280, y: 2060 }, lago = { x: 3350, y: 2650, w: 900, h: 700 };
  const bruto = (x, y) => {
    let h = 30 + ru(x, y, 520) * 120 + ru(x + 900, y, 210) * 46;
    const d = Math.hypot(x - cima.x, (y - cima.y) * 1.08), k = Math.max(0, 1 - d / 1330), an = Math.atan2(y - cima.y, x - cima.x);
    h += 640 * k ** 1.25 * (0.86 + 0.2 * Math.sin(an * 5 + d * 0.004) + 0.12 * ru(x, y, 150));
    const d2 = Math.hypot(x - 3300, y - 1150); h += 210 * Math.max(0, 1 - d2 / 620) ** 1.2; const d3 = Math.hypot(x - 1050, y - 3150); h += 230 * Math.max(0, 1 - d3 / 640) ** 1.2;
    const dl = Math.hypot((x - lago.x) / (lago.w / 2), (y - lago.y) / (lago.h / 2)); if (dl < 1.75) h *= Math.max(0, Math.min(1, (dl - 1) / 0.75)) ** 0.9; return h;
  };
  // llanos para las casas: el terreno se aplana alrededor
  const llanos = [];
  const llano = (x, y, w, h, extra = 110) => { const z = ent(bruto(x + w / 2, y + h / 2)); llanos.push({ x: x + w / 2, y: y + h / 2, a: w / 2 + 40, b: h / 2 + 40, m: extra * 1.6, z }); return z; };
  const H = (x, y) => { let h = bruto(x, y), pt = 0, sm = 0, mx = 0; for (const q of llanos) { const dx = Math.max(0, Math.abs(x - q.x) - q.a), dy = Math.max(0, Math.abs(y - q.y) - q.b), d = Math.hypot(dx, dy); if (d >= q.m) continue; let k = 1 - d / q.m; k = k * k * (3 - 2 * k); sm += k * q.z; pt += k; mx = Math.max(mx, k); } if (pt > 0) h += (sm / pt - h) * mx; return Math.max(0, h); };
  const sitios = [];
  const pon = (x, y, w, h, op) => { sitios.push([x, y, w, h, op, llano(x, y, w, h)]); };
  pon(cima.x - 230, cima.y - 210, 460, 400, { pisos: 2, e: 3, puertas: { s: null, o: null }, techo: 'gx', cofres: 2, dorado: true, alto: 120, nombre: 'Refugio de la cima' });
  // una aldea en cada esquina y chalés sueltos por la ladera
  const V = [[560, 420, 440, 390, 2, { s: null, o: null }], [140, 640, 340, 330, 1, { e: null, n: null }], [1080, 220, 340, 320, 1, { s: null, o: null }],
    [L - 960, L - 800, 440, 390, 2, { s: null, o: null }], [L - 450, L - 1000, 340, 330, 1, { o: null, s: null }], [L - 1390, L - 520, 340, 320, 1, { n: null, e: null }],
    [L - 980, 400, 440, 390, 2, { s: null, e: null }], [L - 460, 660, 340, 330, 1, { o: null, n: null }], [L - 1400, 200, 340, 320, 1, { s: null, e: null }],
    [540, L - 820, 440, 390, 2, { s: null, e: null }], [120, L - 1010, 340, 330, 1, { e: null, s: null }], [1070, L - 520, 340, 320, 1, { n: null, o: null }],
    [1180, 1650, 340, 330, 1, { o: null, s: null }], [2050, 780, 440, 380, 2, { n: null, s: null }], [2100, 3340, 440, 380, 2, { n: null, s: null }], [3560, 1560, 340, 320, 1, { o: null, s: null }], [380, 2050, 440, 380, 2, { e: null, s: null }]];
  V.forEach(([x, y, w, h, p, pu], k) => pon(x, y, w, h, { pisos: p, e: k % 5 === 1 ? 4 : 3, puertas: pu, techo: k % 2 ? 'gy' : 'gx', cofres: p, alto: 116, nombre: { 0: 'Aldea Alta', 3: 'Aldea del Lago', 6: 'Aldea del Pinar', 9: 'Aldea del Valle', 13: 'Aserradero', 14: 'Venta del Camino', 16: 'Casa del Leñador' }[k] || null }));
  const torres = [[1500, 1120], [3050, 1080], [1040, 3100], [2900, 3300]]; const zt = torres.map(([x, y]) => llano(x - 60, y - 60, 120, 120, 70));
  P.esquinas.forEach((q) => llano(q.x - 100, q.y - 100, 200, 200, 130));
  const h = []; let max = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = ent(H(i * paso, j * paso)); h.push(v); if (v > max) max = v; }
  P.terreno = { paso, nx: n, ny: n, h, max }; P.altura = (x, y) => { const gx = Math.max(0, Math.min(n - 1.001, x / paso)), gy = Math.max(0, Math.min(n - 1.001, y / paso)), i = Math.floor(gx), k = Math.floor(gy), u = gx - i, v = gy - k, a = h[k * n + i], b = h[k * n + i + 1], d = h[(k + 1) * n + i], e = h[(k + 1) * n + i + 1]; return u + v <= 1 ? a + (b - a) * u + (d - a) * v : e + (d - e) * (1 - u) + (b - e) * (1 - v); };
  P.agua.push({ x: lago.x, y: lago.y, w: lago.w * 0.8, h: lago.h * 0.8 }); P.lugar('Lago', lago.x, lago.y);
  // cimiento de piedra debajo de cada casa (por si el terreno baja un poco) y la casa encima
  const cimiento = (x, y, w, hh, z) => { let mn = z; for (const [a, b] of [[x, y], [x + w, y], [x, y + hh], [x + w, y + hh]]) mn = Math.min(mn, P.altura(a, b)); P.B(x + w / 2, y + hh / 2, w, hh, 'cimiento', z, Math.min(z - 6, mn - 20)); };
  sitios.forEach(([x, y, w, hh, op, z]) => { cimiento(x, y, w, hh, z); P.casa(x, y, w, hh, { ...op, z }); });
  torres.forEach(([x, y], k) => { const z = zt[k]; P.B(x, y, 130, 130, 'torreta', z + 250, z - 20, {}); P.mano(x, y + 65, 0, -1, z + 250, z); P.cofre(x, y - 10, z + 250, 1.57, k % 2); });
  // embarcadero, leña del aserradero, rocas y pinos
  P.B(lago.x - 330, lago.y, 300, 90, 'muelleM', 16); P.cofre(lago.x - 220, lago.y, 16, 3.14, 1); const zA = P.altura(1950, 1000); P.B(1930, 900, 80, 220, 'leños', 60, 0, { s: zA }); P.B(2600, 940, 80, 220, 'leños', 60, 0, { s: P.altura(2600, 940) });
  P.reparte(46, (x, y, k) => { const w = 90 + az() * 100, d = 80 + az() * 70, z = P.altura(x, y); P.B(x, y, w, d, 'roca', 46 + az() * 60, -26, { s: z }); }, { mg: 120 });
  P.reparte(120, (x, y) => P.arbol(x, y), { mg: 62, si: (x, y) => P.altura(x, y) < 430 });
  P.reparte(12, (x, y) => P.cofre(x, y, P.altura(x, y), Math.floor(az() * 4) * 1.57), { mg: 90 }); P.reparte(22, (x, y) => P.suelto(x, y, P.altura(x, y)), { mg: 50 });
  return P;
}

// ------------------------------------------------------------
const MAPAS = {
  montana: { nombre: 'Montaña', crear: montana, tema: { cielo: '#cfe4f7', cieloArriba: '#2f74c0', horizonte: '#eef6fb', montes: 0x7f95a8, suelo: '#6f9a58', nieblaCerca: 60, nieblaLejos: 260, sol: [0.55, 0.7, 0.4], luz: 0xfff1da } },
  muralla: { nombre: 'Muralla', crear: muralla, tema: { cielo: '#ffe2bd', cieloArriba: '#4b86c8', horizonte: '#ffe9cc', montes: 0x86906a, suelo: '#8db36a', nieblaCerca: 60, nieblaLejos: 250, sol: [0.75, 0.5, 0.3], luz: 0xffdca8 } },
  laberinto: { nombre: 'Laberinto', crear: laberinto, tema: { cielo: '#e6d9ff', cieloArriba: '#5d49b8', horizonte: '#ffdfec', montes: 0x7f70a6, suelo: '#b9ab92', nieblaCerca: 45, nieblaLejos: 220, sol: [0.45, 0.6, -0.5], luz: 0xffe3cc } },
  ciudad: { nombre: 'Ciudad', crear: ciudad, tema: { cielo: '#cfe3f2', cieloArriba: '#3d7fc4', horizonte: '#f3ead9', montes: 0x8b97a6, suelo: '#77797d', nieblaCerca: 60, nieblaLejos: 250, sol: [0.6, 0.65, -0.4], luz: 0xfff0d2 } },
};

function construirMapa(id) {
  const def = MAPAS[id], P = def.crear(), libre = (x, y, m) => P.libre(x, y, m) || P.esquinas.some((q) => Math.hypot(q.x - x, q.y - y) < 150);
  // sitios de salida cuando se juega todos contra todos: repartidos por todo el mapa
  const salidas = P.esquinas.map((q) => ({ ...q }));
  for (const [r, k0, m] of [[1780, 0.13, 12], [1050, 0.4, 7]]) for (let k = 0; k < m; k++) {
    const a = k0 + k * Math.PI * 2 / m; let x = L / 2 + Math.cos(a) * r, y = L / 2 + Math.sin(a) * r; x = Math.max(200, Math.min(L - 200, x)); y = Math.max(200, Math.min(L - 200, y));
    for (let d = 0; d < 420; d += 24) { let ok = false; for (let q = 0; q < 12 && !ok; q++) { const px = x + Math.cos(q * 0.524) * d, py = y + Math.sin(q * 0.524) * d; if (px > 120 && py > 120 && px < L - 120 && py < L - 120 && libre(px, py, 48) && !salidas.some((s) => Math.hypot(s.x - px, s.y - py) < 340)) { salidas.push({ x: ent(px), y: ent(py) }); ok = true; } } if (ok) break; }
  }
  for (const s of salidas) s.z = ent(P.alt(s.x, s.y)); for (const q of P.esquinas) q.z = ent(P.alt(q.x, q.y));
  if (P.terreno) for (const c of P.cofres) { const h = ent(P.alt(c.x, c.y)); if ((c.z || 0) < h && h - (c.z || 0) < 40) c.z = h; }      // ningún cofre medio enterrado en una cuesta
  return { id, nombre: def.nombre, ancho: L, alto: L, cajas: P.cajas, escaleras: P.escaleras, agua: P.agua, terreno: P.terreno, tema: def.tema, cofres: P.cofres, sueltos: P.sueltos, esquinas: P.esquinas, salidas, lugares: P.lugares, casas: P.casas, calles: P.calles };
}

module.exports = { MAPAS, construirMapa, L };
