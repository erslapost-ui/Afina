export type Slot = 'AM' | 'PM';
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = lunes
export type Component = 'A' | 'C' | 'P' | 'D';
/** Grado de evidencia: A estudio en humanos, B química de laboratorio, C consenso de profesionales, D inferencia. */
export type Grade = 'A' | 'B' | 'C' | 'D';

export interface ParsedIngredient {
  /** Nombre normalizado (minúsculas, sin puntuación final). */
  name: string;
  /** Todos los nombres con que aparece ("aqua (water)" -> aqua, water). */
  aliases: string[];
  /** Posición en la lista INCI, empezando en 0. */
  index: number;
  families: string[];
}

export interface ProductInput {
  id?: string;
  name?: string;
  /** Lista INCI tal como aparece en el envase. */
  inci: string;
}

export interface RoutineStep {
  productId: string;
  productName?: string;
  inci: string;
  slot: Slot;
  /** Días de uso; si falta, todos los días. */
  days?: Weekday[];
  /** Tratamiento indicado por un profesional (declarado por la usuaria). */
  prescribed?: boolean;
}

export interface Profile {
  skinType?: 'dry' | 'oily' | 'combination' | 'normal';
  sensitive?: boolean;
  /** Diagnóstico declarado por la usuaria. Solo activa reglas de prudencia. */
  declaredDiagnoses?: string[];
  /** Ingredientes INCI que la usuaria quiere evitar. */
  avoidList?: string[];
}

export interface Objective {
  code: string;
  priority: 1 | 2 | 3;
}

export interface EvaluationContext {
  profile: Profile;
  objectives: Objective[];
  routine: RoutineStep[];
}

export interface UsagePlan {
  slot: Slot;
  days?: Weekday[];
}

export interface Evidence {
  title: string;
  url: string;
}

export interface TriggeredRule {
  ruleId: string;
  ruleVersion: number;
  component: Component | 'CAP';
  value: number;
  explanation: string;
  suggestion: string;
  evidence: Evidence[];
  evidenceLevel: 'fuente' | 'inferencia';
  grade: Grade;
  /** Ingredientes del producto y de la rutina que la dispararon. */
  involves: { productIngredients: string[]; routineProducts: string[] };
}

export interface Contribution {
  objective: string;
  family: string;
  ingredient: string;
  index: number;
  value: number;
  grade: Grade;
  evidenceUrl?: string;
}

export interface Evaluation {
  score: number;
  rawScore: number;
  components: Record<Component, number>;
  capped: boolean;
  usage: UsagePlan;
  contributions: Contribution[];
  triggered: TriggeredRule[];
  familiesFound: Record<string, string[]>;
  engineVersion: string;
  dataVersions: { families: number; objectives: number; rules: number };
}

export interface SlotComparison {
  best: Evaluation;
  bySlot: Record<Slot, Evaluation>;
}
