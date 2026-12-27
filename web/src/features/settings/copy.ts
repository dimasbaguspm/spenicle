import { useTranslation } from 'react-i18next'

export function useAppearanceCopy() {
  const { t } = useTranslation()

  return {
    // the trail is translated whole, parent included: a crumb in one language above a crumb in the
    // other is worse than either
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('settings.appearance.crumb') }],
    title: t('settings.appearance.title'),
    subtitle: t('settings.appearance.subtitle'),
  }
}

export function useLanguageCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('settings.language.crumb') }],
    title: t('settings.language.title'),
    subtitle: t('settings.language.subtitle'),
  }
}

export function useFontCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('settings.font.crumb') }],
    title: t('settings.font.title'),
    subtitle: t('settings.font.subtitle'),
  }
}

export function useReadingCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('reading.crumb') }],
    title: t('reading.title'),
    subtitle: t('reading.subtitle'),
  }
}

export function useIntegrationsCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('integrations.crumb') }],
    title: t('integrations.title'),
    subtitle: t('integrations.subtitle'),
  }
}
