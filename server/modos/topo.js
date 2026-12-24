// ============================================================
//  server/modos/topo.js — EL TOPO (3D)
// ------------------------------------------------------------
//  Todos trabajan en una cocina sacando platos antes de que acabe el
//  tiempo. Uno (dos si sois 8 o más) es EL TOPO y solo lo sabe él.
//   · Cocineros: coger ingredientes, cortar, freír, montar y entregar.
//   · El topo parece uno más, pero sabotea sin que lo vean: quemar,
//     estropear platos, esconder ingredientes, robar, aceite, luz.
//   · Cualquiera puede tocar la CAMPANA: se para todo, se discute
//     45 segundos y se vota a quién se echa.
//   · Ganan los cocineros si sacan los platos o echan al topo. Si no,
//     gana el topo.
//   · Los inocentes expulsados siguen ayudando como fantasmas (pero no
//     votan ni tocan la campana).
//  Botones: A = lo que toque según dónde estés, B = SALTAR,
//  C = SABOTEAR (solo le sale al topo).
//  Quién es el topo NO va en el estado: va por «secretos», a su móvil.
// ============================================================
const { Base3D, sitios, r1, r2, azar, entre, barajar, pl } = require('./base3d');
const { topo, bandera: comp } = require('../compartido');
const { MAPAS, construirMapa } = require('./topo-mapas');
const { INGR, PLATOS, COCINA } = topo;

const info = {
  id: 'topo', nombre: 'El topo', minJugadores: 4, bots: true, fiesta: { min: 4, ajustes: { tiempo: 180, mapa: 'azar' } }, tipo: 'individual', equipos() { return []; },
  botones: [{ id: 'a', texto: 'USAR' }, { id: 'b', texto: 'SALTAR' }, { id: 'c', texto: 'SABOTEAR' }],
  ajustes: [
    { clave: 'mapa', nombre: 'Cocina', tipo: 'opciones', defecto: 'azar', opciones: [{ v: 'azar', t: 'Al azar' }, ...Object.entries(MAPAS).map(([id, m]) => ({ v: id, t: m.nombre }))] },
    { clave: 'tiempo', nombre: 'Tiempo de cocina', tipo: 'opciones', defecto: 270, opciones: [{ v: 180, t: '3 min' }, { v: 270, t: '4:30' }, { v: 360, t: '6 min' }] },
    { clave: 'dificultad', nombre: 'Platos que hay que sacar', tipo: 'opciones', defecto: 1, opciones: [{ v: 0.8, t: 'Pocos' }, { v: 1, t: 'Normal' }, { v: 1.2, t: 'Muchos' }] },
  ],
};
const T_PAPEL = 6, T_REUNION = 45, T_VEREDICTO = 6, CD_SAB = 17, CD_CAMPANA = 20, T_OCULTA = 24, T_LUZ = 20;

class JuegoTopo extends Base3D {
  constructor(ajustes, jugadores) {
    super(ajustes); this.n = jugadores.length; const ids = Object.keys(MAPAS); this.mapa = construirMapa(ajustes.mapa === 'azar' || !MAPAS[ajustes.mapa] ? azar(ids) : ajustes.mapa, this.n); this.T = ajustes.tiempo || 270; this.tCocina = 0;
    this.est = this.mapa.est.map((e) => ({ ...e, it: null, p: 0, t0: 0, oculta: 0, mosca: false })); this.meta = Math.max(3, Math.round((this.T / 60) * (2.3 + this.n * 0.17) * (ajustes.dificultad || 1))); this.hechos = 0; this.luz = 1; this.tLuz = 0; this.charcos = []; this.pendientes = []; this.cdCampana = 12; this.votos = new Map(); this.pistas = []; this.fase = 'papel';
    const s = sitios(this.mapa, jugadores.length, 40); jugadores.forEach((d, k) => { this.anadirJugador(d); const j = this.jugadores.get(d.id); this.colocar(j, s[k][0], s[k][1], 0, Math.atan2(this.mapa.reunion.y - s[k][1], this.mapa.reunion.x - s[k][0])); });
    const nt = this.n >= 8 ? 2 : 1; for (const j of barajar([...this.jugadores.values()]).slice(0, nt)) j.topo = true; for (const e of this.est) if (e.t === 'mesa') this.nuevoPedido(e); this.secretoNuevo = true;
  }
  anadirJugador(d) { const j = this.crear(d, { topo: false, fan: false, mano: null, cdS: 8, ko: 0, uso: 0, campanas: 1, voto: null, stats: { ingredientes: 0, platos: 0, sabotajes: 0, votosBien: 0, caidas: 0, cortes: 0, quemados: 0 } }); this.jugadores.set(d.id, j); const [x, y] = sitios(this.mapa, 1, 40)[0]; this.colocar(j, x, y, 0, 0); return j; }
  secretos() { const S = {}, t = [...this.jugadores.values()].filter((j) => j.topo); for (const j of this.jugadores.values()) S[j.id] = { topo: j.topo ? 1 : 0, otros: j.topo ? t.filter((q) => q !== j).map((q) => q.id) : [], cs: r1(j.cdS) }; return S; }
  nuevoPedido(e) { const ya = this.est.filter((q) => q.t === 'mesa' && q !== e && q.rec).map((q) => q.rec), l = Object.keys(PLATOS).filter((k) => !ya.includes(k)); e.rec = azar(l.length ? l : Object.keys(PLATOS)); e.tiene = PLATOS[e.rec].lleva.map(() => 0); e.mosca = false; }
  lista(e) { return e.tiene.every(Boolean); }
  activos() { return [...this.jugadores.values()].filter((j) => !j.fan); }

  // la estación que tengo delante (la más cercana, con preferencia por la que miro)
  cerca(j, alc = COCINA.ALC, f = null) { let m = null, md = 1e9; for (const e of this.est) { if (f && !f(e)) continue; const dx = e.x - j.x, dy = e.t === 'ventana' ? Math.max(0, Math.abs(e.y - j.y) - 90) : e.y - j.y, d = Math.hypot(dx, dy); if (d > alc + (e.t === 'mesa' ? 8 : 0)) continue; const q = d - ((dx * Math.cos(j.dirV || 0) + dy * Math.sin(j.dirV || 0)) / (d || 1)) * 24; if (q < md) { md = q; m = e; } } return m; }
  // ¿qué hace el botón A aquí? -> [acción, estación]
  contexto(j) {
    if (j.fan && j.topo) return ['', null]; const h = j.mano, peso = (e) => { const dx = e.x - j.x, dy = e.t === 'ventana' ? 0 : e.y - j.y, d = Math.hypot(dx, dy) || 1; return d - (dx * Math.cos(j.dirV || 0) + dy * Math.sin(j.dirV || 0)) / d * 24; }, cand = this.est.filter((e) => { const dy = e.t === 'ventana' ? Math.max(0, Math.abs(e.y - j.y) - 90) : e.y - j.y; return Math.hypot(e.x - j.x, dy) <= COCINA.ALC + (e.t === 'mesa' ? 8 : 0); }).sort((a, b) => peso(a) - peso(b));
    for (const e of cand) {
      if (!h) { if (e.t === 'caja' && !e.oculta) return ['coger', e]; if (e.t === 'tabla' && e.it) return [e.it.e === 0 ? 'cortar' : 'recoger', e]; if (e.t === 'fogon' && e.it && e.it.e >= 2) return ['recoger', e]; if (e.t === 'mesa') { if (e.mosca) return ['limpiar', e]; if (this.lista(e)) return ['plato', e]; } if (e.t === 'luz' && !this.luz) return ['luz', e]; if (e.t === 'campana' && !j.fan && j.campanas > 0 && !this.cdCampana) return ['campana', e]; }
      else if (h.plato) { if (e.t === 'ventana') return ['entregar', e]; if (e.t === 'basura') return ['tirar', e]; }
      else { const I = INGR[h.i]; if (e.t === 'tabla' && !e.it && I.paso === 1 && h.e === 0) return ['cortar', e]; if (e.t === 'fogon' && !e.it && I.paso === 2 && h.e === 0) return ['freir', e]; if (e.t === 'mesa' && !e.mosca && h.e === I.paso && PLATOS[e.rec].lleva.some((q, k) => q === h.i && !e.tiene[k])) return ['poner', e]; if (e.t === 'basura') return ['tirar', e]; }
    }
    return ['', null];
  }
  // sabotaje que puede hacer el topo aquí mismo
  contextoTopo(j) { const e = this.cerca(j, COCINA.ALC + 12, (q) => (q.t === 'fogon' && q.it && q.it.e < 3) || (q.t === 'mesa' && !q.mosca && q.tiene.some(Boolean)) || (q.t === 'caja' && !q.oculta) || (q.t === 'luz' && this.luz) || (q.t === 'tabla' && q.it)); return e ? [{ fogon: 'quemar', mesa: 'mosca', caja: 'esconder', luz: 'apagar', tabla: 'robar' }[e.t], e] : ['aceite', null]; }

  actualizar(dt) {
    this.tiempo += dt; this.tFase += dt; const js = [...this.jugadores.values()], F = this.fase, coc = F === 'cocina';
    for (const j of js) {
      j.ko = Math.max(0, j.ko - dt); if (coc) j.cdS = Math.max(0, j.cdS - dt); const a = this.pulsa(j, 'a'), c = this.pulsa(j, 'c');
      this.mover(j, dt, { para: !coc && F !== 'fin' || j.ko > 0, mult: j.fan ? 0.85 : j.mano ? 0.94 : 1 }); if (Math.hypot(j.vx, j.vy) > 0.6) j.dirV = Math.atan2(j.vy, j.vx); if (!coc || j.ko > 0) { j.uso = 0; continue; }
      const [ac, e] = this.contexto(j); j.ac = ac; j.acE = e ? e.id : -1; if (a && ac && ac !== 'cortar' && ac !== 'limpiar' && ac !== 'luz') this.usar(j, ac, e); this.mantener(j, ac, e, dt, a); if (c && j.topo && !j.fan && !j.cdS) this.sabotear(j);
    }
    this.separar(js.filter((j) => !j.fan), 25);
    if (F === 'papel') { if (this.tFase > T_PAPEL) this.poner('cocina', 'ya'); return; }
    if (F === 'reunion') { const v = this.activos(); if (this.tFase > T_REUNION || (this.tFase > 4 && v.every((j) => j.voto !== null))) this.contar(); return; }
    if (F === 'veredicto') { if (this.tFase > T_VEREDICTO) { if (this.finDe) this.acabar(this.finDe); else { this.poner('cocina', 'sigue'); this.cdCampana = CD_CAMPANA; } } return; }
    if (F === 'fin' || !coc) return;
    this.tCocina += dt; this.cdCampana = Math.max(0, this.cdCampana - dt); this.cocinar(dt);
    if (this.hechos >= this.meta) return this.acabar('cocineros'); if (this.tCocina >= this.T) return this.acabar('topo');
    const t = this.activos().filter((j) => j.topo).length, b = this.activos().length - t; if (!t) return this.acabar('cocineros'); if (t >= b) this.acabar('topo');
  }
  poner(f, ev) { this.fase = f; this.tFase = 0; if (ev) this.eventos.push({ t: ev }); }
  // cosas que hay que mantener pulsadas: cortar, limpiar y arreglar la luz
  mantener(j, ac, e, dt, a) {
    if (!j.entrada.a || (ac !== 'cortar' && ac !== 'limpiar' && ac !== 'luz')) { j.uso = 0; return; } if (a) j.sost = ac + e.id; if (j.sost !== ac + e.id) { j.uso = 0; return; }
    if (ac === 'cortar') { if (j.mano) { e.it = j.mano; e.p = 0; j.mano = null; } e.p += dt / COCINA.CORTAR; j.uso = Math.min(1, e.p); if (e.p >= 1) { e.it.e = 1; e.p = 0; j.uso = 0; j.stats.cortes++; j.mano = e.it; e.it = null; j.sost = null; this.eventos.push({ t: 'cortado', id: j.id, x: e.x, y: e.y }); } return; }
    j.uso += dt / (ac === 'luz' ? COCINA.LUZ : COCINA.LIMPIAR); if (j.uso >= 1) { j.uso = 0; j.sost = null; if (ac === 'luz') { this.luz = 1; this.eventos.push({ t: 'luz', si: 1, id: j.id }); } else { e.mosca = false; const k = e.tiene.lastIndexOf(1); if (k >= 0) e.tiene[k] = 0; this.eventos.push({ t: 'limpio', id: j.id, x: e.x, y: e.y }); } }
  }
  usar(j, ac, e) {
    const ev = (t, m = {}) => this.eventos.push({ t, id: j.id, x: e.x, y: e.y, ...m });
    if (ac === 'coger') { j.mano = { i: e.ing, e: 0 }; ev('coge', { i: e.ing }); }
    else if (ac === 'recoger') { j.mano = e.it; if (e.it.e === 3) j.stats.quemados++; e.it = null; e.t0 = 0; ev('coge', { i: j.mano.i }); }
    else if (ac === 'freir') { e.it = j.mano; j.mano = null; e.t0 = 0; e.prisa = 0; ev('frie'); }
    else if (ac === 'poner') { const k = PLATOS[e.rec].lleva.findIndex((q, n) => q === j.mano.i && !e.tiene[n]); e.tiene[k] = 1; j.mano = null; j.stats.ingredientes++; this.sumar(j.id, 1); ev('pone', { l: this.lista(e) ? 1 : 0 }); }
    else if (ac === 'plato') { j.mano = { plato: e.rec }; this.nuevoPedido(e); ev('plato', { r: j.mano.plato }); }
    else if (ac === 'entregar') { this.hechos++; j.stats.platos++; this.sumar(j.id, 2); ev('entrega', { r: j.mano.plato, n: this.hechos }); j.mano = null; }
    else if (ac === 'tirar') { j.mano = null; ev('tira'); }
    else if (ac === 'campana') { j.campanas--; this.reunion(j); }
  }
  cocinar(dt) {
    for (const e of this.est) {
      if (e.oculta) e.oculta = Math.max(0, e.oculta - dt);
      if (e.t === 'fogon' && e.it) { e.t0 = (e.t0 || 0) + dt * (e.prisa ? 6 : 1); if (e.it.e === 0 && e.t0 >= COCINA.FREIR) { e.it.e = 2; this.eventos.push({ t: 'frito', x: e.x, y: e.y }); } if (e.it.e === 2 && e.t0 >= COCINA.FREIR + COCINA.QUEMAR) { e.it.e = 3; e.prisa = 0; this.eventos.push({ t: 'quemado', x: e.x, y: e.y }); this.pista('Se ha quemado la comida de un fogón', e.x, e.y, e.sab); e.sab = null; } }
    }
    if (!this.luz && (this.tLuz -= dt) <= 0) { this.luz = 1; this.eventos.push({ t: 'luz', si: 1 }); }
    for (const p of [...this.pendientes]) { p.t -= dt; if (p.t <= 0) { this.pendientes.splice(this.pendientes.indexOf(p), 1); p.f(); } }
    for (const c of [...this.charcos]) { c.v -= dt; if (c.v <= 0) { this.charcos.splice(this.charcos.indexOf(c), 1); continue; } for (const j of this.jugadores.values()) if (!j.fan && !j.ko && !(j.topo && c.de === j.id) && Math.hypot(j.x - c.x, j.y - c.y) < 34 && j.z < 6 && Math.hypot(j.vx, j.vy) > 1.5) { j.ko = 1.1; j.stats.caidas++; const llevaba = !!j.mano; j.mano = null; this.lanzar(j, Math.atan2(j.vy, j.vx), 5, 190); this.eventos.push({ t: 'resbala', id: j.id, m: llevaba ? 1 : 0, x: r1(j.x), y: r1(j.y) }); this.charcos.splice(this.charcos.indexOf(c), 1); this.pista(`${j.nombre} ha resbalado con aceite`, c.x, c.y, c.de, c.quien); break; } }
  }
  // ---------- sabotajes: el efecto llega un poco después, para que dé tiempo a disimular ----------
  sabotear(j) {
    const [s, e] = this.contextoTopo(j); j.cdS = CD_SAB; j.stats.sabotajes++; this.sumar(j.id, 2); const luego = (t, f) => this.pendientes.push({ t, f }), x = r1(j.x), y = r1(j.y); this.testigos(j, s);
    this.secretoNuevo = true; this.eventos.push({ t: 'sab', id: j.id, s, x, y });
    if (s === 'quemar') { e.prisa = 1; e.sab = j.id; e.quien = this.cercanos(e.x, e.y); } else if (s === 'mosca') { const q = this.cercanos(e.x, e.y); luego(2, () => { if (e.tiene.some(Boolean)) { e.mosca = true; this.eventos.push({ t: 'mosca', x: e.x, y: e.y }); this.pista(`Había una mosca en ${PLATOS[e.rec].nombre.toLowerCase()}`, e.x, e.y, j.id, q); } }); }
    else if (s === 'esconder') { const q = this.cercanos(e.x, e.y); luego(1.5, () => { e.oculta = T_OCULTA; this.eventos.push({ t: 'esconde', i: e.ing, x: e.x, y: e.y }); this.pista(`Ha desaparecido: ${INGR[e.ing].nombre.toLowerCase()}`, e.x, e.y, j.id, q); }); } else if (s === 'apagar') { const q = this.cercanos(e.x, e.y); luego(2, () => { this.luz = 0; this.tLuz = T_LUZ; this.eventos.push({ t: 'luz', si: 0 }); this.pista('Alguien ha apagado la luz', e.x, e.y, j.id, q); }); }
    else if (s === 'robar') { const q = this.cercanos(e.x, e.y); e.it = null; e.p = 0; this.eventos.push({ t: 'roba', x: e.x, y: e.y }); this.pista('Ha desaparecido lo que había en una tabla', e.x, e.y, j.id, q); } else this.charcos.push({ id: ++this.ids, x, y, v: 40, de: j.id, quien: this.cercanos(x, y) });
  }
  cercanos(x, y) { return this.activos().filter((j) => Math.hypot(j.x - x, j.y - y) < 330).map((j) => j.id); }
  // pista para la reunión: qué ha pasado y quién estaba cerca (siempre con algún inocente)
  pista(txt, x, y, topoId, quien = null) { let l = [...new Set(quien || this.cercanos(x, y))]; const des = topoId && this.activos().length > 4 && Math.random() < 0.25; if (des) l = l.filter((q) => q !== topoId); else if (topoId && !l.includes(topoId)) l.push(topoId); if (des) topoId = null; const o = barajar(this.activos().map((j) => j.id).filter((q) => !l.includes(q))); while (l.length < Math.min(3, this.activos().length)) l.push(o.pop()); l = l.filter(Boolean); if (l.length > 4) l = [...(topoId ? [topoId] : []), ...barajar(l.filter((q) => q !== topoId)).slice(0, topoId ? 3 : 4)]; this.pistas.push({ txt, l: barajar(l) }); if (this.pistas.length > 3) this.pistas.shift(); for (const j of this.jugadores.values()) if (j.bot) for (const q of l) if (q !== j.id) this.sospecha(j, q, 0.08); }
  sospecha(j, id, k) { j.sos = j.sos || {}; j.sos[id] = (j.sos[id] || 0) + k; }
  testigos(j, s) { for (const q of this.activos()) { if (q === j || !q.bot || q.topo) continue; const dx = j.x - q.x, dy = j.y - q.y, d = Math.hypot(dx, dy); if (d < 330 && comp.rayoMapa(this.mapa, q.x, q.y, q.z + 70, { x: dx / d, y: dy / d, z: 0 }, d) >= d - 30 && Math.random() < (this.luz ? 0.26 : 0.06) * (s === 'aceite' ? 0.6 : 1)) this.sospecha(q, j.id, 0.5); } }

  // ---------- reunión ----------
  reunion(j) {
    this.quien = j.id; this.poner('reunion'); this.votos.clear(); const v = [...this.jugadores.values()], R = this.mapa.reunion; v.sort((a, b) => (a.fan ? 1 : 0) - (b.fan ? 1 : 0)).forEach((q, k) => { const a = k / v.length * 6.283, r = 118; q.voto = null; q.uso = 0; q.dicho = 0; this.colocar(q, R.x + Math.cos(a) * r, R.y + Math.sin(a) * r, 0, a + Math.PI); }); this.eventos.push({ t: 'reunion', id: j.id });
  }
  accion(id, d) {
    const j = this.jugadores.get(id); if (!j || !d || this.fase !== 'reunion' || j.fan) return;
    // frases rápidas (para quien no esté hablando con los demás)
    if (d.t === 'frase') { const q = topo.FRASES[d.v | 0]; if (!q || (j.tFrase || 0) > this.tiempo) return; j.tFrase = this.tiempo + 1.5; let txt = q; if (q.includes('{x}')) { const o = this.jugadores.get(d.a); if (!o || o === j) return; txt = q.replace('{x}', o.nombre); if (!j.topo || Math.random() < 0.5) for (const b of this.activos()) if (b.bot && b !== o && b !== j) this.sospecha(b, o.id, 0.12); } this.eventos.push({ t: 'dice', id, txt }); return; }
    if (d.t !== 'voto' || j.voto !== null) return; if (d.v !== 'nadie' && (!this.jugadores.get(d.v) || this.jugadores.get(d.v).fan)) return; j.voto = d.v; this.eventos.push({ t: 'vota', id });
  }
  contar() {
    const c = {}; for (const j of this.activos()) { const v = j.voto || 'nadie'; c[v] = (c[v] || 0) + 1; } const l = Object.entries(c).sort((a, b) => b[1] - a[1]), g = l[0], empate = l[1] && l[1][1] === g[1], q = !empate && g[0] !== 'nadie' ? this.jugadores.get(g[0]) : null;
    for (const j of this.activos()) if (j.voto && j.voto !== 'nadie' && this.jugadores.get(j.voto)?.topo && !j.topo) { j.stats.votosBien++; this.sumar(j.id, 3); } this.cuenta = l; this.expulsado = q ? q.id : null; this.eraTopo = q ? !!q.topo : null; this.votosDe = this.activos().map((j) => [j.id, j.voto || 'nadie']); this.poner('veredicto'); this.pistas = [];
    if (q) { q.fan = true; q.mano = null; this.eventos.push({ t: 'expulsa', id: q.id, topo: q.topo ? 1 : 0 }); if (!q.topo) for (const j of this.jugadores.values()) if (j.sos) j.sos[q.id] = 0; } else this.eventos.push({ t: 'nadie', e: empate ? 1 : 0 });
    const t = this.activos().filter((j) => j.topo).length, b = this.activos().length - t; this.finDe = !t ? 'cocineros' : t >= b ? 'topo' : null;
  }
  acabar(g) { this.gana = g; this.poner('fin'); this.tFin = 7; for (const j of this.jugadores.values()) if ((g === 'topo') === !!j.topo) this.sumar(j.id, 10); this.eventos.push({ t: 'gana', g, l: [...this.jugadores.values()].filter((j) => j.topo).map((j) => j.id) }); }
  terminado() { return this.fase === 'fin' && this.tFase > 7; }

  datosIniciales() { return { modo: 'topo', botones: info.botones, reglas: { saltar: null, empujar: null }, mapa: { ...this.mapa, _rejilla: undefined }, meta: this.meta, nt: this.n >= 8 ? 2 : 1 }; }
  estado() {
    const F = this.fase, it = (o) => (!o ? 0 : o.plato ? o.plato : `${o.i}${o.e}`);
    return { t: Date.now(), tj: r2(this.tiempo), f: F === 'cocina' ? 'juego' : F, fa: F, tiempo: F === 'papel' ? null : Math.max(0, Math.ceil(this.T - this.tCocina)), tr: F === 'reunion' ? Math.max(0, Math.ceil(T_REUNION - this.tFase)) : F === 'papel' ? r1(T_PAPEL - this.tFase) : 0, h: this.hechos, luz: this.luz, cc: Math.ceil(this.cdCampana), q: F === 'reunion' ? this.quien : null, pi: F === 'reunion' ? this.pistas : [], vt: F === 'veredicto' ? { c: this.cuenta, x: this.expulsado, t: this.eraTopo ? 1 : 0, d: this.votosDe } : null, g: F === 'fin' ? this.gana : null, to: F === 'fin' ? [...this.jugadores.values()].filter((j) => j.topo).map((j) => j.id) : null,
      e: this.est.map((e) => (e.t === 'caja' ? (e.oculta > 0 ? 1 : 0) : e.t === 'tabla' ? [it(e.it), r2(e.p)] : e.t === 'fogon' ? [it(e.it), e.it ? r2(Math.min(2, e.t0 < COCINA.FREIR ? e.t0 / COCINA.FREIR : 1 + (e.t0 - COCINA.FREIR) / COCINA.QUEMAR)) : 0] : e.t === 'mesa' ? [e.rec, e.tiene.join(''), e.mosca ? 1 : 0] : 0)), ch: this.charcos.map((c) => [c.id, c.x, c.y]),
      j: [...this.jugadores.values()].map((j) => ({ ...this.deBase(j), fa: 0, fn: j.fan ? 1 : 0, m: it(j.mano), ac: j.ac || '', ae: j.acE ?? -1, u: r2(j.uso || 0), ko: j.ko > 0 ? 1 : 0, vo: j.voto !== null ? 1 : 0, ca: j.campanas })) };
  }
  resultados() {
    const g = this.gana || 'topo', js = [...this.jugadores.values()], T = js.filter((j) => j.topo), C = js.filter((j) => !j.topo), n = T.map((j) => j.nombre).join(' y ');
    return { titulo: g === 'topo' ? (T.length > 1 ? `¡Ganan los topos: ${n}!` : `¡Gana el topo: ${n}!`) : `¡Ganan los cocineros! ${T.length > 1 ? 'Los topos eran' : 'El topo era'} ${n}`, premios: this.premios([['👨‍🍳 Chef', 'ingredientes', (v) => pl(v, 'ingrediente puesto', 'ingredientes puestos')], ['🛎️ Camarero del mes', 'platos', (v) => pl(v, 'plato entregado', 'platos entregados')], ['🐀 Rata de cocina', 'sabotajes', (v) => pl(v, 'sabotaje', 'sabotajes')], ['🕵️ Olfato', 'votosBien', (v) => `Ha votado al topo ${pl(v, 'vez', 'veces')}`], ['🧈 Patinador', 'caidas', (v) => pl(v, 'resbalón', 'resbalones'), true]]), ranking: (g === 'topo' ? [T, C] : [C, T]).map((l) => l.map((j) => j.id)).filter((l) => l.length) };
  }
}
module.exports = { info, Juego: JuegoTopo };
