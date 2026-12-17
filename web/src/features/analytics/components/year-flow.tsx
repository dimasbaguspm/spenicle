import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'

import type { FlowMonth } from '../model/overview'

/**
 * The year as a rhythm: a jade bar up for what came in, a brass bar down for what went out, and the
 * gap between them is what the month kept. Two lines on one scale made a flat band when a salary
 * dwarfed everything else; a diverging pair reads the same whether the income is ten thousand or
 * a hundred million.
 */
export function YearFlow({
  months,
  scale,
  height = 'h-56',
}: {
  months: readonly FlowMonth[]
  scale: MoneyScale
  height?: string | undefined
}) {
  const { t } = useTranslation()

  if (months.every((month) => month.earned === 0 && month.spent === 0)) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.flow.empty')}
      </Text>
    )
  }

  return (
    <div className={`ui-chart-reveal ${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...months]} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barGap={2}>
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
          <ReferenceLine y={0} stroke="var(--feature-analytics-reference)" strokeWidth={1} />
          <Tooltip
            cursor={{ fill: 'var(--feature-analytics-cursor)' }}
            content={<FlowTooltip units={scale.units} />}
          />
          <Bar
            dataKey="earned"
            fill="var(--feature-analytics-series-income)"
            fillOpacity={0.7}
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="spent"
            fill="var(--feature-analytics-series-spend)"
            fillOpacity={0.7}
            radius={[0, 0, 2, 2]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

type FlowTooltipProps = {
  active?: boolean | undefined
  payload?: readonly { payload?: FlowMonth }[] | undefined
  units: number
}

/** In, out, and what the month kept — the whole point of putting the two bars together. */
function FlowTooltip({ active, payload, units }: FlowTooltipProps) {
  const { t } = useTranslation()
  const point = payload?.[0]?.payload

  if (active !== true || point === undefined) {
    return null
  }

  const rows = [
    {
      label: t('analytics.flow.in'),
      swatch: 'bg-feature-analytics-series-income',
      value: point.earned,
    },
    {
      label: t('analytics.flow.out'),
      swatch: 'bg-feature-analytics-series-spend',
      value: -point.spent,
    },
  ] as const

  return (
    <div className="border-border bg-surface min-w-40 space-y-1 rounded-md border px-3 py-2 shadow-sm">
      <Text as="p" tone="caption" className="text-text-faint">
        {point.label}
      </Text>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className={`${row.swatch} size-1.5 rounded-full`} aria-hidden="true" />
            <Text as="span" tone="caption" className="text-text-muted">
              {row.label}
            </Text>
          </span>
          <Text as="span" tone="figure" className="text-text text-xs">
            {formatMoney(String(row.value), units).toDisplay()}
          </Text>
        </div>
      ))}
      <div className="border-border flex items-center justify-between gap-4 border-t pt-1">
        <Text as="span" tone="caption" className="text-text-muted">
          {t('analytics.flow.kept')}
        </Text>
        <Text as="span" tone="figure" className="text-text text-xs">
          {point.net}
        </Text>
      </div>
    </div>
  )
}
