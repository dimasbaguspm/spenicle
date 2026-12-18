import { useTranslation } from 'react-i18next'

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
  const linked = new URLSearchParams(window.location.search).get('google') === 'linked'

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {linked ? (
        <output className="text-success block text-xs leading-relaxed">{t('google.linked')}</output>
      ) : null}

      <GoogleClientPanel status={status.data} />

      <div className="grid gap-6 md:grid-cols-2 md:items-start">
        <GoogleSignInPanel status={status.data} />
        <GoogleMailboxPanel status={status.data} />
      </div>
    </div>
  )
}
