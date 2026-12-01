import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { useFocus } from '@/hooks/queries/use-analytics'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import {
  EntityReportPanels,
  entityAnalyticsCopy,
  entityReport,
  scopeWords,
  type AnalyticsScope,
} from '@/modules/analytics'
import { monthsBack } from '@/modules/month'

export type { AnalyticsScope }

export const entityRanges = [
  { value: '12m', label: 'Past 12 months', months: 12 },
  { value: '24m', label: 'Past 24 months', months: 24 },
  { value: '36m', label: 'Past 3 years', months: 36 },
  { value: '60m', label: 'Past 5 years', months: 60 },
] as const

export type EntityRange = (typeof entityRanges)[number]['value']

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
  const meta = useMeta()
  const money = useMoney()
  const words = scopeWords[scope]
  const { from, to } = monthsBack(monthsOf(range))
  const focused = useFocus(ref, from, to)

  const name =
    meta.data?.accounts.find((row) => row.ref === ref)?.name ??
    meta.data?.payees.find((row) => row.ref === ref)?.name ??
    words.title

  const windowLabel = (
    entityRanges.find((option) => option.value === range)?.label ?? 'Past 12 months'
  ).toLowerCase()

  return (
    <div className="space-y-6">
      <PageHeader
        {...entityAnalyticsCopy(scope, name)}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <SelectInput
                aria-label="Range"
                value={range}
                options={entityRanges.map((option) => ({
                  label: option.label,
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
          {focused.error.message}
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
