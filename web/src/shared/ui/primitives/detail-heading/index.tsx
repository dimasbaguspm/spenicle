import type { ReactNode } from 'react'

import { Text } from '@/shared/ui/primitives/text'

import { PageActions, type PageAction } from '@/shared/ui/primitives/page-actions'

/**
 * The right side of a detail header, in one shape everywhere: the figure, one line about it, and the
 * actions under both, aligned to the same edge. A page passes a figure when it has one, so a screen
 * without a number still puts its actions where the others do.
 */
export function DetailHeading({
  figure,
  caption,
  actions,
}: {
  figure?: ReactNode | undefined
  caption?: string | undefined
  actions: readonly PageAction[]
}) {
  return (
    <div className="flex w-full flex-col items-start gap-1.5 sm:w-auto sm:items-end">
      {figure === undefined ? null : (
        <Text as="p" tone="figure" className="text-2xl">
          {figure}
        </Text>
      )}
      {caption === undefined ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          {caption}
        </Text>
      )}
      <div className="pt-0.5">
        <PageActions actions={actions} />
      </div>
    </div>
  )
}
