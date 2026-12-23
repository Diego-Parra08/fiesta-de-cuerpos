// ============================================================
//  Personajes con modelo 3D propio (hechos en Blender, archivo .glb)
//  El modelo tiene su esqueleto; cada fotograma copia la pose de las juntas
//  del muñeco normal, así que baila, hace emotes y juega igual que los demás.
//  Ejes del muñeco: mira hacia +x, arriba +y, su derecha +z.
// ============================================================
import { THREE, ocultar } from './avatar3d.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { DRACOLoader } from './lib/DRACOLoader.js';
import * as SkeletonUtils from './lib/SkeletonUtils.js';

const cargador = new GLTFLoader();
const draco = new DRACOLoader(); draco.setDecoderPath('js/lib/draco/');
cargador.setDRACOLoader(draco);
const cache = new Map();
export function cargarModelo(id) {
  if (!cache.has(id)) {
    cache.set(id, new Promise((ok, mal) => cargador.load(`modelos/${id}.glb`, (gl) => {
      gl.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          m.envMapIntensity = 0.7;
          if (/pelo/i.test(m.name)) { m.alphaTest = 0.32; m.transparent = false; m.side = THREE.DoubleSide; m.depthWrite = true; m.roughness = 0.45; }
          else if (m.map && m.map.format === THREE.RGBAFormat && /petalo|flor/i.test(m.name)) m.side = THREE.DoubleSide;
          else if (!/piel|ojos/i.test(m.name)) m.side = THREE.DoubleSide;
          if (/piel/i.test(m.name)) { m.roughness = 0.66; m.envMapIntensity = 0.5; }
          if (/ojos/i.test(m.name)) { m.roughness = 0.2; m.envMapIntensity = 0.5; }
        }
      });
      ok(gl);
    }, undefined, mal)));
  }
  return cache.get(id);
}

// junta del muñeco -> hueso del modelo
const MAPA = {
  cadera: 'pelvis', torso: 'spine_01', pecho: 'spine_03', cuello: 'neck_01', cabeza: 'head',
  hombroI: 'upperarm_l', codoI: 'lowerarm_l', munecaI: 'hand_l',
  hombroD: 'upperarm_r', codoD: 'lowerarm_r', munecaD: 'hand_r',
  musloI: 'thigh_l', rodillaI: 'calf_l', tobilloI: 'foot_l',
  musloD: 'thigh_r', rodillaD: 'calf_r', tobilloD: 'foot_r',
};
// los brazos del modelo están en "A": en reposo el muñeco los tiene colgando
const BRAZOS = new Set(['upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r']);
const ESCALA = 1.08;
// dedos por gesto: [índice, corazón, anular, meñique] -> doblez de las tres falanges; y el pulgar
const REC = [0.04, 0.05, 0.03], PUNO = [1.35, 1.65, 1.0], REL = [0.22, 0.28, 0.22];
const DEDOS = {
  rel: [REL, REL, REL, REL, 0.15], abierta: [REL, REL, REL, REL, 0.05], plana: [REC, REC, REC, REC, 0.0],
  puno: [PUNO, PUNO, PUNO, PUNO, 0.75], pulgar: [PUNO, PUNO, PUNO, PUNO, -0.35], indice: [REC, PUNO, PUNO, PUNO, 0.7], medio: [PUNO, REC, PUNO, PUNO, 0.7],
  gafas: [[0.9, 1.0, 0.5], REL, REC, REC, 0.45],
};
const NOMD = ['index', 'middle', 'ring', 'pinky'];
const suave = (a, b, x) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); };

export function ponerReal(g, id) {
  const u = g.userData, J = u.J;
  // esconder el muñeco normal
  for (const k of Object.keys(J)) for (const o of J[k].children) if (o.isMesh && !u.ropa.includes(o) && o.visible) ocultar(g, o);
  u.craneo.visible = false;
  const quitaManos = () => { if (u.manoBase) for (let i = 0; i < 2; i++) { u.manoBase[i].visible = false; if (u.manosG) for (const x of Object.values(u.manosG[i])) x.visible = false; } };
  quitaManos();
  const caja = new THREE.Group(); g.add(caja); u.ropa.push(caja);
  const estado = { listo: false };
  u.real = { actualizar: () => { quitaManos(); if (estado.fn) estado.fn(); }, caja };
  const miReal = u.real;
  // en las partidas y en los muñecos pequeños, la versión ligera (muchos menos triángulos)
  cargarModelo(u.calidad === 'alta' && !u.ligero ? id : id + '_b').then((gl) => {
    if (u.real !== miReal) return;            // ya se cambió de outfit
    const modelo = SkeletonUtils.clone(gl.scene);
    modelo.rotation.y = Math.PI / 2;          // el modelo mira a +z: lo giramos hacia +x
    modelo.scale.setScalar(ESCALA);
    caja.add(modelo);
    // huesos
    const huesos = {}; modelo.traverse((o) => { if (o.isBone) huesos[o.name] = o; });
    const orden = []; modelo.traverse((o) => { if (o.isBone) orden.push(o); });
    g.updateMatrixWorld(true);
    const qG = new THREE.Quaternion(), qGi = new THREE.Quaternion();
    const mundoRel = (o, out) => { o.getWorldQuaternion(out); g.getWorldQuaternion(qG); return out.premultiply(qG.invert()); };
    const reposo = new Map();
    for (const b of orden) {
      const W = mundoRel(b, new THREE.Quaternion());
      let C = new THREE.Quaternion();
      if (BRAZOS.has(b.name)) {
        // dirección del hueso en reposo (hacia su hijo) -> hacia abajo
        const hijo = b.children.find((c) => c.isBone);
        if (hijo) {
          const p0 = b.getWorldPosition(new THREE.Vector3()), p1 = hijo.getWorldPosition(new THREE.Vector3());
          const d = p1.sub(p0).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
          C.setFromUnitVectors(d, new THREE.Vector3(0, -1, 0));
        }
      }
      reposo.set(b, { local: b.quaternion.clone(), W, C });
    }
    // dedos: cada uno con sus tres falanges (se doblan sobre su eje X)
    const dedos = ['l', 'r'].map((l) => ({ d: NOMD.map((n) => [1, 2, 3].map((k) => huesos[`${n}_0${k}_${l}`])), p: [1, 2, 3].map((k) => huesos[`thumb_0${k}_${l}`]), rep: null, act: DEDOS.rel.map((x) => (Array.isArray(x) ? [...x] : x)) }));
    for (const m of dedos) { m.rep = m.d.map((f) => f.map((b) => b && b.quaternion.clone())); m.rp = m.p.map((b) => b && b.quaternion.clone()); }
    const ejeX = new THREE.Vector3(1, 0, 0), qd = new THREE.Quaternion();
    const armada = () => u.mano && u.mano.children.length > 0;
    function moverDedos() {
      dedos.forEach((m, i) => {
        const tipo = (u.gestoAhora && u.gestoAhora[i]) || (u.agarre || (i === 1 && armada()) ? 'puno' : 'rel'), des = DEDOS[tipo] || DEDOS.rel;
        m.d.forEach((f, a) => f.forEach((b, k) => { if (!b) return; m.act[a][k] += (des[a][k] - m.act[a][k]) * 0.35; reposo.get(b).local.copy(m.rep[a][k]).multiply(qd.setFromAxisAngle(ejeX, m.act[a][k])); }));
        m.act[4] += (des[4] - m.act[4]) * 0.35;
        m.p.forEach((b, k) => { if (b) reposo.get(b).local.copy(m.rp[k]).multiply(qd.setFromAxisAngle(ejeX, m.act[4] * [0.5, 0.8, 0.9][k])); });
      });
    }
    // expresiones: formas de la cara que vienen dentro del modelo
    const conCara = []; modelo.traverse((o) => { if (o.isMesh && o.morphTargetDictionary) conCara.push(o); });
    const forma = { boca: 0, enfado: 0, pena: 0, parpado: 0, risa: 0 };
    let tP = 0, sigP = 2 + Math.random() * 3, antes = performance.now();
    function moverCara() {
      const e = miReal.cara || {}, ah = performance.now(), dt = Math.min(0.1, (ah - antes) / 1000); antes = ah; tP += dt;
      if (tP > sigP + 0.16) { tP = 0; sigP = 2 + Math.random() * 3.5; }
      const pest = tP > sigP ? Math.sin((tP - sigP) / 0.16 * Math.PI) : 0;
      const des = { boca: Math.min(1, (e.boca || 0) * 0.95), enfado: Math.max(e.enfado || 0, (e.ceno || 0) * 0.55), pena: e.llanto ? 1 : 0, parpado: Math.max(e.parpados || 0, 0), risa: e.risa || 0 };
      for (const k of Object.keys(forma)) forma[k] += (des[k] - forma[k]) * (miReal.deGolpe ? 1 : 0.3);
      for (const o of conCara) for (const k of Object.keys(forma)) { const n = o.morphTargetDictionary[k]; if (n !== undefined) o.morphTargetInfluences[n] = k === 'parpado' ? Math.max(forma[k], pest) : forma[k]; }
    }
    const invJ = {}; for (const [j, b] of Object.entries(MAPA)) if (huesos[b]) invJ[b] = J[j];
    const raizRep = J.raiz.position.clone();
    const deseado = new Map(), mundo = new Map();
    const tmp = new THREE.Quaternion(), tmp2 = new THREE.Quaternion();
    const raizModelo = new THREE.Quaternion();
    // centro de la cabeza en reposo y tamaño de la cara (para lágrimas, humo y manos en la cara)
    const enG = (o, out) => g.worldToLocal(o.getWorldPosition(out));
    const cabM = huesos.head, ojM = modelo.getObjectByName('ojos'), cCab = new THREE.Vector3(0, 0.1, 0.02);
    miReal.expr = { esc: 0.74, x: 0.028, y: 0.02 };
    if (ojM) { ojM.geometry.computeBoundingBox(); }
    const P = {}; for (const k of ['SA', 'WA', 'SB', 'EB', 'WB', 'HA', 'HB', 'CA', 'CB', 'T', 'd', 'po', 'E2', 'v1', 'v2', 'WA2', 'SA2', 'SB2']) P[k] = new THREE.Vector3();
    const cadRep = huesos.pelvis ? enG(huesos.pelvis, new THREE.Vector3()) : new THREE.Vector3(0, 0.9, 0);     // la cadera del modelo de pie
    const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qP = new THREE.Quaternion();
    // corrige los brazos: el modelo no mide lo mismo que el muñeco, así las manos
    // llegan justo a la cara, a la cadera o a la otra mano cuando toca
    function ajustarBrazos() {
      modelo.updateMatrixWorld(true);
      P.HA.set(0, 0.15, 0); J.cabeza.localToWorld(P.HA); g.worldToLocal(P.HA);
      P.HB.copy(cCab); cabM.localToWorld(P.HB); g.worldToLocal(P.HB);
      enG(J.munecaI, P.WA); enG(J.munecaD, P.WA2); const juntas = 1 - suave(0.2, 0.42, P.WA.distanceTo(P.WA2));
      enG(J.hombroI, P.SA); enG(J.hombroD, P.SA2); P.CA.copy(P.SA).add(P.SA2).multiplyScalar(0.5);
      enG(huesos.upperarm_l, P.SB); enG(huesos.upperarm_r, P.SB2); P.CB.copy(P.SB).add(P.SB2).multiplyScalar(0.5);
      for (const [l, L] of [['l', 'I'], ['r', 'D']]) {
        const hu = huesos['upperarm_' + l], co = huesos['lowerarm_' + l], ma = huesos['hand_' + l];
        enG(J['muneca' + L], P.WA); enG(J['hombro' + L], P.SA); enG(hu, P.SB); enG(co, P.EB); enG(ma, P.WB);
        const a = P.EB.distanceTo(P.SB), b = P.WB.distanceTo(P.EB), rat = (a + b) / 0.535;
        const wc = 1 - suave(0.3, 0.46, P.WA.distanceTo(P.HA));
        if (wc < 0.01 && juntas < 0.01 && !u.agarre) continue;
        P.T.copy(P.WB).lerp(P.v1.copy(P.WA).sub(P.CA).multiplyScalar(rat).add(P.CB), juntas);
        P.T.lerp(P.v1.copy(P.WA).sub(P.HA).multiplyScalar(0.9).add(P.HB), wc);
        if (u.agarre) P.T.copy(P.WA);                 // con un arma: la mano, justo donde está la empuñadura
        P.d.copy(P.T).sub(P.SB); const d = Math.min(Math.max(P.d.length(), Math.abs(a - b) + 0.02), (a + b) * 0.998); P.d.normalize();
        P.po.copy(P.EB).sub(P.SB); P.po.addScaledVector(P.d, -P.po.dot(P.d)); if (P.po.lengthSq() < 1e-6) P.po.set(-1, -0.4, 0).addScaledVector(P.d, 0); P.po.normalize();
        const ca = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))), sa = Math.sqrt(1 - ca * ca);
        P.E2.copy(P.SB).addScaledVector(P.d, a * ca).addScaledVector(P.po, a * sa); P.T.copy(P.SB).addScaledVector(P.d, d);
        qA.setFromUnitVectors(P.v1.copy(P.EB).sub(P.SB).normalize(), P.v2.copy(P.E2).sub(P.SB).normalize());
        const Wh = qA.clone().multiply(mundo.get(hu));
        qB.setFromUnitVectors(P.v1.copy(P.WB).sub(P.EB).normalize(), P.v2.copy(P.T).sub(P.E2).normalize());
        const Wc = qB.clone().multiply(mundo.get(co)), Wm = mundo.get(ma);
        hu.quaternion.copy(qP.copy(mundo.get(hu.parent) || mundoDe(hu.parent)).invert().multiply(Wh));
        co.quaternion.copy(qP.copy(Wh).invert().multiply(Wc)); ma.quaternion.copy(qP.copy(Wc).invert().multiply(Wm));
      }
    }
    function copiarPose() {
      moverDedos(); moverCara();
      caja.position.copy(J.raiz.position).sub(raizRep);
      if (u.cayendo) { // tumbado: la cadera del modelo tiene que quedar donde la del muñeco, aunque el cuerpo entero gire
        P.d.copy(cadRep); P.T.set(0, 0.9, 0).applyQuaternion(J.raiz.quaternion).add(J.raiz.position).add(P.v1.copy(cadRep).sub(P.v2.set(0, 0.9, 0)).applyQuaternion(J.raiz.quaternion)); caja.position.copy(P.T).sub(P.d);
      }
      // rotación del contenedor del modelo (fija) relativa al muñeco
      raizModelo.copy(modelo.quaternion);
      deseado.clear(); mundo.clear();
      for (const b of orden) {
        const jn = invJ[b.name];
        if (!jn) continue;
        const r = reposo.get(b);
        mundoRel(jn, tmp);                              // rotación de la junta (desde su reposo = identidad)
        deseado.set(b, tmp.clone().multiply(r.C).multiply(r.W));
      }
      for (const b of orden) {
        const padre = b.parent;
        const Wp = padre && padre.isBone ? mundo.get(padre) : mundoDe(padre);
        const r = reposo.get(b);
        const des = deseado.get(b);
        if (des) { b.quaternion.copy(tmp2.copy(Wp).invert().multiply(des)); mundo.set(b, des); }
        else { b.quaternion.copy(r.local); mundo.set(b, Wp.clone().multiply(r.local)); }
      }
      if (u.calidad === 'alta' || u.agarre) ajustarBrazos();
    }
    // rotación (relativa al muñeco) de un objeto que no es hueso (contenedores del modelo)
    function mundoDe(o) {
      const q = new THREE.Quaternion();
      let cur = o; const cadena = [];
      while (cur && cur !== g) { cadena.push(cur); cur = cur.parent; }
      for (let i = cadena.length - 1; i >= 0; i--) q.multiply(cadena[i].quaternion);
      return q;
    }
    // ---- partido por la mitad (espada): la malla es una sola pieza, así que se separa por la cintura.
    // Cada punto se queda solo con los huesos de su mitad, y las caras que unían las dos se quitan.
    const arribaH = new Set(); huesos.spine_01 && huesos.spine_01.traverse((o) => arribaH.add(o));
    let corte = null; const enteras = [], qI = new THREE.Quaternion();
    function partida(o) {
      const G = o.geometry; if (G.userData.partida) return G.userData.partida;
      const P = G.clone(), I = P.attributes.skinIndex, W = P.attributes.skinWeight, hs = o.skeleton.bones, arr = new Uint8Array(I.count), up = hs.indexOf(huesos.spine_01), ab = hs.indexOf(huesos.pelvis);
      for (let k = 0; k < I.count; k++) {
        const w = [0, 1, 2, 3].map((q) => W.getComponent(k, q)), id = [0, 1, 2, 3].map((q) => I.getComponent(k, q)), es = id.map((q) => arribaH.has(hs[q])); const suma = w.reduce((a, b, q) => a + (es[q] ? b : 0), 0), tot = w[0] + w[1] + w[2] + w[3], A = suma > tot / 2; arr[k] = A ? 1 : 0;
        for (let q = 0; q < 4; q++) if (es[q] !== A) I.setComponent(k, q, A ? up : ab);
      }
      const idx = P.index, bien = []; for (let k = 0; k < idx.count; k += 3) { const a = idx.getX(k), b = idx.getX(k + 1), c = idx.getX(k + 2); if (arr[a] === arr[b] && arr[b] === arr[c]) bien.push(a, b, c); }
      P.setIndex(bien); G.userData.partida = P; return P;
    }
    miReal.partir = (si) => {
      if (si && !corte && huesos.spine_01) {
        modelo.updateMatrixWorld(true); const b = huesos.spine_01, t = J.torso; qI.copy(t.getWorldQuaternion(new THREE.Quaternion())).invert();
        corte = { b, pos: b.position.clone(), o: b.getWorldPosition(new THREE.Vector3()).sub(t.getWorldPosition(new THREE.Vector3())).applyQuaternion(qI) };
        modelo.traverse((o) => { if (o.isSkinnedMesh && o.geometry.index) { enteras.push([o, o.geometry]); o.geometry = partida(o); } });
      } else if (!si && corte) { corte.b.position.copy(corte.pos); for (const [o, G] of enteras) o.geometry = G; enteras.length = 0; corte = null; }
    };
    if (u.calidad !== 'alta') setTimeout(() => { if (u.real === miReal) modelo.traverse((o) => { if (o.isSkinnedMesh && o.geometry.index) partida(o); }); }, 3500);      // en partida: se prepara antes, para que no dé un tirón
    function moverMitad() { // la columna (y todo lo que cuelga de ella) va donde esté la mitad de arriba
      const b = corte.b; J.torso.updateWorldMatrix(true, false); b.parent.updateWorldMatrix(true, false);
      P.T.copy(corte.o).applyQuaternion(J.torso.getWorldQuaternion(qI)).add(P.d.setFromMatrixPosition(J.torso.matrixWorld)); b.position.copy(b.parent.worldToLocal(P.T));
    }
    estado.fn = () => { copiarPose(); if (corte) moverMitad(); };
    copiarPose();
  });
}
