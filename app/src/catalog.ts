/**
 * Contenido fijo: objetivos, avisos legales, reacciones y el catálogo de ejemplo.
 * Los productos de ejemplo son inventados (marca «Ejemplo», códigos del rango 200, de uso interno):
 * sirven para probar el escáner sin productos reales.
 */
import objectives from '../../engine/data/objectives.json';
import type { AppState, InventoryItem, RoutineStepRec } from './store';
import { todayISO, uid, addMonths } from './store';
import { engineSteps, scheduledOn } from './model';
import { weekdayOf } from './store';

export const OBJECTIVES = objectives.objectives as Record<string, { label: string; families: string[] }>;
export const CONCERN_CODES = Object.keys(OBJECTIVES).filter((c) => c !== 'maintenance');

/** Diagnósticos que la persona puede declarar. La app no los evalúa: solo activan prudencia. */
export const DIAGNOSES = [
  { code: 'acne', label: 'Acné' }, { code: 'rosacea', label: 'Rosácea' }, { code: 'dermatitis-atopica', label: 'Dermatitis atópica' },
  { code: 'dermatitis-seborreica', label: 'Dermatitis seborreica' }, { code: 'psoriasis', label: 'Psoriasis' }, { code: 'melasma', label: 'Melasma' }, { code: 'otro', label: 'Otro' },
];
export const RED_FLAGS = ['Un lunar o mancha que cambia de tamaño, forma o color', 'Una herida que no cicatriza en varias semanas', 'Dolor, sangrado o picor intenso sin causa clara', 'Un empeoramiento rápido de la piel'];
export const DISCLAIMER = 'Esta app no es un producto sanitario y no diagnostica, trata, cura ni previene ninguna afección. Para consejo médico, diagnóstico o tratamiento, consulta a un profesional sanitario.';
export const REACTIONS = ['Bien', 'Tirantez', 'Rojez', 'Picor', 'Brillo', 'Otra'];

export interface DemoProduct { ean: string; name: string; brand: string; inci: string; sizeText: string; paoMonths: number }
/** EAN-13 con dígito de control correcto a partir de 12 cifras. */
export function ean13(d12: string): string {
  const s = d12.split('').map(Number).reduce((t, n, i) => t + n * (i % 2 ? 3 : 1), 0);
  return d12 + ((10 - (s % 10)) % 10);
}
export const DEMO_PRODUCTS: DemoProduct[] = [
  { ean: ean13('200000000001'), name: 'Gel limpiador suave', brand: 'Ejemplo', sizeText: '200 ml', paoMonths: 12, inci: 'Aqua, Glycerin, Coco-Glucoside, Sodium Lauroyl Sarcosinate, Panthenol, Allantoin, Citric Acid, Sodium Benzoate' },
  { ean: ean13('200000000002'), name: 'Sérum vitamina C', brand: 'Ejemplo', sizeText: '30 ml', paoMonths: 6, inci: 'Aqua, Ascorbic Acid, Ethoxydiglycol, Propylene Glycol, Tocopherol, Ferulic Acid, Sodium Hyaluronate, Phenoxyethanol' },
  { ean: ean13('200000000003'), name: 'Sérum retinol', brand: 'Ejemplo', sizeText: '30 ml', paoMonths: 6, inci: 'Aqua, Squalane, Glycerin, Caprylic/Capric Triglyceride, Retinol, Tocopherol, Bisabolol, Phenoxyethanol' },
  { ean: ean13('200000000004'), name: 'Crema barrera', brand: 'Ejemplo', sizeText: '50 ml', paoMonths: 12, inci: 'Aqua, Glycerin, Caprylic/Capric Triglyceride, Cetearyl Alcohol, Ceramide NP, Ceramide AP, Cholesterol, Phytosphingosine, Sodium Hyaluronate, Phenoxyethanol' },
  { ean: ean13('200000000005'), name: 'Fotoprotector fluido SPF 50', brand: 'Ejemplo', sizeText: '50 ml', paoMonths: 12, inci: 'Aqua, Homosalate, Ethylhexyl Salicylate, Butyl Methoxydibenzoylmethane, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine, Glycerin, Tocopherol, Phenoxyethanol' },
  { ean: ean13('200000000006'), name: 'Sérum niacinamida', brand: 'Ejemplo', sizeText: '30 ml', paoMonths: 12, inci: 'Aqua, Niacinamide, Pentylene Glycol, Zinc PCA, Dimethyl Isosorbide, Tamarindus Indica Seed Gum, Xanthan Gum, Phenoxyethanol' },
  { ean: ean13('200000000007'), name: 'Tónico ácido glicólico', brand: 'Ejemplo', sizeText: '200 ml', paoMonths: 12, inci: 'Aqua, Glycolic Acid, Rosa Damascena Flower Water, Glycerin, Sodium Hydroxide, Panthenol, Aloe Barbadensis Leaf Water, Phenoxyethanol' },
  { ean: ean13('200000000008'), name: 'Gel peróxido de benzoilo', brand: 'Ejemplo', sizeText: '30 ml', paoMonths: 6, inci: 'Aqua, Benzoyl Peroxide, Glycerin, Carbomer, Sodium Hydroxide' },
  { ean: ean13('200000000009'), name: 'Bálsamo limpiador', brand: 'Ejemplo', sizeText: '100 ml', paoMonths: 12, inci: 'Caprylic/Capric Triglyceride, Cetyl Ethylhexanoate, PEG-20 Glyceryl Triisostearate, Squalane, Tocopherol, Helianthus Annuus Seed Oil' },
];

/** Datos de ejemplo: un armario pequeño, rutina de mañana y noche y 4 días ya completados para ver la racha. */
export function sampleState(base: AppState): AppState {
  const t = todayISO();
  const mk = (p: DemoProduct, extra: Partial<InventoryItem> = {}): InventoryItem => ({ id: uid(), name: p.name, brand: p.brand, inci: p.inci, ean: p.ean, sizeText: p.sizeText, paoMonths: p.paoMonths, prescribed: false, status: 'en uso', openedAt: addMonths(t, -2), example: true, source: 'ejemplo', addedAt: t, ...extra });
  const [limp, vitc, ret, crema, spf, , glic] = DEMO_PRODUCTS;
  const inv = [mk(limp), mk(vitc, { openedAt: addMonths(t, -5) }), mk(ret), mk(crema), mk(spf), mk(glic, { status: 'sin abrir', openedAt: undefined })];
  const r = (i: number, slot: 'AM' | 'PM', days: RoutineStepRec['days'] = []): RoutineStepRec => ({ id: uid(), itemId: inv[i].id, slot, days });
  const routine = [r(0, 'AM'), r(1, 'AM'), r(4, 'AM'), r(0, 'PM'), r(2, 'PM', [0, 2, 4]), r(3, 'PM')];
  const s: AppState = { ...base, examples: true, onboarded: true, inventory: inv, routine, objectives: [{ code: 'even_tone', priority: 1 }, { code: 'firmness', priority: 2 }, { code: 'daily_sun', priority: 3 }], mode: 'objetivos', profile: { skinType: 'combination' } };
  const { recs } = engineSteps(s);
  const logs: AppState['logs'] = {};
  for (let back = 1; back <= 4; back++) {
    const d = new Date(); d.setDate(d.getDate() - back);
    const done = recs.filter((x) => scheduledOn(x, weekdayOf(d))).map((x) => x.id);
    logs[todayISO(d)] = { done, scheduled: done.length, full: ['AM', 'PM'], reaction: back <= 2 ? 'Bien' : undefined };
  }
  return { ...s, logs };
}
