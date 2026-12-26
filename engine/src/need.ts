/**
 * «¿Lo necesito?»: decisión en tres niveles sobre un producto candidato, con notas por eje
 * calculadas por separado. Reconstruido del artefacto publicado (diciembre de 2026).
 * Los umbrales son provisionales y están pendientes de validar con usuarias.
 */
import objectivesData from '../data/objectives.json';
import { analyzeInci, familyLabel } from './families';
import type { Grade, Objective, ParsedIngredient, SlotComparison, Slot } from './types';

const OBJ = objectivesData.objectives as Record<string, { label: string; families: string[]; grades: Record<string, Grade> }>;
const PW = objectivesData.priorityWeights as Record<string, number>;
const POS = objectivesData.positionFactors as { maxIndex: number; factor: number }[];
const GF = objectivesData.gradeFactors as Record<Grade, number>;
const KEY = new Set(['retinoid', 'benzoyl_peroxide', 'aha', 'bha', 'pha', 'vitamin_c_laa', 'vitamin_c_derivative', 'copper_peptide', 'peptide', 'niacinamide', 'azelaic_acid', 'brightening', 'bakuchiol', 'uv_filter', 'ceramide']);
const clamp10 = (v: number) => Math.min(10, Math.max(1, Math.round(v)));

type Best = { v: number; fam: string; ing: string; grade: Grade } | null;
function valueByObjective(ings: ParsedIngredient[], objs: Objective[]) {
  const per: Record<string, { w: number; best: Best }> = {};
  for (const o of objs) {
    const d = OBJ[o.code]; if (!d) continue;
    const w = PW[String(o.priority)] ?? 1;
    let best: Best = null;
    for (const f of d.families) for (const g of ings) {
      if (!g.families.includes(f)) continue;
      const grade = d.grades?.[f] ?? 'D';
      const pf = POS.find((p) => g.index <= p.maxIndex)?.factor ?? 0;
      const v = w * pf * (GF[grade] ?? 0.6);
      if (!best || v > best.v) best = { v, fam: f, ing: g.name, grade };
    }
    per[o.code] = { w, best };
  }
  return per;
}

export type Verdict = 'aporta' | 'esperar' | 'cubierto' | 'sin';
export type DataQuality = 'buena' | 'limit' | 'insuf';
export interface NeedItem { id: string; name: string; inci: string; ean?: string; status?: string }
export interface NeedResult {
  verdict: Verdict;
  quality: DataQuality;
  n: number;
  compat?: number | null;
  encaje?: number;
  valor?: number;
  slot?: Slot;
  ev?: Grade | null;
  reasons: string[];
  have: { fam: string; label: string; who: string[] }[];
}

export const VERDICT_TEXT: Record<Verdict, { t: string; s: string }> = {
  aporta: { t: 'Encaja y aporta', s: 'Suma algo que tu rutina no tiene.' },
  esperar: { t: 'Puedes esperar', s: 'Podría encajar, pero no es prioritario.' },
  cubierto: { t: 'Lo tienes cubierto', s: 'Ya tienes productos que hacen lo mismo.' },
  sin: { t: 'Sin datos suficientes', s: 'No lo valoro hasta tener la lista completa.' },
};
export const QUALITY_TEXT: Record<DataQuality, string> = { buena: 'Datos completos', limit: 'Datos limitados', insuf: 'Datos insuficientes' };

/**
 * @param objectives objetivos activos de la persona (si no hay, se usa «mantenimiento»)
 * @param inventory armario (se excluye el propio candidato por EAN o id)
 * @param cand producto candidato
 * @param cmp resultado de compareSlots del candidato, para la compatibilidad
 */
export function needIt(objectives: Objective[], inventory: NeedItem[], cand: NeedItem & { warnings?: string[] }, cmp?: SlotComparison | null): NeedResult {
  let ings: ParsedIngredient[] = [];
  try { ings = analyzeInci(cand.inci || ''); } catch { ings = []; }
  const n = ings.length;
  const quality: DataQuality = !cand.inci || n < 5 ? 'insuf' : (cand.warnings?.length || n < 8) ? 'limit' : 'buena';
  if (quality === 'insuf') {
    return { verdict: 'sin', quality, n, reasons: [n ? `Solo leo ${n} ingredientes: parece una lista incompleta.` : 'No hay lista de ingredientes.', 'Añade la lista completa del envase o de la ficha de la tienda para valorarlo.'], have: [] };
  }
  const objs = objectives.length ? [...objectives].sort((a, b) => a.priority - b.priority).slice(0, 3) : [{ code: 'maintenance', priority: 1 as const }];
  const prod = valueByObjective(ings, objs);
  const inv = inventory
    .filter((i) => i.status !== 'terminado' && i.inci && i.id !== cand.id && !(cand.ean && i.ean === cand.ean))
    .map((i) => { let g: ParsedIngredient[] = []; try { g = analyzeInci(i.inci); } catch { g = []; } return { item: i, ings: g, val: valueByObjective(g, objs) }; });

  let fit = 0, gain = 0;
  const rows: { code: string; label: string; pv: number; h: number; holder: NeedItem | null; best: Best }[] = [];
  for (const o of objs) {
    const p = prod[o.code]; if (!p) continue;
    const pv = p.best?.v ?? 0;
    let h = 0, holder: NeedItem | null = null;
    for (const x of inv) { const b = x.val[o.code]?.best; if (b && b.v > h) { h = b.v; holder = x.item; } }
    fit = Math.max(fit, pv / p.w);
    gain = Math.max(gain, Math.max(0, pv - h) / p.w);
    rows.push({ code: o.code, label: OBJ[o.code].label, pv, h, holder, best: p.best });
  }
  const encaje = clamp10(1 + 9 * fit);
  const valor = clamp10(1 + 9 * gain);
  const comp = cmp?.best?.components;
  let compat: number | null = comp ? clamp10(10 - 2 * comp.C - comp.P - comp.D) : null;
  if (cmp?.best?.capped && compat !== null) compat = Math.min(compat, 3);
  const order: Record<Grade, number> = { A: 0, B: 1, C: 2, D: 3 };
  const ev = rows.filter((r) => r.best).map((r) => r.best!.grade).sort((a, b) => order[a] - order[b])[0] ?? null;

  const fams = new Set(ings.flatMap((g) => g.families).filter((f) => KEY.has(f)));
  const have: NeedResult['have'] = [];
  for (const f of fams) {
    const who = inv.filter((x) => x.ings.some((g) => g.families.includes(f))).map((x) => x.item.name);
    if (who.length) have.push({ fam: f, label: familyLabel(f), who: [...new Set(who)] });
  }

  const reasons: string[] = [];
  let verdict: Verdict;
  if (valor >= 6 && encaje >= 5) {
    if (compat !== null && compat <= 5) { verdict = 'esperar'; reasons.push('Aportaría a tus objetivos, pero choca con tu rutina actual: mira las interacciones.'); }
    else verdict = 'aporta';
  } else verdict = valor <= 3 && encaje >= 3 ? 'cubierto' : 'esperar';

  const top = [...rows].sort((a, b) => (b.pv - b.h) - (a.pv - a.h));
  if (verdict === 'aporta') for (const r of top.filter((r) => r.pv > r.h).slice(0, 2)) reasons.push(r.h > 0 ? `Para «${r.label}», su ${r.best!.ing} está más arriba en la lista que lo que ya tienes.` : `Trabaja «${r.label}» con ${r.best!.ing}, y nada de tu armario lo cubre ahora.`);
  if (verdict === 'cubierto') {
    for (const r of rows.filter((r) => r.pv > 0 && r.holder).sort((a, b) => b.pv - a.pv).slice(0, 2)) reasons.push(r.h >= r.pv ? `«${r.holder!.name}» ya cubre «${r.label}» igual o mejor.` : `«${r.holder!.name}» ya cubre buena parte de «${r.label}».`);
    if (!reasons.length) reasons.push('Lo que aporta a tus objetivos ya lo tienes en el armario.');
  }
  if (verdict === 'esperar' && !reasons.length) {
    if (encaje <= 2) reasons.push(`Apenas trabaja tus objetivos actuales (${rows.map((r) => r.label.toLowerCase()).join(', ')}).`);
    else { const r = top[0]; reasons.push(r && r.pv > r.h && r.holder ? `Suma algo a «${r.label}», pero «${r.holder.name}» ya lo cubre en parte.` : 'Aporta poco a lo que ya tienes para tus objetivos.'); }
  }
  if (quality === 'limit') reasons.push('La lista de ingredientes puede estar incompleta: tómalo con cautela.');
  return { verdict, quality, n, encaje, valor, compat, slot: cmp?.best?.usage?.slot, ev, reasons: reasons.slice(0, 3), have: have.slice(0, 4) };
}
