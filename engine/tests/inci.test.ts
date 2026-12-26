import { describe, expect, it } from 'vitest';
import { parseInci } from '../src/inci';
import { analyzeInci } from '../src/families';

describe('lectura de listas INCI', () => {
  it('separa, normaliza y conserva alias', () => {
    const r = parseInci('Ingredients: Aqua (Water), Glycerin, Alcohol Denat., Parfum (Fragrance), Linalool.');
    expect(r.map((e) => e.name)).toEqual(['aqua', 'glycerin', 'alcohol denat', 'parfum', 'linalool']);
    expect(r[0].aliases).toEqual(['aqua', 'water']);
    expect(r[4].index).toBe(4);
  });

  it('ignora la sección "may contain" y los alias con barra', () => {
    const r = parseInci('Aqua/Water/Eau, Mica, Tocopherol [+/- CI 77891, CI 77491]');
    expect(r.map((e) => e.name)).toEqual(['aqua', 'mica', 'tocopherol']);
    expect(r[0].aliases).toEqual(['aqua', 'water', 'eau']);
  });

  it('no parte por comas dentro de paréntesis', () => {
    const r = parseInci('Aqua, Fragrance (Parfum, Aroma), Glycerin');
    expect(r).toHaveLength(3);
  });

  it('no parte nombres con coma entre dígitos', () => {
    expect(parseInci('Aqua, 1,2-Hexanediol, Glycerin').map((e) => e.name)).toEqual(['aqua', '1,2-hexanediol', 'glycerin']);
  });

  it('lista vacía', () => {
    expect(parseInci('   ')).toEqual([]);
  });

  it('asigna familias, incluidos patrones', () => {
    const r = analyzeInci('Ceramide NP, Palmitoyl Tripeptide-1, Copper Tripeptide-1, Citric Acid');
    expect(r[0].families).toEqual(['ceramide']);
    expect(r[1].families).toEqual(['peptide']);
    expect(r[2].families).toEqual(['copper_peptide']);
    expect(r[3].families).toEqual([]); // regulador de pH, no AHA
  });
});
