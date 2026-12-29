/**
 * Las dos piezas que hacen visible la constancia:
 *  - Tarro de brillo: se llena con una gota por paso (albaricoque por la mañana, lavanda por la noche).
 *    Lleno = día afinado = una estrella nueva.
 *  - Cielo: una estrella por cada día afinado, para siempre. Los hitos encienden adornos (nube, luna, cometa…).
 *    Nunca se apaga nada: un día sin completar solo deja de sumar.
 */
import type { ComponentChildren } from 'preact';
import { Icon } from './icons';
import { SKY_DECOR, type DayStatus } from './progress';
import { DAY_LONG, DAY_SHORT } from './store';

const INK = '#45284D';
type SlotCount = { done: number; total: number };

export function GlowJar({ am, pm, size = 132 }: { am: SlotCount; pm: SlotCount; size?: number }) {
  const total = am.total + pm.total, done = am.done + pm.done, full = total > 0 && done >= total;
  const H = 96, top = 40, bottom = 136;
  const amH = total ? (am.done / total) * H : 0, pmH = total ? (pm.done / total) * H : 0;
  const label = total ? `${done} de ${total} pasos de hoy${full ? ': día completo, estrella ganada' : ''}` : 'Hoy no hay pasos programados';
  return (
    <div class={`jar ${full ? 'is-full' : ''}`} style={{ width: size + 'px' }} role="img" aria-label={label}>
      <svg viewBox="0 0 120 150" width={size} height={size * 1.25} aria-hidden="true">
        <defs>
          <clipPath id="jarclip"><path d="M24 44h72v76a24 24 0 0 1-24 24H48a24 24 0 0 1-24-24z" /></clipPath>
          <linearGradient id="jarAm" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FF9E63" /><stop offset="1" stop-color="#FFC59A" /></linearGradient>
          <linearGradient id="jarPm" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#9B80F0" /><stop offset="1" stop-color="#CDBDFF" /></linearGradient>
        </defs>
        {full && <circle class="jar__glow" cx="60" cy="92" r="58" fill="#FFC94D" opacity=".35" />}
        <path d="M24 44h72v76a24 24 0 0 1-24 24H48a24 24 0 0 1-24-24z" fill="#FFFFFF" opacity=".75" />
        <g clip-path="url(#jarclip)">
          <rect class="jar__fill" x="20" y={bottom + 8 - amH} width="80" height={amH + 2} fill="url(#jarAm)" />
          <rect class="jar__fill" x="20" y={bottom + 8 - amH - pmH} width="80" height={pmH + 1} fill="url(#jarPm)" />
          {(amH + pmH) > 4 && <path class="jar__wave" d={`M20 ${bottom + 8 - amH - pmH} q10 -5 20 0 t20 0 t20 0 t20 0 v6 h-80z`} fill="#fff" opacity=".35" />}
          {Array.from({ length: done }, (_, i) => <circle key={i} class="jar__bubble" cx={34 + ((i * 23) % 52)} cy={bottom - 6 - ((i * 17) % Math.max(8, amH + pmH - 10))} r={2 + (i % 3)} fill="#fff" opacity=".7" style={{ animationDelay: `${i * 0.4}s` }} />)}
        </g>
        <path d="M24 44h72v76a24 24 0 0 1-24 24H48a24 24 0 0 1-24-24z" stroke={INK} stroke-width="3" fill="none" />
        <path d="M33 56v52" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8" />
        <rect x="18" y="28" width="84" height="18" rx="9" fill="#FF8FB1" stroke={INK} stroke-width="3" />
        <rect x="30" y="31" width="22" height="5" rx="2.5" fill="#fff" opacity=".6" />
        {full && <g class="jar__star"><path d="M60 -2l6.5 13.5 14.8 2.1-10.7 10.4 2.5 14.7L60 31.8l-13.1 6.9 2.5-14.7-10.7-10.4 14.8-2.1z" transform="translate(0 2) scale(.9) translate(6.6 0)" fill="#FFC94D" stroke={INK} stroke-width="2.6" stroke-linejoin="round" /></g>}
      </svg>
      <span class="jar__count">{total ? (full ? <><Icon name="check" size={16} />¡Completo!</> : <><b>{done}</b>/{total}</>) : 'Descanso'}</span>
    </div>
  );
}

/** Pseudoaleatorio estable por fecha, para que cada estrella tenga siempre su sitio. */
const hash = (str: string) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

export function Sky({ days, height = 190, children, compact }: { days: string[]; height?: number; children?: ComponentChildren; compact?: boolean }) {
  const n = days.length;
  const shown = days.slice(-60);
  const has = (id: string) => n >= (SKY_DECOR.find((d) => d.id === id)?.at ?? Infinity);
  return (
    <div class={`sky ${compact ? 'sky--compact' : ''}`} style={{ height: height + 'px' }} role="img" aria-label={n ? `Tu cielo: ${n} ${n === 1 ? 'estrella' : 'estrellas'}, una por cada día completo` : 'Tu cielo todavía no tiene estrellas: completa tu primer día'}>
      <svg class="sky__svg" viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {has('aurora') && <path class="sky__aurora" d="M-10 60C60 20 120 80 190 40S310 10 370 50V0H-10z" fill="#9FE6C8" opacity=".35" />}
        {has('arcoiris') && <g fill="none" stroke-width="7" opacity=".55" stroke-linecap="round"><path d="M40 190a110 110 0 0 1 220 0" stroke="#FF9DBC" /><path d="M50 190a100 100 0 0 1 200 0" stroke="#FFC94D" /><path d="M60 190a90 90 0 0 1 180 0" stroke="#9FE6C8" /><path d="M70 190a80 80 0 0 1 160 0" stroke="#B9A3F0" /></g>}
        <circle cx="300" cy="200" r="70" fill="#FFB27A" opacity=".55" />
        <circle cx="300" cy="200" r="46" fill="#FFD3A8" opacity=".8" />
        {has('luna') && <path d="M64 42a18 18 0 1 1-16-26 14 14 0 0 0 16 26z" fill="#FFF1C2" stroke={INK} stroke-width="2" />}
        {has('nube') && <g class="sky__cloud"><path d="M220 58h46a12 12 0 0 0 0-24 18 18 0 0 0-34-6 13 13 0 0 0-12 30z" fill="#fff" stroke={INK} stroke-width="2" /></g>}
        {has('cometa') && <g class="sky__comet"><path d="M120 30l-50 18" stroke="#FFE8A3" stroke-width="5" stroke-linecap="round" opacity=".8" /><circle cx="122" cy="29" r="6" fill="#FFC94D" stroke={INK} stroke-width="2" /></g>}
        {shown.map((d, i) => {
          const fx = (i * 0.6180339 + hash(d + 'x') * 0.12) % 1, x = 16 + fx * 328, y = 14 + ((i * 0.381966 + hash(d + 'y') * 0.25) % 1) * (x > 230 ? 84 : 118), r = 4.5 + hash(d + 'r') * 3.5;
          const last = i === shown.length - 1;
          return <path key={d} class={`sky__star ${last ? 'is-new' : ''}`} style={{ animationDelay: `${(i % 7) * 0.5}s` }} d={`M${x} ${y - r}l${r * 0.3} ${r * 0.65} ${r * 0.7} ${r * 0.1}-${r * 0.52} ${r * 0.48} ${r * 0.14} ${r * 0.7}-${r * 0.62}-${r * 0.34}-${r * 0.62} ${r * 0.34} ${r * 0.14}-${r * 0.7}-${r * 0.52}-${r * 0.48} ${r * 0.7}-${r * 0.1}z`} fill="#FFC94D" stroke={INK} stroke-width="1.3" stroke-linejoin="round" />;
        })}
        {has('constelacion') && <polyline points="40,120 80,96 120,110 160,84" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" />}
      </svg>
      {children && <div class="sky__content">{children}</div>}
    </div>
  );
}

export function StarWeek({ days }: { days: { iso: string; status: DayStatus; wd: number }[] }) {
  const label: Record<DayStatus, string> = { tuned: 'completo, estrella', paused: 'pausa semanal', missed: 'sin completar', rest: 'descanso', today: 'hoy', none: 'sin datos' };
  return (
    <ol class="starweek" aria-label="Últimos 7 días">
      {days.map((d) => (
        <li key={d.iso} class={`starweek__d starweek__d--${d.status}`} aria-label={`${DAY_LONG[d.wd]}: ${label[d.status]}`}>
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M12 2.5l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.2l-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z" stroke-width="1.6" stroke-linejoin="round" /></svg>
          <small aria-hidden="true">{DAY_SHORT[d.wd]}</small>
        </li>
      ))}
    </ol>
  );
}
