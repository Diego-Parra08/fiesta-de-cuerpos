// ============================================================
//  post3d.js — El acabado de la imagen 3D
// ------------------------------------------------------------
//  Después de dibujar la escena se le da un repaso, como en los
//  juegos de consola:
//   · SOMBRA DE CONTACTO: los rincones y lo que toca el suelo se
//     oscurecen un poco (así las cosas «pesan» y no flotan)
//   · RESPLANDOR: la lava, el neón, el fuego y las luces brillan
//   · COLOR: algo más de contraste y viveza, y esquinas más oscuras
//  Solo con calidad alta o media-alta (ver calidad.js). Si el móvil
//  no puede, se dibuja como siempre.
// ============================================================
import * as THREE from './lib/three.module.min.js';

const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = {
  // lo que pasa de blanco (luces y brillos), en pequeño
  claro: `varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) < .5 ? -1. : 1.); vec3 q = min(texture2D(t, u + o * px).rgb, vec3(6.)); float l = max(q.r, max(q.g, q.b)); c += q * smoothstep(1.02, 1.7, l); } gl_FragColor = vec4(c * .25, 1.); }`,
  borra: `varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, u).rgb * .227; c += (texture2D(t, u + d * 1.385).rgb + texture2D(t, u - d * 1.385).rgb) * .316; c += (texture2D(t, u + d * 3.231).rgb + texture2D(t, u - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`,
  sombra: `varying vec2 u; uniform sampler2D z; uniform vec2 px; uniform vec4 pr; uniform float rad;
    float lz(float d){ return 2. * pr.z * pr.w / (pr.w + pr.z - (d * 2. - 1.) * (pr.w - pr.z)); }
    vec3 P(vec2 q){ float d = lz(texture2D(z, q).x); return vec3((q * 2. - 1.) * pr.xy * d, -d); }
    void main(){ vec3 p = P(u); float lej = -p.z; if (lej > 55.) { gl_FragColor = vec4(1.); return; }
      vec3 a = P(u + vec2(px.x, 0.)) - p, b = p - P(u - vec2(px.x, 0.)), c = P(u + vec2(0., px.y)) - p, d = p - P(u - vec2(0., px.y));
      vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
      float r = clamp(rad / lej / pr.y * .5, px.y * 3., .16), g = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283, o = 0.;
      for (int i = 0; i < 9; i++) { float k = (float(i) + .6) / 9., q = g + float(i) * 2.4; vec3 v = P(u + vec2(cos(q) * pr.y / pr.x, sin(q)) * r * k) - p; float l = dot(v, v); o += max(0., dot(v, n) - .015 - lej * .0025) / (l + .02) * smoothstep(rad * rad * 2.6, rad * rad * .4, l); }
      gl_FragColor = vec4(mix(clamp(1. - o * rad * .235, .25, 1.), 1., smoothstep(35., 55., lej))); }`,
  final: `varying vec2 u; uniform sampler2D t, b1, b2, s; uniform float cs, cb, vi; uniform vec2 px;
    vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
    void main(){ vec3 c = texture2D(t, u).rgb;
      if (cs > 0.) { float a = (texture2D(s, u + px * vec2(-1., -1.)).r + texture2D(s, u + px * vec2(1., -1.)).r + texture2D(s, u + px * vec2(-1., 1.)).r + texture2D(s, u + px * vec2(1., 1.)).r) * .25; float l = dot(c, vec3(.3, .6, .1)); c *= mix(1., mix(a, 1., smoothstep(.9, 2., l)), cs); }
      c += (texture2D(b1, u).rgb * .55 + texture2D(b2, u).rgb * .75) * cb;
      c = mix(c, 1. - exp(-(c - .8) * 1.9) * .2 + vec3(0.), step(.8, c));                       // los blancos no se queman de golpe
      c = srgb(min(c, vec3(1.))); vec2 q = u - .5; c *= 1. - dot(q, q) * vi; gl_FragColor = vec4(c, 1.); }`,
};

let P = null, roto = false;
function crear(r) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), esc = new THREE.Scene(); malla.frustumCulled = false; esc.add(malla);
  const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG[f], uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
  const v2 = () => new THREE.Vector2();
  void r; return { cam, malla, esc, W: 0, H: 0, sombra: false, claro: M('claro', { t: null, px: v2() }), borra: M('borra', { t: null, d: v2() }), ao: M('sombra', { z: null, px: v2(), pr: new THREE.Vector4(), rad: 0.55 }), fin: M('final', { t: null, b1: null, b2: null, s: null, cs: 0, cb: 1, vi: 0.42, px: v2() }) };
}
function medidas(r, conSombra) {
  const t = r.getDrawingBufferSize(new THREE.Vector2()), W = t.x, H = t.y; if (P.W === W && P.H === H && P.sombra === conSombra) return; for (const k of ['A', 'S', 'B1', 'B2', 'C1', 'C2']) { P[k]?.depthTexture?.dispose(); P[k]?.dispose(); P[k] = null; }
  P.W = W; P.H = H; P.sombra = conSombra; const medio = { type: THREE.HalfFloatType, depthBuffer: false }, d = (n) => [Math.max(2, Math.round(W / n)), Math.max(2, Math.round(H / n))];
  P.A = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); if (conSombra) { P.A.depthTexture = new THREE.DepthTexture(W, H); P.S = new THREE.WebGLRenderTarget(...d(2), { depthBuffer: false }); }
  P.B1 = new THREE.WebGLRenderTarget(...d(4), medio); P.B2 = new THREE.WebGLRenderTarget(...d(4), medio); P.C1 = new THREE.WebGLRenderTarget(...d(10), medio); P.C2 = new THREE.WebGLRenderTarget(...d(10), medio);
}
function pasada(r, mat, destino) { P.malla.material = mat; r.setRenderTarget(destino); r.render(P.esc, P.cam); }

/** Dibuja la escena con el acabado. Devuelve false si no se puede (y se dibuja normal) */
export function renderizarConAcabado(E, cfg) {
  if (roto) return false; const r = E.renderer;
  try {
    if (!P) P = crear(r); medidas(r, cfg.contacto > 0); const c = E.camera, auto = r.shadowMap.autoUpdate; void auto;
    r.setRenderTarget(P.A); r.render(E.scene, c); const som = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    if (P.sombra) { const u = P.ao.uniforms, t = Math.tan(c.fov * Math.PI / 360); u.z.value = P.A.depthTexture; u.px.value.set(1 / P.W, 1 / P.H); u.pr.value.set(t * c.aspect, t, c.near, c.far); pasada(r, P.ao, P.S); }
    P.claro.uniforms.t.value = P.A.texture; P.claro.uniforms.px.value.set(1 / P.W, 1 / P.H); pasada(r, P.claro, P.B1);
    const bo = (de, a, dx, dy) => { P.borra.uniforms.t.value = de.texture; P.borra.uniforms.d.value.set(dx / de.width, dy / de.height); pasada(r, P.borra, a); };
    bo(P.B1, P.B2, 1, 0); bo(P.B2, P.B1, 0, 1); bo(P.B1, P.C1, 1, 0); bo(P.C1, P.C2, 0, 1); bo(P.C2, P.C1, 1.6, 0); bo(P.C1, P.C2, 0, 1.6);
    const u = P.fin.uniforms; u.t.value = P.A.texture; u.b1.value = P.B1.texture; u.b2.value = P.C2.texture; u.s.value = P.S ? P.S.texture : null; u.cs.value = P.S ? cfg.contacto * (E.contacto ?? 1) : 0; u.cb.value = E.resplandor ?? 1; u.vi.value = E.vineta ?? 0.42; if (P.S) u.px.value.set(0.5 / P.S.width, 0.5 / P.S.height);
    pasada(r, P.fin, null); r.shadowMap.needsUpdate = som; return true;
  } catch (e) { roto = true; console.warn('sin acabado:', e.message); try { r.setRenderTarget(null); } catch { /* nada */ } return false; }
}
