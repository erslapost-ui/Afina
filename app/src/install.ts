/** Instalar la web en el móvil: Android/Chrome ofrece el aviso del sistema; iPhone necesita «Añadir a pantalla de inicio». */
import { platform } from './platform';

let deferred: any = null;
const subs = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; subs.forEach((f) => f()); });
  window.addEventListener('appinstalled', () => { deferred = null; subs.forEach((f) => f()); });
}
export const onInstallChange = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export type InstallMode = 'prompt' | 'ios' | 'manual' | 'installed' | 'none';
export function installMode(): InstallMode {
  if (platform() !== 'web') return 'none';
  if (isInstalled()) return 'installed';
  if (deferred) return 'prompt';
  return isIOS() ? 'ios' : 'manual';
}
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  deferred.prompt();
  const r = await deferred.userChoice.catch(() => null);
  deferred = null; subs.forEach((f) => f());
  return r?.outcome === 'accepted';
}
