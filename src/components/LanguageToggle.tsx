import { useTranslation } from 'react-i18next'

export default function LanguageToggle() {
  const { i18n } = useTranslation()
  return (
    <div className="flex gap-2">
      {(['he', 'en'] as const).map((lng) => (
        <button
          key={lng}
          className={lng === i18n.language ? 'btn-primary' : 'btn-ghost'}
          onClick={() => i18n.changeLanguage(lng)}
        >
          {lng === 'he' ? 'עברית' : 'English'}
        </button>
      ))}
    </div>
  )
}
