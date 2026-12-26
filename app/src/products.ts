/**
 * Búsqueda de productos por código de barras.
 * Orden: catálogo del dispositivo -> catálogo de ejemplo -> Open Beauty Facts (solo web e app nativa;
 * en el artefacto de Claude no hay red externa). Datos de Open Beauty Facts con licencia ODbL.
 */
import { prettyCase } from '../../engine/src/pagetext';
import { analyzeInci } from '../../engine/src/families';
import { DEMO_PRODUCTS } from './catalog';
import { platform } from './platform';

export interface ProductRecord { ean: string; name?: string; brand?: string; inci?: string; sizeText?: string; paoMonths?: number; imageUrl?: string; storeUrl?: string; store?: string; source: 'propio' | 'openbeautyfacts' | 'ejemplo'; updatedAt: string }
export type LookupResult = { status: 'found'; product: ProductRecord; warnings: string[] } | { status: 'not_found'; ean: string; canOnline: boolean } | { status: 'error'; ean: string; reason: 'offline' | 'blocked' | 'server' };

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

const OBF = 'https://world.openbeautyfacts.org/api/v2/product/';
const FIELDS = ['code', 'product_name', 'product_name_es', 'brands', 'ingredients_text', 'ingredients_text_es', 'ingredients_text_en', 'quantity', 'periods_after_opening', 'image_front_small_url', 'image_front_url'].join(',');
export function parsePao(v: unknown): number | undefined { const m = String(v ?? '').match(/(\d{1,2})/); const n = m ? Number(m[1]) : NaN; return n > 0 && n <= 60 ? n : undefined; }
export function mapObf(ean: string, p: any): { product: ProductRecord; warnings: string[] } {
  const warnings: string[] = [];
  const raw: string = p?.ingredients_text_en || p?.ingredients_text || p?.ingredients_text_es || '';
  const inci = raw ? prettyCase(raw.replace(/^\s*(ingredients|ingredientes|ingrédients|inci)\s*:\s*/i, '').replace(/_/g, '').trim()) : undefined;
  if (!inci) warnings.push('Open Beauty Facts no tiene la lista de ingredientes. Léela de la etiqueta o pégala desde la tienda.');
  else if (analyzeInci(inci).length < 5) warnings.push('La lista de Open Beauty Facts parece incompleta. Compárala con el envase.');
  const img = [p?.image_front_url, p?.image_front_small_url].find((u) => typeof u === 'string' && u.startsWith('https://'));
  return { product: { ean, name: (p?.product_name_es || p?.product_name || '').trim() || undefined, brand: String(p?.brands ?? '').split(',')[0].trim() || undefined, inci, sizeText: String(p?.quantity ?? '').trim() || undefined, paoMonths: parsePao(p?.periods_after_opening), imageUrl: img, source: 'openbeautyfacts', updatedAt: new Date().toISOString() }, warnings };
}

export const canLookupOnline = () => platform() !== 'artifact';

export async function lookup(ean: string, opts: { signal?: AbortSignal } = {}): Promise<LookupResult> {
  const local = await getLocal(ean);
  if (local) return { status: 'found', product: local, warnings: [] };
  const demo = DEMO_PRODUCTS.find((d) => d.ean === ean);
  if (demo) return { status: 'found', product: { ...demo, source: 'ejemplo', updatedAt: new Date().toISOString() }, warnings: [] };
  if (!canLookupOnline()) return { status: 'not_found', ean, canOnline: false };
  if (navigator.onLine === false) return { status: 'error', ean, reason: 'offline' };
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 9000);
  opts.signal?.addEventListener('abort', () => ctl.abort());
  try {
    const r = await fetch(`${OBF}${encodeURIComponent(ean)}.json?fields=${FIELDS}`, { signal: ctl.signal });
    if (r.status === 404) return { status: 'not_found', ean, canOnline: true };
    if (!r.ok) return { status: 'error', ean, reason: 'server' };
    const j = await r.json();
    if (j?.status === 0 || !j?.product) return { status: 'not_found', ean, canOnline: true };
    return { status: 'found', ...mapObf(ean, j.product) };
  } catch { return { status: 'error', ean, reason: !navigator.onLine ? 'offline' : 'blocked' }; }
  finally { clearTimeout(timer); }
}
export const lookupErrorText: Record<'offline' | 'blocked' | 'server', string> = {
  offline: 'Sin conexión. Léelo de la etiqueta o pégalo desde la tienda; también puedes volver a escanearlo luego.',
  blocked: 'No he podido consultar Open Beauty Facts. Léelo de la etiqueta o pégalo desde la tienda.',
  server: 'Open Beauty Facts no responde ahora. Léelo de la etiqueta o pégalo desde la tienda.',
};
