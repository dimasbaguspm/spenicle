import { GitCompareArrows, SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useDrawerRouter, useDrawerSlot } from '@/app/providers'
import { useMeta } from '@/shared/hooks/use-meta'
import { Button } from '@/shared/ui/primitives/button'
import { QueryDrawer } from '@/shared/ui/primitives/form'
import { drawerPanelId } from '@/shared/ui/primitives/drawer'
import { cn } from '@/shared/lib/cn'

import { AnalyticsFilterChips } from './analytics-chips'
import { AnalyticsFilterFields } from './analytics-filters'
import { ComparisonStrip } from './comparison-strip'
import {
  analyticsDraft,
  analyticsFilterCount,
  analyticsWindow,
  type AnalyticsRange,
  type AnalyticsSearch,
} from '../model/filters'

type RangeShortKey =
  | 'analytics.ranges.short.decade'
  | 'analytics.ranges.short.year'
  | 'analytics.ranges.short.half'
  | 'analytics.ranges.short.quarter'
  | 'analytics.ranges.short.month'

const ranges: readonly { value: AnalyticsRange; key: RangeShortKey }[] = [
  { value: '10y', key: 'analytics.ranges.short.decade' },
  { value: '12m', key: 'analytics.ranges.short.year' },
  { value: '6m', key: 'analytics.ranges.short.half' },
  { value: '3m', key: 'analytics.ranges.short.quarter' },
  { value: '1m', key: 'analytics.ranges.short.month' },
]

const filterKeys = ['from', 'to', 'account', 'category', 'payee', 'source'] as const

function FilterBadge({ count }: { count: number }) {
  if (count === 0) {
    return null
  }

  return (
    <span className="bg-accent text-on-accent rounded-full px-1.5 py-0.5 text-[0.625rem] leading-none font-semibold">
      {count}
    </span>
  )
}

/** The one toolbar every report shares: window, compare, filters and active chips. */
export function AnalyticsToolbar({
  value,
  onChange,
  compareDisabled = false,
}: {
  value: AnalyticsSearch
  onChange: (next: AnalyticsSearch) => void
  compareDisabled?: boolean | undefined
}) {
  const { t } = useTranslation()
  const meta = useMeta()
  const { isOpen, openDrawer, closeDrawer } = useDrawerRouter()
  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []
  const active = analyticsFilterCount(value)
  const custom = value.from !== undefined || value.to !== undefined
  const compare = value.compare === 'previous'
  const activeCompare = compare && !compareDisabled
  const window = analyticsWindow(value)
  const opened = isOpen('analytics-filters', 'analytics')

  const tidy = (next: AnalyticsSearch): AnalyticsSearch =>
    analyticsDraft({
      ...next,
      range: value.range,
      report: value.report,
      compare: value.compare,
    })

  const clearFilters = () => {
    onChange(
      analyticsDraft({
        range: value.range,
        report: value.report,
        compare: value.compare,
      }),
    )
  }

  useDrawerSlot({
    kind: 'analytics-filters',
    drawerId: 'analytics',
    render: (controls) => (
      <QueryDrawer
        open={controls.open}
        onOpenChange={controls.onOpenChange}
        label={t('entry.filters.title')}
        values={value}
        onApply={onChange}
        onClear={clearFilters}
        clearDisabled={active === 0}
        normalize={tidy}
        submitLabel={t('common.apply')}
        finalFocusEl={controls.finalFocusEl}
      >
        <AnalyticsFilterFields accounts={accounts} payees={payees} />
      </QueryDrawer>
    ),
  })

  const trigger = (
    <Button
      type="button"
      tone="quiet"
      size="sm"
      className="gap-2"
      aria-haspopup="dialog"
      aria-expanded={opened}
      aria-controls={opened ? drawerPanelId : undefined}
      onClick={() => {
        if (opened) {
          closeDrawer()
        } else {
          openDrawer('analytics-filters', 'analytics')
        }
      }}
    >
      <SlidersHorizontal className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
      {t('entry.filters.title')}
      <FilterBadge count={active} />
    </Button>
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="tab-strip -mx-4 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
          {ranges.map((option) => {
            const selected = !custom && (value.range ?? '12m') === option.value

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
                onClick={() => {
                  onChange(
                    analyticsDraft({
                      ...value,
                      range: option.value,
                      from: undefined,
                      to: undefined,
                    }),
                  )
                }}
              >
                {t(option.key)}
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
              onChange(
                analyticsDraft({
                  ...value,
                  compare: compare ? undefined : 'previous',
                }),
              )
            }}
          >
            {activeCompare ? t('analytics.compareOn') : t('analytics.compare')}
          </Button>

          <div className="flex-1 lg:flex-none">{trigger}</div>
        </div>
      </div>

      <AnalyticsFilterChips
        value={value}
        accounts={accounts}
        payees={payees}
        onDismiss={(key) => {
          if (!filterKeys.includes(key)) {
            return
          }

          onChange(analyticsDraft({ ...value, [key]: undefined }))
        }}
        onClearAll={clearFilters}
      />

      {activeCompare ? <ComparisonStrip from={window.from} to={window.to} /> : null}
    </div>
  )
}
