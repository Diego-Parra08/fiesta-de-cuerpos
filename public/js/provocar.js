// ============================================================
//  provocar.js — Gestos para picar al otro equipo
// ------------------------------------------------------------
//  Son como los emotes de avatar3d-gestos.js, pero duran lo que haga
//  falta (la presentación del fútbol).
//  J: juntas · te: segundos desde que empezó · k: entrada/salida · u: muñeco
// ============================================================
import { THREE, geo, pieza, hacerMaterial, S } from './avatar3d.js';
import { EMOTAR, mano, pie, gesto, expresion, deCabeza, dirCabeza } from './avatar3d-gestos.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), P2 = Math.PI * 2;
const cl = (x) => Math.max(0, Math.min(1, x)), suave = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;
const golpe = (f) => Math.pow(Math.abs(Math.cos(f * Math.PI)), 0.55);          // 1 = tocando… 0 = lejos, con parada seca

// un móvil en la mano derecha (para llamar a la ambulancia)
function movil(u, ver) {
  if (!u.movil) { if (!ver) return; const g = new THREE.Group(); g.userData.vivo = true; u.J.munecaD.add(g); const M = (c, o) => hacerMaterial(u.calidad, c, o); pieza(g, geo('movilC', () => new THREE.BoxGeometry(0.022, 0.25, 0.125)), M(0x16181f, { rugoso: 0.3 }), 0, 0, 0); pieza(g, geo('movilP', () => new THREE.BoxGeometry(0.003, 0.215, 0.105)), M(0x7fd8ff, { brillo: 0x3aa8e0 }), 0.0125, 0, 0); g.position.set(0.02, -0.11, -0.045); g.rotation.set(0.1, 1.45, 0); u.movil = g; }
  u.movil.visible = ver;
}

export const PROVOCAR = {
  // el puño contra la palma: ¡pam, pam!
  machacar(J, te, k, u) {
    const f = te * 1.9, c = golpe(f), pega = Math.max(0, c - 0.75) * 4;
    J.pecho.rotation.z = (-0.12 - pega * 0.07) * k; J.torso.rotation.y = 0.1 * k; J.cabeza.rotation.set(Math.sin(te * 3) * 0.12 * k, 0, (-0.05 - pega * 0.12) * k); J.raiz.position.y = (-0.03 - pega * 0.015) * k;
    pie(J, 0, 0.05, 0, -0.07); pie(J, 1, -0.04, 0, 0.07);
    mano(J, 0, V(0.32, 0.05 - pega * 0.015, -0.055), V(-0.2, -0.7, -1), V(0.55, 0.7, 0.45), V(-0.1, 0.1, 1), k); gesto(u, 0, 'plana');
    mano(J, 1, V(0.3 - (1 - c) * 0.12, 0.09 + (1 - c) * 0.09, 0.1 + (1 - c) * 0.24), V(-0.4, -0.2, 1), V(0.35, 0, -1), V(-0.2, -1, 0), k); gesto(u, 1, 'puno');
    expresion(u, { enfado: k * 0.85 }, te);
  },
  // ¡una para cada uno!
  peinetas(J, te, k, u) {
    const b = te * 5.2; J.cabeza.rotation.set(Math.sin(b / 2) * 0.16 * k, 0, 0.08 * k); J.pecho.rotation.x = Math.sin(b / 2) * 0.07 * k; J.raiz.position.y = (-0.03 + Math.abs(Math.sin(b / 2)) * 0.03) * k; pie(J, 0, 0, 0, -0.06); pie(J, 1, 0, 0, 0.06);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, a = Math.sin(b + (i ? Math.PI : 0)); mano(J, i, V(0.38 + a * 0.06, 0.25 + a * 0.09, s * 0.2), V(-0.1, -1, s * 0.7), V(0.05, 1, s * 0.12), V(-1, 0, 0), k); gesto(u, i, 'medio'); }
    expresion(u, { boca: k * (0.45 + Math.sin(te * 14) * 0.15), cejasArriba: k }, te);
  },
  // corte de mangas de los de toda la vida
  mangas(J, te, k, u) {
    const f = (te % 1.7) / 1.7, z = f < 0.24 ? 0 : f < 0.34 ? suave((f - 0.24) / 0.1) : f < 0.86 ? 1 : 1 - suave((f - 0.86) / 0.14), tem = z === 1 ? Math.sin(te * 38) * 0.012 * Math.max(0, 1 - (f - 0.34) * 3) : 0;
    J.torso.rotation.y = lerp(-0.25, 0.22, z) * k; J.pecho.rotation.z = lerp(0.08, -0.12, z) * k; J.cabeza.rotation.z = lerp(0.1, -0.05, z) * k; J.raiz.position.y = (-0.04 * (1 - z)) * k; pie(J, 0, 0.06, 0, -0.06); pie(J, 1, -0.05, 0, 0.06);
    mano(J, 1, V(lerp(0.2, 0.33, z), lerp(-0.17, 0.33, z) + tem, lerp(0.3, 0.11, z)), V(0.25, -1, 0.35), V(lerp(0.6, 0.05, z), lerp(-0.6, 1, z), 0), V(-1, 0, lerp(-1, 0, z)), k); gesto(u, 1, 'puno');
    mano(J, 0, V(lerp(0.16, 0.24, z), lerp(0.22, 0.12, z), lerp(-0.34, 0.03, z)), V(-0.1, -0.5, -1), V(0.35, 0.1, 1), V(0.2, -1, 0), k); gesto(u, 0, 'plana');
    expresion(u, { enfado: k * z * 0.6, boca: k * (1 - z) * 0.3 }, te);
  },
  // "te estoy viendo": de mis ojos a los tuyos
  teveo(J, te, k, u) {
    const f = (te % 1.5) / 1.5, z = f < 0.35 ? 0 : f < 0.47 ? suave((f - 0.35) / 0.12) : f < 0.88 ? 1 : 1 - suave((f - 0.88) / 0.12), lado = Math.sin(te * 1.6) * 0.16;
    J.pecho.rotation.z = -0.2 * k; J.cuello.rotation.z = -0.1 * k; J.cabeza.rotation.set(0, lado * k, 0.1 * k); J.torso.rotation.y = 0.12 * k; J.raiz.position.y = -0.05 * k; pie(J, 0, 0.08, 0, -0.03); pie(J, 1, -0.07, 0, 0.05);
    const o = deCabeza(J, 0.255, 0.02, 0.05), T = o.clone().lerp(V(0.5, 0.2, 0.1 - lado * 0.4), z), de = dirCabeza(J, -1, 0.15, -0.1).lerp(V(1, 0.02, -lado), z);
    mano(J, 1, T, V(-0.1, -0.7, 1), de, z < 0.5 ? V(0, -0.3, -1) : V(0, -1, 0), k); gesto(u, 1, 'indice');
    mano(J, 0, V(0.03, -0.17, -0.235), V(-0.35, 0.1, -1), V(0.5, -0.5, 0.6), V(0.1, 0, 1), k); gesto(u, 0, 'puno');
    expresion(u, { enfado: k * 0.45 }, te);
  },
  // se burla llorando como un bebé
  lloron(J, te, k, u) {
    const hip = Math.max(0, Math.sin(te * 8)) ** 2, r = te * 7;
    J.pecho.rotation.z = (-0.1 + hip * 0.09) * k; J.cabeza.rotation.set(Math.sin(te * 4) * 0.16 * k, 0, (0.1 + hip * 0.1) * k); J.raiz.position.y = (-0.05 + hip * 0.025) * k; pie(J, 0, 0, 0, 0.03, 0); pie(J, 1, 0, 0, -0.03, 0);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, deCabeza(J, 0.195 + Math.sin(r + i) * 0.008, 0.005 + Math.cos(r + i * 2) * 0.018, s * (0.085 + Math.sin(r + i * 2) * 0.014)), V(0.15, -0.6, s), dirCabeza(J, -0.6, 0.3, -s * 0.7), dirCabeza(J, -0.7, -0.3, 0.6 * s), k); gesto(u, i, 'puno'); }
    expresion(u, { llanto: k, boca: k * (0.95 + hip * 0.35), parpados: k }, te);
  },
  // ¡qué brazos!
  biceps(J, te, k, u) {
    const c = te * 0.75, q = Math.floor(c) % 2, f = c % 1, z = suave(f / 0.25), a = lerp(q ? -1 : 1, q ? 1 : -1, z), tem = f > 0.25 ? Math.sin(te * 30) * 0.01 : 0;       // a: -1 enseña el izquierdo, 1 el derecho
    J.torso.rotation.y = -a * 0.32 * k; J.cabeza.rotation.set(0, a * -0.75 * k, 0.05 * k); J.pecho.rotation.z = 0.1 * k; J.raiz.position.y = -0.02 * k; pie(J, 0, 0, 0, -0.08); pie(J, 1, 0, 0, 0.08);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, v = cl(0.5 + a * s * 0.5); mano(J, i, V(lerp(0.1, 0.02, v), lerp(-0.08, 0.42, v) + tem, s * lerp(0.36, 0.3, v)), V(0.05, lerp(0.1, 0.0, v), s), V(0, lerp(-1, 0.4, v), -s * lerp(0.2, 0.9, v)), V(lerp(0, -0.2, v), lerp(0, -1, v), -s), k); gesto(u, i, 'puno'); }
    expresion(u, { cejasArriba: k, boca: k * (Math.abs(a) > 0.9 ? 0.12 : 0.4) }, te);
  },
  // ¡gallinas!
  gallina(J, te, k, u) {
    const f = te * 2.6, al = Math.abs(Math.sin(f * Math.PI)), pic = Math.max(0, Math.sin(te * 9)) ** 3, q = Math.floor(f) % 2, su = Math.sin((f % 1) * Math.PI);
    J.raiz.position.y = (-0.13 + al * 0.05) * k; J.cadera.rotation.z = -0.1 * k; J.pecho.rotation.z = -0.32 * k; J.cuello.rotation.z = (-0.1 - pic * 0.35) * k; J.cabeza.rotation.set(0, Math.sin(te * 2.6) * 0.45 * k, (0.35 + pic * 0.2) * k); J.torso.rotation.y = Math.sin(te * 2.6) * 0.12 * k;
    pie(J, q, 0.09 * su, 0.12 * su * k, 0, -0.2 * su); pie(J, 1 - q, 0, 0, 0);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, V(0.09, 0.07 + al * 0.03, s * 0.215), V(-0.35, -0.75 + al * 1.5, s), V(-0.2, 0.75, -s * 0.4), V(0, 0, -s), k); gesto(u, i, 'puno'); }
    expresion(u, { boca: k * (0.2 + pic * 0.9), cejasArriba: k * 1.2, ojazos: k * 0.85 }, te);
  },
  // qué aburrimiento
  bostezo(J, te, k, u) {
    const f = (te % 2.6) / 2.6, b = suave(f / 0.3) * (1 - suave((f - 0.62) / 0.2)), pal = Math.abs(Math.sin(te * 9)) * 0.045;
    J.pecho.rotation.z = 0.2 * b * k; J.cabeza.rotation.set(0.14 * k, 0, 0.26 * b * k); J.torso.rotation.y = 0.12 * k; J.cadera.rotation.x = 0.06 * k; J.raiz.position.y = -0.01 * k;
    mano(J, 1, deCabeza(J, 0.225 + pal, -0.1, 0.055), V(0.1, -0.8, 1), dirCabeza(J, 0.05, 0.35, -1), dirCabeza(J, -1, 0, 0), k); gesto(u, 1, 'plana');
    mano(J, 0, V(lerp(0.05, -0.08, b), lerp(-0.2, 0.72, b), lerp(-0.26, -0.3, b)), V(-0.3, 0.1, -1), V(0, lerp(-1, 1, b), -0.2), V(0, 0, 1), k); gesto(u, 0, b > 0.5 ? 'puno' : 'plana');
    expresion(u, { boca: k * (0.12 + b * 1.35), parpados: b > 0.25 ? k : 0 }, te);
  },
  // los pulgares en las orejas: ñañañaña
  orejas(J, te, k, u) {
    const a = Math.sin(te * 6), d = Math.sin(te * 15) * 0.35;
    J.pecho.rotation.z = -0.16 * k; J.pecho.rotation.x = a * 0.1 * k; J.cabeza.rotation.set(a * 0.3 * k, 0, 0.12 * k); J.raiz.position.y = (-0.05 + Math.abs(a) * 0.045) * k; pie(J, 0, 0, a > 0 ? a * 0.07 : 0, -0.05); pie(J, 1, 0, a < 0 ? -a * 0.07 : 0, 0.05);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, deCabeza(J, 0.0, -0.03, s * 0.225), V(0, -0.15, s), dirCabeza(J, d * 0.4, 0.8, s * (0.75 + d * 0.5)), dirCabeza(J, 1, 0, 0), k); gesto(u, i, 'abierta'); }
    expresion(u, { boca: k * (0.75 + Math.sin(te * 12) * 0.25), cejasArriba: k * 1.3 }, te);
  },
  // de espaldas, señalándose la espalda con los pulgares
  espalda(J, te, k, u) {
    const g = suave(te / 0.45) * k, b = Math.sin(te * 6.5), m = suave((te - 0.35) / 0.3) * k; J.raiz.rotation.y = Math.PI * 0.94 * g;
    J.raiz.position.y = (-0.02 + Math.abs(b) * 0.02) * k; J.pecho.rotation.z = -0.05 * k; J.torso.rotation.y = 0.12 * m; J.cabeza.rotation.set(0, 0.95 * m, 0.08 * m); pie(J, 0, 0, 0, -0.05); pie(J, 1, 0, 0, 0.05);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, V(0.06 - b * 0.05, 0.26, s * 0.27), V(0.1, -0.5, s), V(0.05, 0.1, -s), V(0, -1, 0), m); gesto(u, i, 'pulgar'); }
    expresion(u, { cejasArriba: k, boca: k * 0.3 }, te);
  },
  // venid, venid…
  venid(J, te, k, u) {
    const f = Math.max(0, Math.sin(te * 8)), g = f * 0.95;
    J.torso.rotation.y = 0.3 * k; J.pecho.rotation.z = 0.08 * k; J.cabeza.rotation.set(-0.1 * k, -0.2 * k, (0.14 - f * 0.1) * k); J.raiz.position.y = -0.02 * k; pie(J, 0, 0.09, 0, -0.03); pie(J, 1, -0.08, 0, 0.06);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, V(0.42 - g * 0.05, 0.1 + g * 0.05, s * 0.2), V(-0.2, -1, s * 0.3), V(1 - g, 0.1 + g, 0), V(-g, 1 - g * 0.6, 0), k); gesto(u, i, 'plana'); }
    expresion(u, { cejasArriba: k, boca: k * 0.25 }, te);
  },
  // "¿ambulancia? id viniendo"
  ambulancia(J, te, k, u) {
    const h = Math.sin(te * 11), dg = Math.sin(te * 3.2);
    J.cabeza.rotation.set(0.24 * k, -0.1 * k, (0.02 + Math.sin(te * 5) * 0.06) * k); J.torso.rotation.y = 0.12 * k; J.pecho.rotation.z = -0.05 * k; J.cadera.rotation.x = 0.05 * k;
    mano(J, 1, deCabeza(J, 0.03, -0.075, 0.2), V(0.35, -1, 0.75), dirCabeza(J, 0.05, 1, -0.15), dirCabeza(J, 0, 0.1, -1), k); gesto(u, 1, 'abierta'); movil(u, k > 0.3);
    mano(J, 0, V(0.46, 0.14 + dg * 0.03, -0.12 + dg * 0.12), V(-0.1, -1, -0.5), V(1, 0.02, dg * 0.3), V(0, -1, 0), k); gesto(u, 0, 'indice');
    expresion(u, { boca: k * (0.3 + Math.max(0, h) * 0.5), cejasArriba: k * 0.8 }, te);
  },
  // se sopla las uñas y les saca brillo en el pecho
  chupado(J, te, k, u) {
    const f = (te % 2.2) / 2.2, z = f < 0.4 ? 0 : f < 0.52 ? suave((f - 0.4) / 0.12) : f < 0.88 ? 1 : 1 - suave((f - 0.88) / 0.12), fr = Math.sin(te * 17) * 0.035;
    J.pecho.rotation.z = 0.08 * k; J.cadera.rotation.x = 0.07 * k; J.torso.rotation.y = 0.15 * k; J.cabeza.rotation.set(0.1 * k, 0.16 * z * k, (0.12 - z * 0.12) * k); J.raiz.position.y = -0.01 * k; pie(J, 0, 0.05, 0, -0.02); pie(J, 1, -0.03, 0, 0.05);
    mano(J, 1, V(0.2, 0.08 + fr * 0.4, 0.04 + fr).lerp(deCabeza(J, 0.3, -0.09, 0.07), z), V(-0.1, -0.7, 1), V(lerp(-0.1, 0.1, z), lerp(0.2, 1, z), lerp(-1, -0.2, z)), V(-1, 0, 0.1), k); gesto(u, 1, 'puno');
    mano(J, 0, V(0.03, -0.17, -0.235), V(-0.35, 0.1, -1), V(0.5, -0.5, 0.6), V(0.1, 0, 1), k); gesto(u, 0, 'puno');
    expresion(u, { boca: k * (z > 0.8 ? 0.42 : 0.05), cejasArriba: k * 0.9, parpados: z < 0.3 ? k : 0 }, te);
  },
  // ¡iiiaaa! (con patada)
  karate(J, te, k, u) {
    const f = (te % 1.9) / 1.9, p = f < 0.45 ? 0 : f < 0.56 ? suave((f - 0.45) / 0.11) : f < 0.74 ? 1 : 1 - suave((f - 0.74) / 0.16), a = f * P2 * 1.6, c = 1 - p;
    J.raiz.position.y = (-0.1 * c + 0.0) * k; J.raiz.rotation.z = 0.2 * p * k; J.torso.rotation.y = lerp(0.35, -0.45, p) * k; J.pecho.rotation.z = -0.05 * k; J.cabeza.rotation.set(0, lerp(-0.3, 0.35, p) * k, -0.05 * k);
    pie(J, 0, -0.02, 0, -0.03); if (p > 0.02) { J.musloD.rotation.set(-0.12, 0, 1.75 * p * k); J.rodillaD.rotation.z = -(1 - p) * 1.4; J.tobilloD.rotation.z = 0.25; } else pie(J, 1, -0.2, 0, 0.1);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, q = a + (i ? 0 : Math.PI); mano(J, i, V(0.34 + Math.cos(q) * 0.09 * c, 0.16 + Math.sin(q) * 0.14 * c + p * 0.05, s * lerp(0.14, 0.24, p)), V(-0.3, -0.7, s), V(0.45, 1, -s * 0.15), V(0.1, 0, -s), k); gesto(u, i, 'plana'); }
    expresion(u, { boca: k * (0.12 + p * 1.2), enfado: k * c * 0.3 }, te);
  },
};
// CONCENTRADOS (primeros planos). Duran 1,5 s "de guion": los ojos se clavan en la cámara hacia el segundo 0,75
const fijo = (te) => Math.sin(te * 1.7) * 0.008;
export const CONCENTRAR = {
  // con la cabeza gacha, la levanta despacio
  alza(J, te, k, u) { const z = suave(te / 0.75); J.pecho.rotation.z = lerp(-0.22, -0.06, z); J.cabeza.rotation.set(0, 0, lerp(-0.62, -0.03, z) + fijo(te)); expresion(u, { ceno: 1, parpados: te < 0.42 ? 1 : 0 }, te); },
  // los ojos cerrados… y los abre de golpe
  abre(J, te, k, u) { const z = suave((te - 0.6) / 0.12); J.pecho.rotation.z = -0.05; J.cabeza.rotation.set(0.03, 0, lerp(-0.16, -0.04, z) + fijo(te)); expresion(u, { ceno: 1, parpados: te < 0.66 ? 1 : 0 }, te); },
  // de perfil, y gira la cara de un latigazo
  gira(J, te, k, u) { const z = suave((te - 0.52) / 0.2); J.torso.rotation.y = lerp(0.35, 0.05, z); J.cabeza.rotation.set(0, lerp(0.85, 0.02, z), -0.03 + fijo(te)); expresion(u, { ceno: 1 }, te); },
  // aprieta el puño delante de la cara
  puno(J, te, k, u) { const z = suave((te - 0.12) / 0.5), tem = te > 0.62 ? Math.sin(te * 60) * 0.004 : 0; J.pecho.rotation.z = -0.08; J.cabeza.rotation.set(0, -0.06, lerp(-0.2, -0.06, z) + fijo(te)); mano(J, 1, V(lerp(0.3, 0.27, z), lerp(0.0, 0.235, z) + tem, 0.17 + tem), V(0.1, -1, 0.8), V(-0.05, 1, -0.12), V(-1, 0, 0), 1); gesto(u, 1, te > 0.5 ? 'puno' : 'abierta'); expresion(u, { ceno: 1 }, te); },
  // se cruje el cuello a un lado y al otro
  cuello(J, te, k, u) { const a = te < 0.35 ? suave(te / 0.3) * 0.42 : te < 0.7 ? lerp(0.42, -0.36, suave((te - 0.35) / 0.3)) : lerp(-0.36, 0, suave((te - 0.7) / 0.14)); J.pecho.rotation.z = -0.05; J.cabeza.rotation.set(a, a * 0.2, -0.05 + fijo(te)); expresion(u, { ceno: 1, parpados: te < 0.74 && te > 0.1 ? 1 : 0 }, te); },
  // quieto como una estatua para el cara a cara
  mira(J, te, k, u) { J.pecho.rotation.z = -0.12; J.cabeza.rotation.set(Math.sin(te * 50) * 0.004, 0, 0.0 + fijo(te)); expresion(u, { ceno: 1 }, te); },
  // de brazos cruzados (la foto de equipo)
  cruzado(J, te, k, u) { const r = Math.sin(te * 2.4) * 0.012; J.pecho.rotation.z = 0.05 + r; J.cabeza.rotation.set(0, 0, -0.1 - r); pie(J, 0, 0, 0, -0.07); pie(J, 1, 0, 0, 0.07); J.raiz.position.y = -0.02; mano(J, 0, V(0.235, 0.085, 0.13), V(0.1, -0.7, -1), V(-0.1, 0.1, 1), V(-1, 0, 0), 1); mano(J, 1, V(0.275, 0.045, -0.13), V(0.1, -0.7, 1), V(-0.2, 0.2, -1), V(-1, 0, 0), 1); gesto(u, 0, 'plana'); gesto(u, 1, 'plana'); expresion(u, { ceno: 1 }, te); },
};
Object.assign(EMOTAR, Object.fromEntries(Object.entries(CONCENTRAR).map(([id, f]) => ['cn_' + id, f])));
Object.assign(EMOTAR, Object.fromEntries(Object.entries(PROVOCAR).map(([id, f]) => ['pr_' + id, (J, te, k, u) => { movil(u, false); f(J, te, k, u); }])));
EMOTAR.pr_risa = EMOTAR.burla;

// Cada jugador, su manera de concentrarse; y el equipo entero, un gesto para picar. Con la misma semilla sale lo mismo en todos los móviles
export const CARAS = ['alza', 'abre', 'gira', 'puno', 'cuello'], JUNTOS = ['machacar', 'mangas', 'peinetas', 'teveo', 'venid'];
export const caraDe = (semilla, k) => 'cn_' + CARAS[(semilla + k * 2) % CARAS.length];
export const juntos = (semilla, num) => 'pr_' + JUNTOS[(semilla + num * 2) % JUNTOS.length];
