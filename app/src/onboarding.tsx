import { useState } from 'preact/hooks';
import type { Objective } from '../../engine/src/types';
import { CONCERN_CODES, DIAGNOSES, DISCLAIMER, OBJECTIVES, RED_FLAGS } from './catalog';
import { CONSENT_VERSION, type AppState } from './store';
import shelfImg from './assets/shelf.webp';
import { Logo } from './icons';
import { BRAND, BRAND_TAGLINE } from './brand';

type Step = 'hello' | 'consent' | 'diagnosis' | 'diagnosis-detail' | 'concerns' | 'skin' | 'done';

export function Onboarding({ initial, onFinish, onExamples }: { initial: AppState; onFinish: (s: AppState) => void; onExamples: () => void }) {
  const [s, setS] = useState<AppState>(initial);
  const [step, setStep] = useState<Step>('hello');
  const [hasConcerns, setHasConcerns] = useState<boolean | null>(null);
  const [concerns, setConcerns] = useState<string[]>(initial.objectives.map((o) => o.code).filter((c) => c !== 'maintenance'));
  const [onTreatment, setOnTreatment] = useState<boolean | null>(null);

  const patch = (p: Partial<AppState>) => setS((x) => ({ ...x, ...p }));
  const diagnoses = s.profile.declaredDiagnoses ?? [];

  const finish = () => {
    let mode: AppState['mode'] = 'mantenimiento';
    let objectives: Objective[] = [];
    if (s.hasDiagnosis === 'si') {
      mode = 'acompañamiento';
    } else if (hasConcerns && concerns.length) {
      mode = 'objetivos';
      objectives = concerns.map((code, i) => ({ code, priority: (i + 1) as 1 | 2 | 3 }));
    }
    onFinish({ ...s, mode, objectives, onboarded: true, consent: { ...s.consent, at: new Date().toISOString(), version: CONSENT_VERSION } });
  };

  const stepsOrder: Step[] = ['consent', 'diagnosis', 'concerns', 'skin'];
  const progress = step === 'hello' ? 0 : Math.max(0, stepsOrder.indexOf(step === 'diagnosis-detail' ? 'diagnosis' : step)) + 1;

  return (
    <div class="onb">
      <div class={`onb__progress ${step === 'hello' ? 'is-hidden' : ''}`} aria-hidden="true">
        {stepsOrder.map((_, i) => (
          <span class={i < progress ? 'is-on' : ''} key={i} />
        ))}
      </div>

      {step === 'hello' && (
        <div class="onb__card onb__hello">
          <div class="onb__brand"><Logo size={36} /><span>{BRAND}</span></div>
          <img class="shelf-art shelf-art--hello" src={shelfImg} alt="Fina en una balda junto a tres frascos" />
          <h1>{BRAND_TAGLINE}</h1>
          <p>Escanea lo que ya tienes, ordena tu mañana y tu noche y descubre si un producto nuevo encaja antes de comprarlo. Fina te acompaña cada día que completas tu rutina.</p>
          <div class="actions">
            <button class="btn btn--primary" onClick={() => setStep('consent')}>Empezar</button>
            <button class="btn btn--ghost" onClick={onExamples}>Ver la app con datos de ejemplo</button>
          </div>
        </div>
      )}

      {step === 'consent' && (
        <div class="onb__card">
          <p class="eyebrow">Antes de empezar</p>
          <h1>Tu piel, tu rutina y lo que guardas en el armario</h1>
          <p>Registra tus productos, organiza la rutina de mañana y noche y comprueba si un producto nuevo encaja con lo que ya usas.</p>
          <p class="note">{DISCLAIMER}</p>
          <div class="consent">
            <label class="check">
              <input id="consent-health" type="checkbox" checked={s.consent.health} onChange={(e) => patch({ consent: { ...s.consent, health: (e.target as HTMLInputElement).checked } })} />
              <span>
                <b>Acepto que la app guarde en este dispositivo información sobre mi piel</b>, incluido un diagnóstico si decido indicarlo. Es un dato de salud; no sale del dispositivo. Opcional.
              </span>
            </label>
            <label class="check">
              <input id="consent-photos" type="checkbox" checked={s.consent.photos} onChange={(e) => patch({ consent: { ...s.consent, photos: (e.target as HTMLInputElement).checked } })} />
              <span>
                <b>Acepto guardar fotos de mi cara en este dispositivo</b> para comparar mi evolución. Opcional; puedes activarlo después.
              </span>
            </label>
            <p class="muted">Puedes retirar cada permiso y borrar tus datos desde Perfil. Ninguna casilla viene marcada.</p>
          </div>
          <div class="actions">
            <button class="btn btn--primary" onClick={() => setStep('diagnosis')}>
              Continuar
            </button>
            <button class="btn btn--ghost" onClick={() => setStep('hello')}>Atrás</button>
          </div>
        </div>
      )}

      {step === 'diagnosis' && (
        <div class="onb__card">
          <p class="eyebrow">Pregunta 1</p>
          <h1>¿Tienes un diagnóstico dermatológico hecho por un médico o dermatólogo?</h1>
          {!s.consent.health && <p class="note">No has aceptado guardar información de salud, así que no guardaremos esta respuesta. Puedes responder «Prefiero no decirlo».</p>}
          <div class="choices">
            <button class="choice" disabled={!s.consent.health} onClick={() => { patch({ hasDiagnosis: 'si' }); setStep('diagnosis-detail'); }}>
              Sí
            </button>
            <button class="choice" onClick={() => { patch({ hasDiagnosis: 'no', profile: { ...s.profile, declaredDiagnoses: [] } }); setStep('concerns'); }}>
              No
            </button>
            <button class="choice" onClick={() => { patch({ hasDiagnosis: 'prefiero-no-decir', profile: { ...s.profile, declaredDiagnoses: [] } }); setStep('concerns'); }}>
              Prefiero no decirlo
            </button>
          </div>
          <Flags />
        </div>
      )}

      {step === 'diagnosis-detail' && (
        <div class="onb__card">
          <p class="eyebrow">Tu diagnóstico</p>
          <h1>¿Cuál te indicaron?</h1>
          <p class="muted">La app no lo evalúa ni propone productos para él. Lo usa para ser más prudente con ingredientes que pueden resultar irritantes y para no interferir con lo que te hayan indicado.</p>
          <div class="chips">
            {DIAGNOSES.map((d) => {
              const on = diagnoses.includes(d.code);
              return (
                <button key={d.code} class={`chip ${on ? 'is-on' : ''}`} aria-pressed={on}
                  onClick={() => patch({ profile: { ...s.profile, declaredDiagnoses: on ? diagnoses.filter((x) => x !== d.code) : [...diagnoses, d.code] } })}>
                  {d.label}
                </button>
              );
            })}
          </div>
          <h3>¿Sigues algún producto que te haya indicado un profesional?</h3>
          <div class="choices choices--row">
            <button class={`choice ${onTreatment === true ? 'is-on' : ''}`} onClick={() => setOnTreatment(true)}>Sí</button>
            <button class={`choice ${onTreatment === false ? 'is-on' : ''}`} onClick={() => setOnTreatment(false)}>No</button>
          </div>
          {onTreatment && <p class="note">Al terminar, escanéalo en Armario y marca «Indicado por un profesional». Quedará fijo en tu rutina y la nota de cualquier producto que choque con él no pasará de 3.</p>}
          <div class="actions">
            <button class="btn btn--primary" disabled={diagnoses.length === 0 || onTreatment === null} onClick={() => setStep('skin')}>
              Continuar
            </button>
            <button class="btn btn--ghost" onClick={() => setStep('diagnosis')}>Atrás</button>
          </div>
        </div>
      )}

      {step === 'concerns' && (
        <div class="onb__card">
          <p class="eyebrow">Pregunta 2</p>
          <h1>¿Tienes alguna preocupación sobre tu piel?</h1>
          <div class="choices choices--row">
            <button class={`choice ${hasConcerns === true ? 'is-on' : ''}`} onClick={() => setHasConcerns(true)}>Sí</button>
            <button class={`choice ${hasConcerns === false ? 'is-on' : ''}`} onClick={() => setHasConcerns(false)}>No</button>
          </div>
          {hasConcerns && (
            <>
              <p class="muted">Elige hasta 3, por orden de importancia. La primera pesa más en la nota.</p>
              <div class="chips">
                {CONCERN_CODES.map((c) => {
                  const pos = concerns.indexOf(c);
                  const on = pos >= 0;
                  return (
                    <button key={c} class={`chip ${on ? 'is-on' : ''}`} aria-pressed={on} disabled={!on && concerns.length >= 3}
                      onClick={() => setConcerns(on ? concerns.filter((x) => x !== c) : [...concerns, c])}>
                      {on && <b class="chip__n">{pos + 1}</b>}
                      {OBJECTIVES[c].label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {hasConcerns === false && <p class="note">Tu rutina se centrará en mantenimiento: limpieza, hidratación y fotoprotección.</p>}
          <div class="actions">
            <button class="btn btn--primary" disabled={hasConcerns === null || (hasConcerns && concerns.length === 0)} onClick={() => setStep('skin')}>
              Continuar
            </button>
            <button class="btn btn--ghost" onClick={() => setStep('diagnosis')}>Atrás</button>
          </div>
        </div>
      )}

      {step === 'skin' && (
        <div class="onb__card">
          <p class="eyebrow">Tu piel</p>
          <h1>¿Cómo describirías tu piel?</h1>
          <div class="chips">
            {(
              [
                ['dry', 'Seca'],
                ['normal', 'Normal'],
                ['combination', 'Mixta'],
                ['oily', 'Grasa'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} class={`chip ${s.profile.skinType === v ? 'is-on' : ''}`} aria-pressed={s.profile.skinType === v} onClick={() => patch({ profile: { ...s.profile, skinType: v } })}>
                {l}
              </button>
            ))}
          </div>
          <label class="check">
            <input id="sensitive" type="checkbox" checked={!!s.profile.sensitive} onChange={(e) => patch({ profile: { ...s.profile, sensitive: (e.target as HTMLInputElement).checked } })} />
            <span>Mi piel suele reaccionar a productos nuevos (sensible)</span>
          </label>
          <div class="actions">
            <button class="btn btn--primary" disabled={!s.profile.skinType} onClick={finish}>
              Empezar
            </button>
            <button class="btn btn--ghost" onClick={() => setStep(s.hasDiagnosis === 'si' ? 'diagnosis-detail' : 'concerns')}>Atrás</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Flags() {
  return (
    <details class="flags">
      <summary>Cuándo consultar a un profesional</summary>
      <ul>
        {RED_FLAGS.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <p class="muted">Si notas alguna de estas señales, pide cita con tu médico o dermatólogo. La app no las valora.</p>
    </details>
  );
}
