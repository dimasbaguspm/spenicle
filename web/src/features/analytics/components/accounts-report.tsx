import { useTranslation } from 'react-i18next'

import { useMoney } from '@/shared/hooks/use-money'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

import { AccountFlowList } from './account-flow-list'
import { ReportState } from './report-state'
import { StatGrid, type StatItem } from './stat-grid'
import { TrendChartLazy } from './trend-chart-lazy'
import type { AnalyticsQuery } from '../model/filters'
import { displayMinor, minorNumber, monthText } from '../model/reports'
import { useAccounts } from '../queries'

const legend = [
  {
    key: 'net',
    labelKey: 'analytics.accounts.netWorth',
    color: 'var(--feature-analytics-series-neutral)',
  },
  {
    key: 'assets',
    labelKey: 'analytics.accounts.assets',
    color: 'var(--feature-analytics-series-income)',
  },
  {
    key: 'liabilities',
    labelKey: 'analytics.accounts.liabilities',
    color: 'var(--feature-analytics-series-spend)',
  },
] as const

export function AccountsReport({ query }: { query: AnalyticsQuery }) {
  const { t } = useTranslation()
  const { scale } = useMoney()
  const report = useAccounts(query)

  if (report.data === undefined) {
    return <ReportState error={report.error} />
  }

  const data = report.data
  const latest = data.net_worth.at(-1)
  const movement = data.flows.reduce((sum, flow) => sum + BigInt(flow.net_minor), 0n).toString()
  const compare = query.compare === 'previous'
  const scoped =
    query.category_ref !== undefined || query.payee_ref !== undefined || query.source !== undefined

  const stats: StatItem[] = [
    {
      key: 'netWorth',
      label: t('analytics.accounts.netWorth'),
      value: latest === undefined ? '—' : displayMinor(latest.net_worth_minor, scale),
      caption:
        latest === undefined
          ? undefined
          : `${monthText(latest.month)} · ${t('analytics.accounts.latest')}`,
    },
    {
      key: 'assets',
      label: t('analytics.accounts.assets'),
      value: latest === undefined ? '—' : displayMinor(latest.assets_minor, scale),
    },
    {
      key: 'liabilities',
      label: t('analytics.accounts.liabilities'),
      value: latest === undefined ? '—' : displayMinor(latest.liabilities_minor, scale),
    },
    {
      key: 'movement',
      label: t('analytics.accounts.movement'),
      value: displayMinor(movement, scale),
      caption: `${t('analytics.accounts.transfers')} · ${displayMinor(data.transfers.amount_minor, scale)}`,
    },
  ]

  const labels = data.net_worth.map((point) => monthText(point.month))
  const series = [
    {
      key: 'net',
      label: t('analytics.accounts.netWorth'),
      color: 'var(--feature-analytics-series-neutral)',
      values: data.net_worth.map((point) => minorNumber(point.net_worth_minor)),
    },
    {
      key: 'assets',
      label: t('analytics.accounts.assets'),
      color: 'var(--feature-analytics-series-income)',
      values: data.net_worth.map((point) => minorNumber(point.assets_minor)),
    },
    {
      key: 'liabilities',
      label: t('analytics.accounts.liabilities'),
      color: 'var(--feature-analytics-series-spend)',
      values: data.net_worth.map((point) => minorNumber(point.liabilities_minor)),
    },
  ]

  return (
    <>
      <StatGrid items={stats} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('analytics.accounts.trend')}
            </Text>
            {scoped ? (
              <Text as="p" tone="caption" className="text-text-faint">
                {t('analytics.accounts.scopeNote')}
              </Text>
            ) : null}
          </div>

          <TrendChartLazy labels={labels} series={series} units={scale.units} height="h-56" zero />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {legend.map((item) => (
              <span key={item.key} className="flex items-center gap-1.5">
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <Text as="span" tone="caption" className="text-text-muted">
                  {t(item.labelKey)}
                </Text>
              </span>
            ))}
          </div>
        </Panel>

        <Panel gap="4" pad="md">
          <Text as="p" tone="section">
            {t('analytics.accounts.transfers')}
          </Text>
          <div className="space-y-1">
            <Text as="p" tone="figure" className="text-text text-2xl leading-none">
              {displayMinor(data.transfers.amount_minor, scale)}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.accounts.transfersHint')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.report.entries', { count: data.transfers.entries })}
            </Text>
          </div>
        </Panel>
      </div>

      <Panel gap="4" pad="md">
        <Text as="p" tone="section">
          {t('analytics.accounts.flows')}
        </Text>
        <AccountFlowList flows={data.flows} scale={scale} compare={compare} />
      </Panel>
    </>
  )
}
