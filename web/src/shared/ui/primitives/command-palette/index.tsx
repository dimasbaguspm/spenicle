import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, X } from 'lucide-react'

import { Dialog } from '@/shared/ui/primitives/dialog'
import { TextInput } from '@/shared/ui/primitives/text-input'

import { rankPaletteItems, type PaletteItem } from './model'
import { PaletteResults, type PaletteSection } from './results'

export type { PaletteItem } from './model'

const maxResults = 60
const comboboxRole = 'combobox'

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
  const id = useId().replace(/:/g, '')
  const listboxId = `${id}-listbox`
  const [needle, setNeedle] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const { sections, matches } = useMemo<{
    sections: PaletteSection[]
    matches: PaletteItem[]
  }>(() => {
    const ranked = rankPaletteItems(items, needle).slice(0, maxResults)
    const grouped = new Map<string, PaletteItem[]>()

    for (const item of ranked) {
      grouped.set(item.group, [...(grouped.get(item.group) ?? []), item])
    }

    const entries = [...grouped.entries()]
    const built = entries.map(([group, held], sectionIndex) => {
      const offset = entries
        .slice(0, sectionIndex)
        .reduce((sum, [, previous]) => sum + previous.length, 0)

      return {
        group,
        rows: held.map((item, rowIndex) => ({ item, index: offset + rowIndex })),
      }
    })

    return {
      sections: built,
      matches: entries.flatMap(([, held]) => held),
    }
  }, [items, needle])

  const activeIndex = matches.length === 0 ? 0 : Math.min(active, matches.length - 1)

  useEffect(() => {
    if (!open) {
      return
    }

    const frame = requestAnimationFrame(() => {
      input.current?.focus()
    })

    return () => {
      cancelAnimationFrame(frame)
    }
  }, [open])

  useEffect(() => {
    if (matches.length === 0) {
      return
    }

    const row = document.getElementById(`${id}-option-${activeIndex}`)
    row?.scrollIntoView?.({ block: 'nearest' })
  }, [activeIndex, id, matches.length])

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

  const move = (next: number) => {
    if (matches.length === 0) {
      return
    }

    setActive(Math.min(Math.max(next, 0), matches.length - 1))
  }

  const clear = () => {
    setNeedle('')
    setActive(0)
    input.current?.focus()
  }

  return (
    <Dialog
      variant="palette"
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={t('palette.jumpTitle')}
      description={t('palette.jumpDescription')}
    >
      <div className="border-border/70 flex items-center gap-2 border-b px-3">
        <Search className="text-text-faint size-4 shrink-0" aria-hidden="true" strokeWidth={1.75} />
        <TextInput
          ref={input}
          value={needle}
          placeholder={placeholder ?? t('palette.jumpPlaceholder')}
          autoComplete="off"
          role={comboboxRole}
          aria-label={t('palette.searchEverything')}
          aria-expanded
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={matches.length === 0 ? undefined : `${id}-option-${activeIndex}`}
          className="h-12 min-w-0 flex-1 border-0 bg-transparent px-1 hover:border-transparent focus:bg-transparent focus:ring-0"
          onChange={(event) => {
            setNeedle(event.target.value)
            setActive(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              move(activeIndex + 1)
            }

            if (event.key === 'ArrowUp') {
              event.preventDefault()
              move(activeIndex - 1)
            }

            if (event.key === 'Home') {
              event.preventDefault()
              move(0)
            }

            if (event.key === 'End') {
              event.preventDefault()
              move(matches.length - 1)
            }

            if (event.key === 'PageDown') {
              event.preventDefault()
              move(activeIndex + 5)
            }

            if (event.key === 'PageUp') {
              event.preventDefault()
              move(activeIndex - 5)
            }

            if (event.key === 'Enter') {
              event.preventDefault()
              pick(matches[activeIndex])
            }
          }}
        />
        {needle === '' ? null : (
          <button
            type="button"
            aria-label={t('list.clearSearch')}
            onMouseDown={(event) => {
              event.preventDefault()
            }}
            onClick={clear}
            className="text-text-faint hover:text-text focus-visible:ring-accent shrink-0 rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-4" aria-hidden="true" strokeWidth={1.75} />
          </button>
        )}
      </div>

      <PaletteResults
        id={id}
        sections={sections}
        count={matches.length}
        active={activeIndex}
        needle={needle}
        onActive={setActive}
        onPick={pick}
      />

      <div className="border-border/70 text-text-faint flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-2 text-[0.6875rem]">
        <span className="flex items-center gap-1.5">
          <kbd className="border-border rounded border px-1 py-0.5 font-mono text-[0.625rem] leading-none">
            ↑↓
          </kbd>
          {t('palette.hintNavigate')}
        </span>
        <span className="flex items-center gap-1.5">
          <kbd className="border-border rounded border px-1 py-0.5 font-mono text-[0.625rem] leading-none">
            ↵
          </kbd>
          {t('palette.hintOpen')}
        </span>
        <span className="flex items-center gap-1.5">
          <kbd className="border-border rounded border px-1 py-0.5 font-mono text-[0.625rem] leading-none">
            esc
          </kbd>
          {t('palette.hintClose')}
        </span>
      </div>
    </Dialog>
  )
}
