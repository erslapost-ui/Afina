/**
 * Datos de la app, solo en el dispositivo: localStorage para el estado e IndexedDB para las fotos.
 * La clave y el esquema son los del MVP publicado, para que quien ya lo usa conserve sus datos.
 */
import type { Objective, Profile, Slot, Weekday } from '../../engine/src/types';

export type Category = 'limpieza' | 'tratamiento' | 'hidratacion' | 'proteccion';
export type Pack = 'cuentagotas' | 'dosificador' | 'tubo' | 'tarro' | 'frasco' | 'spray' | 'stick';

export interface InventoryItem {
  id: string;
  name: string;
  brand: string;
  inci: string;
  category?: Category;
  pack?: Pack;
  openedAt?: string;
  paoMonths?: number;
  expiresAt?: string;
  prescribed: boolean;
  storeUrl?: string;
  store?: string;
  sizeText?: string;
  ean?: string;
  /** Foto de Open Beauty Facts (solo se muestra donde hay red). */
  imageUrl?: string;
  /** Foto propia guardada en el dispositivo (IndexedDB). */
  photoId?: string;
  status: 'en uso' | 'sin abrir' | 'terminado';
  example?: boolean;
  addedAt?: string;
  source?: 'propio' | 'catalogo' | 'openbeautyfacts' | 'openproductsfacts' | 'openfoodfacts' | 'etiqueta' | 'tienda' | 'manual' | 'ejemplo';
  sourceUrl?: string;
}

export interface RoutineStepRec { id: string; itemId: string; slot: Slot; days: Weekday[] }

export interface DayLog { done: string[]; reaction?: string; note?: string; scheduled?: number; full?: Slot[] }

export interface SunDay { until: string; apps: { at: string; rewarded: boolean }[]; wet?: string[] }

export interface AppState {
  schema: 1;
  onboarded: boolean;
  consent: { health: boolean; photos: boolean; at?: string; version: string };
  hasDiagnosis: 'si' | 'no' | 'prefiero-no-decir' | null;
  profile: Profile;
  objectives: Objective[];
  mode: 'objetivos' | 'acompañamiento' | 'mantenimiento';
  inventory: InventoryItem[];
  routine: RoutineStepRec[];
  logs: Record<string, DayLog>;
  examples: boolean;
  achievements?: Record<string, string>;
  bestStreak?: number;
  seen?: { myths?: string[]; grades?: number; tips?: string[] };
  sun?: Record<string, SunDay>;
  discoveries?: { found: Record<string, string>; trip?: { id: string; leftAt: string; readyAt: string } };
  mascot?: { stage: number };
  settings?: { remindAM?: string; remindPM?: string; sunUntil?: string; theme?: 'auto' | 'light' | 'dark'; sound?: boolean };
}

export const CONSENT_VERSION = '2026-12-26';
const KEY = 'skinapp.state.v1';

export const emptyState = (): AppState => ({
  schema: 1, onboarded: false, consent: { health: false, photos: false, version: CONSENT_VERSION },
  hasDiagnosis: null, profile: {}, objectives: [], mode: 'mantenimiento', inventory: [], routine: [], logs: {}, examples: false,
});

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const s = JSON.parse(raw);
    return s?.schema === 1 ? { ...emptyState(), ...s } : emptyState();
  } catch { return emptyState(); }
}
export function saveState(s: AppState): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export function clearState() { try { localStorage.removeItem(KEY); } catch { /* nada */ } }

export const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- fechas (siempre en hora local) ----------
export const todayISO = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
export const weekdayOf = (d = new Date()): Weekday => (((d.getDay() + 6) % 7) as Weekday);
export const DAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const DAY_LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export function addMonths(iso: string, months: number): string { const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + months); return todayISO(d); }
export function useByDate(it: InventoryItem): string | undefined {
  const c: string[] = [];
  if (it.expiresAt) c.push(it.expiresAt);
  if (it.openedAt && it.paoMonths) c.push(addMonths(it.openedAt, it.paoMonths));
  return c.sort()[0];
}
export function daysUntil(iso: string): number {
  const a = new Date(todayISO() + 'T12:00:00').getTime(), b = new Date(iso + 'T12:00:00').getTime();
  return Math.round((b - a) / 86400000);
}
export const fmtDate = (iso?: string) => (iso ? new Date(iso + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
