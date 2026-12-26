/**
 * Búsqueda de productos por código de barras.
 * Orden: catálogo propio del dispositivo -> Open Beauty Facts.
 * Open Beauty Facts: datos con licencia ODbL; atribución en Perfil.
 */
import { prettyCase } from '../../engine/src/pagetext';
import { analyzeInci } from '../../engine/src/families';

export interface ProductRecord {
  ean: string;
  name?: string;
  brand?: string;
  inci?: string;
  sizeText?: string;
  paoMonths?: number;
  imageUrl?: string;
  storeUrl?: string;
  store?: string;
  source: 'propio' | 'openbeautyfacts';
  updatedAt: string;
}

export type LookupResult =
  | { status: 'found'; product: ProductRecord; warnings: string[] }
  | { status: 'not_found'; ean: string }
  | { status: 'error'; ean: string; reason: 'offline' | 'blocked' | 'server' };

// ---------- validación EAN ----------

export function isValidEan(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((t, d, i) => t + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

// ---------- catálogo propio (IndexedDB) ----------

const DB = 'skinapp.catalog';
const mem = new Map<string, ProductRecord>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('products', { keyPath: 'ean' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) {
      rej(e);
    }
  });
}

export async function getLocal(ean: string): Promise<ProductRecord | null> {
  try {
    const db = await openDb();
    return await new Promise((res) => {
      const q = db.transaction('products').objectStore('products').get(ean);
      q.onsuccess = () => res((q.result as ProductRecord) ?? null);
      q.onerror = () => res(null);
    });
  } catch {
    return mem.get(ean) ?? null;
  }
}

export async function saveLocal(p: ProductRecord): Promise<void> {
  if (!isValidEan(p.ean)) return;
  try {
    const db = await openDb();
    await new Promise<void>((res, rej) => {
      const t = db.transaction('products', 'readwrite');
      t.objectStore('products').put(p);
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
    });
  } catch {
    mem.set(p.ean, p);
  }
}

export async function clearLocalCatalog() {
  try {
    const db = await openDb();
    db.transaction('products', 'readwrite').objectStore('products').clear();
  } catch {
    mem.clear();
  }
}

// ---------- Open Beauty Facts ----------

const OBF = 'https://world.openbeautyfacts.org/api/v2/product/';
const FIELDS = [
  'code', 'product_name', 'product_name_es', 'brands', 'ingredients_text', 'ingredients_text_es', 'ingredients_text_en',
  'quantity', 'periods_after_opening', 'image_front_small_url',
].join(',');

/** "12 months" / "12 mois" / "12M" -> 12 */
export function parsePao(v: unknown): number | undefined {
  const m = String(v ?? '').match(/(\d{1,2})/);
  const n = m ? Number(m[1]) : NaN;
  return n > 0 && n <= 60 ? n : undefined;
}

export function mapObf(ean: string, p: any): { product: ProductRecord; warnings: string[] } {
  const warnings: string[] = [];
  const rawInci: string = p?.ingredients_text_en || p?.ingredients_text || p?.ingredients_text_es || '';
  const inci = rawInci ? prettyCase(rawInci.replace(/^\s*(ingredients|ingredientes|ingrédients|inci)\s*:\s*/i, '').replace(/_/g, '').trim()) : undefined;
  if (!inci) warnings.push('Open Beauty Facts no tiene la lista de ingredientes de este producto. Añádela desde la ficha de la tienda.');
  else if (analyzeInci(inci).length < 5) warnings.push('La lista de ingredientes de Open Beauty Facts parece incompleta. Compárala con el envase.');
  const image: string | undefined = typeof p?.image_front_small_url === 'string' && p.image_front_small_url.startsWith('https://') ? p.image_front_small_url : undefined;
  return {
    product: {
      ean,
      name: (p?.product_name_es || p?.product_name || '').trim() || undefined,
      brand: String(p?.brands ?? '').split(',')[0].trim() || undefined,
      inci,
      sizeText: String(p?.quantity ?? '').trim() || undefined,
      paoMonths: parsePao(p?.periods_after_opening),
      imageUrl: image,
      source: 'openbeautyfacts',
      updatedAt: new Date().toISOString(),
    },
    warnings,
  };
}

export async function lookup(ean: string, opts: { signal?: AbortSignal } = {}): Promise<LookupResult> {
  const local = await getLocal(ean);
  if (local) return { status: 'found', product: local, warnings: [] };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'error', ean, reason: 'offline' };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  opts.signal?.addEventListener('abort', () => ctl.abort());
  try {
    const r = await fetch(`${OBF}${encodeURIComponent(ean)}.json?fields=${FIELDS}`, { signal: ctl.signal });
    if (r.status === 404) return { status: 'not_found', ean };
    if (!r.ok) return { status: 'error', ean, reason: 'server' };
    const j = await r.json();
    if (j?.status === 0 || !j?.product) return { status: 'not_found', ean };
    const { product, warnings } = mapObf(ean, j.product);
    return { status: 'found', product, warnings };
  } catch {
    return { status: 'error', ean, reason: navigator.onLine === false ? 'offline' : 'blocked' };
  } finally {
    clearTimeout(timer);
  }
}

export const lookupErrorText: Record<'offline' | 'blocked' | 'server', string> = {
  offline: 'Sin conexión. Cuando vuelvas a tener red, escanéalo otra vez o rellénalo desde la ficha.',
  blocked: 'No he podido consultar Open Beauty Facts desde aquí. Rellena el producto desde la ficha de la tienda.',
  server: 'Open Beauty Facts no responde ahora mismo. Inténtalo más tarde o rellénalo desde la ficha.',
};
