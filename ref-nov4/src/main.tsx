import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { sampleData } from './catalog';
import { Onboarding } from './onboarding';
import { clearPhotos, clearState, emptyState, loadState, saveState, type AppState } from './store';
import { Inventory, Routine, Today, type InventoryDraft } from './views';
import { listenNativeShare, takeWebShare } from './share';
import { registerServiceWorker, requestPersistence } from './platform';
import { clearLocalCatalog } from './products';
import { Photos, ProfileView, Scanner } from './views2';

const TABS = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'rutina', label: 'Rutina' },
  { id: 'comprobar', label: 'Comprobar' },
  { id: 'inventario', label: 'Inventario' },
  { id: 'fotos', label: 'Fotos' },
] as const;

const ICONS: Record<string, string> = {
  hoy: 'M5 12l4 4 10-10',
  rutina: 'M6 4v16M6 8h12M6 16h8',
  comprobar: 'M10 4a6 6 0 1 0 0 12a6 6 0 0 0 0-12zM14.5 14.5L20 20',
  inventario: 'M7 4h10v4H7zM6 8h12v12H6z',
  fotos: 'M4 8h4l2-3h4l2 3h4v11H4zM12 11a3 3 0 1 0 0 6a3 3 0 0 0 0-6z',
  perfil: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM4 20c1-4 5-6 8-6s7 2 8 6',
};

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d={d} />
    </svg>
  );
}

const validTab = (h: string) => (['hoy', 'rutina', 'comprobar', 'inventario', 'fotos', 'perfil'].includes(h) ? h : 'hoy');

function App() {
  const [s, setS] = useState<AppState>(loadState);
  const [shared] = useState(takeWebShare);
  const [tab, setTab] = useState(() => (shared ? 'inventario' : validTab(location.hash.slice(1))));
  const [draft, setDraft] = useState<InventoryDraft | null>(shared);
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => setStorageOk(saveState(s)), [s]);
  useEffect(() => {
    requestPersistence();
    registerServiceWorker();
    let off = () => {};
    listenNativeShare((d) => { setDraft(d); go('inventario'); }).then((f) => (off = f));
    return () => off();
  }, []);
  useEffect(() => {
    const f = () => setTab(validTab(location.hash.slice(1)));
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);

  const set = (fn: (x: AppState) => AppState) => setS((x) => fn(x));
  const go = (t: string) => {
    setTab(t);
    try {
      history.replaceState(null, '', '#' + t);
    } catch {
      /* sin historial */
    }
    scrollTo(0, 0);
  };

  const loadExamples = () => {
    const { inventory, routine } = sampleData();
    setS({
      ...emptyState(),
      onboarded: true,
      examples: true,
      consent: { health: true, photos: false, version: 'ejemplo', at: new Date().toISOString() },
      hasDiagnosis: 'no',
      profile: { skinType: 'combination', sensitive: true },
      objectives: [
        { code: 'even_tone', priority: 1 },
        { code: 'hydration', priority: 2 },
        { code: 'daily_sun', priority: 3 },
      ],
      mode: 'objetivos',
      inventory,
      routine,
    });
    go('hoy');
  };

  const reset = async () => {
    await clearPhotos();
    await clearLocalCatalog();
    clearState();
    setS(emptyState());
    go('hoy');
  };

  if (!s.onboarded) {
    return <Onboarding initial={s} onFinish={(n) => { setS(n); go('hoy'); }} onExamples={loadExamples} />;
  }

  return (
    <div class="shell">
      <header class="top">
        <span class="brand">
          <span class="brand__drop" aria-hidden="true" />
          Rutina y piel
        </span>
        {s.examples && (
          <button class="pill" onClick={reset} title="Borrar los datos de ejemplo y empezar">
            Ejemplo · empezar de cero
          </button>
        )}
        <button class={`iconbtn ${tab === 'perfil' ? 'is-on' : ''}`} aria-label="Perfil" onClick={() => go('perfil')}>
          <Icon d={ICONS.perfil} />
        </button>
      </header>
      {!storageOk && <p class="note note--danger">Este navegador no deja guardar datos. Lo que hagas se perderá al cerrar la página.</p>}
      <main class="main" id="main">
        {tab === 'hoy' && <Today s={s} set={set} go={go} />}
        {tab === 'rutina' && <Routine s={s} set={set} go={go} />}
        {tab === 'comprobar' && <Scanner s={s} onAdd={(d) => { setDraft(d); go('inventario'); }} />}
        {tab === 'inventario' && <Inventory key={draft ? 'draft-' + (draft.storeUrl ?? draft.name ?? '') + (draft.pageText?.length ?? 0) : 'list'} s={s} set={set} draft={draft} clearDraft={() => setDraft(null)} />}
        {tab === 'fotos' && <Photos s={s} set={set} />}
        {tab === 'perfil' && <ProfileView s={s} set={set} onReset={reset} />}
      </main>
      <nav class="tabbar" aria-label="Secciones">
        {TABS.map((t) => (
          <button key={t.id} class={tab === t.id ? 'is-on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon d={ICONS[t.id]} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

render(<App />, document.getElementById('app')!);
