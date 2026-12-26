import { useEffect, useRef, useState } from 'preact/hooks';
import { nativeOS, platform } from './platform';
import { isValidEan } from './products';

/**
 * Lector de códigos de barras.
 * - App nativa: ML Kit (@capacitor-mlkit/barcode-scanning), interfaz del sistema.
 * - Web: cámara del navegador + lector ZXing en WebAssembly servido desde la propia web.
 * - Siempre: escribir el código a mano.
 */

let detectorPromise: Promise<any> | null = null;
function webDetector() {
  if (!detectorPromise) {
    detectorPromise = import('barcode-detector/ponyfill').then(({ BarcodeDetector, prepareZXingModule }) => {
      prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? new URL('zxing_reader.wasm', document.baseURI).href : prefix + path),
        },
      });
      return new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    });
  }
  return detectorPromise;
}

async function nativeScan(): Promise<string | null> {
  const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning');
  if ((window as any).Capacitor.getPlatform() === 'android') {
    const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
    if (!available) await BarcodeScanner.installGoogleBarcodeScannerModule();
  }
  const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE] });
  return barcodes[0]?.rawValue ?? null;
}

export function BarcodeScan({ onCode, onCancel }: { onCode: (ean: string) => void; onCancel: () => void }) {
  // iOS nativo usa el lector web dentro de la app: ML Kit en iOS exige CocoaPods.
  const p = platform() === 'native' && nativeOS() === 'ios' ? 'web' : platform();
  const video = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<'camera' | 'manual'>(p === 'artifact' ? 'manual' : 'camera');
  const [msg, setMsg] = useState(p === 'artifact' ? 'En esta vista previa la cámara no está disponible. Escribe el código que aparece bajo las barras.' : '');
  const [manual, setManual] = useState('');
  const [torchHint, setTorchHint] = useState(false);

  useEffect(() => {
    if (mode !== 'camera') return;
    let stream: MediaStream | null = null;
    let stop = false;
    let timer = 0;

    if (p === 'native') {
      nativeScan()
        .then((code) => (code ? onCode(code) : onCancel()))
        .catch(() => {
          setMsg('No se ha podido abrir el escáner. Escribe el código a mano.');
          setMode('manual');
        });
      return;
    }

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('nocam');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const detector = await webDetector();
        const started = Date.now();
        const tick = async () => {
          if (stop) return;
          try {
            if (v.readyState >= 2) {
              const found = await detector.detect(v);
              const code = found.map((b: any) => String(b.rawValue)).find((c: string) => isValidEan(c));
              if (code) {
                navigator.vibrate?.(40);
                onCode(code);
                return;
              }
            }
          } catch {
            /* fotograma ilegible */
          }
          if (Date.now() - started > 12000) setTorchHint(true);
          timer = window.setTimeout(tick, 200);
        };
        tick();
      } catch (e: any) {
        setMsg(e?.name === 'NotAllowedError' ? 'No hay permiso para usar la cámara. Actívalo en los ajustes del navegador o escribe el código.' : 'La cámara no está disponible. Escribe el código que aparece bajo las barras.');
        setMode('manual');
      }
    })();

    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [mode]);

  const clean = manual.replace(/\D/g, '');
  const valid = isValidEan(clean);

  return (
    <div class="scan" role="dialog" aria-label="Escanear código de barras">
      {mode === 'camera' && p !== 'native' && (
        <div class="scan__view">
          <video ref={video} playsInline muted class="scan__video" />
          <div class="scan__frame" aria-hidden="true" />
          <p class="scan__hint">{torchHint ? 'Acércate o busca más luz. También puedes escribir el código.' : 'Centra el código de barras en el recuadro'}</p>
        </div>
      )}
      {mode === 'camera' && p === 'native' && <p class="muted">Abriendo el escáner…</p>}
      {msg && <p class="note small">{msg}</p>}
      {mode === 'manual' && (
        <div class="form">
          <label for="ean-input">Código de barras (8 o 13 cifras)</label>
          <input id="ean-input" inputMode="numeric" autoComplete="off" class="mono" value={manual} onInput={(e) => setManual((e.target as HTMLInputElement).value)} placeholder="8 4 1 …" />
          {clean.length >= 8 && !valid && <p class="note small">El código no es válido. Revisa las cifras.</p>}
          <button class="btn btn--primary" disabled={!valid} onClick={() => onCode(clean)}>Buscar</button>
        </div>
      )}
      <div class="actions actions--row">
        {mode === 'camera' && <button class="btn btn--small" onClick={() => setMode('manual')}>Escribir el código</button>}
        {mode === 'manual' && p !== 'artifact' && <button class="btn btn--small" onClick={() => { setMsg(''); setMode('camera'); }}>Usar la cámara</button>}
        <button class="btn btn--small btn--ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  );
}
