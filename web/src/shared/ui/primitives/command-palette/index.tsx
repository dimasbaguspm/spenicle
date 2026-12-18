import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/shared/ui/primitives/dialog'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { cn } from '@/shared/lib/cn'

/** One thing a person can jump to, as the list shows it. */
export type PaletteItem = {
  /** what the caller gets back when this row is taken: a promise, never a rendered path */
  key: string
  label: string
  /** the quiet tail: an account's kind, a payee's default category, a screen's section */
  hint?: string | undefined
  /** the heading this row sits under */
  group: string
}

/**
 * The jump list. Open, type three letters, press Enter: the palette never decides what a row
 * *is* — the caller names every key and answers what taking one means — so the same control
 * serves accounts, payees, entries and screens without knowing any of them.
 */
export function CommandPalette({
  trigger,
  items,
  open,
  onOpenChange,
  onPick,
  placeholder,
}: {
  trigger: React.ReactNode
  items: readonly PaletteItem[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (key: string) => void
  placeholder?: string | undefined
}) {
  const { t } = useTranslation()
  const [needle, setNeedle] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLUListElement>(null)

  const matches = useMemo(() => {
    const query = needle.trim().toLowerCase()
    const found =
      query === '' ? items : items.filter((item) => item.label.toLowerCase().includes(query))
    // a palette shows a jump list, not a search result: eight is what fits above the fold on a phone
    return found.slice(0, 8)
  }, [items, needle])

  useEffect(() => {
    const row = list.current?.children[active]

    if (row instanceof HTMLElement) {
      row.scrollIntoView({ block: 'nearest' })
    }
  }, [active])

  /** a closed palette forgets: the next open starts at the first row with nothing typed */
  const setOpen = (next: boolean) => {
    if (!next) {
      setNeedle('')
      setActive(0)
    }

    onOpenChange(next)
  }

  const pick = (item: PaletteItem | undefined) => {
    if (item === undefined) {
      return
    }

    onPick(item.key)
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={t('palette.jumpTitle')}
      description={t('palette.jumpDescription')}
    >
      <TextInput
        value={needle}
        placeholder={placeholder ?? t('palette.jumpPlaceholder')}
        autoComplete="off"
        aria-label={t('palette.searchEverything')}
        onChange={(event) => {
          setNeedle(event.target.value)
          setActive(0)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((current) => Math.min(current + 1, matches.length - 1))
          }

          if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((current) => Math.max(current - 1, 0))
          }

          if (event.key === 'Enter') {
            event.preventDefault()
            pick(matches[active])
          }
        }}
      />

      {matches.length === 0 ? (
        <Text as="p" tone="muted" className="py-4">
          {t('credential.nothingNamed')}
        </Text>
      ) : (
        <ul ref={list} className="max-h-[min(60vh,22rem)] space-y-0.5 overflow-y-auto">
          {matches.map((item, index) => (
            <li key={item.key}>
              <button
                type="button"
                onMouseEnter={() => {
                  setActive(index)
                }}
                onClick={() => {
                  pick(item)
                }}
                className={cn(
                  'flex w-full items-baseline justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                  index === active ? 'bg-surface text-text' : 'text-text-muted',
                )}
              >
                <span className="min-w-0 truncate">{item.label}</span>
                <span className="text-text-faint shrink-0 truncate text-xs">
                  {item.hint ?? item.group}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
