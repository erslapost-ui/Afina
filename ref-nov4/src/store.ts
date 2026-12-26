import type { Objective, Profile, Slot, Weekday } from '../../engine/src/types';

/**
 * Capa de datos del prototipo. Todo se guarda en el propio dispositivo
 * (localStorage para datos, IndexedDB para fotos). En la app nativa se
 * sustituirá por SQLite cifrado sin cambiar estas interfaces.
 */

export interface InventoryItem {
  id: string;
  name: string;
  brand: string;
  inci: string;
  openedAt?: string; // AAAA-MM-DD
  paoMonths?: number;
  expiresAt?: string;
  prescribed: boolean;
  /** Enlace a la ficha de la tienda y tienda detectada. */
  storeUrl?: string;
  store?: string;
  sizeText?: string;
  ean?: string;
  imageUrl?: string;
  status: 'en uso' | 'sin abrir' | 'terminado';
  example?: boolean;
}

export interface RoutineStepRec {
  id: string;
  itemId: string;
  slot: Slot;
  days: Weekday[]; // vacío = todos los días
}

export interface DayLog {
  done: string[]; // ids de pasos
  reaction?: string;
  note?: string;
}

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
  logs: Record<string, DayLog>; // por fecha AAAA-MM-DD
  examples: boolean;
}

export const CONSENT_VERSION = '2026-11-01';
const KEY = 'skinapp.state.v1';

export const emptyState = (): AppState => ({
  schema: 1,
  onboarded: false,
  consent: { health: false, photos: false, version: CONSENT_VERSION },
  hasDiagnosis: null,
  profile: {},
  objectives: [],
  mode: 'mantenimiento',
  inventory: [],
  routine: [],
  logs: {},
  examples: false,
});

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const s = JSON.parse(raw);
    return s?.schema === 1 ? { ...emptyState(), ...s } : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(s: AppState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* sin almacenamiento */
  }
}

export const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- fechas ----------

export const todayISO = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
/** 0 = lunes, como en el motor. */
export const weekdayOf = (d = new Date()): Weekday => (((d.getDay() + 6) % 7) as Weekday);
export const DAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setMonth(d.getMonth() + months);
  return todayISO(d);
}

/** Fecha límite de uso: la más temprana entre caducidad y apertura + PAO. */
export function useByDate(it: InventoryItem): string | undefined {
  const candidates: string[] = [];
  if (it.expiresAt) candidates.push(it.expiresAt);
  if (it.openedAt && it.paoMonths) candidates.push(addMonths(it.openedAt, it.paoMonths));
  return candidates.sort()[0];
}

export function daysUntil(iso: string): number {
  const a = new Date(todayISO() + 'T12:00:00').getTime();
  const b = new Date(iso + 'T12:00:00').getTime();
  return Math.round((b - a) / 86400000);
}

// ---------- fotos (IndexedDB) ----------

export interface PhotoRec {
  id: string;
  date: string;
  light: 'natural' | 'interior';
  dataUrl: string;
  checks: string[];
}

const DB = 'skinapp.photos';
function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) {
      rej(e);
    }
  });
}

const memPhotos: PhotoRec[] = [];

export async function listPhotos(): Promise<PhotoRec[]> {
  try {
    const db = await openDb();
    return await new Promise((res, rej) => {
      const q = db.transaction('photos').objectStore('photos').getAll();
      q.onsuccess = () => res((q.result as PhotoRec[]).sort((a, b) => b.date.localeCompare(a.date)));
      q.onerror = () => rej(q.error);
    });
  } catch {
    return [...memPhotos];
  }
}

export async function putPhoto(p: PhotoRec): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((res, rej) => {
      const t = db.transaction('photos', 'readwrite');
      t.objectStore('photos').put(p);
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
    });
    return true;
  } catch {
    memPhotos.unshift(p);
    return false;
  }
}

export async function deletePhoto(id: string) {
  try {
    const db = await openDb();
    db.transaction('photos', 'readwrite').objectStore('photos').delete(id);
  } catch {
    const i = memPhotos.findIndex((p) => p.id === id);
    if (i >= 0) memPhotos.splice(i, 1);
  }
}

export async function clearPhotos() {
  try {
    const db = await openDb();
    db.transaction('photos', 'readwrite').objectStore('photos').clear();
  } catch {
    memPhotos.length = 0;
  }
}

/** Reduce la foto a 900 px de lado mayor, JPEG, para no llenar el almacenamiento. */
export function downscale(file: File, max = 900): Promise<string> {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onerror = () => rej(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('No se ha podido abrir la imagen.'));
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
