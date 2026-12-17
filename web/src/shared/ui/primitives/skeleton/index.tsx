import { cn } from '@/shared/lib/cn'

/** One line of a value that has not arrived yet. Silent to a reader who cannot see it. */
export function Skeleton({ className }: { className?: string | undefined }) {
  return (
    <div
      aria-hidden="true"
      className={cn('bg-surface-raised/60 animate-pulse rounded', className)}
    />
  )
}

/**
 * A list that is still loading, drawn at the rhythm the list itself will have: one line for the
 * name, a narrow one for the figure on the right, as many rows as fit without pushing the screen
 * around when the answer lands.
 */
export function SkeletonRows({ rows = 4 }: { rows?: number | undefined }) {
  return (
    <div aria-hidden="true" className="divide-border divide-y">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-5 py-4 sm:px-6">
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="ml-auto h-3 w-16" />
        </div>
      ))}
    </div>
  )
}

/** A record that is still loading: the label the screen will put beside each value. */
export function SkeletonFacts({ rows = 4 }: { rows?: number | undefined }) {
  return (
    <div aria-hidden="true" className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-2/5" />
        </div>
      ))}
    </div>
  )
}
