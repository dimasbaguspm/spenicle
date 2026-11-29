import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useFocus } from '@/hooks/queries/use-analytics'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { formatMoney, type MoneyScale } from '@/lib/money'
import { MonthBars, monthBars, monthsBack } from '@/modules/month'

export type AnalyticsScope = 'payee' | 'account' | 'category'

type ScopeWords = {
  crumbs: (name: string) => { label: string; to?: string }[]
  title: string
  back: {
    to: '/manage/payees/$ref' | '/manage/accounts/$ref' | '/manage/categories/$ref'
    label: string
  }
}

const scopeWords: Record<AnalyticsScope, ScopeWords> = {
  payee: {
    title: 'What this payee costs',
    back: { to: '/manage/payees/$ref', label: 'Back to the payee' },
    crumbs: (name) => [
      { label: 'Manage', to: '/manage' },
      { label: 'Payees', to: '/manage/payees' },
      { label: name, to: '/manage/payees' },
      { label: 'Analytics' },
    ],
  },
  account: {
    title: 'What this account moved',
    back: { to: '/manage/accounts/$ref', label: 'Back to the account' },
    crumbs: (name) => [
      { label: 'Manage', to: '/manage' },
      { label: 'Accounts', to: '/manage/accounts' },
      { label: name, to: '/manage/accounts' },
      { label: 'Analytics' },
    ],
  },
  category: {
    title: 'What this category filed',
    back: { to: '/manage/categories/$ref', label: 'Back to the category' },
    crumbs: (name) => [
      { label: 'Manage', to: '/manage' },
      { label: 'Categories', to: '/manage/categories' },
      { label: name, to: '/manage/categories' },
      { label: 'Analytics' },
    ],
  },
}

/** Six months in a row, so "how it is now" has a "how it was" to be compared with. */
const half = 6

function totalOf(minor: readonly string[]): bigint {
  return minor.reduce((total, value) => total + BigInt(value), 0n)
}

/**
 * One payee, account or category, read on its own page: its months, what those months add up to,
 * and the six months behind the six on screen. The window is two years because a comparison needs
 * a past to point at; the chart shows the whole window so the shape is not clipped to the verdict.
 */
export function EntityAnalytics({ scope, ref }: { scope: AnalyticsScope; ref: string }) {
  const meta = useMeta()
  const money = useMoney()
  const words = scopeWords[scope]
  const { from, to } = monthsBack(24)
  const focused = useFocus(ref, from, to)

  const accounts = meta.data?.accounts ?? []
  const name =
    accounts.find((row) => row.ref === ref)?.name ??
    meta.data?.payees.find((row) => row.ref === ref)?.name ??
    'Analytics'

  const months = focused.data?.months ?? []
  const bars = monthBars(months, money.scale)
  const now = months.slice(-half)
  const before = months.slice(-half * 2, -half)
  const spendNow = totalOf(now.map((row) => row.spend_minor))
  const spendBefore = totalOf(before.map((row) => row.spend_minor))
  const delta = spendNow - spendBefore
  const share = spendBefore === 0n ? null : Math.round((Number(delta) * 100) / Number(spendBefore))

  return (
    <div className="space-y-6">
      <PageHeader
        items={words.crumbs(name)}
        title={words.title}
        subtitle="Its own months, and the six months behind the six on screen."
        action={
          <Link
            to={words.back.to}
            params={{ ref }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
            {words.back.label}
          </Link>
        }
      />

      {focused.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {focused.error.message}
        </Text>
      )}

      <Panel className="grid gap-6 p-5 sm:p-6 lg:grid-cols-4">
        <Cell label="Out, two years" value={focused.data?.spend_minor} scale={money.scale} />
        <Cell label="In, two years" value={focused.data?.income_minor} scale={money.scale} />
        <Cell
          label={`Out, last ${String(half)} months`}
          value={spendNow === 0n ? '0' : spendNow.toString()}
          scale={money.scale}
        />
        <Cell
          label={`Out, the ${String(half)} before`}
          value={spendBefore === 0n ? '0' : spendBefore.toString()}
          scale={money.scale}
        />
      </Panel>

      <Panel className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Text as="p" tone="section">
            Month by month
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {share === null
              ? delta === 0n
                ? 'nothing to compare in the months before'
                : 'nothing was spent in the six months before this one'
              : `${share >= 0 ? '+' : ''}${String(share)}% against the six before`}
          </Text>
        </div>

        {bars.length === 0 ? (
          <Text as="p" tone="muted">
            {focused.isPending ? 'Reading the months.' : 'Nothing moved through this one yet.'}
          </Text>
        ) : (
          <MonthBars bars={bars} height="h-36" />
        )}

        <Text as="p" tone="caption" className="text-text-faint">
          Every month of the window gets a slot, so a quiet month is a tick on the baseline and not
          a gap in the story.
        </Text>
      </Panel>
    </div>
  )
}

function Cell({
  label,
  value,
  scale,
}: {
  label: string
  value: string | undefined
  scale: MoneyScale
}) {
  return (
    <div className="space-y-1">
      <Text as="p" tone="caption" className="text-text-faint">
        {label}
      </Text>
      <Text as="p" tone="figure" className="text-lg">
        {value === undefined ? '-' : formatMoney(value, scale.units).toDisplay()}
        <span className="text-text-faint ml-1.5 text-xs">{scale.currency}</span>
      </Text>
    </div>
  )
}
