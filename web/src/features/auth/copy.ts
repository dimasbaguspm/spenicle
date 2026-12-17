import { useTranslation } from 'react-i18next'

export function usePasswordCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('settings.crumb'), to: '/settings' },
      { label: t('settings.password.crumb') },
    ],
    title: t('settings.password.title'),
    subtitle: t('settings.password.subtitle'),
  }
}
