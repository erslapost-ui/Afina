/**
 * Progreso: días afinados, logros, brillo de Fina y primeros pasos.
 *
 * Reglas (revisadas para el lanzamiento):
 *  - Un día cuenta como afinado cuando se marcan TODOS los pasos programados ese día, sean pocos o muchos.
 *    Un día sin pasos programados es descanso y no rompe la racha.
 *  - Racha amable: una pausa automática por semana. Nunca mensajes de culpa; Fina nunca está triste.
 *  - Ningún logro ni punto de brillo se gana por añadir productos o activos, ni por aplicar más de lo planificado.
 *  - Los logros se agrupan por tema y muestran el próximo alcanzable; no se enseña una pared de candados.
 */
import { findConflicts } from '../../engine/src/routine';
import type { Slot } from '../../engine/src/types';
import { engineSteps, scheduledOn } from './model';
import { activesOf } from './scoring';
import { sunTotals } from './sol';
import { todayISO, weekdayOf, type AppState } from './store';

export type DayStatus = 'tuned' | 'paused' | 'missed' | 'rest' | 'today' | 'none';
const dateOf = (iso: string) => new Date(iso + 'T12:00:00');
const addDays = (iso: string, n: number) => { const d = dateOf(iso); d.setDate(d.getDate() + n); return todayISO(d); };
const weekKey = (iso: string) => { const d = dateOf(iso); d.setDate(d.getDate() - weekdayOf(d)); return todayISO(d); };

export function daySlots(s: AppState, iso: string) {
  const { recs } = engineSteps(s);
  const wd = weekdayOf(dateOf(iso));
  const done = new Set(s.logs[iso]?.done ?? []);
  const out = { AM: { done: 0, total: 0 }, PM: { done: 0, total: 0 } } as Record<Slot, { done: number; total: number }>;
  for (const r of recs) { if (!scheduledOn(r, wd)) continue; out[r.slot].total++; if (done.has(r.id)) out[r.slot].done++; }
  return out;
}
const firstDay = (s: AppState) => Object.keys(s.logs).filter((d) => (s.logs[d].done?.length ?? 0) > 0).sort()[0] ?? null;
function rawStatus(s: AppState, iso: string, first: string | null): 'tuned' | 'missed' | 'rest' | 'none' {
  if (!first || iso < first) return 'none';
  const log = s.logs[iso];
  const sl = daySlots(s, iso);
  const scheduled = log?.scheduled ?? sl.AM.total + sl.PM.total;
  if (scheduled === 0) return 'rest';
  return (log?.done.length ?? 0) >= scheduled ? 'tuned' : 'missed';
}

export function streakInfo(s: AppState, today = todayISO()) {
  const first = firstDay(s);
  const t = rawStatus(s, today, first);
  let count = t === 'tuned' ? 1 : 0;
  const paused: string[] = [];
  const used = new Set<string>();
  let d = addDays(today, -1);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
    const st = rawStatus(s, d, first);
    if (st === 'none') break;
    if (st === 'tuned') { count++; continue; }
    if (st === 'rest') continue;
    const wk = weekKey(d);
    if (!used.has(wk) && count > 0 && rawStatus(s, addDays(d, -1), first) !== 'none') { used.add(wk); paused.push(d); continue; }
    break;
  }
  return { days: count, todayTuned: t === 'tuned', paused };
}

export function weekStrip(s: AppState, today = todayISO()) {
  const first = firstDay(s);
  const { paused } = streakInfo(s, today);
  return Array.from({ length: 7 }, (_, i) => {
    const iso = addDays(today, i - 6);
    let status: DayStatus;
    if (iso === today) status = rawStatus(s, iso, first) === 'tuned' ? 'tuned' : 'today';
    else if (paused.includes(iso)) status = 'paused';
    else status = rawStatus(s, iso, first);
    return { iso, status, wd: weekdayOf(dateOf(iso)) };
  });
}

// ---------- logros ----------
export type MedalKind = 'constancia' | 'rutina' | 'sol' | 'saber' | 'cuidado';
export const KIND_LABEL: Record<MedalKind, string> = { constancia: 'Constancia', rutina: 'Rutina', sol: 'Sol', saber: 'Saber', cuidado: 'Cuidado' };
export type MedalIcon = 'note' | 'sun' | 'moon' | 'spark' | 'shield' | 'bulb' | 'search' | 'heart' | 'jar' | 'compass' | 'umbrella' | 'camera';
export interface Achievement { id: string; title: string; how: string; kind: MedalKind; icon: MedalIcon; progress: (c: Ctx) => [number, number] }
interface Ctx { s: AppState; best: number }
const countDays = (s: AppState, pred: (iso: string) => boolean) => Object.keys(s.logs).filter(pred).length;
const spfDays = (s: AppState) => {
  const items = new Map(s.inventory.map((i) => [i.id, i])), recs = new Map(s.routine.map((r) => [r.id, r]));
  return countDays(s, (iso) => (s.logs[iso].done ?? []).some((id) => { const r = recs.get(id); const it = r && items.get(r.itemId); return !!it && r!.slot === 'AM' && activesOf(it.inci).includes('uv_filter'); }));
};

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'manana-afinada', title: 'Mañana afinada', how: 'Completa tu rutina de mañana un día.', kind: 'rutina', icon: 'sun', progress: ({ s }) => [Math.min(1, countDays(s, (d) => !!s.logs[d].full?.includes('AM'))), 1] },
  { id: 'noche-afinada', title: 'Noche afinada', how: 'Completa tu rutina de noche un día.', kind: 'rutina', icon: 'moon', progress: ({ s }) => [Math.min(1, countDays(s, (d) => !!s.logs[d].full?.includes('PM'))), 1] },
  { id: 'en-armonia', title: 'En armonía', how: 'Ten una rutina de 3 pasos o más sin interacciones.', kind: 'rutina', icon: 'spark', progress: ({ s }) => { const { steps } = engineSteps(s); return [steps.length >= 3 && findConflicts(steps).length === 0 ? 1 : 0, 1]; } },
  { id: 'racha-3', title: '3 días afinados', how: 'Completa tu rutina 3 días seguidos.', kind: 'constancia', icon: 'note', progress: ({ best }) => [Math.min(3, best), 3] },
  { id: 'racha-7', title: 'Semana afinada', how: 'Completa tu rutina 7 días seguidos.', kind: 'constancia', icon: 'note', progress: ({ best }) => [Math.min(7, best), 7] },
  { id: 'racha-30', title: 'Mes afinado', how: 'Completa tu rutina 30 días seguidos.', kind: 'constancia', icon: 'note', progress: ({ best }) => [Math.min(30, best), 30] },
  { id: 'escudo-diario', title: 'Escudo diario', how: 'Marca tu fotoprotector de mañana 7 días.', kind: 'sol', icon: 'shield', progress: ({ s }) => [Math.min(7, spfDays(s)), 7] },
  { id: 'escudo-renovado', title: 'Escudo renovado', how: 'Reaplica el protector a tiempo en un día de sol.', kind: 'sol', icon: 'shield', progress: ({ s }) => [Math.min(1, sunTotals(s).rewarded), 1] },
  { id: 'dia-sol', title: 'Día de sol protegido', how: 'Haz todas las reaplicaciones que tocan en un día de sol.', kind: 'sol', icon: 'umbrella', progress: ({ s }) => [Math.min(1, sunTotals(s).protectedDays), 1] },
  { id: 'temporada-sol', title: 'Temporada de sol', how: 'Completa 5 días de sol protegidos.', kind: 'sol', icon: 'umbrella', progress: ({ s }) => [Math.min(5, sunTotals(s).protectedDays), 5] },
  { id: 'escucha', title: 'Escuchas a tu piel', how: 'Anota cómo ha respondido tu piel 5 días.', kind: 'cuidado', icon: 'heart', progress: ({ s }) => [Math.min(5, countDays(s, (d) => !!s.logs[d].reaction)), 5] },
  { id: 'armario', title: 'Armario al día', how: 'Ten 3 productos o más con fecha de apertura o de caducidad.', kind: 'cuidado', icon: 'jar', progress: ({ s }) => { const live = s.inventory.filter((i) => i.status !== 'terminado'); return [live.length >= 3 && live.every((i) => i.openedAt || i.expiresAt) ? 1 : 0, 1]; } },
  { id: 'cazamitos', title: 'Cazamitos', how: 'Lee de dónde viene un mito de cosmética.', kind: 'saber', icon: 'bulb', progress: ({ s }) => [Math.min(1, s.seen?.myths?.length ?? 0), 1] },
  { id: 'curiosa', title: 'Mente curiosa', how: 'Abre la evidencia de 3 avisos.', kind: 'saber', icon: 'search', progress: ({ s }) => [Math.min(3, s.seen?.grades ?? 0), 3] },
  { id: 'exploradora', title: 'Exploradora', how: 'Reúne 5 descubrimientos de Fina.', kind: 'saber', icon: 'compass', progress: ({ s }) => [Math.min(5, Object.keys(s.discoveries?.found ?? {}).length), 5] },
];

export function achievementState(s: AppState, today = todayISO()) {
  const best = Math.max(streakInfo(s, today).days, s.bestStreak ?? 0);
  return ACHIEVEMENTS.map((a) => { const [n, goal] = a.progress({ s, best }); return { a, n, goal, earned: !!s.achievements?.[a.id] || n >= goal, date: s.achievements?.[a.id] }; });
}
export const newlyEarned = (s: AppState, today = todayISO()) => achievementState(s, today).filter((x) => x.n >= x.goal && !s.achievements?.[x.a.id]).map((x) => x.a.id);
/** Los logros pendientes más cerca de conseguirse. */
export const nextAchievements = (s: AppState, k = 3) => achievementState(s).filter((x) => !x.earned).sort((a, b) => b.n / b.goal - a.n / a.goal).slice(0, k);

// ---------- brillo y etapas de Fina ----------
export function brillo(s: AppState, today = todayISO()) {
  const first = firstDay(s);
  const tuned = Object.keys(s.logs).filter((d) => rawStatus(s, d, first) === 'tuned').length;
  const slots = Object.values(s.logs).reduce((t, l) => t + (l.full?.length ?? 0), 0);
  const ach = achievementState(s, today).filter((x) => x.earned).length;
  return tuned * 10 + slots * 3 + sunTotals(s).rewarded * 4 + Object.keys(s.discoveries?.found ?? {}).length * 5 + ach * 8;
}
export const STAGES = [
  { n: 1, name: 'Gotita', min: 0 }, { n: 2, name: 'Brote', min: 40 }, { n: 3, name: 'Halo', min: 120 }, { n: 4, name: 'Aura', min: 260 }, { n: 5, name: 'Armonía', min: 480 },
] as const;
export const stageFor = (b: number) => [...STAGES].reverse().find((x) => b >= x.min)!;

// ---------- primeros pasos ----------
export interface FirstStep { id: string; title: string; done: boolean; cta: 'scan' | 'routine' | 'today' | 'sun' }
/** Lista de activación de la primera semana. Desaparece cuando se completa. Ningún paso da brillo. */
export function firstSteps(s: AppState): FirstStep[] {
  const live = s.inventory.filter((i) => i.status !== 'terminado' && !i.example);
  const slots = new Set(s.routine.filter((r) => live.some((i) => i.id === r.itemId)).map((r) => r.slot));
  const anyFull = Object.values(s.logs).some((l) => (l.full?.length ?? 0) > 0);
  return [
    { id: 'escanear', title: 'Escanea 3 productos que ya usas', done: live.length >= 3, cta: 'scan' },
    { id: 'rutina', title: 'Reparte tu mañana y tu noche', done: slots.has('AM') && slots.has('PM'), cta: 'routine' },
    { id: 'completar', title: 'Completa tu primera rutina', done: anyFull, cta: 'today' },
    { id: 'sol', title: 'Prueba el modo sol un día que salgas', done: Object.keys(s.sun ?? {}).length > 0, cta: 'sun' },
  ];
}

/** Resumen de los últimos 7 días para la tarjeta semanal. */
export function weekSummary(s: AppState, today = todayISO()) {
  const days = weekStrip(s, today);
  const tuned = days.filter((d) => d.status === 'tuned').length;
  const isos = new Set(days.map((d) => d.iso));
  const sun = Object.entries(s.sun ?? {}).filter(([iso]) => isos.has(iso)).reduce((t, [, d]) => t + d.apps.filter((a) => a.rewarded).length, 0);
  const disc = Object.values(s.discoveries?.found ?? {}).filter((iso) => isos.has(iso)).length;
  const reactions = days.map((d) => s.logs[d.iso]?.reaction).filter(Boolean) as string[];
  return { tuned, sun, disc, reactions };
}

// ---------- cielo de estrellas: una estrella por día afinado, adornos por hitos ----------
export function tunedDays(s: AppState): string[] {
  const first = firstDay(s);
  return Object.keys(s.logs).filter((d) => rawStatus(s, d, first) === 'tuned').sort();
}
export interface SkyDecor { id: string; name: string; at: number }
export const SKY_DECOR: SkyDecor[] = [
  { id: 'nube', name: 'Nube de algodón', at: 3 },
  { id: 'luna', name: 'Luna creciente', at: 7 },
  { id: 'cometa', name: 'Cometa', at: 14 },
  { id: 'arcoiris', name: 'Arcoíris de amanecer', at: 30 },
  { id: 'aurora', name: 'Aurora', at: 60 },
  { id: 'constelacion', name: 'Constelación de Fina', at: 100 },
];
export const skyState = (s: AppState) => {
  const stars = tunedDays(s).length;
  return { stars, unlocked: SKY_DECOR.filter((d) => stars >= d.at), next: SKY_DECOR.find((d) => stars < d.at) ?? null };
};
