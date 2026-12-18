import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { Button } from '@/shared/ui/primitives/button'
import { drawerPanelId } from '@/shared/ui/primitives/drawer'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'

import {
  activityFilterCount,
  type ActivityGroup,
  type ActivitySearch,
  type ActivityView,
} from '../model/search'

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

function kindLabelKey(kind: string): string {
  switch (kind) {
    case 'ledger_entry':
      return 'entry'
    case 'categorization_rule':
      return 'rule'
    case 'recurring_rule':
      return 'recurring'
    case 'api_token':
      return 'token'
    default:
      return kind
  }
}

/** Search, view/group switches, filter trigger and removable chips above the activity views. */
export function ActivityToolbar({
  search,
  view,
  group,
  loading,
  shownCount,
  totalCount,
  opened,
  onUpdate,
  onOpenFilters,
}: {
  search: ActivitySearch
  view: ActivityView
  group: ActivityGroup
  loading: boolean
  shownCount: number
  totalCount: number
  opened: boolean
  onUpdate: (next: ActivitySearch) => void
  onOpenFilters: () => void
}) {
  const { t } = useTranslation()
  const activeCount = activityFilterCount(search)
  const clearFilters = () => {
    onUpdate({
      ...search,
      q: undefined,
      kind: undefined,
      action: undefined,
      actor: undefined,
      from: undefined,
      to: undefined,
    })
  }
  const chips: { key: string; label: string; onDismiss: () => void }[] = []

  if ((search.q ?? '') !== '') {
    chips.push({
      key: 'q',
      label: t('settings.activity.chipQuery', { query: search.q ?? '' }),
      onDismiss: () => onUpdate({ ...search, q: undefined }),
    })
  }
  if (search.kind !== undefined) {
    chips.push({
      key: 'kind',
      label: t('settings.activity.chipKind', {
        kind: t(`settings.activity.kinds.${kindLabelKey(search.kind)}` as never),
      }),
      onDismiss: () => onUpdate({ ...search, kind: undefined }),
    })
  }
  if (search.action !== undefined) {
    chips.push({
      key: 'action',
      label: t('settings.activity.chipAction', {
        action: t(`settings.activity.actions.${search.action}` as never),
      }),
      onDismiss: () => onUpdate({ ...search, action: undefined }),
    })
  }
  if (search.actor !== undefined) {
    chips.push({
      key: 'actor',
      label: t('settings.activity.chipActor', {
        actor: t(`settings.activity.actors.${search.actor}` as never),
      }),
      onDismiss: () => onUpdate({ ...search, actor: undefined }),
    })
  }
  if (search.from !== undefined || search.to !== undefined) {
    const from = search.from === undefined ? '…' : formatDate(search.from, DateFormat.Day)
    const to = search.to === undefined ? '…' : formatDate(search.to, DateFormat.Day)
    chips.push({
      key: 'range',
      label: t('settings.activity.chipRange', { from, to }),
      onDismiss: () => onUpdate({ ...search, from: undefined, to: undefined }),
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
            placeholder={t('settings.activity.search')}
            aria-label={t('settings.activity.searchLabel')}
            className="h-10 pl-9"
            onChange={(event) => {
              onUpdate({
                ...search,
                q: event.target.value === '' ? undefined : event.target.value,
              })
            }}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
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

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="tab-strip -mx-4 flex min-w-0 items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
          <SegmentGroup
            value={view}
            options={[
              { value: 'timeline', label: t('settings.activity.viewTimeline') },
              { value: 'table', label: t('settings.activity.viewTable') },
            ]}
            onValueChange={(next) => {
              onUpdate({ ...search, view: next === 'table' ? 'table' : 'timeline' })
            }}
          />
          {view === 'timeline' ? (
            <SegmentGroup
              value={group}
              options={[
                { value: 'day', label: t('settings.activity.groupDay') },
                { value: 'kind', label: t('settings.activity.groupKind') },
                { value: 'actor', label: t('settings.activity.groupActor') },
              ]}
              onValueChange={(next) => {
                onUpdate({
                  ...search,
                  group: next === 'kind' || next === 'actor' ? next : 'day',
                })
              }}
            />
          ) : null}
        </div>
        <Text as="p" tone="caption" className="text-text-faint shrink-0">
          {loading
            ? t('settings.activity.loading')
            : totalCount === shownCount
              ? t('settings.activity.loadedCount', { count: shownCount })
              : t('settings.activity.searchSome', { shown: shownCount, total: totalCount })}
        </Text>
      </div>

      {chips.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <FilterChip key={chip.key} label={chip.label} onDismiss={chip.onDismiss} />
          ))}
          <button
            type="button"
            onClick={clearFilters}
            className="text-text-faint hover:text-text px-1 text-xs transition-colors"
          >
            {t('list.clearFilters')}
          </button>
        </div>
      )}
    </div>
  )
}
