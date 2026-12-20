import { useTranslation } from 'react-i18next'
import BabyForm from '../components/BabyForm'
import LanguageToggle from '../components/LanguageToggle'
import { deleteAll, exportAll } from '../db/db'

export default function Settings() {
  const { t } = useTranslation()

  async function download() {
    const data = await exportAll()
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `baby-cry-coach-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function wipe() {
    if (!confirm(t('settings.deleteConfirm'))) return
    // The app goes back to onboarding, because the "onboarded" flag is deleted too.
    await deleteAll()
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">{t('settings.title')}</h1>

      <section className="card flex items-center gap-2">
        <span className="me-auto">{t('settings.language')}</span>
        <LanguageToggle />
      </section>

      <section className="card">
        <BabyForm submitLabel={t('settings.save')} savedLabel={t('settings.saved')} />
      </section>

      <section className="card flex flex-col gap-2">
        <button className="btn-ghost" onClick={download}>
          {t('settings.exportData')}
        </button>
        <button className="btn border border-red-500 text-red-400" onClick={wipe}>
          {t('settings.deleteData')}
        </button>
      </section>
    </div>
  )
}
