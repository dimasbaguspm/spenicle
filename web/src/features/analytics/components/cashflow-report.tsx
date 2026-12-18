import { useTranslation } from 'react-i18next'

import { useMoney } from '@/shared/hooks/use-money'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

import { ReportState } from './report-state'
import { StatGrid, type StatItem } from './stat-grid'
import { TrendChartLazy } from './trend-chart-lazy'
import { YearFlowLazy } from './year-flow-lazy'
import type { AnalyticsQuery } from '../model/filters'
import { monthlyFlow } from '../model/overview'
import {
  averageMinor,
  changeShare,
  displayMinor,
  minorNumber,
  monthText,
  percentLabel,
  totalMonths,
} from '../model/reports'
import { useOverview } from '../queries'

export function CashFlowReport({ query }: { query: AnalyticsQuery }) {
  const { t } = useTranslation()
  const money = useMoney()
  const overview = useOverview(query)

  if (overview.data === undefined) {
    return <ReportState error={overview.error} />
  }

  const { scale } = money
  const data = overview.data
  const months = data.months
  const totals = totalMonths(months)
  const previous = data.previous
  const averageNet = averageMinor(totals.net, Math.max(1, months.length))
  const rate =
    BigInt(totals.income) === 0n
      ? null
      : Math.round((Number(BigInt(totals.net)) * 100) / Number(BigInt(totals.income)))
  const best = months.reduce((row, month) =>
    BigInt(month.net_minor) > BigInt(row.net_minor) ? month : row,
  )
  const worst = months.reduce((row, month) =>
    BigInt(month.net_minor) < BigInt(row.net_minor) ? month : row,
  )

  const cumulative = months.map((_, index) => {
    const running = months
      .slice(0, index + 1)
      .reduce((sum, month) => sum + BigInt(month.net_minor), 0n)

    return minorNumber(running.toString())
  })

  const delta = (current: string, before: string | undefined): StatItem['delta'] => {
    if (before === undefined) {
      return undefined
    }

    const share = changeShare(current, before)

    return {
      text:
        share === null
          ? t('analytics.noPrior')
          : t('analytics.vsPrevious', { value: percentLabel(share) }),
      tone: share === null ? 'neutral' : share >= 0 ? 'good' : 'bad',
    }
  }

  const stats: StatItem[] = [
    {
      key: 'in',
      label: t('analytics.cashflow.totalIn'),
      value: displayMinor(totals.income, scale),
      delta: delta(totals.income, previous?.income_minor),
    },
    {
      key: 'out',
      label: t('analytics.cashflow.totalOut'),
      value: displayMinor(totals.spend, scale),
      delta: delta(totals.spend, previous?.spend_minor),
    },
    {
      key: 'net',
      label: t('analytics.cashflow.net'),
      value: displayMinor(totals.net, scale),
      caption: `${t('analytics.brief.averageMonth')} · ${displayMinor(averageNet, scale)}`,
      delta: delta(totals.net, previous?.net_minor),
    },
    {
      key: 'rate',
      label: t('analytics.cashflow.savingsRate'),
      value: rate === null ? '—' : `${String(rate)}%`,
      caption:
        rate === null
          ? t('analytics.cashflow.noIncome')
          : t('analytics.cashflow.keptShare', { share: rate }),
    },
  ]

  const latest = months.slice(-12).toReversed()

  return (
    <>
      <StatGrid items={stats} />

      <Panel gap="4" pad="md">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Text as="p" tone="section">
            {t('analytics.brief.cash')}
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {t('analytics.cashflow.net')} {displayMinor(totals.net, scale)}
          </Text>
        </div>
        <YearFlowLazy
          months={monthlyFlow(data, scale, (month) => monthText(month))}
          scale={scale}
        />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('analytics.cashflow.cumulative')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.cashflow.cumulativeHint')}
            </Text>
          </div>
          <TrendChartLazy
            labels={months.map((month) => monthText(month.month))}
            series={[
              {
                key: 'net',
                label: t('analytics.cashflow.net'),
                color: 'var(--feature-analytics-series-income)',
                values: cumulative,
              },
            ]}
            units={scale.units}
            height="h-52"
            zero
          />
          <div className="border-border/70 grid grid-cols-2 gap-3 border-t pt-3">
            <div className="space-y-0.5">
              <Text as="p" tone="caption" className="text-text-faint">
                {t('analytics.cashflow.bestMonth')}
              </Text>
              <Text as="p" tone="figure" className="text-text text-xs">
                {monthText(best.month)} · {displayMinor(best.net_minor, scale)}
              </Text>
            </div>
            <div className="space-y-0.5">
              <Text as="p" tone="caption" className="text-text-faint">
                {t('analytics.cashflow.tightestMonth')}
              </Text>
              <Text as="p" tone="figure" className="text-text text-xs">
                {monthText(worst.month)} · {displayMinor(worst.net_minor, scale)}
              </Text>
            </div>
          </div>
        </Panel>

        <Panel gap="4" pad="md">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <Text as="p" tone="section">
              {t('analytics.cashflow.monthly')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.cashflow.latestTwelve')}
            </Text>
          </div>
          <List variant="divided">
            {latest.map((month) => (
              <ListItem
                key={month.month}
                className="flex items-center justify-between gap-4 py-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <Text as="p" tone="body" className="truncate text-sm">
                    {monthText(month.month)}
                  </Text>
                  <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                    {t('analytics.flow.in')} {displayMinor(month.income_minor, scale)} ·{' '}
                    {t('analytics.flow.out')} {displayMinor(month.spend_minor, scale)}
                  </Text>
                </div>
                <Text
                  as="span"
                  tone="figure"
                  className={
                    BigInt(month.net_minor) > 0n
                      ? 'text-success shrink-0 text-xs'
                      : 'text-text shrink-0 text-xs'
                  }
                >
                  {displayMinor(month.net_minor, scale)}
                </Text>
              </ListItem>
            ))}
          </List>
        </Panel>
      </div>
    </>
  )
}
