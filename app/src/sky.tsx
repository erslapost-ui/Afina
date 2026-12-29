/**
 * Las dos piezas que hacen visible la constancia:
 *  - Tarro de brillo: se llena con una gota por paso (albaricoque por la mañana, lavanda por la noche).
 *    Lleno = día afinado = una estrella nueva.
 *  - Cielo: una estrella por cada día afinado, para siempre. Los hitos encienden adornos (nube, luna, cometa…).
 *    Nunca se apaga nada: un día sin completar solo deja de sumar.
 */
import type { ComponentChildren } from 'preact';
import jarImg from './assets/jar.webp';
import { Icon } from './icons';
import type { DayStatus } from './progress';
import { DAY_LONG, DAY_SHORT } from './store';

type SlotCount = { done: number; total: number };

export function GlowJar({ am, pm, size = 132 }: { am: SlotCount; pm: SlotCount; size?: number }) {
  const total = am.total + pm.total, done = am.done + pm.done, full = total > 0 && done >= total;
  const amP = total ? (am.done / total) * 100 : 0, pmP = total ? (pm.done / total) * 100 : 0;
  const label = total ? `${done} de ${total} pasos de hoy${full ? ': día completo, estrella ganada' : ''}` : 'Hoy no hay pasos programados';
  return (
    <div class={`jar ${full ? 'is-full' : ''}`} style={{ width: size + 'px' }} role="img" aria-label={label}>
      <div class="jar__art" style={{ width: size + 'px', height: size * 1.555 + 'px' }}>
        {full && <span class="jar__glow" aria-hidden="true" />}
        <span class="jar__inside" aria-hidden="true">
          <span class="jar__am" style={{ height: amP + '%' }} />
          <span class="jar__pm" style={{ height: pmP + '%', bottom: amP + '%' }} />
          {done > 0 && <span class="jar__shine" style={{ bottom: `calc(${amP + pmP}% - 6px)` }} />}
          {Array.from({ length: Math.min(done, 8) }, (_, i) => <i key={i} class="jar__bubble" style={{ left: `${18 + ((i * 29) % 64)}%`, animationDelay: `${i * 0.45}s` }} />)}
        </span>
        <img src={jarImg} alt="" class="jar__img" draggable={false} />
        {full && <span class="jar__star" aria-hidden="true" />}
      </div>
      <span class="jar__count">{total ? (full ? <><Icon name="check" size={16} />Completo</> : <><b>{done}</b>&thinsp;/&thinsp;{total}</>) : 'Descanso'}</span>
    </div>
  );
}

/** Pseudoaleatorio estable por fecha, para que cada estrella tenga siempre su sitio. */
const hash = (str: string) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

export function Sky({ days, height = 190, children, compact }: { days: string[]; height?: number; children?: ComponentChildren; compact?: boolean }) {
  const n = days.length;
  const shown = days.slice(-60);
  return (
    <div class={`sky ${compact ? 'sky--compact' : ''}`} style={{ height: height + 'px' }} role="img" aria-label={n ? `Tu cielo: ${n} ${n === 1 ? 'estrella' : 'estrellas'}, una por cada día completo` : 'Tu cielo todavía no tiene estrellas: completa tu primer día'}>
      <svg class="sky__svg" viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><radialGradient id="starFill" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#FFF6DC" /><stop offset=".55" stop-color="#EBCB86" /><stop offset="1" stop-color="#C9A24F" /></radialGradient><filter id="starGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" /></filter></defs>
        {shown.map((d, i) => {
          const fx = (i * 0.6180339 + hash(d + 'x') * 0.12) % 1, x = 16 + fx * 328, y = 14 + ((i * 0.381966 + hash(d + 'y') * 0.25) % 1) * (x > 230 ? 84 : 118), r = 4.5 + hash(d + 'r') * 3.5;
          const last = i === shown.length - 1;
          return <path key={d} class={`sky__star ${last ? 'is-new' : ''}`} style={{ animationDelay: `${(i % 7) * 0.5}s` }} d={`M${x} ${y - r}l${r * 0.3} ${r * 0.65} ${r * 0.7} ${r * 0.1}-${r * 0.52} ${r * 0.48} ${r * 0.14} ${r * 0.7}-${r * 0.62}-${r * 0.34}-${r * 0.62} ${r * 0.34} ${r * 0.14}-${r * 0.7}-${r * 0.52}-${r * 0.48} ${r * 0.7}-${r * 0.1}z`} fill="url(#starFill)" />;
        })}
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
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M12 2.5l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.2l-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z" stroke-width="1.2" stroke-linejoin="round" /></svg>
          <small aria-hidden="true">{DAY_SHORT[d.wd]}</small>
        </li>
      ))}
    </ol>
  );
}
