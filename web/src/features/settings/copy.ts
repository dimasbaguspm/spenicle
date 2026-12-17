import { useTranslation } from 'react-i18next'

import { tours } from '@/shared/lib/tour'

export function useSettingsCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.settings,
    items: [{ label: t('settings.crumb') }],
    title: t('settings.index.title'),
    subtitle: t('settings.index.subtitle'),
  }
}

export function useAppearanceCopy() {
  const { t } = useTranslation()

  return {
    // the trail is translated whole, parent included: a crumb in one language above a crumb in the
    // other is worse than either
    items: [
      { label: t('settings.crumb'), to: '/settings' },
      { label: t('settings.appearance.crumb') },
    ],
    title: t('settings.appearance.title'),
    subtitle: t('settings.appearance.subtitle'),
  }
}

export function useLanguageCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('settings.crumb'), to: '/settings' },
      { label: t('settings.language.crumb') },
    ],
    title: t('settings.language.title'),
    subtitle: t('settings.language.subtitle'),
  }
}
