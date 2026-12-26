/**
 * Fina, del paquete de diseño afina-ui-package: gota con hoja y 4 estados (curiosa, brillo, sol, descanso).
 * Las 5 etapas se expresan con aura, hojas y estrellas. Nunca está triste.
 */
import { useState } from 'preact/hooks';

export type Mood = 'feliz' | 'fiesta' | 'sol' | 'dormida' | 'explorando';
const STATE: Record<Mood, 'curious' | 'glow' | 'sun' | 'rest'> = { feliz: 'curious', fiesta: 'glow', sol: 'sun', dormida: 'rest', explorando: 'curious' };
const I = '#383B38';
const star = (x: number, y: number, r: number, c: string) => <path d={`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}z`} fill={c} />;
const RAYS = [[60, 8, 60, 16], [60, 104, 60, 112], [12, 66, 20, 66], [100, 66, 108, 66], [26, 32, 32, 38], [88, 94, 94, 100], [94, 32, 88, 38], [32, 94, 26, 100]];

export function Fina({ stage, mood = 'feliz', size = 96, onPoke, label }: { stage: number; mood?: Mood; size?: number; onPoke?: () => void; label?: string }) {
  const [poke, setPoke] = useState(0);
  const st = STATE[mood];
  const k = stage === 1 ? 0.74 : stage === 2 ? 0.86 : 1;
  const svg = (
    <svg viewBox="0 0 120 120" width={size} height={size} fill="none" aria-hidden="true" class={`fina__svg fina-mascot fina-state-${st}`}>
      <circle class="fina-aura" cx="60" cy="66" r="44" fill={st === 'sun' ? '#DE9B7B' : '#D8CDE5'} opacity={st === 'glow' ? 0.45 : [0.14, 0.18, 0.22, 0.28, 0.34][stage - 1] ?? 0.22} />
      {st === 'sun' && <g class="fina-sun-rays" stroke="#DE9B7B" stroke-width="3" stroke-linecap="round">{RAYS.map(([a, b, c, d]) => <line x1={a} y1={b} x2={c} y2={d} />)}</g>}
      {stage >= 5 && <g class="fina__orbit">{star(14, 50, 6, '#D8CDE5')}{star(106, 86, 6, '#DE9B7B')}</g>}
      <g transform={`translate(60 108) scale(${k}) translate(-60 -108)`}>
        <ellipse cx="60" cy="112" rx="24" ry="3.5" fill={I} opacity=".08" />
        <path d="M60 20C60 20 28 54 28 76C28 93.67 42.33 108 60 108C77.67 108 92 93.67 92 76C92 54 60 20 60 20Z" fill="#B9CBB6" stroke={I} stroke-width="2" />
        <path d="M60 28C60 28 35 56 35 75C35 88.8 46.2 100 60 100C73.8 100 85 88.8 85 75C85 56 60 28 60 28Z" fill="#FAF7F2" />
        {stage >= 2 && <path d="M67 31C74 23 85 24 87 26C87 33 81 40 71 39C68 38 66 34 67 31Z" fill="#B9CBB6" stroke={I} stroke-width="1.8" />}
        {stage >= 3 && <path d="M53 33C48 27 40 27.5 38.5 29.5C39 34.5 43.5 38.5 50.5 37.5C52.5 36.8 53.6 35 53 33Z" fill="#D8CDE5" stroke={I} stroke-width="1.6" />}
        {st === 'rest' ? (
          <g stroke={I} stroke-width="2.2" stroke-linecap="round"><path d="M46 72C48 75 52 75 54 72" /><path d="M66 72C68 75 72 75 74 72" /><path d="M56 80C58 82 62 82 64 80" /></g>
        ) : st === 'sun' ? (
          <g><rect x="42" y="65" width="16" height="11" rx="4" fill={I} /><rect x="62" y="65" width="16" height="11" rx="4" fill={I} /><line x1="58" y1="69" x2="62" y2="69" stroke={I} stroke-width="2" /><path d="M56 82C58 84 62 84 64 82" stroke={I} stroke-width="2" stroke-linecap="round" /></g>
        ) : (
          <g>
            <g class="fina__eyes"><circle cx="49" cy="71" r="3.2" fill={I} /><circle cx="71" cy="71" r="3.2" fill={I} /></g>
            <ellipse cx="43" cy="79" rx="4" ry="2.4" fill="#DE9B7B" opacity=".35" /><ellipse cx="77" cy="79" rx="4" ry="2.4" fill="#DE9B7B" opacity=".35" />
            <path d={st === 'glow' ? 'M54 78C56 83 64 83 66 78Z' : 'M56 79C58 81.5 62 81.5 64 79'} fill={st === 'glow' ? '#DE9B7B' : 'none'} stroke={I} stroke-width="2" stroke-linecap="round" />
          </g>
        )}
        {st === 'sun' && <g class="fina__shield" transform="translate(88 92) scale(.85)"><path d="M0 -14l12 4v8c0 8-5 13-12 16-7-3-12-8-12-16v-8z" fill="#D8CDE5" stroke={I} stroke-width="2.4" stroke-linejoin="round" /><path d="M-5 0l4 4 7-8" stroke="#243822" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></g>}
      </g>
      {st === 'rest' && <path d="M28 24C24 26 22 31 24 35C26 39 31 41 35 39C31 39 28 36 27 32C26 28 27 25 28 24Z" fill="#D8CDE5" stroke={I} stroke-width="1.5" />}
      {st === 'glow' && <g class="fina__sparks">{star(18, 34, 7, '#DE9B7B')}{star(102, 26, 6, '#D8CDE5')}{star(106, 70, 5, '#B9CBB6')}</g>}
    </svg>
  );
  const cls = `fina fina--s${stage} fina--${mood} ${poke ? 'is-poke' : ''}`;
  if (!onPoke) return <span class={cls} style={{ width: size + 'px' }} role={label ? 'img' : undefined} aria-label={label}>{svg}</span>;
  return (
    <button type="button" class={cls} key={poke} style={{ width: size + 'px' }} onClick={() => { setPoke((x) => x + 1); onPoke(); }} aria-label={label ?? 'Fina, tu compañera. Tócala para saludar'}>
      {svg}
      {poke > 0 && mood !== 'explorando' && <span class="fina__hearts" aria-hidden="true"><i /><i /><i /></span>}
    </button>
  );
}
