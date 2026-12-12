import { useTranslation } from 'react-i18next'

/** The Google grant alone: one panel, one job. */
export function useMailboxCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('settings.crumb'), to: '/settings' },
      { label: t('settings.mailbox.crumb') },
    ],
    title: t('settings.mailbox.title'),
    subtitle: t('settings.mailbox.subtitle'),
  }
}

/** What the poll looks for, and nothing else. */
export function useWatchlistCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('settings.crumb'), to: '/settings' },
      { label: t('settings.watchlist.crumb') },
    ],
    title: t('settings.watchlist.title'),
    subtitle: t('settings.watchlist.subtitle'),
  }
}

/** The mailbox itself, which is something a person reads rather than configures. */
export function useMessagesCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('message.crumb') }],
    title: t('message.title'),
    subtitle: t('message.subtitle'),
  }
}
