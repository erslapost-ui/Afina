import { analyzeInci, familyLabel } from '../../engine/src/families';
import { compareSlots } from '../../engine/src/engine';
import type { EvaluationContext, SlotComparison, Weekday } from '../../engine/src/types';
import type { AppState } from './store';
export { familyLabel };

export function engineContext(s: AppState, excludeId?: string): EvaluationContext {
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  return {
    profile: s.profile,
    objectives: s.objectives,
    routine: s.routine.flatMap((r) => {
      const it = items.get(r.itemId);
      if (!it || it.status === 'terminado' || it.id === excludeId) return [];
      return [{ productId: it.id, productName: it.name, inci: it.inci, slot: r.slot, days: r.days.length ? r.days : undefined, prescribed: it.prescribed }];
    }),
  };
}
export function safeCompare(s: AppState, inci: string, id?: string, days?: Weekday[]): SlotComparison | null {
  try { return compareSlots({ id, inci }, engineContext(s, id), days); } catch { return null; }
}
const cache = new Map<string, string[]>();
export function activesOf(inci: string): string[] {
  if (!cache.has(inci)) { let f: string[] = []; try { f = [...new Set(analyzeInci(inci).flatMap((g) => g.families))]; } catch { f = []; } cache.set(inci, f); }
  return cache.get(inci)!;
}
export const ACTIVE_FAMILIES = new Set(['retinoid', 'benzoyl_peroxide', 'aha', 'bha', 'pha', 'vitamin_c_laa', 'vitamin_c_derivative', 'copper_peptide', 'peptide', 'niacinamide', 'azelaic_acid', 'brightening', 'ceramide', 'bakuchiol', 'uv_filter', 'humectant', 'soothing']);
export const tone = (score: number) => (score <= 3 ? 'bad' : score <= 6 ? 'mid' : 'good');
