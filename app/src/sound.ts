/** Sonidos cortos y suaves, sintetizados (sin archivos). Se pueden apagar en Perfil. */
let ctx: AudioContext | null = null;
let enabled = true;
export const setSound = (on: boolean) => { enabled = on; };
function ac() { if (!enabled) return null; try { ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } }
function tone(freq: number, at: number, dur: number, vol = 0.08, type: OscillatorType = 'sine') {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + at);
  g.gain.setValueAtTime(0, c.currentTime + at);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  o.connect(g).connect(c.destination); o.start(c.currentTime + at); o.stop(c.currentTime + at + dur + 0.05);
}
/** Paso marcado: «pop» de gota. */
export const sPop = () => { tone(660, 0, 0.12, 0.07, 'triangle'); tone(990, 0.05, 0.12, 0.05); };
/** Mañana o noche completa. */
export const sChime = () => { [784, 988, 1175].forEach((f, i) => tone(f, i * 0.07, 0.35, 0.06)); };
/** Día afinado, logro o nueva etapa. */
export const sFanfare = () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.5, 0.06, i % 2 ? 'sine' : 'triangle')); };
