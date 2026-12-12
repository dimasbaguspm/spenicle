import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'

import type { ConnectionStart } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useConnection, useRevokeConnection, useStartConnection } from '@/hooks/queries/use-intake'
import { DateFormat, formatDate } from '@/lib/date'
import { GoogleGrantPanel, useMailboxCopy } from '@/modules'

/**
 * The Google half of the mailbox: is a grant stored, who is it, and the form that replaces it.
 * Polling is a different page because it is a different decision.
 */
export function MailboxSettingsPage() {
  const { t } = useTranslation()
  const copy = useMailboxCopy()
  const optionalError = useOptionalApiError()
  const connection = useConnection()
  const start = useStartConnection()
  const revoke = useRevokeConnection()

  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [authorize, setAuthorize] = useState<ConnectionStart>()

  const status = connection.data?.status ?? ''
  const connected = status === 'active'
  const redirectUrl = `${window.location.origin}/api/connections/google/callback`

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <GoogleGrantPanel
        summary={grantSummary(connection.data, connected, status, t)}
        connected={connection.data?.ref !== undefined && connected}
        clientID={clientId}
        clientSecret={clientSecret}
        redirectURL={redirectUrl}
        authorizeURL={authorize?.authorize_url}
        pending={{ start: start.isPending, revoke: revoke.isPending }}
        errors={{
          start: optionalError(start.error),
          revoke: optionalError(revoke.error),
        }}
        onClientID={setClientId}
        onClientSecret={setClientSecret}
        onStart={() => {
          start.mutate(
            {
              client_id: clientId,
              client_secret: clientSecret,
              redirect_url: redirectUrl,
            },
            {
              onSuccess: (answer) => {
                setAuthorize(answer)
              },
            },
          )
        }}
        onRevoke={() => {
          if (connection.data?.ref !== undefined) {
            revoke.mutate(connection.data.ref)
          }
        }}
      />
    </div>
  )
}

/** The grant as one sentence: who it is, what was granted, and when the token last moved. */
function grantSummary(
  connection:
    | {
        account?: string | undefined
        scopes?: readonly string[] | undefined
        revoked_at?: string | undefined
        access_expires_at?: string | undefined
        last_refreshed_at?: string | undefined
      }
    | undefined,
  connected: boolean,
  status: string,
  t: TFunction,
): string {
  if (connection === undefined) {
    return t('intake.reading')
  }

  if (!connected) {
    return status === 'reauth_required' ? t('intake.expired') : t('intake.notConnected')
  }

  const parts = [
    t('intake.connection.connected', {
      account: connection.account ?? t('intake.connection.unnamed'),
      scopes: (connection.scopes ?? []).join(', '),
    }),
    connection.revoked_at === undefined
      ? ''
      : t('intake.connection.revoked', {
          date: formatDate(connection.revoked_at, DateFormat.Timestamp),
        }),
    connection.access_expires_at === undefined
      ? ''
      : t('intake.connection.access', {
          date: formatDate(connection.access_expires_at, DateFormat.Timestamp),
        }),
    connection.last_refreshed_at === undefined
      ? ''
      : t('intake.connection.refreshed', {
          date: formatDate(connection.last_refreshed_at, DateFormat.Timestamp),
        }),
  ]

  return parts.join('')
}
