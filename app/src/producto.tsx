/** Ficha de producto: foto, en tu rutina, nota por momento, ¿lo necesito?, motivos, ingredientes y fechas. */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { Slot, Weekday } from '../../engine/src/types';
import { useApp } from './app';
import { CATEGORY_LABEL, CATEGORY_ORDER, itemCategory, itemPack, PACK_LABEL } from './category';
import { haptic } from './haptics';
import { Icon } from './icons';
import { Actives, NeedCard, SlotScores, WhyScore } from './insight';
import { ProductImage } from './picon';
import { deletePhoto, putPhoto, toJpeg } from './photos';
import { safeCompare } from './scoring';
import { SOURCE_LABEL } from './products';
import { addMonths, daysUntil, fmtDate, todayISO, uid, useByDate, type Category, type InventoryItem, type Pack } from './store';
import { DayPicker, Sheet } from './ui';

export function Producto({ item: it, onBack }: { item: InventoryItem; onBack: () => void }) {
  const { s, set, toast } = useApp();
  const [edit, setEdit] = useState(false);
  const [why, setWhy] = useState<Slot | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const recs = s.routine.filter((r) => r.itemId === it.id);
  const slots = recs.map((r) => r.slot);
  const cmp = useMemo(() => (it.inci ? safeCompare(s, it.inci, it.id) : null), [s.routine, s.inventory, s.objectives, s.profile, it.inci]);
  const upd = (p: Partial<InventoryItem>) => set((x) => ({ ...x, inventory: x.inventory.map((i) => (i.id === it.id ? { ...i, ...p } : i)) }));

  const toggleSlot = (k: Slot) => {
    haptic('light');
    if (slots.includes(k)) set((x) => ({ ...x, routine: x.routine.filter((r) => !(r.itemId === it.id && r.slot === k)) }));
    else {
      set((x) => ({ ...x, routine: [...x.routine, { id: uid(), itemId: it.id, slot: k, days: [] }], inventory: x.inventory.map((i) => (i.id === it.id && i.status === 'sin abrir' ? { ...i, status: 'en uso', openedAt: i.openedAt ?? todayISO() } : i)) }));
      toast({ title: `Añadido a tu ${k === 'AM' ? 'mañana' : 'noche'}`, icon: k === 'AM' ? 'sun' : 'moon' });
    }
  };
  const setDays = (k: Slot, days: Weekday[]) => set((x) => ({ ...x, routine: x.routine.map((r) => (r.itemId === it.id && r.slot === k ? { ...r, days } : r)) }));

  const onPhoto = async (f?: File) => {
    if (!f) return;
    try {
      const dataUrl = await toJpeg(f, 480, true);
      const id = uid();
      await putPhoto({ id, kind: 'producto', date: todayISO(), dataUrl });
      if (it.photoId) deletePhoto(it.photoId);
      upd({ photoId: id });
      toast({ title: 'Foto guardada', icon: 'camera' });
    } catch { toast({ title: 'No se ha podido usar esa foto', icon: 'info' }); }
  };
  const remove = () => {
    const before = { inv: s.inventory, routine: s.routine };
    set((x) => ({ ...x, inventory: x.inventory.filter((i) => i.id !== it.id), routine: x.routine.filter((r) => r.itemId !== it.id) }));
    onBack();
    toast({ title: `${it.name} eliminado`, icon: 'trash', undo: () => set((x) => ({ ...x, inventory: before.inv, routine: before.routine })) });
  };
  const useBy = useByDate(it), left = useBy ? daysUntil(useBy) : null;

  return (
    <div class="product">
      <div class="topbar">
        <button class="iconbtn" onClick={onBack} aria-label="Volver"><Icon name="back" size={22} /></button>
        <button class="iconbtn" onClick={() => setEdit(true)} aria-label="Editar datos"><Icon name="edit" size={20} /></button>
      </div>

      <header class="product__hero">
        <button class="product__img" onClick={() => file.current?.click()} aria-label={it.photoId ? 'Cambiar la foto' : 'Hacer una foto del producto'}>
          <ProductImage item={it} size={176} round={28} />
          <span class="product__cam"><Icon name="camera" size={18} /></span>
        </button>
        <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto((e.target as HTMLInputElement).files?.[0])} />
        <p class="eyebrow">{CATEGORY_LABEL[itemCategory(it)]}{it.sizeText ? ` · ${it.sizeText}` : ''}</p>
        <h1>{it.name}</h1>
        {it.brand && <p class="muted">{it.brand}{it.example ? ' · producto inventado para la demo' : ''}</p>}
        {it.prescribed && <span class="tag tag--decision">Indicado por un profesional</span>}
      </header>

      <section class="card" aria-label="En tu rutina">
        <h2>En tu rutina</h2>
        <div class="slotpick">
          {(['AM', 'PM'] as Slot[]).map((k) => (
            <button key={k} class={`slotbtn slotbtn--${k} ${slots.includes(k) ? 'is-on' : ''}`} aria-pressed={slots.includes(k)} onClick={() => toggleSlot(k)}>
              <Icon name={k === 'AM' ? 'sun' : 'moon'} size={22} /><span>{k === 'AM' ? 'Mañana' : 'Noche'}</span>
              {cmp && <small>nota {cmp.bySlot[k].score}</small>}
              <span class="slotbtn__tick" aria-hidden="true"><Icon name="check" size={14} /></span>
            </button>
          ))}
        </div>
        {recs.map((r) => (
          <div key={r.id} class="slotdays"><span class="small muted">{r.slot === 'AM' ? 'Mañana' : 'Noche'}: {r.days.length ? 'algunos días' : 'todos los días'}</span><DayPicker value={r.days} onChange={(d) => setDays(r.slot, d)} label={`Días de ${r.slot === 'AM' ? 'mañana' : 'noche'}`} /></div>
        ))}
        {!recs.length && cmp && <p class="small muted">Encaja mejor por la {cmp.best.usage.slot === 'AM' ? 'mañana' : 'noche'}.</p>}
      </section>

      {cmp ? (
        <section class="card" aria-label="Compatibilidad">
          <header class="row-between"><h2>Compatibilidad</h2><small class="muted">con tu rutina y objetivos</small></header>
          <SlotScores cmp={cmp} chosen={slots} />
          <div class="seg" role="tablist" aria-label="Ver motivos">
            {(['AM', 'PM'] as Slot[]).map((k) => <button key={k} role="tab" aria-selected={(why ?? (slots[0] ?? cmp.best.usage.slot)) === k} class={(why ?? (slots[0] ?? cmp.best.usage.slot)) === k ? 'is-on' : ''} onClick={() => setWhy(k)}>Motivos {k === 'AM' ? 'mañana' : 'noche'}</button>)}
          </div>
          <WhyScore ev={cmp.bySlot[why ?? (slots[0] ?? cmp.best.usage.slot)]} />
        </section>
      ) : (
        <section class="card"><h2>Compatibilidad</h2><p class="muted small">Añade la lista de ingredientes para ver la nota.</p><button class="btn btn--secondary btn--small" onClick={() => setEdit(true)}>Añadir ingredientes</button></section>
      )}

      {!recs.length && it.status !== 'terminado' && <NeedCard s={s} cand={it} cmp={cmp} />}

      <section class="card" aria-label="Ingredientes">
        <h2>Activos</h2>
        <Actives inci={it.inci} />
        {it.inci && <details class="more"><summary>Lista INCI completa</summary><p class="inci">{it.inci}</p></details>}
      </section>

      <section class="card" aria-label="Fechas y estado">
        <h2>Fechas</h2>
        {useBy && <p class={`usebox ${left! < 0 ? 'is-bad' : left! <= 30 ? 'is-mid' : ''}`}><Icon name="clock" size={18} />{left! < 0 ? `Pasó su fecha el ${fmtDate(useBy)}` : `Úsalo hasta el ${fmtDate(useBy)}`}</p>}
        <div class="fields">
          <label class="field"><span>Lo abrí</span><input type="date" value={it.openedAt ?? ''} max={todayISO()} onInput={(e) => upd({ openedAt: (e.target as HTMLInputElement).value || undefined })} /></label>
          {!it.openedAt && <button class="btn btn--small btn--secondary" onClick={() => upd({ openedAt: todayISO(), status: 'en uso' })}>Lo he abierto hoy</button>}
          <label class="field"><span>Meses tras abrir (símbolo del tarro)</span><input type="number" min={1} max={60} inputMode="numeric" value={it.paoMonths ?? ''} onInput={(e) => { const v = Number((e.target as HTMLInputElement).value); upd({ paoMonths: v > 0 && v <= 60 ? v : undefined }); }} /></label>
          <label class="field"><span>Caducidad impresa</span><input type="date" value={it.expiresAt ?? ''} onInput={(e) => upd({ expiresAt: (e.target as HTMLInputElement).value || undefined })} /></label>
        </div>
        {it.openedAt && it.paoMonths && <p class="small muted">Abierto el {fmtDate(it.openedAt)} + {it.paoMonths} meses = {fmtDate(addMonths(it.openedAt, it.paoMonths))}</p>}
        <h3>Estado</h3>
        <div class="seg">{(['en uso', 'sin abrir', 'terminado'] as const).map((st) => <button key={st} class={it.status === st ? 'is-on' : ''} aria-pressed={it.status === st} onClick={() => { upd({ status: st }); if (st === 'terminado' && recs.length) toast({ title: 'Terminado', sub: 'Sale de tu rutina hasta que lo reactives.', icon: 'jar' }); }}>{st[0].toUpperCase() + st.slice(1)}</button>)}</div>
        <label class="check"><input type="checkbox" checked={it.prescribed} onChange={(e) => upd({ prescribed: (e.target as HTMLInputElement).checked })} /><span>Me lo ha indicado un profesional <small class="muted">(queda fijo en la rutina y lo que choque con él no pasa de 3)</small></span></label>
        {it.storeUrl?.startsWith('https://') && <a class="linkbtn" href={it.storeUrl} target="_blank" rel="noopener"><Icon name="link" size={16} />Ver en {it.store ?? 'la tienda'}</a>}
        {['openbeautyfacts', 'openproductsfacts', 'openfoodfacts'].includes(it.source ?? '') && <p class="small muted">Datos de {SOURCE_LABEL[it.source!]} (ODbL). Imagen CC BY-SA.</p>}
        {it.source === 'catalogo' && <p class="small muted">Datos del catálogo de afina skin{it.sourceUrl?.startsWith('https://') ? <>, comprobados en <a href={it.sourceUrl} target="_blank" rel="noopener">la ficha de origen</a></> : ''}.</p>}
      </section>

      <button class="btn btn--danger-ghost btn--block" onClick={remove}><Icon name="trash" size={18} />Eliminar del armario</button>
      {edit && <EditSheet it={it} onClose={() => setEdit(false)} onSave={(p) => { upd(p); setEdit(false); }} />}
    </div>
  );
}

export function EditSheet({ it, onClose, onSave }: { it: InventoryItem; onClose: () => void; onSave: (p: Partial<InventoryItem>) => void }) {
  const [d, setD] = useState({ name: it.name, brand: it.brand, inci: it.inci, sizeText: it.sizeText ?? '', category: itemCategory(it), pack: itemPack(it) });
  const f = (k: keyof typeof d) => (e: Event) => setD({ ...d, [k]: (e.target as HTMLInputElement).value });
  return (
    <Sheet label="Editar producto" title="Editar" onClose={onClose}>
      <div class="fields">
        <label class="field"><span>Nombre</span><input value={d.name} onInput={f('name')} /></label>
        <label class="field"><span>Marca</span><input value={d.brand} onInput={f('brand')} /></label>
        <label class="field"><span>Tipo</span><select value={d.category} onChange={f('category')}>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select></label>
        <label class="field"><span>Envase (para el dibujo)</span><select value={d.pack} onChange={f('pack')}>{(Object.keys(PACK_LABEL) as Pack[]).map((p) => <option key={p} value={p}>{PACK_LABEL[p]}</option>)}</select></label>
        <label class="field"><span>Tamaño</span><input value={d.sizeText} onInput={f('sizeText')} placeholder="30 ml" /></label>
        <label class="field"><span>Ingredientes (INCI)</span><textarea rows={6} value={d.inci} onInput={f('inci')} /></label>
      </div>
      <button class="btn btn--primary btn--block" onClick={() => onSave({ name: d.name.trim() || it.name, brand: d.brand.trim(), inci: d.inci.trim(), sizeText: d.sizeText.trim() || undefined, category: d.category as Category, pack: d.pack as Pack })}>Guardar</button>
    </Sheet>
  );
}
