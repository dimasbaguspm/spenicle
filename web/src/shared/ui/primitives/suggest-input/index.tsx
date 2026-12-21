import { Portal } from '@ark-ui/react/portal'
import { Combobox, createListCollection } from '@ark-ui/react/combobox'
import { History } from 'lucide-react'
import { useMemo } from 'react'

import { control } from '@/shared/ui/primitives/control'
import { cn } from '@/shared/lib/cn'

export type SuggestOption = {
  value: string
  label: string
  /** short trailing text, such as how often the option was used */
  detail?: string | undefined
}

export type SuggestInputLabels = {
  /** the trigger button's accessible name */
  trigger: string
  /** shown in the list when no option matches */
  empty: string
  /** shown in the list while options are on their way */
  loading: string
  /** announced to a screen reader once the results settle */
  results: (count: number) => string
}

type SuggestInputProps = {
  value: string
  options: readonly SuggestOption[]
  labels: SuggestInputLabels
  onChange: (value: string) => void
  onBlur?: (() => void) | undefined
  placeholder?: string | undefined
  name?: string | undefined
  loading?: boolean | undefined
  disabled?: boolean | undefined
}

const emptySelection: string[] = []

/**
 * A text field with a memory: what is typed is always kept as typed, and the past answers that
 * match are offered underneath for a click or the arrow keys. Ark owns the combobox semantics,
 * the free-text behaviour and the keyboard loop; the surface is the same plate as every input.
 */
export function SuggestInput({
  value,
  options,
  labels,
  onChange,
  onBlur,
  placeholder,
  name,
  loading = false,
  disabled = false,
}: SuggestInputProps) {
  const collection = useMemo(
    () => createListCollection<SuggestOption>({ items: [...options] }),
    [options],
  )

  return (
    <Combobox.Root
      collection={collection}
      value={emptySelection}
      inputValue={value}
      onInputValueChange={(details) => {
        onChange(details.inputValue)
      }}
      onSelect={(details) => {
        onChange(details.itemValue)
      }}
      openOnClick
      openOnChange
      allowCustomValue
      inputBehavior="none"
      loading={loading}
      disabled={disabled}
      positioning={{ sameWidth: true, gutter: 6 }}
      translations={{
        triggerLabel: labels.trigger,
        noResults: labels.empty,
        loading: labels.loading,
        resultsCount: labels.results,
      }}
    >
      <Combobox.Control className="relative">
        <Combobox.Input
          name={name}
          placeholder={placeholder}
          autoComplete="off"
          onBlur={onBlur}
          className={cn(control({ size: 'md' }), 'pr-10')}
        />
        <Combobox.Trigger
          focusable
          className="text-text-faint hover:text-text focus-visible:ring-accent absolute top-1/2 right-1 flex size-8 -translate-y-1/2 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <History className="size-4" aria-hidden="true" strokeWidth={1.75} />
        </Combobox.Trigger>
      </Combobox.Control>

      <Portal>
        <Combobox.Positioner className="z-[60]">
          <Combobox.Content className="ui-popup-panel border-ui-select-border bg-ui-select-surface max-h-64 overflow-auto rounded-md border p-1 text-sm shadow-ui-select">
            <Combobox.Empty className="text-text-muted px-3 py-3 text-sm">
              {loading ? labels.loading : labels.empty}
            </Combobox.Empty>
            {collection.items.map((item) => (
              <Combobox.Item
                key={item.value}
                item={item}
                className="text-ui-select-item-fg data-highlighted:bg-ui-select-item-highlight-bg data-highlighted:text-text flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-2 text-sm"
              >
                <Combobox.ItemText className="min-w-0 flex-1 truncate">
                  {item.label}
                </Combobox.ItemText>
                {item.detail === undefined || item.detail === '' ? null : (
                  <span className="text-text-faint shrink-0 text-xs">{item.detail}</span>
                )}
              </Combobox.Item>
            ))}
          </Combobox.Content>
        </Combobox.Positioner>
      </Portal>
    </Combobox.Root>
  )
}
