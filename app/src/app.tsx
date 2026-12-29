/**
 * Estado global, navegación y celebraciones.
 * Navegación: Hoy · Armario · (+ Escanear) · Progreso · Perfil. La ficha de producto se abre encima.
 */
import { createContext } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BRAND } from './brand';
import { sampleState } from './catalog';
import { haptic } from './haptics';
import { setSound, sFanfare } from './sound';
import { Icon, type IconName } from './icons';
import { Fina } from './mascota';
import { Onboarding } from './onboarding';
import { ACHIEVEMENTS, brillo, newlyEarned, stageFor, streakInfo, STAGES } from './progress';
import { emptyState, loadState, saveState, todayISO, type AppState } from './store';
import { Medal, Sheet, Toast, type ToastMsg } from './ui';
import { Hoy } from './hoy';
import { Armario } from './armario';
import { Producto } from './producto';
import { Anadir, type AddStart } from './anadir';
import { Progreso } from './progreso';
import { Perfil } from './perfil';

export type Tab = 'hoy' | 'armario' | 'progreso' | 'perfil';
export interface Ctx {
  s: AppState;
  set: (fn: (s: AppState) => AppState, opts?: { quiet?: boolean }) => void;
  toast: (t: Omit<ToastMsg, 'key'>) => void;
  go: (t: Tab, anchor?: string) => void;
  openProduct: (id: string) => void;
  openAdd: (start?: AddStart) => void;
  now: Date;
}
const C = createContext<Ctx>(null as any);
export const useApp = () => useContext(C);

function useTheme(theme?: string) {
  useEffect(() => { const r = document.documentElement; if (theme === 'light' || theme === 'dark') r.dataset.theme = theme; else delete r.dataset.theme; }, [theme]);
}

export function App() {
  const [s, setS] = useState<AppState>(loadState);
  const [tab, setTab] = useState<Tab>('hoy');
  const [prod, setProd] = useState<string | null>(null);
  const [add, setAdd] = useState<AddStart | null>(null);
  const [toastMsg, setToast] = useState<ToastMsg | null>(null);
  const [evolve, setEvolve] = useState<number | null>(null);
  const [medal, setMedal] = useState<string | null>(null);
  const [now, setNow] = useState(new Date());
  const [saveFail, setSaveFail] = useState(false);
  const key = useRef(0);
  useTheme(s.settings?.theme);
  useEffect(() => setSound(s.settings?.sound !== false), [s.settings?.sound]);

  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(id); }, []);
  useEffect(() => { setSaveFail(!saveState(s)); }, [s]);

  const toast = useCallback((t: Omit<ToastMsg, 'key'>) => setToast({ ...t, key: ++key.current }), []);

  /** Cada cambio pasa por aquí: registra logros nuevos, mejor racha y cambio de etapa de Fina. */
  const set = useCallback((fn: (s: AppState) => AppState, opts: { quiet?: boolean } = {}) => {
    setS((prev) => {
      let next = fn(prev);
      if (next === prev) return prev;
      const today = todayISO();
      const best = Math.max(next.bestStreak ?? 0, streakInfo(next, today).days);
      if (best !== (next.bestStreak ?? 0)) next = { ...next, bestStreak: best };
      const fresh = newlyEarned(next, today);
      if (fresh.length) {
        next = { ...next, achievements: { ...(next.achievements ?? {}), ...Object.fromEntries(fresh.map((id) => [id, today])) } };
        if (!opts.quiet && !next.examples) setTimeout(() => { haptic('success'); sFanfare(); setMedal(fresh[0]); }, 650);
      }
      const before = prev.mascot?.stage ?? stageFor(brillo(prev, today)).n;
      const after = stageFor(brillo(next, today)).n;
      if (after !== (next.mascot?.stage ?? 0)) next = { ...next, mascot: { stage: after } };
      if (after > before && !opts.quiet && prev.onboarded) setTimeout(() => setEvolve(after), fresh.length ? 2600 : 900);
      return next;
    });
  }, []);

  const go = useCallback((t: Tab, anchor?: string) => {
    setProd(null); setTab(t);
    requestAnimationFrame(() => { if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); else window.scrollTo({ top: 0 }); });
  }, []);
  const ctx = useMemo<Ctx>(() => ({ s, set, toast, go, now, openProduct: (id) => { haptic('light'); setProd(id); window.scrollTo({ top: 0 }); }, openAdd: (st = { kind: 'menu' }) => setAdd(st) }), [s, now]);

  if (!s.onboarded) {
    return (
      <C.Provider value={ctx}>
        <Onboarding initial={s} onFinish={(x) => setS(x)} onExamples={() => setS(sampleState({ ...emptyState(), consent: { ...emptyState().consent } }))} />
      </C.Provider>
    );
  }

  const tabs: [Tab, string, IconName][] = [['hoy', 'Hoy', 'sunrise'], ['armario', 'Armario', 'jar'], ['progreso', 'Progreso', 'spark'], ['perfil', 'Perfil', 'user']];
  const item = prod ? s.inventory.find((i) => i.id === prod) : null;
  return (
    <C.Provider value={ctx}>
      <div class="app">
        {s.examples && (
          <div class="demo-bar" role="status">
            <span>Estás viendo datos de ejemplo</span>
            <button class="linkbtn" onClick={() => { setS({ ...emptyState() }); setTab('hoy'); }}>Empezar con los míos</button>
          </div>
        )}
        {saveFail && <div class="demo-bar demo-bar--warn" role="alert">No se pueden guardar los cambios en este navegador. Exporta una copia desde Perfil.</div>}
        <main class="main" id="main">
          {item ? <Producto item={item} onBack={() => setProd(null)} /> : (
            <div key={tab} class="screen">
              {tab === 'hoy' && <Hoy />}
              {tab === 'armario' && <Armario />}
              {tab === 'progreso' && <Progreso />}
              {tab === 'perfil' && <Perfil reset={() => { setS(emptyState()); setTab('hoy'); }} replace={(x) => setS(x)} />}
            </div>
          )}
        </main>
        <nav class="tabbar" aria-label="Secciones">
          {tabs.slice(0, 2).map(([t, l, ic]) => <TabBtn key={t} on={!item && tab === t} label={l} icon={ic} onClick={() => { haptic('light'); go(t); }} />)}
          <button class="fab" aria-label="Escanear o añadir un producto" onClick={() => { haptic('medium'); setAdd({ kind: 'menu' }); }}><Icon name="barcode" size={26} /></button>
          {tabs.slice(2).map(([t, l, ic]) => <TabBtn key={t} on={!item && tab === t} label={l} icon={ic} onClick={() => { haptic('light'); go(t); }} />)}
        </nav>
        {add && <Anadir start={add} onClose={() => setAdd(null)} />}
        {medal && <MedalSheet id={medal} onClose={() => setMedal(null)} />}
        {evolve && <EvolveSheet stage={evolve} onClose={() => setEvolve(null)} />}
        <Toast t={toastMsg} onEnd={() => setToast(null)} />
      </div>
    </C.Provider>
  );
}

function TabBtn({ on, label, icon, onClick }: { on: boolean; label: string; icon: IconName; onClick: () => void }) {
  return <button class={`tab ${on ? 'is-on' : ''}`} aria-current={on ? 'page' : undefined} onClick={onClick}><Icon name={icon} size={23} /><span>{label}</span></button>;
}

function MedalSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const a = ACHIEVEMENTS.find((x) => x.id === id)!;
  return (
    <Sheet label="Logro nuevo" onClose={onClose}>
      <div class="celebrate">
        <div class="burst burst--static" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <span key={i} class={`burst__p burst__p--${i % 3}`} style={{ '--a': `${22.5 * i}deg`, '--d': `${80 + (i % 4) * 16}px` } as any} />)}</div>
        <Medal a={a} earned size={104} />
        <p class="eyebrow">Logro nuevo</p>
        <h2>{a.title}</h2>
        <p class="muted">{a.how}</p>
        <button class="btn btn--primary" onClick={onClose}>Seguir</button>
      </div>
    </Sheet>
  );
}

function EvolveSheet({ stage, onClose }: { stage: number; onClose: () => void }) {
  const st = STAGES[stage - 1];
  useEffect(() => { haptic('success'); sFanfare(); }, []);
  return (
    <Sheet label="Fina crece" onClose={onClose}>
      <div class="celebrate celebrate--evolve">
        <div class="evolve">
          <span class="evolve__from"><Fina stage={stage - 1} size={84} /></span>
          <span class="evolve__arrow" aria-hidden="true"><Icon name="chev" size={22} /></span>
          <span class="evolve__to"><Fina stage={stage} mood="fiesta" size={130} /></span>
        </div>
        <p class="eyebrow">Etapa {stage} de 5</p>
        <h2>Fina ahora es {st.name}</h2>
        <p class="muted">Cada día que completas tu rutina, cada reaplicación a tiempo y cada descubrimiento suman brillo. Así ha crecido.</p>
        <button class="btn btn--primary" onClick={onClose}>¡Qué bien!</button>
      </div>
    </Sheet>
  );
}

export const greeting = (d: Date) => { const h = d.getHours(); return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'; };
export { BRAND };
