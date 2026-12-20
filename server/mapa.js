// ============================================================
//  server/mapa.js — Convierte un "mapa" (datos) en cuerpos de Matter.js
// ------------------------------------------------------------
//  Un mapa es solo un objeto con listas de cosas:
//    ancho, alto         tamaño del campo
//    setas  [{x,y,r}]    obstáculos redondos que REBOTAN fuerte
//    cajas  [{x,y,w,h}]  obstáculos rectangulares fijos
//    muros  [{x,y,w,h,eje,amplitud,periodo,fase}]  muros que se mueven
//    zonas  [{tipo:'hielo'|'barro', x,y,w,h}]       suelos especiales
//    aceleradores [{x,y,w,h,ang}]   flechas que te lanzan (ang en radianes)
//    trampolines  [{x,y,r}]         te hacen saltar muy alto
//    portales     [{a:{x,y}, b:{x,y}, r}]  entras por uno y sales por el otro
//    paredes      [{x,y,w,h}]  (opcional) bordes a medida, p. ej. con hueco para porterías
//  Este archivo sirve para TODOS los modos (el fútbol lo reutilizará).
// ============================================================

const Matter = require('matter-js');
const { Bodies, Body, Composite } = Matter;
const { fisica } = require('./compartido');
const { FIS, posMuro, dentro } = fisica;

const CAT = { PARED: 0x0001, JUGADOR: 0x0002, BALON: 0x0004 };
CAT.TODO = CAT.PARED | CAT.JUGADOR | CAT.BALON;

class MundoMapa {
  constructor(motor, mapa) {
    this.mapa = mapa;
    this.motor = motor;
    const mundo = motor.world;
    this.pared = (extra = {}) => ({
      isStatic: true, label: 'pared', friction: 0, restitution: FIS.REBOTE_PARED,
      collisionFilter: { category: CAT.PARED }, ...extra,
    });

    // Bordes: los del mapa si los trae (fútbol), o 4 rectángulos gordos alrededor
    const G = 200, W = mapa.ancho, H = mapa.alto;
    this.cuerposBorde = [];
    this.ponerParedes(mapa.paredes || [
      { x: W / 2, y: -G / 2, w: W + 2 * G, h: G },
      { x: W / 2, y: H + G / 2, w: W + 2 * G, h: G },
      { x: -G / 2, y: H / 2, w: G, h: H + 2 * G },
      { x: W + G / 2, y: H / 2, w: G, h: H + 2 * G },
    ]);
    for (const s of mapa.setas || []) {
      Composite.add(mundo, Bodies.circle(s.x, s.y, s.r, this.pared({ label: 'seta', restitution: FIS.REBOTE_SETA })));
    }
    for (const c of mapa.cajas || []) {
      Composite.add(mundo, Bodies.rectangle(c.x, c.y, c.w, c.h, this.pared()));
    }
    this.muros = (mapa.muros || []).map((m) => {
      const b = Bodies.rectangle(m.x, m.y, m.w, m.h, this.pared({ label: 'muro' }));
      Composite.add(mundo, b);
      return { def: m, cuerpo: b };
    });
    this.esperaPortal = new Map(); // cuerpo -> segundos hasta poder usar otro portal
  }

  // Cambia los bordes (el fútbol lo usa cuando una portería se hace más grande)
  ponerParedes(lista) {
    for (const b of this.cuerposBorde) Composite.remove(this.motor.world, b);
    this.cuerposBorde = lista.map((p) => Bodies.rectangle(p.x, p.y, p.w, p.h, this.pared()));
    Composite.add(this.motor.world, this.cuerposBorde);
  }

  // Mover los muros a su sitio en el instante t (segundos de partida)
  actualizar(t, dt) {
    for (const m of this.muros) {
      // updateVelocity=true: así Matter sabe que se mueve y empuja con fuerza
      Body.setPosition(m.cuerpo, posMuro(m.def, t), true);
    }
    for (const [c, s] of this.esperaPortal) {
      if (s - dt <= 0) this.esperaPortal.delete(c); else this.esperaPortal.set(c, s - dt);
    }
  }

  /**
   * Si el cuerpo está dentro de un portal, lo teletransporta al otro extremo.
   * Devuelve {desde, hasta} si ha pasado, o null.
   */
  portal(cuerpo, radio) {
    if (this.esperaPortal.has(cuerpo)) return null;
    for (const p of this.mapa.portales || []) {
      for (const [entra, sale] of [[p.a, p.b], [p.b, p.a]]) {
        if (!dentro({ x: entra.x, y: entra.y, r: p.r * 0.7 }, cuerpo.position.x, cuerpo.position.y)) continue;
        // Sale por el otro portal, desplazado en la dirección en la que iba
        const v = cuerpo.velocity;
        const rap = Math.hypot(v.x, v.y) || 1;
        const dist = p.r + radio + 4;
        Body.setPosition(cuerpo, { x: sale.x + (v.x / rap) * dist, y: sale.y + (v.y / rap) * dist });
        this.esperaPortal.set(cuerpo, 0.6);
        return { desde: entra, hasta: sale };
      }
    }
    return null;
  }

  // Rozamiento del balón según el suelo (en el hielo resbala, en el barro se frena)
  rozamientoBalon(x, y) {
    for (const z of this.mapa.zonas || []) {
      if (dentro(z, x, y)) return z.tipo === 'hielo' ? 0.003 : z.tipo === 'barro' ? 0.06 : 0.012;
    }
    return 0.012;
  }

  // Las flechas también empujan el balón
  empujeBalon(x, y) {
    for (const a of this.mapa.aceleradores || []) {
      if (dentro(a, x, y)) return { x: Math.cos(a.ang) * 0.7, y: Math.sin(a.ang) * 0.7 };
    }
    return null;
  }
}

module.exports = { MundoMapa, CAT };
