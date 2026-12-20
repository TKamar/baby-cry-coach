import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { logContext } from '../db/context'
import { useFormatMinutes } from '../components/Duration'
import FollowUpCard from '../components/FollowUpCard'
import WeekCard from '../components/WeekCard'
import { useNow } from '../components/useNow'

export default function Home() {
  const { t } = useTranslation()
  const fmt = useFormatMinutes()
  const now = useNow()
  // Re-runs whenever the log changes, and every tick of `now`.
  const ctx = useLiveQuery(() => db.log.count().then(() => logContext(now)), [now])
  const baby = useLiveQuery(() => db.babies.toCollection().first(), [])

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold">{t('app.name')}</h1>
        <p className="text-slate-400">{t('app.tagline')}</p>
      </header>

      <Link to="/identify" className="btn-primary block py-8 text-center text-2xl">
        {t('home.crying')}
        <span className="mt-1 block text-sm font-normal">{t('home.cryingHint')}</span>
      </Link>

      <FollowUpCard now={now} />

      <section className="card text-slate-300">
        {ctx?.minutesSinceFeed === undefined && ctx?.minutesAwake === undefined ? (
          <p>{t('home.noLog')}</p>
        ) : (
          <ul className="space-y-1">
            {ctx?.minutesSinceFeed !== undefined && <li>{t('home.lastFeed', { time: fmt(ctx.minutesSinceFeed) })}</li>}
            {ctx?.minutesAwake !== undefined && <li>{t('home.awakeFor', { time: fmt(ctx.minutesAwake) })}</li>}
          </ul>
        )}
      </section>

      <WeekCard baby={baby} now={now} />

      <p className="text-xs text-slate-400">{t('app.disclaimer')}</p>
    </div>
  )
}
