import { compareSlots, evaluate } from '../../engine/src/engine';
import { analyzeInci, familyLabel } from '../../engine/src/families';
import type { EvaluationContext, Evaluation, RoutineStep, Slot, SlotComparison, Weekday } from '../../engine/src/types';
import type { AppState, RoutineStepRec } from './store';

export { familyLabel };

export function engineContext(s: AppState): EvaluationContext {
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  const routine: RoutineStep[] = [];
  for (const st of s.routine) {
    const it = items.get(st.itemId);
    if (!it || it.status === 'terminado') continue;
    routine.push({
      productId: it.id,
      productName: it.name,
      inci: it.inci,
      slot: st.slot,
      days: st.days.length ? st.days : undefined,
      prescribed: it.prescribed,
    });
  }
  const objectives = s.objectives.length ? s.objectives : [{ code: 'maintenance', priority: 1 as const }];
  return { profile: s.profile, objectives, routine };
}

export function safeCompare(s: AppState, inci: string, id?: string, days?: Weekday[]): SlotComparison | null {
  try {
    return compareSlots({ id, inci }, engineContext(s), days);
  } catch {
    return null;
  }
}

export function scoreStep(s: AppState, st: RoutineStepRec): Evaluation | null {
  const it = s.inventory.find((i) => i.id === st.itemId);
  if (!it) return null;
  try {
    return evaluate({ id: it.id, inci: it.inci }, engineContext(s), { slot: st.slot, days: st.days.length ? st.days : undefined });
  } catch {
    return null;
  }
}

/** Familias de activos que aporta un producto, con su etiqueta legible. */
export function activesOf(inci: string): string[] {
  const set = new Set<string>();
  try {
    for (const ing of analyzeInci(inci)) for (const f of ing.families) set.add(f);
  } catch {
    /* lista ilegible */
  }
  return [...set];
}

export const ACTIVE_FAMILIES = new Set([
  'retinoid', 'benzoyl_peroxide', 'aha', 'bha', 'pha', 'vitamin_c_laa', 'vitamin_c_derivative', 'copper_peptide',
  'peptide', 'niacinamide', 'azelaic_acid', 'brightening', 'bakuchiol', 'uv_filter',
]);

export const tone = (score: number) => (score <= 3 ? 'bad' : score <= 6 ? 'mid' : 'good');
export const SLOT_LABEL: Record<Slot, string> = { AM: 'Mañana', PM: 'Noche' };
