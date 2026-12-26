/** Paso de la rutina y tipo de envase deducidos del nombre y la lista INCI (la persona puede cambiarlos). */
import { analyzeInci } from '../../engine/src/families';
import type { Category, InventoryItem, Pack } from './store';

export const CATEGORY_ORDER: Category[] = ['limpieza', 'tratamiento', 'hidratacion', 'proteccion'];
export const CATEGORY_LABEL: Record<Category, string> = { limpieza: 'Limpieza', tratamiento: 'Activos', hidratacion: 'Hidratación', proteccion: 'Protección' };
export const PACK_LABEL: Record<Pack, string> = { cuentagotas: 'Cuentagotas', dosificador: 'Dosificador', tubo: 'Tubo', tarro: 'Tarro', frasco: 'Frasco', spray: 'Spray', stick: 'Stick' };

const SURFACTANT = /\b(sodium laureth sulfate|sodium lauryl sulfate|coco-glucoside|decyl glucoside|lauryl glucoside|sodium lauroyl sarcosinate|cocamidopropyl betaine|sodium cocoyl isethionate|sodium lauroyl methyl isethionate|disodium laureth sulfosuccinate|sodium cocoamphoacetate|poloxamer 184|peg-6 caprylic\/capric glycerides)\b/;
const CLEANSER = /(limpiador|limpiadora|cleanser|micelar|micellar|espuma|gel de limpieza|desmaquillante|bálsamo limpiador|aceite limpiador|jabón)/i;
const SUN = /(spf|fotoprotector|protector solar|sunscreen|solar|fps)/i;
const TREAT = /(s[ée]rum|serum|t[óo]nico|ampolla|esencia|essence|peeling|exfoliante|gel peróxido|peróxido|retinol|ácido)/i;
const ACTIVE = new Set(['retinoid', 'benzoyl_peroxide', 'aha', 'bha', 'pha', 'vitamin_c_laa', 'vitamin_c_derivative', 'azelaic_acid', 'brightening', 'copper_peptide', 'bakuchiol']);

export function inferCategory(name: string, inci: string): Category {
  let fams = new Set<string>(), head = '';
  try { const ings = analyzeInci(inci); ings.forEach((g) => g.families.forEach((f) => fams.add(f))); head = ings.slice(0, 6).map((g) => g.name).join(', '); } catch { fams = new Set(); }
  if (SUN.test(name) || fams.has('uv_filter')) return 'proteccion';
  if (CLEANSER.test(name) || SURFACTANT.test(head)) return 'limpieza';
  if (TREAT.test(name) || [...fams].some((f) => ACTIVE.has(f))) return 'tratamiento';
  return 'hidratacion';
}

const PACK_RULES: [RegExp, Pack][] = [
  [/\b(stick|barra|labial)\b/i, 'stick'],
  [/\b(bruma|spray|mist|aerosol)\b/i, 'spray'],
  [/\b(s[ée]rum|serum|ampolla|aceite facial|gotas|drops|concentrado)\b/i, 'cuentagotas'],
  [/\b(t[óo]nico|esencia|essence|micelar|loci[óo]n|agua)\b/i, 'frasco'],
  [/\b(crema|bálsamo|balsamo|mascarilla|manteca|gel-crema|cream)\b/i, 'tarro'],
  [/\b(fotoprotector|spf|fluido|contorno|gel|peróxido|tubo)\b/i, 'tubo'],
  [/\b(limpiador|limpiadora|espuma|cleanser|jabón)\b/i, 'dosificador'],
];
export function inferPack(name: string, cat: Category): Pack {
  for (const [re, p] of PACK_RULES) if (re.test(name)) return p;
  return cat === 'limpieza' ? 'dosificador' : cat === 'proteccion' ? 'tubo' : cat === 'tratamiento' ? 'cuentagotas' : 'tarro';
}

export const itemCategory = (it: Pick<InventoryItem, 'name' | 'inci' | 'category'>): Category => it.category ?? inferCategory(it.name, it.inci);
export const itemPack = (it: Pick<InventoryItem, 'name' | 'inci' | 'category' | 'pack'>): Pack => it.pack ?? inferPack(it.name, itemCategory(it));
