import { useTranslation } from 'react-i18next'

import { tours } from '@/lib/tour'

export function useSettingsCopy() {
  const { t } = useTranslation()

  return {
    tour: tours.settings,
    items: [{ label: t('settings.crumb') }],
    title: t('settings.index.title'),
    subtitle: t('settings.index.subtitle'),
  }
}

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

/** The mailbox screen: what the mail turns into, and what the grant lets the worker see. */
export function useIntakeCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('settings.crumb'), to: '/settings' }, { label: t('settings.intake.crumb') }],
    title: t('settings.intake.title'),
    subtitle: t('settings.intake.subtitle'),
  }
}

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

export function useSettingsTokensCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('settings.crumb'), to: '/settings' }, { label: t('settings.tokens.crumb') }],
    title: t('settings.tokens.title'),
    subtitle: t('settings.tokens.subtitle'),
  }
}
