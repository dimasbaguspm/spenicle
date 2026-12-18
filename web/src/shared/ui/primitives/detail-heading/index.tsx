import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'
import { Text } from '@/shared/ui/primitives/text'

import { PageActions, type PageAction } from '@/shared/ui/primitives/page-actions'

/**
 * The right side of a detail header, in one shape everywhere: on a desk the figure, one line about
 * it and the actions align to the same edge; on a phone the block becomes a full-width summary
 * separated from the title, with the figure and its action aligned left and right.
 */
export function DetailHeading({
  eyebrow,
  figure,
  figureAction,
  caption,
  summary,
  actions,
}: {
  eyebrow?: string | undefined
  figure?: ReactNode | undefined
  figureAction?: ReactNode | undefined
  caption?: string | undefined
  summary?: ReactNode | undefined
  actions: readonly PageAction[]
}) {
  return (
    <div className="border-border/70 flex w-full flex-col gap-3 border-t pt-4 sm:w-auto sm:items-end sm:gap-1.5 sm:border-0 sm:pt-0">
      {eyebrow === undefined && figure === undefined ? null : (
        <div className="flex w-full items-start justify-between gap-3 sm:w-auto sm:justify-end">
          <div className="min-w-0">
            {eyebrow === undefined ? null : (
              <Text as="p" tone="section" className="text-text-faint text-[0.625rem] sm:hidden">
                {eyebrow}
              </Text>
            )}
            {figure === undefined ? null : (
              <Text as="p" tone="figure" className="text-2xl leading-tight">
                {figure}
              </Text>
            )}
          </div>
          {figureAction === undefined ? null : <div className="shrink-0">{figureAction}</div>}
        </div>
      )}
      {summary}
      {caption === undefined ? null : (
        <Text
          as="p"
          tone="caption"
          className={cn('text-text-faint', eyebrow !== undefined && 'hidden sm:block')}
        >
          {caption}
        </Text>
      )}
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <PageActions actions={actions} />
      </div>
    </div>
  )
}
