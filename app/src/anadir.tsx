/**
 * Añadir un producto. Vías, de más rápida a más completa:
 *  1. Cámara en vivo: lee el código y guarda un fotograma como foto del producto.
 *  2. Foto del código (sirve donde la cámara en vivo no está disponible).
 *  3. Leer la etiqueta: fotos del envase que lee Claude (solo en la vista previa de Claude).
 *  4. Pegar los ingredientes o el texto de la ficha de una tienda.
 *  5. Escribir el código.
 * Siempre termina en una revisión con la nota y «¿Lo necesito?» antes de guardar.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { extractFromPageText, storeFromUrl } from '../../engine/src/pagetext';
import type { Slot } from '../../engine/src/types';
import { useApp } from './app';
import { ean13Svg, readCode, readCodeFromFile, detector } from './barcode';
import { DEMO_PRODUCTS } from './catalog';
import { inferCategory, inferPack, CATEGORY_LABEL } from './category';
import { errorText, extractFromPhotos, photoSupport } from './extract';
import { haptic } from './haptics';
import { Icon, type IconName } from './icons';
import { NeedCard, SlotScores } from './insight';
import { Fina } from './mascota';
import { PackArt, ProductImage } from './picon';
import { putPhoto, toJpeg } from './photos';
import { platform } from './platform';
import { isValidEan, lookup, lookupErrorText, saveLocal, SOURCE_LABEL, webSearchUrl } from './products';
import { isIOS } from './install';
import { safeCompare } from './scoring';
import { todayISO, uid, type AppState, type InventoryItem } from './store';

export type AddStart = { kind: 'menu' | 'camera' | 'label' | 'paste' | 'code' | 'import' };
interface Draft { sourceUrl?: string; ean?: string; name: string; brand: string; inci: string; sizeText?: string; paoMonths?: number; expiresAt?: string; imageUrl?: string; photo?: string; source: InventoryItem['source']; store?: string; storeUrl?: string; warnings: string[]; example?: boolean }
type View = { v: 'menu' } | { v: 'camera' } | { v: 'busy'; text: string } | { v: 'review'; d: Draft; note?: string; missing?: boolean } | { v: 'paste' } | { v: 'code' } | { v: 'label' } | { v: 'import' } | { v: 'saved'; id: string; name: string };

const blank = (p: Partial<Draft> = {}): Draft => ({ name: '', brand: '', inci: '', source: 'manual', warnings: [], ...p });

export function Anadir({ start, onClose }: { start: AddStart; onClose: () => void }) {
  const [view, setView] = useState<View>({ v: start.kind === 'menu' ? 'menu' : start.kind } as View);
  const [labelOk, setLabelOk] = useState<boolean | null>(null);
  const [camErr, setCamErr] = useState<string | null>(null);
  const codeFile = useRef<HTMLInputElement>(null);
  useEffect(() => { photoSupport().then((p) => setLabelOk(p.available)).catch(() => setLabelOk(false)); detector().catch(() => null); }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { removeEventListener('keydown', k); document.body.style.overflow = o; }; }, []);

  const byCode = async (ean: string, photo?: string) => {
    setView({ v: 'busy', text: 'Buscando el producto…' });
    const r = await lookup(ean);
    if (r.status === 'found') {
      const p = r.product;
      setView({ v: 'review', d: blank({ ean, name: p.name ?? '', brand: p.brand ?? '', inci: p.inci ?? '', sizeText: p.sizeText, paoMonths: p.paoMonths, imageUrl: p.imageUrl, photo: p.imageUrl && platform() !== 'artifact' ? undefined : photo, source: p.source, sourceUrl: p.sourceUrl, store: p.store, storeUrl: p.storeUrl, warnings: r.warnings, example: p.source === 'ejemplo' }), note: p.source === 'ejemplo' || p.source === 'propio' ? undefined : `Encontrado en ${SOURCE_LABEL[p.source]}. Revisa los datos antes de guardar.` });
    } else if (r.status === 'not_found') {
      setView({ v: 'review', d: blank({ ean, photo, source: 'manual' }), missing: true, note: r.canOnline ? `Este producto aún no está en ${r.tried.join(', ')} ni en el catálogo de afina skin. Complétalo una vez y quedará guardado.` : 'Esta vista previa de Claude no tiene internet: solo reconoce los códigos de ejemplo y los que hayas guardado. En la web instalada sí busca en las bases de productos.' });
    } else setView({ v: 'review', d: blank({ ean, photo }), missing: true, note: lookupErrorText[r.reason] });
  };
  const onCodePhoto = async (f?: File) => {
    if (!f) return;
    setView({ v: 'busy', text: 'Leyendo el código…' });
    try { const c = await readCodeFromFile(f); if (c) { haptic('success'); return byCode(c); } } catch { /* sin lector */ }
    setView({ v: 'menu' }); setCamErr('No encuentro un código de barras en esa foto. Prueba más cerca y con buena luz, o escríbelo.');
  };

  return (
    <div class="add" role="dialog" aria-modal="true" aria-label="Añadir un producto">
      {view.v !== 'camera' && (
        <div class="add__top">
          {view.v !== 'menu' && view.v !== 'saved' ? <button class="iconbtn" aria-label="Atrás" onClick={() => setView({ v: 'menu' })}><Icon name="back" size={22} /></button> : <span />}
          <h2>{view.v === 'review' ? 'Revisa y guarda' : view.v === 'saved' ? 'Guardado' : 'Añadir producto'}</h2>
          <button class="iconbtn" aria-label="Cerrar" onClick={onClose}><Icon name="close" size={22} /></button>
        </div>
      )}
      <div class="add__body">
        {view.v === 'menu' && (
          <div class="stack">
            <button class="scanhero" onClick={() => { setCamErr(null); setView({ v: 'camera' }); }}>
              <span class="scanhero__frame" aria-hidden="true"><span /><Icon name="barcode" size={44} /></span>
              <b>Escanear el código de barras</b>
              <small>Con la cámara: lo encuentra y lo prepara en un momento.</small>
            </button>
            {camErr && <p class="note small" role="alert">{camErr}</p>}
            <div class="ways">
              <Way icon="image" title="Foto del código" sub="Elige o haz una foto" onClick={() => codeFile.current?.click()} />
              {labelOk && <Way icon="label" title="Leer la etiqueta" sub="Claude lee las fotos del envase" onClick={() => setView({ v: 'label' })} tone="know" />}
              <Way icon="paste" title="Pegar ingredientes" sub="O el texto de la ficha de una tienda" onClick={() => setView({ v: 'paste' })} />
              <Way icon="keyboard" title="Escribir el código" sub="Los números bajo las barras" onClick={() => setView({ v: 'code' })} />
              <Way icon="upload" title="Importar una lista" sub="Varios productos de una vez" onClick={() => setView({ v: 'import' })} />
            </div>
            <input ref={codeFile} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onCodePhoto((e.target as HTMLInputElement).files?.[0])} />
            <DemoCodes onPick={(c) => { haptic('medium'); byCode(c); }} />
          </div>
        )}
        {view.v === 'camera' && <Camera onCode={(c, photo) => byCode(c, photo)} onFail={(m) => { setCamErr(m); setView({ v: 'menu' }); }} onClose={() => setView({ v: 'menu' })} />}
        {view.v === 'busy' && <div class="busy" aria-live="polite"><Fina stage={2} mood="explorando" size={110} /><p>{view.text}</p><span class="dots" aria-hidden="true"><i /><i /><i /></span></div>}
        {view.v === 'code' && <CodeEntry onCode={byCode} />}
        {view.v === 'import' && <ImportList onClose={onClose} />}
        {view.v === 'paste' && <Paste onDone={(d) => setView({ v: 'review', d })} />}
        {view.v === 'label' && <Label onDone={(d) => setView({ v: 'review', d })} />}
        {view.v === 'review' && <Review key={view.d.ean ?? 'x'} d0={view.d} note={view.note} missing={view.missing} labelOk={!!labelOk} onSaved={(id, name) => setView({ v: 'saved', id, name })} />}
        {view.v === 'saved' && <Saved id={view.id} name={view.name} again={() => setView({ v: 'menu' })} onClose={onClose} />}
      </div>
    </div>
  );
}

function Way({ icon, title, sub, onClick, tone }: { icon: IconName; title: string; sub: string; onClick: () => void; tone?: string }) {
  return <button class={`way ${tone ? 'way--' + tone : ''}`} onClick={onClick}><span class="way__icon"><Icon name={icon} size={22} /></span><span><b>{title}</b><small>{sub}</small></span></button>;
}

function DemoCodes({ onPick }: { onPick: (c: string) => void }) {
  return (
    <details class="democodes" open={platform() === 'artifact'}>
      <summary>¿No tienes un producto a mano? Prueba con un código de ejemplo</summary>
      <p class="small muted">Productos inventados. Toca uno o escanéalo con la cámara desde otra pantalla.</p>
      <ul class="democodes__list">
        {DEMO_PRODUCTS.map((p) => (
          <li key={p.ean}><button onClick={() => onPick(p.ean)} aria-label={`Usar el código de ejemplo de ${p.name}`}>
            <span class="democodes__bars" dangerouslySetInnerHTML={{ __html: ean13Svg(p.ean, 180, 78) }} />
            <span class="small">{p.name}</span>
          </button></li>
        ))}
      </ul>
    </details>
  );
}

// ---------- cámara en vivo ----------
function Camera({ onCode, onFail, onClose }: { onCode: (c: string, photo?: string) => void; onFail: (m: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [live, setLive] = useState(false);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [hint, setHint] = useState('Centra el código de barras en el recuadro');
  const stream = useRef<MediaStream | null>(null);
  const stopAll = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  useEffect(() => {
    let alive = true, busy = false, timer = 0, since = Date.now();
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw { name: 'NotFoundError' };
        const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (!alive) return st.getTracks().forEach((t) => t.stop());
        stream.current = st;
        const v = video.current!; v.srcObject = st; await v.play().catch(() => {});
        setLive(true);
        const caps: any = st.getVideoTracks()[0]?.getCapabilities?.();
        if (caps?.torch) setTorch(false);
        await detector();
        timer = window.setInterval(async () => {
          if (busy || !alive || v.readyState < 2) return; busy = true;
          try {
            const c = await readCode(v);
            if (c && alive) {
              alive = false; clearInterval(timer); haptic('success');
              stopAll(); onCode(c); return;
            }
            if (Date.now() - since > 9000) setHint('Acerca un poco más y evita reflejos. Si no lo lee, usa «Foto del código».');
          } catch { /* fotograma */ } finally { busy = false; }
        }, 220);
      } catch (e: any) {
        if (!alive) return;
        stopAll();
        onFail(e?.name === 'NotAllowedError' ? 'La cámara en vivo no está disponible aquí o no se ha dado permiso. Usa «Foto del código» o escribe los números.' : e?.name === 'NotFoundError' ? 'No encuentro una cámara en este dispositivo. Usa «Foto del código» o escribe los números.' : 'No se ha podido abrir la cámara. Usa «Foto del código» o escribe los números.');
      }
    })();
    return () => { alive = false; clearInterval(timer); stopAll(); };
  }, []);
  const toggleTorch = async () => { const t: any = stream.current?.getVideoTracks()[0]; try { await t?.applyConstraints({ advanced: [{ torch: !torch }] }); setTorch(!torch); } catch { setTorch(null); } };
  return (
    <div class="cam">
      <video ref={video} playsInline muted class="cam__video" aria-label="Vista de la cámara" />
      <div class="cam__shade" aria-hidden="true"><div class="cam__frame"><i /><i /><i /><i />{live && <span class="cam__line" />}</div></div>
      <div class="cam__top">
        <button class="iconbtn iconbtn--dark" aria-label="Cerrar la cámara" onClick={() => { stopAll(); onClose(); }}><Icon name="close" size={22} /></button>
        <span class={`cam__live ${live ? 'is-on' : ''}`}>{live ? 'Cámara activa' : 'Abriendo la cámara…'}</span>
        {torch !== null ? <button class="iconbtn iconbtn--dark" aria-pressed={torch} aria-label="Linterna" onClick={toggleTorch}><Icon name="torch" size={20} /></button> : <span style={{ width: '44px' }} />}
      </div>
      <p class="cam__hint" aria-live="polite">{hint}</p>
    </div>
  );
}

function CodeEntry({ onCode }: { onCode: (c: string) => void }) {
  const [c, setC] = useState('');
  const ok = isValidEan(c);
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); if (ok) onCode(c); }}>
      <p>Escribe los números que aparecen bajo las barras (8 o 13 cifras).</p>
      <input class="bigcode" inputMode="numeric" autoComplete="off" aria-label="Código de barras" value={c} onInput={(e) => setC((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 14))} placeholder="8 4 1 2 3 4 5 …" autoFocus />
      {c.length >= 8 && !ok && <p class="small bad">Ese código no es válido. Revisa la última cifra.</p>}
      <button class="btn btn--primary btn--block" disabled={!ok}>Buscar</button>
    </form>
  );
}

function Paste({ onDone }: { onDone: (d: Draft) => void }) {
  const [t, setT] = useState('');
  const run = () => {
    const url = t.match(/https?:\/\/\S+/)?.[0] ?? null;
    const commas = (t.match(/,/g) ?? []).length;
    if (!url && commas >= 4 && t.length < 4000 && !/\n.*\n.*\n.*\n/.test(t)) return onDone(blank({ inci: t.replace(/^\s*(ingredients|ingredientes|inci)\s*:\s*/i, '').trim(), source: 'manual' }));
    const x = extractFromPageText(t, url);
    onDone(blank({ name: x.name ?? '', inci: x.inci ?? '', sizeText: x.sizeText ?? undefined, paoMonths: x.paoMonths ?? undefined, ean: x.ean ?? undefined, store: x.store ?? storeFromUrl(url) ?? undefined, storeUrl: url?.startsWith('https://') ? url : undefined, source: url ? 'tienda' : 'manual', warnings: x.warnings }));
  };
  return (
    <div class="stack">
      <p>Pega la lista de ingredientes del envase, o copia toda la ficha del producto de la web de la tienda (Druni, Primor, Sephora…) y pégala aquí, con el enlace si quieres.</p>
      <textarea rows={9} value={t} onInput={(e) => setT((e.target as HTMLTextAreaElement).value)} placeholder="Aqua, Glycerin, Niacinamide, …" aria-label="Texto pegado" autoFocus />
      <button class="btn btn--primary btn--block" disabled={t.trim().length < 10} onClick={run}>Analizar</button>
    </div>
  );
}

function Label({ onDone }: { onDone: (d: Draft) => void }) {
  const inp = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (fl: FileList | null) => {
    const files = [...(fl ?? [])].slice(0, 4);
    if (!files.length) return;
    setBusy(true); setErr(null);
    let photo: string | undefined; try { photo = await toJpeg(files[0], 480, true); } catch { /* sin foto */ }
    try {
      const x = await extractFromPhotos(files);
      haptic('success');
      onDone(blank({ name: x.name ?? '', brand: x.brand ?? '', inci: x.inci ?? '', paoMonths: x.paoMonths ?? undefined, expiresAt: x.expiresAt ?? undefined, photo, source: 'etiqueta', warnings: x.warnings }));
    } catch (e: any) { setErr(errorText(e?.code)); setBusy(false); }
  };
  if (busy) return <div class="busy" aria-live="polite"><Fina stage={2} mood="explorando" size={110} /><p>Leyendo la etiqueta…</p><span class="dots" aria-hidden="true"><i /><i /><i /></span></div>;
  return (
    <div class="stack">
      <div class="label-howto">
        <span class="label-howto__art" aria-hidden="true"><Icon name="label" size={40} /></span>
        <ol><li><b>Frontal:</b> nombre y marca (será la foto del producto).</li><li><b>Trasera:</b> la lista de ingredientes entera, nítida.</li><li>El símbolo del tarro abierto (12M) o la caducidad, si se ven.</li></ol>
      </div>
      <p class="note small">Las fotos del envase se envían a Claude para leerlas con tu cuenta. No incluyas tu cara ni datos personales. Revisa siempre lo leído antes de guardar.</p>
      {err && <p class="note note--bad small" role="alert">{err}</p>}
      <button class="btn btn--primary btn--block" onClick={() => inp.current?.click()}><Icon name="camera" size={18} />Hacer o elegir fotos (hasta 4)</button>
      <input ref={inp} type="file" accept="image/*" multiple hidden onChange={(e) => go((e.target as HTMLInputElement).files)} />
    </div>
  );
}

// ---------- revisión ----------
function Review({ d0, note, missing, labelOk, onSaved }: { d0: Draft; note?: string; missing?: boolean; labelOk: boolean; onSaved: (id: string, name: string) => void }) {
  const { s, set, openProduct } = useApp();
  const [d, setD] = useState<Draft>(d0);
  const [reading, setReading] = useState<string | null>(null);
  const cmp = d.inci.trim() ? safeCompare(s, d.inci) : null;
  const [slots, setSlots] = useState<Slot[]>([]);
  const [opened, setOpened] = useState(true);
  const best = cmp?.best.usage.slot;
  useEffect(() => { if (best && !slots.length) setSlots([best]); }, [best]);
  const dup = d.ean ? s.inventory.find((i) => i.ean === d.ean && i.status !== 'terminado') : null;
  const front = useRef<HTMLInputElement>(null), labelIn = useRef<HTMLInputElement>(null);
  const cat = inferCategory(d.name, d.inci);
  const f = (k: keyof Draft) => (e: Event) => setD({ ...d, [k]: (e.target as HTMLInputElement).value });

  const readLabel = async (fl: FileList | null) => {
    const files = [...(fl ?? [])].slice(0, 4); if (!files.length) return;
    setReading('Leyendo la etiqueta…');
    try {
      const x = await extractFromPhotos(files);
      let photo = d.photo; if (!photo) try { photo = await toJpeg(files[0], 480, true); } catch { /* nada */ }
      setD({ ...d, name: d.name || x.name || '', brand: d.brand || x.brand || '', inci: x.inci || d.inci, paoMonths: d.paoMonths ?? x.paoMonths ?? undefined, expiresAt: d.expiresAt ?? x.expiresAt ?? undefined, photo, warnings: x.warnings, source: d.source === 'manual' ? 'etiqueta' : d.source });
      haptic('success');
    } catch (e: any) { setD({ ...d, warnings: [errorText(e?.code)] }); }
    setReading(null);
  };
  const save = async () => {
    const id = uid(), today = todayISO();
    let photoId: string | undefined;
    if (d.photo) { photoId = uid(); try { await putPhoto({ id: photoId, kind: 'producto', date: today, dataUrl: d.photo }); } catch { photoId = undefined; } }
    const name = d.name.trim() || 'Producto sin nombre';
    const it: InventoryItem = { id, name, brand: d.brand.trim(), inci: d.inci.trim(), ean: d.ean, sizeText: d.sizeText, paoMonths: d.paoMonths, expiresAt: d.expiresAt, imageUrl: d.imageUrl, photoId, prescribed: false, status: opened ? 'en uso' : 'sin abrir', openedAt: opened ? today : undefined, category: cat, pack: inferPack(name, cat), addedAt: today, source: d.source, sourceUrl: d.sourceUrl, store: d.store, storeUrl: d.storeUrl, example: d.example };
    set((x) => ({ ...x, inventory: [it, ...x.inventory], routine: [...x.routine, ...slots.map((k) => ({ id: uid(), itemId: id, slot: k, days: [] }))] }));
    if (d.ean && !d.example && it.inci) saveLocal({ ean: d.ean, name, brand: it.brand, inci: it.inci, sizeText: it.sizeText, paoMonths: it.paoMonths, imageUrl: it.imageUrl, storeUrl: it.storeUrl, store: it.store, source: 'propio', updatedAt: new Date().toISOString() });
    haptic('medium');
    onSaved(id, name);
  };

  if (reading) return <div class="busy"><Fina stage={2} mood="explorando" size={110} /><p>{reading}</p><span class="dots" aria-hidden="true"><i /><i /><i /></span></div>;
  const preview: Pick<InventoryItem, 'name' | 'inci' | 'brand' | 'category' | 'pack'> = { name: d.name, inci: d.inci, brand: d.brand, category: cat };
  return (
    <div class="stack review">
      {note && <p class="note small">{note}</p>}
      {dup && <p class="note small">Ya tienes este producto en el armario. <button class="linkbtn" onClick={() => openProduct(dup.id)}>Abrir su ficha</button></p>}
      <div class="review__head">
        <button class="review__img" onClick={() => front.current?.click()} aria-label="Hacer una foto del frente del producto">
          {d.photo ? <img src={d.photo} alt="" /> : d.imageUrl && platform() !== 'artifact' ? <img src={d.imageUrl} alt="" referrerpolicy="no-referrer" /> : <PackArt item={preview} size={112} />}
          <span class="product__cam"><Icon name="camera" size={16} /></span>
        </button>
        <input ref={front} type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const fl = (e.target as HTMLInputElement).files?.[0]; if (fl) setD({ ...d, photo: await toJpeg(fl, 480, true) }); }} />
        <div class="grow">
          {d.ean && <p class="small muted mono">{d.ean}{d.example ? ' · ejemplo' : ''}</p>}
          <p class="small muted">{CATEGORY_LABEL[cat]}</p>
          {d.photo ? <p class="small">Esta será la imagen del producto.</p> : <button class="btn btn--small btn--secondary" onClick={() => front.current?.click()}><Icon name="camera" size={16} />Foto del frente</button>}
          {!d.photo && <p class="small muted">{d.imageUrl && platform() !== 'artifact' ? 'Imagen de Open Beauty Facts.' : 'Mientras, lo verás con este dibujo.'}</p>}
        </div>
      </div>
      <div class="fields">
        <label class="field"><span>Nombre</span><input value={d.name} onInput={f('name')} placeholder="Sérum de vitamina C" /></label>
        <label class="field"><span>Marca</span><input value={d.brand} onInput={f('brand')} /></label>
        <label class="field"><span>Ingredientes (INCI)</span><textarea rows={4} value={d.inci} onInput={f('inci')} placeholder="Aqua, Glycerin, …" /></label>
      </div>
      {!d.inci.trim() && d.ean && platform() !== 'artifact' && (
        <section class="card complete">
          <h3>Complétalo en un minuto</h3>
          <ol class="complete__steps small">
            <li><a class="btn btn--small btn--secondary" href={webSearchUrl(d.ean, d.name)} target="_blank" rel="noopener"><Icon name="search" size={16} />Buscar este código en la web</a></li>
            <li>Abre la ficha de una tienda que muestre los ingredientes y copia la lista.</li>
            <li>Pégala en «Ingredientes (INCI)». Si tienes la caja, {isIOS() ? <>mantén pulsado el campo y elige <b>Escanear texto</b> para leerla con la cámara</> : 'también puedes escribirla desde el envase'}.</li>
          </ol>
          {missing && <p class="small muted">Si me lo mandas en el chat de Claude, lo añado al catálogo de afina skin.</p>}
        </section>
      )}
      {!d.inci.trim() && (
        <div class="ways ways--inline">
          {labelOk && <Way icon="label" title="Leer la etiqueta" sub="Fotos del envase" tone="know" onClick={() => labelIn.current?.click()} />}
          <Way icon="paste" title="Pegar desde la tienda" sub="Pega en el campo de arriba" onClick={() => (document.querySelector('.review textarea') as HTMLTextAreaElement)?.focus()} />
        </div>
      )}
      <input ref={labelIn} type="file" accept="image/*" multiple hidden onChange={(e) => readLabel((e.target as HTMLInputElement).files)} />
      {d.warnings.length > 0 && <ul class="note small warnlist">{d.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}

      {cmp && (
        <>
          <section class="card"><h3>Nota con tu rutina</h3><SlotScores cmp={cmp} chosen={slots} /></section>
          <NeedCard s={s} cand={{ id: 'nuevo', name: d.name, inci: d.inci, ean: d.ean, warnings: d.warnings }} cmp={cmp} />
        </>
      )}

      <section class="card">
        <h3>¿Cuándo lo usas?</h3>
        <div class="slotpick">
          {(['AM', 'PM'] as Slot[]).map((k) => <button key={k} class={`slotbtn slotbtn--${k} ${slots.includes(k) ? 'is-on' : ''}`} aria-pressed={slots.includes(k)} onClick={() => setSlots(slots.includes(k) ? slots.filter((x) => x !== k) : [...slots, k])}><Icon name={k === 'AM' ? 'sun' : 'moon'} size={22} /><span>{k === 'AM' ? 'Mañana' : 'Noche'}</span>{k === best && <small>encaja mejor</small>}<span class="slotbtn__tick" aria-hidden="true"><Icon name="check" size={14} /></span></button>)}
        </div>
        <label class="check"><input type="checkbox" checked={opened} onChange={(e) => setOpened((e.target as HTMLInputElement).checked)} /><span>Ya está abierto <small class="muted">(cuenta la fecha desde hoy)</small></span></label>
      </section>
      <button class="btn btn--primary btn--block" onClick={save}>{slots.length ? `Guardar y añadir a ${slots.map((k) => (k === 'AM' ? 'la mañana' : 'la noche')).join(' y ')}` : 'Guardar en el armario'}</button>
    </div>
  );
}

function Saved({ id, name, again, onClose }: { id: string; name: string; again: () => void; onClose: () => void }) {
  const { s, openProduct } = useApp();
  const it = s.inventory.find((i) => i.id === id);
  const live = s.inventory.filter((i) => i.status !== 'terminado' && !i.example).length;
  return (
    <div class="saved">
      <div class="saved__img">{it && <ProductImage item={it} size={128} round={26} />}<span class="saved__check" aria-hidden="true"><Icon name="check" size={20} /></span></div>
      <h2>{name}</h2>
      <p class="muted">Ya está en tu armario{s.routine.some((r) => r.itemId === id) ? ' y en tu rutina' : ''}.</p>
      {live > 0 && live < 3 && <p class="small">Primeros pasos: {live} de 3 productos escaneados.</p>}
      <div class="actions">
        <button class="btn btn--primary" onClick={again}><Icon name="barcode" size={18} />Escanear otro</button>
        <button class="btn btn--secondary" onClick={() => { onClose(); openProduct(id); }}>Ver la ficha</button>
        <button class="btn btn--ghost" onClick={onClose}>Listo</button>
      </div>
    </div>
  );
}

// ---------- importar varios productos de una vez (lista preparada en el chat de Claude) ----------
interface ImportRow { name: string; brand?: string; inci?: string; ean?: string; sizeText?: string; paoMonths?: number; slots?: Slot[]; status?: InventoryItem['status']; openedAt?: string; prescribed?: boolean }
export function parseImport(text: string): { rows: ImportRow[]; error?: string } {
  const t = text.trim();
  if (!t) return { rows: [] };
  try {
    const j = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1) || t);
    const arr: any[] = Array.isArray(j) ? j : Array.isArray(j?.products) ? j.products : [];
    const rows = arr.filter((x) => x && typeof x.name === 'string' && x.name.trim()).map((x) => ({
      name: String(x.name).trim(), brand: x.brand ? String(x.brand).trim() : '', inci: x.inci ? String(x.inci).trim() : '',
      ean: x.ean && isValidEan(String(x.ean)) ? String(x.ean) : undefined, sizeText: x.sizeText ? String(x.sizeText) : undefined,
      paoMonths: Number(x.paoMonths) > 0 && Number(x.paoMonths) <= 60 ? Number(x.paoMonths) : undefined,
      slots: Array.isArray(x.slots) ? (x.slots.filter((k: any) => k === 'AM' || k === 'PM') as Slot[]) : [],
      status: ['en uso', 'sin abrir', 'terminado'].includes(x.status) ? x.status : undefined,
      openedAt: typeof x.openedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.openedAt) ? x.openedAt : undefined,
      prescribed: !!x.prescribed,
    }));
    return rows.length ? { rows } : { rows: [], error: 'La lista no tiene productos con nombre.' };
  } catch { return { rows: [], error: 'No reconozco el formato. Pega la lista tal cual te la preparé, empezando por [ y terminando por ].' }; }
}

function ImportList({ onClose }: { onClose: () => void }) {
  const { s, set, toast, go } = useApp();
  const [t, setT] = useState('');
  const { rows, error } = parseImport(t);
  const key = (x: { name: string; brand?: string; ean?: string }) => x.ean || `${x.brand ?? ''}|${x.name}`.toLowerCase();
  const have = new Set(s.inventory.filter((i) => i.status !== 'terminado').map(key));
  const fresh = rows.filter((r) => !have.has(key(r)));
  const add = () => {
    const today = todayISO();
    const items: InventoryItem[] = []; const recs: AppState['routine'] = [];
    for (const r of fresh) {
      const id = uid(); const cat = inferCategory(r.name, r.inci ?? '');
      const inUse = (r.slots?.length ?? 0) > 0;
      items.push({ id, name: r.name, brand: r.brand ?? '', inci: r.inci ?? '', ean: r.ean, sizeText: r.sizeText, paoMonths: r.paoMonths, prescribed: !!r.prescribed, status: r.status ?? (inUse ? 'en uso' : 'sin abrir'), openedAt: r.openedAt ?? (inUse ? today : undefined), category: cat, pack: inferPack(r.name, cat), addedAt: today, source: 'manual' });
      for (const k of r.slots ?? []) recs.push({ id: uid(), itemId: id, slot: k, days: [] });
      if (r.ean && r.inci) saveLocal({ ean: r.ean, name: r.name, brand: r.brand, inci: r.inci, sizeText: r.sizeText, paoMonths: r.paoMonths, source: 'propio', updatedAt: new Date().toISOString() });
    }
    set((x) => ({ ...x, examples: false, inventory: [...items, ...x.inventory.filter((i) => !x.examples || !i.example)], routine: [...x.routine.filter((r) => !x.examples || x.inventory.find((i) => i.id === r.itemId && !i.example)), ...recs] }));
    haptic('success');
    toast({ title: `${items.length} ${items.length === 1 ? 'producto añadido' : 'productos añadidos'}`, sub: recs.length ? `${recs.length} pasos en tu rutina` : undefined, icon: 'jar' });
    onClose(); go('armario');
  };
  return (
    <div class="stack">
      <p>Pega aquí la lista de tus productos que te he preparado en el chat de Claude. Se añaden a tu armario y, si lo indica la lista, a tu mañana o tu noche.</p>
      {s.examples && <p class="note small">Al importar se quitan los productos de ejemplo.</p>}
      <textarea rows={8} value={t} onInput={(e) => setT((e.target as HTMLTextAreaElement).value)} placeholder='[{"name": "…", "brand": "…", "inci": "…"}]' aria-label="Lista de productos" />
      {error && <p class="small bad" role="alert">{error}</p>}
      {rows.length > 0 && (
        <ul class="mini-list importlist">
          {rows.map((r) => <li key={key(r)} class={have.has(key(r)) ? 'is-dup' : ''}><span class="grow"><b>{r.name}</b><small class="muted">{[r.brand, r.slots?.length ? r.slots.map((k) => (k === 'AM' ? 'mañana' : 'noche')).join(' y ') : 'sin rutina', r.inci ? 'con ingredientes' : 'sin ingredientes', have.has(key(r)) ? 'ya lo tienes' : ''].filter(Boolean).join(' · ')}</small></span></li>)}
        </ul>
      )}
      <button class="btn btn--primary btn--block" disabled={!fresh.length} onClick={add}>{fresh.length ? `Añadir ${fresh.length} ${fresh.length === 1 ? 'producto' : 'productos'}` : 'Añadir'}</button>
    </div>
  );
}
