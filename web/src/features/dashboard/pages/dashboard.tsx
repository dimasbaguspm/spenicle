import { useTranslation } from 'react-i18next'
import { useApiError } from '@/shared/hooks/use-api-error'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Text } from '@/shared/ui/primitives/text'
import { BudgetDashboardTile } from '@/features/budgets'
import { captureRow, useCaptures, WaitingCapturesPanel } from '@/features/captures'
import { useDashboard } from '../queries'
import { EntryTicker, useEntries } from '@/features/ledger'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { useBalanceVisibility } from '@/app/providers'
import { cn } from '@/shared/lib/cn'
import { DateFormat } from '@/shared/lib/date'
import {
  CounterTile,
  AssetsPanel,
  EmptyLedgerPanel,
  LatestPanel,
  MonthPanel,
  useDashboardCopy,
  flowFromMonths,
  monthLabel,
  monthsBack,
} from '@/features/analytics'
import { accountIndex } from '@/shared/lib/account'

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
  const { hidden } = useBalanceVisibility()

  const data = dashboard.data
  const months = data?.months ?? []
  const rows = latest.data?.entries ?? []
  const accounts = accountIndex(meta.data?.accounts ?? [])
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const currencies = (meta.data?.currencies ?? []).map((row) => row.code)
  const waitingRows = (waiting.data?.captures ?? []).map((capture) =>
    captureRow(capture, unitsOf, t, currencies),
  )
  const monthOf = data?.month === undefined ? '' : monthLabel(data.month, DateFormat.MonthLong)
  // what the household holds right now: every asset account, whatever window this screen shows
  const assets = (meta.data?.accounts ?? [])
    .filter((account) => account.kind === 'asset')
    .reduce((total, account) => total + BigInt(account.base_amount_minor), 0n)
  const fresh = latest.isSuccess && rows.length === 0
  const copy = useDashboardCopy()

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        {...copy}
        action={
          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            <Link
              to="/ledger/new"
              search={{ mode: 'manual' }}
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('dashboard.newEntry')}
            </Link>
          </div>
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
              hidden={hidden}
            />
          )}

          {data === undefined ? null : (
            <BudgetDashboardTile budget={data} figure={money.figure} hidden={hidden} />
          )}

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
            <WaitingCapturesPanel rows={waitingRows} loading={waiting.isPending} />
            <CounterTile
              caption={
                data?.top_category === undefined
                  ? t('dashboard.biggestCategory')
                  : t('dashboard.biggestSix')
              }
              figure={data?.top_category?.account_name ?? t('dashboard.nothingCategorised')}
              note={
                data?.top_category === undefined ? (
                  t('dashboard.inSixMonths')
                ) : (
                  <BalanceValue
                    value={money.figure(data.top_category.amount_minor)}
                    hidden={hidden}
                  />
                )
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
              <EntryTicker
                entries={rows}
                accounts={accounts}
                payees={meta.data?.payees ?? []}
                scale={money.scale}
                hidden={hidden}
              />
            </LatestPanel>
          )}
        </>
      )}
    </div>
  )
}
