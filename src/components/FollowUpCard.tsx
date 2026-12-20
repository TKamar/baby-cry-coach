import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { getNeed } from '../content'
import { db, type CrySession } from '../db/db'
import { pendingFollowUp } from '../db/followUp'
import { NEED_IDS, type NeedId } from '../engine/types'
import { currentLang } from '../i18n'
import { useFormatMinutes } from './Duration'

type Answer = NeedId | 'nothing' | 'skip'

function saveAnswer(session: CrySession, a: Answer) {
  const feedbackAt = Date.now()
  if (a === 'skip') return db.sessions.update(session.id!, { feedbackAt })
  if (a === 'nothing') return db.sessions.update(session.id!, { feedbackAt, helped: false })
  return db.sessions.update(session.id!, { feedbackAt, helped: true, whatHelped: a })
}

/** "Did it help?" for the latest crying session, shown on Home once the follow-up time has passed. */
export default function FollowUpCard({ now }: { now: number }) {
  const { t } = useTranslation()
  const lang = currentLang()
  const fmt = useFormatMinutes()
  const recent = useLiveQuery(() => db.sessions.orderBy('at').reverse().limit(20).toArray(), [])
  const [showOthers, setShowOthers] = useState(false)
  const [message, setMessage] = useState<'thanks' | 'nothing' | null>(null)

  async function answer(session: CrySession, a: Answer) {
    await saveAnswer(session, a)
    setShowOthers(false)
    setMessage(a === 'nothing' ? 'nothing' : a === 'skip' ? null : 'thanks')
  }

  if (message) {
    return (
      <section className="card flex items-start gap-3" role="status">
        <p className="flex-1 text-slate-200">{t(message === 'thanks' ? 'followUp.thanks' : 'followUp.nothingHint')}</p>
        <button className="btn-ghost px-3 py-1 text-sm" onClick={() => setMessage(null)} aria-label={t('followUp.dismiss')}>
          ✓
        </button>
      </section>
    )
  }

  const session = recent && pendingFollowUp(recent, now)
  if (!session) return null

  const name = (n: NeedId) => getNeed(n).name[lang]
  const action = (n: NeedId) => getNeed(n).firstAction[lang]
  const others = NEED_IDS.filter((n) => n !== session.primary && n !== session.secondary)
  const minutesAgo = Math.round((now - session.at) / 60_000)

  return (
    <section className="card flex flex-col gap-3 border border-amber-400/50">
      <div>
        <h2 className="text-lg font-semibold">{t('followUp.title')}</h2>
        <p className="text-sm text-slate-400">
          {t('followUp.body', { time: fmt(minutesAgo), need: name(session.primary) })}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {/* Buttons name what the parent did (the need's first action), e.g. "Feed". */}
        {[session.primary, session.secondary].map((n) => (
          <button key={n} className="btn-ghost py-3" onClick={() => answer(session, n)}>
            {action(n)}
          </button>
        ))}
        {showOthers ? (
          others.map((n) => (
            <button key={n} className="btn-ghost py-3" onClick={() => answer(session, n)}>
              {action(n)}
            </button>
          ))
        ) : (
          <button className="btn-ghost py-3" onClick={() => setShowOthers(true)}>
            {t('followUp.somethingElse')}
          </button>
        )}
        <button className="btn-ghost py-3" onClick={() => answer(session, 'nothing')}>
          {t('followUp.nothing')}
        </button>
        <button className="py-2 text-sm text-slate-400 underline" onClick={() => answer(session, 'skip')}>
          {t('followUp.skip')}
        </button>
      </div>
    </section>
  )
}
