import objectives from '../../engine/data/objectives.json';
import type { InventoryItem, RoutineStepRec } from './store';

export const OBJECTIVES = objectives.objectives as Record<string, { label: string; families: string[] }>;
export const CONCERN_CODES = Object.keys(OBJECTIVES).filter((c) => c !== 'maintenance');

/** Lista de diagnósticos que la usuaria puede declarar. La app no los evalúa. */
export const DIAGNOSES = [
  { code: 'acne', label: 'Acné' },
  { code: 'rosacea', label: 'Rosácea' },
  { code: 'dermatitis-atopica', label: 'Dermatitis atópica' },
  { code: 'dermatitis-seborreica', label: 'Dermatitis seborreica' },
  { code: 'psoriasis', label: 'Psoriasis' },
  { code: 'melasma', label: 'Melasma' },
  { code: 'otro', label: 'Otro' },
];

export const RED_FLAGS = [
  'Un lunar o mancha que cambia de tamaño, forma o color',
  'Una herida o lesión que no cicatriza en varias semanas',
  'Dolor, sangrado o picor intenso sin causa clara',
  'Un empeoramiento rápido de la piel',
];

export const DISCLAIMER =
  'Esta app no es un producto sanitario y no diagnostica, trata, cura ni previene ninguna afección. Para consejo médico, diagnóstico o tratamiento, consulta a un profesional sanitario.';

export const REACTIONS = ['Bien', 'Tirantez', 'Rojez', 'Picor', 'Brillo', 'Otra'];

/** Listas INCI inventadas para la demostración; no son productos reales. */
export const SAMPLE_INCI: { name: string; brand: string; inci: string }[] = [
  { name: 'Gel limpiador suave', brand: 'Ejemplo', inci: 'Aqua, Glycerin, Coco-Glucoside, Sodium Lauroyl Sarcosinate, Panthenol, Allantoin, Citric Acid, Sodium Benzoate' },
  { name: 'Sérum vitamina C 15 %', brand: 'Ejemplo', inci: 'Aqua, Ascorbic Acid, Ethoxydiglycol, Propylene Glycol, Tocopherol, Ferulic Acid, Sodium Hyaluronate, Phenoxyethanol' },
  { name: 'Sérum retinol 0,3 %', brand: 'Ejemplo', inci: 'Aqua, Squalane, Glycerin, Caprylic/Capric Triglyceride, Retinol, Tocopherol, Bisabolol, Phenoxyethanol' },
  { name: 'Crema barrera', brand: 'Ejemplo', inci: 'Aqua, Glycerin, Caprylic/Capric Triglyceride, Cetearyl Alcohol, Ceramide NP, Ceramide AP, Cholesterol, Phytosphingosine, Sodium Hyaluronate, Niacinamide' },
  { name: 'Fotoprotector SPF 50', brand: 'Ejemplo', inci: 'Aqua, Homosalate, Ethylhexyl Salicylate, Butyl Methoxydibenzoylmethane, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine, Glycerin, Tocopherol, Parfum' },
  { name: 'Tónico ácido glicólico 7 %', brand: 'Ejemplo', inci: 'Aqua (Water), Glycolic Acid, Rosa Damascena Flower Water, Glycerin, Sodium Hydroxide, Panthenol, Aloe Barbadensis Leaf Water' },
  { name: 'Gel peróxido de benzoilo 5 %', brand: 'Ejemplo', inci: 'Aqua, Benzoyl Peroxide, Glycerin, Carbomer, Sodium Hydroxide' },
];

export function sampleData(): { inventory: InventoryItem[]; routine: RoutineStepRec[] } {
  const iso = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };
  const mk = (i: number, extra: Partial<InventoryItem>): InventoryItem => ({
    id: 'ej' + i,
    ...SAMPLE_INCI[i],
    prescribed: false,
    status: 'en uso',
    example: true,
    ...extra,
  });
  const inventory = [
    mk(0, { openedAt: iso(-80), paoMonths: 12 }),
    mk(1, { openedAt: iso(-85), paoMonths: 3 }),
    mk(2, { openedAt: iso(-40), paoMonths: 6 }),
    mk(3, { openedAt: iso(-20), paoMonths: 12 }),
    mk(4, { openedAt: iso(-30), paoMonths: 12, expiresAt: iso(400) }),
    mk(5, { status: 'sin abrir', expiresAt: iso(500), paoMonths: 12 }),
  ];
  const routine: RoutineStepRec[] = [
    { id: 'p1', itemId: 'ej0', slot: 'AM', days: [] },
    { id: 'p2', itemId: 'ej1', slot: 'AM', days: [] },
    { id: 'p3', itemId: 'ej4', slot: 'AM', days: [] },
    { id: 'p4', itemId: 'ej0', slot: 'PM', days: [] },
    { id: 'p5', itemId: 'ej2', slot: 'PM', days: [0, 2, 4] },
    { id: 'p6', itemId: 'ej3', slot: 'PM', days: [] },
  ];
  return { inventory, routine };
}
