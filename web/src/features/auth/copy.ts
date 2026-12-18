import { useTranslation } from 'react-i18next'

export function usePasswordCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('settings.password.crumb') }],
    title: t('settings.password.title'),
    subtitle: t('settings.password.subtitle'),
  }
}
