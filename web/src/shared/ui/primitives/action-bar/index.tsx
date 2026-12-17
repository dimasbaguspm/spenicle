import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'

/**
 * The row a form commits from. Below `lg` it sticks to the bottom of the scrollport — a thumb
 * reaches it without scrolling past the fields, and the bar takes the form's own width so a long
 * step can never hide its own Continue. From `lg` up it is the ordinary row it always was, because
 * a mouse has the whole page in view.
 *
 * The background is opaque and the bar carries a hairline: content scrolls *under* it, so anything
 * showing through would read as a second, moving border.
 */
export function ActionBar({
  children,
  hint,
  bleed = false,
  className,
}: {
  children: ReactNode
  /** one quiet word to the left of the actions: which step, how many are left */
  hint?: ReactNode | undefined
  /**
   * A bar that is the page's own last row rather than a panel's. Stuck to the bottom of a phone it
   * has to reach both edges of the window, or the hairline and the opaque fill stop short of the
   * frame and read as a card. It undoes the shell's gutter and re-applies it as its own padding, so
   * the actions stay on the same measure as the fields above them; the shells publish that gutter
   * as `--gutter`. A bar inside a `Panel` leaves it off: there the panel is the frame.
   */
  bleed?: boolean | undefined
  className?: string | undefined
}) {
  return (
    <div
      className={cn(
        // the thumb bar owns the bottom of a phone screen, so the row parks above it: the shell
        // states that height once, and a screen without a nav leaves the variable at zero
        'border-border bg-surface/97 sticky bottom-[var(--bottom-bar,0px)] z-10 flex items-center gap-3 border-t pt-3 pb-3 backdrop-blur-sm',
        'lg:static lg:z-auto lg:bg-transparent lg:pb-0 lg:backdrop-blur-none',
        // the viewport ends where the shell's padding ends, so only below `lg` is there a gutter to undo
        bleed
          ? 'mx-[calc(var(--gutter,0px)*-1)] px-[var(--gutter,0px)] lg:mx-0 lg:px-0'
          : undefined,
        className,
      )}
    >
      {hint === undefined ? null : <div className="min-w-0 flex-1">{hint}</div>}
      {children}
    </div>
  )
}
