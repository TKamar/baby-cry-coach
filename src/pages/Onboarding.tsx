import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import BabyForm from '../components/BabyForm'
import LanguageToggle from '../components/LanguageToggle'
import { emergencyNumber } from '../content'
import { db } from '../db/db'

/** First run: what the app is, the disclaimer, then an optional baby profile. */
export default function Onboarding() {
  const { t } = useTranslation()
  const [step, setStep] = useState<'welcome' | 'profile'>('welcome')
  const points = t('onboarding.points', { returnObjects: true }) as string[]

  const navigate = useNavigate()

  // Writing the flag switches App to the main screens (it watches this table).
  async function finish() {
    await db.meta.put({ key: 'onboardedAt', value: Date.now() })
    navigate('/')
  }

  if (step === 'welcome') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex justify-end">
          <LanguageToggle />
        </div>
        <header>
          <h1 className="text-2xl font-bold">{t('onboarding.welcomeTitle')}</h1>
          <p className="mt-2 text-slate-300">{t('onboarding.welcomeBody')}</p>
        </header>
        <ul className="flex flex-col gap-2">
          {points.map((p, i) => (
            <li key={i} className="card text-slate-200">
              {p}
            </li>
          ))}
        </ul>
        <section className="rounded-2xl border border-amber-400/60 p-4">
          <h2 className="mb-1 font-semibold text-amber-300">{t('onboarding.disclaimerTitle')}</h2>
          <p className="text-slate-200">{t('onboarding.disclaimer', { number: emergencyNumber.IL })}</p>
        </section>
        <button className="btn-primary py-4 text-lg" onClick={() => setStep('profile')}>
          {t('onboarding.accept')}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold">{t('onboarding.profileTitle')}</h1>
        <p className="mt-2 text-slate-300">{t('onboarding.profileHint')}</p>
      </header>
      <section className="card">
        <BabyForm submitLabel={t('onboarding.finish')} onSaved={finish} />
      </section>
      <button className="btn-ghost" onClick={finish}>
        {t('onboarding.skip')}
      </button>
    </div>
  )
}
