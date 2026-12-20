// ============================================================
//  server/campeonato.js — Modo campeonato (liga + final)
// ------------------------------------------------------------
//  1. LIGA: varios partidos con equipos que cambian. El calendario
//     se elige para que cada pareja de jugadores juegue al menos una
//     vez JUNTOS y al menos una vez EN CONTRA (si se puede).
//  2. CLASIFICACIÓN individual: manda el número de partidos ganados.
//     Si hay empate: empates, luego goles + asistencias.
//  3. FINAL: 1º y 4º contra 2º y 3º (con menos de 4 jugadores: 1º contra 2º).
//  Entre partido y partido se ve la clasificación con estadísticas.
// ============================================================

const MAX_PARTIDOS_LIGA = 8;

const clave = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function barajar(lista) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [l[i], l[k]] = [l[k], l[i]];
  }
  return l;
}

/**
 * Calendario "voraz": en cada paso probamos muchos repartos al azar y nos
 * quedamos con el que cubre más parejas que aún no han jugado juntas o en contra.
 */
function generarCalendario(ids) {
  const n = ids.length;
  const faltanJuntos = new Set();
  const faltanContra = new Set();
  for (let i = 0; i < n; i++) {
    for (let k = i + 1; k < n; k++) {
      faltanContra.add(clave(ids[i], ids[k]));
      if (n >= 3) faltanJuntos.add(clave(ids[i], ids[k]));   // con 2 jugadores es imposible ir juntos
    }
  }
  const partidos = [];
  while ((faltanJuntos.size || faltanContra.size) && partidos.length < MAX_PARTIDOS_LIGA) {
    let mejor = null, mejorPuntos = -1;
    for (let intento = 0; intento < 400; intento++) {
      const m = barajar(ids);
      const mitad = Math.floor(n / 2);
      const rojo = m.slice(0, mitad), azul = m.slice(mitad);
      let puntos = 0;
      for (const eq of [rojo, azul]) for (let i = 0; i < eq.length; i++) for (let k = i + 1; k < eq.length; k++) if (faltanJuntos.has(clave(eq[i], eq[k]))) puntos++;
      for (const a of rojo) for (const b of azul) if (faltanContra.has(clave(a, b))) puntos++;
      if (puntos > mejorPuntos) { mejor = { rojo, azul }; mejorPuntos = puntos; }
    }
    if (mejorPuntos <= 0) break;
    const { rojo, azul } = mejor;
    for (const eq of [rojo, azul]) for (let i = 0; i < eq.length; i++) for (let k = i + 1; k < eq.length; k++) faltanJuntos.delete(clave(eq[i], eq[k]));
    for (const a of rojo) for (const b of azul) faltanContra.delete(clave(a, b));
    partidos.push(mejor);
  }
  // como mínimo 2 partidos de liga (con 2 jugadores, ida y vuelta)
  while (partidos.length < 2 && n >= 2) {
    const ult = partidos[partidos.length - 1];
    partidos.push(ult ? { rojo: ult.azul, azul: ult.rojo } : { rojo: [ids[0]], azul: ids.slice(1) });
  }
  return partidos;
}

class Campeonato {
  constructor(jugadores) {
    this.ids = jugadores.map((j) => j.id);
    this.liga = generarCalendario(barajar(this.ids));
    this.indice = 0;            // partido que toca (0..liga.length-1); liga.length = la final
    this.final = null;
    this.campeones = null;
    this.ultimo = null;         // resumen del último partido jugado
    this.tabla = {};
    for (const id of this.ids) this.tabla[id] = { pj: 0, v: 0, e: 0, d: 0, goles: 0, asistencias: 0, paradas: 0, segadas: 0, autogoles: 0 };
  }

  enFinal() { return this.indice >= this.liga.length; }
  terminado() { return !!this.campeones; }

  partidoActual() {
    if (this.terminado()) return null;
    if (!this.enFinal()) return { ...this.liga[this.indice], esFinal: false };
    if (!this.final) {
      const r = this.clasificacion();
      this.final = r.length >= 4
        ? { rojo: [r[0], r[3]], azul: [r[1], r[2]] }
        : { rojo: [r[0]], azul: [r[1] || r[0]] };
    }
    return { ...this.final, esFinal: true };
  }

  // Lista de ids ordenada: victorias, empates, goles + asistencias
  clasificacion() {
    return [...this.ids].sort((a, b) => {
      const A = this.tabla[a], B = this.tabla[b];
      return (B.v - A.v) || (B.e - A.e) || ((B.goles + B.asistencias) - (A.goles + A.asistencias));
    });
  }

  /** Apunta el resultado del partido que se acaba de jugar */
  registrar(res) {
    const p = this.partidoActual();
    if (!p) return;
    const ganador = res.ganador; // 'rojo' | 'azul' | null
    for (const eq of ['rojo', 'azul']) {
      for (const id of p[eq]) {
        const t = this.tabla[id];
        if (!t) continue;
        t.pj++;
        if (!ganador) t.e++; else if (ganador === eq) t.v++; else t.d++;
        const s = res.stats && res.stats[id];
        if (s) { t.goles += s.goles; t.asistencias += s.asistencias; t.paradas += s.paradas; t.segadas += s.segadas; t.autogoles += s.autogoles; }
      }
    }
    this.ultimo = { esFinal: p.esFinal, marcador: res.marcador, ganador };
    if (p.esFinal) {
      // en la final siempre hay ganador (gol de oro); si aun así hubiera empate, ganan los rojos (1º y 4º)
      this.campeones = p[ganador || 'rojo'];
    } else {
      this.indice++;
    }
  }

  publico(nombre) {
    const nom = (ids) => ids.map(nombre);
    const p = this.partidoActual();
    return {
      totalLiga: this.liga.length,
      jugados: Math.min(this.indice, this.liga.length) + (this.campeones ? 1 : 0),
      enFinal: this.enFinal(),
      siguiente: p ? { rojo: nom(p.rojo), azul: nom(p.azul), esFinal: p.esFinal, numero: Math.min(this.indice + 1, this.liga.length) } : null,
      campeones: this.campeones ? nom(this.campeones) : null,
      ultimo: this.ultimo,
      tabla: this.clasificacion().map((id) => ({ id, nombre: nombre(id), ...this.tabla[id] })),
    };
  }
}

module.exports = { Campeonato, generarCalendario };
