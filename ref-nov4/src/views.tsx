import { useMemo, useState } from 'preact/hooks';
import type { Slot, Weekday } from '../../engine/src/types';
import { REACTIONS } from './catalog';
import { ACTIVE_FAMILIES, activesOf, familyLabel, safeCompare, scoreStep, SLOT_LABEL } from './scoring';
import { daysUntil, todayISO, uid, useByDate, weekdayOf, type AppState, type InventoryItem, type RoutineStepRec } from './store';
import { DayPicker, daysText, RuleCard, Score, Section, Tag } from './ui';
import { Flags } from './onboarding';
import { PhotoFill } from './photofill';
import { BarcodeScan } from './barcode';
import { lookup, lookupErrorText, saveLocal } from './products';
import { extractFromPageText, storeFromUrl } from '../../engine/src/pagetext';
import type { Extracted } from './extract';
import { analyzeInci } from '../../engine/src/families';

type Setter = (fn: (s: AppState) => AppState) => void;

// ======================= HOY =======================

export function Today({ s, set, go }: { s: AppState; set: Setter; go: (t: string) => void }) {
  const today = todayISO();
  const wd = weekdayOf();
  const log = s.logs[today] ?? { done: [] };
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  const todaySteps = s.routine.filter((st) => (st.days.length === 0 || st.days.includes(wd)) && items.get(st.itemId)?.status !== 'terminado');

  const toggle = (id: string) =>
    set((x) => {
      const l = x.logs[today] ?? { done: [] };
      const done = l.done.includes(id) ? l.done.filter((d) => d !== id) : [...l.done, id];
      return { ...x, logs: { ...x.logs, [today]: { ...l, done } } };
    });
  const react = (r: string) => set((x) => ({ ...x, logs: { ...x.logs, [today]: { ...(x.logs[today] ?? { done: [] }), reaction: r } } }));

  const actives = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const st of todaySteps) {
      if (!log.done.includes(st.id)) continue;
      const it = items.get(st.itemId)!;
      for (const f of activesOf(it.inci)) if (ACTIVE_FAMILIES.has(f)) out.set(f, [...(out.get(f) ?? []), it.name]);
    }
    return [...out];
  }, [log.done.join(), s.inventory, s.routine]);

  const expiring = s.inventory
    .filter((i) => i.status !== 'terminado')
    .map((i) => ({ i, d: useByDate(i) }))
    .filter((x) => x.d && daysUntil(x.d) <= 30)
    .sort((a, b) => a.d!.localeCompare(b.d!));

  const last7 = Array.from({ length: 7 }, (_, k) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - k));
    const iso = todayISO(d);
    const w = weekdayOf(d);
    const planned = s.routine.filter((st) => st.days.length === 0 || st.days.includes(w)).length;
    const done = (s.logs[iso]?.done ?? []).length;
    return { iso, w, planned, done };
  });

  const done = todaySteps.filter((st) => log.done.includes(st.id)).length;

  return (
    <>
      <div class="today-head">
        <p class="eyebrow">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>
          {done} de {todaySteps.length} pasos hechos
        </h1>
        <div class="week" aria-label="Últimos 7 días">
          {last7.map((d) => (
            <span key={d.iso} class={`week__d ${d.iso === today ? 'is-today' : ''}`}>
              <span class="week__ring" style={{ '--p': d.planned ? Math.min(1, d.done / d.planned) : 0 } as any} />
              <small>{'LMXJVSD'[d.w]}</small>
            </span>
          ))}
        </div>
      </div>

      {todaySteps.length === 0 && (
        <div class="empty">
          <p>Hoy no tienes pasos en la rutina.</p>
          <button class="btn btn--primary" onClick={() => go('rutina')}>Montar mi rutina</button>
        </div>
      )}

      {(['AM', 'PM'] as Slot[]).map((slot) => {
        const list = todaySteps.filter((st) => st.slot === slot);
        if (!list.length) return null;
        return (
          <Section title={SLOT_LABEL[slot]} key={slot}>
            <ul class="checklist">
              {list.map((st) => {
                const it = items.get(st.itemId)!;
                const on = log.done.includes(st.id);
                return (
                  <li key={st.id}>
                    <label class={`tick ${on ? 'is-on' : ''}`}>
                      <input id={`tick-${st.id}`} type="checkbox" checked={on} onChange={() => toggle(st.id)} />
                      <span class="tick__box" aria-hidden="true" />
                      <span class="tick__text">
                        <b>{it.name}</b>
                        <small>
                          {activesOf(it.inci).filter((f) => ACTIVE_FAMILIES.has(f)).map(familyLabel).join(' · ') || 'Sin activos destacados'}
                          {it.prescribed && ' · indicado por un profesional'}
                        </small>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </Section>
        );
      })}

      {actives.length > 0 && (
        <Section title="Activos aplicados hoy">
          <ul class="kv">
            {actives.map(([f, names]) => (
              <li key={f}>
                <span>{familyLabel(f)}</span>
                <span class="muted">{names.join(', ')}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="¿Cómo ha respondido tu piel hoy?">
        <div class="chips">
          {REACTIONS.map((r) => (
            <button key={r} class={`chip ${log.reaction === r ? 'is-on' : ''}`} aria-pressed={log.reaction === r} onClick={() => react(r)}>
              {r}
            </button>
          ))}
        </div>
      </Section>

      {expiring.length > 0 && (
        <Section title="Caduca pronto">
          <ul class="kv">
            {expiring.map(({ i, d }) => {
              const n = daysUntil(d!);
              return (
                <li key={i.id}>
                  <span>{i.name}</span>
                  <Tag kind={n < 0 ? 'bad' : 'warn'}>{n < 0 ? `caducado hace ${-n} d` : n === 0 ? 'caduca hoy' : `en ${n} d`}</Tag>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
      <Flags />
    </>
  );
}

// ======================= RUTINA =======================

export function Routine({ s, set, go }: { s: AppState; set: Setter; go: (t: string) => void }) {
  const [adding, setAdding] = useState<Slot | null>(null);
  const [itemId, setItemId] = useState('');
  const [days, setDays] = useState<Weekday[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const items = new Map(s.inventory.map((i) => [i.id, i]));
  const usable = s.inventory.filter((i) => i.status !== 'terminado');

  const add = () => {
    if (!itemId || !adding) return;
    set((x) => ({ ...x, routine: [...x.routine, { id: uid(), itemId, slot: adding, days }] }));
    setAdding(null);
    setItemId('');
    setDays([]);
  };
  const remove = (id: string) => set((x) => ({ ...x, routine: x.routine.filter((r) => r.id !== id) }));
  const move = (id: string, dir: -1 | 1) =>
    set((x) => {
      const r = [...x.routine];
      const i = r.findIndex((q) => q.id === id);
      const same = r.map((q, k) => [q, k] as const).filter(([q]) => q.slot === r[i].slot).map(([, k]) => k);
      const pos = same.indexOf(i);
      const j = same[pos + dir];
      if (j === undefined) return x;
      [r[i], r[j]] = [r[j], r[i]];
      return { ...x, routine: r };
    });
  const setStepDays = (id: string, d: Weekday[]) => set((x) => ({ ...x, routine: x.routine.map((r) => (r.id === id ? { ...r, days: d } : r)) }));

  return (
    <>
      <div class="page-head">
        <h1>Rutina</h1>
        <p class="muted">Cada paso muestra su nota frente al resto de la rutina. Toca un paso para ver por qué.</p>
      </div>
      {usable.length === 0 && (
        <div class="empty">
          <p>Primero añade productos a tu inventario.</p>
          <button class="btn btn--primary" onClick={() => go('inventario')}>Ir al inventario</button>
        </div>
      )}
      {(['AM', 'PM'] as Slot[]).map((slot) => {
        const list = s.routine.filter((r) => r.slot === slot);
        return (
          <Section title={SLOT_LABEL[slot]} key={slot} aside={usable.length > 0 && <button class="btn btn--small" onClick={() => { setAdding(slot); setDays([]); }}>Añadir paso</button>}>
            {list.length === 0 && <p class="muted">Sin pasos.</p>}
            <ol class="steps">
              {list.map((st, k) => {
                const it = items.get(st.itemId);
                if (!it) return null;
                const e = scoreStep(s, st);
                const neg = e?.triggered ?? [];
                return (
                  <li key={st.id} class="step">
                    <button class="step__main" aria-expanded={open === st.id} onClick={() => setOpen(open === st.id ? null : st.id)}>
                      <span class="step__n">{k + 1}</span>
                      <span class="step__text">
                        <b>{it.name}</b>
                        <small>
                          {daysText(st.days)}
                          {it.prescribed && ' · indicado por un profesional'}
                          {neg.length > 0 && ` · ${neg.length} aviso${neg.length > 1 ? 's' : ''}`}
                        </small>
                      </span>
                      {e && <Score value={e.score} size="sm" />}
                    </button>
                    {open === st.id && (
                      <div class="step__detail">
                        <DayPicker id={`days-${st.id}`} value={st.days} onChange={(d) => setStepDays(st.id, d)} />
                        {neg.length > 0 ? <ul class="rules">{neg.map((t) => <RuleCard t={t} key={t.ruleId} />)}</ul> : <p class="muted">Sin choques con el resto de la rutina.</p>}
                        <div class="actions actions--row">
                          <button class="btn btn--small" onClick={() => move(st.id, -1)} disabled={k === 0}>Subir</button>
                          <button class="btn btn--small" onClick={() => move(st.id, 1)} disabled={k === list.length - 1}>Bajar</button>
                          <button class="btn btn--small btn--danger" onClick={() => remove(st.id)}>Quitar de la rutina</button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            {adding === slot && (
              <div class="form">
                <label for={`pick-${slot}`}>Producto</label>
                <select id={`pick-${slot}`} value={itemId} onChange={(e) => setItemId((e.target as HTMLSelectElement).value)}>
                  <option value="">Elige un producto del inventario</option>
                  {usable.map((i) => (
                    <option value={i.id} key={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
                {itemId && (() => {
                  const c = safeCompare(s, items.get(itemId)!.inci, itemId, days.length ? days : undefined);
                  if (!c) return null;
                  const here = c.bySlot[slot];
                  const other = c.bySlot[slot === 'AM' ? 'PM' : 'AM'];
                  return (
                    <p class="hint">
                      Nota en este momento: <Score value={here.score} size="sm" />
                      {other.score > here.score && <> · por la {slot === 'AM' ? 'noche' : 'mañana'} sacaría {other.score}</>}
                    </p>
                  );
                })()}
                <label>Días</label>
                <DayPicker id={`newdays-${slot}`} value={days} onChange={setDays} />
                <div class="actions actions--row">
                  <button class="btn btn--primary" disabled={!itemId} onClick={add}>Añadir a la {slot === 'AM' ? 'mañana' : 'noche'}</button>
                  <button class="btn btn--ghost" onClick={() => setAdding(null)}>Cancelar</button>
                </div>
              </div>
            )}
          </Section>
        );
      })}
    </>
  );
}

// ======================= INVENTARIO =======================

const blankItem = (): InventoryItem => ({ id: uid(), name: '', brand: '', inci: '', prescribed: false, status: 'en uso', paoMonths: 12 });

export type InventoryDraft = Partial<InventoryItem> & { pageText?: string };
type FillSource = 'ficha' | 'foto' | 'openbeautyfacts' | 'propio';
const SOURCE_LABEL: Record<FillSource, string> = { ficha: 'de la ficha', foto: 'leído de la foto', openbeautyfacts: 'de Open Beauty Facts', propio: 'de tu catálogo' };

function applyPage(edit: InventoryItem, text: string) {
  const r = extractFromPageText(text, edit.storeUrl);
  const p: Partial<InventoryItem> = {};
  if (r.inci) p.inci = r.inci;
  if (r.name && !edit.name.trim()) p.name = r.name;
  if (r.paoMonths) p.paoMonths = r.paoMonths;
  if (r.sizeText) p.sizeText = r.sizeText;
  if (r.ean && !edit.ean) p.ean = r.ean;
  if (r.store && !edit.store) p.store = r.store;
  return { patch: p, filled: Object.keys(p).filter((k) => ['inci', 'name', 'paoMonths'].includes(k)), warnings: r.warnings };
}

export function Inventory({ s, set, draft, clearDraft }: { s: AppState; set: Setter; draft?: InventoryDraft | null; clearDraft: () => void }) {
  const initial = () => {
    if (!draft) return { edit: null as InventoryItem | null, filled: [] as string[], warnings: [] as string[] };
    const { pageText, ...rest } = draft;
    const base = { ...blankItem(), ...rest };
    if (!pageText) return { edit: base, filled: [], warnings: [] };
    const a = applyPage(base, pageText);
    return { edit: { ...base, ...a.patch }, filled: a.filled, warnings: a.warnings };
  };
  const init = initial();
  const [edit, setEdit] = useState<InventoryItem | null>(init.edit);
  const [filter, setFilter] = useState<'activos' | 'terminado'>('activos');
  const [filled, setFilled] = useState<string[]>(init.filled);
  const [warnings, setWarnings] = useState<string[]>(init.warnings);
  const [fillSource, setFillSource] = useState<FillSource>('ficha');
  const [pageText, setPageText] = useState(draft?.pageText ?? '');
  const [scanning, setScanning] = useState(false);
  const [looking, setLooking] = useState<string | null>(null);
  const [scanMsg, setScanMsg] = useState('');
  const list = s.inventory.filter((i) => (filter === 'activos' ? i.status !== 'terminado' : i.status === 'terminado'));
  const inRoutine = new Set(s.routine.map((r) => r.itemId));

  const reset = () => {
    setEdit(null);
    setFilled([]);
    setWarnings([]);
    setPageText('');
    setScanMsg('');
    clearDraft();
  };

  const save = () => {
    if (!edit || !edit.name.trim() || !edit.inci.trim()) return;
    set((x) => {
      const exists = x.inventory.some((i) => i.id === edit.id);
      return { ...x, inventory: exists ? x.inventory.map((i) => (i.id === edit.id ? edit : i)) : [edit, ...x.inventory] };
    });
    if (edit.ean) {
      saveLocal({ ean: edit.ean, name: edit.name, brand: edit.brand, inci: edit.inci, sizeText: edit.sizeText, paoMonths: edit.paoMonths, imageUrl: edit.imageUrl, storeUrl: edit.storeUrl, store: edit.store, source: 'propio', updatedAt: new Date().toISOString() });
    }
    reset();
  };
  const del = (id: string) => {
    set((x) => ({ ...x, inventory: x.inventory.filter((i) => i.id !== id), routine: x.routine.filter((r) => r.itemId !== id) }));
    setEdit(null);
  };

  const onCode = async (ean: string) => {
    setScanning(false);
    const dup = s.inventory.find((i) => i.ean === ean && i.status !== 'terminado');
    setLooking(ean);
    const r = await lookup(ean);
    setLooking(null);
    const base: InventoryItem = { ...blankItem(), ean };
    if (r.status === 'found') {
      const p = r.product;
      const item: InventoryItem = { ...base, name: p.name ?? '', brand: p.brand ?? '', inci: p.inci ?? '', sizeText: p.sizeText, paoMonths: p.paoMonths ?? base.paoMonths, imageUrl: p.imageUrl, storeUrl: p.storeUrl, store: p.store };
      setEdit(item);
      setFilled(['name', 'brand', 'inci', 'paoMonths'].filter((k) => (p as any)[k]));
      setFillSource(p.source);
      setWarnings([...(dup ? [`Ya tienes «${dup.name}» con este código en casa. Guárdalo solo si es otra unidad.`] : []), ...r.warnings]);
      setScanMsg('');
    } else {
      setEdit(base);
      setFilled([]);
      setWarnings(dup ? [`Ya tienes «${dup.name}» con este código en casa.`] : []);
      setScanMsg(r.status === 'not_found' ? 'Este código no está en Open Beauty Facts. Rellénalo desde la ficha de la tienda; quedará guardado para la próxima vez.' : lookupErrorText[r.reason]);
    }
  };

  if (scanning) return <BarcodeScan onCode={onCode} onCancel={() => setScanning(false)} />;
  if (looking) return <div class="empty"><p class="pf__busy" role="status">Buscando {looking}…</p></div>;

  if (edit) {
    const isNew = !s.inventory.some((i) => i.id === edit.id);
    const up = (p: Partial<InventoryItem>) => {
      setEdit({ ...edit, ...p });
      setFilled((f) => f.filter((k) => !(k in p)));
    };
    const fill = (r: Extracted) => {
      const p: Partial<InventoryItem> = {};
      if (r.name) p.name = r.name;
      if (r.brand) p.brand = r.brand;
      if (r.inci) p.inci = r.inci;
      if (r.paoMonths) p.paoMonths = r.paoMonths;
      if (r.expiresAt) p.expiresAt = r.expiresAt;
      setEdit({ ...edit, ...p });
      setFilled(Object.keys(p));
      setWarnings(r.warnings);
      setFillSource('foto');
    };
    const fillFromPage = (text: string) => {
      if (!text.trim()) return;
      const a = applyPage(edit, text);
      setEdit({ ...edit, ...a.patch });
      setFilled(a.filled);
      setWarnings(a.warnings);
      setFillSource('ficha');
    };
    const mark = (k: string) => filled.includes(k) && <Tag kind="warn">{SOURCE_LABEL[fillSource]} · revisa</Tag>;
    const inciCount = edit.inci.trim() ? analyzeInci(edit.inci).length : 0;
    const illegible = /\[ilegible\]/i.test(edit.inci);
    const hasData = !!edit.inci.trim() && (fillSource === 'openbeautyfacts' || fillSource === 'propio');
    const ficha = (
      <div class="pf">
        <div class="pf__head">
          <b>Rellenar desde la ficha de la tienda</b>
          <span class="muted small">En la web o app de la tienda, abre la pestaña «Ingredientes», selecciona el texto de la ficha y pégalo aquí. Encuentro la lista sola.</span>
        </div>
        <label for="it-url" class="pf__label">Enlace del producto (opcional)</label>
        <input id="it-url" type="url" inputMode="url" placeholder="https://www.druni.es/…" value={edit.storeUrl ?? ''}
          onInput={(e) => { const v = (e.target as HTMLInputElement).value.trim(); setEdit({ ...edit, storeUrl: v || undefined, store: storeFromUrl(v) ?? undefined }); }} />
        <label for="it-page" class="pf__label">Texto de la ficha</label>
        <textarea id="it-page" rows={4} class="mono" placeholder="Pega aquí el texto copiado de la ficha" value={pageText}
          onInput={(e) => setPageText((e.target as HTMLTextAreaElement).value)}
          onPaste={(e) => { const t = e.clipboardData?.getData('text') ?? ''; if (t) { e.preventDefault(); setPageText(t); fillFromPage(t); } }} />
        <div class="actions actions--row">
          <button class="btn btn--small btn--primary" disabled={!pageText.trim()} onClick={() => fillFromPage(pageText)}>Rellenar</button>
          {edit.store && <span class="muted small" style={{ alignSelf: 'center' }}>Tienda: {edit.store}</span>}
        </div>
      </div>
    );
    return (
      <div class="form form--page">
        <h1>{isNew ? 'Nuevo producto' : 'Editar producto'}</h1>
        {scanMsg && <p class="note">{scanMsg}</p>}
        {isNew && (hasData ? <details class="pf-more"><summary>Completar o corregir desde la ficha de la tienda</summary>{ficha}</details> : ficha)}
        {isNew && (
          <details class="pf-more">
            <summary>No tengo la ficha: leer una foto del envase (más lento)</summary>
            <PhotoFill onResult={fill} compact />
          </details>
        )}
        {warnings.length > 0 && (
          <div class="note">
            <b>Revisa antes de guardar</b>
            <ul class="tight">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}
        {edit.imageUrl && <img class="prod-img" src={edit.imageUrl} alt="" onError={(e) => ((e.target as HTMLImageElement).hidden = true)} />}
        <label for="it-name">Nombre {mark('name')}</label>
        <input id="it-name" value={edit.name} onInput={(e) => up({ name: (e.target as HTMLInputElement).value })} placeholder="Sérum hidratante" />
        <label for="it-brand">Marca {mark('brand')}</label>
        <input id="it-brand" value={edit.brand} onInput={(e) => up({ brand: (e.target as HTMLInputElement).value })} />
        {(edit.sizeText || edit.ean || edit.storeUrl) && (
          <p class="muted small">
            {[edit.sizeText, edit.ean && `EAN ${edit.ean}`].filter(Boolean).join(' · ')}
            {edit.storeUrl && <> {edit.sizeText || edit.ean ? '· ' : ''}<a href={edit.storeUrl} target="_blank" rel="noopener">Ver en {edit.store ?? 'la tienda'}</a></>}
          </p>
        )}
        <label for="it-inci">Ingredientes (lista INCI) {mark('inci')}</label>
        <textarea id="it-inci" rows={6} class="mono" value={edit.inci} onInput={(e) => up({ inci: (e.target as HTMLTextAreaElement).value })} placeholder="Aqua, Glycerin, Niacinamide, …" />
        {inciCount > 0 && <p class="muted small">{inciCount} ingredientes reconocidos en la lista.</p>}
        {illegible && <p class="note small">Hay partes marcadas como [ilegible]. Corrígelas con el envase delante o haz otra foto de la lista; la nota puede no ser fiable.</p>}
        <div class="grid2">
          <div>
            <label for="it-opened">Abierto el</label>
            <input id="it-opened" type="date" value={edit.openedAt ?? ''} onInput={(e) => up({ openedAt: (e.target as HTMLInputElement).value || undefined })} />
            {!edit.openedAt && <button type="button" class="link link--accent" onClick={() => up({ openedAt: todayISO(), status: 'en uso' })}>Lo he abierto hoy</button>}
          </div>
          <div>
            <label for="it-pao">Meses tras abrir (PAO) {mark('paoMonths')}</label>
            <input id="it-pao" type="number" min={1} max={60} inputMode="numeric" value={edit.paoMonths ?? ''} onInput={(e) => up({ paoMonths: Number((e.target as HTMLInputElement).value) || undefined })} />
          </div>
          <div>
            <label for="it-exp">Caducidad del envase {mark('expiresAt')}</label>
            <input id="it-exp" type="date" value={edit.expiresAt ?? ''} onInput={(e) => up({ expiresAt: (e.target as HTMLInputElement).value || undefined })} />
          </div>
          <div>
            <label for="it-status">Estado</label>
            <select id="it-status" value={edit.status} onChange={(e) => up({ status: (e.target as HTMLSelectElement).value as InventoryItem['status'] })}>
              <option>en uso</option>
              <option>sin abrir</option>
              <option>terminado</option>
            </select>
          </div>
        </div>
        <label class="check">
          <input id="it-presc" type="checkbox" checked={edit.prescribed} onChange={(e) => up({ prescribed: (e.target as HTMLInputElement).checked })} />
          <span>Indicado por un profesional. Otros productos que choquen con este tendrán como máximo un 3.</span>
        </label>
        <div class="actions actions--row">
          <button class="btn btn--primary" disabled={!edit.name.trim() || !edit.inci.trim()} onClick={save}>Guardar</button>
          <button class="btn btn--ghost" onClick={reset}>Cancelar</button>
          {!isNew && <button class="btn btn--danger" onClick={() => del(edit.id)}>Eliminar</button>}
        </div>
        {(fillSource === 'openbeautyfacts') && <p class="muted small">Datos de <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener">Open Beauty Facts</a>, licencia ODbL.</p>}
      </div>
    );
  }

  return (
    <>
      <div class="page-head">
        <h1>Inventario</h1>
        <div class="seg" role="tablist">
          <button role="tab" aria-selected={filter === 'activos'} class={filter === 'activos' ? 'is-on' : ''} onClick={() => setFilter('activos')}>En casa</button>
          <button role="tab" aria-selected={filter === 'terminado'} class={filter === 'terminado' ? 'is-on' : ''} onClick={() => setFilter('terminado')}>Terminados</button>
        </div>
      </div>
      <div class="add-row">
        <button class="btn btn--primary" onClick={() => setScanning(true)}>Escanear código de barras</button>
        <button class="btn" onClick={() => { setFillSource('ficha'); setEdit(blankItem()); }}>Sin código</button>
      </div>
      {list.length === 0 && <p class="empty muted">No hay productos aquí.</p>}
      <ul class="shelf">
        {list.map((i) => {
          const d = useByDate(i);
          const n = d ? daysUntil(d) : null;
          const c = safeCompare(s, i.inci, i.id);
          return (
            <li key={i.id}>
              <button class="jar" onClick={() => { setFilled([]); setWarnings([]); setScanMsg(''); setEdit(i); }}>
                <span class="jar__text">
                  <b>{i.name}</b>
                  <small>
                    {[i.brand, i.sizeText, i.store].filter(Boolean).join(' · ')}
                    {inRoutine.has(i.id) ? ' · en tu rutina' : ''}
                    {i.status === 'sin abrir' ? ' · sin abrir' : ''}
                  </small>
                  <span class="jar__tags">
                    {i.example && <Tag kind="ej">ejemplo</Tag>}
                    {i.prescribed && <Tag kind="ok">indicado</Tag>}
                    {n !== null && n <= 30 && <Tag kind={n < 0 ? 'bad' : 'warn'}>{n < 0 ? 'caducado' : `caduca en ${n} d`}</Tag>}
                    {n !== null && n > 30 && <Tag kind="fuente">usar antes del {new Date(d! + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })}</Tag>}
                  </span>
                </span>
                {c && <Score value={c.best.score} size="sm" />}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export { RuleCard };
export type { RoutineStepRec };
