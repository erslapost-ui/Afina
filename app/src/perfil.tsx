/** Perfil: piel, objetivos, diagnóstico declarado, recordatorios, apariencia, datos y avisos. */
import { useEffect, useState } from 'preact/hooks';
import { installMode, onInstallChange, promptInstall } from './install';
import type { Objective } from '../../engine/src/types';
import { useApp } from './app';
import { APP_VERSION, BRAND } from './brand';
import { CONCERN_CODES, DIAGNOSES, DISCLAIMER, OBJECTIVES, RED_FLAGS } from './catalog';
import { Icon, Logo } from './icons';
import { clearPhotos } from './photos';
import { platform } from './platform';
import { clearLocalCatalog } from './products';
import { askNotify, canSystemNotify, scheduleRoutineReminders } from './reminders';
import { clearState, emptyState, type AppState } from './store';
import { Section, Sheet } from './ui';

const SKIN: [NonNullable<AppState['profile']['skinType']>, string][] = [['dry', 'Seca'], ['normal', 'Normal'], ['combination', 'Mixta'], ['oily', 'Grasa']];

export function Perfil({ reset, replace }: { reset: () => void; replace: (s: AppState) => void }) {
  const { s, set, toast } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [backup, setBackup] = useState<'out' | 'in' | null>(null);
  const [avoid, setAvoid] = useState((s.profile.avoidList ?? []).join(', '));
  const goals = s.objectives.map((o) => o.code).filter((c) => c !== 'maintenance');
  const setGoals = (codes: string[]) => set((x) => ({ ...x, objectives: codes.map((code, i) => ({ code, priority: (i + 1) as Objective['priority'] })), mode: x.hasDiagnosis === 'si' ? 'acompañamiento' : codes.length ? 'objetivos' : 'mantenimiento' }));
  const prof = (p: Partial<AppState['profile']>) => set((x) => ({ ...x, profile: { ...x.profile, ...p } }));
  const diag = s.profile.declaredDiagnoses ?? [];
  const sett = (p: Partial<NonNullable<AppState['settings']>>) => set((x) => ({ ...x, settings: { ...x.settings, ...p } }));

  return (
    <div class="screen-pad perfil">
      <h1>Perfil</h1>

      <InstallCard />

      <Section title="Tu piel">
        <div class="chips">{SKIN.map(([v, l]) => <button key={v} class={`chip ${s.profile.skinType === v ? 'is-on' : ''}`} aria-pressed={s.profile.skinType === v} onClick={() => prof({ skinType: v })}>{l}</button>)}</div>
        <label class="check"><input type="checkbox" checked={!!s.profile.sensitive} onChange={(e) => prof({ sensitive: (e.target as HTMLInputElement).checked })} /><span>Suele reaccionar a productos nuevos (sensible)</span></label>
      </Section>

      <Section title="Tus objetivos" aside={<small class="muted">hasta 3, por orden</small>}>
        <div class="chips">
          {CONCERN_CODES.map((c) => { const pos = goals.indexOf(c), on = pos >= 0; return <button key={c} class={`chip ${on ? 'is-on' : ''}`} aria-pressed={on} disabled={!on && goals.length >= 3} onClick={() => setGoals(on ? goals.filter((x) => x !== c) : [...goals, c])}>{on && <b class="chip__n">{pos + 1}</b>}{OBJECTIVES[c].label}</button>; })}
        </div>
        {!goals.length && <p class="small muted">Sin objetivos, la nota se centra en mantenimiento: limpieza, hidratación y fotoprotección.</p>}
      </Section>

      <Section title="Diagnóstico de un profesional">
        {!s.consent.health ? (
          <div class="stack"><p class="small muted">Para guardar un diagnóstico, que es un dato de salud, necesitas dar tu permiso. Se queda en este dispositivo.</p><button class="btn btn--secondary btn--small" onClick={() => set((x) => ({ ...x, consent: { ...x.consent, health: true, at: new Date().toISOString() } }))}>Permitir guardar datos de salud</button></div>
        ) : (
          <>
            <p class="small muted">La app no lo evalúa ni recomienda productos para él: solo lo usa para ser más prudente con ingredientes irritantes y respetar lo que te hayan indicado.</p>
            <div class="chips">{DIAGNOSES.map((d) => { const on = diag.includes(d.code); return <button key={d.code} class={`chip ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => { const n = on ? diag.filter((x) => x !== d.code) : [...diag, d.code]; set((x) => ({ ...x, hasDiagnosis: n.length ? 'si' : 'no', mode: n.length ? 'acompañamiento' : x.objectives.length ? 'objetivos' : 'mantenimiento', profile: { ...x.profile, declaredDiagnoses: n } })); }}>{d.label}</button>; })}</div>
            <button class="linkbtn small" onClick={() => set((x) => ({ ...x, consent: { ...x.consent, health: false }, hasDiagnosis: null, profile: { ...x.profile, declaredDiagnoses: [] } }))}>Retirar el permiso y borrar el diagnóstico</button>
          </>
        )}
      </Section>

      <Section title="Ingredientes que quieres evitar">
        <textarea rows={2} value={avoid} onInput={(e) => setAvoid((e.target as HTMLTextAreaElement).value)} onBlur={() => prof({ avoidList: avoid.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean) })} placeholder="Parfum, Alcohol denat." aria-label="Ingredientes a evitar, separados por comas" />
        <p class="small muted">Separados por comas. Bajan la nota de los productos que los llevan.</p>
      </Section>

      <Section title="Recordatorios">
        <div class="fields fields--row">
          <label class="field"><span>Mañana</span><input type="time" value={s.settings?.remindAM ?? ''} onInput={(e) => sett({ remindAM: (e.target as HTMLInputElement).value || undefined })} /></label>
          <label class="field"><span>Noche</span><input type="time" value={s.settings?.remindPM ?? ''} onInput={(e) => sett({ remindPM: (e.target as HTMLInputElement).value || undefined })} /></label>
        </div>
        {canSystemNotify()
          ? <button class="btn btn--secondary btn--small" onClick={async () => { if (await askNotify()) { await scheduleRoutineReminders(s.settings?.remindAM, s.settings?.remindPM); toast({ title: 'Recordatorios programados', icon: 'bell' }); } else toast({ title: 'Sin permiso para avisos', icon: 'info' }); }}><Icon name="bell" size={18} />Activar avisos</button>
          : <p class="small muted">Los avisos del sistema llegan con la app instalada en el móvil. {platform() === 'artifact' ? 'En esta vista previa no se envían.' : ''}</p>}
      </Section>

      <Section title="Sonido">
        <label class="check"><input type="checkbox" checked={s.settings?.sound !== false} onChange={(e) => sett({ sound: (e.target as HTMLInputElement).checked })} /><span>Sonidos al completar pasos, días y logros</span></label>
      </Section>

      <Section title="Apariencia">
        <div class="seg">{([['auto', 'Automática'], ['light', 'Clara'], ['dark', 'Oscura']] as const).map(([v, l]) => <button key={v} class={(s.settings?.theme ?? 'auto') === v ? 'is-on' : ''} aria-pressed={(s.settings?.theme ?? 'auto') === v} onClick={() => sett({ theme: v })}>{l}</button>)}</div>
      </Section>

      <Section title="Tus datos">
        <p class="small muted">Todo se guarda solo en este dispositivo: no hay cuenta ni servidor. Las fotos de etiquetas que pidas leer se envían a Claude en la vista previa.</p>
        <div class="actions actions--row">
          <button class="btn btn--secondary btn--small" onClick={() => setBackup('out')}><Icon name="download" size={18} />Copia de seguridad</button>
          <button class="btn btn--secondary btn--small" onClick={() => setBackup('in')}><Icon name="upload" size={18} />Restaurar</button>
        </div>
        <button class="btn btn--danger-ghost btn--small" onClick={() => setConfirm(true)}><Icon name="trash" size={18} />Borrar todos mis datos</button>
      </Section>

      <Section title="Antes de nada">
        <p class="note small">{DISCLAIMER}</p>
        <details class="flags"><summary>Cuándo consultar a un profesional</summary><ul>{RED_FLAGS.map((f) => <li key={f}>{f}</li>)}</ul><p class="small muted">Si notas alguna de estas señales, pide cita con tu médico o dermatólogo. La app no las valora.</p></details>
        <details class="more"><summary>Fuentes y licencias</summary>
          <ul class="small links">
            <li>Datos de producto: <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener">Open Beauty Facts</a>, base de datos con licencia ODbL; imágenes CC BY-SA.</li>
            <li>Protección solar: AEMPS y OMS (Índice UV).</li>
            <li>Cada aviso muestra su grado de evidencia (A–D) y su fuente.</li>
            <li>Lectura de códigos: ZXing (Apache 2.0) vía barcode-detector (MIT).</li>
          </ul>
          {platform() === 'web' && <p class="small"><a href="./privacidad.html" target="_blank" rel="noopener">Política de privacidad</a></p>}
        </details>
        <div class="about"><Logo size={28} /><span>{BRAND} · versión {APP_VERSION}</span></div>
      </Section>

      {confirm && (
        <Sheet label="Borrar datos" title="¿Borrar todo?" onClose={() => setConfirm(false)}>
          <p>Se borrarán tu armario, tu rutina, tu progreso, Fina y todas las fotos de este dispositivo. No se puede deshacer.</p>
          <div class="actions"><button class="btn btn--danger btn--block" onClick={async () => { clearState(); await clearPhotos(); await clearLocalCatalog(); setConfirm(false); reset(); }}>Borrar todo</button><button class="btn btn--ghost" onClick={() => setConfirm(false)}>Cancelar</button></div>
        </Sheet>
      )}
      {backup && <Backup mode={backup} onClose={() => setBackup(null)} replace={replace} />}
    </div>
  );
}

function Backup({ mode, onClose, replace }: { mode: 'out' | 'in'; onClose: () => void; replace: (s: AppState) => void }) {
  const { s, toast } = useApp();
  const json = JSON.stringify(s);
  const [txt, setTxt] = useState('');
  const [err, setErr] = useState('');
  return (
    <Sheet label="Copia de seguridad" title={mode === 'out' ? 'Copia de seguridad' : 'Restaurar una copia'} onClose={onClose}>
      {mode === 'out' ? (
        <div class="stack">
          <p class="small muted">Copia este texto y guárdalo donde quieras (notas, correo). No incluye las fotos.</p>
          <textarea rows={6} readOnly value={json} aria-label="Copia de seguridad" onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />
          <button class="btn btn--primary btn--block" onClick={async () => { try { await navigator.clipboard.writeText(json); toast({ title: 'Copiado', icon: 'check' }); } catch { toast({ title: 'Selecciona el texto y cópialo', icon: 'info' }); } }}>Copiar</button>
        </div>
      ) : (
        <div class="stack">
          <p class="small muted">Pega aquí una copia. Sustituirá los datos actuales.</p>
          <textarea rows={6} value={txt} onInput={(e) => setTxt((e.target as HTMLTextAreaElement).value)} aria-label="Texto de la copia" />
          {err && <p class="small bad">{err}</p>}
          <button class="btn btn--primary btn--block" disabled={!txt.trim()} onClick={() => { try { const x = JSON.parse(txt); if (x?.schema !== 1 || !Array.isArray(x.inventory)) throw 0; replace({ ...emptyState(), ...x }); onClose(); toast({ title: 'Datos restaurados', icon: 'check' }); } catch { setErr('Ese texto no es una copia válida.'); } }}>Restaurar</button>
        </div>
      )}
    </Sheet>
  );
}

function InstallCard() {
  const [mode, setMode] = useState(installMode());
  const [done, setDone] = useState(false);
  useEffect(() => onInstallChange(() => setMode(installMode())), []);
  if (mode === 'none' || mode === 'installed') return null;
  return (
    <section class="card install" aria-label="Instalar la app">
      <header class="row"><span class="install__icon"><Logo size={40} /></span><div class="grow"><h2>Instala {BRAND} en tu móvil</h2><p class="small muted">Se abre desde la pantalla de inicio, a pantalla completa y sin conexión.</p></div></header>
      {mode === 'prompt' && <button class="btn btn--primary btn--block" onClick={async () => setDone(await promptInstall())}><Icon name="download" size={18} />Instalar</button>}
      {mode === 'ios' && <ol class="install__steps small"><li>Abre esta página en <b>Safari</b>.</li><li>Toca <b>Compartir</b> (el cuadrado con la flecha hacia arriba).</li><li>Elige <b>Añadir a pantalla de inicio</b> y toca <b>Añadir</b>.</li></ol>}
      {mode === 'manual' && <p class="small">En el menú del navegador, elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</p>}
      {done && <p class="small">Instalada. Ya la tienes en la pantalla de inicio.</p>}
      <p class="small muted">Tus datos se guardan en este dispositivo. Si borras los datos del navegador, se borran también: haz copias desde «Tus datos».</p>
    </section>
  );
}
