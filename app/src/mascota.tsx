/**
 * Fina, versión «amanecer mochi»: un mochi blandito con rubor rosa.
 * 5 etapas (Gotita, Brote, Halo, Aura, Armonía) que suman adornos: clip de estrella, lazo,
 * lunita compañera y corona de estrellas en órbita. Estados: feliz, fiesta, sol, dormida, explorando.
 * Nunca está triste.
 */
import { useState } from 'preact/hooks';

export type Mood = 'feliz' | 'fiesta' | 'sol' | 'dormida' | 'explorando';
const INK = '#45284D';
const PINK = '#FF8FB1';
const GOLD = '#FFC94D';
const LAV = '#B9A3F0';
const star = (x: number, y: number, r: number, c: string, k?: string) => (
  <path key={k} d={`M${x} ${y - r}l${r * 0.29} ${r * 0.62} ${r * 0.68} ${r * 0.1}-${r * 0.5} ${r * 0.47} ${r * 0.13} ${r * 0.68}-${r * 0.6}-${r * 0.33}-${r * 0.6} ${r * 0.33} ${r * 0.13}-${r * 0.68}-${r * 0.5}-${r * 0.47} ${r * 0.68}-${r * 0.1}z`} fill={c} stroke={INK} stroke-width="1.4" stroke-linejoin="round" />
);
const BODY = 'M60 32C86 32 99 52 99 74C99 95 82 106 60 106C38 106 21 95 21 74C21 52 34 32 60 32Z';

export function Fina({ stage, mood = 'feliz', size = 96, onPoke, label }: { stage: number; mood?: Mood; size?: number; onPoke?: () => void; label?: string }) {
  const [poke, setPoke] = useState(0);
  const s = Math.max(1, Math.min(5, stage || 1));
  const k = s === 1 ? 0.78 : s === 2 ? 0.88 : 1;
  const eyes = mood === 'fiesta' ? (
    <g stroke={INK} stroke-width="3" fill="none" stroke-linecap="round"><path d="M42 70q5-6 10 0" /><path d="M68 70q5-6 10 0" /></g>
  ) : mood === 'dormida' ? (
    <g stroke={INK} stroke-width="3" fill="none" stroke-linecap="round"><path d="M42 70q5 5 10 0" /><path d="M68 70q5 5 10 0" /></g>
  ) : mood === 'sol' ? (
    <g><rect x="36" y="62" width="20" height="13" rx="6.5" fill={INK} /><rect x="64" y="62" width="20" height="13" rx="6.5" fill={INK} /><path d="M56 67h8" stroke={INK} stroke-width="2.5" /><path d="M40 65l5 0" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7" /></g>
  ) : (
    <g class="fina__eyes"><ellipse cx="47" cy={mood === 'explorando' ? 66 : 69} rx="4.2" ry="5.2" fill={INK} /><ellipse cx="73" cy={mood === 'explorando' ? 66 : 69} rx="4.2" ry="5.2" fill={INK} /><circle cx="48.6" cy={mood === 'explorando' ? 64 : 67} r="1.6" fill="#fff" /><circle cx="74.6" cy={mood === 'explorando' ? 64 : 67} r="1.6" fill="#fff" /></g>
  );
  const mouth = mood === 'fiesta'
    ? <path d="M53 79q7 9 14 0z" fill={PINK} stroke={INK} stroke-width="2.4" stroke-linejoin="round" />
    : mood === 'dormida' ? <ellipse cx="60" cy="81" rx="3" ry="2.4" fill="none" stroke={INK} stroke-width="2.2" />
    : <path d="M54 79q6 6 12 0" fill="none" stroke={INK} stroke-width="2.6" stroke-linecap="round" />;
  const svg = (
    <svg viewBox="0 0 120 120" width={size} height={size} fill="none" aria-hidden="true" class={`fina__svg fina-state-${mood}`}>
      <circle class="fina-aura" cx="60" cy="70" r="46" fill={mood === 'sol' ? '#FFB27A' : mood === 'dormida' ? LAV : '#FFC9DA'} opacity={mood === 'fiesta' ? 0.55 : [0.18, 0.24, 0.3, 0.36, 0.42][s - 1]} />
      {mood === 'sol' && <g class="fina-sun-rays" stroke="#FFB27A" stroke-width="4" stroke-linecap="round">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const r = (a * Math.PI) / 180; return <line key={a} x1={60 + Math.cos(r) * 50} y1={68 + Math.sin(r) * 50} x2={60 + Math.cos(r) * 57} y2={68 + Math.sin(r) * 57} />; })}</g>}
      {s >= 5 && <g class="fina__orbit">{star(14, 54, 6, GOLD, 'o1')}{star(106, 84, 5, GOLD, 'o2')}{star(96, 22, 4, '#FFE8A3', 'o3')}</g>}
      {s >= 4 && mood !== 'dormida' && <g class="fina__moon"><path d="M112 66a8 8 0 1 1-7-12 6.5 6.5 0 0 0 7 12z" fill="#FFE8A3" stroke={INK} stroke-width="1.6" /></g>}
      <g class="fina__body" transform={`translate(60 106) scale(${k}) translate(-60 -106)`}>
        <ellipse cx="60" cy="110" rx="30" ry="4.5" fill={INK} opacity=".1" />
        <path d={BODY} fill="#FFFFFF" stroke={INK} stroke-width="2.6" />
        <path d="M60 32C86 32 99 52 99 74C99 80 97 86 93 90C92 70 80 48 60 44C48 42 38 46 30 52C36 40 46 32 60 32Z" fill="#FFF1F5" />
        <ellipse cx="40" cy="48" rx="7" ry="4.5" fill="#fff" transform="rotate(-25 40 48)" />
        <ellipse cx="38" cy="80" rx="7.5" ry="4.5" fill={PINK} opacity=".55" />
        <ellipse cx="82" cy="80" rx="7.5" ry="4.5" fill={PINK} opacity=".55" />
        {eyes}
        {mouth}
        {s >= 2 && mood !== 'dormida' && mood !== 'sol' && <g transform="translate(82 38) rotate(18)">{star(0, 0, 8, GOLD, 'clip')}</g>}
        {s >= 3 && mood !== 'dormida' && mood !== 'sol' && <g transform="translate(36 37) rotate(-20)"><path d="M0 0l-11-7v14zM0 0l11-7v14z" fill={PINK} stroke={INK} stroke-width="1.8" stroke-linejoin="round" /><circle r="3.6" fill="#FFB3C7" stroke={INK} stroke-width="1.6" /></g>}
        {mood === 'dormida' && <g><path d="M36 46C40 26 66 16 86 30L94 50C76 40 52 40 36 46Z" fill={LAV} stroke={INK} stroke-width="2.2" stroke-linejoin="round" /><circle cx="96" cy="52" r="5" fill="#FFE8A3" stroke={INK} stroke-width="1.8" /></g>}
        {mood === 'sol' && <g><path d="M32 46C40 30 80 30 88 46Z" fill="#FFB27A" stroke={INK} stroke-width="2.2" stroke-linejoin="round" /><path d="M26 47h68" stroke={INK} stroke-width="2.6" stroke-linecap="round" /></g>}
      </g>
      {mood === 'dormida' && <g class="fina__zz" fill={LAV}><text x="98" y="30" font-size="13" font-family="Fredoka, sans-serif" font-weight="600">z</text><text x="106" y="18" font-size="10" font-family="Fredoka, sans-serif" font-weight="600">z</text></g>}
      {mood === 'fiesta' && <g class="fina__sparks">{star(16, 30, 7, GOLD, 's1')}{star(104, 22, 6, '#FFB3C7', 's2')}{star(108, 70, 5, LAV, 's3')}</g>}
      {mood === 'explorando' && <g class="fina__sparks">{star(100, 30, 5, GOLD, 'e1')}</g>}
    </svg>
  );
  const cls = `fina fina--s${s} fina--${mood} ${poke ? 'is-poke' : ''}`;
  if (!onPoke) return <span class={cls} style={{ width: size + 'px' }} role={label ? 'img' : undefined} aria-label={label}>{svg}</span>;
  return (
    <button type="button" class={cls} key={poke} style={{ width: size + 'px' }} onClick={() => { setPoke((x) => x + 1); onPoke(); }} aria-label={label ?? 'Fina, tu compañera. Tócala para saludar'}>
      {svg}
      {poke > 0 && <span class="fina__hearts" aria-hidden="true"><i /><i /><i /></span>}
    </button>
  );
}
