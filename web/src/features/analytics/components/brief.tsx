import { useTranslation } from 'react-i18next'

import type { AnalyticsOverview } from '@/shared/api/types'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import type { MoneyScale } from '@/shared/lib/money'

import { AccountFlows } from './account-flows'
import { YearFlowLazy } from './year-flow-lazy'
import { MoneyRanks } from './money-ranks'
import { categoryRanks, monthlyFlow, overviewFigures, payeeRanks } from '../model/overview'
import { changeShare, percentLabel, totalMonths } from '../model/reports'

export function Brief({ overview, scale }: { overview: AnalyticsOverview; scale: MoneyScale }) {
  const { t } = useTranslation()
  const figures = overviewFigures(overview, scale)
  const totals = totalMonths(overview.months)
  const previous = overview.previous
  const delta = (current: string, before: string | undefined): string | undefined => {
    if (before === undefined) {
      return undefined
    }

    const share = changeShare(current, before)

    return share === null
      ? t('analytics.noPrior')
      : t('analytics.vsPrevious', { value: percentLabel(share) })
  }
  const netShare = previous === undefined ? null : changeShare(totals.net, previous.net_minor)

  const cells = [
    {
      label: t('analytics.brief.moneyIn'),
      value: figures.received,
      delta: delta(totals.income, previous?.income_minor),
    },
    {
      label: t('analytics.brief.moneyOut'),
      value: figures.spent,
      delta: delta(totals.spend, previous?.spend_minor),
    },
    { label: t('analytics.brief.averageMonth'), value: figures.averageMonth, delta: undefined },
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
            {figures.short ? t('analytics.brief.short') : t('analytics.brief.kept')}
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
              : t('analytics.brief.between', {
                  from: formatDate(overview.from, DateFormat.Month),
                  to: formatDate(overview.to, DateFormat.Month),
                })}
            {figures.keptShare === null
              ? ''
              : t('analytics.brief.keptShare', { share: figures.keptShare })}
            {t('analytics.brief.entries', { count: figures.entries })}
          </Text>
          {previous === undefined ? null : (
            <Text as="p" tone="caption" className="text-text-faint">
              {netShare === null
                ? t('analytics.noPrior')
                : t('analytics.vsPrevious', { value: percentLabel(netShare) })}
            </Text>
          )}
        </div>

        <Facts className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
          {cells.map((cell) => (
            <Fact key={cell.label} label={cell.label}>
              <span className="flex flex-col gap-0.5">
                <span>{cell.value}</span>
                {cell.delta === undefined ? null : (
                  <span className="text-text-faint text-[0.6875rem]">{cell.delta}</span>
                )}
              </span>
            </Fact>
          ))}
        </Facts>
      </Panel>

      <Panel gap="4" pad="md">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Text as="p" tone="section">
            {t('analytics.brief.cash')}
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {figures.busiestOn === ''
              ? t('analytics.brief.nothingSpent')
              : t('analytics.brief.biggestDay', {
                  day: formatDate(figures.busiestOn, DateFormat.Day),
                  figure: figures.busiest,
                })}
          </Text>
        </div>
        <YearFlowLazy
          months={monthlyFlow(overview, scale, (month) => formatDate(month, DateFormat.Month))}
          scale={scale}
        />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel gap="4" pad="md">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <Text as="p" tone="section">
              {t('analytics.brief.whereItWent')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.brief.eachSide')}
            </Text>
          </div>
          <MoneyRanks
            rows={categoryRanks(overview)}
            scale={scale}
            labels={{
              spend: t('analytics.brief.spent'),
              receive: t('analytics.brief.earned'),
            }}
            target="category"
          />
        </Panel>

        <Panel gap="4" pad="md">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <Text as="p" tone="section">
              {t('analytics.brief.whoMoved')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.brief.eachSide')}
            </Text>
          </div>
          <MoneyRanks
            rows={payeeRanks(overview, t('analytics.merchants.noPayee'))}
            scale={scale}
            labels={{
              spend: t('analytics.brief.paidOut'),
              receive: t('analytics.brief.paidIn'),
            }}
            target="payee"
          />
        </Panel>
      </div>

      <Panel gap="4" pad="md">
        <Text as="p" tone="section">
          {t('analytics.brief.whereSat')}
        </Text>
        <AccountFlows accounts={overview.accounts} scale={scale} />
      </Panel>
    </>
  )
}
