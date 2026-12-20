import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import he from './locales/he.json'
import en from './locales/en.json'
import type { Lang } from '../engine/types'

const STORAGE_KEY = 'lang'

function initialLang(): Lang {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'he' || saved === 'en') return saved
  // Hebrew is the default. The parent can switch in Settings.
  return 'he'
}

/** Keep <html lang dir> in step with the current language. */
function applyDir(lang: string) {
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr'
}

void i18n.use(initReactI18next).init({
  resources: { he: { translation: he }, en: { translation: en } },
  lng: initialLang(),
  fallbackLng: 'he',
  interpolation: { escapeValue: false },
})

applyDir(i18n.language)
i18n.on('languageChanged', (lng) => {
  localStorage.setItem(STORAGE_KEY, lng)
  applyDir(lng)
})

export function currentLang(): Lang {
  return i18n.language === 'en' ? 'en' : 'he'
}

export default i18n
