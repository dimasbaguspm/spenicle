import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'

import type { IntakeConfig, IntakeResult } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { useOptionalApiError } from '@/hooks/use-api-error'
import {
  useConnection,
  useIntakeConfig,
  usePatchIntakeConfig,
  useRunIntake,
} from '@/hooks/queries/use-intake'
import { WatchlistPanel, useWatchlistCopy, type WatchRow } from '@/modules'

/**
 * What the poll searches for. One panel, because a watchlist and a mailbox grant are two separate
 * decisions: the grant is an authorisation, this is a query. Each row saves itself.
 */
export function WatchlistSettingsPage() {
  const { t } = useTranslation()
  const copy = useWatchlistCopy()
  const optionalError = useOptionalApiError()
  const config = useIntakeConfig()
  const connection = useConnection()
  const patch = usePatchIntakeConfig()
  const run = useRunIntake()

  const watches = watchlistOf(config.data)
  const enabled = config.data?.enabled ?? false

  const save = (next: { enabled: boolean; watchlist: WatchRow[] }) => {
    patch.mutate(next)
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <WatchlistPanel
        enabled={enabled}
        watchlist={watches}
        connected={connection.data?.status === 'active'}
        summary={run.data === undefined ? undefined : runSummary(run.data, t)}
        pending={{ save: patch.isPending, poll: run.isPending }}
        errors={{ save: optionalError(patch.error), poll: optionalError(run.error) }}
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
