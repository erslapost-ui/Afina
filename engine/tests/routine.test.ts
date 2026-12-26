import { describe, expect, it } from 'vitest';
import { compareSlots, findConflicts, findMyths, needIt, objectiveCoverage } from '../src';
import type { RoutineStep } from '../src';

const INCI = {
  retinol: 'Aqua, Squalane, Glycerin, Caprylic/Capric Triglyceride, Retinol, Tocopherol, Bisabolol, Phenoxyethanol',
  tretinoin: 'Aqua, Propylene Glycol, Tretinoin, Hydroxypropylcellulose, Butylated Hydroxytoluene',
  bpo: 'Aqua, Benzoyl Peroxide, Glycerin, Carbomer, Sodium Hydroxide',
  vitc: 'Aqua, Ascorbic Acid, Ethoxydiglycol, Propylene Glycol, Tocopherol, Ferulic Acid, Sodium Hyaluronate, Phenoxyethanol',
  nia: 'Aqua, Niacinamide, Pentylene Glycol, Zinc PCA, Dimethyl Isosorbide, Tamarindus Indica Seed Gum, Xanthan Gum, Phenoxyethanol',
  nia2: 'Aqua, Niacinamide, Glycerin, Panthenol, Allantoin, Sodium Hyaluronate, Xanthan Gum, Phenoxyethanol',
  cream: 'Aqua, Glycerin, Caprylic/Capric Triglyceride, Cetearyl Alcohol, Ceramide NP, Cholesterol, Sodium Hyaluronate, Phenoxyethanol',
};
const st = (id: string, inci: string, slot: 'AM' | 'PM', extra: Partial<RoutineStep> = {}): RoutineStep => ({ productId: id, productName: id, inci, slot, ...extra });

describe('rutina', () => {
  it('peróxido y retinol de noche: grado B; con tretinoína, grado A', () => {
    const b = findConflicts([st('ret', INCI.retinol, 'PM'), st('bpo', INCI.bpo, 'PM')]);
    expect(b[0]).toMatchObject({ ruleId: 'conf-bpo-retinoid-same-session', grade: 'B' });
    const a = findConflicts([st('tre', INCI.tretinoin, 'PM', { prescribed: true }), st('bpo', INCI.bpo, 'PM')]);
    expect(a[0]).toMatchObject({ grade: 'A', involvesPrescribed: true });
  });
  it('sin coincidir en momento o día no hay interacción', () => {
    expect(findConflicts([st('ret', INCI.retinol, 'PM'), st('bpo', INCI.bpo, 'AM')])).toHaveLength(0);
    expect(findConflicts([st('ret', INCI.retinol, 'PM', { days: [0, 2] }), st('bpo', INCI.bpo, 'PM', { days: [1, 3] })])).toHaveLength(0);
  });
  it('niacinamida y vitamina C juntas activan el mito, no un conflicto', () => {
    const s = [st('c', INCI.vitc, 'AM'), st('n', INCI.nia, 'AM')];
    expect(findConflicts(s)).toHaveLength(0);
    expect(findMyths(s).map((m) => m.myth.id)).toContain('myth-niacinamide-vitc');
  });
  it('la cobertura de un objetivo sale del mejor activo', () => {
    const cov = objectiveCoverage([{ code: 'even_tone', priority: 1 }], [st('n', INCI.nia, 'AM')]);
    expect(cov[0].actives[0].family).toBe('niacinamide');
    expect(cov[0].pct).toBeGreaterThan(0);
  });
  it('el retinol sale mejor de noche aunque la nota empate', () => {
    const r = compareSlots({ inci: INCI.retinol }, { profile: {}, objectives: [{ code: 'firmness', priority: 1 }], routine: [] });
    expect(r.best.usage.slot).toBe('PM');
  });
});

describe('¿Lo necesito?', () => {
  const objs = [{ code: 'even_tone', priority: 1 as const }, { code: 'firmness', priority: 2 as const }];
  const inv = [{ id: 'n', name: 'Sérum niacinamida', inci: INCI.nia }, { id: 'h', name: 'Crema barrera', inci: INCI.cream }];
  it('otra niacinamida cuando ya tienes una: lo tienes cubierto', () => {
    expect(needIt(objs, inv, { id: 'x', name: 'Otra', inci: INCI.nia2 }).verdict).toBe('cubierto');
  });
  it('retinol sin nada para firmeza: encaja y aporta', () => {
    expect(needIt(objs, inv, { id: 'x', name: 'Retinol', inci: INCI.retinol }).verdict).toBe('aporta');
  });
  it('lista corta: no valora', () => {
    expect(needIt(objs, inv, { id: 'x', name: 'Corta', inci: 'Aqua, Glycerin' }).verdict).toBe('sin');
  });
});
