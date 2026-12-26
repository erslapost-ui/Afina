/**
 * Modo sol: avisos de reaplicación y recompensas.
 * Base: AEMPS (reaplicar cada 2 h y tras sudar, bañarse o secarse) y OMS (protegerse desde UV 3;
 * sombra y ropa primero; el protector no alarga el tiempo al sol).
 * Para no premiar lo que no conviene: reaplicar antes de 90 min no suma (salvo tras baño o sudor)
 * y el número de reaplicaciones premiables lo fija la hora de fin elegida, no el tiempo al sol.
 */
import { todayISO, type AppState, type SunDay } from './store';

export const REAPPLY_MIN = 120;
export const MIN_GAP_MIN = 90;
const MS = 60_000;
const atTime = (iso: string, hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); const d = new Date(iso + 'T00:00:00'); d.setHours(h, m, 0, 0); return d; };

export const sunToday = (s: AppState, now = new Date()): SunDay | undefined => s.sun?.[todayISO(now)];
export function activateSun(s: AppState, until: string, now = new Date(), appliedNow = false): AppState {
  const iso = todayISO(now), prev = s.sun?.[iso];
  const day: SunDay = { until, apps: prev?.apps ?? [], wet: prev?.wet ?? [] };
  if (appliedNow && !day.apps.length) day.apps = [{ at: now.toISOString(), rewarded: false }];
  return { ...s, sun: { ...(s.sun ?? {}), [iso]: day }, settings: { ...s.settings, sunUntil: until } };
}
export function deactivateSun(s: AppState, now = new Date()): AppState { const sun = { ...(s.sun ?? {}) }; delete sun[todayISO(now)]; return { ...s, sun }; }
const lastApp = (d: SunDay) => (d.apps.length ? new Date(d.apps[d.apps.length - 1].at) : null);
const wetSince = (d: SunDay, since: Date | null) => (d.wet ?? []).map((w) => new Date(w)).filter((w) => !since || w > since);

export function applySunscreen(s: AppState, now = new Date()): { s: AppState; rewarded: boolean; tooSoonUntil?: Date } {
  const iso = todayISO(now), d = s.sun?.[iso];
  if (!d) return { s, rewarded: false };
  const last = lastApp(d);
  let rewarded = false, tooSoonUntil: Date | undefined;
  if (last) {
    rewarded = (now.getTime() - last.getTime()) / MS >= MIN_GAP_MIN || wetSince(d, last).length > 0;
    if (!rewarded) tooSoonUntil = new Date(last.getTime() + REAPPLY_MIN * MS);
  }
  return { s: { ...s, sun: { ...s.sun, [iso]: { ...d, apps: [...d.apps, { at: now.toISOString(), rewarded }] } } }, rewarded, tooSoonUntil };
}
export function markWet(s: AppState, now = new Date()): AppState {
  const iso = todayISO(now), d = s.sun?.[iso];
  return d ? { ...s, sun: { ...s.sun, [iso]: { ...d, wet: [...(d.wet ?? []), now.toISOString()] } } } : s;
}
export function nextDue(d: SunDay, iso: string): Date | null {
  const last = lastApp(d); if (!last) return null;
  const wet = wetSince(d, last);
  const due = wet.length ? wet[0] : new Date(last.getTime() + REAPPLY_MIN * MS);
  return due <= atTime(iso, d.until) ? due : null;
}
export function dueCount(d: SunDay, iso: string): number {
  const first = d.apps[0] ? new Date(d.apps[0].at) : null;
  return first ? Math.max(0, Math.floor((atTime(iso, d.until).getTime() - first.getTime()) / (REAPPLY_MIN * MS))) : 0;
}
export const rewardedCount = (d: SunDay) => d.apps.filter((a) => a.rewarded).length;
export const isProtectedDay = (d: SunDay, iso: string) => { const n = dueCount(d, iso); return n > 0 && rewardedCount(d) >= n; };
export function sunTotals(s: AppState) {
  const days = Object.entries(s.sun ?? {});
  return { rewarded: days.reduce((t, [, d]) => t + rewardedCount(d), 0), protectedDays: days.filter(([iso, d]) => isProtectedDay(d, iso)).length, days: days.length };
}
/** Solo para la demo: adelanta el reloj del modo sol de hoy. */
export function demoAdvance(s: AppState, minutes: number, now = new Date()): AppState {
  const iso = todayISO(now), d = s.sun?.[iso]; if (!d) return s;
  const back = (x: string) => new Date(new Date(x).getTime() - minutes * MS).toISOString();
  return { ...s, sun: { ...s.sun, [iso]: { ...d, apps: d.apps.map((a) => ({ ...a, at: back(a.at) })), wet: (d.wet ?? []).map(back) } } };
}
export const fmtTime = (d: Date) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
export const fmtLeft = (ms: number) => { const m = Math.max(0, Math.round(ms / MS)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };
