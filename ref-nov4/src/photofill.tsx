import { useEffect, useRef, useState } from 'preact/hooks';
import { errorText, extractFromPhotos, isPermanent, photoSupport, type Extracted, type PhotoSupport } from './extract';

/**
 * Bloque «Rellenar con fotos». Acumula hasta N fotos del envase y, al pulsar
 * «Leer», devuelve lo extraído. No guarda las fotos.
 */
export function PhotoFill({ onResult, compact = false }: { onResult: (e: Extracted) => void; compact?: boolean }) {
  const [support, setSupport] = useState<PhotoSupport | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  const urls = useRef(new Map<File, string>());

  useEffect(() => {
    photoSupport().then(setSupport);
    return () => urls.current.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  if (support === null) return <div class="pf pf--loading muted small">Comprobando si se pueden leer fotos…</div>;
  if (!support.available || hidden) {
    return <p class="note small">La lectura por foto no está disponible en esta vista. Rellena los campos a mano.</p>;
  }

  const add = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const picked = Array.from(input.files ?? []);
    input.value = '';
    setError('');
    setFiles((f) => [...f, ...picked].slice(0, support.maxCount));
  };

  const read = async () => {
    ctl.current = new AbortController();
    setBusy(true);
    setError('');
    try {
      const r = await extractFromPhotos(files, ctl.current.signal);
      if (!r.name && !r.brand && !r.inci && !r.paoMonths && !r.expiresAt) {
        setError('No he encontrado datos del producto en las fotos. Prueba con una foto más cercana de la lista de ingredientes.');
      } else {
        onResult(r);
        setFiles([]);
      }
    } catch (e: any) {
      if (e?.code !== 'cancelled') {
        setError(errorText(e?.code));
        if (isPermanent(e?.code)) setHidden(true);
      }
    }
    setBusy(false);
  };

  const preview = (f: File) => {
    let u = urls.current.get(f);
    if (!u) {
      u = URL.createObjectURL(f);
      urls.current.set(f, u);
    }
    return u;
  };

  return (
    <div class={`pf ${compact ? 'pf--compact' : ''}`}>
      <div class="pf__head">
        <b>Rellenar con fotos del envase</b>
        <span class="muted small">Frontal, lista de ingredientes y el símbolo del tarro abierto o la caducidad. Hasta {support.maxCount}.</span>
      </div>
      {files.length > 0 && (
        <div class="pf__thumbs">
          {files.map((f, i) => (
            <figure key={i}>
              <img src={preview(f)} alt={`Foto ${i + 1} del envase`} />
              <button class="pf__x" aria-label={`Quitar foto ${i + 1}`} disabled={busy} onClick={() => setFiles(files.filter((_, k) => k !== i))}>✕</button>
            </figure>
          ))}
        </div>
      )}
      <div class="actions actions--row">
        {files.length < support.maxCount && !busy && (
          <label class="btn btn--small" for="pf-input">
            {files.length ? 'Añadir otra foto' : 'Hacer o elegir foto'}
          </label>
        )}
        <input id="pf-input" type="file" accept={support.accept || 'image/*'} capture="environment" multiple class="visually-hidden" onChange={add} />
        {files.length > 0 && !busy && (
          <button class="btn btn--small btn--primary" onClick={read}>
            Leer {files.length} foto{files.length > 1 ? 's' : ''}
          </button>
        )}
        {busy && (
          <>
            <span class="pf__busy" role="status">Leyendo el envase… puede tardar hasta un minuto</span>
            <button class="btn btn--small btn--ghost" onClick={() => ctl.current?.abort()}>Parar</button>
          </>
        )}
      </div>
      {error && <p class="note small">{error}</p>}
      <p class="muted small">Las fotos del envase se envían a Claude con tu cuenta solo para leer el texto, y no se guardan. No hagas fotos de tu cara aquí.</p>
    </div>
  );
}
