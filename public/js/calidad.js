// ============================================================
//  calidad.js — Que el 3D vaya fluido en cualquier móvil
// ------------------------------------------------------------
//  Mide cuánto tarda cada imagen mientras juegas. Si el móvil no da
//  abasto, baja un escalón: menos resolución, luego sin sombras y
//  luego con menos adornos. Lo que choca y lo que se ve para jugar es
//  SIEMPRE igual para todos. Recuerda el escalón para la próxima vez.
//  En los ajustes se puede fijar: Automática, Alta, Media o Baja.
// ============================================================
const ESCALONES = [
  { px: 1.5, sombras: 2048, adornos: 1, vivos: 1 },
  { px: 1.25, sombras: 1536, adornos: 1, vivos: 1 },
  { px: 1.0, sombras: 1024, adornos: 0.6, vivos: 1 },
  { px: 1.0, sombras: 0, adornos: 0.35, vivos: 2 },
  { px: 0.85, sombras: 0, adornos: 0, vivos: 2 },
  { px: 0.7, sombras: 0, adornos: 0, vivos: 3 },
];
const FIJA = { alta: 0, media: 2, baja: 4 };
export const OPCIONES = [['auto', 'Automática'], ['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];

const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* nada */ } };
const supuesto = () => { const mem = navigator.deviceMemory || 4, nuc = navigator.hardwareConcurrency || 4; return mem <= 2 || nuc <= 2 ? 4 : mem <= 3 || nuc <= 4 ? 2 : 1; };

export const calidad = {
  modo: leer('fc-calidad', 'auto'),
  paso: 0,
  ms: 0,
  init() { this.paso = this.modo in FIJA ? FIJA[this.modo] : Math.max(0, Math.min(ESCALONES.length - 1, parseInt(leer('fc-escalon', supuesto()), 10) || 0)); this.reiniciar(); },
  get cfg() { return ESCALONES[this.paso]; },
  poner(modo) { this.modo = modo; guardar('fc-calidad', modo); this.init(); this.aplicar?.(); },
  reiniciar() { this.suma = 0; this.n = 0; this.malas = 0; this.buenas = 0; this.ultimo = 0; this.espera = performance.now() + 2500; },   // los primeros segundos (cargando) no cuentan
  // se llama en cada imagen; devuelve true si ha cambiado de escalón
  medir() {
    const a = performance.now(), d = a - this.ultimo; this.ultimo = a;
    if (this.modo !== 'auto' || a < this.espera || d > 400 || document.hidden) return false;
    this.suma += d; this.n++;
    if (this.suma < 1200) return false;
    this.ms = this.suma / this.n; this.suma = 0; this.n = 0;
    if (this.ms > 25) { this.malas++; this.buenas = 0; } else if (this.ms < 17.6) { this.buenas++; this.malas = 0; } else { this.malas = 0; this.buenas = 0; }
    const antes = this.paso;
    if (this.malas >= 2 && this.paso < ESCALONES.length - 1) { this.paso += this.ms > 48 && this.paso < ESCALONES.length - 2 ? 2 : 1; this.tope = this.paso; }
    else if (this.buenas >= 12 && this.paso > (this.tope ?? 0)) this.paso--;         // si va sobrado, sube (pero no vuelve a donde se atascaba)
    if (antes === this.paso) return false;
    guardar('fc-escalon', this.paso); this.malas = 0; this.buenas = 0; this.espera = a + 1200; return true;
  },
};
calidad.init();
window.__calidad = calidad;
