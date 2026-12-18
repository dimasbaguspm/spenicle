import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { formatMoney } from '@/shared/lib/money'

import type { CategoryMonthSeries } from '../model/reports'

export type CategoryChartMode = 'bars' | 'lines'

type CategoryMonthTooltipProps = {
  active?: boolean | undefined
  payload?: readonly { payload?: Record<string, string | number> }[] | undefined
  series: readonly CategoryMonthSeries[]
  units: number
}

function CategoryMonthTooltip({ active, payload, series, units }: CategoryMonthTooltipProps) {
  const { t } = useTranslation()
  const point = payload?.[0]?.payload

  if (active !== true || point === undefined) {
    return null
  }

  const total = series.reduce((sum, item) => sum + Number(point[item.key] ?? 0), 0)

  return (
    <div className="border-border bg-surface min-w-44 space-y-1 rounded-md border px-3 py-2 shadow-sm">
      <Text as="p" tone="caption" className="text-text-faint">
        {String(point.label ?? '')}
      </Text>
      {series.map((item) => (
        <div key={item.key} className="flex items-center justify-between gap-4">
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.color, opacity: item.opacity }}
              aria-hidden="true"
            />
            <Text as="span" tone="caption" className="text-text-muted truncate">
              {item.label}
            </Text>
          </span>
          <Text as="span" tone="figure" className="text-text shrink-0 text-xs">
            {formatMoney(String(point[item.key] ?? 0), units).toDisplay()}
          </Text>
        </div>
      ))}
      <div className="border-border flex items-center justify-between gap-4 border-t pt-1">
        <Text as="span" tone="caption" className="text-text-muted">
          {t('analytics.report.total')}
        </Text>
        <Text as="span" tone="figure" className="text-text text-xs">
          {formatMoney(String(total), units).toDisplay()}
        </Text>
      </div>
    </div>
  )
}

function categoryMonthData(
  labels: readonly string[],
  series: readonly CategoryMonthSeries[],
): Record<string, string | number>[] {
  return labels.map((label, index) => {
    const row: Record<string, string | number> = { label }

    for (const item of series) {
      row[item.key] = item.values[index] ?? 0
    }

    return row
  })
}

/** Every category over the calendar, as stacked bars or distinct-colour category lines. */
export function CategoryMonthChart({
  labels,
  series,
  units,
  mode = 'bars',
  height = 'h-64',
}: {
  labels: readonly string[]
  series: readonly CategoryMonthSeries[]
  units: number
  mode?: CategoryChartMode | undefined
  height?: string | undefined
}) {
  const { t } = useTranslation()
  const empty = series.every((item) => item.values.every((value) => value === 0))

  if (empty || labels.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.empty')}
      </Text>
    )
  }

  const data = categoryMonthData(labels, series)
  const axis = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="var(--feature-analytics-grid)"
        strokeDasharray="2 4"
      />
      <XAxis
        dataKey="label"
        axisLine={false}
        tickLine={false}
        tickMargin={10}
        interval="preserveStartEnd"
        tick={{ fill: 'var(--feature-analytics-axis)', fontSize: 10 }}
      />
      <YAxis hide />
      <Tooltip
        cursor={
          mode === 'bars'
            ? { fill: 'var(--feature-analytics-cursor)' }
            : { stroke: 'var(--feature-analytics-cursor)', strokeWidth: 1 }
        }
        content={<CategoryMonthTooltip series={series} units={units} />}
      />
    </>
  )

  return (
    <div className={`ui-chart-reveal ${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        {mode === 'lines' ? (
          <LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
            {axis}
            {series.map((item) => (
              <Line
                key={item.key}
                type="monotone"
                dataKey={item.key}
                stroke={item.color}
                strokeWidth={2}
                strokeOpacity={item.opacity}
                dot={false}
                activeDot={{ r: 3 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        ) : (
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
            barCategoryGap="20%"
          >
            {axis}
            {series.map((item) => (
              <Bar
                key={item.key}
                dataKey={item.key}
                stackId="categories"
                fill={item.color}
                fillOpacity={item.opacity}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
