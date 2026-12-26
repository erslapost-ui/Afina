/**
 * Fotos en el dispositivo (IndexedDB): fotos de producto y diario de la piel.
 * Las fotos de producto se guardan reducidas (lado mayor 480 px, JPEG) para que el armario cargue rápido.
 */
export interface PhotoRec { id: string; kind: 'producto' | 'piel'; date: string; light?: 'natural' | 'interior'; dataUrl: string; note?: string }

const DB = 'afina.photos';
const mem = new Map<string, PhotoRec>();
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
}
export async function putPhoto(p: PhotoRec): Promise<void> {
  mem.set(p.id, p);
  try {
    const db = await open();
    await new Promise<void>((res, rej) => { const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').put(p); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
  } catch { /* queda en memoria */ }
}
export async function getPhoto(id: string): Promise<PhotoRec | null> {
  if (mem.has(id)) return mem.get(id)!;
  try {
    const db = await open();
    const r = await new Promise<PhotoRec | null>((res) => { const q = db.transaction('photos').objectStore('photos').get(id); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); });
    if (r) mem.set(id, r);
    return r;
  } catch { return null; }
}
export async function listPhotos(kind: PhotoRec['kind']): Promise<PhotoRec[]> {
  try {
    const db = await open();
    const all = await new Promise<PhotoRec[]>((res, rej) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result as PhotoRec[]); q.onerror = () => rej(q.error); });
    all.forEach((p) => mem.set(p.id, p));
    return all.filter((p) => p.kind === kind).sort((a, b) => b.date.localeCompare(a.date));
  } catch { return [...mem.values()].filter((p) => p.kind === kind); }
}
export async function deletePhoto(id: string) {
  mem.delete(id);
  try { const db = await open(); db.transaction('photos', 'readwrite').objectStore('photos').delete(id); } catch { /* nada */ }
}
export async function clearPhotos() { mem.clear(); try { const db = await open(); db.transaction('photos', 'readwrite').objectStore('photos').clear(); } catch { /* nada */ } }

/** Reduce una imagen (archivo, vídeo o lienzo) a JPEG. `square` recorta al centro. */
export async function toJpeg(src: Blob | HTMLVideoElement | HTMLCanvasElement, max = 480, square = false): Promise<string> {
  let w: number, h: number, draw: CanvasImageSource;
  if (src instanceof Blob) {
    const bmp = await createImageBitmap(src);
    draw = bmp; w = bmp.width; h = bmp.height;
  } else if (src instanceof HTMLVideoElement) { draw = src; w = src.videoWidth; h = src.videoHeight; }
  else { draw = src; w = src.width; h = src.height; }
  let sx = 0, sy = 0, sw = w, sh = h;
  if (square) { const m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; sw = sh = m; }
  const k = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext('2d')!.drawImage(draw, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
