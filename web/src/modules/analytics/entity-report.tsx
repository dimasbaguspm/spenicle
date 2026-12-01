import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { DateFormat, formatDate } from '@/lib/date'
import { formatMoney, type MoneyScale } from '@/lib/money'

import { YearFlow } from './year-flow'
import type { MonthTotal } from '@/api/types'
import { flowFromMonths } from './overview'
import type { EntityReport } from './entity'

/** One figure of the report, named with the window it covers so two cells cannot be confused. */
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
      <Text as="p" tone="caption" decoration="uppercase" className="text-text-faint">
        {label}
      </Text>
      <Text as="p" tone="figure" className="text-xl">
        {value === undefined ? '—' : formatMoney(value, scale.units).toDisplay()}
      </Text>
    </div>
  )
}

/**
 * The report itself: four figures over the picked window, then the month-by-month shape with the
 * half-on-half sentence above it. Pure — the route owns the query and the range control.
 */
export function EntityReportPanels({
  months,
  report,
  totals,
  windowLabel,
  pending,
  scale,
}: {
  months: readonly MonthTotal[]
  report: EntityReport
  totals: { spend?: string | undefined; income?: string | undefined; net?: string | undefined }
  windowLabel: string
  pending: boolean
  scale: MoneyScale
}) {
  return (
    <>
      <Panel className="grid gap-6 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
        <Cell label={`Out, ${windowLabel}`} value={totals.spend} scale={scale} />
        <Cell label={`In, ${windowLabel}`} value={totals.income} scale={scale} />
        <Cell label={`Net, ${windowLabel}`} value={totals.net} scale={scale} />
        <Cell
          label={`Out, last ${String(report.half)} months`}
          value={report.spendNow.toString()}
          scale={scale}
        />
      </Panel>

      <Panel gap="4" pad="md">
        <div className="space-y-0.5">
          <Text as="p" tone="section">
            Month by month
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {report.share === null
              ? 'Nothing was out in the months before this one.'
              : `${report.share >= 0 ? '+' : ''}${String(report.share)}% out against the ${String(report.half)} months before`}
            {` (${formatMoney(report.spendBefore === 0n ? '0' : report.spendBefore.toString(), scale.units).toDisplay()} then).`}
          </Text>
        </div>

        {report.empty ? (
          <Text as="p" tone="muted">
            {pending ? 'Reading the months.' : 'Nothing moved through this one yet.'}
          </Text>
        ) : (
          <YearFlow
            months={flowFromMonths(months, scale, (month) => formatDate(month, DateFormat.Month))}
            scale={scale}
          />
        )}
      </Panel>
    </>
  )
}
