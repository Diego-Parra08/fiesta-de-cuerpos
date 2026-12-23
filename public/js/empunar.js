// ============================================================
//  empunar.js — Cómo coge cada arma el muñeco 3D (visto desde fuera)
// ------------------------------------------------------------
//  Cada arma tiene dos puntos de agarre: la empuñadura (mano derecha)
//  y el guardamanos (izquierda). Primero se coloca el arma respecto al
//  cuerpo —en la cadera, o en la cara si está apuntando— y luego los
//  brazos van a buscarla: así las manos nunca se quedan en el aire.
// ============================================================
import { THREE, geo } from './avatar3d.js';
import { mano, piezasMano } from './avatar3d-gestos.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mz = (a, b, k) => a + (b - a) * k, suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// d: empuñadura · i: guardamanos · cadera y cara: dónde queda el arma (x, y, z respecto al pecho) · giro: de perfil al apuntar
const LARGA = { cadera: [0.24, 0.03, 0.12], cara: [0.31, 0.41, 0.06], giro: 0.55 };
const AGARRES = {
  rifle: { ...LARGA, d: [-0.095, -0.105, 0], i: [0.25, -0.035, 0] },
  subfusil: { ...LARGA, d: [-0.065, -0.105, 0], i: [0.19, -0.03, 0], cara: [0.36, 0.41, 0.06], giro: 0.4 },
  sniper: { ...LARGA, d: [-0.11, -0.095, 0], i: [0.2, -0.045, 0], cara: [0.42, 0.4, 0.06], giro: 0.8, cadera: [0.3, 0.02, 0.12] },
  escopeta: { ...LARGA, d: [-0.15, -0.055, 0], i: [0.33, -0.05, 0], cara: [0.36, 0.43, 0.06], giro: 0.7 },
  ballesta: { ...LARGA, d: [-0.075, -0.105, 0], i: [0.17, -0.03, 0], cara: [0.34, 0.42, 0.06] },
  minigun: { d: [-0.12, -0.15, 0], i: [0.02, 0.165, 0], arriba: true, cadera: [0.24, -0.13, 0.2], cara: [0.3, 0.0, 0.16], giro: 0.25 },
  taser: { d: [-0.055, -0.1, 0], i: [-0.045, -0.12, -0.035], cadera: [0.36, 0.06, 0.1], cara: [0.46, 0.38, 0.04], giro: 0.1 },
};
const _M = new THREE.Matrix4(), _I = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

// matriz del pecho respecto al muñeco
function matPecho(J) { _M.identity(); for (const k of ['raiz', 'cadera', 'torso', 'pecho']) { J[k].updateMatrix(); _M.multiply(J[k].matrix); } return _M; }

// puños cerrados (en las partidas las manos son una manopla: para coger algo se cambia por un puño)
function punos(u, si) {
  u.agarre = si;
  if (u.manoBase || u.real) return;
  if (!u.punosG) { if (!si) return; u.punosG = ['I', 'D'].map((L, i) => { const mn = u.J['muneca' + L], fuera = mn.children.slice(), g = new THREE.Group(); mn.add(g); piezasMano(g, new THREE.MeshLambertMaterial({ color: u.m.manos.color, map: u.m.manos.map }), i ? 1 : -1, 'puno'); g.scale.setScalar(1.2); return { g, fuera }; }); }
  for (const { g, fuera } of u.punosG) { g.visible = si; for (const o of fuera) o.visible = !si; }
}

/**
 * Coloca el arma y los brazos. st: { apunta: 0..1, incl, tension: 0..1, golpe: 0..1 (retroceso), recarga: 0..1, corre, t }
 *  u.mano es el grupo donde está el modelo del arma (hijo del muñeco)
 */
export function empunar(u, tipo, st) {
  const J = u.J, G = u.mano, inc = st.incl || 0, dt = st.dt ?? 0.016;
  u.apS = (u.apS || 0) + ((st.apunta ? 1 : 0) - (u.apS || 0)) * Math.min(1, dt * 11); u.golpe = Math.max(0, (u.golpe || 0) - dt * 7);
  const k = suave(u.apS), gol = u.golpe, resp = Math.sin((st.t || 0) * 2.1) * 0.006, bote = st.corre ? Math.abs(Math.sin(u.fase || 0)) * 0.022 : 0;
  punos(u, true);
  // rodillas algo dobladas al apuntar quieto
  const quieto = k * (1 - Math.min(1, st.corre || 0));
  if (quieto > 0.01) { J.raiz.position.y -= 0.05 * quieto; J.musloI.rotation.z += 0.5 * quieto; J.rodillaI.rotation.z -= 0.52 * quieto; J.musloD.rotation.z += -0.12 * quieto; J.rodillaD.rotation.z -= 0.42 * quieto; J.tobilloD.rotation.z += 0.45 * quieto; J.musloD.rotation.x -= 0.1 * quieto; }
  const A = AGARRES[tipo];
  J.torso.rotation.y *= 0.4;
  const pon = (pos, gi, rol, ob = G) => { ob.position.set(...pos); ob.rotation.set(rol, gi, inc * 0.98, 'YZX'); ob.updateMatrix(); };
  const base = [0, 0, 0]; { const m = matPecho(J); base[0] = m.elements[12]; base[1] = m.elements[13]; base[2] = m.elements[14]; }
  const enPecho = (x, y, z, ob = G) => V(x, y, z).applyMatrix4(ob.matrix).applyMatrix4(_I), dir = (x, y, z, ob = G) => V(x, y, z).applyQuaternion(ob.quaternion).applyQuaternion(_q);
  const cuerpo = (giro) => { J.torso.rotation.y -= giro * 0.6; J.pecho.rotation.y -= giro * 0.4; J.pecho.rotation.z += inc * 0.18 - 0.05 * k; J.cuello.rotation.y += giro * 0.65; J.cabeza.rotation.y += giro * 0.35; J.cabeza.rotation.z += inc * 0.6; const m = matPecho(J); _I.copy(m).invert(); _q.setFromRotationMatrix(_I); };
  // la muñeca queda un poco detrás del punto que agarra, según hacia dónde van los dedos
  const coge = (i, p, dedos, palma, polo, ob = G, l = 0.072) => { const f = dir(...dedos, ob).normalize(), T = enPecho(...p, ob).addScaledVector(f, -l); mano(J, i, T, V(...polo).applyQuaternion(_q), f, dir(...palma, ob)); };

  if (A) {
    const [cx, cy, cz] = A.cadera, [ax, ay, az] = A.cara, giro = A.giro * k;
    const rec = st.recarga ? Math.sin(Math.min(1, st.recarga) * Math.PI) : 0;
    const p = [base[0] * 0.5 + mz(cx, ax, k) - gol * 0.05, 1.2 + (J.raiz.position.y || 0) + mz(cy, ay, k) + resp * (1 - k * 0.6) - bote - rec * 0.05, mz(cz, az, k)];
    // al mirar arriba o abajo el arma gira alrededor del hombro
    const dx = Math.cos(inc) - 1, dy = Math.sin(inc); p[1] += dy * p[0] * 0.85; p[0] += dx * p[0] * 0.6;
    pon(p, (1 - k) * 0.06, -rec * 0.5); G.rotation.z += gol * 0.09 - rec * 0.15; G.updateMatrix(); cuerpo(giro + (1 - k) * 0.22);
    J.cuello.rotation.z -= 0.3 * k; J.cabeza.rotation.z += 0.12 * k; J.cabeza.rotation.x += 0.22 * k; J.cuello.position.x = 0.035 * k;
    coge(1, A.d, [0.72, -0.35, -0.55], [0.1, 0, -1], [-0.55, -0.75, mz(0.55, 0.95, k)]);
    if (rec > 0.05) coge(0, [mz(A.i[0], 0.05, rec), mz(A.i[1], -0.24 - Math.sin(st.t * 9) * 0.05, rec), -0.02], [0.4, 0.75, 0.5], [0.2, 0.3, 1], [-0.1, -1, -0.5]);
    else if (A.arriba) coge(0, A.i, [0.35, -0.8, 0.5], [0, -0.4, 1], [-0.1, -0.4, -1]);
    else coge(0, A.i, [0.42, 0.62, 0.66], [0, 1, 0.35], [0.05, -1, -0.45]);
  } else if (tipo === 'pistolas') {
    // una en cada mano: al apuntar, los dos brazos estirados
    if (!u.pistola2) { u.pistola2 = new THREE.Group(); G.parent.add(u.pistola2); u.pistola2.add(G.children[0].clone()); }
    u.pistola2.visible = true; const x = mz(0.36, 0.52, k) - gol * 0.05, y = 1.2 + (J.raiz.position.y || 0) + mz(0.05, 0.42, k) + Math.sin(inc) * 0.42 - bote + resp, z = mz(0.2, 0.085, k);
    pon([x, y, z], 0, 0); pon([x, y, -z], 0, 0, u.pistola2); G.rotation.z += gol * 0.2; G.updateMatrix(); cuerpo(0);
    coge(1, [-0.055, -0.095, 0], [0.86, -0.3, -0.3], [0, 0, -1], [-0.4, -0.8, 0.9]); coge(0, [-0.055, -0.095, 0], [0.86, -0.3, 0.3], [0, 0, 1], [-0.4, -0.8, -0.9], u.pistola2);
  } else if (tipo === 'arco') {
    // de perfil: el brazo izquierdo estirado con el arco y la derecha tirando de la cuerda hasta la mejilla
    const te = st.tension || 0, tira = Math.max(suave(Math.min(1, te * 3)), k * 0.5), giro = mz(0.3, 1.15, tira);
    pon([mz(0.36, 0.6, tira), 1.2 + (J.raiz.position.y || 0) + mz(0.0, 0.29, tira) + Math.sin(inc) * 0.5 - bote + resp, mz(-0.06, 0.03, tira)], mz(0.25, 0, tira), mz(0.55, 0.12, tira)); cuerpo(giro);
    J.cabeza.rotation.x += 0.1 * tira;
    coge(0, [0.03, -0.01, 0], [0.75, 0.05, 0.6], [0.2, 0, 1], [-0.1, -0.7, -0.8]);
    const cx = -0.075 - te * 0.33; if (te > 0.02 || tira > 0.4) coge(1, [cx, 0.0, 0.02], [0.75, 0.05, -0.65], [0, 0, -1], [-0.9, 0.35, 0.6], G, 0.085); else mano(J, 1, V(0.12, -0.2, 0.26), V(-1, -0.2, 0.4), V(0.7, -0.7, 0), V(0, 0, -1));
  } else {   // cuchillo: delante y listo; al dar la cuchillada, el brazo sale disparado
    const g = gol; pon([mz(0.36, 0.62, g), 1.2 + (J.raiz.position.y || 0) + mz(0.02, 0.2, g) + Math.sin(inc) * 0.3 - bote + resp, mz(0.2, 0.05, g)], 0.15, 0.2); G.rotation.z += 0.45 * (1 - g); G.updateMatrix(); cuerpo(mz(-0.15, -0.55, g));
    coge(1, [-0.015, 0, 0], [0.55, -0.6, -0.45], [0.2, 0, -1], [-0.7, -0.5, 0.8]);
    mano(J, 0, V(0.27, 0.02, -0.15), V(-0.2, -1, -0.6), V(0.8, 0.55, 0.2), V(0, 0, 1));
  }
  if (tipo !== 'pistolas' && u.pistola2) u.pistola2.visible = false;
}
// deja las manos como estaban (sin arma: trepando, por ejemplo)
export function soltar(u) { punos(u, false); if (u.pistola2) u.pistola2.visible = false; }
export { geo };
