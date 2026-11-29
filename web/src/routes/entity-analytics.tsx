import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { useFocus } from '@/hooks/queries/use-analytics'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { formatMoney, type MoneyScale } from '@/lib/money'
import { monthLabel, monthsBack } from '@/modules/month'

export type AnalyticsScope = 'payee' | 'account' | 'category'

export const entityRanges = [
  { value: '12m', label: 'Past 12 months', months: 12 },
  { value: '24m', label: 'Past 24 months', months: 24 },
  { value: '36m', label: 'Past 3 years', months: 36 },
  { value: '60m', label: 'Past 5 years', months: 60 },
] as const

export type EntityRange = (typeof entityRanges)[number]['value']

const monthsOf = (range: string): number =>
  entityRanges.find((option) => option.value === range)?.months ?? 12

const scopeWords: Record<
  AnalyticsScope,
  {
    title: string
    crumb: { label: string; to: '/manage/payees' | '/manage/accounts' | '/manage/categories' }
    back: '/manage/payees/$ref' | '/manage/accounts/$ref' | '/manage/categories/$ref'
    backLabel: string
  }
> = {
  payee: {
    title: 'Payee',
    crumb: { label: 'Payees', to: '/manage/payees' },
    back: '/manage/payees/$ref',
    backLabel: 'Back to the payee',
  },
  account: {
    title: 'Account',
    crumb: { label: 'Accounts', to: '/manage/accounts' },
    back: '/manage/accounts/$ref',
    backLabel: 'Back to the account',
  },
  category: {
    title: 'Category',
    crumb: { label: 'Categories', to: '/manage/categories' },
    back: '/manage/categories/$ref',
    backLabel: 'Back to the category',
  },
}

type Point = { label: string; out: number; income: number; outMinor: string; incomeMinor: string }

function pointsOf(
  months: readonly { month: string; spend_minor: string; income_minor: string }[],
  scale: MoneyScale,
): Point[] {
  return months.map((row) => ({
    label: monthLabel(row.month),
    out: Number(BigInt(row.spend_minor)) / 10 ** scale.units,
    income: Number(BigInt(row.income_minor)) / 10 ** scale.units,
    outMinor: row.spend_minor,
    incomeMinor: row.income_minor,
  }))
}

function total(minor: readonly string[]): bigint {
  return minor.reduce((sum, value) => sum + BigInt(value), 0n)
}

/**
 * One payee, one account or one category, against its own past: the two directions of its money as
 * a pair of bars, a window the reader picks, and the half-on-half verdict underneath. The chart is
 * the point — a row's history is a shape, and a shape is what answers "is this getting worse".
 */
export function EntityAnalytics({
  scope,
  ref,
  range,
  onRange,
}: {
  scope: AnalyticsScope
  ref: string
  range: EntityRange
  onRange: (next: EntityRange) => void
}) {
  const meta = useMeta()
  const money = useMoney()
  const words = scopeWords[scope]
  const window = monthsOf(range)
  const { from, to } = monthsBack(window)
  const focused = useFocus(ref, from, to)

  const name =
    meta.data?.accounts.find((row) => row.ref === ref)?.name ??
    meta.data?.payees.find((row) => row.ref === ref)?.name ??
    words.title

  const months = focused.data?.months ?? []
  const points = pointsOf(months, money.scale)
  const half = Math.max(1, Math.floor(points.length / 2))
  const recent = points.slice(-half)
  const earlier = points.slice(-half * 2, -half)
  const spendNow = total(recent.map((point) => point.outMinor))
  const spendBefore = total(earlier.map((point) => point.outMinor))
  const share =
    spendBefore === 0n
      ? null
      : Math.round((Number(spendNow - spendBefore) * 100) / Number(spendBefore))

  return (
    <div className="space-y-6">
      <PageHeader
        items={[{ label: 'Manage', to: '/manage' }, words.crumb, { label: 'Analytics' }]}
        title={name}
        subtitle="Its own months, both directions of the money, and what changed."
        action={
          <Link
            to={words.back}
            params={{ ref }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
            {words.backLabel}
          </Link>
        }
      />

      {focused.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {focused.error.message}
        </Text>
      )}

      <Panel className="grid gap-6 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
        <Cell label="Out" value={focused.data?.spend_minor} scale={money.scale} />
        <Cell label="In" value={focused.data?.income_minor} scale={money.scale} />
        <Cell label="Net" value={focused.data?.net_minor} scale={money.scale} />
        <Cell
          label={`Out, last ${String(half)} months`}
          value={spendNow.toString()}
          scale={money.scale}
        />
      </Panel>

      <Panel className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              Month by month
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {share === null
                ? 'Nothing was out in the months before this one.'
                : `${share >= 0 ? '+' : ''}${String(share)}% out against the ${String(half)} months before`}
              {` (${formatMoney(spendBefore === 0n ? '0' : spendBefore.toString(), money.scale.units).toDisplay()} then).`}
            </Text>
          </div>
          <div className="w-44">
            <SelectInput
              aria-label="Range"
              value={range}
              options={entityRanges.map((option) => ({ label: option.label, value: option.value }))}
              onChange={(next) => {
                onRange(
                  (next === '24m' || next === '36m' || next === '60m'
                    ? next
                    : '12m') as EntityRange,
                )
              }}
            />
          </div>
        </div>

        {points.length === 0 ? (
          <Text as="p" tone="muted">
            {focused.isPending ? 'Reading the months.' : 'Nothing moved through this one yet.'}
          </Text>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barGap={2}>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--color-border)"
                  strokeDasharray="2 4"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  interval="preserveStartEnd"
                  tick={{ fill: 'var(--color-text-faint)', fontSize: 10 }}
                />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: 'var(--color-surface-sunken)' }}
                  content={
                    <EntityTooltip units={money.scale.units} currency={money.scale.currency} />
                  }
                />
                <Bar dataKey="out" fill="var(--color-danger)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="income" fill="var(--color-success)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <Text as="p" tone="caption" className="text-text-faint">
          Brass is what left, jade is what came in. A month with nothing on it keeps its slot, so
          the shape is not clipped to the months that happened.
        </Text>
      </Panel>
    </div>
  )
}

function EntityTooltip({
  active,
  payload,
  units,
  currency,
}: {
  active?: boolean | undefined
  payload?: readonly { payload: Point }[] | undefined
  units: number
  currency: string
}) {
  const point = payload?.[0]?.payload

  if (active !== true || point === undefined) {
    return null
  }

  return (
    <div className="border-border bg-surface-raised space-y-1 rounded-md border px-3 py-2 text-xs shadow-lg">
      <p className="text-text font-medium">{point.label}</p>
      <p className="text-text-muted">
        out {formatMoney(point.outMinor, units).toDisplay(currency)}
      </p>
      <p className="text-text-muted">
        in {formatMoney(point.incomeMinor, units).toDisplay(currency)}
      </p>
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
