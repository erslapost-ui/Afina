/**
 * Lectura de fotos del envase.
 * Prototipo: usa la capacidad `sample` del visor de Claude (las fotos del ENVASE
 * se envían a Claude con la cuenta de quien usa la página).
 * App nativa: este módulo se sustituirá por OCR en el dispositivo o por un
 * servicio propio; la interfaz `extractFromPhotos` se mantiene.
 */

export interface Extracted {
  name: string | null;
  brand: string | null;
  inci: string | null;
  paoMonths: number | null;
  expiresAt: string | null;
  warnings: string[];
}

type SampleFn = ((input: string, opts?: Record<string, unknown>) => Promise<{ text: string }>) & {
  json: <T>(input: string, opts?: Record<string, unknown>) => Promise<T>;
  limits: () => Promise<{ images?: { maxCount: number; maxInputBytes: number; mediaTypes: string[] } }>;
};

let samplePromise: Promise<SampleFn | null> | null = null;
export function getSample(): Promise<SampleFn | null> {
  if (!samplePromise) {
    const c = (window as any).claude;
    samplePromise = c?.use ? (c.use('sample') as Promise<SampleFn | null>).catch(() => null) : Promise.resolve(null);
  }
  return samplePromise;
}

export interface PhotoSupport {
  available: boolean;
  maxCount: number;
  accept: string;
}

export async function photoSupport(): Promise<PhotoSupport> {
  const s = await getSample();
  if (!s) return { available: false, maxCount: 0, accept: '' };
  const lim = await s.limits().catch(() => null);
  if (!lim?.images) return { available: false, maxCount: 0, accept: '' };
  return { available: true, maxCount: lim.images.maxCount, accept: lim.images.mediaTypes.join(',') };
}

const PROMPT = `Las imágenes son fotos del envase de UN producto cosmético (frontal, trasera, lista de ingredientes, símbolos).
Extrae solo lo que se lee en las fotos. No inventes ni completes con lo que suele llevar un producto parecido.

Responde SOLO con un objeto JSON con esta forma:
{"name": string|null, "brand": string|null, "inci": string|null, "pao_months": number|null, "expires_at": string|null, "warnings": string[]}

Reglas:
- name: nombre comercial del producto tal como aparece (sin la marca).
- brand: marca.
- inci: la lista de ingredientes completa, en el orden impreso, separada por comas, con los nombres INCI tal como aparecen. Sin la palabra "Ingredients:". Si hay varias traducciones, usa la lista INCI (nombres en inglés/latín). Si una parte no se lee, escribe [ilegible] en su lugar. null si no hay lista visible.
- pao_months: número del símbolo del tarro abierto (por ejemplo "12M" -> 12). null si no aparece.
- expires_at: fecha de caducidad en formato AAAA-MM-DD. Si solo hay mes y año, usa el último día de ese mes. null si no aparece. No confundas el número de lote con una fecha.
- warnings: avisos breves en español sobre lo que conviene revisar (lista cortada, foto borrosa, texto parcialmente tapado, dudas entre dos lecturas). Lista vacía si todo se lee bien.
Ejemplo: {"name":"Sérum hidratante","brand":"Marca X","inci":"Aqua, Glycerin, Niacinamide","pao_months":12,"expires_at":null,"warnings":[]}`;

const ERRORS: Record<string, string> = {
  not_granted: 'No se ha dado permiso para usar Claude en esta página. Rellena los campos a mano.',
  sampling_disabled: 'Claude no está disponible en esta cuenta. Rellena los campos a mano.',
  images_unavailable: 'Esta vista no puede enviar fotos. Rellena los campos a mano.',
  image_rejected: 'Alguna foto no se ha podido usar. Prueba con otra en JPG o PNG.',
  rate_limited: 'Demasiadas lecturas seguidas. Espera un poco y vuelve a intentarlo.',
  session_expired: 'Tu sesión ha caducado. Vuelve a iniciar sesión en Claude.',
  refused: 'No se ha podido leer esta foto. Prueba con una foto solo del envase.',
  invalid_json: 'La lectura ha salido incompleta. Vuelve a intentarlo, quizá con menos fotos.',
  empty_completion: 'No se ha leído nada. Prueba con una foto más nítida y cercana.',
};

export const errorText = (code?: string) => (code && ERRORS[code]) || 'No se ha podido leer la foto. Vuelve a intentarlo.';
export const isPermanent = (code?: string) => ['not_granted', 'sampling_disabled', 'images_unavailable', 'not_declared', 'capability_disabled', 'capability_removed'].includes(code ?? '');

const iso = /^\d{4}-\d{2}-\d{2}$/;

export async function extractFromPhotos(files: File[], signal?: AbortSignal): Promise<Extracted> {
  const s = await getSample();
  if (!s) throw { code: 'images_unavailable' };
  const raw = await s.json<Record<string, unknown>>(PROMPT, { images: files, signal, cache: false });
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const pao = Number(raw?.pao_months);
  const exp = str(raw?.expires_at);
  return {
    name: str(raw?.name),
    brand: str(raw?.brand),
    inci: str(raw?.inci)?.replace(/^\s*(ingredients|ingredientes|inci)\s*:\s*/i, '') ?? null,
    paoMonths: Number.isFinite(pao) && pao > 0 && pao <= 60 ? Math.round(pao) : null,
    expiresAt: exp && iso.test(exp) ? exp : null,
    warnings: Array.isArray(raw?.warnings) ? (raw.warnings as unknown[]).map(String).filter(Boolean).slice(0, 5) : [],
  };
}
