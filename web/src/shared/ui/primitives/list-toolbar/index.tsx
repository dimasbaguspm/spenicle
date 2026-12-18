import { Search, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/shared/lib/cn'
import { listStatuses, type ListSearch, type ListStatus } from '@/shared/lib/list-query'
import { Button } from '@/shared/ui/primitives/button'
import { control } from '@/shared/ui/primitives/control'
import { Text } from '@/shared/ui/primitives/text'
import { useDebounced } from '@/shared/ui/primitives/form/use-debounced'

type ListToolbarProps = {
  search: ListSearch
  onChange: (next: ListSearch) => void
  placeholder: string
  count: string
}

/** Search and the live/archived switch for management lists; both live in the URL. */
export function ListToolbar({ search, onChange, placeholder, count }: ListToolbarProps) {
  const { t } = useTranslation()
  const query = search.q ?? ''
  const [needle, setNeedle] = useState(query)
  const [synced, setSynced] = useState(query)

  if (query !== synced) {
    setSynced(query)
    setNeedle(query)
  }

  useDebounced(
    needle,
    (next) => {
      const trimmed = next.trim()
      const current = search.q ?? ''

      if (trimmed !== current) {
        onChange({ ...search, q: trimmed === '' ? undefined : trimmed })
      }
    },
    300,
  )

  const selected: ListStatus = search.status ?? 'all'

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative min-w-0 sm:w-72">
        <Search
          className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
          strokeWidth={1.75}
        />
        <input
          type="search"
          value={needle}
          aria-label={t('common.search')}
          placeholder={placeholder}
          onChange={(event) => {
            setNeedle(event.target.value)
          }}
          className={cn(control({ size: 'md' }), 'pr-9 pl-9')}
        />
        {needle === '' ? null : (
          <button
            type="button"
            aria-label={t('list.clearSearch')}
            onClick={() => {
              setNeedle('')
            }}
            className="text-text-faint hover:text-text focus-visible:ring-accent absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-3.5" aria-hidden="true" strokeWidth={2} />
          </button>
        )}
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5">
          {listStatuses.map((status) => {
            const active = selected === status

            return (
              <Button
                key={status}
                type="button"
                tone={active ? 'quiet' : 'ghost'}
                size="sm"
                className={cn('h-8 shrink-0 px-2.5 text-xs', active && 'border-accent text-accent')}
                aria-pressed={active}
                onClick={() => {
                  onChange({
                    ...search,
                    status: status === 'all' ? undefined : status,
                  })
                }}
              >
                {t(
                  `list.status${status === 'all' ? 'All' : status === 'active' ? 'Active' : 'Archived'}` as never,
                )}
              </Button>
            )
          })}
        </div>
        <Text as="p" tone="caption" className="text-text-faint ml-auto shrink-0">
          {count}
        </Text>
      </div>
    </div>
  )
}
