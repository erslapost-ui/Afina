/** Hoy: el anillo del día, Fina, los pasos de mañana y noche, el modo sol y lo que merece atención. */
import { useState } from 'preact/hooks';
import { findConflicts, findMyths, type MythHit, type RoutineConflict } from '../../engine/src/routine';
import type { Slot } from '../../engine/src/types';
import { greeting, useApp } from './app';
import { CATEGORY_ORDER, CATEGORY_LABEL, itemCategory } from './category';
import { REACTIONS } from './catalog';
import { DISCOVERIES, nextDiscovery, type Discovery } from './descubrimientos';
import { haptic } from './haptics';
import { Icon } from './icons';
import { Fina, type Mood } from './mascota';
import { bestMove, engineSteps, scheduledOn } from './model';
import { ProductImage } from './picon';
import { platform } from './platform';
import { daySlots, firstSteps, streakInfo, weekStrip, brillo, stageFor } from './progress';
import { cancelSunReminders, scheduleSunReminders } from './reminders';
import { activateSun, applySunscreen, deactivateSun, demoAdvance, dueCount, fmtLeft, fmtTime, markWet, nextDue, rewardedCount, sunToday, REAPPLY_MIN } from './sol';
import { DAY_LONG, DAY_SHORT, daysUntil, fmtDate, todayISO, useByDate, weekdayOf, type AppState, type InventoryItem, type RoutineStepRec } from './store';
import { DayRing, GradeBadge, GradeDetail, Sheet, type GradeContext } from './ui';

const SLOT_LABEL: Record<Slot, string> = { AM: 'Mañana', PM: 'Noche' };

export function toggleStep(s: AppState, recId: string, today = todayISO()): AppState {
  const log = s.logs[today] ?? { done: [] };
  const done = log.done.includes(recId) ? log.done.filter((x) => x !== recId) : [...log.done, recId];
  const tmp: AppState = { ...s, logs: { ...s.logs, [today]: { ...log, done } } };
  const sl = daySlots(tmp, today);
  const full = (['AM', 'PM'] as Slot[]).filter((k) => sl[k].total > 0 && sl[k].done >= sl[k].total);
  return { ...s, logs: { ...s.logs, [today]: { ...log, done, scheduled: sl.AM.total + sl.PM.total, full } } };
}

export function WeekStrip({ s }: { s: AppState }) {
  const days = weekStrip(s);
  const label: Record<string, string> = { tuned: 'afinado', paused: 'pausa', missed: 'sin completar', rest: 'descanso', today: 'hoy', none: '' };
  return (
    <ol class="week" aria-label="Últimos 7 días">
      {days.map((d) => (
        <li key={d.iso} class={`week__d week__d--${d.status}`} aria-label={`${DAY_LONG[d.wd]}: ${label[d.status] || 'sin datos'}`}>
          <span class="week__dot" aria-hidden="true">{d.status === 'tuned' ? <Icon name="check" size={14} /> : d.status === 'paused' ? '–' : ''}</span>
          <small aria-hidden="true">{DAY_SHORT[d.wd]}</small>
        </li>
      ))}
    </ol>
  );
}

function companion(s: AppState, now: Date): { mood: Mood; text: string } {
  const today = todayISO(now), sl = daySlots(s, today), sun = sunToday(s, now);
  const total = sl.AM.total + sl.PM.total, done = sl.AM.done + sl.PM.done, h = now.getHours();
  const live = s.inventory.filter((i) => i.status !== 'terminado');
  if (!live.length) return { mood: 'explorando', text: 'Empecemos por tu armario: escanea el código de un producto que ya uses.' };
  if (!s.routine.length) return { mood: 'feliz', text: 'Ya tienes productos. Ábrelos y elige si van por la mañana o por la noche.' };
  if (sun) {
    const due = nextDue(sun, today);
    if (!sun.apps.length) return { mood: 'sol', text: 'Modo sol activo. Marca cuando te pongas el protector y te aviso para reaplicar.' };
    if (due && due <= now) return { mood: 'sol', text: 'Toca reaplicar el protector. Sombra y ropa siguen siendo lo primero.' };
  }
  if (total === 0) return { mood: 'dormida', text: 'Hoy no tienes pasos programados. Día de descanso: la racha no se rompe.' };
  if (done >= total) return { mood: 'fiesta', text: '¡Día afinado! Lo has completado todo.' };
  if (sl.AM.total && sl.AM.done >= sl.AM.total && h < 18) return { mood: 'feliz', text: 'Mañana completa. Te espero por la noche.' };
  if (h >= 23 || h < 6) return { mood: 'dormida', text: `Te quedan ${total - done} pasos. Si no te da tiempo, la pausa semanal cuida tu racha.` };
  return { mood: 'feliz', text: h < 13 ? `Buenos días. Hoy tienes ${total} pasos.` : `Te quedan ${total - done} de ${total} pasos.` };
}

export function Hoy() {
  const { s, set, toast, now, go, openAdd } = useApp();
  const today = todayISO(now), wd = weekdayOf(now);
  const [poke, setPoke] = useState(0);
  const [disc, setDisc] = useState<Discovery | null>(null);
  const [grade, setGrade] = useState<GradeContext | null>(null);
  const [myth, setMyth] = useState<MythHit | null>(null);
  const [sunSetup, setSunSetup] = useState(false);

  const sl = daySlots(s, today);
  const st = streakInfo(s, today);
  const stage = stageFor(brillo(s, today)).n;
  const c = companion(s, now);
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  const { steps, recs } = engineSteps(s);
  const done = new Set(s.logs[today]?.done ?? []);
  const fs = firstSteps(s);
  const showFirst = !s.examples && fs.some((f) => !f.done);

  const onToggle = (r: RoutineStepRec) => {
    const was = new Set(s.logs[today]?.full ?? []);
    const wasTuned = st.todayTuned;
    const next = toggleStep(s, r.id, today);
    set(() => next);
    const nowFull = next.logs[today].full ?? [];
    const nsl = daySlots(next, today);
    const tuned = nsl.AM.done + nsl.PM.done >= nsl.AM.total + nsl.PM.total;
    if (!done.has(r.id)) haptic('medium');
    if (tuned && !wasTuned) { haptic('success'); toast({ title: '¡Día afinado!', sub: `Racha: ${streakInfo(next, today).days} ${streakInfo(next, today).days === 1 ? 'día' : 'días'} · +10 de brillo`, icon: 'spark', burst: true }); }
    else { const fresh = nowFull.find((k) => !was.has(k)); if (fresh) { haptic('success'); toast({ title: `${SLOT_LABEL[fresh]} afinada`, sub: '+3 de brillo', icon: fresh === 'AM' ? 'sun' : 'moon' }); } }
  };

  const foundToday = Object.values(s.discoveries?.found ?? {}).includes(today);
  const anyFull = (s.logs[today]?.full?.length ?? 0) > 0;
  const nd = !foundToday && anyFull ? nextDiscovery(s, sunToday(s, now) ? 'sol' : undefined) : null;

  const conflicts = findConflicts(steps);
  const myths = findMyths(steps).filter((m) => !(s.seen?.myths ?? []).includes(m.myth.id));
  const expiring = s.inventory.filter((i) => i.status !== 'terminado').map((i) => ({ i, d: useByDate(i) })).filter((x) => x.d && daysUntil(x.d) <= 30).sort((a, b) => a.d!.localeCompare(b.d!));

  return (
    <div class="hoy">
      <header class="hoy__head">
        <div>
          <p class="eyebrow">{now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{greeting(now)}</h1>
        </div>
        <button class={`streak ${st.days ? 'is-on' : ''}`} onClick={() => go('progreso')} aria-label={`Racha de ${st.days} días. Ver progreso`}>
          <Icon name="flame" size={18} /><b>{st.days}</b>
        </button>
      </header>

      <section class="today card card--hero" aria-label="Tu día">
        <div class="today__ring">
          <DayRing am={sl.AM} pm={sl.PM} size={100} />
          <div class="today__legend">
            <span><i class="dot dot--am" />Mañana {sl.AM.done} de {sl.AM.total}</span>
            <span><i class="dot dot--pm" />Noche {sl.PM.done} de {sl.PM.total}</span>
          </div>
        </div>
        <div class="today__fina"><Fina stage={stage} mood={c.mood} size={86} onPoke={() => setPoke((x) => x + 1)} /></div>
        <p class="bubble" aria-live="polite" key={poke}>{poke % 3 === 2 ? '¡Hola! Me gusta cuando vienes.' : c.text}</p>
        <WeekStrip s={s} />
      </section>

      {nd && (
        <button class="card discovery-cta" onClick={() => { setDisc(nd); set((x) => ({ ...x, discoveries: { ...(x.discoveries ?? { found: {} }), found: { ...(x.discoveries?.found ?? {}), [nd.id]: today } } })); haptic('success'); }}>
          <span class="discovery-cta__icon"><Icon name="compass" size={24} /></span>
          <span><b>Fina ha encontrado algo</b><small>Un descubrimiento nuevo para tu cuaderno · +5 de brillo</small></span>
          <Icon name="chev" size={18} />
        </button>
      )}

      {showFirst && (
        <section class="card firststeps" aria-label="Primeros pasos">
          <header class="row-between"><h2>Primeros pasos</h2><small class="muted">{fs.filter((f) => f.done).length} de {fs.length}</small></header>
          <div class="bar" aria-hidden="true"><span style={{ width: `${(fs.filter((f) => f.done).length / fs.length) * 100}%` }} /></div>
          <ul>
            {fs.map((f) => (
              <li key={f.id} class={f.done ? 'is-done' : ''}>
                <span class="tick" aria-hidden="true">{f.done && <Icon name="check" size={14} />}</span>
                <span class="grow">{f.title}</span>
                {!f.done && <button class="linkbtn" onClick={() => f.cta === 'scan' ? openAdd() : f.cta === 'routine' ? go('armario') : f.cta === 'sun' ? setSunSetup(true) : document.getElementById('pasos')?.scrollIntoView({ behavior: 'smooth' })}>{f.cta === 'scan' ? 'Escanear' : f.cta === 'routine' ? 'Ir al armario' : f.cta === 'sun' ? 'Probar' : 'Ver pasos'}</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <SunCard onSetup={() => setSunSetup(true)} />

      <div id="pasos" />
      {!s.routine.length ? (
        <section class="card empty-routine">
          <h2>Aún no tienes rutina</h2>
          <p class="muted">Escanea tus productos y, en cada ficha, elige mañana, noche o ambos. La app te dice en qué momento encaja mejor cada uno.</p>
          <div class="actions actions--row">
            <button class="btn btn--primary" onClick={() => openAdd()}><Icon name="barcode" size={18} />Escanear</button>
            {s.inventory.length > 0 && <button class="btn btn--secondary" onClick={() => go('armario')}>Ir al armario</button>}
          </div>
        </section>
      ) : (['AM', 'PM'] as Slot[]).map((slot) => {
        const mine = recs.filter((r) => r.slot === slot);
        if (!mine.length) return null;
        const todayRecs = mine.filter((r) => scheduledOn(r, wd)).sort((a, b) => CATEGORY_ORDER.indexOf(itemCategory(items.get(a.itemId)!)) - CATEGORY_ORDER.indexOf(itemCategory(items.get(b.itemId)!)));
        const resting = mine.filter((r) => !scheduledOn(r, wd));
        const isFull = sl[slot].total > 0 && sl[slot].done >= sl[slot].total;
        return (
          <section key={slot} class={`card slot slot--${slot} ${isFull ? 'is-full' : ''}`} aria-label={`Rutina de ${SLOT_LABEL[slot].toLowerCase()}`}>
            <header class="slot__head">
              <span class="slot__icon"><Icon name={slot === 'AM' ? 'sun' : 'moon'} size={20} /></span>
              <h2>{SLOT_LABEL[slot]}</h2>
              <small class="muted">{isFull ? 'Completa' : `${sl[slot].done} de ${sl[slot].total}`}</small>
            </header>
            <ul class="steps">
              {todayRecs.map((r) => <StepRow key={r.id} r={r} it={items.get(r.itemId)!} done={done.has(r.id)} onToggle={() => onToggle(r)} />)}
            </ul>
            {todayRecs.length === 0 && <p class="muted small">Hoy no toca nada por la {SLOT_LABEL[slot].toLowerCase()}.</p>}
            {resting.length > 0 && <p class="small muted rest">Hoy descansan: {resting.map((r) => items.get(r.itemId)!.name).join(', ')}</p>}
          </section>
        );
      })}

      {(sl.AM.done + sl.PM.done > 0) && (
        <section class="card reaction" aria-label="Cómo ha respondido tu piel">
          <h2>¿Cómo ha respondido tu piel hoy?</h2>
          <div class="chips">
            {REACTIONS.map((r) => { const on = s.logs[today]?.reaction === r; return <button key={r} class={`chip ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => { haptic('light'); set((x) => ({ ...x, logs: { ...x.logs, [today]: { ...(x.logs[today] ?? { done: [] }), reaction: on ? undefined : r } } })); }}>{r}</button>; })}
          </div>
          {['Rojez', 'Picor'].includes(s.logs[today]?.reaction ?? '') && <p class="note small">Si la molestia dura varios días o va a más, deja el último producto nuevo y consulta a un profesional.</p>}
        </section>
      )}

      {conflicts.length > 0 && (
        <section class="card warn" aria-label="Interacciones">
          <header class="row"><Icon name="swap" size={20} /><h2>{conflicts.length === 1 ? 'Una interacción en tu rutina' : `${conflicts.length} interacciones en tu rutina`}</h2></header>
          {conflicts.slice(0, 3).map((cf, i) => <ConflictRow key={i} cf={cf} recs={recs} onGrade={setGrade} />)}
        </section>
      )}

      {myths.slice(0, 1).map((m) => (
        <button key={m.myth.id} class="card myth-cta" onClick={() => setMyth(m)}>
          <span class="discovery-cta__icon discovery-cta__icon--know"><Icon name="bulb" size={22} /></span>
          <span><b>¿Has oído que no se pueden mezclar?</b><small>{m.myth.title}</small></span>
          <Icon name="chev" size={18} />
        </button>
      ))}

      {expiring.length > 0 && (
        <section class="card" aria-label="Caducidades">
          <header class="row"><Icon name="clock" size={20} /><h2>Revisa las fechas</h2></header>
          <ul class="mini-list">
            {expiring.slice(0, 3).map(({ i, d }) => { const n = daysUntil(d!); return <ExpRow key={i.id} it={i} text={n < 0 ? `Pasó su fecha el ${fmtDate(d)}` : n === 0 ? 'Úsalo hasta hoy' : `Úsalo hasta el ${fmtDate(d)} (${n} días)`} bad={n < 0} />; })}
          </ul>
        </section>
      )}

      {sunSetup && <SunSetup onClose={() => setSunSetup(false)} />}
      {disc && <Sheet label="Descubrimiento" onClose={() => setDisc(null)}><DiscoveryView d={disc} fresh /></Sheet>}
      {grade && <Sheet label="Evidencia" title="De dónde sale este aviso" onClose={() => setGrade(null)}><GradeDetail ctx={grade} /></Sheet>}
      {myth && (
        <Sheet label="Mito" title="Mito de cosmética" onClose={() => { set((x) => ({ ...x, seen: { ...x.seen, myths: [...new Set([...(x.seen?.myths ?? []), myth.myth.id])] } })); setMyth(null); }}>
          <GradeDetail ctx={{ grade: myth.myth.grade, title: myth.myth.title, summary: myth.myth.body, evidence: myth.myth.evidence }} />
        </Sheet>
      )}
    </div>
  );
}

function StepRow({ r, it, done, onToggle }: { r: RoutineStepRec; it: InventoryItem; done: boolean; onToggle: () => void }) {
  const { openProduct } = useApp();
  return (
    <li class={`step ${done ? 'is-done' : ''}`}>
      <button class="step__check" role="checkbox" aria-checked={done} aria-label={`${it.name}: ${done ? 'hecho' : 'pendiente'}`} onClick={onToggle}>
        <span class="step__box" aria-hidden="true"><Icon name="check" size={18} /></span>
      </button>
      <button class="step__body" onClick={() => openProduct(it.id)} aria-label={`Abrir ${it.name}`}>
        <ProductImage item={it} size={46} round={12} />
        <span class="step__text"><b>{it.name}</b><small>{CATEGORY_LABEL[itemCategory(it)]}{r.days.length ? ` · ${r.days.map((d) => DAY_SHORT[d]).join(' ')}` : ''}{it.prescribed ? ' · Indicado por un profesional' : ''}</small></span>
      </button>
    </li>
  );
}

function ExpRow({ it, text, bad }: { it: InventoryItem; text: string; bad: boolean }) {
  const { openProduct } = useApp();
  return <li><button class="mini" onClick={() => openProduct(it.id)}><ProductImage item={it} size={36} round={10} /><span class="grow"><b>{it.name}</b><small class={bad ? 'bad' : 'muted'}>{text}</small></span><Icon name="chev" size={16} /></button></li>;
}

function ConflictRow({ cf, recs, onGrade }: { cf: RoutineConflict; recs: RoutineStepRec[]; onGrade: (g: GradeContext) => void }) {
  const { s, set, toast } = useApp();
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  const a = items.get(recs[cf.aIndex].itemId)!, b = items.get(recs[cf.bIndex].itemId)!;
  const mv = bestMove(s, recs[cf.aIndex], recs[cf.bIndex]);
  const moved = mv && items.get(mv.rec.itemId);
  const openG = () => { set((x) => ({ ...x, seen: { ...x.seen, grades: (x.seen?.grades ?? 0) + 1 } })); onGrade({ grade: cf.grade, title: `${a.name} + ${b.name}`, summary: cf.summary, ref: cf.ref, evidence: cf.evidence }); };
  return (
    <div class="conflict">
      <div class="conflict__pair"><ProductImage item={a} size={34} round={9} /><span class="plus">+</span><ProductImage item={b} size={34} round={9} /><span class="grow small"><b>{a.name}</b> y <b>{b.name}</b> coinciden por la {SLOT_LABEL[cf.slot].toLowerCase()}{cf.days.length ? ` (${cf.days.map((d) => DAY_SHORT[d]).join(' ')})` : ''}.</span></div>
      <p class="small">{cf.summary}</p>
      <div class="row wrap">
        <GradeBadge g={cf.grade} short onOpen={openG} />
        {mv && moved && (
          <button class="btn btn--small btn--decision" onClick={() => { set((x) => ({ ...x, routine: x.routine.map((r) => (r.id === mv.rec.id ? { ...r, slot: mv.to } : r)) })); haptic('success'); toast({ title: `${moved.name} pasa a la ${SLOT_LABEL[mv.to].toLowerCase()}`, icon: mv.to === 'AM' ? 'sun' : 'moon', undo: () => set((x) => ({ ...x, routine: x.routine.map((r) => (r.id === mv.rec.id ? { ...r, slot: mv.rec.slot } : r)) })) }); }}>
            Mover {moved.name} a la {SLOT_LABEL[mv.to].toLowerCase()}
          </button>
        )}
      </div>
      {mv && mv.newConflictsWith.length > 0 && <p class="small muted">Allí coincidiría con {mv.newConflictsWith.join(', ')}.</p>}
      {!mv && <p class="small muted">{cf.suggestion}</p>}
    </div>
  );
}

export function DiscoveryView({ d, fresh }: { d: Discovery; fresh?: boolean }) {
  const n = DISCOVERIES.indexOf(d) + 1;
  return (
    <div class="disc">
      <div class="disc__art" aria-hidden="true"><Fina stage={3} mood={d.topic === 'sol' ? 'sol' : 'explorando'} size={88} /><span class="disc__num">{n}</span></div>
      {fresh && <p class="eyebrow">Descubrimiento nuevo · {n} de {DISCOVERIES.length}</p>}
      <h2>{d.title}</h2>
      <p>{d.body}</p>
      {d.try && <p class="note"><b>Pruébalo:</b> {d.try}</p>}
      <p class="small muted">Fuente: <a href={d.source.url} target="_blank" rel="noopener">{d.source.title}</a></p>
    </div>
  );
}

// ---------- modo sol ----------
function SunCard({ onSetup }: { onSetup: () => void }) {
  const { s, set, toast, now } = useApp();
  const today = todayISO(now), d = sunToday(s, now);
  if (!d) {
    return (
      <button class="card sun-cta" onClick={onSetup}>
        <span class="sun-cta__icon"><Icon name="sun" size={24} /></span>
        <span class="grow"><b>¿Hoy pasas tiempo al sol?</b><small>Activa el modo sol: te aviso para reaplicar y cada reaplicación a tiempo suma brillo.</small></span>
        <Icon name="chev" size={18} />
      </button>
    );
  }
  const due = nextDue(d, today), n = dueCount(d, today), got = rewardedCount(d);
  const late = due && due <= now;
  const apply = () => {
    if (!d.apps.length) {
      set((x) => ({ ...x, sun: { ...x.sun, [today]: { ...x.sun![today], apps: [{ at: new Date().toISOString(), rewarded: false }] } } }));
      haptic('medium'); toast({ title: 'Protector anotado', sub: `Te aviso a las ${fmtTime(new Date(Date.now() + REAPPLY_MIN * 60000))}`, icon: 'shield' });
      scheduleSunReminders(Array.from({ length: 4 }, (_, i) => new Date(Date.now() + (i + 1) * REAPPLY_MIN * 60000)));
      return;
    }
    const r = applySunscreen(s, new Date());
    set(() => r.s);
    if (r.rewarded) { haptic('success'); toast({ title: 'Escudo renovado', sub: '+4 de brillo', icon: 'shield', burst: true }); }
    else toast({ title: 'Anotado', sub: r.tooSoonUntil ? `Aún no tocaba. La próxima, hacia las ${fmtTime(r.tooSoonUntil)}.` : undefined, icon: 'shield' });
    const nd = nextDue(r.s.sun![today], today);
    if (nd) scheduleSunReminders(Array.from({ length: 4 }, (_, i) => new Date(nd.getTime() + i * REAPPLY_MIN * 60000)));
  };
  return (
    <section class={`card sun ${late ? 'is-due' : ''}`} aria-label="Modo sol">
      <header class="row">
        <span class="sun__halo"><Fina stage={stageFor(brillo(s)).n} mood="sol" size={58} /></span>
        <div class="grow">
          <h2>Modo sol</h2>
          <p class="small muted">Hasta las {d.until} · reaplicar cada 2 h y tras bañarte o sudar</p>
        </div>
      </header>
      {!d.apps.length ? <p class="sun__big">Marca cuando te pongas el protector.</p>
        : due ? <p class="sun__big" aria-live="polite">{late ? 'Toca reaplicar' : <>Próxima a las <b>{fmtTime(due)}</b> <small>· en {fmtLeft(due.getTime() - now.getTime())}</small></>}</p>
        : <p class="sun__big">Ya no tocan más reaplicaciones hoy.</p>}
      {n > 0 && (
        <div class="sun__dots" aria-label={`${got} de ${n} reaplicaciones a tiempo`}>
          {Array.from({ length: n }, (_, i) => <span key={i} class={i < got ? 'is-on' : ''}><Icon name="shield" size={16} /></span>)}
        </div>
      )}
      <div class="actions actions--row">
        <button class="btn btn--sun" onClick={apply}><Icon name="shield" size={18} />{d.apps.length ? 'Ya he reaplicado' : 'Me lo he puesto'}</button>
        {d.apps.length > 0 && <button class="btn btn--secondary" onClick={() => { set((x) => markWet(x)); toast({ title: 'Anotado', sub: 'Tras el baño o el sudor toca reaplicar ya.', icon: 'drop' }); }}><Icon name="drop" size={18} />Me he bañado o he sudado</button>}
      </div>
      <div class="row wrap small">
        <button class="linkbtn" onClick={() => { set((x) => deactivateSun(x)); cancelSunReminders(); }}>Terminar el modo sol</button>
        {(platform() === 'artifact' || s.examples) && d.apps.length > 0 && <button class="linkbtn" onClick={() => set((x) => demoAdvance(x, 60))}>Demo: adelantar 1 h</button>}
      </div>
    </section>
  );
}

function SunSetup({ onClose }: { onClose: () => void }) {
  const { s, set, toast } = useApp();
  const opts = ['13:00', '15:00', '18:00', '20:00'];
  const [until, setUntil] = useState(s.settings?.sunUntil && opts.includes(s.settings.sunUntil) ? s.settings.sunUntil : '18:00');
  const [now, setNow] = useState(true);
  return (
    <Sheet label="Activar modo sol" title="Modo sol" onClose={onClose}>
      <div class="stack">
        <p>¿Hasta qué hora vas a estar fuera? Así sé cuántas reaplicaciones tocan.</p>
        <div class="chips">{opts.map((o) => <button key={o} class={`chip ${until === o ? 'is-on' : ''}`} aria-pressed={until === o} onClick={() => setUntil(o)}>{o}</button>)}
          <label class="chip chip--input">Otra <input type="time" value={until} onInput={(e) => setUntil((e.target as HTMLInputElement).value)} /></label></div>
        <label class="check"><input type="checkbox" checked={now} onChange={(e) => setNow((e.target as HTMLInputElement).checked)} /><span>Me lo acabo de poner</span></label>
        <p class="note small">Busca la sombra en las horas centrales y usa ropa y gorra: el protector complementa, no alarga el tiempo al sol. Reaplicar antes de tiempo no suma brillo, salvo después de bañarte o sudar.</p>
        <button class="btn btn--sun btn--block" onClick={() => {
          set((x) => activateSun(x, until, new Date(), now));
          haptic('success'); toast({ title: 'Modo sol activo', sub: now ? `Te aviso a las ${fmtTime(new Date(Date.now() + REAPPLY_MIN * 60000))}` : 'Marca cuando te pongas el protector', icon: 'sun' });
          if (now) scheduleSunReminders(Array.from({ length: 4 }, (_, i) => new Date(Date.now() + (i + 1) * REAPPLY_MIN * 60000)));
          onClose();
        }}><Icon name="sun" size={18} />Activar hasta las {until}</button>
      </div>
    </Sheet>
  );
}
