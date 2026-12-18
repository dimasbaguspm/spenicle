import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

/** Where a tile opens: the queue, or one category by ref — the route decides which params it needs. */
type TileTarget =
  | { to: '/manage/captures' }
  | { to: '/manage/categories/$ref'; params: { ref: string } }

/**
 * One thing waiting for a person, as a plate that is one link: the count, what it counts, and the
 * arrow that says it can be opened.
 */
export function CounterTile({
  caption,
  figure,
  note,
  target,
}: {
  caption: string
  figure: string
  note: ReactNode
  target: TileTarget
}) {
  return (
    <Panel pad="none" className="min-w-0 p-4 sm:p-6">
      <Link {...target} className="group flex items-baseline justify-between gap-4">
        <span className="space-y-1">
          <Text as="p" tone="section">
            {caption}
          </Text>
          <Text as="p" tone="figure" className="text-xl leading-snug break-words sm:text-2xl">
            {figure}
          </Text>
          <Text as="p" tone="muted">
            {note}
          </Text>
        </span>
        <ArrowRight
          className="text-text-faint group-hover:text-accent size-4 shrink-0"
          aria-hidden="true"
        />
      </Link>
    </Panel>
  )
}
