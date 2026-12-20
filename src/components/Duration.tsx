import { useTranslation } from 'react-i18next'

export function useFormatMinutes() {
  const { t } = useTranslation()
  return (minutes: number) =>
    minutes < 60
      ? t('time.minutes', { count: minutes })
      : t('time.hours', { h: Math.floor(minutes / 60), m: minutes % 60 })
}
