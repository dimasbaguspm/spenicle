import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { useGoogleStatus } from '../google-queries'
import { useGoogleCopy } from '../copy'
import {
  GoogleClientPanel,
  GoogleMailboxPanel,
  GoogleSignInPanel,
} from '../components/google/google-panels'

export function GooglePage() {
  const { t } = useTranslation()
  const copy = useGoogleCopy()
  const status = useGoogleStatus()
  const result = new URLSearchParams(window.location.search).get('google')
  const linked = result === 'linked'
  const mailboxLinked = result === 'mailbox-linked'
  const failure = result === 'denied' || result === 'failed'

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {linked ? (
        <output className="text-success block text-xs leading-relaxed">{t('google.linked')}</output>
      ) : null}

      {mailboxLinked ? (
        <output className="text-success block text-xs leading-relaxed">
          {t('google.mailbox.linked')}
        </output>
      ) : null}

      {failure ? (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {t(`auth.signIn.googleErrors.${result}` as never)}
        </Text>
      ) : null}

      <GoogleClientPanel status={status.data} />

      <div className="grid gap-6 md:grid-cols-2 md:items-start">
        <GoogleSignInPanel status={status.data} />
        <GoogleMailboxPanel status={status.data} />
      </div>
    </div>
  )
}
