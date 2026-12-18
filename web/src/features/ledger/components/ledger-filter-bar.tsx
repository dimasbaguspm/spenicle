import dayjs, { type Dayjs } from 'dayjs'
import { Search, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { QueryForm } from '@/shared/ui/primitives/form'
import { useDebounced } from '@/shared/ui/primitives/form/use-debounced'
import { control } from '@/shared/ui/primitives/control'
import { cn } from '@/shared/lib/cn'

import { EntryFilterChips } from './entry-filter-chips'
import { EntryViewSwitch } from './entry-view-switch'
import { EntryFilterSheet, FilterFields } from './entry-filters'
import { entryDraft, filterCount, type EntrySearch } from '../model/filters'
import type { LedgerView } from '../model/view'

const none: readonly (keyof EntrySearch)[] = []
const presets = ['thisMonth', 'lastMonth', 'threeMonths', 'thisYear'] as const
type Preset = (typeof presets)[number]

const isoDay = (value: Dayjs) => value.format('YYYY-MM-DD')

function rangeOf(preset: Preset, now: Dayjs): { from: string; to: string } {
  switch (preset) {
    case 'lastMonth': {
      const month = now.subtract(1, 'month')

      return { from: isoDay(month.startOf('month')), to: isoDay(month.endOf('month')) }
    }
    case 'threeMonths':
      return {
        from: isoDay(now.subtract(2, 'month').startOf('month')),
        to: isoDay(now.endOf('month')),
      }
    case 'thisYear':
      return { from: isoDay(now.startOf('year')), to: isoDay(now.endOf('year')) }
    default:
      return { from: isoDay(now.startOf('month')), to: isoDay(now.endOf('month')) }
  }
}

type EntryFilterBarProps = {
  value: EntrySearch
  onApply: (next: EntrySearch) => void
  onClear: () => void
  accounts: readonly Account[]
  payees: readonly Payee[]
  hidden?: readonly (keyof EntrySearch)[] | undefined
  total: number
  view?: LedgerView | undefined
  onViewChange?: ((view: LedgerView) => void) | undefined
}

/** The full-width filter toolbar: search, date shortcuts, active chips and a disclosure for the rest. */
export function EntryFilterBar({
  value,
  onApply,
  onClear,
  accounts,
  payees,
  hidden = none,
  total,
  view,
  onViewChange,
}: EntryFilterBarProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [needle, setNeedle] = useState(value.q ?? '')
  const [syncedQ, setSyncedQ] = useState(value.q ?? '')
  const active = filterCount(value, hidden)
  const now = dayjs()

  if ((value.q ?? '') !== syncedQ) {
    setSyncedQ(value.q ?? '')
    setNeedle(value.q ?? '')
  }

  useDebounced(
    needle,
    (next) => {
      const trimmed = next.trim()

      if (trimmed === (value.q ?? '')) {
        return
      }

      onApply({ ...value, q: trimmed === '' ? undefined : trimmed })
    },
    300,
  )

  const countLabel =
    total === 0 ? t('entry.filters.none') : t('entry.filters.rows', { count: total })

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1 lg:max-w-md">
          <Search
            className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <input
            type="search"
            aria-label={t('entry.filters.search')}
            placeholder={t('entry.filters.searchPlaceholder')}
            value={needle}
            onChange={(event) => {
              setNeedle(event.target.value)
            }}
            className={cn(control({ size: 'md' }), 'pl-9')}
          />
        </div>

        <div className="flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5">
          {presets.map((preset) => {
            const range = rangeOf(preset, now)
            const selected = value.from === range.from && value.to === range.to

            return (
              <Button
                key={preset}
                type="button"
                tone={selected ? 'quiet' : 'ghost'}
                size="sm"
                className={cn('h-8 shrink-0 px-2 text-xs', selected && 'border-accent text-accent')}
                aria-pressed={selected}
                onClick={() => {
                  onApply({
                    ...value,
                    from: selected ? undefined : range.from,
                    to: selected ? undefined : range.to,
                  })
                }}
              >
                {t(`entry.filters.presets.${preset}` as never)}
              </Button>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2 lg:ml-auto">
          <Text as="p" tone="caption" className="text-text-faint">
            {countLabel}
            {active === 0 ? '' : `, ${t('entry.filters.on', { count: active })}`}
          </Text>

          {view === undefined || onViewChange === undefined ? null : (
            <EntryViewSwitch value={view} onChange={onViewChange} />
          )}

          <div className="hidden lg:block">
            <Button
              type="button"
              tone="quiet"
              size="sm"
              className="gap-2"
              aria-expanded={open}
              onClick={() => {
                setOpen((current) => !current)
              }}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
              {t('entry.filters.title')}
              {active === 0 ? null : (
                <span className="bg-accent text-on-accent rounded-full px-1.5 py-0.5 text-[0.625rem] leading-none font-semibold">
                  {active}
                </span>
              )}
            </Button>
          </div>

          <div className="lg:hidden">
            <EntryFilterSheet
              value={value}
              onApply={onApply}
              onClear={onClear}
              accounts={accounts}
              payees={payees}
              hidden={hidden}
            />
          </div>
        </div>
      </div>

      {open ? (
        <Panel className="p-4">
          <QueryForm<EntrySearch>
            key={JSON.stringify(value)}
            values={value}
            onApply={(next) => {
              onApply(next)
              setOpen(false)
            }}
            onClear={() => {
              onClear()
              setOpen(false)
            }}
            normalize={entryDraft}
            submitLabel={t('common.apply')}
          >
            <FilterFields accounts={accounts} payees={payees} hidden={hidden} wide />
          </QueryForm>
        </Panel>
      ) : null}

      <EntryFilterChips
        value={value}
        accounts={accounts}
        payees={payees}
        hidden={hidden}
        onDismiss={(key) => {
          onApply({ ...value, [key]: undefined })
        }}
        onClearAll={onClear}
      />
    </div>
  )
}
