import familiesData from '../data/families.json';
import { parseInci } from './inci';
import type { ParsedIngredient } from './types';

interface FamilyDef {
  label: string;
  names?: string[];
  patterns?: string[];
  exfoliant?: boolean;
}

const FAMILIES = familiesData.families as Record<string, FamilyDef>;

const compiled = Object.entries(FAMILIES).map(([code, def]) => ({
  code,
  names: new Set(def.names ?? []),
  patterns: (def.patterns ?? []).map((p) => new RegExp(p)),
}));

export const FAMILIES_VERSION: number = familiesData.version;

export function familyLabel(code: string): string {
  return FAMILIES[code]?.label ?? code;
}

export function isExfoliantFamily(code: string): boolean {
  return FAMILIES[code]?.exfoliant === true;
}

export function familyCodes(): string[] {
  return Object.keys(FAMILIES);
}

export function familiesOf(aliases: string[]): string[] {
  const found: string[] = [];
  for (const fam of compiled) {
    const hit = aliases.some((a) => fam.names.has(a) || fam.patterns.some((re) => re.test(a)));
    if (hit) found.push(fam.code);
  }
  return found;
}

export function analyzeInci(raw: string): ParsedIngredient[] {
  return parseInci(raw).map((e) => ({
    name: e.name,
    aliases: e.aliases,
    index: e.index,
    families: familiesOf(e.aliases),
  }));
}

/** familia -> ingredientes del producto que la aportan */
export function familyMap(ings: ParsedIngredient[]): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const ing of ings) {
    for (const f of ing.families) (map[f] ??= []).push(ing.name);
  }
  return map;
}
