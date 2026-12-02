import { useTranslation } from 'react-i18next'
import { useApiError } from '@/hooks/use-api-error'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Text } from '@/components/primitives/text'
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
  accountIndex,
  useDashboardCopy,
  flowFromMonths,
  monthLabel,
  monthsBack,
} from '@/modules'

/**
 * The landing screen: this month's three figures on one plate, the year beside them, the two
 * things that are waiting, and the last few entries. Every number comes from one `/api/dashboard`
 * call, so the tiles cannot disagree with each other.
 */
export function DashboardPage() {
  const apiError = useApiError()
  const { from, to } = monthsBack(6)
  const dashboard = useDashboard(from, to)
  const latest = useEntries({ limit: 6 })
  const meta = useMeta()
  const money = useMoney()

  const data = dashboard.data
  const months = data?.months ?? []
  const rows = latest.data?.entries ?? []
  const accounts = accountIndex(meta.data?.accounts ?? [])
  const monthOf = data?.month === undefined ? '' : monthLabel(data.month, DateFormat.MonthLong)
  // what the household holds right now: every asset account, whatever window this screen shows
  const assets = (meta.data?.accounts ?? [])
    .filter((account) => account.kind === 'asset')
    .reduce((total, account) => total + BigInt(account.base_amount_minor), 0n)
  const fresh = latest.isSuccess && rows.length === 0
  const { t } = useTranslation()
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

      {fresh ? (
        <EmptyLedgerPanel />
      ) : (
        <>
          <MonthPanel
            label={monthOf}
            net={data?.net_minor}
            spend={data?.spend_minor}
            income={data?.income_minor}
            flow={flowFromMonths(months, money.scale, (month) => monthLabel(month))}
            scale={money.scale}
            figure={money.figure}
          />

          <div className="grid gap-6 sm:grid-cols-2">
            <CounterTile
              caption={t('dashboard.waiting')}
              figure={String(data?.pending_captures ?? 0)}
              note={t('dashboard.capturesToReview')}
              target={{ to: '/manage/captures' }}
            />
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

          <LatestPanel empty={rows.length === 0}>
            <EntryTicker entries={rows} accounts={accounts} scale={money.scale} />
          </LatestPanel>
        </>
      )}
    </div>
  )
}
