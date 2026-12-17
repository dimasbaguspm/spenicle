import { useTranslation } from 'react-i18next'

import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'

import { YearFlowLazy } from './year-flow-lazy'
import type { MonthTotal } from '@/shared/api/types'
import { flowFromMonths } from '../model/overview'
import type { EntityReport } from '../model/entity'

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
  const { t } = useTranslation()

  return (
    <>
      <Panel className="grid gap-6 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
        <Cell
          label={t('analytics.entity.outWindow', { window: windowLabel })}
          value={totals.spend}
          scale={scale}
        />
        <Cell
          label={t('analytics.entity.inWindow', { window: windowLabel })}
          value={totals.income}
          scale={scale}
        />
        <Cell
          label={t('analytics.entity.netWindow', { window: windowLabel })}
          value={totals.net}
          scale={scale}
        />
        <Cell
          label={t('analytics.entity.outLast', { count: report.half })}
          value={report.spendNow.toString()}
          scale={scale}
        />
      </Panel>

      <Panel gap="4" pad="md">
        <div className="space-y-0.5">
          <Text as="p" tone="section">
            {t('analytics.entity.monthByMonth')}
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {report.share === null
              ? t('analytics.entity.nothingBefore')
              : t('analytics.entity.against', {
                  sign: report.share >= 0 ? '+' : '',
                  share: report.share,
                  count: report.half,
                })}
            {t('analytics.entity.beforeWas', {
              figure: formatMoney(
                report.spendBefore === 0n ? '0' : report.spendBefore.toString(),
                scale.units,
              ).toDisplay(),
            })}
          </Text>
        </div>

        {report.empty ? (
          <Text as="p" tone="muted">
            {pending ? t('analytics.entity.reading') : t('analytics.entity.idle')}
          </Text>
        ) : (
          <YearFlowLazy
            months={flowFromMonths(months, scale, (month) => formatDate(month, DateFormat.Month))}
            scale={scale}
          />
        )}
      </Panel>
    </>
  )
}
