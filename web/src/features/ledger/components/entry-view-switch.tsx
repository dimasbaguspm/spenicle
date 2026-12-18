import { LayoutGrid, List, Rows3 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/shared/lib/cn'
import type { LedgerView } from '../model/view'

const options = [
  { value: 'register', Icon: Rows3, key: 'entry.views.register' },
  { value: 'compact', Icon: List, key: 'entry.views.compact' },
  { value: 'cards', Icon: LayoutGrid, key: 'entry.views.cards' },
] as const

export function EntryViewSwitch({
  value,
  onChange,
}: {
  value: LedgerView
  onChange: (next: LedgerView) => void
}) {
  const { t } = useTranslation()

  return (
    <fieldset
      aria-label={t('entry.views.label')}
      className="border-border bg-surface-sunken/70 m-0 inline-flex min-w-0 shrink-0 items-center gap-0.5 rounded-lg border p-0.5"
    >
      {options.map(({ value: option, Icon, key }) => {
        const active = option === value
        const label = t(key)

        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            aria-label={label}
            title={label}
            onClick={() => {
              onChange(option)
            }}
            className={cn(
              'focus-visible:ring-accent flex size-7 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none',
              active ? 'bg-primary-soft text-accent' : 'text-text-faint hover:text-text',
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          </button>
        )
      })}
    </fieldset>
  )
}
