import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { db, type Baby } from '../db/db'

interface Props {
  submitLabel: string
  /** Shown on the button after a save, if given. */
  savedLabel?: string
  onSaved?: (baby: Baby) => void
}

/** Local date as yyyy-mm-dd (toISOString would give yesterday's date just after midnight in Israel). */
const localToday = () => new Date().toLocaleDateString('en-CA')

/** Name, birth date and due date. Used by onboarding and Settings. */
export default function BabyForm({ submitLabel, savedLabel, onSaved }: Props) {
  const { t } = useTranslation()
  const [baby, setBaby] = useState<Baby>({ name: '', birthDate: '' })
  const [saved, setSaved] = useState(false)
  const [today] = useState(localToday)

  useEffect(() => {
    void db.babies
      .toCollection()
      .first()
      .then((b) => b && setBaby(b))
  }, [])

  function edit(patch: Partial<Baby>) {
    setBaby({ ...baby, ...patch })
    setSaved(false)
  }

  async function save() {
    const id = await db.babies.put(baby)
    const stored = { ...baby, id }
    setBaby(stored)
    setSaved(true)
    onSaved?.(stored)
  }

  const field = 'mt-1 w-full rounded-xl bg-slate-900 px-3 py-3'

  return (
    <div className="flex flex-col gap-3">
      <label>
        {t('settings.babyName')}
        <input className={field} value={baby.name} onChange={(e) => edit({ name: e.target.value })} />
      </label>
      <label>
        {t('settings.birthDate')}
        <input
          type="date"
          className={field}
          max={today}
          value={baby.birthDate}
          onChange={(e) => edit({ birthDate: e.target.value })}
        />
      </label>
      <label>
        {t('settings.dueDate')}
        <input
          type="date"
          className={field}
          value={baby.dueDate ?? ''}
          onChange={(e) => edit({ dueDate: e.target.value || undefined })}
        />
      </label>
      <button className="btn-primary" onClick={save} disabled={!baby.birthDate}>
        {saved && savedLabel ? savedLabel : submitLabel}
      </button>
    </div>
  )
}
