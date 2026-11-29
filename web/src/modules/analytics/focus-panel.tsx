import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import type { FocusTotals } from '@/api/types'
import { formatMoney, type MoneyScale } from '@/lib/money'
import { MonthBars, monthBars } from '@/modules/month'

/**
 * One payee or one account drawn on its own: the months it moved money in, beside what those months
 * add up to. It answers "is this shop costing me more than it used to" without a second request for
 * the rest of the ledger, because the brief it sits in already carries that.
 */
export function FocusPanel({
  name,
  totals,
  scale,
}: {
  name: string
  totals: FocusTotals
  scale: MoneyScale
}) {
  const bars = monthBars(totals.months, scale)
  const months = totals.months.filter((row) => row.spend_minor !== '0' || row.income_minor !== '0')

  return (
    <Panel className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <Text as="p" tone="section">
          Focused on {name}
        </Text>
        <div className="flex flex-wrap items-baseline gap-4">
          <Text as="p" tone="figure" className="text-text-muted text-xs">
            out {formatMoney(totals.spend_minor, scale.units).toDisplay()} {scale.currency}
          </Text>
          <Text as="p" tone="figure" className="text-text-muted text-xs">
            in {formatMoney(totals.income_minor, scale.units).toDisplay()} {scale.currency}
          </Text>
        </div>
      </div>

      {bars.length === 0 ? (
        <Text as="p" tone="muted">
          Nothing moved through this one in the window.
        </Text>
      ) : (
        <MonthBars bars={bars} height="h-24" />
      )}

      <Text as="p" tone="caption" className="text-text-faint">
        {months.length === 0
          ? 'A month with nothing on it is drawn as a tick, not hidden.'
          : `${String(months.length)} ${months.length === 1 ? 'month' : 'months'} moved money, over the same window as the brief above.`}
      </Text>
    </Panel>
  )
}
