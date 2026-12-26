import { describe, expect, it } from 'vitest';
import { extractFromPageText, prettyCase, storeFromUrl } from '../src/pagetext';
import { analyzeInci } from '../src/families';

// Textos de ficha inventados que imitan el formato visible de cada tienda.
const DRUNI = `Hydra Sérum Calmante | 40ML
Marca Ejemplo
4,5 (120 opiniones)
Descripción
Sérum hidratante para piel deshidratada. Textura ligera que se absorbe rápido.
Modo de uso
Aplicar mañana y noche sobre el rostro limpio.
Ingredientes
AQUA/WATER/EAU, GLYCERIN, XYLITOL, SODIUM POLYACRYLATE, DIMETHICONE, NIACINAMIDE, PANTHENOL, SODIUM HYALURONATE, PHENOXYETHANOL, CI 77891.
Envío gratis a partir de 30 €`;

const SEPHORA = `Super Sérum Hidratante
50 ml
362,00 € / 100ml
Composiciones
Ingredientes
Aqua/Water/Eau, Butylene Glycol, Glycerin, Niacinamide, Ascorbyl Glucoside, Sodium Hyaluronate, Panthenol, Allantoin, Tocopherol, Parfum/Fragrance, Linalool, Limonene.
*Ingredientes de origen natural.
La lista de ingredientes puede cambiar; consulte el envase del producto.
Instrucciones de seguridad
Evitar el contacto con los ojos.`;

const YESSTYLE = `Dark Spot Correcting Glow Serum - 50ml
Description
A brightening serum.
Full Ingredients List: Water, Niacinamide, Butylene Glycol, Glycerin, Tranexamic Acid, Alpha-Arbutin, Panthenol, Adenosine, Sodium Hyaluronate, 1,2-Hexanediol.
How to use
Apply after toner.
PAO: 12M  EAN: 8809663000000`;

const PRIMOR_DESTACADOS = `Serum Pro Miracle
30 ml
Detalles
Con Niacinamida, Vitamina C y Ácido hialurónico.
Características
Ingrediente estrella: Ácido Hialurónico, Vitamina C, Niacinamida`;

const SIN_ETIQUETA = `Tónico exfoliante

Aqua, Glycolic Acid, Glycerin, Sodium Hydroxide, Panthenol, Aloe Barbadensis Leaf Juice, Sodium Benzoate

Usar por la noche. 12 meses después de abrir.`;

describe('extracción desde el texto de una ficha', () => {
  it('Druni: lista en mayúsculas tras «Ingredientes», tamaño en el título', () => {
    const r = extractFromPageText(DRUNI, 'https://www.druni.es/hydra-serum');
    expect(r.store).toBe('Druni');
    expect(r.inciSource).toBe('etiqueta');
    expect(r.inci!.startsWith('Aqua/Water/Eau, Glycerin, Xylitol')).toBe(true);
    expect(r.inci).toContain('CI 77891');
    expect(r.inci).not.toMatch(/Envío/);
    expect(r.sizeText).toBe('40 ml');
    expect(r.name).toBe('Hydra Sérum Calmante | 40ML');
    expect(analyzeInci(r.inci!).find((i) => i.name === 'niacinamide')).toBeTruthy();
  });

  it('Sephora: quita notas al pie y para en «Instrucciones de seguridad»', () => {
    const r = extractFromPageText(SEPHORA, 'https://www.sephora.es/p/x.html');
    expect(r.store).toBe('Sephora');
    expect(r.inci!.split(', ')).toHaveLength(12);
    expect(r.inci).not.toMatch(/origen natural|consulte|Evitar/i);
    expect(r.warnings).toEqual([]);
  });

  it('YesStyle: etiqueta en inglés, PAO y EAN', () => {
    const r = extractFromPageText(YESSTYLE, 'https://www.yesstyle.com/es/x/info.html/pid.1');
    expect(r.store).toBe('YesStyle');
    expect(r.inci!.startsWith('Water, Niacinamide')).toBe(true);
    expect(r.inci).toContain('1,2-Hexanediol');
    expect(r.paoMonths).toBe(12);
    expect(r.ean).toBe('8809663000000');
    expect(r.sizeText).toBe('50 ml');
  });

  it('Primor con solo ingredientes destacados: no inventa una lista', () => {
    const r = extractFromPageText(PRIMOR_DESTACADOS, 'https://www.primor.eu/es_es/x.html');
    expect(r.inci).toBeNull();
    expect(r.warnings[0]).toMatch(/No encuentro la lista/);
  });

  it('sin etiqueta: reconoce la lista por su forma y avisa', () => {
    const r = extractFromPageText(SIN_ETIQUETA);
    expect(r.inciSource).toBe('patron');
    expect(r.inci!.startsWith('Aqua, Glycolic Acid')).toBe(true);
    expect(r.paoMonths).toBe(12);
    expect(r.warnings.some((w) => /título/.test(w))).toBe(true);
  });

  it('pegar solo la lista también funciona', () => {
    const r = extractFromPageText('Aqua, Glycerin, Niacinamide, Zinc PCA, Phenoxyethanol');
    expect(r.inci).toBe('Aqua, Glycerin, Niacinamide, Zinc PCA, Phenoxyethanol');
  });

  it('formato de mayúsculas y tiendas desconocidas', () => {
    expect(prettyCase('AQUA, PEG-40 HYDROGENATED CASTOR OIL, CI 77891')).toBe('Aqua, PEG-40 Hydrogenated Castor Oil, CI 77891');
    expect(prettyCase('Aqua, Glycerin')).toBe('Aqua, Glycerin');
    expect(storeFromUrl('https://www.notino.es/x')).toBe('notino.es');
    expect(storeFromUrl('no es un enlace')).toBeNull();
  });
});
