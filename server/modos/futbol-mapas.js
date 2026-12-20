// ============================================================
//  server/modos/futbol-mapas.js — Los 3 mapas del fútbol
// ------------------------------------------------------------
//  Cada mapa se describe con posiciones RELATIVAS (0 a 1) del
//  campo, así sirve para los 3 tamaños (1c1, 3c3 y 5c5).
//  Solo se describe la mitad: la otra mitad se crea "girando"
//  cada cosa 180º alrededor del centro (espejo). Así el campo
//  es justo para los dos equipos.
//  Si algo lleva "centro: true", está en el centro y no se duplica.
// ============================================================

const MAPAS = {
  champinon: {
    nombre: 'Estadio Champiñón',
    desc: 'Setas que rebotan, pilares, flechas y trampolines.',
    setas: [{ x: 0.22, y: 0.2, r: 48 }, { x: 0.22, y: 0.8, r: 48 }],
    cajas: [{ x: 0.4, y: 0.32, w: 70, h: 70 }],
    aceleradores: [{ x: 0.5, y: 0.09, w: 200, h: 64, ang: 0 }],
    trampolines: [{ x: 0.08, y: 0.1, r: 40 }],
  },
  hielo: {
    nombre: 'Pista de Hielo',
    desc: 'El centro resbala, hay barro delante de las porterías y muros que se mueven.',
    zonas: [
      { tipo: 'hielo', x: 0.5, y: 0.5, w: 0.42, h: 0.62, centro: true },
      { tipo: 'barro', x: 0.1, y: 0.5, w: 0.09, h: 0.4 },
    ],
    muros: [{ x: 0.24, y: 0.5, w: 26, h: 0.2, eje: 'y', amplitud: 0.24, periodo: 5 }],
    setas: [{ x: 0.36, y: 0.1, r: 40 }],
    aceleradores: [{ x: 0.2, y: 0.1, w: 64, h: 170, ang: Math.PI / 2 }],
  },
  laberinto: {
    nombre: 'Laberinto Loco',
    desc: 'Portales que teletransportan el balón, cajas, un muro móvil en el centro y flechas.',
    portales: [
      { a: { x: 0.3, y: 0.14 }, b: { x: 0.7, y: 0.86 }, r: 46, soloBalon: true, centro: true },
      { a: { x: 0.3, y: 0.86 }, b: { x: 0.7, y: 0.14 }, r: 46, soloBalon: true, centro: true },
    ],
    muros: [{ x: 0.5, y: 0.5, w: 26, h: 0.22, eje: 'y', amplitud: 0.26, periodo: 5, centro: true }],
    cajas: [{ x: 0.24, y: 0.33, w: 60, h: 60 }],
    setas: [{ x: 0.45, y: 0.3, r: 34 }],
    aceleradores: [{ x: 0.35, y: 0.5, w: 64, h: 150, ang: -Math.PI / 2 }],
    trampolines: [{ x: 0.08, y: 0.1, r: 40 }],
  },
};

// Tamaños del campo según el formato
const TAMANOS = {
  pequeno: { ancho: 1300, alto: 700, porteria: 95 },    // 1 contra 1
  mediano: { ancho: 1700, alto: 850, porteria: 115 },   // 3 contra 3
  grande: { ancho: 2100, alto: 1000, porteria: 135 },   // 5 contra 5
};

/** Convierte la descripción relativa en un mapa con píxeles de verdad. */
function construirMapa(id, tam) {
  const def = MAPAS[id];
  const W = tam.ancho, H = tam.alto;
  const px = (o) => ({ ...o, x: o.x * W, y: o.y * H });
  // Las medidas menores que 1 son fracciones del campo; las mayores, píxeles
  const medida = (v, total) => (v <= 1 ? v * total : v);
  const espejo = (o) => ({ ...o, x: W - o.x, y: H - o.y });
  const conEspejo = (lista, transformar) => {
    const r = [];
    for (const o of lista || []) {
      const a = transformar(o);
      r.push(a);
      if (!o.centro) r.push(espejarExtra(espejo(a)));
    }
    return r;
  };
  // Al girar 180º, las flechas apuntan al revés y los muros van a contrapié
  const espejarExtra = (o) => {
    const c = { ...o };
    if (c.ang !== undefined) c.ang = c.ang + Math.PI;
    if (c.periodo !== undefined) c.fase = (c.fase || 0) + Math.PI;
    return c;
  };

  return {
    id,
    nombre: def.nombre,
    ancho: W,
    alto: H,
    setas: conEspejo(def.setas, px),
    cajas: conEspejo(def.cajas, px),
    zonas: conEspejo(def.zonas, (o) => ({ ...px(o), w: medida(o.w, W), h: medida(o.h, H) })),
    aceleradores: conEspejo(def.aceleradores, px),
    trampolines: conEspejo(def.trampolines, px),
    muros: conEspejo(def.muros, (o) => ({ ...px(o), h: medida(o.h, H), amplitud: medida(o.amplitud, H) })),
    portales: (def.portales || []).map((p) => ({
      r: p.r, soloBalon: p.soloBalon,
      a: { x: p.a.x * W, y: p.a.y * H }, b: { x: p.b.x * W, y: p.b.y * H },
    })),
  };
}

module.exports = { MAPAS, TAMANOS, construirMapa };
