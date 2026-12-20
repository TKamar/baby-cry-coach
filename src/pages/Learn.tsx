import { useTranslation } from 'react-i18next'
import { getSign, needs } from '../content'
import { currentLang } from '../i18n'

/**
 * One short lesson per sound.
 * TODO (per spec): embedded YouTube example per sound, practice mode (stage 2).
 */
export default function Learn() {
  const { t } = useTranslation()
  const lang = currentLang()
  const listenTips = t('learn.listenTips', { returnObjects: true }) as string[]

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">{t('learn.title')}</h1>
      <p className="text-slate-300">{t('learn.intro')}</p>

      <section className="card">
        <h2 className="mb-2 font-semibold">{t('learn.howToListen')}</h2>
        <ul className="list-disc space-y-1 ps-5 text-slate-300">
          {listenTips.map((tip, i) => (
            <li key={i}>{tip}</li>
          ))}
        </ul>
      </section>

      {needs.map((n) => (
        <section key={n.id} className="card">
          <h2 className="text-lg font-semibold">
            <span className="text-amber-300">{n.sound[lang]}</span> · {n.name[lang]}
          </h2>
          <dl className="mt-2 space-y-2 text-sm">
            <div>
              <dt className="text-slate-400">{t('learn.whatYouHear')}</dt>
              <dd>{n.hear[lang]}</dd>
            </div>
            <div>
              <dt className="text-slate-400">{t('learn.whatYouSee')}</dt>
              <dd>{n.signs.map((s) => getSign(s)?.label[lang] ?? s).join(', ')}</dd>
            </div>
            <div>
              <dt className="text-slate-400">{t('learn.whatToDo')}</dt>
              <dd>{n.firstAction[lang]}</dd>
            </div>
          </dl>
        </section>
      ))}
    </div>
  )
}
