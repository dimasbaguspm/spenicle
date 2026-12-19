import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { Anchor } from '@/shared/ui/primitives/anchor'
import { Panel } from '@/shared/ui/primitives/panel'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CategoryBars } from './category-bars'
import { CategoryMonthChartLazy } from './category-month-chart-lazy'
import { CategoryMovers } from './category-movers'
import type { CategoryChartMode } from './category-month-chart'
import { IncomePayees } from './income-payees'
import { LargestExpenses } from './largest-expenses'
import { ReportState } from './report-state'
import { StatGrid, type StatItem } from './stat-grid'
import type { AnalyticsQuery } from '../model/filters'
import {
  absMinor,
  averageMinor,
  categoryLineSeries,
  categoryMonthSeries,
  categoryMovers,
  categorySeriesRows,
  changeShare,
  displayMinor,
  monthKeys,
  monthText,
  percentLabel,
  sharePercent,
} from '../model/reports'
import { useCategoryMonths, useCategoryTotals, useHabits } from '../queries'

export function CategoryReport({
  query,
  kind,
}: {
  query: AnalyticsQuery
  kind: 'expense' | 'income'
}) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const money = useMoney()
  const { scale } = money
  const compare = query.compare === 'previous'
  const monthsQuery = useCategoryMonths(query, kind)
  const totalsQuery = useCategoryTotals(query, kind, compare)
  const habitsQuery = useHabits(query, kind === 'expense')
  const [chartMode, setChartMode] = useState<CategoryChartMode>('bars')

  if (monthsQuery.data === undefined) {
    return <ReportState error={monthsQuery.error} />
  }

  const report = monthsQuery.data
  const rows = categorySeriesRows(report)
  const keys = monthKeys(report.from, report.to)
  const total = rows.reduce((sum, row) => sum + BigInt(row.total), 0n).toString()
  const average = averageMinor(total, Math.max(1, keys.length))
  const top = rows[0]
  const activeMonths = keys.filter((month) =>
    rows.some((row) => BigInt(row.months.get(month) ?? '0') !== 0n),
  ).length
  const previousTotal =
    totalsQuery.data === undefined
      ? undefined
      : (totalsQuery.data.previous_categories ?? [])
          .reduce((sum, row) => sum + BigInt(absMinor(row.amount_minor)), 0n)
          .toString()
  const shareDelta =
    compare && previousTotal !== undefined ? changeShare(total, previousTotal) : null
  const totalDelta: StatItem['delta'] =
    compare && previousTotal !== undefined
      ? {
          text:
            shareDelta === null
              ? t('analytics.noPrior')
              : t('analytics.vsPrevious', { value: percentLabel(shareDelta) }),
          tone: shareDelta === null ? 'neutral' : shareDelta >= 0 ? 'good' : 'bad',
        }
      : undefined

  const stats: StatItem[] = [
    {
      key: 'total',
      label: kind === 'expense' ? t('analytics.spending.total') : t('analytics.income.total'),
      value: displayMinor(total, scale),
      delta: totalDelta,
    },
    {
      key: 'average',
      label: t('analytics.brief.averageMonth'),
      value: displayMinor(average, scale),
    },
    {
      key: 'top',
      label: kind === 'expense' ? t('analytics.spending.top') : t('analytics.income.top'),
      value: top === undefined ? '—' : displayMinor(top.total, scale),
      caption:
        top === undefined ? undefined : (
          <>
            <Anchor {...deeplink.category(top.ref)}>{top.name}</Anchor>
            {' · '}
            {t('analytics.report.share', {
              share: sharePercent(top.total, total),
            })}
          </>
        ),
    },
    {
      key: 'active',
      label:
        kind === 'expense'
          ? t('analytics.report.activeMonths')
          : t('analytics.report.monthsWithIncome'),
      value: String(activeMonths),
    },
  ]

  const monthLabels = keys.map((month) => monthText(month))
  const chartSeries = categoryMonthSeries(
    rows,
    keys,
    kind === 'expense'
      ? 'var(--feature-analytics-series-spend)'
      : 'var(--feature-analytics-series-income)',
  )
  const lineSeries = categoryLineSeries(rows, keys, t('analytics.report.other'))
  const displaySeries = chartMode === 'lines' ? lineSeries : chartSeries

  const movers =
    totalsQuery.data === undefined
      ? []
      : categoryMovers(totalsQuery.data.categories, totalsQuery.data.previous_categories)

  const rankingTitle =
    kind === 'expense' ? t('analytics.spending.ranking') : t('analytics.income.ranking')
  const emptyLabel =
    kind === 'expense' ? t('analytics.spending.empty') : t('analytics.income.empty')
  const tone = kind === 'expense' ? 'spend' : 'income'
  const shown = rows.slice(0, 10)
  const rest = rows.length - shown.length
  const habits = habitsQuery.data
  const payeesPanel = (
    <Panel gap="4" pad="md">
      <Text as="p" tone="section">
        {t('analytics.income.payees')}
      </Text>
      <IncomePayees query={query} scale={scale} />
    </Panel>
  )
  const moversPanel = (
    <Panel gap="4" pad="md">
      <Text as="p" tone="section">
        {t('analytics.report.movers')}
      </Text>
      {totalsQuery.data === undefined ? (
        <Text as="p" tone="muted">
          {totalsQuery.error === null ? t('analytics.reading') : apiError(totalsQuery.error)}
        </Text>
      ) : movers.length === 0 && (totalsQuery.data.previous_categories ?? []).length === 0 ? (
        <Text as="p" tone="muted">
          {t('analytics.noPrior')}
        </Text>
      ) : (
        <CategoryMovers movers={movers.slice(0, 6)} scale={scale} kind={kind} />
      )}
    </Panel>
  )
  const largestPanel = (
    <Panel gap="4" pad="md">
      <Text as="p" tone="section">
        {t('analytics.spending.largest')}
      </Text>
      {habits === undefined ? (
        <Text as="p" tone="muted">
          {habitsQuery.error === null ? t('analytics.reading') : apiError(habitsQuery.error)}
        </Text>
      ) : (
        <LargestExpenses
          expenses={habits.largest}
          scale={scale}
          typical={habits.average_expense_minor}
        />
      )}
    </Panel>
  )

  return (
    <>
      <StatGrid items={stats} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {rankingTitle}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {rows.length === 0 ? emptyLabel : t('analytics.report.shareHint')}
            </Text>
          </div>
          <CategoryBars rows={shown} scale={scale} total={total} tone={tone} />
          {rest > 0 ? (
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.brief.more', { count: rest })}
            </Text>
          ) : null}
        </Panel>

        <Panel gap="4" pad="md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <Text as="p" tone="section">
                {t('analytics.report.trend')}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint">
                {rows.length === 0
                  ? emptyLabel
                  : t(
                      chartMode === 'lines'
                        ? 'analytics.report.byCategoryLines'
                        : 'analytics.report.byCategory',
                    )}
              </Text>
            </div>
            <SegmentGroup
              value={chartMode}
              options={[
                { label: t('analytics.report.bars'), value: 'bars' },
                { label: t('analytics.report.lines'), value: 'lines' },
              ]}
              onValueChange={(next) => {
                setChartMode(next === 'lines' ? 'lines' : 'bars')
              }}
            />
          </div>
          {rows.length === 0 ? (
            <Text as="p" tone="muted">
              {emptyLabel}
            </Text>
          ) : (
            <>
              <CategoryMonthChartLazy
                key={chartMode}
                labels={monthLabels}
                series={displaySeries}
                units={scale.units}
                mode={chartMode}
                height="h-64"
              />
              <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                {displaySeries.map((item) => (
                  <span key={item.key} className="flex items-center gap-1.5">
                    <span
                      className="size-2 shrink-0 rounded-sm"
                      style={{ backgroundColor: item.color, opacity: item.opacity }}
                      aria-hidden="true"
                    />
                    <Text as="span" tone="caption" className="text-text-muted text-[0.6875rem]">
                      {item.key === 'other' ? (
                        item.label
                      ) : (
                        <Anchor {...deeplink.category(item.key)}>{item.label}</Anchor>
                      )}
                    </Text>
                  </span>
                ))}
              </div>
            </>
          )}
        </Panel>
      </div>

      {compare ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {kind === 'expense' ? largestPanel : payeesPanel}
          {moversPanel}
        </div>
      ) : kind === 'expense' ? (
        largestPanel
      ) : (
        payeesPanel
      )}
    </>
  )
}
