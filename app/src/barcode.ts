/**
 * Lector de códigos de barras.
 * Usa el BarcodeDetector del navegador si lee EAN; si no, ZXing en WebAssembly servido desde la propia app
 * (zxing_reader.wasm junto a index.html). Lee de la cámara en vivo o de una foto.
 */
import { isValidEan } from './products';

type Detector = { detect: (src: ImageBitmapSource) => Promise<{ rawValue: string }[]> };
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
let det: Promise<Detector> | null = null;

export function detector(): Promise<Detector> {
  if (!det) {
    det = (async () => {
      const Native = (window as any).BarcodeDetector;
      try {
        if (Native) {
          const ok: string[] = await Native.getSupportedFormats();
          if (FORMATS.some((f) => ok.includes(f))) return new Native({ formats: FORMATS.filter((f) => ok.includes(f)) }) as Detector;
        }
      } catch { /* sin lector nativo */ }
      const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
      prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? new URL('zxing_reader.wasm', document.baseURI).href : prefix + path) } });
      return new BarcodeDetector({ formats: FORMATS as any }) as unknown as Detector;
    })();
    det.catch(() => { det = null; });
  }
  return det;
}

export async function readCode(src: ImageBitmapSource): Promise<string | null> {
  const d = await detector();
  const found = await d.detect(src);
  return found.map((b) => String(b.rawValue)).find((c) => isValidEan(c)) ?? null;
}

export async function readCodeFromFile(file: Blob): Promise<string | null> {
  const bmp = await createImageBitmap(file);
  try { return await readCode(bmp); } finally { bmp.close?.(); }
}

/** Dibuja un EAN-13 en SVG (para los códigos de ejemplo). */
export function ean13Svg(code: string, w = 220, h = 96): string {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R = L.map((x) => x.replace(/./g, (c) => (c === '0' ? '1' : '0')));
  const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const d = code.split('').map(Number); const par = P[d[0]];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (par[i - 1] === 'L' ? L : G)[d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[d[i]];
  bits += '101';
  const q = 9, mw = w / (bits.length + 2 * q);
  let rects = '';
  for (let i = 0; i < bits.length; i++) if (bits[i] === '1') rects += `<rect x="${((i + q) * mw).toFixed(2)}" y="4" width="${mw.toFixed(2)}" height="${h - 24}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Código ${code}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g><text x="${w / 2}" y="${h - 6}" font-family="monospace" font-size="13" text-anchor="middle" fill="#000">${code}</text></svg>`;
}
