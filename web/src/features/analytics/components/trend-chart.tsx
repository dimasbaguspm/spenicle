import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { formatMoney } from '@/shared/lib/money'

export type TrendSeries = {
  key: string
  label: string
  color: string
  values: readonly number[]
}

type TrendTooltipProps = {
  active?: boolean | undefined
  payload?: readonly { payload?: Record<string, string | number> }[] | undefined
  series: readonly TrendSeries[]
  units: number
}

function TrendTooltip({ active, payload, series, units }: TrendTooltipProps) {
  const point = payload?.[0]?.payload

  if (active !== true || point === undefined) {
    return null
  }

  return (
    <div className="border-border bg-surface min-w-40 space-y-1 rounded-md border px-3 py-2 shadow-sm">
      <Text as="p" tone="caption" className="text-text-faint">
        {String(point.label ?? '')}
      </Text>
      {series.map((item) => (
        <div key={item.key} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            <Text as="span" tone="caption" className="text-text-muted">
              {item.label}
            </Text>
          </span>
          <Text as="span" tone="figure" className="text-text text-xs">
            {formatMoney(String(point[item.key] ?? 0), units).toDisplay()}
          </Text>
        </div>
      ))}
    </div>
  )
}

/** One or more lines over a calendar: the cumulative, net-worth and category-trend shape. */
export function TrendChart({
  labels,
  series,
  units,
  height = 'h-56',
  zero = false,
}: {
  labels: readonly string[]
  series: readonly TrendSeries[]
  units: number
  height?: string | undefined
  zero?: boolean | undefined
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

  const data = labels.map((label, index) => {
    const row: Record<string, string | number> = { label }

    for (const item of series) {
      row[item.key] = item.values[index] ?? 0
    }

    return row
  })

  return (
    <div className={`ui-chart-reveal ${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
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
          {zero ? (
            <ReferenceLine y={0} stroke="var(--feature-analytics-reference)" strokeWidth={1} />
          ) : null}
          <Tooltip
            cursor={{ stroke: 'var(--feature-analytics-cursor)', strokeWidth: 1 }}
            content={<TrendTooltip series={series} units={units} />}
          />
          {series.map((item) => (
            <Line
              key={item.key}
              type="monotone"
              dataKey={item.key}
              stroke={item.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
