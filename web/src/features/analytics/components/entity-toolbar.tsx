import { GitCompareArrows } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { cn } from '@/shared/lib/cn'

import { ComparisonStrip } from './comparison-strip'

export type EntityRange = '12m' | '24m' | '36m' | '60m'

type ShortKey =
  | 'analytics.ranges.short.year'
  | 'analytics.ranges.short.twoYears'
  | 'analytics.ranges.short.threeYears'
  | 'analytics.ranges.short.fiveYears'

type LabelKey =
  | 'analytics.ranges.year'
  | 'analytics.ranges.twoYears'
  | 'analytics.ranges.threeYears'
  | 'analytics.ranges.fiveYears'

const ranges: readonly {
  value: EntityRange
  shortKey: ShortKey
  labelKey: LabelKey
  months: number
}[] = [
  {
    value: '12m',
    shortKey: 'analytics.ranges.short.year',
    labelKey: 'analytics.ranges.year',
    months: 12,
  },
  {
    value: '24m',
    shortKey: 'analytics.ranges.short.twoYears',
    labelKey: 'analytics.ranges.twoYears',
    months: 24,
  },
  {
    value: '36m',
    shortKey: 'analytics.ranges.short.threeYears',
    labelKey: 'analytics.ranges.threeYears',
    months: 36,
  },
  {
    value: '60m',
    shortKey: 'analytics.ranges.short.fiveYears',
    labelKey: 'analytics.ranges.fiveYears',
    months: 60,
  },
]

export function entityMonths(range: EntityRange): number {
  return ranges.find((option) => option.value === range)?.months ?? 12
}

/** The entity page's controls, matching the general analytics toolbar without its filters. */
export function EntityToolbar({
  range,
  compare,
  from,
  to,
  compareDisabled = false,
  onRange,
  onCompare,
}: {
  range: EntityRange
  compare: boolean
  from: string
  to: string
  compareDisabled?: boolean | undefined
  onRange: (next: EntityRange) => void
  onCompare: (next: boolean) => void
}) {
  const { t } = useTranslation()
  const activeCompare = compare && !compareDisabled

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="tab-strip -mx-4 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
          {ranges.map((option) => {
            const selected = range === option.value

            return (
              <Button
                key={option.value}
                type="button"
                tone={selected ? 'quiet' : 'ghost'}
                size="sm"
                className={cn(
                  'h-8 shrink-0 px-2.5 text-xs',
                  selected && 'border-accent text-accent',
                )}
                aria-pressed={selected}
                aria-label={t(option.labelKey)}
                title={t(option.labelKey)}
                onClick={() => {
                  onRange(option.value)
                }}
              >
                {t(option.shortKey)}
              </Button>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            tone={activeCompare ? 'quiet' : 'ghost'}
            size="sm"
            aria-pressed={activeCompare}
            aria-label={
              compareDisabled
                ? t('analytics.compareUnavailable')
                : activeCompare
                  ? t('analytics.compareOnAria')
                  : t('analytics.compareAria')
            }
            title={compareDisabled ? t('analytics.compareUnavailable') : undefined}
            leadingIcon={GitCompareArrows}
            disabled={compareDisabled}
            className={cn(
              'min-w-0 flex-1 lg:flex-none',
              activeCompare && 'border-accent text-accent',
            )}
            onClick={() => {
              onCompare(!compare)
            }}
          >
            {activeCompare ? t('analytics.compareOn') : t('analytics.compare')}
          </Button>
        </div>
      </div>

      {activeCompare ? <ComparisonStrip from={from} to={to} /> : null}
    </div>
  )
}
