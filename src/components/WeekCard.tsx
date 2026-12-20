import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { milestonesFor, safeSleepTipFor } from '../content'
import { ageInDays } from '../db/context'
import type { Baby } from '../db/db'
import { weekInfo } from '../engine/age'
import { currentLang } from '../i18n'
import { useFormatMinutes } from './Duration'

/** "Your week": age, typical rhythms, growth spurts, milestones and a safe-sleep tip. */
export default function WeekCard({ baby, now }: { baby: Baby | undefined; now: number }) {
  const { t } = useTranslation()
  const lang = currentLang()
  const fmt = useFormatMinutes()

  if (!baby?.birthDate) {
    return (
      <section className="card text-slate-300">
        <h2 className="mb-1 font-semibold">{t('week.title')}</h2>
        <p>{t('week.noProfile')}</p>
        <Link to="/settings" className="mt-2 inline-block text-amber-300 underline">
          {t('week.addProfile')}
        </Link>
      </section>
    )
  }

  const days = ageInDays(baby, now)
  const info = weekInfo(days)
  const ageWeeks = Math.floor(days / 7)
  const ageLabel = info.week <= 52 ? t('week.weekN', { week: info.week }) : t('week.monthsN', { months: info.months })

  return (
    <section className="card flex flex-col gap-3">
      <header>
        <p className="text-sm text-slate-400">
          {t('week.title')}
          {baby.name ? ` · ${baby.name}` : ''}
        </p>
        <h2 className="text-xl font-bold text-amber-300">
          {ageLabel}
          {baby.dueDate && <span className="ms-2 text-sm font-normal text-slate-400">({t('week.corrected')})</span>}
        </h2>
      </header>

      {info.growthSpurt && (
        <p className="rounded-xl bg-amber-400/10 p-3 text-amber-100">
          {t(info.growthSpurt === 'now' ? 'week.growthSpurtNow' : 'week.growthSpurtSoon')}
        </p>
      )}

      <ul className="space-y-1 text-slate-300">
        <li>{t('week.wakeWindow', { time: fmt(info.wakeWindowMin) })}</li>
        <li>{t('week.feedInterval', { time: fmt(info.feedIntervalMin) })}</li>
      </ul>

      <div>
        <h3 className="mb-1 font-semibold">{t('week.milestonesTitle')}</h3>
        <ul className="list-disc space-y-1 ps-5 text-slate-300">
          {milestonesFor(ageWeeks).map((m, i) => (
            <li key={i}>{m[lang]}</li>
          ))}
        </ul>
        <p className="mt-1 text-xs text-slate-500">{t('week.milestonesNote')}</p>
      </div>

      <div>
        <h3 className="mb-1 font-semibold">{t('week.sleepTitle')}</h3>
        <p className="text-slate-300">{safeSleepTipFor(ageWeeks)[lang]}</p>
      </div>
    </section>
  )
}
