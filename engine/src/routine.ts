/**
 * Análisis de la rutina completa: interacciones entre pasos, cobertura de objetivos y mitos.
 * Reconstruido a partir del artefacto publicado (noviembre de 2026), con el mismo comportamiento.
 */
import objectivesData from '../data/objectives.json';
import rulesData from '../data/rules.json';
import mythsData from '../data/myths.json';
import { analyzeInci, familyMap } from './families';
import { normalizeName } from './inci';
import { positionFactor } from './engine';
import type { Evidence, Grade, Objective, ParsedIngredient, RoutineStep, Slot, Weekday } from './types';

const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const daysOf = (d?: Weekday[]) => (d && d.length ? d : ALL_DAYS);
const sharedDays = (a?: Weekday[], b?: Weekday[]) => daysOf(a).filter((x) => daysOf(b).includes(x));

interface ConflictRule {
  id: string;
  type: string;
  when: { a: string[]; b: string[] };
  exceptions?: string[];
  effect: { value?: number };
  explanation_user: string;
  suggestion: string;
  evidence: Evidence[];
  grade: Grade;
  summary?: string;
  ref?: string;
  gradeIf?: { ingredients: string[]; otherwise: { grade: Grade; summary: string } };
}

const CONFLICTS = (rulesData.rules as unknown as ConflictRule[]).filter((r) => r.type === 'conflict');
const OBJECTIVES = objectivesData.objectives as Record<string, { label: string; families: string[]; grades: Record<string, Grade>; evidence?: Record<string, string> }>;
const GRADE_FACTORS = objectivesData.gradeFactors as Record<Grade, number>;

export interface Myth {
  id: string;
  when: { a: string[]; b: string[]; relation: 'same_session_or_product' | 'different_slots' };
  title: string;
  body: string;
  grade: Grade;
  evidence: Evidence[];
}
export const MYTHS = mythsData.myths as Myth[];

interface Analyzed { step: RoutineStep; index: number; ings: ParsedIngredient[]; fam: Record<string, string[]> }
const cache = new Map<string, { ings: ParsedIngredient[]; fam: Record<string, string[]> }>();
function analyze(step: RoutineStep, index: number): Analyzed {
  let hit = cache.get(step.inci);
  if (!hit) {
    let ings: ParsedIngredient[] = [];
    try { ings = analyzeInci(step.inci); } catch { ings = []; }
    hit = { ings, fam: familyMap(ings) };
    cache.set(step.inci, hit);
  }
  return { step, index, ...hit };
}

/** Ingredientes de las familias pedidas, sin las excepciones. */
function hits(fam: Record<string, string[]>, families: string[], exceptions: string[] = []): string[] {
  const ex = new Set(exceptions.map(normalizeName));
  const out = new Set<string>();
  for (const f of families) for (const i of fam[f] ?? []) if (!ex.has(i)) out.add(i);
  return [...out];
}

export interface RoutineConflict {
  ruleId: string;
  grade: Grade;
  slot: Slot;
  /** Días en que coinciden; vacío = todos. */
  days: Weekday[];
  aIndex: number;
  bIndex: number;
  aFamilies: string[];
  bFamilies: string[];
  summary: string;
  ref: string;
  suggestion: string;
  evidence: Evidence[];
  weight: number;
  involvesPrescribed: boolean;
}

/** Interacciones entre pasos que coinciden en el mismo momento y día, de mayor a menor peso. */
export function findConflicts(steps: RoutineStep[]): RoutineConflict[] {
  const an = steps.map(analyze);
  const out: RoutineConflict[] = [];
  for (let i = 0; i < an.length; i++) {
    for (let j = i + 1; j < an.length; j++) {
      const a = an[i], b = an[j];
      if (a.step.slot !== b.step.slot || a.step.productId === b.step.productId) continue;
      const days = sharedDays(a.step.days, b.step.days);
      if (!days.length) continue;
      for (const rule of CONFLICTS) {
        for (const [x, y] of [[rule.when.a, rule.when.b], [rule.when.b, rule.when.a]]) {
          const ha = hits(a.fam, x, rule.exceptions), hb = hits(b.fam, y, rule.exceptions);
          if (!ha.length || !hb.length) continue;
          const gi = rule.gradeIf;
          const strong = !gi || [...ha, ...hb].some((n) => gi.ingredients.map(normalizeName).includes(n));
          out.push({
            ruleId: rule.id,
            grade: strong ? rule.grade : gi!.otherwise.grade,
            slot: a.step.slot,
            days: days.length === 7 ? [] : days,
            aIndex: i,
            bIndex: j,
            aFamilies: x.filter((f) => a.fam[f]),
            bFamilies: y.filter((f) => b.fam[f]),
            summary: strong ? rule.summary ?? rule.explanation_user : gi!.otherwise.summary,
            ref: rule.ref ?? '',
            suggestion: rule.suggestion,
            evidence: rule.evidence,
            weight: rule.effect.value ?? 0,
            involvesPrescribed: !!(a.step.prescribed || b.step.prescribed),
          });
          break;
        }
      }
    }
  }
  return out.sort((p, q) => q.weight - p.weight);
}

/** Suma de pesos de las interacciones: sirve para comparar dos versiones de la rutina. */
export const conflictLoad = (steps: RoutineStep[]) => findConflicts(steps).reduce((t, c) => t + c.weight, 0);

export interface CoverageActive { family: string; grade: Grade; productId: string; productName: string; ingredient: string; index: number; slot: Slot; value: number; evidenceUrl?: string }
export interface Coverage { code: string; label: string; pct: number; actives: CoverageActive[]; missingFamilies: string[] }

/** Cuánto cubre la rutina cada objetivo: el mejor activo por familia, ponderado por evidencia y posición. */
export function objectiveCoverage(objectives: Objective[], steps: RoutineStep[]): Coverage[] {
  const an = steps.map(analyze);
  const list = objectives.length ? [...objectives].sort((a, b) => a.priority - b.priority) : [{ code: 'maintenance', priority: 1 as const }];
  return list.filter((o) => OBJECTIVES[o.code]).map((o) => {
    const def = OBJECTIVES[o.code];
    const actives: CoverageActive[] = [];
    for (const f of def.families) {
      let best: CoverageActive | null = null;
      for (const s of an) {
        if (f === 'uv_filter' && s.step.slot !== 'AM') continue;
        for (const g of s.ings) {
          if (!g.families.includes(f)) continue;
          const grade = def.grades[f] ?? 'D';
          const value = (GRADE_FACTORS[grade] ?? 0.6) * positionFactor(g.index);
          if (!best || value > best.value) best = { family: f, grade, productId: s.step.productId, productName: s.step.productName ?? s.step.productId, ingredient: g.name, index: g.index, slot: s.step.slot, value, evidenceUrl: def.evidence?.[f] };
        }
      }
      if (best) actives.push(best);
    }
    actives.sort((a, b) => b.value - a.value);
    return { code: o.code, label: def.label, pct: Math.round((actives[0]?.value ?? 0) * 100), actives, missingFamilies: def.families.filter((f) => !actives.some((a) => a.family === f)) };
  });
}

export interface MythHit { myth: Myth; slot?: Slot; aIndex: number; bIndex: number }

/** Mitos que la rutina activa: combinaciones que el motor no penaliza pero que la app explica. */
export function findMyths(steps: RoutineStep[]): MythHit[] {
  const an = steps.map(analyze);
  const found = new Map<string, MythHit>();
  for (const m of MYTHS) {
    for (let i = 0; i < an.length; i++) {
      for (let j = 0; j < an.length && !found.has(m.id); j++) {
        const a = an[i], b = an[j];
        if (!hits(a.fam, m.when.a).length || !hits(b.fam, m.when.b).length) continue;
        if (m.when.relation === 'same_session_or_product') {
          const together = i === j || a.step.productId === b.step.productId || (a.step.slot === b.step.slot && sharedDays(a.step.days, b.step.days).length > 0);
          if (together) found.set(m.id, { myth: m, slot: a.step.slot, aIndex: i, bIndex: j });
        } else if (a.step.slot !== b.step.slot) {
          found.set(m.id, { myth: m, aIndex: i, bIndex: j });
        }
      }
    }
  }
  return [...found.values()];
}

export const OBJECTIVE_LIST = Object.entries(OBJECTIVES).map(([code, d]) => ({ code, label: d.label }));
