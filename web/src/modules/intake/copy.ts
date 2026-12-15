import { useTranslation } from 'react-i18next'

/** The mailbox's own setup screen: the grant, the watchlist and the poll in one place. */
export function useMailboxCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('intake.crumb') }],
    title: t('intake.title'),
    subtitle: t('intake.subtitle'),
  }
}

/** The mailbox itself, a message list beside the reader on a desk and one at a time on a phone. */
export function useMessagesCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: t('intake.crumb'), to: '/manage/mail' },
      { label: t('message.crumb') },
    ],
    title: t('message.title'),
    subtitle: t('message.subtitle'),
  }
}
