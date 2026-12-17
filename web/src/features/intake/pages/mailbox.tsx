import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Mail } from 'lucide-react'

import type { ConnectionStart, IntakeConfig, IntakeResult } from '@/shared/api/types'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import {
  useConnection,
  useIntakeConfig,
  usePatchIntakeConfig,
  useRevokeConnection,
  useRunIntake,
  useStartConnection,
} from '../queries'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'
import { GoogleGrantPanel } from '../components/google-grant-panel'
import { WatchlistPanel, type WatchRow } from '../components/watchlist-panel'
import { useMailboxCopy } from '../copy'

/**
 * The mailbox as one place: the Google grant, the watchlist it searches for, and the poll that
 * turns a watched mail into a capture. Reading what arrived lives one link away under Messages.
 */
export function MailboxPage() {
  const { t } = useTranslation()
  const copy = useMailboxCopy()
  const optionalError = useOptionalApiError()
  const connection = useConnection()
  const config = useIntakeConfig()
  const start = useStartConnection()
  const revoke = useRevokeConnection()
  const patch = usePatchIntakeConfig()
  const run = useRunIntake()

  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [authorize, setAuthorize] = useState<ConnectionStart>()

  const connected = connection.data?.status === 'active'
  const watches = watchlistOf(config.data)
  const enabled = config.data?.enabled ?? false
  const redirectUrl = `${window.location.origin}/api/connections/google/callback`

  const save = (next: { enabled: boolean; watchlist: WatchRow[] }) => {
    patch.mutate(next)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            {...deeplink.messages()}
            className={cn(buttonStyles({ tone: 'primary', size: 'sm' }))}
          >
            <Mail className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('intake.openMessages')}
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <aside className="min-w-0 space-y-6 lg:order-2">
          <GoogleGrantPanel
            connection={connection.data}
            loading={connection.isPending}
            clientID={clientId}
            clientSecret={clientSecret}
            redirectURL={redirectUrl}
            authorizeURL={authorize?.authorize_url}
            pending={{ start: start.isPending, revoke: revoke.isPending }}
            errors={{
              load: optionalError(connection.error),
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
        </aside>

        <div className="min-w-0 lg:order-1">
          <WatchlistPanel
            enabled={enabled}
            watchlist={watches}
            connected={connected}
            loading={config.isPending}
            summary={run.data === undefined ? undefined : runSummary(run.data, t)}
            pending={{ save: patch.isPending, poll: run.isPending }}
            errors={{
              load: optionalError(config.error),
              save: optionalError(patch.error),
              poll: optionalError(run.error),
            }}
            onEnabled={(next) => {
              save({ enabled: next, watchlist: watches })
            }}
            onWatchlist={(next) => {
              save({ enabled, watchlist: next })
            }}
            onPoll={() => {
              run.mutate()
            }}
          />
        </div>
      </div>
    </div>
  )
}

function watchlistOf(config: IntakeConfig | undefined): WatchRow[] {
  return (config?.watchlist ?? []).map((watch) => ({
    kind: watch.kind === 'subject' ? 'subject' : 'sender',
    pattern: watch.pattern,
    enabled: watch.enabled ?? true,
  }))
}

function runSummary(result: IntakeResult, t: TFunction): string {
  return t('intake.runSummary', {
    indexed: result.indexed ?? 0,
    captured: result.captured ?? 0,
    skipped: result.skipped ?? 0,
    failed: result.failed ?? 0,
    unchanged: result.unchanged ?? 0,
  })
}
