import objectivesData from '../data/objectives.json';
import rulesData from '../data/rules.json';
import { analyzeInci, familyMap, FAMILIES_VERSION, isExfoliantFamily } from './families';
import { normalizeName } from './inci';
import type {
  Component,
  Contribution,
  EvaluationContext,
  Evaluation,
  Evidence,
  Grade,
  ParsedIngredient,
  ProductInput,
  RoutineStep,
  Slot,
  SlotComparison,
  TriggeredRule,
  UsagePlan,
  Weekday,
} from './types';

export const ENGINE_VERSION = '1.1.0';

/** Límites de cada componente de la fórmula N = round(5,5 + A − C − P − D). */
// A llega a 4,5 para que la nota 10 sea alcanzable (5,5 + 4,5). Con 3,5 el máximo real era 9.
export const LIMITS: Record<Component, number> = { A: 4.5, C: 5, P: 2, D: 1.5 };
export const BASE = 5.5;

// ---------- tipos de datos de reglas ----------

interface RuleBase {
  id: string;
  version: number;
  type: 'conflict' | 'profile' | 'load' | 'hard_cap';
  explanation_user: string;
  suggestion: string;
  evidence: Evidence[];
  evidence_level: 'fuente' | 'inferencia';
  grade: Grade;
  exceptions?: string[];
  effect: { component?: Component; value?: number; per_match?: boolean; max_score?: number };
  when: Record<string, any>;
}

export const RULES = rulesData.rules as RuleBase[];
const OBJECTIVES = objectivesData.objectives as Record<string, { label: string; families: string[]; grades: Record<string, Grade>; evidence?: Record<string, string> }>;
const GRADE_FACTORS = objectivesData.gradeFactors as Record<Grade, number>;
const PRIORITY_WEIGHTS = objectivesData.priorityWeights as Record<string, number>;
const POSITION_FACTORS = objectivesData.positionFactors as { maxIndex: number; factor: number }[];

// ---------- utilidades ----------

const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const daysOf = (d?: Weekday[]) => (d && d.length ? d : ALL_DAYS);
const overlap = (a?: Weekday[], b?: Weekday[]) => daysOf(a).some((d) => daysOf(b).includes(d));
const round2 = (x: number) => Math.round(x * 100) / 100;

export function positionFactor(index: number): number {
  return POSITION_FACTORS.find((p) => index <= p.maxIndex)?.factor ?? 0;
}

interface PreparedStep extends RoutineStep {
  ings: ParsedIngredient[];
  fam: Record<string, string[]>;
}

const stepCache = new Map<string, { ings: ParsedIngredient[]; fam: Record<string, string[]> }>();
function prepare(step: RoutineStep): PreparedStep {
  let cached = stepCache.get(step.inci);
  if (!cached) {
    const ings = analyzeInci(step.inci);
    cached = { ings, fam: familyMap(ings) };
    stepCache.set(step.inci, cached);
  }
  return { ...step, ...cached };
}

function matching(fam: Record<string, string[]>, families: string[], exceptions: string[] = []): string[] {
  const ex = new Set(exceptions.map(normalizeName));
  const out = new Set<string>();
  for (const f of families) for (const n of fam[f] ?? []) if (!ex.has(n)) out.add(n);
  return [...out];
}

function stepLabel(s: RoutineStep) {
  return s.productName ?? s.productId;
}

// ---------- evaluación ----------

export function evaluate(product: ProductInput, ctx: EvaluationContext, usage: UsagePlan): Evaluation {
  const ings = analyzeInci(product.inci);
  if (ings.length === 0) throw new Error('La lista INCI está vacía o no se ha podido leer.');
  const fam = familyMap(ings);

  const steps = ctx.routine.filter((s) => !product.id || s.productId !== product.id).map(prepare);
  const sameSession = steps.filter((s) => s.slot === usage.slot && overlap(s.days, usage.days));

  const triggered: TriggeredRule[] = [];
  const sums: Record<Component, number> = { A: 0, C: 0, P: 0, D: 0 };
  let capped = false;
  const prescribedHits = new Set<string>();

  const push = (rule: RuleBase, value: number, productIngredients: string[], routineSteps: PreparedStep[]) => {
    const component = rule.effect.component as Component;
    sums[component] += value;
    for (const s of routineSteps) if (s.prescribed) prescribedHits.add(stepLabel(s));
    triggered.push({
      ruleId: rule.id,
      ruleVersion: rule.version,
      component,
      value: round2(value),
      explanation: rule.explanation_user,
      suggestion: rule.suggestion,
      evidence: rule.evidence,
      evidenceLevel: rule.evidence_level,
      grade: rule.grade,
      involves: { productIngredients, routineProducts: routineSteps.map(stepLabel) },
    });
  };

  // A — aporte a objetivos
  const contributions: Contribution[] = [];
  const objectives = [...ctx.objectives].sort((a, b) => a.priority - b.priority).slice(0, objectivesData.maxActiveObjectives);
  for (const obj of objectives) {
    const def = OBJECTIVES[obj.code];
    if (!def) continue;
    let best: Contribution | null = null;
    for (const f of def.families) {
      // [Inferencia] La fotoprotección solo cuenta si el producto se usa por la mañana.
      if (f === 'uv_filter' && usage.slot !== 'AM') continue;
      for (const ing of ings) {
        if (!ing.families.includes(f)) continue;
        const grade = def.grades?.[f] ?? 'D';
        const value = (PRIORITY_WEIGHTS[String(obj.priority)] ?? 1) * positionFactor(ing.index) * (GRADE_FACTORS[grade] ?? 0.6);
        if (!best || value > best.value)
          best = { objective: obj.code, family: f, ingredient: ing.name, index: ing.index, value: round2(value), grade, evidenceUrl: def.evidence?.[f] };
      }
    }
    if (best) contributions.push(best);
  }
  // [Inferencia] Normalizado por los pesos de los objetivos activos: cubrir bien todos
  // los objetivos da A = 4,5 tenga la usuaria uno, dos o tres.
  const maxPossible = objectives.reduce((t, o) => t + (OBJECTIVES[o.code] ? PRIORITY_WEIGHTS[String(o.priority)] ?? 1 : 0), 0);
  sums.A = maxPossible > 0 ? (LIMITS.A * contributions.reduce((t, c) => t + c.value, 0)) / maxPossible : 0;

  // C — conflictos en la misma sesión (simétricos)
  for (const rule of RULES.filter((r) => r.type === 'conflict')) {
    const { a, b } = rule.when as { a: string[]; b: string[] };
    const hitsProduct = new Set<string>();
    const hitSteps: PreparedStep[] = [];
    for (const s of sameSession) {
      for (const [mine, theirs] of [[a, b], [b, a]] as const) {
        const p = matching(fam, mine, rule.exceptions);
        const r = matching(s.fam, theirs, rule.exceptions);
        if (p.length && r.length) {
          p.forEach((x) => hitsProduct.add(x));
          if (!hitSteps.includes(s)) hitSteps.push(s);
        }
      }
    }
    if (hitSteps.length) push(rule, rule.effect.value ?? 0, [...hitsProduct], hitSteps);
  }

  // P — ajuste al perfil
  const p = ctx.profile;
  // [Inferencia] Un diagnóstico declarado activa la misma prudencia que la piel sensible; no se menciona en los textos.
  const sensitive = !!p.sensitive || (p.declaredDiagnoses?.length ?? 0) > 0;
  const avoid = new Set((p.avoidList ?? []).map(normalizeName));
  for (const rule of RULES.filter((r) => r.type === 'profile')) {
    const w = rule.when;
    if (w.user_avoid_list) {
      const hits = ings.filter((i) => i.aliases.some((al) => avoid.has(al))).map((i) => i.name);
      if (hits.length) push(rule, rule.effect.value ?? 0, hits, []);
      continue;
    }
    const posMax: number = w.position_max ?? Infinity;
    const hits = ings.filter((i) => i.index <= posMax && i.families.some((f) => w.product_has_any.includes(f))).map((i) => i.name);
    if (!hits.length) continue;
    let applies = true;
    if (w.profile?.sensitive) applies = sensitive;
    if (w.profile_any) {
      applies = (w.profile_any.sensitive && sensitive) || (w.profile_any.skinType ?? []).includes(p.skinType);
    }
    if (applies) push(rule, rule.effect.value ?? 0, hits, []);
  }

  // D — carga acumulada
  for (const rule of RULES.filter((r) => r.type === 'load')) {
    const w = rule.when;
    if (w.kind === 'exfoliation_sessions_per_week') {
      const prodExf = Object.keys(fam).filter(isExfoliantFamily);
      if (!prodExf.length) continue;
      const exfSteps = steps.filter((s) => Object.keys(s.fam).some(isExfoliantFamily));
      const sessions = daysOf(usage.days).length + exfSteps.reduce((t, s) => t + daysOf(s.days).length, 0);
      const max = sensitive ? w.max_sensitive : w.max_default;
      if (sessions > max) push(rule, rule.effect.value ?? 0, matching(fam, prodExf), exfSteps);
    } else if (w.kind === 'duplicate_active_same_session') {
      for (const f of w.families as string[]) {
        if (!fam[f]) continue;
        const dup = sameSession.filter((s) => s.fam[f]);
        if (dup.length) push(rule, rule.effect.value ?? 0, fam[f], dup);
      }
    }
  }

  // límites por componente
  const components = {} as Record<Component, number>;
  for (const k of Object.keys(LIMITS) as Component[]) components[k] = round2(Math.min(LIMITS[k], sums[k]));

  const rawScore = round2(BASE + components.A - components.C - components.P - components.D);
  let score = Math.min(10, Math.max(1, Math.round(rawScore)));

  // Tope duro: conflicto o duplicado con un tratamiento indicado por un profesional
  if (prescribedHits.size) {
    const cap = RULES.find((r) => r.type === 'hard_cap')!;
    const max = cap.effect.max_score ?? 3;
    if (score > max) score = max;
    capped = true;
    triggered.push({
      ruleId: cap.id,
      ruleVersion: cap.version,
      component: 'CAP',
      value: max,
      explanation: cap.explanation_user,
      suggestion: cap.suggestion,
      evidence: cap.evidence,
      evidenceLevel: cap.evidence_level,
      grade: cap.grade,
      involves: { productIngredients: [], routineProducts: [...prescribedHits] },
    });
  }

  return {
    score,
    rawScore,
    components,
    capped,
    usage,
    contributions,
    triggered,
    familiesFound: fam,
    engineVersion: ENGINE_VERSION,
    dataVersions: { families: FAMILIES_VERSION, objectives: objectivesData.version, rules: rulesData.version },
  };
}

/** Familias que se usan mejor de noche (fotosensibles o exfoliantes) o de mañana (protección y antioxidantes). */
const NIGHT_FAMILIES = ['retinoid', 'aha', 'bha', 'pha', 'bakuchiol'];
const DAY_FAMILIES = ['uv_filter', 'vitamin_c_laa', 'vitamin_c_derivative', 'antioxidant'];

/** Momento del día preferido por los activos del producto, o null si da igual. */
export function preferredSlot(families: string[]): Slot | null {
  if (families.some((f) => NIGHT_FAMILIES.includes(f))) return 'PM';
  if (families.some((f) => DAY_FAMILIES.includes(f))) return 'AM';
  return null;
}

/**
 * Evalúa el producto por la mañana y por la noche y devuelve el mejor momento.
 * Con la misma nota decide el momento preferido de sus activos (el retinol va de noche).
 */
export function compareSlots(product: ProductInput, ctx: EvaluationContext, days?: Weekday[]): SlotComparison {
  const am = evaluate(product, ctx, { slot: 'AM', days });
  const pm = evaluate(product, ctx, { slot: 'PM', days });
  const pref = preferredSlot(Object.keys(am.familiesFound));
  let best: Evaluation;
  if (pm.score !== am.score) best = pm.score > am.score ? pm : am;
  else if (pref) best = pref === 'PM' ? pm : am;
  else best = pm.rawScore > am.rawScore ? pm : am;
  return { best, bySlot: { AM: am, PM: pm } as Record<Slot, Evaluation> };
}
