import { useState } from 'react'
import { useApiError, useOptionalApiError } from '@/hooks/use-api-error'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import type { ConnectionStart } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import {
  useConnection,
  useIntakeConfig,
  useMessages,
  usePatchIntakeConfig,
  useRefreshMessage,
  useRevokeConnection,
  useRunIntake,
  useStartConnection,
} from '@/hooks/queries/use-intake'
import { DateFormat, formatDate } from '@/lib/date'
import { GoogleGrantPanel, MessageList, PollingPanel, useIntakeCopy } from '@/modules'

/**
 * The mailbox, in one place: the Google grant, whether intake polls it, which senders may become
 * captures, and the mails it has already seen. Every route behind this page is root-only, and the
 * session cookie already is that credential.
 */
export function MailboxPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const optionalError = useOptionalApiError()
  const copy = useIntakeCopy()
  const connection = useConnection()
  const config = useIntakeConfig()
  const messages = useMessages({ limit: 50 })
  const start = useStartConnection()
  const revoke = useRevokeConnection()
  const patch = usePatchIntakeConfig()
  const run = useRunIntake()
  const refresh = useRefreshMessage()

  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [authorize, setAuthorize] = useState<ConnectionStart>()
  const [enabled, setEnabled] = useState(config.data?.enabled ?? false)
  const [allowlist, setAllowlist] = useState<string[]>(config.data?.allowlist ?? [])

  const status = connection.data?.status ?? ''
  const connected = status === 'active'
  const rows = messages.data?.messages ?? []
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
        errors={{ start: optionalError(start.error), revoke: optionalError(revoke.error) }}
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

      <PollingPanel
        enabled={enabled}
        allowlist={allowlist}
        connected={connected}
        summary={
          run.data === undefined
            ? undefined
            : `${String(run.data.created)} created, ${String(run.data.skipped)} skipped, ${String(run.data.unchanged)} unchanged, ${String(run.data.failed)} failed`
        }
        pending={{ save: patch.isPending, poll: run.isPending }}
        errors={{ save: optionalError(patch.error), poll: optionalError(run.error) }}
        onEnabled={setEnabled}
        onAllowlist={setAllowlist}
        onSave={() => {
          patch.mutate({ enabled, allowlist })
        }}
        onPoll={() => {
          run.mutate()
        }}
      />

      <Panel>
        <section className="space-y-3 p-5 sm:p-6">
          <Text as="p" tone="section">
            {t('credential.seen')}
          </Text>
          {rows.length === 0 ? (
            <Text as="p" tone="muted">
              {messages.isPending
                ? t('intake.loading')
                : (apiError(messages.error ?? null) ?? t('intake.empty'))}
            </Text>
          ) : (
            <MessageList
              messages={rows}
              onRefresh={(ref) => {
                refresh.mutate(ref)
              }}
            />
          )}
          {refresh.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {apiError(refresh.error)}
            </Text>
          )}
        </section>
      </Panel>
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
