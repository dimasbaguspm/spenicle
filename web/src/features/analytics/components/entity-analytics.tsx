import { Link } from '@tanstack/react-router'
import { useApiError } from '@/shared/hooks/use-api-error'
import { ArrowLeft } from 'lucide-react'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { useTranslation } from 'react-i18next'

import { useFocus } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { cn } from '@/shared/lib/cn'
import { EntityReportPanels } from '../components/entity-report'
import { useEntityAnalyticsCopy, useScopeWords, type AnalyticsScope } from '../copy'
import { entityReport } from '../model/entity'
import { monthsBack } from '../model/series'

export type { AnalyticsScope }

export const entityRanges: readonly {
  value: string
  key:
    | 'analytics.ranges.year'
    | 'analytics.ranges.twoYears'
    | 'analytics.ranges.threeYears'
    | 'analytics.ranges.fiveYears'
  months: number
}[] = [
  { value: '12m', key: 'analytics.ranges.year', months: 12 },
  { value: '24m', key: 'analytics.ranges.twoYears', months: 24 },
  { value: '36m', key: 'analytics.ranges.threeYears', months: 36 },
  { value: '60m', key: 'analytics.ranges.fiveYears', months: 60 },
]

export type EntityRange = '12m' | '24m' | '36m' | '60m'

const monthsOf = (range: string): number =>
  entityRanges.find((option) => option.value === range)?.months ?? 12

/**
 * One payee, one account or one category, against its own past: the two directions of its money as
 * a pair of bars, a window the reader picks, and the half-on-half verdict underneath. The chart is
 * the point — a row's history is a shape, and a shape is what answers "is this getting worse".
 */
export function EntityAnalytics({
  scope,
  ref,
  range,
  onRange,
}: {
  scope: AnalyticsScope
  ref: string
  range: EntityRange
  onRange: (next: EntityRange) => void
}) {
  const apiError = useApiError()
  const { t } = useTranslation()
  const meta = useMeta()
  const money = useMoney()
  const words = useScopeWords(scope)
  const { from, to } = monthsBack(monthsOf(range))
  const focused = useFocus(ref, from, to)

  const name =
    meta.data?.accounts.find((row) => row.ref === ref)?.name ??
    meta.data?.payees.find((row) => row.ref === ref)?.name ??
    words.title
  const copy = useEntityAnalyticsCopy(scope, name)

  const windowLabel = t(
    entityRanges.find((option) => option.value === range)?.key ?? 'analytics.ranges.year',
  ).toLowerCase()

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <SelectInput
                aria-label={t('analytics.range')}
                value={range}
                options={entityRanges.map((option) => ({
                  label: t(option.key),
                  value: option.value,
                }))}
                onChange={(next) => {
                  onRange(next as EntityRange)
                }}
              />
            </div>
            <Link
              to={words.back}
              params={{ ref }}
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
              {words.backLabel}
            </Link>
          </div>
        }
      />

      {focused.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(focused.error)}
        </Text>
      )}

      <EntityReportPanels
        months={focused.data?.months ?? []}
        report={entityReport(focused.data?.months ?? [])}
        totals={
          focused.data === undefined
            ? {}
            : {
                spend: focused.data.spend_minor,
                income: focused.data.income_minor,
                net: focused.data.net_minor,
              }
        }
        windowLabel={windowLabel}
        pending={focused.isPending}
        scale={money.scale}
      />
    </div>
  )
}
