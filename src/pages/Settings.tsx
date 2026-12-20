import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { db, deleteAll, exportAll, type Baby } from '../db/db'

export default function Settings() {
  const { t, i18n } = useTranslation()
  const [baby, setBaby] = useState<Baby>({ name: '', birthDate: '' })
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    void db.babies
      .toCollection()
      .first()
      .then((b) => b && setBaby(b))
  }, [])

  async function save() {
    const id = await db.babies.put(baby)
    setBaby({ ...baby, id })
    setSaved(true)
  }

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
    await deleteAll()
    setBaby({ name: '', birthDate: '' })
  }

  const field = 'mt-1 w-full rounded-xl bg-slate-900 px-3 py-2'

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">{t('settings.title')}</h1>

      <section className="card flex gap-2">
        <span className="me-auto self-center">{t('settings.language')}</span>
        {(['he', 'en'] as const).map((lng) => (
          <button
            key={lng}
            className={lng === i18n.language ? 'btn-primary' : 'btn-ghost'}
            onClick={() => i18n.changeLanguage(lng)}
          >
            {lng === 'he' ? 'עברית' : 'English'}
          </button>
        ))}
      </section>

      <section className="card flex flex-col gap-3">
        <label>
          {t('settings.babyName')}
          <input className={field} value={baby.name} onChange={(e) => setBaby({ ...baby, name: e.target.value })} />
        </label>
        <label>
          {t('settings.birthDate')}
          <input
            type="date"
            className={field}
            value={baby.birthDate}
            onChange={(e) => setBaby({ ...baby, birthDate: e.target.value })}
          />
        </label>
        <label>
          {t('settings.dueDate')}
          <input
            type="date"
            className={field}
            value={baby.dueDate ?? ''}
            onChange={(e) => setBaby({ ...baby, dueDate: e.target.value || undefined })}
          />
        </label>
        <button className="btn-primary" onClick={save} disabled={!baby.birthDate}>
          {saved ? t('settings.saved') : t('settings.save')}
        </button>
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
