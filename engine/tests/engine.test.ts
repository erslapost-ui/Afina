import { describe, expect, it } from 'vitest';
import { compareSlots, evaluate } from '../src/engine';
import type { EvaluationContext, RoutineStep } from '../src/types';
import { INCI } from './fixtures';

const step = (id: string, inci: string, slot: 'AM' | 'PM', extra: Partial<RoutineStep> = {}): RoutineStep => ({
  productId: id,
  productName: id,
  inci,
  slot,
  ...extra,
});

const ctx = (routine: RoutineStep[], over: Partial<EvaluationContext> = {}): EvaluationContext => ({
  profile: {},
  objectives: [],
  routine,
  ...over,
});

const ids = (e: { triggered: { ruleId: string }[] }) => e.triggered.map((t) => t.ruleId);

describe('rutina de referencia 1: retinol de noche + vitamina C de mañana', () => {
  const routine = [step('retinol', INCI.retinolSerum, 'PM'), step('vitc', INCI.vitCSerum, 'AM')];

  it('peróxido por la noche choca con el retinol', () => {
    const e = evaluate({ inci: INCI.bpoGel }, ctx(routine), { slot: 'PM' });
    expect(ids(e)).toEqual(['conf-bpo-retinoid-same-session']);
    expect(e.components.C).toBe(2.5);
    expect(e.score).toBe(3);
  });

  it('peróxido por la mañana choca con la vitamina C, menos grave', () => {
    const e = evaluate({ inci: INCI.bpoGel }, ctx(routine), { slot: 'AM' });
    expect(ids(e)).toEqual(['conf-vitc-bpo-same-session']);
    expect(e.score).toBe(4);
  });

  it('compareSlots elige la mañana', () => {
    expect(compareSlots({ inci: INCI.bpoGel }, ctx(routine)).best.usage.slot).toBe('AM');
  });

  it('no penaliza el mito retinol + vitamina C en momentos distintos', () => {
    const e = evaluate({ inci: INCI.vitCSerum }, ctx([step('retinol', INCI.retinolSerum, 'PM')]), { slot: 'AM' });
    expect(e.triggered).toEqual([]);
  });
});

describe('excepciones y mitos', () => {
  it('adapaleno no se penaliza con peróxido', () => {
    const e = evaluate({ inci: INCI.bpoGel }, ctx([step('adap', INCI.adapaleneGel, 'PM')]), { slot: 'PM' });
    expect(ids(e)).not.toContain('conf-bpo-retinoid-same-session');
  });

  it('niacinamida + AHA en la misma sesión no es conflicto', () => {
    const e = evaluate({ inci: INCI.niacinamideSerum }, ctx([step('aha', INCI.glycolicToner, 'PM')]), { slot: 'PM' });
    expect(e.triggered).toEqual([]);
  });

  it('el derivado de vitamina C no dispara conflictos de vitamina C pura', () => {
    const e = evaluate({ inci: INCI.vitCDerivative }, ctx([step('aha', INCI.glycolicToner, 'AM')]), { slot: 'AM' });
    expect(e.components.C).toBe(0);
  });

  it('el conflicto es simétrico (vitamina C nueva frente a cobre en rutina)', () => {
    const e = evaluate({ inci: INCI.vitCSerum }, ctx([step('cu', INCI.copperSerum, 'AM')]), { slot: 'AM' });
    expect(ids(e)).toEqual(['conf-vitc-copper-same-session']);
  });
});

describe('días de uso', () => {
  it('retinoide y AHA en noches alternas no chocan', () => {
    const routine = [step('retinol', INCI.retinolSerum, 'PM', { days: [0, 2, 4] })];
    const e = evaluate({ inci: INCI.glycolicToner }, ctx(routine), { slot: 'PM', days: [1, 3] });
    expect(e.components.C).toBe(0);
  });

  it('si coinciden un día, sí chocan', () => {
    const routine = [step('retinol', INCI.retinolSerum, 'PM', { days: [0, 2, 4] })];
    const e = evaluate({ inci: INCI.glycolicToner }, ctx(routine), { slot: 'PM', days: [4] });
    expect(ids(e)).toContain('conf-retinoid-hydroxyacid-same-session');
  });
});

describe('tratamiento indicado por un profesional', () => {
  it('tope de 3 aunque el producto aporte a los objetivos', () => {
    const routine = [step('tret', INCI.tretinoinCream, 'PM', { prescribed: true })];
    const e = evaluate({ inci: INCI.glycolicToner }, ctx(routine, { objectives: [{ code: 'texture', priority: 1 }] }), { slot: 'PM' });
    expect(e.rawScore).toBeGreaterThan(3);
    expect(e.score).toBe(3);
    expect(e.capped).toBe(true);
    expect(ids(e)).toContain('cap-prescribed-treatment');
  });

  it('sin conflicto con el tratamiento no hay tope', () => {
    const routine = [step('tret', INCI.tretinoinCream, 'PM', { prescribed: true })];
    const e = evaluate({ inci: INCI.hydratingCream }, ctx(routine), { slot: 'PM' });
    expect(e.capped).toBe(false);
  });
});

describe('perfil', () => {
  it('piel sensible penaliza perfume y alcohol alto en la lista', () => {
    const e = evaluate({ inci: INCI.perfumedCream }, ctx([], { profile: { sensitive: true } }), { slot: 'AM' });
    expect(ids(e)).toEqual(['prof-fragrance-sensitive', 'prof-alcohol-high-sensitive-or-dry']);
    expect(e.components.P).toBe(1.5);
  });

  it('un diagnóstico declarado activa la misma prudencia sin nombrarlo', () => {
    const e = evaluate({ inci: INCI.perfumedCream }, ctx([], { profile: { declaredDiagnoses: ['rosacea'] } }), { slot: 'AM' });
    expect(e.components.P).toBe(1.5);
    expect(JSON.stringify(e.triggered)).not.toMatch(/ros[aá]cea/i);
  });

  it('la lista de ingredientes a evitar reconoce alias', () => {
    const e = evaluate({ inci: INCI.glycolicToner }, ctx([], { profile: { avoidList: ['Water'] } }), { slot: 'AM' });
    expect(ids(e)).toContain('prof-user-avoid-list');
    expect(e.components.P).toBe(2);
  });
});

describe('carga acumulada', () => {
  it('demasiadas sesiones de exfoliación a la semana', () => {
    const routine = [step('bha', INCI.bhaLiquid, 'AM')];
    const e = evaluate({ inci: INCI.glycolicToner }, ctx(routine), { slot: 'PM', days: [1, 4] });
    expect(ids(e)).toContain('load-exfoliation-frequency');
  });

  it('duplicar un activo en la misma sesión', () => {
    const e = evaluate({ inci: INCI.retinolSerum }, ctx([step('adap', INCI.adapaleneGel, 'PM')]), { slot: 'PM' });
    expect(ids(e)).toContain('load-duplicate-active');
    expect(e.components.D).toBe(0.5);
  });

  it('reevaluar un producto que ya está en la rutina no se cuenta como duplicado', () => {
    const e = evaluate({ id: 'retinol', inci: INCI.retinolSerum }, ctx([step('retinol', INCI.retinolSerum, 'PM')]), { slot: 'PM' });
    expect(e.triggered).toEqual([]);
  });
});

describe('aporte a objetivos y escala', () => {
  it('producto neutro sin objetivos = 6', () => {
    expect(evaluate({ inci: INCI.plainLotion }, ctx([]), { slot: 'AM' }).score).toBe(6);
  });

  it('el 10 es alcanzable cubriendo todos los objetivos sin penalizaciones', () => {
    const e = evaluate({ inci: INCI.hydratingCream }, ctx([], { objectives: [{ code: 'hydration', priority: 1 }] }), { slot: 'PM' });
    expect(e.components.A).toBe(4.5);
    expect(e.score).toBe(10);
  });

  it('el ingrediente más abajo en la lista aporta menos', () => {
    const top = evaluate({ inci: 'Aqua, Niacinamide, Glycerin' }, ctx([], { objectives: [{ code: 'shine', priority: 1 }] }), { slot: 'AM' });
    const low = evaluate({ inci: 'Aqua, Glycerin, Butylene Glycol, Squalane, Dimethicone, Caprylyl Glycol, Cetearyl Alcohol, Xanthan Gum, Carbomer, Phenoxyethanol, Ethylhexylglycerin, Niacinamide' }, ctx([], { objectives: [{ code: 'shine', priority: 1 }] }), { slot: 'AM' });
    expect(top.components.A).toBeGreaterThan(low.components.A);
  });

  it('la fotoprotección solo aporta por la mañana', () => {
    const c = ctx([], { objectives: [{ code: 'daily_sun', priority: 1 }] });
    expect(evaluate({ inci: INCI.sunscreen }, c, { slot: 'AM' }).components.A).toBe(4.5);
    expect(evaluate({ inci: INCI.sunscreen }, c, { slot: 'PM' }).components.A).toBe(0);
  });

  it('la nota siempre está entre 1 y 10 y registra versiones', () => {
    const routine = [
      step('retinol', INCI.retinolSerum, 'AM'),
      step('vitc', INCI.vitCSerum, 'AM'),
      step('cu', INCI.copperSerum, 'AM'),
      step('bha', INCI.bhaLiquid, 'AM'),
    ];
    const e = evaluate({ inci: INCI.bpoGel + ', Ascorbic Acid, Glycolic Acid, Parfum' }, ctx(routine, { profile: { sensitive: true, avoidList: ['parfum'] } }), { slot: 'AM' });
    expect(e.score).toBe(1);
    expect(e.components.C).toBeLessThanOrEqual(5);
    expect(e.engineVersion).toBe('1.1.0');
    expect(e.dataVersions.rules).toBe(2);
  });

  it('un activo con evidencia A aporta más que uno de grado C en la misma posición', () => {
    const c = ctx([], { objectives: [{ code: 'even_tone', priority: 1 }] });
    const a = evaluate({ inci: 'Aqua, Niacinamide, Glycerin' }, c, { slot: 'AM' });
    const cc = evaluate({ inci: 'Aqua, Tranexamic Acid, Glycerin' }, c, { slot: 'AM' });
    expect(a.contributions[0].grade).toBe('A');
    expect(cc.contributions[0].grade).toBe('C');
    expect(a.components.A).toBeGreaterThan(cc.components.A);
  });

  it('cada regla disparada informa su grado', () => {
    const e = evaluate({ inci: INCI.bpoGel }, ctx([step('retinol', INCI.retinolSerum, 'PM')]), { slot: 'PM' });
    expect(e.triggered[0].grade).toBe('A');
  });

  it('rechaza una lista vacía', () => {
    expect(() => evaluate({ inci: '' }, ctx([]), { slot: 'AM' })).toThrow();
  });
});
