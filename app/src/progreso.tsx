/** Progreso: Fina y su brillo, racha, semana, próximos logros, cuaderno de descubrimientos, objetivos y diario de fotos. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { objectiveCoverage } from '../../engine/src/routine';
import { useApp } from './app';
import { DISCOVERIES, type Discovery } from './descubrimientos';
import { DiscoveryView, WeekStrip } from './hoy';
import { Icon } from './icons';
import { Fina } from './mascota';
import { engineSteps } from './model';
import { deletePhoto, listPhotos, putPhoto, toJpeg, type PhotoRec } from './photos';
import { achievementState, brillo, KIND_LABEL, nextAchievements, SKY_DECOR, skyState, STAGES, stageFor, streakInfo, tunedDays, weekSummary, type MedalKind } from './progress';
import { Sky } from './sky';
import { sPop } from './sound';
import { fmtDate, todayISO, uid } from './store';
import { Medal, Section, Sheet } from './ui';

export function Progreso() {
  const { s, toast } = useApp();
  const b = brillo(s), st = stageFor(b), nx = STAGES.find((x) => x.n === st.n + 1);
  const pct = nx ? Math.round(((b - st.min) / (nx.min - st.min)) * 100) : 100;
  const streak = streakInfo(s);
  const sky = skyState(s);
  const wk = weekSummary(s);
  const next = nextAchievements(s, 3);
  const all = achievementState(s);
  const [disc, setDisc] = useState<Discovery | null>(null);
  const [how, setHow] = useState(false);
  const found = s.discoveries?.found ?? {};
  const cov = s.objectives.length ? objectiveCoverage(s.objectives, engineSteps(s).steps) : [];

  return (
    <div class="screen-pad progreso">
      <h1>Progreso</h1>
      <section class="card card--hero fina-card" aria-label="Tu cielo y Fina">
        <Sky days={tunedDays(s)} height={230}>
          <Fina stage={st.n} mood={streak.todayTuned ? 'fiesta' : 'feliz'} size={130} onPoke={() => { sPop(); toast({ title: 'Fina está contenta de verte', icon: 'heart' }); }} />
        </Sky>
        <div class="fina-card__body">
          <div class="skycount"><b>{sky.stars}</b><span>{sky.stars === 1 ? 'estrella en tu cielo' : 'estrellas en tu cielo'}</span></div>
          {sky.next ? <p class="small muted">{sky.next.at - sky.stars === 1 ? 'Falta 1 día completo' : `Faltan ${sky.next.at - sky.stars} días completos`} para {sky.next.name.toLowerCase()}.</p> : <p class="small muted">Has encendido todos los adornos del cielo.</p>}
          <div class="decor" aria-label="Adornos del cielo">{SKY_DECOR.map((d) => <span key={d.id} class={`decor__i ${sky.stars >= d.at ? 'is-on' : ''}`} title={d.name}><small>{d.at}</small></span>)}</div>
          <hr class="sep" />
          <p class="eyebrow">Fina · etapa {st.n} de 5</p>
          <h2>{st.name}</h2>
          <div class="glow-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={nx ? `Brillo hacia ${nx.name}` : 'Etapa máxima'}><span style={{ width: `${pct}%` }} /></div>
          <p class="small muted">{nx ? `${b} de brillo · faltan ${nx.min - b} para ${nx.name}` : `${b} de brillo · etapa máxima`}</p>
          <div class="stages" aria-hidden="true">{STAGES.map((x) => <span key={x.n} class={x.n <= st.n ? 'is-on' : ''}><Fina stage={x.n} size={38} /></span>)}</div>
          <button class="linkbtn" onClick={() => setHow(true)}>Cómo gana brillo Fina</button>
        </div>
      </section>

      <div class="stats">
        <div class="stat"><Icon name="flame" size={20} /><b>{streak.days}</b><small>días seguidos</small></div>
        <div class="stat"><Icon name="spark" size={20} /><b>{Math.max(s.bestStreak ?? 0, streak.days)}</b><small>mejor racha</small></div>
        <div class="stat"><Icon name="shield" size={20} /><b>{wk.sun}</b><small>reaplicaciones esta semana</small></div>
      </div>

      <Section title="Esta semana">
        <WeekStrip s={s} />
        <p class="small muted">{wk.tuned} {wk.tuned === 1 ? 'día afinado' : 'días afinados'} de 7{wk.disc ? `, ${wk.disc} ${wk.disc === 1 ? 'descubrimiento' : 'descubrimientos'}` : ''}{wk.reactions.length ? ` · tu piel: ${[...new Set(wk.reactions)].join(', ').toLowerCase()}` : ''}. {streak.paused.length ? 'Se ha usado la pausa semanal: la racha sigue.' : 'Tienes una pausa por semana: un día sin completar no rompe la racha.'}</p>
      </Section>

      <Section title="Próximos logros" aside={<small class="muted">{all.filter((x) => x.earned).length} de {all.length}</small>}>
        <ul class="next-ach">
          {next.map(({ a, n, goal }) => (
            <li key={a.id}><Medal a={a} earned={false} size={48} progress={n / goal} /><span class="grow"><b>{a.title}</b><small>{a.how}</small><span class="mini-bar"><i style={{ width: `${(n / goal) * 100}%` }} /></span></span><small class="muted">{n}/{goal}</small></li>
          ))}
        </ul>
        <details class="more">
          <summary>Ver todos los logros</summary>
          {(Object.keys(KIND_LABEL) as MedalKind[]).map((k) => (
            <div key={k} class="medal-group"><h4>{KIND_LABEL[k]}</h4>
              <ul class="medals">{all.filter((x) => x.a.kind === k).map(({ a, n, goal, earned, date }) => <li key={a.id} class={earned ? 'is-earned' : ''}><Medal a={a} earned={earned} size={56} progress={n / goal} /><b>{a.title}</b><small>{earned ? (date ? fmtDate(date) : 'Conseguido') : `${n}/${goal}`}</small></li>)}</ul>
            </div>
          ))}
        </details>
      </Section>

      <Section title="Cuaderno de descubrimientos" aside={<small class="muted">{Object.keys(found).length} de {DISCOVERIES.length}</small>} id="cuaderno">
        <p class="small muted">Cada día que completas la mañana o la noche, Fina vuelve con algo nuevo y con su fuente.</p>
        <ul class="notebook">
          {DISCOVERIES.map((d, i) => found[d.id]
            ? <li key={d.id}><button class={`page page--${d.topic}`} onClick={() => setDisc(d)}><span class="page__n">{i + 1}</span><b>{d.title}</b></button></li>
            : <li key={d.id}><span class="page page--locked" aria-label="Por descubrir"><span class="page__n">{i + 1}</span><Icon name="lock" size={16} /></span></li>)}
        </ul>
      </Section>

      {cov.length > 0 && (
        <Section title="Tus objetivos">
          <ul class="cover">
            {cov.map((c) => (
              <li key={c.code}>
                <div class="row-between"><b>{c.label}</b><small class="muted">{c.actives[0] ? c.actives[0].productName : 'sin cubrir'}</small></div>
                <span class="mini-bar mini-bar--decision"><i style={{ width: `${c.pct}%` }} /></span>
                {c.pct === 0 && <small class="muted">Ningún paso de tu rutina lo trabaja ahora.</small>}
              </li>
            ))}
          </ul>
          <p class="small muted">Se mide por los activos de tu rutina, su posición en la lista y su grado de evidencia. No mide cambios en tu piel.</p>
        </Section>
      )}

      <PhotoDiary />

      {disc && <Sheet label="Descubrimiento" onClose={() => setDisc(null)}><DiscoveryView d={disc} /></Sheet>}
      {how && (
        <Sheet label="Cómo gana brillo Fina" title="Cómo gana brillo Fina" onClose={() => setHow(false)}>
          <ul class="howlist">
            <li><b>+10</b> cada día completo (todos los pasos programados), que además enciende una estrella en tu cielo</li>
            <li><b>+3</b> cada mañana o noche completa</li>
            <li><b>+4</b> cada reaplicación de protector a tiempo en modo sol</li>
            <li><b>+5</b> cada descubrimiento nuevo</li>
            <li><b>+8</b> cada logro</li>
          </ul>
          <p class="small muted">Añadir productos o aplicar más de lo planificado no suma: lo que cuenta es la constancia con tu rutina. Fina nunca se pone triste si un día no puedes.</p>
        </Sheet>
      )}
    </div>
  );
}

function PhotoDiary() {
  const { s, set } = useApp();
  const [list, setList] = useState<PhotoRec[]>([]);
  const [light, setLight] = useState<'natural' | 'interior'>('natural');
  const inp = useRef<HTMLInputElement>(null);
  const reload = () => listPhotos('piel').then((l) => setList(l.sort((a, b) => a.date.localeCompare(b.date))));
  useEffect(() => { reload(); }, []);
  const add = async (f?: File) => { if (!f) return; const dataUrl = await toJpeg(f, 720); await putPhoto({ id: uid(), kind: 'piel', date: todayISO(), light, dataUrl }); reload(); };
  return (
    <Section title="Diario de fotos" id="fotos">
      {!s.consent.photos ? (
        <div class="stack">
          <p class="small muted">Guarda fotos de tu cara con luz natural e interior para comparar el aspecto con el tiempo. Se quedan en este dispositivo.</p>
          <button class="btn btn--secondary btn--small" onClick={() => set((x) => ({ ...x, consent: { ...x.consent, photos: true, at: new Date().toISOString() } }))}>Permitir guardar fotos de mi cara</button>
        </div>
      ) : (
        <div class="stack">
          <div class="seg">{(['natural', 'interior'] as const).map((l) => <button key={l} class={light === l ? 'is-on' : ''} aria-pressed={light === l} onClick={() => setLight(l)}>Luz {l}</button>)}</div>
          <p class="small muted">Cara limpia, sin flash, de frente y a la misma distancia que la vez anterior.</p>
          <button class="btn btn--secondary btn--small" onClick={() => inp.current?.click()}><Icon name="camera" size={18} />Añadir foto</button>
          <input ref={inp} type="file" accept="image/*" capture="user" hidden onChange={(e) => add((e.target as HTMLInputElement).files?.[0])} />
          {list.filter((p) => p.light === light).length > 0 && (
            <ul class="diary">{list.filter((p) => p.light === light).map((p) => <li key={p.id}><img src={p.dataUrl} alt={`Foto del ${fmtDate(p.date)}`} /><small>{fmtDate(p.date)}</small><button class="iconbtn iconbtn--sm" aria-label="Borrar foto" onClick={async () => { await deletePhoto(p.id); reload(); }}><Icon name="trash" size={14} /></button></li>)}</ul>
          )}
        </div>
      )}
    </Section>
  );
}
