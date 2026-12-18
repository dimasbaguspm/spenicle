import { Search, SlidersHorizontal, Star, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { Button } from '@/shared/ui/primitives/button'
import { drawerPanelId } from '@/shared/ui/primitives/drawer'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { cn } from '@/shared/lib/cn'

import { ratesFilterCount, type RatesSearch } from '../model/search'

const sortLabels: Record<string, string> = {
  code: 'rates.sort.code',
  'rate-asc': 'rates.sort.ascending',
  'rate-desc': 'rates.sort.descending',
}

const viewLabels: Record<string, string> = {
  base: 'rates.view.base',
  quote: 'rates.view.quote',
}

function FilterChip({ label, onDismiss }: { label: string; onDismiss: () => void }) {
  return (
    <span className="border-border bg-surface text-text-muted inline-flex items-center gap-1 rounded-full border py-1 pr-1 pl-2.5 text-xs">
      {label}
      <button
        type="button"
        aria-label={label}
        onClick={onDismiss}
        className="text-text-faint hover:text-text focus-visible:ring-accent rounded-full p-0.5 focus-visible:ring-2 focus-visible:outline-none"
      >
        <X className="size-3" aria-hidden="true" strokeWidth={2} />
      </button>
    </span>
  )
}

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

/** Search, pin, filter trigger and active chips above the rate sheet. */
export function RatesToolbar({
  search,
  onChange,
  onOpenFilters,
  opened,
}: {
  search: RatesSearch
  onChange: (next: RatesSearch) => void
  onOpenFilters: () => void
  opened: boolean
}) {
  const { t } = useTranslation()
  const sort = search.sort ?? 'code'
  const view = search.view ?? 'base'
  const pinned = search.pinned === '1'
  const activeCount = ratesFilterCount(search)
  const chips: { key: string; label: string; onDismiss: () => void }[] = []

  if (search.day !== undefined) {
    chips.push({
      key: 'day',
      label: t('rates.chipDay', { day: formatDate(search.day, DateFormat.Day) }),
      onDismiss: () => onChange({ ...search, day: undefined }),
    })
  }
  if ((search.q ?? '') !== '') {
    chips.push({
      key: 'q',
      label: t('rates.chipQuery', { query: search.q ?? '' }),
      onDismiss: () => onChange({ ...search, q: undefined }),
    })
  }
  if (search.sort !== undefined) {
    chips.push({
      key: 'sort',
      label: t('rates.chipSort', { sort: t(sortLabels[sort] as never) }),
      onDismiss: () => onChange({ ...search, sort: undefined }),
    })
  }
  if (search.view !== undefined) {
    chips.push({
      key: 'view',
      label: t('rates.chipView', { view: t(viewLabels[view] as never) }),
      onDismiss: () => onChange({ ...search, view: undefined }),
    })
  }
  if (pinned) {
    chips.push({
      key: 'pinned',
      label: t('rates.chipPinned'),
      onDismiss: () => onChange({ ...search, pinned: undefined }),
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <TextInput
            value={search.q ?? ''}
            aria-label={t('rates.searchLabel')}
            placeholder={t('rates.searchPlaceholder')}
            className="h-10 pl-9"
            onChange={(event) => {
              onChange({ ...search, q: event.target.value === '' ? undefined : event.target.value })
            }}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            tone={pinned ? 'quiet' : 'ghost'}
            size="sm"
            aria-pressed={pinned}
            leadingIcon={Star}
            className={cn(pinned && 'border-accent text-accent')}
            onClick={() => {
              onChange({ ...search, pinned: pinned ? undefined : '1' })
            }}
          >
            {t('rates.filters.pinned')}
          </Button>

          <Button
            type="button"
            tone="quiet"
            size="sm"
            className="gap-2"
            aria-haspopup="dialog"
            aria-expanded={opened}
            aria-controls={opened ? drawerPanelId : undefined}
            onClick={onOpenFilters}
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
            {t('entry.filters.title')}
            <FilterBadge count={activeCount} />
          </Button>
        </div>
      </div>

      {chips.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <FilterChip key={chip.key} label={chip.label} onDismiss={chip.onDismiss} />
          ))}
          <button
            type="button"
            onClick={() => {
              onChange({})
            }}
            className="text-text-faint hover:text-text px-1 text-xs transition-colors"
          >
            {t('list.clearFilters')}
          </button>
        </div>
      )}
    </div>
  )
}
