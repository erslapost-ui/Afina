/**
 * Búsqueda de productos por código de barras.
 * Orden: guardados en el dispositivo -> ejemplos -> catálogo de afina skin (catalogo.json) ->
 * Open Beauty Facts -> Open Products Facts -> Open Food Facts. Sin coste: todo son archivos estáticos o APIs abiertas.
 * En el artefacto de Claude no hay red externa. Datos de las bases abiertas con licencia ODbL.
 */
import { prettyCase } from '../../engine/src/pagetext';
import { analyzeInci } from '../../engine/src/families';
import { DEMO_PRODUCTS } from './catalog';
import { platform } from './platform';

export type RecordSource = 'propio' | 'catalogo' | 'ejemplo' | 'openbeautyfacts' | 'openproductsfacts' | 'openfoodfacts';
export interface ProductRecord { ean: string; name?: string; brand?: string; inci?: string; sizeText?: string; paoMonths?: number; imageUrl?: string; storeUrl?: string; store?: string; source: RecordSource; sourceUrl?: string; checkedAt?: string; updatedAt: string }
export type LookupResult = { status: 'found'; product: ProductRecord; warnings: string[] } | { status: 'not_found'; ean: string; canOnline: boolean; tried: string[] } | { status: 'error'; ean: string; reason: 'offline' | 'blocked' | 'server' };

export function isValidEan(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = code.split('').map(Number); const check = d.pop()!;
  const sum = d.reverse().reduce((t, n, i) => t + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

const DB = 'skinapp.catalog';
const mem = new Map<string, ProductRecord>();
function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('products', { keyPath: 'ean' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
}
export async function getLocal(ean: string): Promise<ProductRecord | null> {
  if (mem.has(ean)) return mem.get(ean)!;
  try { const db = await openDb(); return await new Promise((res) => { const q = db.transaction('products').objectStore('products').get(ean); q.onsuccess = () => res((q.result as ProductRecord) ?? null); q.onerror = () => res(null); }); } catch { return null; }
}
export async function saveLocal(p: ProductRecord) {
  if (!isValidEan(p.ean)) return;
  mem.set(p.ean, p);
  try { const db = await openDb(); await new Promise<void>((res, rej) => { const t = db.transaction('products', 'readwrite'); t.objectStore('products').put(p); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); } catch { /* memoria */ }
}
export async function clearLocalCatalog() { mem.clear(); try { const db = await openDb(); db.transaction('products', 'readwrite').objectStore('products').clear(); } catch { /* nada */ } }

/** Bases abiertas del proyecto Open Food Facts: misma API, distinto tipo de producto. Licencia ODbL. */
export const OPEN_SOURCES = [
  { id: 'openbeautyfacts', label: 'Open Beauty Facts', base: 'https://world.openbeautyfacts.org' },
  { id: 'openproductsfacts', label: 'Open Products Facts', base: 'https://world.openproductsfacts.org' },
  { id: 'openfoodfacts', label: 'Open Food Facts', base: 'https://world.openfoodfacts.org' },
] as const;
export type OpenSourceId = (typeof OPEN_SOURCES)[number]['id'];
export const SOURCE_LABEL: Record<string, string> = { ...Object.fromEntries(OPEN_SOURCES.map((x) => [x.id, x.label])), catalogo: 'el catálogo de afina skin', propio: 'tus productos guardados', ejemplo: 'producto de ejemplo' };
const FIELDS = ['code', 'product_name', 'product_name_es', 'brands', 'ingredients_text', 'ingredients_text_es', 'ingredients_text_en', 'quantity', 'periods_after_opening', 'image_front_small_url', 'image_front_url'].join(',');
export function parsePao(v: unknown): number | undefined { const m = String(v ?? '').match(/(\d{1,2})/); const n = m ? Number(m[1]) : NaN; return n > 0 && n <= 60 ? n : undefined; }
export function mapObf(ean: string, p: any, source: OpenSourceId = 'openbeautyfacts'): { product: ProductRecord; warnings: string[] } {
  const warnings: string[] = [];
  const label = SOURCE_LABEL[source];
  const raw: string = p?.ingredients_text_en || p?.ingredients_text || p?.ingredients_text_es || '';
  const inci = raw ? prettyCase(raw.replace(/^\s*(ingredients|ingredientes|ingrédients|inci)\s*:\s*/i, '').replace(/_/g, '').trim()) : undefined;
  if (!inci) warnings.push(`${label} tiene el producto pero no su lista de ingredientes. Búscala en la web o léela del envase.`);
  else if (analyzeInci(inci).length < 5) warnings.push(`La lista de ${label} parece incompleta. Compárala con el envase.`);
  const img = [p?.image_front_url, p?.image_front_small_url].find((u) => typeof u === 'string' && u.startsWith('https://'));
  return { product: { ean, name: (p?.product_name_es || p?.product_name || '').trim() || undefined, brand: String(p?.brands ?? '').split(',')[0].trim() || undefined, inci, sizeText: String(p?.quantity ?? '').trim() || undefined, paoMonths: parsePao(p?.periods_after_opening), imageUrl: img, source, updatedAt: new Date().toISOString() }, warnings };
}

// ---------- catálogo de afina skin (archivo catalogo.json publicado junto a la app) ----------
let catalogP: Promise<Map<string, ProductRecord>> | null = null;
export function loadCatalog(): Promise<Map<string, ProductRecord>> {
  if (!catalogP) {
    catalogP = (async () => {
      const m = new Map<string, ProductRecord>();
      try {
        const r = await fetch(new URL('./catalogo.json', document.baseURI).href, { cache: 'no-cache' });
        if (r.ok) for (const p of ((await r.json())?.products ?? []) as any[]) if (p?.ean && isValidEan(String(p.ean))) m.set(String(p.ean), { ...p, ean: String(p.ean), source: 'catalogo' });
      } catch { catalogP = null; }
      return m;
    })();
  }
  return catalogP;
}

export const canLookupOnline = () => platform() !== 'artifact';
const variants = (ean: string) => [...new Set([ean, ean.length === 12 ? '0' + ean : '', ean.length === 13 && ean.startsWith('0') ? ean.slice(1) : ''].filter(Boolean))];

async function queryOpen(src: (typeof OPEN_SOURCES)[number], ean: string, signal: AbortSignal): Promise<'none' | 'error' | { product: ProductRecord; warnings: string[] }> {
  try {
    const r = await fetch(`${src.base}/api/v2/product/${encodeURIComponent(ean)}.json?fields=${FIELDS}`, { signal });
    if (r.status === 404) return 'none';
    if (!r.ok) return 'error';
    const j = await r.json();
    if (j?.status === 0 || !j?.product || !(j.product.product_name || j.product.product_name_es || j.product.ingredients_text)) return 'none';
    return mapObf(ean, j.product, src.id);
  } catch { return 'error'; }
}

/** Orden: guardados en el dispositivo → ejemplos → catálogo de afina skin → bases abiertas (la primera con ingredientes gana). */
export async function lookup(ean: string, opts: { signal?: AbortSignal } = {}): Promise<LookupResult> {
  for (const e of variants(ean)) { const local = await getLocal(e); if (local) return { status: 'found', product: { ...local, ean }, warnings: [] }; }
  const demo = DEMO_PRODUCTS.find((d) => d.ean === ean);
  if (demo) return { status: 'found', product: { ...demo, source: 'ejemplo', updatedAt: new Date().toISOString() }, warnings: [] };
  if (!canLookupOnline()) return { status: 'not_found', ean, canOnline: false, tried: [] };
  if (navigator.onLine === false) return { status: 'error', ean, reason: 'offline' };
  const cat = await loadCatalog();
  for (const e of variants(ean)) { const c = cat.get(e); if (c) return { status: 'found', product: { ...c, ean }, warnings: [] }; }
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 12000);
  opts.signal?.addEventListener('abort', () => ctl.abort());
  try {
    let partial: { product: ProductRecord; warnings: string[] } | null = null;
    let errors = 0;
    const tried: string[] = [];
    for (const src of OPEN_SOURCES) {
      tried.push(src.label);
      for (const e of variants(ean)) {
        const r = await queryOpen(src, e, ctl.signal);
        if (r === 'error') { errors++; break; }
        if (r === 'none') continue;
        const res = { ...r, product: { ...r.product, ean } };
        if (res.product.inci) return { status: 'found', ...res };
        partial ??= res;
        break;
      }
    }
    if (partial) return { status: 'found', ...partial };
    if (errors === OPEN_SOURCES.length) return { status: 'error', ean, reason: !navigator.onLine ? 'offline' : 'blocked' };
    return { status: 'not_found', ean, canOnline: true, tried };
  } finally { clearTimeout(timer); }
}

/** Búsqueda en la web para completar un producto a mano (sin coste, la hace la usuaria). */
export const webSearchUrl = (ean: string, name?: string) => `https://www.google.com/search?q=${encodeURIComponent(`${ean} ${name ?? ''} ingredients INCI`.replace(/\s+/g, ' ').trim())}`;
export const lookupErrorText: Record<'offline' | 'blocked' | 'server', string> = {
  offline: 'Sin conexión. Léelo de la etiqueta o pégalo desde la tienda; también puedes volver a escanearlo luego.',
  blocked: 'Hay conexión, pero las bases de productos no han respondido. Vuelve a intentarlo en un momento o complétalo a mano.',
  server: 'Las bases de productos no responden ahora. Vuelve a intentarlo en un momento o complétalo a mano.',
};
