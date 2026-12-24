// ============================================================
//  server/modos/combate.js — EL COMBATE en primera persona
// ------------------------------------------------------------
//  Lo que comparten «Captura la bandera» y el «Battle royale»:
//  las armas, los disparos (con rebobinado por el retraso de la
//  red), las flechas, la espada, el daño y las muertes.
//  Cada modo hereda de Combate y dice:
//    · arma(j)       -> { id, A (datos), m: { c, r } } que lleva en la mano, o null
//    · conCuchillo(j)-> si lleva la espada
//    · rivales(a, b) -> si se pueden hacer daño
//    · alMorir(vic)  -> soltar la bandera, el inventario…
//    · rayo(...)     -> hasta dónde llega una bala (paredes, burbujas…)
// ============================================================

const { fps, bandera: comp } = require('../compartido');
const { BAN, direccion, rayoMapa, rayoJugador, FLECHA, posFlecha } = comp;
const { envolver } = fps;

const R = BAN.R;
const AYUDA_APUNTAR = 4;         // px extra de "radio" al disparar (poquito: hay que apuntar de verdad)
const CABEZA = 52;               // por encima de esta altura (desde los pies) es un tiro en la cabeza
const REBOBINAR = 350;           // ms: lo máximo que se retrocede para comprobar un disparo (por la red)
const VIDA = 100;

// Armas: daño por bala, cadencia (disparos/s), cargador, reserva, recarga (s),
// dispersión (rad), alcance (px), velocidad al moverte, perdigones.
//   semi: un disparo por cada pulsación (las demás, manteniendo pulsado)
//   mira: aumento al APUNTAR (x veces) · cabeza: multiplicador en la cabeza
const ARMAS = {
  rifle:    { nombre: 'Rifle', dano: 15, cadencia: 8, cargador: 30, reserva: 120, recarga: 1.9, disp: 0.022, alcance: 2400, eficaz: 1100, vel: 1.0, mira: 1.6, cabeza: 1.6, desc: 'Equilibrado. Bueno a media distancia.' },
  arco:     { nombre: 'Arco', dano: 95, cadencia: 1.6, cargador: 1, reserva: 24, recarga: 0.55, disp: 0, alcance: 3000, vel: 1.05, mira: 1.4, cabeza: 1.5, tensa: true, desc: 'Mantén para tensar y suelta para lanzar. Silencioso; la flecha cae un poco.' },
  sniper:   { nombre: 'Sniper', dano: 85, cadencia: 0.75, cargador: 5, reserva: 20, recarga: 2.6, disp: 0.05, dispMira: 0.0005, alcance: 4000, vel: 0.9, mira: 4, cabeza: 2, semi: true, desc: 'Apunta con la mira: a la cabeza, mata de un tiro. Sin mira no aciertas.' },
  escopeta: { nombre: 'Escopeta', dano: 13, cadencia: 1.15, cargador: 6, reserva: 30, recarga: 2.4, disp: 0.13, alcance: 640, vel: 1.0, perdigones: 8, caida: true, mira: 1.25, cabeza: 1.2, semi: true, desc: 'Brutal de cerca, inútil de lejos.' },
  subfusil: { nombre: 'Subfusil', dano: 11, cadencia: 12, cargador: 36, reserva: 144, recarga: 1.7, disp: 0.045, alcance: 1500, eficaz: 550, vel: 1.08, mira: 1.35, cabeza: 1.5, desc: 'Muy rápido de cerca, se abre de lejos.' },
  pistolas: { nombre: 'Pistolas dobles', dano: 24, cadencia: 7, cargador: 24, reserva: 120, recarga: 1.4, disp: 0.03, alcance: 1500, eficaz: 700, vel: 1.12, mira: 1.3, cabeza: 1.6, semi: true, desc: 'Un tiro por toque: cuanto más rápido le des, mejor. Corres más.' },
  ballesta: { nombre: 'Ballesta', dano: 78, cadencia: 0.9, cargador: 1, reserva: 15, recarga: 1.5, disp: 0.004, alcance: 3000, vel: 1.0, atraviesa: true, mira: 2, cabeza: 1.5, semi: true, desc: 'Virotes que atraviesan a dos enemigos en fila.' },
  minigun:  { nombre: 'Minigun', dano: 10, cadencia: 20, cargador: 120, reserva: 240, recarga: 3.6, disp: 0.055, alcance: 1800, eficaz: 750, vel: 0.72, arranque: 0.35, mira: 1.25, cabeza: 1.3, desc: 'Lluvia de balas, pero pesa (vas lento) y tarda en arrancar.' },
};
// La espada (por dentro se sigue llamando 'cuchillo'). golpe: cuánto tarda la hoja en pasar por delante;
// punta: hasta dónde llega desde donde estés en ese momento (la estocada ya te ha llevado hacia delante)
const CUCHILLO = { dano: 70, espalda: 100, alcance: 85, cono: 0.75, recarga: 0.6, golpe: 0.14, punta: 44 };

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const azar = (l) => l[Math.floor(Math.random() * l.length)];

class Combate {
  constructor() { this.eventos = []; this.flechas = []; this.idFlecha = 0; this.jugadores = new Map(); this.tReaparecer = 5; }

  // ---- lo que cambia según el modo ----
  arma() { return null; }
  conCuchillo() { return false; }
  rivales(a, b) { return a !== b && a.equipo !== b.equipo; }
  alMorir() {}
  rayo(ox, oy, oz, d, max) { return rayoMapa(this.mapa, ox, oy, oz, d, max); }

  // ============================================================
  //  Daño
  // ============================================================
  // ang: hacia dónde empuja el golpe (para que el cuerpo reaccione y caiga hacia ese lado)
  danar(vic, ata, dano, como, cabeza = false, ang = null) {
    if (vic.muerto > 0 || vic.proteccion > 0) return;
    if (ata && ata !== vic && !this.rivales(ata, vic)) return;   // sin fuego amigo
    if (vic.escudo > 0) { const q = Math.min(vic.escudo, dano); vic.escudo -= q; dano -= q; }
    vic.vida -= dano;
    vic.ultimoDano = ata ? ata.id : null;
    if (ata) {
      ata.stats.aciertos++;
      if (ata.pot.marcar > 0) vic.marcado = 8;
      if (ata.pot.pegamento > 0) vic.lento = 2;
    }
    if (ang === null) ang = ata && ata !== vic ? Math.atan2(vic.y - ata.y, vic.x - ata.x) : vic.giro + Math.PI;
    this.eventos.push({ t: 'herido', id: vic.id, de: ata ? ata.id : null, d: Math.round(dano), x: r1(vic.x), y: r1(vic.y), z: r1(vic.z), cb: cabeza ? 1 : 0, a: r2(ang), como });
    if (cabeza && ata) ata.stats.cabezas++;
    if (vic.vida <= 0) this.matar(vic, ata, como, cabeza, ang);
  }

  matar(vic, ata, como, cabeza = false, ang = null) {
    vic.corte = null;
    vic.vida = 0;
    vic.muerto = this.tReaparecer;
    vic.stats.muertes++;
    const corta = vic.racha || 0;   // la racha que tenía la víctima (¡se la han cortado!)
    vic.racha = 0;
    let racha = 0;
    if (ata && ata !== vic) {
      ata.stats.bajas++; if (como === 'sniper') ata.stats.sniper++; if (como === 'cuchillo') ata.stats.cuchilladas++; if (como === 'arco' || como === 'ballesta') ata.stats.flechazos++;
      ata.racha = (ata.racha || 0) + 1; racha = ata.racha;
      ata.stats.mejorRacha = Math.max(ata.stats.mejorRacha, racha);
    }
    const primera = !this.hayBajas && !!ata && ata !== vic;
    if (primera) this.hayBajas = true;
    this.alMorir(vic, ata, como);
    this.eventos.push({ t: 'baja', id: vic.id, de: ata ? ata.id : null, como, racha, corta, primera, cb: cabeza ? 1 : 0, x: r1(vic.x), y: r1(vic.y), z: r1(vic.z),
      // s: número al azar para que todos los móviles vean la misma forma de caer
      a: r2(ang ?? vic.giro + Math.PI), r: r2(vic.giro), s: Math.floor(Math.random() * 1000) });
  }

  // ============================================================
  //  Disparar (en 3D: cuenta hacia dónde miras, también arriba y abajo)
  // ============================================================
  // dónde estaba cada rival cuando el que dispara lo vio en su pantalla
  dondeEstaba(o, cuando) {
    const h = o.previo;
    if (!cuando || !h.length || h[0].t > cuando) return cuando && h.length ? h[0] : o;
    for (let k = h.length - 1; k >= 0; k--) if (h[k].t <= cuando) {
      const a = h[k], b = h[k + 1]; if (!b) return o;
      const f = (cuando - a.t) / Math.max(1, b.t - a.t);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
    }
    return o;
  }

  gastar(j, A, m) {
    if (!(j.pot.infinita > 0)) m.c--;
    j.cdDisparo = 1 / (A.cadencia * (j.pot.rafaga > 0 ? 2 : 1));
    j.stats.disparos++;
  }

  disparar(j) {
    const ar = this.arma(j); if (!ar) return; const { id: nombreArma, A, m } = ar;
    if (m.c <= 0) { this.recargar(j); return; }
    this.gastar(j, A, m);
    const n = A.perdigones || 1;
    const lineas = [];
    // quieto y apuntando se acierta más; corriendo o en el aire, menos
    const corre = Math.hypot(j.vx, j.vy) > 2.5;
    let disp = j.apunta ? (A.dispMira ?? A.disp * 0.35) : A.disp * (corre ? 1.35 : 1);
    if (j.suelo === null && !j.esc) disp = Math.max(disp, 0.02) * 1.6;
    const cuando = j.entrada.tv ? Math.max(Date.now() - REBOBINAR, Math.min(Date.now(), j.entrada.tv)) : 0;
    const ox = j.x, oy = j.y, oz = j.z + BAN.OJO;
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * 6.28, rad = Math.sqrt(Math.random()) * disp;
      const d = direccion(j.giro + Math.cos(ang) * rad, j.incl + Math.sin(ang) * rad);
      const pared = this.rayo(ox, oy, oz, d, A.alcance, j);
      if (this.balaCosas) this.balaCosas(j, ox, oy, oz, d, pared, A.dano);
      // enemigos que corta el rayo, del más cercano al más lejano
      const tocados = [];
      for (const o of this.jugadores.values()) {
        if (o === j || o.muerto > 0 || !this.rivales(o, j)) continue;
        const q = this.dondeEstaba(o, cuando);
        const t = rayoJugador(ox, oy, oz, d, q.x, q.y, q.z, R * 0.78 + AYUDA_APUNTAR, BAN.ALTO + 4);
        if (t < pared) tocados.push({ o, t, alto: oz + d.z * t - q.z });
      }
      tocados.sort((p, q) => p.t - q.t);
      let fin = pared, ultimo = null;
      for (const { o, t, alto } of tocados.slice(0, A.atraviesa ? 2 : 1)) {
        let dano = A.dano;
        if (A.caida) dano *= Math.max(0.25, 1 - Math.max(0, t - 220) / 420);   // la escopeta pierde fuerza
        else if (A.eficaz && t > A.eficaz) dano *= 0.6;                         // de lejos, menos daño
        const cabeza = alto > CABEZA;
        if (cabeza) dano *= A.cabeza || 1.5;
        this.danar(o, j, dano, nombreArma, cabeza, Math.atan2(d.y, d.x));
        fin = t; ultimo = o.id;
      }
      lineas.push([r2(Math.atan2(d.y, d.x)), r2(Math.asin(d.z)), Math.round(fin), tocados.length ? 1 : 0, ...(nombreArma === 'ballesta' && ultimo ? [ultimo] : [])]);
    }
    this.eventos.push({ t: 'disparo', id: j.id, arma: nombreArma, x: r1(j.x), y: r1(j.y), z: r1(j.z), l: lineas });
    if (m.c <= 0) this.recargar(j);
  }

  recargar(j) {
    const ar = this.arma(j); if (!ar) return; const { A, m } = ar;
    if (j.recargando > 0 || m.r <= 0 || m.c >= A.cargador) return;
    j.recargando = A.recarga; j.recargaDe = ar;
    if (A.recarga > 0.9) this.eventos.push({ t: 'recarga', id: j.id });
  }

  // El arco: una flecha de verdad, que vuela y cae
  lanzarFlecha(j) {
    const ar = this.arma(j); if (!ar) return; const { A, m } = ar, k = Math.min(1, j.tension);
    j.tension = 0;
    if (k < 0.18 || m.c <= 0) return;
    this.gastar(j, A, m);
    const v = FLECHA.VMIN + (FLECHA.VMAX - FLECHA.VMIN) * k, d = direccion(j.giro, j.incl);
    const f = { id: ++this.idFlecha, de: j.id, eq: j.equipo, x: j.x + d.x * 20, y: j.y + d.y * 20, z: j.z + BAN.OJO - 3, vx: d.x * v, vy: d.y * v, vz: d.z * v, t: 0, dano: A.dano * (0.35 + 0.65 * k), cab: A.cabeza };
    this.flechas.push(f);
    this.eventos.push({ t: 'flecha', id: j.id, n: f.id, x: r1(f.x), y: r1(f.y), z: r1(f.z), vx: Math.round(f.vx), vy: Math.round(f.vy), vz: Math.round(f.vz) });
    if (m.c <= 0) this.recargar(j);
  }

  moverFlechas(dt) {
    for (const f of this.flechas) {
      const a = posFlecha(f, f.t); f.t += dt; const b = posFlecha(f, f.t);
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1, d = { x: dx / L, y: dy / L, z: dz / L };
      let fin = this.rayo(a.x, a.y, a.z, d, L + 0.01, this.jugadores.get(f.de)), clava = fin <= L;
      if (b.x < 0 || b.y < 0 || b.x > this.mapa.ancho || b.y > this.mapa.alto || f.t > 4) { f.fuera = true; fin = 0; }
      const dueno = this.jugadores.get(f.de);
      for (const o of this.jugadores.values()) {
        if (o.muerto > 0 || o.id === f.de || o.equipo === f.eq) continue;
        const t = rayoJugador(a.x, a.y, a.z, d, o.x, o.y, o.z, R * 0.8 + 6, BAN.ALTO + 6);
        if (t > L || t > fin) continue;
        const cabeza = a.z + d.z * t - o.z > CABEZA;
        this.danar(o, dueno || null, f.dano * (cabeza ? f.cab : 1), 'arco', cabeza, Math.atan2(d.y, d.x));
        f.fuera = true; this.eventos.push({ t: 'flechaFin', n: f.id, x: r1(a.x + d.x * t), y: r1(a.y + d.y * t), z: r1(a.z + d.z * t), c: 0, o: o.id });
        break;
      }
      if (!f.fuera && clava) { f.fuera = true; this.eventos.push({ t: 'flechaFin', n: f.id, x: r1(a.x + d.x * fin), y: r1(a.y + d.y * fin), z: r1(a.z + d.z * fin), c: 1 }); }
    }
    this.flechas = this.flechas.filter((f) => !f.fuera);
  }

  cuchillada(j) {
    j.cdCuchillo = CUCHILLO.recarga; if (j.proteccion > 0) j.proteccion = 0;
    j.empujon = 0.12; j.vx = Math.cos(j.giro) * 10; j.vy = Math.sin(j.giro) * 10;   // un pasito hacia delante
    // el corte da cuando pasa la hoja, no al pulsar (ver corte)
    j.nCorte = (j.nCorte || 0) + 1; j.corte = { t: CUCHILLO.golpe, x: j.x, y: j.y, giro: j.giro };
    this.eventos.push({ t: 'cuchillo', id: j.id, x: r1(j.x), y: r1(j.y), n: j.nCorte % 2 });
  }

  corte(j) {
    const c = j.corte; j.corte = null;
    let mejor = null, dm = Infinity;
    for (const o of this.jugadores.values()) {
      if (o === j || o.muerto > 0 || !this.rivales(o, j) || Math.abs(o.z - j.z) > 70) continue;
      // vale lo que tenías delante al empezar o lo que alcanza la hoja al final de la zancada
      const toca = (x, y, giro, max) => { const dx = o.x - x, dy = o.y - y; return Math.hypot(dx, dy) <= max && Math.abs(envolver(Math.atan2(dy, dx) - giro)) <= CUCHILLO.cono; };
      if (!toca(c.x, c.y, c.giro, CUCHILLO.alcance + R) && !toca(j.x, j.y, j.giro, CUCHILLO.punta + R)) continue;
      const d = Math.hypot(o.x - j.x, o.y - j.y); if (d < dm) { mejor = o; dm = d; }
    }
    if (!mejor) return;
    this.eventos.push({ t: 'tajo', id: j.id, x: r1(mejor.x), y: r1(mejor.y) });
    // ¿por la espalda? (el rival mira hacia donde vas tú)
    const espalda = Math.abs(envolver(mejor.giro - Math.atan2(mejor.y - j.y, mejor.x - j.x))) < 1.0;
    this.danar(mejor, j, espalda ? CUCHILLO.espalda : CUCHILLO.dano, 'cuchillo');
  }

  // ============================================================
  //  Lo que hace con el arma en cada paso: recargar, disparar, tensar, cortar
  // ============================================================
  manejarArma(j, e, dt) {
    const ar = this.arma(j), espada = this.conCuchillo(j);
    j.cdDisparo = Math.max(0, j.cdDisparo - dt);
    j.cdCuchillo = Math.max(0, j.cdCuchillo - dt);
    if (j.corte && (j.corte.t -= dt) <= 0) this.corte(j);
    if (j.recargando > 0) {       // sigue recargando aunque saques la espada
      j.recargando -= dt;
      if (j.recargando <= 0) { j.recargando = 0; const q = j.recargaDe || ar; if (q && q.m) { const pone = Math.min(q.A.cargador - q.m.c, q.m.r); q.m.c += pone; q.m.r -= pone; } }
    }
    if (e.e && !j.antE && !espada && ar) this.recargar(j);
    j.antE = !!e.e;
    // D = apuntar (mirilla): más puntería y más lento. El móvil manda si está puesto o no
    j.apunta = !!e.d && !espada && !!ar && j.recargando === 0;
    // A = DISPARAR. Nunca se dispara solo: rifle, subfusil y minigun mientras mantienes;
    // pistolas, sniper, escopeta y ballesta, un tiro por pulsación; el arco, al soltar.
    if (espada) {
      if (e.a && !j.antBc && j.cdCuchillo === 0) this.cuchillada(j);
      j.giroMinigun = 0; j.tension = 0;
    } else if (!ar) { j.giroMinigun = 0; j.tension = 0; } else if (ar.A.tensa) {
      if (e.a && j.recargando === 0 && j.cdDisparo === 0 && ar.m.c > 0) { j.tension = Math.min(1, j.tension + dt / FLECHA.T_TENSAR); j.proteccion = 0; }
      else if (!e.a && j.tension > 0) this.lanzarFlecha(j);
      else if (e.a && !j.antBc && ar.m.c <= 0) this.recargar(j);
    } else if (e.a) {
      if (j.proteccion > 0) j.proteccion = 0;   // si disparas pierdes la protección de reaparecer
      j.giroMinigun = Math.min(1, j.giroMinigun + dt / (ar.A.arranque || 0.001));
      if (!j.antBc) j.gatillo = 0.18;           // si pulsas un pelín antes de tiempo, también vale
      const quiere = ar.A.semi ? j.gatillo > 0 : true;
      if (quiere && j.cdDisparo === 0 && j.recargando === 0 && j.giroMinigun >= 1) { j.gatillo = 0; this.disparar(j); }
    } else j.giroMinigun = Math.max(0, j.giroMinigun - dt * 2);
    j.gatillo = Math.max(0, (j.gatillo || 0) - dt);
    j.antBc = !!e.a;
  }

  // por dónde ha pasado (para comprobar los disparos de quien tiene más retraso)
  recordarPaso(j) { j.previo.push({ t: Date.now(), x: j.x, y: j.y, z: j.z }); if (j.previo.length > 30) j.previo.shift(); }

  // que los jugadores no se atraviesen
  separar() {
    const vivos = [...this.jugadores.values()].filter((j) => j.muerto <= 0);
    for (let i = 0; i < vivos.length; i++) for (let k = i + 1; k < vivos.length; k++) {
      const a = vivos[i], b = vivos[k];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < R * 2 && Math.abs(a.z - b.z) < BAN.ALTO && !a.esc && !b.esc) { const e = (R * 2 - d) / 2; a.x -= (dx / d) * e; a.y -= (dy / d) * e; b.x += (dx / d) * e; b.y += (dy / d) * e; }
    }
  }
}

module.exports = { Combate, ARMAS, CUCHILLO, VIDA, AYUDA_APUNTAR, CABEZA, r1, r2, azar };
