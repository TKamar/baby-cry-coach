import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { actionSteps, emergencyNumber, getNeed, getSign, needs, redFlags, signs } from '../content'
import { scoreNeeds } from '../engine/score'
import type { EngineResult, NeedId, Reason } from '../engine/types'
import { db } from '../db/db'
import { ageInDays, learnedWeights, logContext } from '../db/context'
import { FOLLOW_UP_AFTER_MIN } from '../db/followUp'
import { currentLang } from '../i18n'

type Step = 'redFlags' | 'signs' | 'sound' | 'result'

/**
 * The identify flow: red flags -> body signs -> sound -> result.
 *
 * Each result is saved as a session; Home asks "did it help?" about it later
 * (FollowUpCard), and those answers feed back in as personal weights.
 *
 * TODO (per spec): video/audio capture with on-device MediaPipe analysis that
 * pre-ticks signs, and "guided observation" questions for signs the sensors
 * could not see.
 */
export default function Identify() {
  const { t } = useTranslation()
  const lang = currentLang()
  const [step, setStep] = useState<Step>('redFlags')
  const [flags, setFlags] = useState<string[]>([])
  const [seen, setSeen] = useState<string[]>([])
  const [result, setResult] = useState<EngineResult | null>(null)

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

  async function finish(heardSound?: NeedId) {
    const baby = await db.babies.toCollection().first()
    const ctx = await logContext()
    const r = scoreNeeds({
      // Without a profile, assume a one-month-old. Settings lets the parent fix this.
      ageDays: baby ? ageInDays(baby) : 30,
      ...ctx,
      signs: seen,
      heardSound,
      redFlags: flags,
      personalWeights: await learnedWeights(),
    })
    setResult(r)
    setStep('result')
    if (r.kind === 'needs') {
      await db.sessions.add({
        at: Date.now(),
        signs: seen,
        heardSound,
        primary: r.primary,
        secondary: r.secondary,
        confidence: r.confidence,
      })
    }
  }

  function reset() {
    setFlags([])
    setSeen([])
    setResult(null)
    setStep('redFlags')
  }

  if (step === 'redFlags') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-bold">{t('identify.redFlagsTitle')}</h1>
        <ul className="flex flex-col gap-2">
          {redFlags.map((f) => (
            <li key={f.id}>
              <label className="card flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 size-5 shrink-0"
                  checked={flags.includes(f.id)}
                  onChange={() => toggle(flags, setFlags, f.id)}
                />
                <span>{f.label[lang]}</span>
              </label>
            </li>
          ))}
        </ul>
        {flags.length > 0 ? (
          <button className="btn bg-red-600 text-white" onClick={() => finish()}>
            {t('identify.next')}
          </button>
        ) : (
          <button className="btn-primary" onClick={() => setStep('signs')}>
            {t('identify.noneOfThese')}
          </button>
        )}
      </div>
    )
  }

  if (step === 'signs') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-bold">{t('identify.signsTitle')}</h1>
        <p className="text-slate-400">{t('identify.signsHint')}</p>
        <p className="text-xs text-slate-400">{t('identify.videoComingSoon')}</p>
        <ul className="flex flex-col gap-2">
          {signs.map((s) => (
            <li key={s.id}>
              <label className="card flex items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={seen.includes(s.id)}
                  onChange={() => toggle(seen, setSeen, s.id)}
                />
                <span>{s.label[lang]}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setStep('redFlags')}>
            {t('identify.back')}
          </button>
          <button className="btn-primary flex-1" onClick={() => setStep('sound')}>
            {t('identify.next')}
          </button>
        </div>
      </div>
    )
  }

  if (step === 'sound') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-bold">{t('identify.soundTitle')}</h1>
        <p className="text-slate-400">{t('identify.soundHint')}</p>
        <div className="grid grid-cols-2 gap-2">
          {needs.map((n) => (
            <button key={n.id} className="btn-ghost py-5" onClick={() => finish(n.id)}>
              <span className="block text-2xl">{n.sound[lang]}</span>
              <span className="block text-sm text-slate-400">{n.name[lang]}</span>
            </button>
          ))}
          <button className="btn-ghost py-5" onClick={() => finish(undefined)}>
            {t('identify.notSure')}
          </button>
        </div>
        <button className="btn-ghost" onClick={() => setStep('signs')}>
          {t('identify.back')}
        </button>
      </div>
    )
  }

  if (!result) return null

  if (result.kind === 'emergency') {
    const number = emergencyNumber.IL
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-red-400">{t('emergency.title')}</h1>
        <p>{t('emergency.body')}</p>
        <a href={`tel:${number}`} className="btn block bg-red-600 py-6 text-center text-xl text-white">
          {t('emergency.call', { number })}
        </a>
        <button className="btn-ghost" onClick={reset}>
          {t('identify.startOver')}
        </button>
      </div>
    )
  }

  const primary = getNeed(result.primary)
  const secondary = getNeed(result.secondary)
  const conf =
    result.confidence > 0.5 ? 'confidenceHigh' : result.confidence > 0.2 ? 'confidenceMid' : 'confidenceLow'

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">{t('identify.result')}</h1>
      <section className="card">
        <p className="text-sm text-slate-400">{t('identify.primary')}</p>
        <p className="text-2xl font-bold text-amber-300">{primary.name[lang]}</p>
        <p className="mt-2 text-sm text-slate-400">{t('identify.secondary')}</p>
        <p className="text-lg">{secondary.name[lang]}</p>
        <p className="mt-2 text-sm text-slate-400">
          {t('identify.confidence')}: {t(`identify.${conf}`)}
        </p>
      </section>

      <section className="card">
        <h2 className="mb-2 font-semibold">{t('identify.whatToDo')}</h2>
        <ol className="list-decimal space-y-1 ps-5">
          {actionSteps(result.primary, result.secondary).map((s, i) => (
            <li key={i}>{s[lang]}</li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h2 className="mb-2 font-semibold">{t('identify.tips')}</h2>
        <ul className="list-disc space-y-1 ps-5 text-slate-300">
          {primary.tips.map((tip, i) => (
            <li key={i}>{tip[lang]}</li>
          ))}
        </ul>
      </section>

      {result.reasons.length > 0 && (
        <section className="card text-sm text-slate-400">
          <h2 className="mb-1 font-semibold text-slate-300">{t('identify.basedOn')}</h2>
          <ReasonList reasons={result.reasons} />
        </section>
      )}

      <p className="text-sm text-slate-400">{t('followUp.scheduled', { minutes: FOLLOW_UP_AFTER_MIN })}</p>

      <p className="text-xs text-slate-400">{t('app.disclaimer')}</p>
      <button className="btn-ghost" onClick={reset}>
        {t('identify.startOver')}
      </button>
    </div>
  )
}

function ReasonList({ reasons }: { reasons: Reason[] }) {
  const { t } = useTranslation()
  const lang = currentLang()
  const text = (r: Reason) => {
    switch (r.kind) {
      case 'sign':
        return getSign(r.sign)?.label[lang] ?? r.sign
      case 'sound':
        return t('reason.sound', { sound: getNeed(r.need).sound[lang] })
      case 'sinceFeed':
        return t('reason.sinceFeed', { minutes: r.minutes })
      case 'recentFeed':
        return t('reason.recentFeed')
      case 'awake':
        return t('reason.awake', { minutes: r.minutes })
      case 'growthSpurt':
        return t('reason.growthSpurt')
      case 'personal':
        return t('reason.personal', { action: getNeed(r.need).firstAction[lang] })
    }
  }
  // A sign can support several needs; show it once.
  const unique = [...new Set(reasons.map(text))]
  return <p>{unique.join(' · ')}</p>
}
