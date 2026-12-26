import { describe, expect, it } from 'vitest';
import families from '../data/families.json';
import objectives from '../data/objectives.json';
import rules from '../data/rules.json';
import { LIMITS } from '../src/engine';

const FAMS = new Set(Object.keys(families.families));

// Lista roja de la habilidad skin-app-copy-check (posicionamiento no sanitario).
const FORBIDDEN = /\b(diagn[oó]stic\w*|trata\w*|tratamiento\w*|cura\w*|previene\w*|cl[ií]nic\w*|enfermedad\w*|acn[eé]|ros[aá]cea|dermatitis|psoriasis|melasma|melanoma|garantiza\w*|elimina\w*|evita)\b/i;

describe('validación de datos del motor', () => {
  for (const r of rules.rules as any[]) {
    describe(r.id, () => {
      it('efecto dentro de los límites del componente', () => {
        if (r.type === 'hard_cap') {
          expect(r.effect.max_score).toBeGreaterThanOrEqual(1);
          expect(r.effect.max_score).toBeLessThanOrEqual(10);
        } else {
          expect(r.effect.value).toBeGreaterThan(0);
          expect(r.effect.value).toBeLessThanOrEqual(LIMITS[r.effect.component as keyof typeof LIMITS]);
        }
      });

      it('solo usa familias del catálogo', () => {
        const used = [...(r.when.a ?? []), ...(r.when.b ?? []), ...(r.when.product_has_any ?? []), ...(r.when.families ?? [])];
        for (const f of used) expect(FAMS.has(f), f).toBe(true);
      });

      it('grado de evidencia presente y con fuente si es A, B o C', () => {
        expect(['A', 'B', 'C', 'D']).toContain(r.grade);
        if (r.grade !== 'D') expect(r.evidence.length).toBeGreaterThan(0);
      });

      it('nivel de evidencia coherente', () => {
        expect(['fuente', 'inferencia']).toContain(r.evidence_level);
        if (r.evidence_level === 'fuente') expect(r.evidence.length).toBeGreaterThan(0);
      });

      it('textos sin lista roja de palabras', () => {
        expect(r.explanation_user).not.toMatch(FORBIDDEN);
        expect(r.suggestion).not.toMatch(FORBIDDEN);
      });
    });
  }

  it('ids de regla únicos', () => {
    const ids = rules.rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('los objetivos solo usan familias del catálogo y no nombran afecciones', () => {
    for (const [code, o] of Object.entries(objectives.objectives)) {
      for (const f of o.families) {
        expect(FAMS.has(f), `${code}:${f}`).toBe(true);
        expect(['A', 'B', 'C', 'D'], `${code}:${f}`).toContain((o as any).grades[f]);
        if ((o as any).grades[f] === 'A' && f !== 'uv_filter') expect((o as any).evidence[f], `${code}:${f}`).toBeTruthy();
      }
      expect(o.label).not.toMatch(FORBIDDEN);
    }
  });
});
