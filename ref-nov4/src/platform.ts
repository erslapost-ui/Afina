/**
 * Detección de plataforma. El mismo código corre en tres sitios:
 * - 'native': dentro de la app iOS/Android (Capacitor).
 * - 'web': web instalable (GitHub Pages u otro HTTPS).
 * - 'artifact': prototipo publicado en Claude (sin cámara ni red externa).
 */
export type Platform = 'native' | 'web' | 'artifact';

export function platform(): Platform {
  const cap = (window as any).Capacitor;
  if (cap?.isNativePlatform?.()) return 'native';
  if ((window as any).claude?.use) return 'artifact';
  return 'web';
}

export const nativeOS = (): 'ios' | 'android' | null => {
  const p = (window as any).Capacitor?.getPlatform?.();
  return p === 'ios' || p === 'android' ? p : null;
};

/** Pide al navegador que no borre los datos (WebKit lo concede por heurística). */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export function registerServiceWorker() {
  if (platform() !== 'web' || !('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* sin modo sin conexión */
  });
}
