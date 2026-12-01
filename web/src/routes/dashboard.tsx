import { Link } from '@tanstack/react-router'
import { ArrowRight, Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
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
  MonthPanel,
  accountIndex,
  flowFromMonths,
  monthLabel,
  monthsBack,
  tours,
} from '@/modules'

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const overviewCrumbs = [{ label: 'Overview' }] as const

/**
 * The landing screen: this month's three figures on one plate, the year beside them, the two
 * things that are waiting, and the last few entries. Every number comes from one `/api/dashboard`
 * call, so the tiles cannot disagree with each other.
 */
export function DashboardPage() {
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

  return (
    <div className="space-y-6">
      <PageHeader
        tour={tours.dashboard}
        items={overviewCrumbs}
        title="Your month"
        subtitle="This month's net, six months in cash, and the last few entries."
        action={
          <Link
            to="/ledger/new"
            search={{ mode: 'manual' }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            New entry
          </Link>
        }
      />

      {dashboard.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {dashboard.error.message}
        </Text>
      )}

      <Panel className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="space-y-1">
          <Text as="p" tone="section">
            Assets, all time
          </Text>
          <Text as="p" tone="figure" className="text-2xl">
            {money.figure(assets.toString())}
            <span className="text-text-faint ml-2 text-sm">{money.scale.currency}</span>
          </Text>
        </div>
        <Link to="/manage/accounts" className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}>
          Accounts
          <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
        </Link>
      </Panel>

      {fresh ? (
        <Panel>
          <div className="max-w-prose space-y-3 p-6 sm:p-8">
            <Text as="p" tone="section">
              An empty ledger
            </Text>
            <Text as="h2" tone="title" className="text-2xl">
              Nothing logged yet
            </Text>
            <Text as="p" tone="muted" className="leading-relaxed">
              Log the next thing you pay for. It takes an amount, a category and the account it
              left, and the figures on this screen fill themselves in from then on.
            </Text>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Link
                to="/ledger/new"
                search={{ mode: 'manual' }}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                Log an entry
              </Link>
              <Link
                to="/manage/accounts/new"
                className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
              >
                Add an account
                <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
              </Link>
            </div>
          </div>
        </Panel>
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
              caption="Waiting for you"
              figure={String(data?.pending_captures ?? 0)}
              note="captures to review"
              target={{ to: '/manage/captures' }}
            />
            <CounterTile
              caption={
                data?.top_category === undefined
                  ? 'Biggest category'
                  : 'Biggest category, six months'
              }
              figure={data?.top_category?.account_name ?? 'Nothing categorised'}
              note={
                data?.top_category === undefined
                  ? 'in six months'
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

          <Panel>
            <div className="flex items-baseline justify-between gap-4 p-5 pb-0 sm:p-6 sm:pb-0">
              <Text as="p" tone="section">
                Latest entries
              </Text>
              <Link to="/ledger" className="text-text-muted hover:text-accent text-xs">
                Register
              </Link>
            </div>
            {rows.length === 0 ? (
              <Text as="p" tone="muted" className="p-5 sm:p-6">
                Nothing in this window.
              </Text>
            ) : (
              <div className="mt-3">
                <EntryTicker entries={rows} accounts={accounts} scale={money.scale} />
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}
