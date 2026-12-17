import { Portal } from '@ark-ui/react/portal'
import { Select as ArkSelect, createListCollection } from '@ark-ui/react/select'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { control } from '@/shared/ui/primitives/control'
import { useSheetDepth } from '@/shared/ui/primitives/sheet-layer'
import { useDesktop } from '@/shared/ui/primitives/breakpoint'
import { cn } from '@/shared/lib/cn'

export type SelectInputOption = {
  label: string
  value: string
  /** a small visual before the label, such as an account or payee tile */
  leading?: ReactNode
}

type SelectInputProps = {
  value: string
  options: SelectInputOption[]
  placeholder?: string | undefined
  /** what is being chosen; a sheet has no room to say it beside the control, so it says it on top */
  title?: string | undefined
  onChange: (value: string) => void
  /** injected by Ui Field; a screen never passes these by hand */
  id?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-invalid'?: boolean | undefined
  /** a control whose meaning is obvious on screen still needs a name for a screen reader */
  'aria-label'?: string | undefined
}

/** The list is worth a search box once scrolling it to find a row stops being one flick. */
const searchableFrom = 7

/**
 * Ark owns the hard part — listbox semantics, typeahead, roving focus, aria — and we own every
 * pixel. This file is the only place in the app allowed to import it.
 *
 * Two presentations, and which one is chosen is not a preference: on a phone a list is a sheet from
 * the bottom, because the anchored popup is a 256 px slot floating over a form and the thumb has to
 * find it. On a desk, and inside a sheet that is already open (the filter sheet holds five of these),
 * it stays the anchored list — a sheet inside a sheet would be a second focus trap, a second scroll
 * lock and an Escape key that closes the wrong layer. So the drawer publishes its depth and this
 * control reads it; no call site decides.
 *
 * The trigger is the same plate as every input, so a form reads as one surface; the menu is the
 * raised version of that plate, with the selected row marked twice — once by brass text and once by
 * a check, because colour alone is not a state.
 */
export function SelectInput({
  value,
  options,
  placeholder = 'choose',
  title,
  onChange,
  id,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  'aria-label': label,
}: SelectInputProps) {
  const { t } = useTranslation()
  const desktop = useDesktop()
  const depth = useSheetDepth()
  const [open, setOpen] = useState(false)
  const [needle, setNeedle] = useState('')
  const list = useRef<HTMLDivElement | null>(null)
  const sheet = !desktop && depth === 0

  const matched = useMemo(() => {
    const wanted = needle.trim().toLowerCase()

    return wanted === ''
      ? options
      : options.filter((option) => option.label.toLowerCase().includes(wanted))
  }, [options, needle])
  const collection = useMemo(
    () => createListCollection<SelectInputOption>({ items: matched }),
    [matched],
  )
  const selected = useMemo(() => (value === '' ? [] : [value]), [value])
  const searchable = options.length >= searchableFrom

  const shut = () => {
    setOpen(false)
    setNeedle('')
  }

  // a sheet opens where the answer already is, not at the top of a list of hundreds
  useEffect(() => {
    if (!open) {
      return
    }

    const frame = requestAnimationFrame(() => {
      list.current?.querySelector('[data-state="checked"]')?.scrollIntoView?.({ block: 'center' })
    })

    return () => {
      cancelAnimationFrame(frame)
    }
  }, [open])

  return (
    <ArkSelect.Root
      collection={collection}
      value={selected}
      onValueChange={(details) => {
        onChange(details.value[0] ?? '')
      }}
      positioning={{ sameWidth: true }}
      {...(sheet
        ? {
            open,
            onOpenChange: (details: { open: boolean }) => {
              if (details.open) {
                setOpen(true)

                return
              }

              shut()
            },
          }
        : {})}
    >
      <ArkSelect.Control>
        <ArkSelect.Trigger
          {...(id === undefined ? {} : { id })}
          {...(describedBy === undefined ? {} : { 'aria-describedby': describedBy })}
          {...(invalid === undefined ? {} : { 'aria-invalid': invalid })}
          {...(label === undefined ? {} : { 'aria-label': label })}
          className={cn(
            control({ size: 'md' }),
            'flex items-center justify-between gap-2 text-left',
            'data-[state=open]:border-ui-control-border-focus',
            invalid === true &&
              'border-ui-control-border-invalid focus:border-ui-control-border-invalid focus:ring-ui-control-ring-invalid',
          )}
        >
          <ArkSelect.Context>
            {(api) => (
              <span className="flex min-w-0 flex-1 items-center gap-2">
                {(api.selectedItems[0] as SelectInputOption | undefined)?.leading}
                <ArkSelect.ValueText placeholder={placeholder} className="truncate" />
              </span>
            )}
          </ArkSelect.Context>
          <ArkSelect.Indicator className="text-text-muted shrink-0">
            <ChevronDown className="size-4" aria-hidden="true" strokeWidth={1.75} />
          </ArkSelect.Indicator>
        </ArkSelect.Trigger>
      </ArkSelect.Control>

      {/* Ark keeps a closed positioner in the tree; a sheet that ate every tap would be worse than none */}
      {sheet && open ? (
        <Portal>
          {/* Ark floats this element; a sheet is not floated, so its own placement is overridden here */}
          <ArkSelect.Positioner
            style={{
              position: 'fixed',
              left: 0,
              top: 0,
              right: 0,
              bottom: 0,
              width: '100%',
              height: '100%',
              maxWidth: 'none',
              transform: 'none',
            }}
            className="z-[60] flex items-end"
          >
            <div
              className="ui-backdrop bg-ui-select-backdrop absolute inset-0"
              aria-hidden="true"
            />
            <ArkSelect.Content className="bg-ui-select-surface border-ui-select-border sheet-in relative flex max-h-[80dvh] w-full flex-col rounded-t-xl border-t shadow-ui-select-sheet">
              <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-1">
                <span className="font-display text-text truncate text-xl font-semibold">
                  {title ?? placeholder}
                </span>
                <Button
                  tone="ghost"
                  size="sm"
                  aria-label={t('common.close')}
                  onClick={() => {
                    shut()
                  }}
                >
                  <X className="size-4" aria-hidden="true" strokeWidth={1.75} />
                </Button>
              </div>

              {searchable ? (
                <div className="relative flex items-center px-4 pb-2">
                  <Search
                    className="text-text-faint pointer-events-none absolute left-7 size-4"
                    aria-hidden="true"
                    strokeWidth={1.75}
                  />
                  <input
                    type="search"
                    value={needle}
                    placeholder={t('common.search')}
                    aria-label={t('common.search')}
                    onChange={(event) => {
                      setNeedle(event.target.value)
                    }}
                    // the listbox below reads keys as typeahead; this field reads them as text
                    onKeyDown={(event) => {
                      event.stopPropagation()
                    }}
                    className="border-ui-control-border text-ui-control-fg placeholder:text-ui-control-placeholder focus:border-ui-control-border-focus h-11 w-full rounded-md border bg-ui-control-bg pr-3 pl-9 text-base outline-none"
                  />
                </div>
              ) : null}

              <div
                ref={list}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
              >
                {matched.length === 0 ? (
                  <p className="text-text-muted px-3 py-6 text-center text-sm">
                    {t('common.nothingFound')}
                  </p>
                ) : null}

                {matched.map((item) => (
                  <ArkSelect.Item
                    key={item.value}
                    item={item}
                    className="text-ui-select-item-fg data-highlighted:bg-ui-select-item-highlight-bg flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded px-3 text-base"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2.5">
                      {item.leading}
                      <ArkSelect.ItemText className="truncate">{item.label}</ArkSelect.ItemText>
                    </span>
                    <ArkSelect.ItemIndicator className="text-ui-select-item-selected-fg shrink-0">
                      <Check className="size-4" aria-hidden="true" strokeWidth={2.25} />
                    </ArkSelect.ItemIndicator>
                  </ArkSelect.Item>
                ))}
              </div>
            </ArkSelect.Content>
          </ArkSelect.Positioner>
        </Portal>
      ) : (
        <ArkSelect.Positioner>
          <ArkSelect.Content className="ui-popup-panel border-ui-select-border bg-ui-select-surface z-30 mt-1.5 max-h-64 overflow-auto rounded-md border p-1 text-sm shadow-ui-select">
            {collection.items.map((item) => (
              <ArkSelect.Item
                key={item.value}
                item={item}
                className="text-ui-select-item-fg data-highlighted:bg-ui-select-item-highlight-bg data-highlighted:text-text group flex cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-2"
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  {item.leading}
                  <ArkSelect.ItemText className="truncate">{item.label}</ArkSelect.ItemText>
                </span>
                <ArkSelect.ItemIndicator className="text-ui-select-item-selected-fg">
                  <Check className="size-3.5" aria-hidden="true" strokeWidth={2.25} />
                </ArkSelect.ItemIndicator>
              </ArkSelect.Item>
            ))}
          </ArkSelect.Content>
        </ArkSelect.Positioner>
      )}
    </ArkSelect.Root>
  )
}
