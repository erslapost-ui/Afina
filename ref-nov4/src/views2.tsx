import { useEffect, useState } from 'preact/hooks';
import { analyzeInci } from '../../engine/src/families';
import { CONCERN_CODES, DIAGNOSES, DISCLAIMER, OBJECTIVES, SAMPLE_INCI } from './catalog';
import { ACTIVE_FAMILIES, familyLabel, safeCompare, SLOT_LABEL } from './scoring';
import { clearPhotos, deletePhoto, downscale, listPhotos, putPhoto, todayISO, uid, type AppState, type InventoryItem, type PhotoRec } from './store';
import { Breakdown, RuleCard, Score, Section, Tag } from './ui';
import { PhotoFill } from './photofill';
import { BarcodeScan } from './barcode';
import { lookup, lookupErrorText } from './products';
import { ENGINE_VERSION } from '../../engine/src/engine';
import { platform } from './platform';
import { extractFromPageText } from '../../engine/src/pagetext';

type Setter = (fn: (s: AppState) => AppState) => void;

// ======================= ESCÁNER =======================

export function Scanner({ s, onAdd }: { s: AppState; onAdd: (d: Partial<InventoryItem>) => void }) {
  const [name, setName] = useState('');
  const [inci, setInci] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [extra, setExtra] = useState<Partial<InventoryItem>>({});
  const [warn, setWarn] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [looking, setLooking] = useState('');

  const onCode = async (ean: string) => {
    setScanning(false);
    setLooking(ean);
    const r = await lookup(ean);
    setLooking('');
    if (r.status === 'found') {
      setName(r.product.name ?? '');
      setInci(r.product.inci ?? '');
      setExtra({ ean, brand: r.product.brand, sizeText: r.product.sizeText, paoMonths: r.product.paoMonths, imageUrl: r.product.imageUrl });
      setWarn(r.warnings);
    } else {
      setExtra({ ean });
      setWarn([r.status === 'not_found' ? 'Este código no está en Open Beauty Facts. Pega la lista de ingredientes o el texto de la ficha.' : lookupErrorText[r.reason]]);
    }
  };
  if (scanning) return <BarcodeScan onCode={onCode} onCancel={() => setScanning(false)} />;
  // Si se pega la ficha entera, me quedo con la lista de ingredientes.
  const page = inci.includes('\n') || inci.length > 1500 ? extractFromPageText(inci) : null;
  const list = page?.inci && page.inci.length < inci.trim().length - 20 ? page.inci : inci;
  const fromPage = list !== inci;
  const res = list.trim() ? safeCompare(s, list) : null;
  const best = res?.best;
  const other = res && best ? res.bySlot[best.usage.slot === 'AM' ? 'PM' : 'AM'] : null;
  const ings = list.trim() ? analyzeInci(list) : [];

  const loadExample = (k: number) => {
    setExtra({});
    setWarn([]);
    setName(SAMPLE_INCI[k].name + ' (ejemplo)');
    setInci(SAMPLE_INCI[k].inci);
  };

  return (
    <>
      <div class="page-head">
        <h1>Comprobar un producto</h1>
        <p class="muted">Pega la lista de ingredientes del envase. La nota indica si encaja en tu rutina y tus objetivos, no si el producto es bueno o malo.</p>
      </div>
      <div class="form">
        <button class="btn btn--primary" onClick={() => setScanning(true)} disabled={!!looking}>{looking ? `Buscando ${looking}…` : 'Escanear código de barras'}</button>
        <details class="pf-more">
        <summary>Leer una foto del envase (más lento)</summary>
        <PhotoFill compact onResult={(r) => {
          if (r.inci) setInci(r.inci);
          if (r.name) setName(r.name);
          setExtra({ brand: r.brand ?? undefined, paoMonths: r.paoMonths ?? undefined, expiresAt: r.expiresAt ?? undefined });
          setWarn(r.inci ? r.warnings : ['No se ve la lista de ingredientes en las fotos. Haz una foto de la parte trasera.', ...r.warnings]);
        }} />
        </details>
        {warn.length > 0 && <div class="note small"><b>Revisa la lista leída</b><ul class="tight">{warn.map((w) => <li key={w}>{w}</li>)}</ul></div>}
        <label for="sc-name">Nombre (opcional)</label>
        <input id="sc-name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <label for="sc-inci">Ingredientes o texto de la ficha</label>
        <textarea id="sc-inci" rows={5} class="mono" value={inci} onInput={(e) => setInci((e.target as HTMLTextAreaElement).value)} placeholder="Aqua, Glycerin, Niacinamide, …" />
        <div class="chips chips--small">
          <span class="muted">Probar con:</span>
          {[6, 5, 1].map((k) => (
            <button class="chip" key={k} onClick={() => loadExample(k)}>{SAMPLE_INCI[k].name}</button>
          ))}
        </div>
        <p class="muted small">El escaneo por código de barras llegará en la versión instalable.</p>
      </div>

      {fromPage && <p class="note small">He tomado la lista de ingredientes del texto pegado ({ings.length} ingredientes). Revísala en «Ingredientes» más abajo.</p>}
      {inci.trim() && !best && <p class="note">No he podido leer la lista. Separa los ingredientes con comas.</p>}

      {best && other && (
        <>
          <div class="verdict">
            <Score value={best.score} size="lg" />
            <div>
              <p class="verdict__when">Mejor por la {best.usage.slot === 'AM' ? 'mañana' : 'noche'}</p>
              <p class="muted">
                {SLOT_LABEL[other.usage.slot]}: {other.score}/10 · {ings.length} ingredientes leídos
              </p>
            </div>
          </div>
          <Breakdown e={best} />
          {best.triggered.length > 0 && (
            <Section title="Por qué baja">
              <ul class="rules">{best.triggered.map((t) => <RuleCard t={t} key={t.ruleId} />)}</ul>
            </Section>
          )}
          {best.contributions.length > 0 && (
            <Section title="Qué aporta a tus objetivos">
              <ul class="kv">
                {best.contributions.map((c) => (
                  <li key={c.objective}>
                    <span>{OBJECTIVES[c.objective]?.label}</span>
                    <span class="muted">
                      {familyLabel(c.family)} · <span class="mono">{c.ingredient}</span> en posición {c.index + 1} · {c.evidenceUrl ? <a href={c.evidenceUrl} target="_blank" rel="noopener">evidencia {c.grade}</a> : `evidencia ${c.grade}`}
                    </span>
                  </li>
                ))}
              </ul>
              <p class="muted small">Cuanto más arriba está un ingrediente en la lista, más pesa. La letra indica la evidencia de ese activo para ese objetivo: A estudio en personas, C consenso, D inferencia.</p>
            </Section>
          )}
          <Section title="Ingredientes" aside={<button class="btn btn--small btn--ghost" onClick={() => setShowAll(!showAll)}>{showAll ? 'Solo activos' : 'Ver todos'}</button>}>
            <ol class="inci">
              {ings
                .filter((i) => showAll || i.families.some((f) => ACTIVE_FAMILIES.has(f) || f === 'fragrance' || f === 'denat_alcohol'))
                .map((i) => (
                  <li key={i.index}>
                    <span class="inci__pos">{i.index + 1}</span>
                    <span class="mono">{i.name}</span>
                    <span class="inci__fam">{i.families.map(familyLabel).join(', ')}</span>
                  </li>
                ))}
            </ol>
          </Section>
          <button class="btn btn--primary btn--block" onClick={() => onAdd({ ...extra, name: name.replace(/ \(ejemplo\)$/, '') || page?.name || 'Producto sin nombre', inci: list, sizeText: page?.sizeText ?? extra.sizeText, paoMonths: page?.paoMonths ?? extra.paoMonths })}>
            Añadir al inventario
          </button>
        </>
      )}
    </>
  );
}

// ======================= FOTOS =======================

const PHOTO_CHECKS = ['Cara limpia, sin maquillaje', 'Sin flash', 'Cara centrada y de frente', 'Misma distancia que la vez anterior'];

export function Photos({ s, set }: { s: AppState; set: Setter }) {
  const [photos, setPhotos] = useState<PhotoRec[]>([]);
  const [light, setLight] = useState<'natural' | 'interior'>('natural');
  const [checks, setChecks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [pick, setPick] = useState<string[]>([]);

  useEffect(() => {
    listPhotos().then(setPhotos);
  }, []);

  if (!s.consent.photos) {
    return (
      <div class="empty">
        <h1>Diario de fotos</h1>
        <p>Para guardar fotos de tu cara necesitamos tu permiso. Se quedan en este dispositivo y puedes borrarlas cuando quieras.</p>
        <button class="btn btn--primary" onClick={() => set((x) => ({ ...x, consent: { ...x.consent, photos: true, at: new Date().toISOString() } }))}>
          Acepto guardar fotos en este dispositivo
        </button>
      </div>
    );
  }

  const onFile = async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!f) return;
    setBusy(true);
    setMsg('');
    try {
      const dataUrl = await downscale(f);
      const ok = await putPhoto({ id: uid(), date: todayISO(), light, dataUrl, checks });
      setPhotos(await listPhotos());
      setChecks([]);
      setMsg(ok ? 'Foto guardada.' : 'Foto guardada solo mientras la página siga abierta: este navegador no permite guardarla.');
    } catch {
      setMsg('No se ha podido abrir la foto. Prueba con otra imagen.');
    }
    setBusy(false);
  };

  const shown = photos.filter((p) => p.light === light);
  const chosen = pick.map((id) => photos.find((p) => p.id === id)).filter(Boolean) as PhotoRec[];
  const togglePick = (id: string) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p.slice(-1), id]));

  return (
    <>
      <div class="page-head">
        <h1>Diario de fotos</h1>
        <p class="muted">Compara siempre fotos con la misma luz. Las fotos no se analizan: sirven para que veas tu evolución.</p>
        <div class="seg" role="tablist">
          <button role="tab" aria-selected={light === 'natural'} class={light === 'natural' ? 'is-on' : ''} onClick={() => { setLight('natural'); setPick([]); }}>Luz natural</button>
          <button role="tab" aria-selected={light === 'interior'} class={light === 'interior' ? 'is-on' : ''} onClick={() => { setLight('interior'); setPick([]); }}>Luz de interior</button>
        </div>
      </div>

      <Section title="Antes de la foto">
        <ul class="checklist">
          {PHOTO_CHECKS.map((c) => {
            const on = checks.includes(c);
            return (
              <li key={c}>
                <label class={`tick ${on ? 'is-on' : ''}`}>
                  <input id={`pc-${c}`} type="checkbox" checked={on} onChange={() => setChecks(on ? checks.filter((x) => x !== c) : [...checks, c])} />
                  <span class="tick__box" aria-hidden="true" />
                  <span class="tick__text">{c}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <label class={`btn btn--primary btn--block ${busy ? 'is-busy' : ''}`} for="photo-input">
          {busy ? 'Guardando…' : `Hacer o elegir foto con luz ${light}`}
        </label>
        <input id="photo-input" type="file" accept="image/*" capture="user" class="visually-hidden" onChange={onFile} />
        {checks.length < PHOTO_CHECKS.length && <p class="muted small">Puedes guardar la foto igualmente; marcar la lista hace que las comparaciones sean más fiables.</p>}
        {msg && <p class="note">{msg}</p>}
      </Section>

      {chosen.length === 2 && (
        <Section title="Comparación" aside={<button class="btn btn--small btn--ghost" onClick={() => setPick([])}>Cerrar</button>}>
          <div class="compare">
            {[...chosen].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
              <figure key={p.id}>
                <img src={p.dataUrl} alt={`Foto del ${p.date}`} />
                <figcaption>{new Date(p.date + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</figcaption>
              </figure>
            ))}
          </div>
        </Section>
      )}

      <Section title={`${shown.length} foto${shown.length === 1 ? '' : 's'} con luz ${light}`}>
        {shown.length === 0 && <p class="muted">Aún no hay fotos con esta luz.</p>}
        {shown.length > 1 && <p class="muted small">Toca dos fotos para compararlas.</p>}
        <div class="gallery">
          {shown.map((p) => (
            <figure key={p.id} class={pick.includes(p.id) ? 'is-picked' : ''}>
              <button onClick={() => togglePick(p.id)} aria-pressed={pick.includes(p.id)}>
                <img src={p.dataUrl} alt={`Foto del ${p.date}`} />
              </button>
              <figcaption>
                {new Date(p.date + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                <button class="link" onClick={async () => { await deletePhoto(p.id); setPhotos(await listPhotos()); setPick(pick.filter((x) => x !== p.id)); }}>Borrar</button>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>
    </>
  );
}

// ======================= PERFIL =======================

export function ProfileView({ s, set, onReset }: { s: AppState; set: Setter; onReset: () => void }) {
  const [avoid, setAvoid] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState('');
  const objectives = s.objectives.map((o) => o.code);

  const setObjectives = (codes: string[]) =>
    set((x) => ({
      ...x,
      objectives: codes.map((code, i) => ({ code, priority: (i + 1) as 1 | 2 | 3 })),
      mode: x.mode === 'acompañamiento' ? x.mode : codes.length ? 'objetivos' : 'mantenimiento',
    }));

  const backup = async () => {
    const text = JSON.stringify(s);
    try {
      await navigator.clipboard.writeText(text);
      setCopied('Copia de seguridad copiada. Pégala en una nota para guardarla. No incluye las fotos.');
    } catch {
      setCopied('Este navegador no permite copiar. La copia está en el cuadro de abajo: selecciónala y cópiala a mano.');
    }
  };

  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const doImport = () => {
    try {
      const data = JSON.parse(importText);
      if (data?.schema !== 1 || !Array.isArray(data?.inventory)) throw new Error('formato');
      set(() => ({ ...data, examples: false }));
      setImportMsg(`Copia importada: ${data.inventory.length} productos y ${data.routine?.length ?? 0} pasos de rutina.`);
      setImportText('');
    } catch {
      setImportMsg('No reconozco ese texto como una copia de seguridad de la app. Pega el texto completo que copiaste.');
    }
  };

  const modeText = { objetivos: 'Objetivos personales', acompañamiento: 'Acompañamiento (diagnóstico declarado)', mantenimiento: 'Mantenimiento' }[s.mode];

  return (
    <>
      <div class="page-head">
        <h1>Perfil</h1>
        <p class="muted">Modo: {modeText}</p>
      </div>

      <Section title="Tu piel">
        <ul class="kv">
          <li><span>Tipo</span><span>{{ dry: 'Seca', oily: 'Grasa', combination: 'Mixta', normal: 'Normal' }[s.profile.skinType ?? 'normal']}</span></li>
          <li><span>Sensible</span><span>{s.profile.sensitive ? 'Sí' : 'No'}</span></li>
          {s.hasDiagnosis === 'si' && (
            <li><span>Diagnóstico declarado</span><span>{(s.profile.declaredDiagnoses ?? []).map((d) => DIAGNOSES.find((x) => x.code === d)?.label).join(', ')}</span></li>
          )}
        </ul>
        <label class="check">
          <input id="pf-sensitive" type="checkbox" checked={!!s.profile.sensitive} onChange={(e) => set((x) => ({ ...x, profile: { ...x.profile, sensitive: (e.target as HTMLInputElement).checked } }))} />
          <span>Mi piel suele reaccionar a productos nuevos</span>
        </label>
      </Section>

      <Section title="Objetivos">
        <p class="muted small">Hasta 3, por orden de importancia.{s.mode === 'acompañamiento' && ' En modo acompañamiento la app no propone objetivos sobre tu diagnóstico; aquí solo eliges objetivos cosméticos.'}</p>
        <div class="chips">
          {CONCERN_CODES.map((c) => {
            const pos = objectives.indexOf(c);
            const on = pos >= 0;
            return (
              <button key={c} class={`chip ${on ? 'is-on' : ''}`} aria-pressed={on} disabled={!on && objectives.length >= 3}
                onClick={() => setObjectives(on ? objectives.filter((x) => x !== c) : [...objectives, c])}>
                {on && <b class="chip__n">{pos + 1}</b>}
                {OBJECTIVES[c].label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Ingredientes que quieres evitar">
        <div class="inline-form">
          <input id="pf-avoid" class="mono" value={avoid} onInput={(e) => setAvoid((e.target as HTMLInputElement).value)} placeholder="p. ej. Parfum" />
          <button class="btn btn--small" disabled={!avoid.trim()} onClick={() => { set((x) => ({ ...x, profile: { ...x.profile, avoidList: [...(x.profile.avoidList ?? []), avoid.trim()] } })); setAvoid(''); }}>
            Añadir
          </button>
        </div>
        <div class="chips">
          {(s.profile.avoidList ?? []).map((a) => (
            <button key={a} class="chip is-on" onClick={() => set((x) => ({ ...x, profile: { ...x.profile, avoidList: (x.profile.avoidList ?? []).filter((y) => y !== a) } }))}>
              <span class="mono">{a}</span> ✕
            </button>
          ))}
        </div>
      </Section>

      <Section title="Privacidad y datos">
        <ul class="kv">
          <li><span>Datos de piel</span><span>{s.consent.health ? 'Permitido' : 'No permitido'}</span></li>
          <li><span>Fotos</span><span>{s.consent.photos ? 'Permitido' : 'No permitido'}</span></li>
        </ul>
        <div class="actions actions--row">
          {s.consent.photos && <button class="btn btn--small" onClick={async () => { await clearPhotos(); set((x) => ({ ...x, consent: { ...x.consent, photos: false } })); }}>Retirar permiso y borrar fotos</button>}
          <button class="btn btn--small" onClick={backup}>Copiar copia de seguridad</button>
          <button class="btn btn--small" onClick={() => setImportMsg(importMsg ? '' : ' ')}>Importar una copia</button>
        </div>
        {copied && (
          <>
            <p class="note">{copied}</p>
            <textarea id="pf-backup" rows={3} class="mono" readOnly value={JSON.stringify(s)} />
          </>
        )}
        {importMsg !== '' && (
          <div class="form">
            <label for="pf-import">Pega aquí la copia de seguridad</label>
            <textarea id="pf-import" rows={3} class="mono" value={importText} onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)} />
            <p class="muted small">Sustituye los datos actuales de este dispositivo. Las fotos no se incluyen.</p>
            <button class="btn btn--small btn--primary" disabled={!importText.trim()} onClick={doImport}>Importar</button>
            {importMsg.trim() && <p class="note small">{importMsg}</p>}
          </div>
        )}
        {!confirmReset ? (
          <button class="btn btn--danger btn--block" onClick={() => setConfirmReset(true)}>Borrar todos mis datos</button>
        ) : (
          <div class="note note--danger">
            <p>Se borrarán inventario, rutina, registros, perfil y fotos de este dispositivo. No se puede deshacer.</p>
            <div class="actions actions--row">
              <button class="btn btn--danger" onClick={onReset}>Borrar todo</button>
              <button class="btn btn--ghost" onClick={() => setConfirmReset(false)}>Cancelar</button>
            </div>
          </div>
        )}
      </Section>
      <p class="note small">{DISCLAIMER}</p>
      <p class="muted small">
        MVP · motor de compatibilidad {ENGINE_VERSION} · {platform() === 'native' ? 'datos guardados en este dispositivo' : 'datos guardados solo en este navegador; haz copias de seguridad'}.
        Datos de productos de <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener">Open Beauty Facts</a> (licencia ODbL) y nombres de ingredientes de CosIng (Comisión Europea).
      </p>
    </>
  );
}
