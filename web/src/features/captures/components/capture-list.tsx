import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useDesktop } from '@/shared/ui/primitives/breakpoint'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'

import type { CaptureSearch } from '../model/filters'
import { CaptureKindIcon } from './kind-icon'
import type { CaptureRow } from '../model/row'
import { CaptureStatusChip } from './status-chip'

/**
 * The queue as compact capture cards: what arrived, what it was worth, and what it is waiting for.
 * A row is one link, so the whole card is the target; the reader stays beside it on a desk.
 */
export function CaptureList({
  rows,
  selectedRef,
  search,
}: {
  rows: readonly CaptureRow[]
  selectedRef?: string | undefined
  search: CaptureSearch
}) {
  const { t } = useTranslation()
  const desktop = useDesktop()

  return (
    <List variant="divided">
      {rows.map((row) => {
        const selected = row.ref === selectedRef

        return (
          <ListItem key={row.ref}>
            <Link
              {...deeplink.capture(row.ref)}
              search={search}
              resetScroll={!desktop}
              aria-current={selected ? 'page' : undefined}
              className={cn(
                'focus-visible:ring-accent/40 block border-l-2 px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
                selected
                  ? 'border-accent bg-accent/10'
                  : 'hover:bg-surface-raised/60 border-transparent',
              )}
            >
              <div className="flex gap-3">
                <CaptureKindIcon kind={row.kindKey} />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-text truncate text-sm font-medium">{row.title}</p>
                    {row.figure === '' ? null : (
                      <span className="text-text shrink-0 font-mono text-xs whitespace-nowrap">
                        {row.figure}
                      </span>
                    )}
                  </div>

                  {row.preview === '' ? null : (
                    <Text as="p" tone="caption" className="text-text-muted line-clamp-2">
                      {row.preview}
                    </Text>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <CaptureStatusChip label={row.status.label} tone={row.status.tone} />
                    <span className="text-text-faint truncate text-[0.625rem] tracking-[0.08em] uppercase">
                      {row.kindLabel} · {row.when}
                    </span>
                  </div>

                  {row.readBy === '' ? null : (
                    <Text as="p" tone="caption" className="text-text-faint">
                      {t('capture.row.readBy', { rail: row.readBy })}
                    </Text>
                  )}
                </div>
              </div>
            </Link>
          </ListItem>
        )
      })}
    </List>
  )
}
