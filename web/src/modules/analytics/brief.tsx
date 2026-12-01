import type { AnalyticsOverview } from '@/api/types'
import { Facts, Fact } from '@/components/primitives/facts'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { DateFormat, formatDate } from '@/lib/date'
import type { MoneyScale } from '@/lib/money'

import { AccountFlows } from './account-flows'
import { YearFlow } from './year-flow'
import { MoneyRanks } from './money-ranks'
import { categoryRanks, monthlyFlow, overviewFigures, payeeRanks } from './overview'

export function Brief({ overview, scale }: { overview: AnalyticsOverview; scale: MoneyScale }) {
  const figures = overviewFigures(overview, scale)

  const cells = [
    { label: 'Money in', value: figures.received },
    { label: 'Money out', value: figures.spent },
    { label: 'Average month', value: figures.averageMonth },
  ]

  return (
    <>
      <Panel className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-end">
        <div className="space-y-1.5">
          <Text
            as="p"
            tone="caption"
            decoration="uppercase"
            className="text-text-faint tracking-[0.14em]"
          >
            {figures.short ? 'Short by' : 'Kept'}
          </Text>
          <Text
            as="p"
            tone="figure"
            className="text-text block text-[2rem] leading-none sm:text-[2.5rem]"
          >
            {figures.netAbs}
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {overview.from.slice(0, 7) === overview.to.slice(0, 7)
              ? formatDate(overview.to, DateFormat.MonthLong)
              : `${formatDate(overview.from, DateFormat.Month)} to ${formatDate(overview.to, DateFormat.Month)}`}
            {figures.keptShare === null ? '' : ` · ${String(figures.keptShare)}% of it stayed`}
            {` · ${String(figures.entries)} entries`}
          </Text>
        </div>

        <Facts className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
          {cells.map((cell) => (
            <Fact key={cell.label} label={cell.label} value={cell.value} />
          ))}
        </Facts>
      </Panel>

      <Panel gap="4" pad="md">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Text as="p" tone="section">
            Cash in and out
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {figures.busiestOn === ''
              ? 'nothing spent in this window'
              : `biggest day ${formatDate(figures.busiestOn, DateFormat.Day)} at ${figures.busiest}`}
          </Text>
        </div>
        <YearFlow
          months={monthlyFlow(overview, scale, (month) => formatDate(month, DateFormat.Month))}
          scale={scale}
        />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel gap="4" pad="md">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <Text as="p" tone="section">
              Where it went and came from
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              each side to its own largest
            </Text>
          </div>
          <MoneyRanks
            rows={categoryRanks(overview)}
            scale={scale}
            labels={{ spend: 'spent', receive: 'earned' }}
            target="category"
          />
        </Panel>

        <Panel gap="4" pad="md">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <Text as="p" tone="section">
              Who moved the money
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              each side to its own largest
            </Text>
          </div>
          <MoneyRanks
            rows={payeeRanks(overview)}
            scale={scale}
            labels={{ spend: 'paid out', receive: 'paid in' }}
            target="payee"
          />
        </Panel>
      </div>

      <Panel gap="4" pad="md">
        <Text as="p" tone="section">
          Where the money sat
        </Text>
        <AccountFlows accounts={overview.accounts} scale={scale} />
      </Panel>
    </>
  )
}
