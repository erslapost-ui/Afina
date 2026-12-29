/** Armario: cuadrícula de productos con foto, momento de uso, nota y fecha. */
import { useMemo, useState } from 'preact/hooks';
import { useApp } from './app';
import { CATEGORY_LABEL, CATEGORY_ORDER, itemCategory } from './category';
import { sampleState } from './catalog';
import { Icon } from './icons';
import { ProductImage } from './picon';
import { safeCompare } from './scoring';
import { daysUntil, emptyState, useByDate, type InventoryItem } from './store';
import { Empty, Score } from './ui';
import shelfImg from './assets/shelf.webp';

type Filter = 'todos' | 'rutina' | 'fuera' | 'sin abrir' | 'caduca' | 'terminado';
const FILTERS: [Filter, string][] = [['todos', 'Todos'], ['rutina', 'En mi rutina'], ['fuera', 'Fuera de rutina'], ['sin abrir', 'Sin abrir'], ['caduca', 'Caduca pronto'], ['terminado', 'Terminados']];

export function Armario() {
  const { s, set, openAdd } = useApp();
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filter>('todos');
  const inRoutine = useMemo(() => { const m = new Map<string, Set<string>>(); for (const r of s.routine) { if (!m.has(r.itemId)) m.set(r.itemId, new Set()); m.get(r.itemId)!.add(r.slot); } return m; }, [s.routine]);

  if (!s.inventory.length) {
    return (
      <div class="screen-pad">
        <h1>Armario</h1>
        <img class="shelf-art" src={shelfImg} alt="" />
        <Empty icon="jar" title="Tu armario está vacío" action={<div class="actions"><button class="btn btn--primary" onClick={() => openAdd()}><Icon name="barcode" size={18} />Escanear un producto</button><button class="btn btn--ghost" onClick={() => set(() => sampleState({ ...emptyState(), onboarded: true }))}>Ver con datos de ejemplo</button></div>}>
          Escanea el código de barras o haz fotos de la etiqueta. Cada producto aparece con su foto, cuándo usarlo y su nota de compatibilidad.
        </Empty>
      </div>
    );
  }
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const list = s.inventory.filter((i) => {
    if (q && !norm(`${i.name} ${i.brand} ${i.inci}`).includes(norm(q))) return false;
    const d = useByDate(i);
    switch (f) {
      case 'rutina': return inRoutine.has(i.id) && i.status !== 'terminado';
      case 'fuera': return !inRoutine.has(i.id) && i.status !== 'terminado';
      case 'sin abrir': return i.status === 'sin abrir';
      case 'caduca': return i.status !== 'terminado' && !!d && daysUntil(d) <= 60;
      case 'terminado': return i.status === 'terminado';
      default: return i.status !== 'terminado';
    }
  });
  const groups = CATEGORY_ORDER.map((c) => ({ c, items: list.filter((i) => itemCategory(i) === c) })).filter((g) => g.items.length);
  const live = s.inventory.filter((i) => i.status !== 'terminado').length;

  return (
    <div class="screen-pad armario">
      <header class="row-between">
        <div><h1>Armario</h1><p class="muted small">{live} {live === 1 ? 'producto' : 'productos'} · {inRoutine.size} en tu rutina</p></div>
        <button class="btn btn--small btn--primary" onClick={() => openAdd()}><Icon name="plus" size={18} />Añadir</button>
      </header>
      <label class="search"><Icon name="search" size={18} /><input type="search" placeholder="Buscar por nombre, marca o ingrediente" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Buscar en el armario" /></label>
      <div class="chips chips--scroll" role="group" aria-label="Filtrar">
        {FILTERS.map(([k, l]) => <button key={k} class={`chip ${f === k ? 'is-on' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
      </div>
      {groups.length === 0 && <Empty icon="search" title="Nada por aquí">Prueba con otro filtro o búsqueda.</Empty>}
      {groups.map((g) => (
        <section key={g.c} class="shelf" aria-label={CATEGORY_LABEL[g.c]}>
          <h2 class="shelf__title">{CATEGORY_LABEL[g.c]} <small>{g.items.length}</small></h2>
          <ul class="grid">{g.items.map((i) => <Tile key={i.id} it={i} slots={inRoutine.get(i.id)} />)}</ul>
        </section>
      ))}
    </div>
  );
}

function Tile({ it, slots }: { it: InventoryItem; slots?: Set<string> }) {
  const { s, openProduct } = useApp();
  const cmp = useMemo(() => safeCompare(s, it.inci, it.id), [s.routine, s.inventory, s.objectives, s.profile, it.inci]);
  const slot = slots?.size === 1 ? [...slots][0] : undefined;
  const score = cmp ? (slot ? cmp.bySlot[slot as 'AM' | 'PM'].score : cmp.best.score) : null;
  const d = useByDate(it), n = d ? daysUntil(d) : null;
  return (
    <li>
      <button class={`tile ${it.status === 'terminado' ? 'is-off' : ''}`} onClick={() => openProduct(it.id)} aria-label={`${it.name}${it.brand ? ', ' + it.brand : ''}`}>
        <span class="tile__img"><ProductImage item={it} size={148} round={16} />
          {score !== null && it.inci && <span class="tile__score"><Score value={score} size="sm" /></span>}
          {it.status === 'sin abrir' && <span class="tag tag--float">Sin abrir</span>}
        </span>
        <span class="tile__name">{it.name}</span>
        <span class="tile__meta">
          {slots?.has('AM') && <span class="slotpill slotpill--AM" title="Mañana"><Icon name="sun" size={13} /></span>}
          {slots?.has('PM') && <span class="slotpill slotpill--PM" title="Noche"><Icon name="moon" size={13} /></span>}
          <span class="tile__brand">{it.brand && it.brand !== 'Ejemplo' ? it.brand : it.example ? 'Ejemplo' : ''}</span>
        </span>
        {n !== null && n <= 60 && <span class={`tile__exp ${n < 0 ? 'bad' : ''}`}><Icon name="clock" size={12} />{n < 0 ? 'Caducado' : `${n} días`}</span>}
      </button>
    </li>
  );
}
