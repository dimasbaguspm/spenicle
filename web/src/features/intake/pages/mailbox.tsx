import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ExternalLink, Mail } from 'lucide-react'

import type { IntakeConfig, IntakeResult } from '@/shared/api/types'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useConnection, useIntakeConfig, usePatchIntakeConfig, useRunIntake } from '../queries'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'
import { WatchlistPanel, type WatchRow } from '../components/watchlist-panel'
import { useMailboxCopy } from '../copy'

/**
 * The mailbox: the watchlist it searches for and the poll that turns a watched mail into a
 * capture. Google OAuth setup and the Gmail grant live together under Manage → Access → Google.
 */
export function MailboxPage() {
  const { t } = useTranslation()
  const copy = useMailboxCopy()
  const optionalError = useOptionalApiError()
  const connection = useConnection()
  const config = useIntakeConfig()
  const patch = usePatchIntakeConfig()
  const run = useRunIntake()

  const connected = connection.data?.status === 'active'
  const watches = watchlistOf(config.data)
  const enabled = config.data?.enabled ?? false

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
          <Panel>
            <section className="space-y-4 p-5 sm:p-6">
              <div className="space-y-1">
                <Text as="p" tone="section">
                  {t('intake.google')}
                </Text>
                <Text as="p" tone="caption" className="text-text-muted">
                  {connection.data?.status === 'active'
                    ? t('intake.connectedAs', { account: connection.data.account ?? '' })
                    : t('intake.disconnected')}
                </Text>
              </div>
              <Link
                {...deeplink.google()}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <ExternalLink className="size-3.5" aria-hidden="true" strokeWidth={2} />
                {t('intake.manageGoogle')}
              </Link>
            </section>
          </Panel>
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
