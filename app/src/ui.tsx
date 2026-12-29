/** Piezas compartidas: hoja inferior, grados de evidencia, nota, días, anillo, medallas y avisos. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Grade, Weekday } from '../../engine/src/types';
import { Icon, type IconName } from './icons';
import type { Achievement, MedalIcon, MedalKind } from './progress';
import { tone } from './scoring';
import { DAY_SHORT } from './store';

export function Sheet({ title, onClose, children, label, wide }: { title?: ComponentChildren; onClose: () => void; children: ComponentChildren; label: string; wide?: boolean }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const back = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => { document.body.style.overflow = prev; removeEventListener('keydown', k); back?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div class="sheet-wrap">
      <button class="sheet-scrim" aria-label="Cerrar" tabIndex={-1} onClick={onClose} />
      <div class={`sheet ${wide ? 'sheet--wide' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
        <div class="sheet__grab" aria-hidden="true" />
        <div class="sheet__head">
          {typeof title === 'string' ? <h2>{title}</h2> : title ?? <span />}
          <button ref={close} class="iconbtn" aria-label="Cerrar" onClick={onClose}><Icon name="close" size={20} /></button>
        </div>
        <div class="sheet__body">{children}</div>
      </div>
    </div>
  );
}

export const GRADE_COPY: Record<Grade, { label: string; meaning: string }> = {
  A: { label: 'Evidencia sólida', meaning: 'Medido en personas o con productos comerciales.' },
  B: { label: 'Alta probabilidad teórica', meaning: 'Química de laboratorio: plausible, no medido en la piel.' },
  C: { label: 'Consenso de profesionales', meaning: 'Consenso de dermatólogos, sin un ensayo que lo mida.' },
  D: { label: 'Inferencia en revisión', meaning: 'Inferencia del equipo, pendiente de revisión profesional.' },
};
export function GradeBadge({ g, short, onOpen }: { g: Grade; short?: boolean; onOpen?: () => void }) {
  const t = short ? `Grado ${g}` : `Grado ${g} · ${GRADE_COPY[g].label}`;
  const inner = (<><span class="grade__dot" aria-hidden="true">{g}</span>{t}</>);
  return onOpen ? <button type="button" class={`grade grade--${g}`} onClick={onOpen} aria-label={`${t}. Ver la evidencia`}>{inner}</button> : <span class={`grade grade--${g}`}>{inner}</span>;
}
export interface GradeContext { grade: Grade; title: string; summary: string; ref?: string; evidence?: { title: string; url: string }[] }
export function GradeDetail({ ctx }: { ctx: GradeContext }) {
  const links = (ctx.evidence ?? []).filter((e) => e.url.startsWith('http'));
  return (
    <div class="stack">
      <GradeBadge g={ctx.grade} />
      <h3>{ctx.title}</h3>
      <p>{ctx.summary}</p>
      {ctx.ref && <p class="small muted">Referencia: {ctx.ref}</p>}
      {links.length > 0 && <ul class="links">{links.map((e) => <li key={e.url}><a href={e.url} target="_blank" rel="noopener">{e.title}</a></li>)}</ul>}
      <details class="more"><summary>Qué significa cada grado</summary>
        <div class="legend">{(['A', 'B', 'C', 'D'] as Grade[]).map((g) => <div class="legend__row" key={g}><GradeBadge g={g} short /><p class="small">{GRADE_COPY[g].meaning}</p></div>)}</div>
      </details>
    </div>
  );
}

export function Score({ value, size = 'md', label }: { value: number; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  return <span class={`score score--${tone(value)} score--${size}`} aria-label={label ?? `Nota ${value} sobre 10`}>{value}{size === 'lg' && <small>/10</small>}</span>;
}

export function DayPicker({ value, onChange, label = 'Días de uso' }: { value: Weekday[]; onChange: (d: Weekday[]) => void; label?: string }) {
  const all = value.length === 0;
  const toggle = (d: Weekday) => {
    const cur = all ? ([0, 1, 2, 3, 4, 5, 6] as Weekday[]) : value;
    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort();
    onChange(next.length === 7 || next.length === 0 ? [] : (next as Weekday[]));
  };
  return (
    <div class="days" role="group" aria-label={label}>
      {DAY_SHORT.map((l, i) => { const on = all || value.includes(i as Weekday); return <button type="button" key={i} class={`day ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => toggle(i as Weekday)}>{l}</button>; })}
    </div>
  );
}

export function Section({ title, aside, children, id }: { title: string; aside?: ComponentChildren; children: ComponentChildren; id?: string }) {
  return (
    <section class="section" id={id} aria-label={title}>
      <header class="section__head"><h2>{title}</h2>{aside}</header>
      {children}
    </section>
  );
}

// ---------- anillo del día: izquierda mañana, derecha noche ----------
const polar = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; };
const arc = (from: number, to: number, r = 40) => { const [x1, y1] = polar(from, r), [x2, y2] = polar(to, r); return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 0 ${to > from ? 1 : 0} ${x2.toFixed(2)} ${y2.toFixed(2)}`; };
export function DayRing({ am, pm, size = 96 }: { am: { done: number; total: number }; pm: { done: number; total: number }; size?: number }) {
  const AM = arc(351, 189), PM = arc(9, 171);
  const f = (x: { done: number; total: number }) => (x.total ? x.done / x.total : 0);
  const done = am.done + pm.done, total = am.total + pm.total, tuned = total > 0 && done >= total;
  return (
    <div class={`ring ${tuned ? 'is-tuned' : ''}`} style={{ width: size + 'px', height: size + 'px' }} role="img" aria-label={total ? `${done} de ${total} pasos de hoy. Mañana ${am.done} de ${am.total}, noche ${pm.done} de ${pm.total}.` : 'Sin pasos programados hoy'}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" class="ring__svg">
        <path d={AM} class="ring__track" pathLength={100} /><path d={PM} class="ring__track" pathLength={100} />
        {am.done > 0 && <path d={AM} class="ring__am" pathLength={100} style={{ strokeDashoffset: 100 - f(am) * 100 }} />}
        {pm.done > 0 && <path d={PM} class="ring__pm" pathLength={100} style={{ strokeDashoffset: 100 - f(pm) * 100 }} />}
      </svg>
      <span class="ring__center">{tuned ? <Icon name="check" size={28} /> : (<><b>{done}</b><small>de {total}</small></>)}</span>
    </div>
  );
}

// ---------- medallas ----------
const MEDAL_ICON: Record<MedalIcon, IconName> = { note: 'note', sun: 'sun', moon: 'moon', spark: 'spark', shield: 'shield', bulb: 'bulb', search: 'search', heart: 'heart', jar: 'jar', compass: 'compass', umbrella: 'umbrella', camera: 'camera' };
export function Medal({ a, earned, size = 56, progress }: { a: Achievement; earned: boolean; size?: number; progress?: number }) {
  const deg = Math.round((progress ?? 0) * 360);
  return (
    <span class={`medal medal--${a.kind as MedalKind} ${earned ? 'is-earned' : ''}`} style={{ width: size + 'px', height: size + 'px', '--p': `${deg}deg` } as any} aria-hidden="true">
      <Icon name={earned ? MEDAL_ICON[a.icon] : 'lock'} size={Math.round(size * (earned ? 0.46 : 0.34))} />
    </span>
  );
}

// ---------- aviso flotante (con deshacer) ----------
export interface ToastMsg { key: number; title: string; sub?: string; icon?: IconName; burst?: boolean; undo?: () => void }
export function Toast({ t, onEnd }: { t: ToastMsg | null; onEnd: () => void }) {
  useEffect(() => { if (!t) return; const id = setTimeout(onEnd, t.undo ? 5000 : 2600); return () => clearTimeout(id); }, [t?.key]);
  if (!t) return null;
  const parts = Array.from({ length: 14 }, (_, i) => i);
  return (
    <div class="toast-wrap" key={t.key} aria-live="polite">
      {t.burst && <div class="burst" aria-hidden="true">{parts.map((i) => <span key={i} class={`burst__p burst__p--${i % 3}`} style={{ '--a': `${(360 / parts.length) * i}deg`, '--d': `${70 + (i % 4) * 18}px` } as any} />)}</div>}
      <div class={`toast ${t.undo ? 'toast--action' : ''}`}>
        {t.icon && <Icon name={t.icon} size={20} />}
        <span class="toast__text"><b>{t.title}</b>{t.sub && <small>{t.sub}</small>}</span>
        {t.undo && <button class="toast__btn" onClick={() => { t.undo!(); onEnd(); }}>Deshacer</button>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon: IconName; title: string; children?: ComponentChildren; action?: ComponentChildren }) {
  return (
    <div class="empty">
      {icon !== 'jar' && <span class="empty__icon"><Icon name={icon} size={30} /></span>}
      <h3>{title}</h3>
      {children && <p class="muted">{children}</p>}
      {action}
    </div>
  );
}
