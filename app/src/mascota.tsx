/**
 * Fina, ilustración definitiva (generada con Gemini y recortada): mochi perlado de acabado mate.
 * - Estado «feliz»: la etapa actual (1–5: sin adornos, clip de estrella, lazo, lunita, halo de estrellas).
 * - Otros estados: fiesta, sol, dormida y explorando, con su propia ilustración.
 * Nunca está triste.
 */
import { useState } from 'preact/hooks';
import s1 from './assets/fina-s1.webp';
import s2 from './assets/fina-s2.webp';
import s3 from './assets/fina-s3.webp';
import s4 from './assets/fina-s4.webp';
import s5 from './assets/fina-s5.webp';
import fiesta from './assets/fina-fiesta.webp';
import sol from './assets/fina-sol.webp';
import dormida from './assets/fina-dormida.webp';
import explorando from './assets/fina-explorando.webp';

export type Mood = 'feliz' | 'fiesta' | 'sol' | 'dormida' | 'explorando';
const STAGE_IMG = [s1, s2, s3, s4, s5];
const MOOD_IMG: Partial<Record<Mood, string>> = { fiesta, sol, dormida, explorando };

export function Fina({ stage, mood = 'feliz', size = 96, onPoke, label }: { stage: number; mood?: Mood; size?: number; onPoke?: () => void; label?: string }) {
  const [poke, setPoke] = useState(0);
  const s = Math.max(1, Math.min(5, stage || 1));
  const src = MOOD_IMG[mood] ?? STAGE_IMG[s - 1];
  const body = (
    <span class="fina__art" style={{ width: size + 'px', height: size + 'px' }}>
      <span class="fina__glow" aria-hidden="true" />
      <img class="fina__img" src={src} alt="" width={size} height={size} draggable={false} decoding="async" />
      {mood === 'dormida' && <span class="fina__zz" aria-hidden="true"><i>z</i><i>z</i></span>}
    </span>
  );
  const cls = `fina fina--s${s} fina--${mood} ${poke ? 'is-poke' : ''}`;
  if (!onPoke) return <span class={cls} style={{ width: size + 'px' }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>{body}</span>;
  return (
    <button type="button" class={cls} key={poke} style={{ width: size + 'px' }} onClick={() => { setPoke((x) => x + 1); onPoke(); }} aria-label={label ?? 'Fina, tu compañera. Tócala para saludar'}>
      {body}
      {poke > 0 && <span class="fina__hearts" aria-hidden="true"><i /><i /><i /></span>}
    </button>
  );
}
