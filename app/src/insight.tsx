/** Lo que la app sabe de un producto frente a tu rutina: nota por momento, «¿Lo necesito?», motivos y activos. */
import { useState } from 'preact/hooks';
import { familyLabel } from '../../engine/src/families';
import { needIt, QUALITY_TEXT, VERDICT_TEXT } from '../../engine/src/need';
import type { Evaluation, Grade, SlotComparison } from '../../engine/src/types';
import { useApp } from './app';
import { Icon } from './icons';
import { activesOf, ACTIVE_FAMILIES } from './scoring';
import type { AppState } from './store';
import { GradeBadge, GradeDetail, Score, Sheet, type GradeContext } from './ui';

export function SlotScores({ cmp, chosen }: { cmp: SlotComparison; chosen?: ('AM' | 'PM')[] }) {
  const best = cmp.best.usage.slot;
  return (
    <div class="slotscores">
      {(['AM', 'PM'] as const).map((k) => (
        <div key={k} class={`slotscore slotscore--${k} ${k === best ? 'is-best' : ''} ${chosen?.includes(k) ? 'is-chosen' : ''}`}>
          <span class="slotscore__lab"><Icon name={k === 'AM' ? 'sun' : 'moon'} size={16} />{k === 'AM' ? 'Mañana' : 'Noche'}</span>
          <Score value={cmp.bySlot[k].score} size="lg" label={`${k === 'AM' ? 'Mañana' : 'Noche'}: ${cmp.bySlot[k].score} sobre 10`} />
          {k === best && <span class="slotscore__best">Encaja mejor</span>}
        </div>
      ))}
    </div>
  );
}

export function NeedCard({ s, cand, cmp }: { s: AppState; cand: { id: string; name: string; inci: string; ean?: string; warnings?: string[] }; cmp: SlotComparison | null }) {
  const r = needIt(s.objectives, s.inventory, cand, cmp);
  const v = VERDICT_TEXT[r.verdict];
  return (
    <section class={`card need need--${r.verdict}`} aria-label="¿Lo necesito?">
      <header class="need__head"><span class="need__icon"><Icon name="compass" size={20} /></span><div><p class="eyebrow">¿Lo necesito?</p><h3>{v.t}</h3></div></header>
      <p class="small">{v.s}</p>
      {r.verdict !== 'sin' && (
        <div class="need__bars">
          {r.valor !== undefined && <Bar label="Aporta a tus objetivos" v={r.valor} />}
          {r.encaje !== undefined && <Bar label="Encaje con tu rutina" v={r.encaje} />}
        </div>
      )}
      {r.reasons.length > 0 && <ul class="need__why">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}
      {r.have.length > 0 && <p class="small muted">Ya tienes: {r.have.map((h) => `${h.label} (${h.who.join(', ')})`).join(' · ')}</p>}
      <p class="small muted">{QUALITY_TEXT[r.quality]} · {r.n} ingredientes leídos</p>
    </section>
  );
}
const Bar = ({ label, v }: { label: string; v: number }) => (
  <div class="nbar"><span>{label}</span><span class="nbar__track" aria-hidden="true"><i style={{ width: `${v * 10}%` }} /></span><b>{v}/10</b></div>
);

/** Motivos de la nota y activos encontrados, con su grado de evidencia. */
export function WhyScore({ ev }: { ev: Evaluation }) {
  const { set } = useApp();
  const [g, setG] = useState<GradeContext | null>(null);
  const open = (c: GradeContext) => { set((x) => ({ ...x, seen: { ...x.seen, grades: (x.seen?.grades ?? 0) + 1 } })); setG(c); };
  const bySign = [...ev.triggered].sort((a, b) => a.value - b.value);
  const contribs = [...new Map(ev.contributions.map((c) => [c.family, c])).values()];
  return (
    <div class="why">
      {contribs.length > 0 && (
        <div class="why__group"><h4>Lo que suma</h4>
          <ul>{contribs.map((c) => <li key={c.family} class="why__row why__row--plus"><span class="why__sign">+</span><span class="grow"><b>{familyLabel(c.family)}</b><small>{c.ingredient} · posición {c.index + 1} en la lista</small></span><GradeBadge g={c.grade} short onOpen={() => open({ grade: c.grade, title: familyLabel(c.family), summary: `${c.ingredient} aparece en la posición ${c.index + 1}. Cuanto antes aparece, más suele haber.`, evidence: c.evidenceUrl ? [{ title: 'Fuente', url: c.evidenceUrl }] : [] })} /></li>)}</ul>
        </div>
      )}
      {bySign.length > 0 && (
        <div class="why__group"><h4>A tener en cuenta</h4>
          <ul>{bySign.map((t) => <li key={t.ruleId} class={`why__row ${t.value > 0 ? 'why__row--plus' : 'why__row--minus'}`}><span class="why__sign">{t.component === 'CAP' ? '!' : t.value > 0 ? '+' : '–'}</span><span class="grow"><b>{t.explanation}</b>{t.suggestion && <small>{t.suggestion}</small>}</span><GradeBadge g={t.grade as Grade} short onOpen={() => open({ grade: t.grade, title: t.explanation, summary: t.suggestion || t.explanation, evidence: t.evidence })} /></li>)}</ul>
        </div>
      )}
      {!contribs.length && !bySign.length && <p class="small muted">Sin activos que sumen a tus objetivos ni interacciones con tu rutina: nota neutra.</p>}
      {ev.capped && <p class="note small">La nota no pasa de 3 porque choca con un producto indicado por un profesional.</p>}
      {g && <Sheet label="Evidencia" title="De dónde sale esto" onClose={() => setG(null)}><GradeDetail ctx={g} /></Sheet>}
    </div>
  );
}

export function Actives({ inci }: { inci: string }) {
  const fams = activesOf(inci).filter((f) => ACTIVE_FAMILIES.has(f));
  if (!fams.length) return <p class="small muted">No he encontrado activos conocidos en la lista.</p>;
  return <div class="chips">{fams.map((f) => <span key={f} class="chip chip--static chip--know">{familyLabel(f)}</span>)}</div>;
}
