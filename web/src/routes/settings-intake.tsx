import { useState } from 'react'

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
import { GoogleGrantPanel, MessageList, PollingPanel } from '@/modules'

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const crumbs = [{ label: 'Settings', to: '/settings' }, { label: 'Mailbox' }] as const

/**
 * The mailbox, in one place: the Google grant, whether intake polls it, which senders may become
 * captures, and the mails it has already seen. Every route behind this page is root-only, and the
 * session cookie already is that credential.
 */
export function MailboxPage() {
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
      <PageHeader
        items={crumbs}
        title="What the mail turns into"
        subtitle="The Google grant, what intake polls, and the mail it has seen."
      />

      <GoogleGrantPanel
        summary={grantSummary(connection.data, connected, status)}
        connected={connection.data?.ref !== undefined && connected}
        clientID={clientId}
        clientSecret={clientSecret}
        redirectURL={redirectUrl}
        authorizeURL={authorize?.authorize_url}
        pending={{ start: start.isPending, revoke: revoke.isPending }}
        errors={{ start: start.error?.message, revoke: revoke.error?.message }}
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
        errors={{ save: patch.error?.message, poll: run.error?.message }}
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
            Seen
          </Text>
          {rows.length === 0 ? (
            <Text as="p" tone="muted">
              {messages.isPending
                ? 'Loading'
                : (messages.error?.message ??
                  'No mail yet. Poll the mailbox once the grant is in.')}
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
              {refresh.error.message}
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
): string {
  if (connection === undefined) {
    return 'Reading the connection'
  }

  if (!connected) {
    return status === 'reauth_required'
      ? 'The grant expired: authorise Google again.'
      : 'No mailbox is connected. Polling stays off until one is.'
  }

  const parts = [
    `Connected as ${connection.account ?? 'an unnamed account'}, granted ${(connection.scopes ?? []).join(', ')}.`,
    connection.revoked_at === undefined
      ? ''
      : ` Revoked ${formatDate(connection.revoked_at, DateFormat.Timestamp)}.`,
    connection.access_expires_at === undefined
      ? ''
      : ` Access until ${formatDate(connection.access_expires_at, DateFormat.Timestamp)}.`,
    connection.last_refreshed_at === undefined
      ? ''
      : ` Refreshed ${formatDate(connection.last_refreshed_at, DateFormat.Timestamp)}.`,
  ]

  return parts.join('')
}
