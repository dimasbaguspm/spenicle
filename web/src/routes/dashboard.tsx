import { useTranslation } from 'react-i18next'
import { useApiError } from '@/hooks/use-api-error'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Text } from '@/components/primitives/text'
import { useCaptures } from '@/hooks/queries/use-captures'
import { useDashboard } from '@/hooks/queries/use-dashboard'
import { useEntries } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { DateFormat } from '@/lib/date'
import {
  CounterTile,
  EntryTicker,
  AssetsPanel,
  EmptyLedgerPanel,
  LatestPanel,
  MonthPanel,
  WaitingCapturesPanel,
  accountIndex,
  captureRow,
  useDashboardCopy,
  flowFromMonths,
  monthLabel,
  monthsBack,
} from '@/modules'

/**
 * The landing screen: this month's figures on one plate, what is waiting for a decision, the
 * biggest category, and the last few entries. The month numbers come from one `/api/dashboard`
 * call; the waiting list reads the same review queue the capture desk opens.
 */
export function DashboardPage() {
  const apiError = useApiError()
  const { t } = useTranslation()
  const { from, to } = monthsBack(6)
  const dashboard = useDashboard(from, to)
  const latest = useEntries({ limit: 6 })
  const waiting = useCaptures({ status: 'pending,duplicate,failed', limit: 3 })
  const meta = useMeta()
  const money = useMoney()

  const data = dashboard.data
  const months = data?.months ?? []
  const rows = latest.data?.entries ?? []
  const accounts = accountIndex(meta.data?.accounts ?? [])
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const waitingRows = (waiting.data?.captures ?? []).map((capture) =>
    captureRow(capture, unitsOf, t),
  )
  const monthOf = data?.month === undefined ? '' : monthLabel(data.month, DateFormat.MonthLong)
  // what the household holds right now: every asset account, whatever window this screen shows
  const assets = (meta.data?.accounts ?? [])
    .filter((account) => account.kind === 'asset')
    .reduce((total, account) => total + BigInt(account.base_amount_minor), 0n)
  const fresh = latest.isSuccess && rows.length === 0
  const copy = useDashboardCopy()

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            to="/ledger/new"
            search={{ mode: 'manual' }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('dashboard.newEntry')}
          </Link>
        }
      />

      {dashboard.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(dashboard.error)}
        </Text>
      )}

      <AssetsPanel figure={money.figure(assets.toString())} currency={money.scale.currency} />

      {fresh && waitingRows.length === 0 ? (
        <EmptyLedgerPanel />
      ) : (
        <>
          {fresh ? null : (
            <MonthPanel
              label={monthOf}
              net={data?.net_minor}
              spend={data?.spend_minor}
              income={data?.income_minor}
              flow={flowFromMonths(months, money.scale, (month) => monthLabel(month))}
              scale={money.scale}
              figure={money.figure}
            />
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            <WaitingCapturesPanel rows={waitingRows} loading={waiting.isPending} />
            <CounterTile
              caption={
                data?.top_category === undefined
                  ? t('dashboard.biggestCategory')
                  : t('dashboard.biggestSix')
              }
              figure={data?.top_category?.account_name ?? t('dashboard.nothingCategorised')}
              note={
                data?.top_category === undefined
                  ? t('dashboard.inSixMonths')
                  : money.figure(data.top_category.amount_minor)
              }
              target={
                data?.top_category === undefined
                  ? { to: '/manage/captures' }
                  : {
                      to: '/manage/categories/$ref',
                      params: { ref: data.top_category.account_ref },
                    }
              }
            />
          </div>

          {fresh ? (
            <EmptyLedgerPanel />
          ) : (
            <LatestPanel empty={rows.length === 0}>
              <EntryTicker entries={rows} accounts={accounts} scale={money.scale} />
            </LatestPanel>
          )}
        </>
      )}
    </div>
  )
}
