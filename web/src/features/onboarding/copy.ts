import { useTranslation } from 'react-i18next'

/** The welcome tour, after the wizard: four words, and the way to the dashboard. */
export function useWelcomeCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('common.home'), to: '/dashboard' }, { label: t('welcome.crumb') }],
    title: t('welcome.title'),
    subtitle: t('welcome.subtitle'),
  }
}
