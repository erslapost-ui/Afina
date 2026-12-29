/**
 * Imagen de cada producto, sin que la persona tenga que añadirla:
 *  1. su propia foto (hecha al escanear o subida), guardada en el dispositivo;
 *  2. la foto de Open Beauty Facts (solo donde hay red: web y app nativa);
 *  3. siempre, un envase dibujado: forma según el tipo (cuentagotas, tubo, tarro…) y color según el activo principal.
 */
import { useEffect, useState } from 'preact/hooks';
import { itemCategory, itemPack } from './category';
import { getPhoto } from './photos';
import { platform } from './platform';
import { activesOf } from './scoring';
import type { InventoryItem, Pack } from './store';

/** [fondo, envase, tinta] por tono, con la paleta del paquete de diseño. */
const TONES: Record<string, [string, string, string]> = {
  lav: ['#EEE7FF', '#C9B8FF', '#3D2A6B'], ter: ['#FFE8D6', '#FFB98A', '#6E300C'], sag: ['#DDF5EA', '#9FDDC3', '#1C5440'],
  deep: ['#FFE3EC', '#FF9DBC', '#7A2341'], sun: ['#FFF1CC', '#FFD36B', '#634300'], neu: ['#F6ECF2', '#E4D3DF', '#45284D'],
};
const FAMILY_TONE: [string, string][] = [
  ['retinoid', 'lav'], ['bakuchiol', 'lav'], ['copper_peptide', 'lav'], ['peptide', 'lav'], ['uv_filter', 'sun'],
  ['vitamin_c_laa', 'ter'], ['vitamin_c_derivative', 'ter'], ['brightening', 'ter'], ['aha', 'deep'], ['bha', 'deep'], ['pha', 'deep'],
  ['azelaic_acid', 'deep'], ['benzoyl_peroxide', 'deep'], ['niacinamide', 'sag'], ['ceramide', 'sag'], ['soothing', 'sag'], ['humectant', 'sag'],
];
export function toneOf(inci: string): string { const f = new Set(activesOf(inci)); return FAMILY_TONE.find(([x]) => f.has(x))?.[1] ?? 'neu'; }
const initials = (it: Pick<InventoryItem, 'brand' | 'name'>) => {
  const src = it.brand && it.brand !== 'Ejemplo' ? it.brand : it.name;
  const stop = new Set(['de', 'del', 'la', 'el', 'con', 'y', 'spf', 'fluido', 'crema', 'sérum', 'serum', 'gel', 'tónico']);
  const words = String(src || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().split(/\s+/).filter((x) => /[A-Za-z0-9]/.test(x));
  const sig = words.filter((x) => !stop.has(x.toLowerCase()) && !/^\d/.test(x));
  const w = src === it.name && sig.length ? [words[0], sig.find((x) => x !== words[0]) ?? ''].filter(Boolean) : words;
  return w.length ? (w.length > 1 && src === it.name ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase() : '';
};

/** Envase dibujado en un lienzo de 64. `y` = altura de la etiqueta. */
function shape(p: Pack, f: string, ink: string) {
  const s = { fill: f, stroke: ink, 'stroke-width': 1.6, 'stroke-linejoin': 'round' } as const;
  const hl = { fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.55 } as const;
  switch (p) {
    case 'cuentagotas': return { y: 44, el: [<path d="M28 6c0-2.5 8-2.5 8 0v9h-8z" {...s} fill={ink} opacity=".85" />, <rect x="24.5" y="15" width="15" height="5" rx="1.6" {...s} />, <path d="M21 28a7 7 0 0 1 7-8h8a7 7 0 0 1 7 8v22a7 7 0 0 1-7 7h-8a7 7 0 0 1-7-7z" {...s} />, <path d="M25.5 29v16" {...hl} />] };
    case 'dosificador': return { y: 44, el: [<path d="M29 9h8v6h-8z" {...s} />, <path d="M37 11h8" stroke={ink} stroke-width="1.6" stroke-linecap="round" />, <rect x="26" y="15" width="12" height="5" rx="1.4" {...s} />, <rect x="20" y="20" width="24" height="37" rx="7" {...s} />, <path d="M24.5 26v22" {...hl} />] };
    case 'tubo': return { y: 32, el: [<path d="M21 7h22l-2.5 38a4 4 0 0 1-4 3.7h-9a4 4 0 0 1-4-3.7z" {...s} />, <rect x="25" y="48.5" width="14" height="9" rx="2" {...s} fill={ink} opacity=".85" />, <path d="M25 10h14" stroke={ink} stroke-width="1.2" opacity=".5" />, <path d="M25.5 15l1.2 24" {...hl} />] };
    case 'tarro': return { y: 45, el: [<rect x="13" y="24" width="38" height="10" rx="3.5" {...s} fill={ink} opacity=".85" />, <path d="M15 34h34v14a8 8 0 0 1-8 8H23a8 8 0 0 1-8-8z" {...s} />, <path d="M19 38v10" {...hl} />] };
    case 'frasco': return { y: 44, el: [<rect x="26" y="7" width="12" height="9" rx="2" {...s} fill={ink} opacity=".85" />, <path d="M27 16h10v4l5 5v27a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5V25l5-5z" {...s} />, <path d="M26 28v20" {...hl} />] };
    case 'spray': return { y: 44, el: [<path d="M27 6h8l4 3v5h-12z" {...s} fill={ink} opacity=".85" />, <path d="M39 9h4" stroke={ink} stroke-width="1.6" stroke-linecap="round" />, <rect x="23" y="14" width="18" height="43" rx="6" {...s} />, <path d="M27 20v26" {...hl} />] };
    case 'stick': return { y: 42, el: [<path d="M25 8a7 7 0 0 1 14 0v8H25z" {...s} />, <rect x="23" y="16" width="18" height="41" rx="4" {...s} fill={ink} opacity=".85" />, <rect x="23" y="30" width="18" height="18" {...s} />] };
  }
}

export function PackArt({ item, size = 56 }: { item: Pick<InventoryItem, 'name' | 'inci' | 'brand' | 'category' | 'pack'>; size?: number }) {
  const [bg, f, ink] = TONES[toneOf(item.inci)];
  const { y, el } = shape(itemPack(item), f, ink);
  const ini = initials(item);
  const spf = itemCategory(item) === 'proteccion';
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" class="packart">
      <rect width="64" height="64" fill={bg} />
      <ellipse cx="32" cy="58.5" rx="15" ry="2.2" fill={ink} opacity=".1" />
      {el}
      {ini && !spf && <text x="32" y={y} text-anchor="middle" font-size={ini.length > 1 ? 9 : 11} font-weight="700" fill={ink} font-family="system-ui, -apple-system, sans-serif" letter-spacing=".5">{ini}</text>}
      {spf && <text x="32" y={y} text-anchor="middle" font-size="9" font-weight="800" fill={ink} font-family="system-ui, sans-serif">SPF</text>}
    </svg>
  );
}

const memo = new Map<string, string>();
/** Foto propia (async desde IndexedDB). */
export function usePhoto(id?: string) {
  const [url, setUrl] = useState<string | null>(id ? memo.get(id) ?? null : null);
  useEffect(() => {
    if (!id) return setUrl(null);
    if (memo.has(id)) return setUrl(memo.get(id)!);
    let alive = true;
    getPhoto(id).then((p) => { if (p && alive) { memo.set(id, p.dataUrl); setUrl(p.dataUrl); } });
    return () => { alive = false; };
  }, [id]);
  return url;
}

export function ProductImage({ item, size = 56, round = 14 }: { item: InventoryItem; size?: number; round?: number }) {
  const own = usePhoto(item.photoId);
  const [bad, setBad] = useState(false);
  const remote = !own && !bad && platform() !== 'artifact' && item.imageUrl?.startsWith('https://') ? item.imageUrl : null;
  return (
    <span class="pimg" style={{ width: size + 'px', height: size + 'px', borderRadius: round + 'px' }} aria-hidden="true">
      <PackArt item={item} size={size} />
      {own && <img src={own} alt="" class="pimg__photo" />}
      {remote && <img src={remote} alt="" class="pimg__photo pimg__photo--obf" loading="lazy" referrerpolicy="no-referrer" onError={() => setBad(true)} />}
    </span>
  );
}
