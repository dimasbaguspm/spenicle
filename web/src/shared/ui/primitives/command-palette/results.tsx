import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import { matchRange, type PaletteItem } from './model'

const listboxRole = 'listbox'
const groupRole = 'group'
const optionRole = 'option'

export type PaletteSection = {
  group: string
  rows: { item: PaletteItem; index: number }[]
}

function Highlight({ label, needle }: { label: string; needle: string }) {
  const range = matchRange(label, needle)

  if (range === undefined) {
    return <>{label}</>
  }

  return (
    <>
      {label.slice(0, range.start)}
      <mark className="bg-accent/25 text-text rounded-xs px-0.5">
        {label.slice(range.start, range.end)}
      </mark>
      {label.slice(range.end)}
    </>
  )
}

export function PaletteResults({
  id,
  sections,
  count,
  active,
  needle,
  onActive,
  onPick,
}: {
  id: string
  sections: readonly PaletteSection[]
  count: number
  active: number
  needle: string
  onActive: (index: number) => void
  onPick: (item: PaletteItem) => void
}) {
  const { t } = useTranslation()

  if (count === 0) {
    return (
      <div className="px-4 py-10">
        <Text as="p" tone="muted" className="text-center text-sm">
          {t('credential.nothingNamed')}
        </Text>
      </div>
    )
  }

  return (
    <div
      id={`${id}-listbox`}
      role={listboxRole}
      aria-label={t('palette.searchEverything')}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
    >
      {sections.map((section, sectionIndex) => {
        const headingId = `${id}-group-${sectionIndex}`

        return (
          <div
            key={section.group}
            role={groupRole}
            aria-labelledby={headingId}
            className="mb-1 last:mb-0"
          >
            <p
              id={headingId}
              className="text-text-faint px-2.5 pt-2 pb-1 text-[0.625rem] font-medium tracking-[0.14em] uppercase"
            >
              {section.group}
            </p>
            {section.rows.map(({ item, index }) => {
              const selected = index === active

              return (
                <button
                  key={item.key}
                  id={`${id}-option-${index}`}
                  type="button"
                  role={optionRole}
                  aria-selected={selected}
                  tabIndex={-1}
                  onMouseEnter={() => {
                    onActive(index)
                  }}
                  onClick={() => {
                    onPick(item)
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                    selected ? 'bg-surface-raised text-text' : 'text-text-muted hover:text-text',
                  )}
                >
                  {item.icon === undefined ? null : (
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-md',
                        selected
                          ? 'bg-accent/20 text-accent'
                          : 'bg-surface-raised/70 text-text-faint',
                      )}
                    >
                      {item.icon}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    <Highlight label={item.label} needle={needle} />
                  </span>
                  <span className="text-text-faint max-w-[45%] shrink-0 truncate text-xs">
                    {item.hint ?? item.group}
                  </span>
                </button>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
