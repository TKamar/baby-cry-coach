import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type LogKind } from '../db/db'

const KINDS: LogKind[] = ['fed', 'fellAsleep', 'wokeUp', 'diaper']

/** Quick one-tap log. Feeds the engine with time since feed and time awake. */
export default function Log() {
  const { t, i18n } = useTranslation()
  const recent = useLiveQuery(() => db.log.orderBy('at').reverse().limit(20).toArray(), [])
  const timeFmt = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">{t('log.title')}</h1>
      <div className="grid grid-cols-2 gap-2">
        {KINDS.map((kind) => (
          <button key={kind} className="btn-ghost py-6 text-lg" onClick={() => db.log.add({ kind, at: Date.now() })}>
            {t(`log.${kind}`)}
          </button>
        ))}
      </div>
      <section className="card">
        <h2 className="mb-2 font-semibold">{t('log.recent')}</h2>
        {recent && recent.length > 0 ? (
          <ul className="space-y-1 text-slate-300">
            {recent.map((e) => (
              <li key={e.id} className="flex justify-between">
                <span>{t(`log.${e.kind}`)}</span>
                <span className="text-slate-500">{timeFmt.format(e.at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-400">{t('log.empty')}</p>
        )}
      </section>
    </div>
  )
}
