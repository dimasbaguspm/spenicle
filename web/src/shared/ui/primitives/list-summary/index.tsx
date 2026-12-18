import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

export type ListSummaryItem = {
  key: string
  label: string
  value: ReactNode
  hint?: string | undefined
}

/** A short glance above a management list: two or three facts, never a dashboard. */
export function ListSummary({
  items,
  compact = false,
}: {
  items: readonly ListSummaryItem[]
  /** three short counts fit one row on a phone; long money figures stay two-up */
  compact?: boolean | undefined
}) {
  const spanLast = !compact && items.length % 2 === 1

  return (
    <div
      className={cn('grid gap-2 sm:grid-cols-3 sm:gap-3', compact ? 'grid-cols-3' : 'grid-cols-2')}
    >
      {items.map((item, index) => (
        <Panel
          key={item.key}
          as="div"
          className={cn(
            'flex min-w-0 flex-col gap-1 px-4 py-3',
            spanLast && index === items.length - 1 && 'col-span-2 sm:col-span-1',
          )}
        >
          <Text as="p" tone="section" className="text-text-faint text-[0.625rem]">
            {item.label}
          </Text>
          <Text as="p" tone="figure" className="truncate text-lg leading-tight sm:text-xl">
            {item.value}
          </Text>
          {item.hint === undefined ? null : (
            <Text as="p" tone="caption" className="text-text-faint">
              {item.hint}
            </Text>
          )}
        </Panel>
      ))}
    </div>
  )
}
