/**
 * Recibir contenido compartido desde la app o web de una tienda.
 * - Android (web instalable): Web Share Target -> ?share=1&title=&text=&url=
 * - App nativa iOS/Android: @capgo/capacitor-share-target (iOS requiere Share Extension).
 */
import { platform } from './platform';
import type { InventoryDraft } from './views';
import { storeFromUrl } from '../../engine/src/pagetext';

const URL_RE = /https?:\/\/[^\s<>"']+/i;

export function draftFromShared(parts: { title?: string; text?: string; url?: string }): InventoryDraft | null {
  const text = [parts.title, parts.text].filter(Boolean).join('\n').trim();
  const url = parts.url || text.match(URL_RE)?.[0];
  if (!text && !url) return null;
  const pageText = url ? text.replace(url, '').trim() : text;
  return { storeUrl: url, store: storeFromUrl(url) ?? undefined, pageText: pageText || undefined };
}

/** Lee ?share=1 de la URL (Web Share Target) y limpia la dirección. */
export function takeWebShare(): InventoryDraft | null {
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('share') !== '1') return null;
    const d = draftFromShared({ title: q.get('title') ?? undefined, text: q.get('text') ?? undefined, url: q.get('url') ?? undefined });
    history.replaceState(null, '', location.pathname + '#inventario');
    return d;
  } catch {
    return null;
  }
}

/** Escucha contenido compartido en la app nativa. Devuelve una función para dejar de escuchar. */
export async function listenNativeShare(onDraft: (d: InventoryDraft) => void): Promise<() => void> {
  if (platform() !== 'native') return () => {};
  try {
    const { CapacitorShareTarget } = (await import('@capgo/capacitor-share-target')) as any;
    const h = await CapacitorShareTarget.addListener('shareReceived', (ev: any) => {
      const texts: string[] = Array.isArray(ev?.texts) ? ev.texts : [];
      const d = draftFromShared({ title: ev?.title, text: texts.join('\n') });
      if (d) onDraft(d);
    });
    return () => h.remove();
  } catch {
    return () => {};
  }
}
