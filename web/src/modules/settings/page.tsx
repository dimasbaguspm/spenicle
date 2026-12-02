import { useTranslation } from 'react-i18next'

import { tours } from '@/lib/tour'

/** What every settings screen says at the top: the trail, the name and the one sentence. */
export const settingsCrumbs = [{ label: 'Settings', to: '/settings' }] as const

const child = (label: string) => [...settingsCrumbs, { label }]

export const settingsPage = {
  tour: tours.settings,
  items: [{ label: 'Settings' }] as const,
  title: 'The instance itself',
  subtitle: 'What the ledger is kept in, and the credentials that open it.',
} as const

export const activityCopy = {
  items: child('Activity'),
  title: 'Every change, in order',
  subtitle: 'One journal for the instance, each line a link to the row it changed.',
} as const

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
    items: [...settingsCrumbs, { label: t('settings.intake.crumb') }],
    title: t('settings.intake.title'),
    subtitle: t('settings.intake.subtitle'),
  }
}

export const passwordCopy = {
  items: child('Password'),
  title: 'The root credential',
  subtitle: 'Rotating it signs every device out and leaves the API tokens working.',
} as const

export const tokensCopy = {
  items: child('Tokens'),
  title: 'Credentials for scripts',
  subtitle: 'Named, scoped and revocable: a token never reaches the root routes.',
} as const
