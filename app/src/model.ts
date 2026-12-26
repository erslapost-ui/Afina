import type { RoutineStep, Slot, Weekday } from '../../engine/src/types';
import { conflictLoad, findConflicts } from '../../engine/src/routine';
import { activesOf } from './scoring';
import type { AppState, RoutineStepRec } from './store';

/** Pasos de la rutina en el formato del motor, con su registro original en paralelo. */
export function engineSteps(s: AppState): { steps: RoutineStep[]; recs: RoutineStepRec[] } {
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  const steps: RoutineStep[] = [], recs: RoutineStepRec[] = [];
  for (const r of s.routine) {
    const it = items.get(r.itemId);
    if (!it || it.status === 'terminado') continue;
    steps.push({ productId: it.id, productName: it.name, inci: it.inci, slot: r.slot, days: r.days.length ? r.days : undefined, prescribed: it.prescribed });
    recs.push(r);
  }
  return { steps, recs };
}
const other = (s: Slot): Slot => (s === 'AM' ? 'PM' : 'AM');

/** Qué producto de una interacción conviene mover al otro momento del día (nunca uno indicado por un profesional, ni un retinoide a la mañana ni un fotoprotector a la noche). */
export function bestMove(s: AppState, a: RoutineStepRec, b: RoutineStepRec): { rec: RoutineStepRec; to: Slot; newConflictsWith: string[] } | null {
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  const ok = (r: RoutineStepRec) => {
    const it = items.get(r.itemId); if (!it || it.prescribed) return false;
    const f = activesOf(it.inci);
    if (other(r.slot) === 'AM' && f.includes('retinoid')) return false;
    if (other(r.slot) === 'PM' && f.includes('uv_filter')) return false;
    return true;
  };
  let best: { rec: RoutineStepRec; to: Slot; load: number; state: AppState } | null = null;
  for (const c of [a, b].filter(ok)) {
    const moved: AppState = { ...s, routine: s.routine.map((r) => (r.id === c.id ? { ...r, slot: other(r.slot) } : r)) };
    const load = conflictLoad(engineSteps(moved).steps);
    if (!best || load < best.load) best = { rec: c, to: other(c.slot), load, state: moved };
  }
  if (!best) return null;
  const { steps, recs } = engineSteps(best.state);
  const names = findConflicts(steps).filter((c) => recs[c.aIndex].id === best!.rec.id || recs[c.bIndex].id === best!.rec.id)
    .map((c) => items.get(recs[recs[c.aIndex].id === best!.rec.id ? c.bIndex : c.aIndex].itemId)?.name ?? '').filter(Boolean);
  return { rec: best.rec, to: best.to, newConflictsWith: [...new Set(names)] };
}
export const scheduledOn = (r: RoutineStepRec, wd: Weekday) => r.days.length === 0 || r.days.includes(wd);
export const defaultSlot = (): Slot => (new Date().getHours() < 15 ? 'AM' : 'PM');
