import type { ComponentChildren } from 'preact';
import type { Evaluation, TriggeredRule } from '../../engine/src/types';
import { DAY_SHORT } from './store';
import type { Weekday } from '../../engine/src/types';
import { tone } from './scoring';

export function Score({ value, size = 'md' }: { value: number; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span class={`score score--${tone(value)} score--${size}`} aria-label={`Nota ${value} sobre 10`}>
      {value}
      {size === 'lg' && <small>/10</small>}
    </span>
  );
}

export function Tag({ kind, children }: { kind: 'inferencia' | 'fuente' | 'ej' | 'warn' | 'bad' | 'ok'; children: ComponentChildren }) {
  return <span class={`tag tag--${kind}`}>{children}</span>;
}

export const GRADE_TEXT: Record<string, string> = {
  A: 'Evidencia A · estudio en personas',
  B: 'Evidencia B · química de laboratorio',
  C: 'Evidencia C · consenso de dermatólogos',
  D: 'Evidencia D · inferencia pendiente de revisión',
};

export function GradeTag({ g }: { g: string }) {
  return <span class={`tag tag--grade tag--g${g}`}>{GRADE_TEXT[g] ?? g}</span>;
}

export function Section({ title, aside, children }: { title: string; aside?: ComponentChildren; children: ComponentChildren }) {
  return (
    <section class="section">
      <header class="section__head">
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function DayPicker({ value, onChange, id }: { value: Weekday[]; onChange: (d: Weekday[]) => void; id: string }) {
  const all = value.length === 0;
  const toggle = (d: Weekday) => {
    const cur = all ? ([0, 1, 2, 3, 4, 5, 6] as Weekday[]) : value;
    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort();
    onChange(next.length === 7 ? [] : (next as Weekday[]));
  };
  return (
    <div class="days" role="group" aria-label="Días de uso" id={id}>
      {DAY_SHORT.map((l, i) => {
        const on = all || value.includes(i as Weekday);
        return (
          <button type="button" class={`day ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => toggle(i as Weekday)} key={i}>
            {l}
          </button>
        );
      })}
    </div>
  );
}

export const daysText = (d: Weekday[]) => (d.length === 0 ? 'Todos los días' : d.map((x) => DAY_SHORT[x]).join(' · '));

const COMPONENT_LABEL: Record<string, string> = {
  C: 'Choque con tu rutina',
  P: 'Ajuste a tu perfil',
  D: 'Carga acumulada',
  CAP: 'Límite por indicación profesional',
};

export function RuleCard({ t }: { t: TriggeredRule }) {
  return (
    <li class={`rule rule--${t.component === 'CAP' ? 'cap' : 'neg'}`}>
      <div class="rule__top">
        <span class="rule__kind">{COMPONENT_LABEL[t.component] ?? t.component}</span>
        <span class="rule__val">{t.component === 'CAP' ? `máx. ${t.value}` : `−${t.value}`}</span>
      </div>
      <p>{t.explanation}</p>
      {t.involves.routineProducts.length > 0 && <p class="muted">Con: {t.involves.routineProducts.join(', ')}</p>}
      <p class="rule__tip">{t.suggestion}</p>
      <div class="rule__ev">
        <GradeTag g={t.grade} />
        {t.evidence
          .filter((e) => e.url.startsWith('http'))
          .map((e) => (
            <a href={e.url} target="_blank" rel="noopener" key={e.url}>
              {e.title}
            </a>
          ))}
      </div>
    </li>
  );
}

export function Breakdown({ e }: { e: Evaluation }) {
  const rows: [string, number, number, boolean][] = [
    ['Aporte a tus objetivos', e.components.A, 4.5, true],
    ['Choques con tu rutina', e.components.C, 5, false],
    ['Ajuste a tu perfil', e.components.P, 2, false],
    ['Carga acumulada', e.components.D, 1.5, false],
  ];
  return (
    <div class="bars">
      {rows.map(([label, v, max, pos]) => (
        <div class="bar" key={label}>
          <span class="bar__label">{label}</span>
          <span class="bar__track">
            <span class={`bar__fill ${pos ? 'is-pos' : 'is-neg'}`} style={{ width: `${(v / max) * 100}%` }} />
          </span>
          <span class="bar__num">{v === 0 ? '' : pos ? '+' : '−'}{v.toFixed(1).replace('.', ',')}</span>
        </div>
      ))}
      <p class="formula">
        5,5 + {e.components.A.toFixed(1).replace('.', ',')} − {e.components.C.toFixed(1).replace('.', ',')} − {e.components.P.toFixed(1).replace('.', ',')} − {e.components.D.toFixed(1).replace('.', ',')} = {String(e.rawScore).replace('.', ',')}
        {e.capped ? ' → limitado a 3' : ''} · motor {e.engineVersion}
      </p>
    </div>
  );
}
