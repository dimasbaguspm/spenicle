import { useTranslation } from 'react-i18next'

export function useActivityCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('settings.crumb'), to: '/settings' },
      { label: t('settings.activity.crumb') },
    ],
    title: t('settings.activity.title'),
    subtitle: t('settings.activity.subtitle'),
  }
}

/**
 * The appearance screen is the first one translated end to end, so it is the shape the others take
 * as their slice lands: a hook, not a constant, because a sentence is now read in the reader's
 * language and a `const` is evaluated before one has been chosen.
 */
