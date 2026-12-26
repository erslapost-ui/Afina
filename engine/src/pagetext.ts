/**
 * Extrae datos de producto del texto copiado de una ficha de tienda
 * (Druni, Sephora, Primor, YesStyle u otra). No descarga nada: trabaja con
 * el texto que la usuaria pega. Determinista e instantáneo.
 */

export interface PageExtract {
  inci: string | null;
  name: string | null;
  sizeText: string | null;
  paoMonths: number | null;
  ean: string | null;
  store: string | null;
  /** Cómo se encontró la lista: 'etiqueta' (tras "Ingredientes:") o 'patron' (sin etiqueta). */
  inciSource: 'etiqueta' | 'patron' | null;
  warnings: string[];
}

const STORES: [RegExp, string][] = [
  [/druni\./i, 'Druni'],
  [/sephora\./i, 'Sephora'],
  [/primor\./i, 'Primor'],
  [/yesstyle\./i, 'YesStyle'],
];

export function storeFromUrl(url?: string | null): string | null {
  if (!url) return null;
  for (const [re, name] of STORES) if (re.test(url)) return name;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

const LABEL = /(?:^|\n|\s)(ingredientes|ingredients|ingrédients|ingredienti|inhaltsstoffe|inci|composici[oó]n|composition|lista de ingredientes|full ingredients(?: list)?)\s*(?:\(inci\))?\s*[:：]?\s*(?:\n|$|(?=[A-Z0-9]))/gi;

/** Encabezados que cierran la sección de ingredientes. */
const STOP = /\n\s*(modo de (?:uso|empleo)|c[oó]mo (?:usar|aplicar|se usa)|how to use|directions|instrucciones|precauciones|advertencias?|caution|warnings?|beneficios|benefits|descripci[oó]n|description|detalles|details|caracter[ií]sticas|rese[ñn]as|reviews|opiniones|env[ií]o|shipping|composiciones|instrucciones de seguridad|valoraciones|preguntas)\b/i;

/** Notas al pie habituales que no son ingredientes. */
const FOOTNOTES = [
  /\*+\s*(ingredientes?|ingredients?)[^,]*(ecol[oó]gic|org[aá]nic|natural|biol[oó]gic|organic|certified)[^\n]*/gi,
  /(la lista de ingredientes|ingredient lists?|the list of ingredients)[^\n]*(cambi|change|subject|actualiz|update)[^\n]*/gi,
  /(consulte|please refer|refer to)[^\n]*(envase|packaging|package)[^\n]*/gi,
  /\b\d{1,3}(?:[.,]\d+)?\s*%\s*(?:of the total ingredients|del total de ingredientes)[^\n]*/gi,
];

function cleanList(raw: string): string {
  let t = raw;
  for (const re of FOOTNOTES) t = t.replace(re, ' ');
  t = t
    .replace(/\r/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/(?<!\d)\s*,\s*|\s*,\s*(?!\d)|\s+,\s*|,\s+/g, ', ')
    .replace(/\s*[.;]\s*$/, '')
    .trim();
  // Cortar si tras la lista arranca una frase larga sin comas
  const parts = t.split(', ');
  const out: string[] = [];
  for (const p of parts) {
    if (p.split(' ').length > 9 && out.length >= 3) {
      // último elemento con texto pegado: quedarse con lo anterior al primer punto
      const head = p.split(/\.\s/)[0];
      if (head.split(' ').length <= 9) out.push(head);
      break;
    }
    out.push(p);
  }
  return out.join(', ').replace(/\.$/, '').trim();
}

/** Pasa listas EN MAYÚSCULAS a mayúscula inicial, respetando CI 77891 y abreviaturas cortas. */
export function prettyCase(list: string): string {
  const letters = list.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const upper = letters.replace(/[^A-ZÀ-Þ]/g, '').length;
  if (!letters.length || upper / letters.length < 0.8) return list;
  return list
    .toLowerCase()
    .replace(/(^|[\s,(/\-])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\bCi (\d)/g, 'CI $1')
    .replace(/\b(Peg|Ppg|Pca|Edta|Bht|Bha|Aha|Spf|Dna|Hdi|Tea|Mea|Dea)\b/g, (m) => m.toUpperCase());
}

function looksLikeList(t: string): boolean {
  const items = t.split(',').map((x) => x.trim()).filter(Boolean);
  if (items.length < 4) return false;
  const short = items.filter((x) => x.split(/\s+/).length <= 6).length;
  return short / items.length >= 0.8;
}

function findLabelled(text: string): string | null {
  const candidates: string[] = [];
  for (const m of text.matchAll(LABEL)) {
    const start = (m.index ?? 0) + m[0].length;
    let chunk = text.slice(start, start + 6000);
    const stop = chunk.search(STOP);
    if (stop > 0) chunk = chunk.slice(0, stop);
    // la lista termina en la primera línea en blanco seguida de texto sin comas
    const blocks = chunk.split(/\n\s*\n/);
    let acc = '';
    for (const b of blocks) {
      if (!acc) acc = b;
      else if ((b.match(/,/g) ?? []).length >= 2 && !/[.!?]\s+[A-ZÁÉÍÓÚ]/.test(b)) acc += ', ' + b;
      else break;
    }
    const cleaned = cleanList(acc);
    if (looksLikeList(cleaned)) candidates.push(cleaned);
  }
  // si hay varias (p. ej. "ingredientes clave" y la lista completa), la más larga
  return candidates.sort((a, b) => b.split(',').length - a.split(',').length)[0] ?? null;
}

function findUnlabelled(text: string): string | null {
  const blocks = text.split(/\n\s*\n|\n(?=[A-ZÁÉÍÓÚ][a-záéíóú]+[:：])/);
  let best: string | null = null;
  for (const b of blocks) {
    const c = cleanList(b);
    if (!looksLikeList(c)) continue;
    if (!/\b(aqua|water|eau|agua|glycerin|alcohol)\b/i.test(c)) continue;
    if (!best || c.split(',').length > best.split(',').length) best = c;
  }
  return best;
}

export function extractFromPageText(text: string, url?: string | null): PageExtract {
  const t = (text ?? '').replace(/ /g, ' ').replace(/\t/g, ' ');
  const warnings: string[] = [];

  let inci = findLabelled(t);
  let inciSource: PageExtract['inciSource'] = inci ? 'etiqueta' : null;
  if (!inci) {
    inci = findUnlabelled(t);
    if (inci) inciSource = 'patron';
  }
  if (inci) inci = prettyCase(inci);
  else warnings.push('No encuentro la lista de ingredientes. En la ficha, abre la pestaña «Ingredientes» antes de copiar, o pega solo la lista.');
  if (inciSource === 'patron') warnings.push('La lista no venía con el título «Ingredientes»; comprueba que es la completa.');
  if (inci && inci.split(',').length < 8) warnings.push('La lista es muy corta; puede que la ficha muestre solo los ingredientes destacados.');

  const size = t.match(/\b(\d{1,4}(?:[.,]\d{1,2})?)\s?(ml|mL|ML|g|gr|G|oz|fl\.? ?oz)\b/);
  const pao =
    t.match(/\bPAO\b[^\d]{0,12}(\d{1,2})\s*M\b/i) ??
    t.match(/(\d{1,2})\s*(?:meses|months)\s*(?:despu[eé]s de (?:abrir|la apertura)|tras (?:abrir|la apertura)|after opening)/i) ??
    t.match(/(?:despu[eé]s de abrir|tras la apertura|after opening)[^\d]{0,20}(\d{1,2})\s*(?:meses|months|M)\b/i);
  const ean = t.match(/\b(?:EAN|GTIN|c[oó]digo de barras|barcode|c[oó]digo)\b[^\d]{0,15}(\d{13}|\d{8})\b/i);

  const firstLine = t
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length >= 3 && l.length <= 90 && !LABEL.test('\n' + l + '\n') && !/[,]{2,}/.test(l) && (l.match(/,/g) ?? []).length < 2);
  LABEL.lastIndex = 0;

  const paoN = pao ? Number(pao[1]) : NaN;
  return {
    inci,
    name: firstLine ?? null,
    sizeText: size ? `${size[1].replace('.', ',')} ${size[2].toLowerCase().replace('gr', 'g')}` : null,
    paoMonths: Number.isFinite(paoN) && paoN > 0 && paoN <= 60 ? paoN : null,
    ean: ean ? ean[1] : null,
    store: storeFromUrl(url),
    inciSource,
    warnings,
  };
}
