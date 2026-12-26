/**
 * Respuesta háptica con un vocabulario fijo:
 * light = elegir u ojear · medium = marcar un paso · success = completar rutina o logro · warning = interacción nueva.
 * App nativa: @capacitor/haptics. Web: vibración donde exista (Android).
 */
import { platform } from './platform';
export type Haptic = 'light' | 'medium' | 'success' | 'warning';
const WEB: Record<Haptic, number | number[]> = { light: 8, medium: 18, success: [12, 60, 24], warning: [30, 50, 30] };
export async function haptic(kind: Haptic = 'light') {
  try {
    if (platform() === 'native') {
      const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
      if (kind === 'success') return void (await Haptics.notification({ type: NotificationType.Success }));
      if (kind === 'warning') return void (await Haptics.notification({ type: NotificationType.Warning }));
      return void (await Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light }));
    }
    navigator.vibrate?.(WEB[kind]);
  } catch { /* sin háptica */ }
}
