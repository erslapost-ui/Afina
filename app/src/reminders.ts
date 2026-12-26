/**
 * Avisos. App nativa: notificaciones locales (@capacitor/local-notifications), sin servidor;
 * iOS admite 64 pendientes por app y aquí se usan como mucho 6 al día para el sol y 2 para la rutina.
 * Web y artefacto: el aviso aparece dentro de la app mientras está abierta.
 */
import { platform } from './platform';
const SUN_ID = 7100, ROUTINE_ID = 7200;
const LN = () => import('@capacitor/local-notifications').then((m) => m.LocalNotifications);
export const canSystemNotify = () => platform() === 'native';
export async function askNotify(): Promise<boolean> {
  if (!canSystemNotify()) return false;
  try { return (await (await LN()).requestPermissions()).display === 'granted'; } catch { return false; }
}
export async function scheduleSunReminders(times: Date[]) {
  if (!canSystemNotify()) return;
  try {
    const L = await LN();
    await L.cancel({ notifications: Array.from({ length: 6 }, (_, i) => ({ id: SUN_ID + i })) });
    const now = Date.now();
    const notifications = times.filter((t) => t.getTime() > now).slice(0, 6).map((at, i) => ({ id: SUN_ID + i, title: 'Toca reaplicar el protector', body: 'Han pasado dos horas. Si sigues al aire libre, renuévalo y Fina se pone su escudo.', schedule: { at, allowWhileIdle: true } }));
    if (notifications.length) await L.schedule({ notifications });
  } catch { /* sin avisos */ }
}
export async function cancelSunReminders() { if (!canSystemNotify()) return; try { await (await LN()).cancel({ notifications: Array.from({ length: 6 }, (_, i) => ({ id: SUN_ID + i })) }); } catch { /* nada */ } }
export async function scheduleRoutineReminders(am?: string, pm?: string) {
  if (!canSystemNotify()) return;
  try {
    const L = await LN();
    await L.cancel({ notifications: [{ id: ROUTINE_ID }, { id: ROUTINE_ID + 1 }] });
    const n = [] as any[];
    const at = (hhmm: string) => { const [hour, minute] = hhmm.split(':').map(Number); return { on: { hour, minute }, allowWhileIdle: true }; };
    if (am) n.push({ id: ROUTINE_ID, title: 'Tu rutina de mañana', body: 'Un par de minutos y el día queda afinado.', schedule: at(am) });
    if (pm) n.push({ id: ROUTINE_ID + 1, title: 'Tu rutina de noche', body: 'Fina te espera para cerrar el día.', schedule: at(pm) });
    if (n.length) await L.schedule({ notifications: n });
  } catch { /* nada */ }
}
