/**
 * Lectura de listas INCI tal como aparecen en el envase.
 * Gestiona: separadores por comas, nombres alternativos entre paréntesis o con barra
 * ("Aqua (Water)", "Aqua/Water/Eau"), la sección "may contain / +/-" de colorantes,
 * puntos finales y espacios.
 */

const MAY_CONTAIN = /(\[\s*\+\/-|\+\/-|\bmay contain\b|\bpuede contener\b)/i;

export function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\*/g, '')
    .replace(/[.\s]+$/g, '')
    .replace(/^[.\s]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Devuelve los nombres alternativos de una entrada: "aqua (water)" -> ["aqua", "water"]. */
export function aliasesOf(entry: string): string[] {
  const out = new Set<string>();
  const paren = entry.match(/^(.*?)\s*\((.*)\)\s*$/);
  const base = paren ? paren[1] : entry;
  const inner = paren ? paren[2] : '';
  for (const part of [base, inner]) {
    if (!part) continue;
    for (const piece of part.split('/')) {
      const n = normalizeName(piece);
      if (n) out.add(n);
    }
  }
  return [...out];
}

export interface InciEntry {
  /** Nombre principal normalizado. */
  name: string;
  aliases: string[];
  index: number;
}

/** Divide por comas que no estén dentro de paréntesis. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    // "1,2-Hexanediol": coma entre dígitos sin espacio no separa ingredientes
    const numeric = ch === ',' && /\d/.test(chars[i - 1] ?? '') && /\d/.test(chars[i + 1] ?? '');
    if ((ch === ',' || ch === ';') && depth === 0 && !numeric) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

export function parseInci(raw: string): InciEntry[] {
  if (!raw || !raw.trim()) return [];
  let text = raw.replace(/^\s*(ingredients|ingredientes|inci)\s*:\s*/i, '');
  const mc = text.search(MAY_CONTAIN);
  if (mc >= 0) text = text.slice(0, mc);
  const entries: InciEntry[] = [];
  for (const piece of splitTopLevel(text)) {
    const aliases = aliasesOf(piece.trim());
    if (aliases.length === 0) continue;
    entries.push({ name: aliases[0], aliases, index: entries.length });
  }
  return entries;
}
