// ============================================================
//  avatar3d-gestos.js — Gestos finos del muñeco 3D
// ------------------------------------------------------------
//  - Cinemática inversa: "pon la mano AQUÍ" (en la cara, en la cadera,
//    juntando las palmas…) y "pon el pie AQUÍ" (pies que no resbalan).
//  - Manos con gesto: abierta, puño, pulgar, índice, gafas…
//  - Expresiones: cejas, boca abierta, ojos cerrados, lágrimas, humo.
//  - Los emotes y los bailes que usan todo esto.
//  Ejes del muñeco: mira hacia +x, arriba +y, su derecha +z.
// ============================================================
import { THREE, geo, pieza, hacerMaterial, esfera, S } from './avatar3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const cl = (x) => Math.max(0, Math.min(1, x));
const suave = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const P2 = Math.PI * 2;

// ------------------------------------------------------------
//  Cinemática inversa
// ------------------------------------------------------------
const BR = 0.285, AB = 0.25, MU = 0.4, PA = 0.39;
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _S = V(), _d = V(), _u = V(), _e = V(), _f = V(), _p = V();

// dos huesos (a, b) desde S hasta T, con el codo/rodilla hacia "polo".
// deja en _u la dirección del primer hueso, en _f la del segundo y devuelve el ángulo
function dosHuesos(T, a, b, polo) {
  _d.copy(T).sub(_S);
  let L = _d.length(); const mx = (a + b) * 0.998, mn = Math.abs(a - b) + 0.02;
  if (L > mx) { _d.multiplyScalar(mx / L); L = mx; } else if (L < mn) { _d.multiplyScalar(mn / (L || 1)); L = mn; }
  const n = _d.clone().normalize();
  _p.copy(polo).addScaledVector(n, -polo.dot(n));
  if (_p.lengthSq() < 1e-6) _p.set(0, 0, 1).addScaledVector(n, -n.z);
  _p.normalize();
  const c = (a * a + L * L - b * b) / (2 * a * L), s = Math.sqrt(Math.max(0, 1 - c * c));
  _u.copy(n).multiplyScalar(c).addScaledVector(_p, s).normalize();
  _e.copy(_u).multiplyScalar(a);
  _f.copy(_d).sub(_e).normalize();
  return Math.acos(Math.max(-1, Math.min(1, _u.dot(_f))));
}
// orientación con -y a lo largo del hueso y +x hacia donde se dobla
function base(u, haciaX, out) {
  _y.copy(u).negate();
  _x.copy(haciaX).addScaledVector(_y, -haciaX.dot(_y));
  if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0).addScaledVector(_y, -_y.x);
  _x.normalize(); _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

// Mano i (0 izquierda, 1 derecha) con la muñeca en T (coordenadas del pecho).
//  polo: hacia dónde apunta el codo · dedos/palma: orientación de la mano
//  k: mezcla con la postura que ya tenía (0..1)
const _mh = new THREE.Matrix4(), _mc = new THREE.Matrix4();
export function mano(J, i, T, polo, dedos = null, palma = null, k = 1, n = 0, T0 = T) {
  const L = i ? 'D' : 'I', s = i ? 1 : -1;
  const h = J['hombro' + L], c = J['codo' + L], m = J['muneca' + L];
  _S.copy(h.position);
  const ang = dosHuesos(T, BR, AB, polo);
  const qh = base(_u, ang > 0.02 ? _f : _p, new THREE.Quaternion());
  const qc = new THREE.Quaternion().setFromAxisAngle(_z.set(0, 0, 1), ang);
  // brazos agrandados (gladiador, gigante…): se corrige lo que se desvía la mano por la escala
  if (n < 4 && h.scale.x > 1.01) {
    _mh.compose(h.position, qh, h.scale).multiply(_mc.compose(c.position, qc, c.scale)); const e = T0.clone().sub(V(0, 0, 0).copy(m.position).applyMatrix4(_mh));
    if (e.length() > 0.006) return mano(J, i, T.clone().addScaledVector(e, 0.9), polo, dedos, palma, k, n + 1, T0);
  }
  let qm = null;
  if (dedos) {
    const f = dedos.clone().normalize(), p = palma.clone().addScaledVector(f, -palma.dot(f)).normalize();
    _y.copy(f).negate(); _z.copy(p).multiplyScalar(-s); _x.crossVectors(_y, _z);
    const des = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    qm = _q.copy(qh).multiply(qc).invert().multiply(des).clone();
  }
  if (k >= 1) { h.quaternion.copy(qh); c.quaternion.copy(qc); if (qm) m.quaternion.copy(qm); }
  else { h.quaternion.slerp(qh, k); c.quaternion.slerp(qc, k); if (qm) m.quaternion.slerp(qm, k); }
}
// un punto dado respecto a la cabeza (centro del cráneo) pasado a coordenadas del pecho
export function deCabeza(J, x, y, z) {
  return V(x, y + 0.15, z).applyQuaternion(J.cabeza.quaternion).add(J.cabeza.position).applyQuaternion(J.cuello.quaternion).add(J.cuello.position);
}
export function dirCabeza(J, x, y, z) { return V(x, y, z).applyQuaternion(J.cabeza.quaternion).applyQuaternion(J.cuello.quaternion); }

// brazo estirado apuntando a una dirección (coordenadas del pecho), codo un poco doblado
export function apuntar(J, i, dir, codo = 0.08, k = 1) {
  const L = i ? 'D' : 'I';
  _q2.setFromUnitVectors(V(0, -1, 0), dir.clone().normalize());
  const h = J['hombro' + L], c = J['codo' + L];
  if (k >= 1) { h.quaternion.copy(_q2); c.rotation.set(0, 0, codo); } else { h.quaternion.slerp(_q2, k); c.quaternion.slerp(_q.setFromAxisAngle(V(0, 0, 1), codo), k); }
}

// Pie i en (x, y, z) respecto al suelo bajo el muñeco (y = altura de la planta).
//  punta: >0 = de puntillas (talón arriba); <0 = punta arriba (apoya el talón) · abre: >0 = la punta mira hacia fuera
export function pie(J, i, x, y, z, punta = 0, abre = 0) {
  const L = i ? 'D' : 'I', s = i ? 1 : -1;
  const mu = J['muslo' + L], ro = J['rodilla' + L], to = J['tobillo' + L];
  const qc = J.cadera.quaternion, inv = qc.clone().invert();
  // de puntillas: el tobillo sube y se adelanta porque gira sobre los dedos
  const lp = 0.13, ay = 0.075 * Math.cos(punta) + (punta > 0 ? lp * Math.sin(punta) : -0.07 * Math.sin(punta) * 0.6);
  const ax = punta > 0 ? lp * (1 - Math.cos(punta)) : 0;
  const T = V(x + ax, y + ay, z + s * 0.092).sub(J.raiz.position).sub(J.cadera.position).applyQuaternion(inv);
  _S.copy(mu.position);
  const ang = dosHuesos(T, MU, PA, V(1, 0, s * abre * 0.6).applyQuaternion(inv));
  // la rodilla se dobla hacia atrás: +x local mira al contrario de la espinilla
  const atras = _f.clone().negate(); if (ang < 0.02) atras.set(1, 0, 0).applyQuaternion(inv);
  base(_u, atras, mu.quaternion);
  ro.quaternion.setFromAxisAngle(V(0, 0, 1), -ang);
  // el pie, plano respecto al suelo (más la punta)
  const mundo = qc.clone().multiply(mu.quaternion).multiply(ro.quaternion).invert();
  to.quaternion.copy(mundo); if (abre) to.quaternion.multiply(_q.setFromAxisAngle(V(0, 1, 0), -s * abre)); to.quaternion.multiply(_q.setFromAxisAngle(V(0, 0, 1), -punta));
}

// ------------------------------------------------------------
//  Manos con gesto
// ------------------------------------------------------------
const cap = (r, l) => geo(`gcap${r}|${l}`, () => new THREE.CapsuleGeometry(r, l, 4, 10));
// piezas de una mano: dedos a lo largo de -y, pulgar hacia +x, palma hacia -s·z
// (todas las piezas se juntan en una sola malla: así 10 muñecos no pesan)
export function piezasMano(gr, mat, s, tipo = 'abierta') {
  const g = geo(`mano-${tipo}-${s}`, () => {
    const tmp = new THREE.Group(); montarMano(tmp, mat, s, tipo); tmp.updateMatrixWorld(true);
    const pos = [], nor = [], uv = [], idx = [], v = V(), nm = new THREE.Matrix3();
    tmp.traverse((o) => {
      if (!o.isMesh) return;
      const G = o.geometry, n0 = pos.length / 3; nm.getNormalMatrix(o.matrixWorld);
      for (let k = 0; k < G.attributes.position.count; k++) {
        v.fromBufferAttribute(G.attributes.position, k).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(G.attributes.normal, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(0, 0);
      }
      for (let k = 0; k < G.index.count; k++) idx.push(G.index.getX(k) + n0);
    });
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(idx); return b;
  });
  return pieza(gr, g, mat, 0, 0, 0);
}
function montarMano(gr, mat, s, tipo) {
  const dedo = (z0, x0, y0, len, dobla, r = 0.0115) => {
    // dos falanges con un pequeño doblez hacia la palma
    const g1 = new THREE.Group(); g1.position.set(x0, y0, z0); g1.rotation.x = s * dobla[0]; gr.add(g1);
    pieza(g1, cap(r, len * 0.42), mat, 0, -len * 0.27, 0);
    const g2 = new THREE.Group(); g2.position.set(0, -len * 0.52, 0); g2.rotation.x = s * dobla[1]; g1.add(g2);
    pieza(g2, cap(r * 0.92, len * 0.38), mat, 0, -len * 0.22, 0);
  };
  const LD = [0.062, 0.07, 0.066, 0.052], XD = [0.033, 0.011, -0.011, -0.032];
  const palma = () => { pieza(gr, esfera(14), mat, 0, -0.045, 0, 0.046, 0.052, 0.021); pieza(gr, esfera(10), mat, 0, -0.012, 0, 0.032, 0.03, 0.025); };
  const pulgar = (rz, ry = 0, l = 0.045, r = 0.014, x = 0.036, y = -0.03) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.rotation.set(0, ry, rz); gr.add(p); pieza(p, cap(r, l), mat, 0, -l * 0.6, 0); return p; };
  const puno = () => {
    pieza(gr, esfera(14), mat, 0, -0.045, -s * 0.008, 0.046, 0.044, 0.034);
    for (let k = 0; k < 4; k++) pieza(gr, cap(0.0125, 0.022), mat, XD[k] * 0.95, -0.075, -s * 0.018, 1, 1, 1, Math.PI / 2, 0, 0);
  };
  switch (tipo) {
    case 'puno': puno(); pulgar(-0.25, 0, 0.034, 0.0135, 0.03, -0.045).rotation.set(s * 1.1, 0, -0.9); break;
    case 'pulgar': {                        // ¡pulgar bien grande y tieso!
      puno();
      pieza(gr, cap(0.0175, 0.05), mat, 0.075, -0.034, 0, 1, 1, 1, 0, 0, Math.PI / 2 + 0.12);
      pieza(gr, esfera(12), mat, 0.108, -0.03, 0, 0.022, 0.0185, 0.019);
      pieza(gr, esfera(10), mat, 0.045, -0.035, 0, 0.022, 0.026, 0.022);
      break;
    }
    case 'indice': puno(); pulgar(0.3, 0, 0.032); dedo(0, XD[0], -0.07, 0.08, [0, 0], 0.0135); break;
    case 'medio': puno(); pulgar(0.1, 0, 0.032); dedo(0, 0.0, -0.075, 0.085, [0, 0], 0.0135); break;
    case 'gafas': {                         // círculo con pulgar e índice y los otros tres abiertos
      palma();
      pieza(gr, geo('aroMano', () => new THREE.TorusGeometry(0.032, 0.0105, 8, 18)), mat, 0.045, -0.085, 0);
      for (let k = 1; k < 4; k++) dedo(0, XD[k], -0.085, LD[k], [-0.15 * k, 0.1]);
      break;
    }
    case 'plana': palma(); for (let k = 0; k < 4; k++) dedo(0, XD[k] * 0.95, -0.086, LD[k] * 1.05, [0.0, 0.03]); pulgar(0.55); break;
    default: palma(); for (let k = 0; k < 4; k++) dedo(0, XD[k], -0.085, LD[k], [0.22 + k * 0.03, 0.35]); pulgar(0.45, 0.0);
  }
}
// cambia el gesto de una mano (null = la mano normal)
export function gesto(u, i, tipo) {
  if (!u.manoBase) return;
  if (!tipo && u.arma && u.arma.mano.visible && (i || u.arma.izq)) tipo = 'puno';      // lleva la espada (o el escudo) en la mano
  u.gestoAhora = u.gestoAhora || [undefined, undefined];
  if (u.gestoAhora[i] === tipo) return;
  u.gestoAhora[i] = tipo;
  const L = i ? 'D' : 'I', mn = u.J['muneca' + L];
  u.manosG = u.manosG || [{}, {}];
  for (const g of Object.values(u.manosG[i])) g.visible = false;
  u.manoBase[i].visible = !tipo;
  if (!tipo) return;
  let g = u.manosG[i][tipo];
  if (!g) {
    g = new THREE.Group(); g.userData.vivo = true; mn.add(g); u.manosG[i][tipo] = g;
    piezasMano(g, u.m.manos, i ? 1 : -1, tipo);
  }
  g.visible = true;
}

// ------------------------------------------------------------
//  Expresiones de la cara
// ------------------------------------------------------------
function hacerExpr(u) {
  const M = (c, o) => hacerMaterial(u.calidad, c, o);
  const g = new THREE.Group(); g.userData.vivo = true; u.J.cabeza.add(g);
  const X = { g }; u.expr = X;
  const en = (y, a, mas = 0) => { const r = 0.158 - Math.max(0, y) * 0.05 - Math.max(0, -y - 0.03) * 0.28 + mas; return [Math.cos(a) * r * 0.97, y + 0.15, Math.sin(a) * r * 0.93]; };
  // boca abierta: labio, hueco oscuro y lengua
  const b = new THREE.Group(); const [bx, by] = en(-0.078, 0, 0.0); b.position.set(bx, by, 0); b.rotation.z = -0.25; g.add(b); X.bocaA = b;
  pieza(b, esfera(18), M(0xb0524e, { rugoso: 0.5 }), 0, 0, 0, 0.012, 0.044, 0.034);
  pieza(b, esfera(18), M(0x2a0a0c, { rugoso: 0.9 }), 0.006, 0, 0, 0.0115, 0.036, 0.027);
  pieza(b, esfera(12), M(0xd9727a, { rugoso: 0.5 }), 0.0125, -0.02, 0, 0.007, 0.013, 0.017);
  // boca de enfado: los dientes apretados y las comisuras hacia abajo
  const be = new THREE.Group(); be.position.set(bx + 0.002, by - 0.002, 0); be.rotation.z = -0.25; g.add(be); X.bocaE = be;
  pieza(be, esfera(16), M(0x3a0f10, { rugoso: 0.8 }), 0, 0, 0, 0.0125, 0.021, 0.046);
  for (let k = -2; k <= 2; k++) for (const y of [0.0075, -0.0065]) pieza(be, geo('diente', () => new THREE.BoxGeometry(0.008, 0.0115, 0.0135)), M(0xf7f3e8, { rugoso: 0.25 }), 0.0095 - Math.abs(k) * 0.0022, y - Math.abs(k) ** 2 * 0.0012, k * 0.0148, 1, 1 - Math.abs(k) * 0.12, 1);
  // cejas gordas de enfado y párpados cerrados (sirven también sobre la foto)
  // ojos como platos (el susto): grandes, blancos y con la pupila pequeña
  X.ojazos = new THREE.Group(); g.add(X.ojazos);
  for (const s of [-1, 1]) { const [x, y, z] = en(0.036, s * 0.35, -0.012), o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = -s * 0.32; X.ojazos.add(o); pieza(o, esfera(20), M(0xffffff, { rugoso: 0.15 }), 0, 0, 0, 0.026, 0.043, 0.04); pieza(o, esfera(14), M(0x5a3a22, { rugoso: 0.2 }), 0.0215, 0, 0, 0.0065, 0.0165, 0.0165); pieza(o, esfera(12), M(0x0c0806, { rugoso: 0.1 }), 0.0255, 0, 0, 0.0045, 0.0095, 0.0095); pieza(o, esfera(8), M(0xffffff, { brillo: 0xffffff }), 0.029, 0.008, 0.006, 0.0025, 0.004, 0.004); }
  X.cejasA = new THREE.Group(); g.add(X.cejasA); for (const s of [-1, 1]) { const [x, y, z] = en(0.102, s * 0.36, 0.004), c = new THREE.Group(); c.position.set(x, y, z); c.rotation.set(s * 0.2, -s * 0.36, 0, 'YXZ'); X.cejasA.add(c); pieza(c, cap(0.0085, 0.045), u.m.pelo, 0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0); }
  X.cejas = new THREE.Group(); g.add(X.cejas); X.parp = new THREE.Group(); g.add(X.parp); X.lag = []; X.humo = [];
  for (const s of [-1, 1]) {
    const c = new THREE.Group(); const [x, y, z] = en(0.078, s * 0.36, 0.006); c.position.set(x, y, z); c.rotation.set(-s * 0.45, -s * 0.36, 0, 'YXZ'); X.cejas.add(c);
    pieza(c, cap(0.0095, 0.05), u.m.pelo, 0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0);
    const [px, py, pz] = en(0.03, s * 0.35, 0.002);
    const p = new THREE.Group(); p.position.set(px, py, pz); p.rotation.y = -s * 0.35; X.parp.add(p);
    pieza(p, esfera(14), u.m.piel, -0.004, 0, 0, 0.013, 0.024, 0.034);
    pieza(p, geo('ojoCerr', () => new THREE.TorusGeometry(0.026, 0.0035, 6, 16, Math.PI * 0.8)), M(0x20130e), 0.0085, 0.012, 0, 1, 0.75, 1, 0, Math.PI / 2, Math.PI * 1.1);
    // lágrimas (dos por ojo)
    for (let k = 0; k < 2; k++) { const l = new THREE.Group(); g.add(l); pieza(l, geo('gota', () => { const q = new THREE.SphereGeometry(0.012, 10, 8); const a = q.attributes.position; for (let n = 0; n < a.count; n++) if (a.getY(n) > 0) { const f = 1 - a.getY(n) / 0.012 * 0.8; a.setX(n, a.getX(n) * f); a.setZ(n, a.getZ(n) * f); a.setY(n, a.getY(n) * 1.8); } q.computeVertexNormals(); return q; }), M(0x6fc3ff, { rugoso: 0.05, brillo: 0x1a4a7a }), 0, 0, 0); X.lag.push({ l, s, k, en }); }
    // humo por las orejas (tres bolitas por lado)
    for (let k = 0; k < 3; k++) { const h = new THREE.Mesh(esfera(10), X.matHumo || (X.matHumo = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }))); g.add(h); X.humo.push({ h, s, k }); }
  }
  return X;
}
const ROJO = new THREE.Color(0xff3a2a);
// e: { boca, enfado, parpados, llanto, humo, ceno (cejas de concentración, sin enseñar los dientes) } (0..1)
export function expresion(u, e, t = 0) {
  const X = u.expr || (e ? hacerExpr(u) : null);
  if (u.real) u.real.cara = e || null;                   // modelos propios: usan sus formas
  if (!X) return;
  const real = !!u.real;
  if (real && u.real.expr) { X.g.scale.setScalar(u.real.expr.esc); X.g.position.set(u.real.expr.x, u.real.expr.y, 0); } else { X.g.scale.setScalar(1); X.g.position.set(0, 0, 0); }
  const ver = (o, v) => { o.visible = v; };
  const boca = e?.boca || 0, enf = e?.enfado || 0, par = e?.parpados || 0, lla = e?.llanto || 0, hum = e?.humo || 0, cen = e?.ceno || 0;
  ver(X.bocaA, boca > 0.05 && !real); if (boca > 0.05) X.bocaA.scale.set(1, boca, 0.75 + boca * 0.25);
  const ap = enf > 0.05 ? enf : cen > 0.05 && !u.conFoto && boca <= 0.05 ? 0.3 : 0; ver(X.bocaE, ap > 0 && !real); if (ap > 0) X.bocaE.scale.set(1, ap, enf > 0.05 ? 1 : 0.8);
  const oj = e?.ojazos || 0; ver(X.ojazos, oj > 0.05 && !real); ver(X.cejasA, oj > 0.05 && u.conFoto && !real); if (oj > 0.05) for (const o of X.ojazos.children) o.scale.set(oj, 0.75 + oj * 0.32, 0.75 + oj * 0.3);
  ver(X.cejas, (enf > 0.05 || cen > 0.05) && !real); ver(X.parp, par > 0.5 && !real && u.conFoto); u.ojosCerrados = par > 0.5;
  if (u.boca) u.boca.visible = boca <= 0.05 && enf < 0.3 && cen <= 0.05;
  if (u.cejas) for (const c of u.cejas) { c.visible = enf <= 0.05 && cen <= 0.05; c.position.y = 0.075 + (e?.cejasArriba || 0) * 0.022; }
  for (const { l, s, k, en } of X.lag) {
    const on = lla > 0.05; ver(l, on); if (!on) continue;
    const f = (t * 1.5 + k * 0.5 + (s > 0 ? 0.23 : 0)) % 1, y = -0.0 - f * 0.17, [x, yy, z] = en(y, s * (0.42 + f * 0.1), 0.012 + f * f * 0.03);
    l.position.set(x, yy, z); l.scale.setScalar(lla * (0.7 + 0.5 * Math.sin(Math.min(1, f * 4) * Math.PI / 2)));
  }
  for (const { h, s, k } of X.humo) {
    const on = hum > 0.05; ver(h, on); if (!on) continue;
    const f = (t * 1.4 + k / 3) % 1; h.position.set(-0.02, 0.17 + f * 0.1, s * (0.17 + f * 0.2)); h.scale.setScalar((0.018 + f * 0.05) * hum * (1 - f * f * 0.6));
  }
  // la cara se pone roja
  if (enf > 0.05 || u.teñida) {
    if (!u.pielBase) u.pielBase = u.m.piel.color.clone();
    if (!u.teñida) { u.pielBase.copy(u.m.piel.color); u.teñida = true; }
    u.m.piel.color.copy(u.pielBase).lerp(ROJO, enf * 0.3);
    if (u.decal) u.decal.material.color.setRGB(1, 1 - enf * 0.45, 1 - enf * 0.5);
    if (enf <= 0.05) u.teñida = false;
  }
}

// ------------------------------------------------------------
//  Accesorios de los bailes (el lazo del vaquero)
// ------------------------------------------------------------
function lazo(u) {
  if (u.lazo) return u.lazo;
  const g = new THREE.Group(); g.userData.vivo = true; u.J.raiz.parent.add(g);
  const mat = hacerMaterial(u.calidad, 0xc99a55, { tela: true });
  const aro = new THREE.Mesh(geo('lazoAro', () => new THREE.TorusGeometry(0.36, 0.0115, 8, 48)), mat);
  const cuerda = new THREE.Mesh(geo('lazoCuerda', () => new THREE.CylinderGeometry(0.0105, 0.0105, 1, 8)), mat);
  const cola = new THREE.Mesh(geo('lazoCola', () => new THREE.CylinderGeometry(0.0105, 0.0105, 0.42, 8)), mat);
  const nudo = new THREE.Mesh(esfera(10), mat); nudo.scale.setScalar(0.024);
  g.add(aro, cuerda, cola, nudo); u.lazo = { g, aro, cuerda, cola, nudo };
  for (const o of g.children) o.castShadow = true;
  return u.lazo;
}
export function quitarAtrezo(u) { if (u.lazo) u.lazo.g.visible = false; if (u.movil) u.movil.visible = false; }

const _a = V(), _b = V();
function entre(o, A, B) { _a.copy(B).sub(A); const L = _a.length(); o.position.copy(A).addScaledVector(_a, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), _a.normalize()); o.scale.set(1, L, 1); }

// ============================================================
//  EMOTES (J: juntas, te: segundos desde que empezó, k: entrada/salida)
// ============================================================
export const EMOTAR = {
  // se duerme de pie, con las manos juntas de almohada
  dormido(J, te, k, u) {
    const r = Math.sin(te * 2.2);
    J.pecho.rotation.x = 0.1 * k; J.pecho.rotation.z = (-0.08 + r * 0.025) * k; J.cadera.rotation.x = 0.03 * k;
    J.cabeza.rotation.set(0.42 * k, 0, -0.16 * k + r * 0.03 * k);
    const a = deCabeza(J, 0.035, -0.17, 0.185), b = deCabeza(J, 0.05, -0.18, 0.235);
    const f = dirCabeza(J, -0.12, 1, -0.05), p = dirCabeza(J, 0, 0, -1);
    mano(J, 1, a, V(0.2, -1, 0.7), f, p, k); mano(J, 0, b, V(0.5, -1, -0.2), f, p.clone().negate().multiplyScalar(-1), k);
    gesto(u, 0, 'plana'); gesto(u, 1, 'plana');
    expresion(u, { parpados: k, boca: 0.16 + 0.14 * Math.max(0, r) }, te);
    J.raiz.position.y = -0.015 * k;
  },
  // enfadado de verdad: puños apretados, pisotones, cara roja y humo por las orejas
  enfadado(J, te, k, u) {
    const tem = Math.sin(te * 46) * 0.012 * k, b = te * 3.2, q = Math.floor(b) % 2, f = b % 1;
    const alza = Math.sin(cl(f / 0.75) * Math.PI) ** 2;
    J.cadera.rotation.z = -0.06 * k; J.pecho.rotation.z = -0.2 * k + tem; J.torso.rotation.y = (q ? 1 : -1) * 0.07 * alza * k;
    J.cabeza.rotation.set(tem * 1.5, Math.sin(te * 9) * 0.07 * k, -0.12 * k);
    J.raiz.position.y = -0.02 * k - (f > 0.75 ? Math.sin((f - 0.75) * 4 * Math.PI) * 0.03 : 0) * k;
    pie(J, q, 0.06 * alza, 0.17 * alza * k, 0.02, -0.15 * alza); pie(J, 1 - q, 0, 0, 0.02);
    const gol = Math.sin(te * 20) * 0.02;
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, V(0.17, -0.03 + gol * (i ? 1 : -1), s * 0.29), V(-0.7, -0.35, s * 0.9), V(1, 0.25, -s * 0.25), V(0, -0.35, -s), k); gesto(u, i, 'puno'); J['hombro' + (i ? 'D' : 'I')].position.y = 0.225 + 0.025 * k; }
    expresion(u, { enfado: k, humo: k }, te);
  },
  // llora tapándose la cara con las manos, con hipidos
  triste(J, te, k, u) {
    const hip = Math.max(0, Math.sin(te * 9)) ** 3 * 0.05;
    J.pecho.rotation.z = (-0.3 + hip) * k; J.torso.rotation.z = -0.06 * k; J.cabeza.rotation.set(Math.sin(te * 3) * 0.05 * k, Math.sin(te * 2.1) * 0.09 * k, (-0.36 + hip) * k);
    J.raiz.position.y = -0.03 * k + hip * 0.3 * k; pie(J, 0, 0.0, 0, 0.01); pie(J, 1, 0.0, 0, -0.01);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      mano(J, i, deCabeza(J, 0.185, -0.105, s * 0.062), V(0.35, -1, s * 0.4), dirCabeza(J, -0.12, 1, -s * 0.1), dirCabeza(J, -1, -0.1, 0), k); gesto(u, i, 'plana');
      J['hombro' + (i ? 'D' : 'I')].position.y = 0.225 + (0.02 + hip * 0.5) * k;
    }
    expresion(u, { llanto: k, parpados: k }, te);
  },
  // ¡las manos a la cabeza, los ojos como platos y la boca abierta!
  sorpresa(J, te, k, u) {
    const bote = te < 0.32 ? Math.sin(te / 0.32 * Math.PI) * 0.1 : 0, atras = suave(te / 0.3) * k, tem = Math.sin(te * 34) * 0.006 * k, resp = Math.sin(te * 5) * 0.012 * k;
    J.raiz.position.y = bote - 0.02 * k; J.raiz.position.x = -0.07 * atras;
    J.pecho.rotation.z = 0.1 * k + resp; J.cuello.rotation.z = -0.04 * k; J.cabeza.rotation.set(tem, tem + Math.sin(te * 2.2) * 0.06 * k, -0.02 * k);
    if (bote) { J.musloI.rotation.z = 0.2; J.rodillaI.rotation.z = -0.35; J.musloD.rotation.z = -0.05; J.rodillaD.rotation.z = -0.25; } else { pie(J, 0, 0.05 + J.raiz.position.x, 0, -0.03); pie(J, 1, -0.05 + J.raiz.position.x, 0, 0.05); }
    // las dos manos a los lados de la cabeza, por detrás de las orejas, y los codos bien abiertos
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, ap = 0.012 * Math.sin(te * 5 + i); mano(J, i, deCabeza(J, -0.035, -0.03 + ap, s * 0.215), V(0.12, 0.02, s), dirCabeza(J, -0.35, 0.85, -s * 0.5), dirCabeza(J, 0.18, 0.1, -s), k); gesto(u, i, 'plana'); J['hombro' + (i ? 'D' : 'I')].position.y = 0.225 + 0.03 * k; }
    expresion(u, { boca: k * (1.45 + Math.sin(te * 7) * 0.05), cejasArriba: k * 1.4, ojazos: k * (1.04 + Math.sin(te * 9) * 0.03) }, te);
  },
  // palmadas de verdad (las palmas se juntan) diciendo que sí con la cabeza
  aplauso(J, te, k, u) {
    const f = (te * 3.6) % 1, ab = Math.pow(Math.abs(Math.sin(f * Math.PI)), 0.8), sep = 0.026 + ab * 0.15;
    J.cabeza.rotation.set(0, 0, (-0.09 + Math.sin(te * 9.5) * 0.17) * k);
    J.pecho.rotation.z = -0.05 * k; J.raiz.position.y = -0.012 * (1 - ab) * k;
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, V(0.335, 0.13 + s * 0.008, s * sep), V(-0.35, -0.8, s * 0.9), V(0.62, 0.72, -s * 0.1 + s * ab * 0.25), V(0, 0, -s), k); gesto(u, i, 'plana'); }
    expresion(u, { cejasArriba: k * 0.6 }, te);
  },
  // ¡pulgar arriba!
  pulgar(J, te, k, u) {
    const e = 1 + 0.18 * Math.exp(-te * 5) * Math.sin(te * 22), av = Math.sin(te * 5) * 0.01;
    J.torso.rotation.y = 0.16 * k; J.pecho.rotation.z = -0.05 * k; J.cabeza.rotation.set(-0.12 * k, 0, 0.03 + Math.sin(te * 5) * 0.05 * k);
    mano(J, 1, V((0.42 + av) * e, 0.2, 0.17), V(-0.2, -1, 0.5), V(0.55, 0.05, -1), V(-1, 0, -0.5), k); gesto(u, 1, 'pulgar');
    mano(J, 0, V(0.03, -0.17, -0.235), V(-0.35, 0.1, -1), V(0.5, -0.5, 0.6), V(0.1, 0, 1), k); gesto(u, 0, 'puno');
    J.cadera.rotation.x = 0.05 * k; expresion(u, { cejasArriba: k * 0.5 }, te);
  },
  // señala al de delante y se parte de risa
  burla(J, te, k, u) {
    const ja = Math.sin(te * 19), g = Math.max(0, Math.sin(te * 3.1));
    J.pecho.rotation.z = (0.1 - g * 0.3 + ja * 0.025) * k; J.torso.rotation.y = 0.25 * k; J.cadera.rotation.z = -g * 0.08 * k;
    J.cabeza.rotation.set(0.08 * k, -0.2 * k, (0.22 - g * 0.12 + ja * 0.05) * k);
    J.raiz.position.y = (-0.03 + ja * 0.008) * k; pie(J, 0, 0.05, 0, -0.02); pie(J, 1, -0.05, 0, 0.02);
    mano(J, 1, V(0.5, 0.235 + Math.sin(te * 8) * 0.012, 0.13), V(-0.1, -1, 0.5), V(1, 0.02, -0.05), V(0, -1, 0), k); gesto(u, 1, 'indice');
    mano(J, 0, V(0.2, -0.1, -0.07), V(-0.1, -0.5, -1), V(0.05, -0.1, 1), V(-1, 0, 0), k); gesto(u, 0, 'plana');
    expresion(u, { boca: k * (0.62 + ja * 0.18), parpados: k }, te);
  },
  // "six seven": las dos palmas hacia arriba, subiendo y bajando como una balanza
  67(J, te, k, u) {
    const s0 = Math.sin(te * 7.5);
    J.cabeza.rotation.set(s0 * 0.1 * k, 0, 0.04 * k); J.pecho.rotation.x = s0 * 0.05 * k; J.raiz.position.y = -0.012 * (1 - Math.cos(te * 15)) * k;
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, y = s0 * s * 0.1; mano(J, i, V(0.32, 0.0 + y, s * 0.2), V(-0.4, -1, s * 0.35), V(1, 0.05, s * 0.12), V(0, 1, 0), k); gesto(u, i, 'plana'); }
    expresion(u, { boca: k * 0.3, cejasArriba: k * 0.7 }, te);
  },
  peineta(J, te, k, u) {
    J.cabeza.rotation.z = 0.1 * k; J.torso.rotation.y = 0.12 * k;
    mano(J, 1, V(0.4, 0.2 + Math.sin(te * 6) * 0.01, 0.12), V(-0.1, -1, 0.5), V(0.05, 1, 0), V(-1, 0, 0), k); gesto(u, 1, 'medio');
  },
};

// ============================================================
//  BAILES rehechos
// ============================================================
// interpola entre posturas con parada (golpe corto y se queda quieto)
function golpe(b, dur = 0.35) { return suave((b % 1) / dur); }
const onda = (x) => (1 - Math.cos(x)) / 2;      // 0..1 sin picos

export const BAILAR2 = {
  // EL ROBOT: cada movimiento sale seguido, frena en seco y se queda un instante quieto
  robot(J, t, u) {
    const b = t * 2.6, q = Math.floor(b) % 8, a = (q + 7) % 8, g = golpe(b, 0.5);
    // [hombro izq, hombro der, giro antebrazo izq, der, giro cabeza, giro torso, inclinación]
    const K = [[1.5, 0.1, 0, 0, 0.6, 0.25, 0], [0.1, 1.5, 0, 0, -0.6, -0.25, 0], [1.5, 1.5, 0, 0, 0, 0, 0.0], [0.05, 0.05, 1.3, 1.3, 0, 0, 0.12],
      [0.05, 0.05, 1.3, -1.3, 0.5, 0.3, 0.12], [0.05, 0.05, -1.3, 1.3, -0.5, -0.3, 0.12], [1.5, 0.1, 0, 0, -0.5, 0.2, 0], [0.1, 1.5, 0, 0, 0.5, -0.2, 0]];
    const v = K[q].map((x, n) => lerp(K[a][n], x, g));
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, L = i ? 'D' : 'I';
      J['hombro' + L].rotation.set(-s * 0.16, -s * v[2 + i] * 0.0, v[i] * 0.9);
      J['codo' + L].rotation.set(s * v[2 + i] * 0.0, s * v[2 + i], 1.57, 'YXZ');
      J['muneca' + L].rotation.set(0, 0, 0); gesto(u, i, 'plana');
    }
    J.cabeza.rotation.y = v[4]; J.torso.rotation.y = v[5]; J.cadera.rotation.z = -v[6];
    const baja = onda(b * P2) * 0.03;
    J.raiz.position.y = -0.02 - baja; const pq = q % 2, al = Math.sin(cl((b % 1) / 0.6) * Math.PI);
    pie(J, pq, 0.02 * al, 0.05 * al, 0.03); pie(J, 1 - pq, 0, 0, 0.03);
  },
  // SALTOS DE RANA: en cuclillas con las manos entre los pies, y ¡salto con los brazos arriba!
  rana(J, t) {
    const T = 1.25, c = (t % T) / T;
    // altura del cuerpo: agachado -> impulso -> vuelo -> cae y amortigua (todo seguido)
    const sube = suave((c - 0.3) / 0.14), cae = suave((c - 0.76) / 0.2), ag = 1 - sube + cae;
    const vuelo = c > 0.42 && c < 0.8 ? Math.sin((c - 0.42) / 0.38 * Math.PI) : 0;
    const pre = Math.sin(cl(c / 0.3) * Math.PI) * 0.025;
    J.raiz.position.y = -0.46 * ag - pre * ag + vuelo * 0.42;
    J.cadera.rotation.z = -0.55 * ag; J.pecho.rotation.z = -0.22 * ag; J.cabeza.rotation.z = 0.62 * ag;
    const y0 = Math.max(0, vuelo * 0.42), enc = vuelo * 0.12;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, L = i ? 'D' : 'I';
      pie(J, i, 0.02 + enc * 0.3, y0 + enc, s * (0.05 + 0.09 * ag), ag * 0.55 + vuelo * 0.7);
      J['muslo' + L].rotateY(-s * 0.0);
      // brazos: del suelo hacia arriba por delante
      const d0 = V(0.42, -0.9, -s * 0.12), d1 = V(0.12, 1, s * 0.42), m = V(1, 0.1, s * 0.3), h = suave((c - 0.24) / 0.3) - suave((c - 0.72) / 0.26);
      const d = h < 0.5 ? d0.lerp(m, suave(h * 2)) : m.lerp(d1, suave(h * 2 - 1));
      apuntar(J, i, d, 0.12 + 0.15 * Math.sin(h * Math.PI));
    }
  },
  // PASITO LATERAL: paso, junta, paso, junta… chasqueando los dedos
  lateral(J, t, u) {
    const w = t * 1.3 * Math.PI, x = Math.sin(w), v = Math.cos(w), alt = 0.5 - 0.5 * Math.cos(w * 2);      // alt: 1 en cada lado
    J.raiz.position.z = x * 0.2; J.raiz.position.y = -0.075 + alt * 0.028;
    // el pie del lado al que va sale primero y el otro le sigue y se junta (todo ondas: sin tirones)
    const des = 0.5, zI = 0.2 * Math.sin(w - des) - 0.045, zD = 0.2 * Math.sin(w + des) + 0.045;
    pie(J, 0, 0, 0.045 * Math.cos(w - des) ** 2, zI, 0.12 * Math.cos(w - des) ** 2); pie(J, 1, 0, 0.045 * Math.cos(w + des) ** 2, zD, 0.12 * Math.cos(w + des) ** 2);
    J.cadera.rotation.x = x * 0.1; J.torso.rotation.x = -x * 0.06; J.pecho.rotation.x = -x * 0.13; J.cabeza.rotation.x = -x * 0.08; J.cabeza.rotation.z = -0.04 + alt * 0.09;
    J.torso.rotation.y = x * 0.2; J.pecho.rotation.y = x * 0.1; J.cabeza.rotation.y = -x * 0.12;
    // los brazos acompañan de lado a lado y chasquean al llegar
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, k = 0.5 + 0.5 * Math.sin(w * 2 - 0.9 + (i ? 0 : 0.5)); mano(J, i, V(0.27 + k * 0.02, 0.04 + k * 0.1, s * 0.2 - x * 0.075), V(-0.45, -1, s * 0.7), V(0.55, 0.8, -s * 0.2 - x * 0.25), V(0, 0, -s)); gesto(u, i, 'puno'); }
    void v;
  },
  // EL MOLINILLO: el brazo da vueltas enteras por fuera del cuerpo; la otra mano, en la cintura
  molinillo(J, t, u) {
    const T = 3.4, n = Math.floor(t / T), c = t % T, dch = n % 2 ? 0 : 1, vueltas = 4;
    // arranca despacio, coge velocidad y frena (velocidad continua); termina con la mano otra vez en la cintura
    const f = c / T, a = P2 * vueltas * (f - Math.sin(P2 * f) / P2), k = suave(cl(f / 0.09)) * suave(cl((1 - f) / 0.09)), rap = 1 - Math.cos(P2 * f);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, L = i ? 'D' : 'I';
      mano(J, i, V(0.05, -0.17, s * 0.235), V(-0.35, 0.05, s), V(0.6, -0.55, -s * 0.5), V(0, 0, -s));
      if (i === dch) {
        // el círculo se hace girando el hombro sobre su eje: así no da ningún salto al pasar por arriba
        const h = J['hombro' + L], q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -s * 0.36).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a));
        h.quaternion.slerp(q, k); J['codo' + L].quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.12), k); J['muneca' + L].quaternion.slerp(new THREE.Quaternion(), k);
        gesto(u, i, 'puno');
      } else gesto(u, i, 'plana');
    }
    const s = dch ? 1 : -1, sm = Math.sin(a), cm = Math.cos(a), e = rap * 0.5;
    J.torso.rotation.y = -s * sm * 0.15 * e; J.pecho.rotation.x = s * (0.06 - cm * 0.05) * e; J.pecho.rotation.z = -0.03 - sm * 0.05 * e; J.cabeza.rotation.y = s * sm * 0.1 * e; J.cabeza.rotation.z = 0.03 + cm * 0.03 * e;
    J.raiz.position.y = -0.05 + cm * 0.022 * e; J.cadera.rotation.x = -s * sm * 0.045 * e;
    pie(J, 0, 0.04, 0, -0.08); pie(J, 1, -0.04, 0, 0.08);
  },
  // EL ASPERSOR: una mano en la nuca, el otro brazo estirado que barre a golpecitos… y vuelve de golpe
  aspersor(J, t, u) {
    const T = 3, c = t % T, n = 7, ida = c < 2.3;
    const p = ida ? c / 2.3 * n : 0, pas = ida ? (Math.floor(p) + suave((p % 1) / 0.45)) / n : 1 - suave((c - 2.3) / 0.7);
    const g = lerp(0.75, -0.75, pas), tic = ida ? Math.sin(cl((p % 1) / 0.45) * Math.PI) : 0;
    J.raiz.rotation.y = g * 0.55; J.torso.rotation.y = g * 0.35; J.cabeza.rotation.y = g * 0.1;
    J.raiz.position.y = -0.05 - tic * 0.025; J.cadera.rotation.x = tic * 0.05;
    pie(J, 0, 0.05, 0, -0.05); pie(J, 1, -0.05, 0, 0.05, 0.12 + tic * 0.2);
    J.cabeza.rotation.z = -0.05 - tic * 0.05;
    // brazo derecho, el chorro
    apuntar(J, 1, V(1, 0.02 + tic * 0.08, 0.12), 0.05); gesto(u, 1, 'plana');
    // mano izquierda detrás de la cabeza, con el codo bien abierto hacia fuera
    mano(J, 0, deCabeza(J, -0.135, -0.03, -0.135), V(0.1, 0.35, -1), dirCabeza(J, -0.25, 0.35, 1), dirCabeza(J, 1, 0, 0.1)); gesto(u, 0, 'plana');
  },
  // LA MACARENA, paso a paso (16 tiempos)
  macarena(J, t, u) {
    const vel = 1.75, b = t * vel, q = Math.floor(b) % 16, f = b % 1, vuelta = Math.floor(b / 16);
    const men = q >= 12 ? Math.sin(b * Math.PI) * 0.2 : Math.sin(b * Math.PI) * 0.055;
    J.cadera.rotation.x = men; J.pecho.rotation.x = -men * 0.75; J.torso.rotation.y = Math.sin(b * Math.PI / 2) * 0.05;
    J.cabeza.rotation.x = men * 0.3;
    const sal = q === 15 ? Math.sin(f * Math.PI) : 0;
    J.raiz.rotation.y = vuelta * Math.PI / 2 + (q === 15 ? suave(f) * Math.PI / 2 : 0);
    J.raiz.position.y = -0.03 - 0.012 * Math.cos(b * P2) + sal * 0.12; J.raiz.position.z = -men * 0.12;
    pie(J, 0, 0, sal * 0.1, -0.02, sal * 0.5); pie(J, 1, 0, sal * 0.1, 0.02, sal * 0.5);
    // posiciones de la mano de cada lado (s): muñeca, codo, dedos, palma
    const pos = (i) => {
      const s = i ? 1 : -1, C = (x, y, z) => deCabeza(J, x, y, z);
      return [
        [V(0.5, 0.2, s * 0.19), V(-0.1, -1, s * 0.4), V(1, 0, 0), V(0, -1, 0)],                       // 1. brazo al frente, palma abajo
        [V(0.5, 0.2, s * 0.19), V(-0.1, -1, s * 0.4), V(1, 0, 0), V(0, 1, 0)],                        // 2. palma arriba
        [V(0.17, 0.235, -s * 0.15), V(0.5, -0.8, s * 0.5), V(-0.35, 0.25, -s), V(-0.9, -0.3, 0)],      // 3. al hombro contrario
        [C(-0.05, -0.02, s * 0.185), V(0.1, 0.1, s), dirCabeza(J, -0.8, 0.5, -s * 0.35), dirCabeza(J, 0.2, 0, -s)],   // 4. a la nuca
        [V(0.165, -0.2, -s * 0.1), V(0.4, -0.2, s), V(0, -0.45, -s), V(-1, 0, 0)],                    // 5. a la cadera contraria
        [V(-0.13, -0.23, s * 0.15), V(-0.8, 0.1, s), V(-0.1, -1, -s * 0.25), V(1, 0, -s * 0.3)],        // 6. al trasero
      ];
    };
    const rep = (i) => { const s = i ? 1 : -1; return [V(0.05, -0.29, s * 0.27), V(-1, 0, s * 0.4), V(0.1, -1, 0), V(0, 0, -s)]; };
    for (let i = 0; i < 2; i++) {
      const P = pos(i), ini = i ? 0 : 1;                      // primero la derecha y luego la izquierda
      const n = q < ini ? -1 : Math.min(5, Math.floor((q - ini) / 2)), empieza = q <= 11 && (q - ini) % 2 === 0 && q >= ini;
      const de = n <= 0 ? rep(i) : P[n - 1], a = n < 0 ? (vuelta ? P[5] : rep(i)) : P[n];
      const k = empieza ? suave(f / 0.55) : 1, A = n === 0 && empieza && vuelta ? P[5] : de;
      const m = [0, 1, 2, 3].map((x) => A[x].clone().lerp(a[x], k)); const arco = Math.sin(k * Math.PI);
      // por el camino la mano sale por delante para no atravesar el cuerpo (al trasero va por fuera)
      if (n !== 1) { m[0].x += arco * (n === 5 ? 0.05 : 0.13); m[0].z += (i ? 1 : -1) * arco * (n === 5 || n === 3 || n === 0 ? 0.13 : 0.02); }
      if (n === 1 && empieza) { const s = i ? 1 : -1; m[3].set(0, -Math.cos(k * Math.PI), -s * Math.sin(k * Math.PI)); }      // gira la palma
      if (q === 15) { const s = i ? 1 : -1, kk = Math.sin(cl(f * 1.3) * Math.PI); m[0].lerp(V(0.33, 0.2, s * 0.028), kk); m[1].lerp(V(-0.3, -0.8, s), kk); m[2].lerp(V(0.5, 0.8, 0), kk); m[3].lerp(V(0, 0, -s), kk); }   // palmada en el salto
      mano(J, i, m[0], m[1], m[2], m[3]); gesto(u, i, 'plana');
    }
  },
  // EL GRIDDY, como lo baila su gente: pies juntos y casi en el sitio, clavando el talón un poco
  // delante con la punta arriba y hacia fuera (uno y otro, 2,3 veces por segundo). Por arriba:
  //  0-6 los dos brazos a la vez, se cruzan delante y se abren detrás · 6-8,6 las gafas
  //  8,6-14,6 brazos de lado a lado mirando al suelo · 14,6-17 inclinado, señalando abajo · 17-19,4 gafas
  griddy(J, t, u) {
    const b = t * 2.3, c = b % 20, e = (x) => suave((c - x + 0.42) / 0.84), K = [e(6), e(8.6), e(14.6), e(17), e(19.4)];
    const mez = (bal, gaf, lat, sen) => { let v = bal; [gaf, lat, sen, gaf, bal].forEach((w, n) => { v = lerp(v, w, K[n]); }); return v; };
    const pen = Math.cos(b * Math.PI), rit = 0.5 - 0.5 * Math.cos(b * P2);      // pen: +1 talón izquierdo, -1 derecho · rit: 0 en cada taconazo
    J.raiz.position.y = -0.105 + rit * 0.045 - mez(0, 0, 0.02, 0.035); J.raiz.position.z = pen * 0.03; J.raiz.position.x = -0.03;
    J.raiz.rotation.y = 0.28 * Math.sin(c / 20 * P2);
    J.cadera.rotation.x = pen * 0.05; J.cadera.rotation.z = mez(-0.03, 0, -0.12, -0.1) + rit * 0.03; J.cadera.rotation.y = mez(0, 0, pen * 0.1, 0);
    J.torso.rotation.z = mez(-0.06 - pen * 0.08, 0.02, -0.15, -0.15) + rit * 0.04; J.torso.rotation.y = mez(0, 0, -pen * 0.4, -0.26); J.torso.rotation.x = mez(0, pen * 0.03, pen * 0.09, 0.25);
    J.pecho.rotation.z = mez(-0.04 - pen * 0.05, -0.02, -0.035, -0.03); J.pecho.rotation.y = mez(0, 0, -pen * 0.05, -0.03); J.pecho.rotation.x = mez(0, 0, pen * 0.03, 0.06);
    J.cabeza.rotation.z = mez(-0.08, 0.05, -0.24, -0.2) - rit * 0.06; J.cabeza.rotation.y = mez(0, pen * 0.16, pen * 0.18, 0.12); J.cabeza.rotation.x = mez(0, 0, -pen * 0.06, -0.1);
    const tres = (A, M, B, q) => M.clone().addScaledVector(B.clone().sub(A), q / 2).add(A.clone().add(B).multiplyScalar(0.5).sub(M).multiplyScalar(q * q));      // curva por tres puntos (q = -1, 0, 1)
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, p = (((b + i) % 2) + 2) % 2, d = p > 1 ? p - 2 : p, a = Math.abs(d);      // d: tiempos que faltan o sobran para su taconazo
      const del = suave((0.72 - a) / 0.5), sube = Math.exp(-(((a - 0.52) / 0.17) ** 2));
      pie(J, i, -0.07 + 0.25 * del, 0.045 * sube, s * (-0.026 + 0.035 * del), -0.52 * del + 0.16 * (1 - del) * rit, 0.12 + 0.46 * del);
      const q = s * pen;
      // brazos juntos delante y detrás
      const bal = [tres(V(-0.2, -0.07, s * 0.47), V(0.09, -0.27, s * 0.31), V(0.31, -0.09 + s * 0.035, -s * 0.035), pen), V(-0.7, -0.35, s * 0.8), V(0.1 + pen * 0.6, -0.75, s * (0.1 - pen * 0.5)), V(-0.35, 0, -s)];
      // de lado a lado: uno se estira hacia fuera y el otro cruza la barriga
      const lat = [tres(V(0.235, -0.1, -s * 0.05), V(0.2, -0.2, s * 0.25), V(-0.02, -0.06, s * 0.6), q), V(-0.55, -0.5, s * 0.8), V(0.25, -0.35, s * q), V(-0.6, -0.3, -s * 0.5)];
      // señala abajo con uno; el otro antebrazo, cruzado en el pecho
      const bot = rit * 0.03, sen = i ? [V(0.15, -0.29 - bot, 0.3), V(-0.5, 0.1, 1), V(0.2, -1, 0.1), V(-0.4, 0, -1)] : [V(0.215, 0.06 + bot, 0.05), V(0.1, -0.35, -1), V(0.12, -0.1, 1), V(-1, 0, 0.1)];
      const gaf = [deCabeza(J, 0.2, -0.062, s * 0.066), V(-0.1, -1, s * 0.75), dirCabeza(J, -0.12, 0.85, s * 0.5), dirCabeza(J, 1, 0.1, s * 0.15)];      // el aro de los dedos, delante del ojo
      const A = bal.map((v) => v.clone()); [gaf, lat, sen, gaf, bal].forEach((Z, n) => { if (K[n] <= 0) return; A.forEach((v, m) => v.lerp(Z[m], K[n])); });
      // al subir a las gafas y al bajar, las manos pasan por delante y no a través del cuerpo
      const w = Math.sin(K[0] * Math.PI) + Math.sin(K[1] * Math.PI) + Math.sin(K[3] * Math.PI) + Math.sin(K[4] * Math.PI); A[0].x += w * 0.12; A[1].y -= w * 0.4; mano(J, i, ...A);
      const g = (K[0] > 0.5 && K[1] < 0.5) || (K[3] > 0.5 && K[4] < 0.5); gesto(u, i, g ? 'gafas' : i && K[2] > 0.5 && K[3] < 0.5 ? 'indice' : 'puno');
    }
  },
  // EL CABALLITO: a galope tendido, con las riendas, el lazo girando en el aire y algún latigazo
  caballito(J, t, u) {
    const v = 2.7, b = t * v, f = b % 1, w = b * P2;
    const c = b % 14, lat = suave((c - 10) / 0.5) * suave((14 - c) / 0.5), gal = onda(w);
    J.raiz.position.y = -0.17 + gal * 0.1; J.raiz.position.x = Math.sin(w) * 0.035;
    J.cadera.rotation.z = 0.05 - Math.sin(w + 0.6) * 0.12; J.pecho.rotation.z = -0.1 + Math.sin(w + 0.4) * 0.1; J.cabeza.rotation.z = 0.08 - Math.sin(w) * 0.06;
    J.raiz.rotation.y = 0.45 + Math.sin(t * 0.7) * 0.18;
    // piernas abiertas y dobladas, como en la silla, botando de puntillas
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; pie(J, i, 0.06 - s * 0.05 + Math.sin(w + (i ? 0.5 : 0)) * 0.03, Math.max(0, gal - 0.55) * 0.09, s * 0.15, 0.3 + gal * 0.35); }
    // riendas (izquierda)
    mano(J, 0, V(0.34 + Math.sin(w + 1) * 0.045, 0.02 + gal * 0.05, -0.05), V(-0.4, -0.7, -1), V(1, -0.1, 0.25), V(0, -0.4, 1)); gesto(u, 0, 'puno');
    // lazo dando vueltas por encima de la cabeza (derecha) o latigazo hacia atrás
    const a = t * 8.2;
    const g = onda(w * 0.5 * 2), mz2 = (A, B) => A.lerp(B, lat);
    const paso = Math.sin(lat * Math.PI) * 0.16;
    mano(J, 1, mz2(V(0.05 + Math.cos(a) * 0.075, 0.67, 0.27 + Math.sin(a) * 0.075), V(lerp(0.16, -0.14, g), lerp(0.4, -0.06, g), lerp(0.47, 0.4, g))).add(V(paso, 0, paso)),
      mz2(V(0.1, 0.1, 1), V(-0.3, 0.3, 1)), mz2(V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4), V(lerp(0.2, -0.8, g), lerp(1, -0.5, g), 0.3)), V(0.2 - lat * 0.6, 0, -1));
    gesto(u, 1, 'puno');
    expresion(u, { boca: Math.max(0, Math.sin(t * 1.7)) > 0.35 ? 0.75 : 0, cejasArriba: 0.6 }, t);
    // la cuerda
    const L = lazo(u); L.g.visible = true;
    const M = V(0, -0.055, 0); const mz = J.munecaD; J.raiz.parent.updateWorldMatrix(true, false); J.raiz.updateMatrixWorld(true);
    mz.localToWorld(M); J.raiz.parent.worldToLocal(M);
    const gira = J.raiz.rotation.y, cx = M.x + Math.cos(a - 0.5) * 0.3, cz = M.z + Math.sin(a - 0.5) * 0.3;
    const C = V(lerp(cx, M.x - 0.42 * Math.cos(gira), lat), lerp(M.y + 0.34, M.y - 0.12, lat), lerp(cz, M.z + 0.42 * Math.sin(gira), lat));
    L.aro.position.copy(C); L.aro.rotation.set(Math.PI / 2 + Math.sin(a) * 0.22 * (1 - lat), Math.cos(a) * 0.22, 0); L.aro.scale.setScalar(lerp(1, 0.5, lat));
    L.aro.updateMatrix();
    const dir = M.clone().sub(C); dir.y = 0; dir.normalize();
    const N = C.clone().addScaledVector(dir, 0.36 * L.aro.scale.x); L.nudo.position.copy(N); entre(L.cuerda, M, N);
    L.cola.position.set(M.x, M.y - 0.2, M.z); L.cola.rotation.set(Math.sin(w) * 0.25, 0, Math.cos(w) * 0.25);
  },
  // EL DAB: la cara en el codo y el otro brazo estirado, los dos en paralelo
  dab(J, t, u) {
    const T = 1.7, n = Math.floor(t / T), c = t % T, d = n % 2 ? 0 : 1, s = d ? 1 : -1;     // d: brazo que se estira
    const k = suave(c / 0.22) * suave((T - c) / 0.32), reb = Math.sin(c * 12) * Math.exp(-c * 3.2) * 0.06 * k;
    const prep = Math.sin(cl((T - c) / 0.32) * Math.PI) * (c > T - 0.32 ? 1 : 0);
    J.raiz.position.y = -0.03 - 0.05 * k + reb * 0.3 - prep * 0.02;
    J.cadera.rotation.x = -s * 0.07 * k; J.torso.rotation.x = -s * 0.12 * k; J.torso.rotation.y = -s * 0.12 * k; J.pecho.rotation.set(-s * 0.12 * k, -s * 0.14 * k, (-0.14 + reb) * k);
    J.cuello.rotation.z = -0.3 * k; J.cabeza.rotation.set(-s * 0.3 * k, s * 0.42 * k, (-0.42 + reb) * k);
    for (let i = 0; i < 2; i++) mano(J, i, V(0.1, -0.24, (i ? 1 : -1) * 0.27), V(-1, 0, (i ? 1 : -1) * 0.5), V(0.4, -1, 0), V(0, 0, i ? -1 : 1));
    // brazo estirado, en diagonal hacia arriba
    apuntar(J, d, V(-0.02, 0.62 + reb, s * 0.85), 0.02, k); gesto(u, d, 'plana');
    // brazo doblado delante de la cara, paralelo al otro
    mano(J, 1 - d, V(0.24, 0.475 + reb, s * 0.1), V(0.75, -0.35, -s * 0.75), V(0, 0.55, s * 0.85), V(-0.7, -0.5, s * 0.3), k); gesto(u, 1 - d, 'plana');
    pie(J, d, 0.03, 0, s * 0.09 * k, 0); pie(J, 1 - d, -0.02, 0, -s * 0.05 * k, 0.35 * k);
  },
  // EL MOONWALK como Michael: de perfil, un pie plano que resbala hacia atrás y el otro de
  // puntillas clavado; al llegar, giro sobre sí mismo y de puntillas con la mano en el sombrero
  moonwalk(J, t, u) {
    const TA = 4.0, TG = 0.75, TP = 0.85, T = TA + TG + TP, n = Math.floor(t / T), c = t % T, s0 = n % 2 ? -1 : 1;
    const lado = Math.PI / 2, ini = -s0 * lado, paso = 0.62, ampl = 0.17, dist = TA / paso * ampl * 2 * 0.36;
    const k = c < TA ? 1 : 0;
    if (c < TA) {
      const q = Math.floor(c / paso), f = (c / paso) % 1, plano = q % 2, e = f;
      const giro = c < 0.3 ? suave(c / 0.3) : 1;
      J.raiz.rotation.y = ini; const z = lerp(-1, 1, c / TA) * dist / 2 * s0;       // se desplaza hacia atrás
      // en coordenadas de la pantalla: mira hacia un lado y va hacia el otro
      const av = V(Math.cos(ini), 0, -Math.sin(ini)); J.raiz.position.x = -av.x * z * s0; J.raiz.position.z = -av.z * lerp(-1, 1, c / TA) * dist / 2;
      J.raiz.position.y = -0.035;
      const pos0 = J.raiz.position.clone(); J.raiz.position.set(0, pos0.y, 0);
      const env = suave(c / 0.4) * suave((TA - c) / 0.4), x1 = lerp(ampl, -ampl, e) * env, x2 = lerp(-ampl, ampl, e) * env, sube = suave(cl(f / 0.2)), bajaT = suave(cl((1 - f) / 0.14));
      pie(J, plano, x1, 0, 0, (1 - suave(cl(f / 0.14))) * 0.33 * env);          // plano, resbalando hacia atrás
      pie(J, 1 - plano, x2, 0, 0, 0.95 * lerp(0.0, 1, sube) * (0.35 + 0.65 * bajaT) * env);  // de puntillas, clavado
      J.raiz.position.copy(pos0);
      J.cadera.rotation.z = -0.05 * env; J.pecho.rotation.z = -0.1 * env; J.cabeza.rotation.z = 0.04 * env + Math.sin(c / paso * P2) * 0.05; J.cuello.position.x = Math.sin(c / paso * P2) * 0.022;
      const b2 = Math.sin((c / paso) * Math.PI) * env;
      mano(J, 1, V(0.12 + b2 * 0.16, -0.13 + Math.abs(b2) * 0.03, 0.26), V(-1, -0.1, 0.4), V(0.7, -0.7, 0), V(0, 0, -1));
      mano(J, 0, V(0.12 - b2 * 0.16, -0.13 + Math.abs(b2) * 0.03, -0.26), V(-1, -0.1, -0.4), V(0.7, -0.7, 0), V(0, 0, 1));
    } else {
      const fin = -lerp(-1, 1, 1) * dist / 2, av = V(Math.cos(ini), 0, -Math.sin(ini));
      const g = suave((c - TA) / TG), p = c - TA - TG;
      J.raiz.position.z = av.z * fin; J.raiz.position.x = 0;
      // de "ini" a "-ini" dando una vuelta entera de más
      J.raiz.rotation.y = ini + g * (P2 * s0 + 2 * lado * s0);
      const punt = p > 0 ? suave(p / 0.14) * suave((TP - p) / 0.22) : 0, gi = Math.sin(g * Math.PI);
      J.raiz.position.y = -0.03 + punt * 0.125 + gi * 0.03; const y = J.raiz.position.y;
      const pp = J.raiz.position.clone(); J.raiz.position.set(0, y, 0);
      pie(J, 0, 0, 0, 0.05, punt * 1.05 + gi * 0.5); pie(J, 1, 0.02 + gi * 0.05, gi * 0.12, -0.05, punt * 1.05 + gi * 0.6);
      J.raiz.position.copy(pp);
      for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; mano(J, i, V(0.12, lerp(-0.14, 0.02, gi), s * lerp(0.26, 0.12, gi)), V(-1, 0, s * 0.5), V(0.5, -0.7, 0), V(0, 0, -s)); }
      // mano al ala del sombrero y la cabeza baja
      J.cabeza.rotation.z = -0.3 * punt; J.pecho.rotation.z = -0.08 * punt;
      if (punt > 0) mano(J, 1, deCabeza(J, 0.2, 0.09, 0.07), V(0.2, -0.3, 1), dirCabeza(J, -0.2, 0.3, -1), dirCabeza(J, -0.5, -1, 0), punt);
    }
    gesto(u, 0, 'plana'); gesto(u, 1, 'plana');
  },
};
