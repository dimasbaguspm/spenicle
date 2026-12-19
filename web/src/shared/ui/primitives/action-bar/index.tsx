import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'

/**
 * The row a form commits from: a static row at the end of the form on every screen. It carries no
 * fill, border or stickiness of its own, so a phone scrolls the actions with the fields instead of
 * covering the last row with a second surface.
 */
export function ActionBar({
  children,
  hint,
  className,
}: {
  children: ReactNode
  /** one quiet word to the left of the actions: which step, how many are left */
  hint?: ReactNode | undefined
  className?: string | undefined
}) {
  return (
    <div className={cn('flex items-center gap-3 pt-3', className)}>
      {hint === undefined ? null : <div className="min-w-0 flex-1">{hint}</div>}
      {children}
    </div>
  )
}
