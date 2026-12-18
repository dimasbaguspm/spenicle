import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

/** One part of a whole, named by its key so two bands cannot be confused. */
export type RatioSegment = {
  key: string
  label: string
  /** how much of the band this part takes, between 0 and 1 */
  fraction: number
  tone: 'out' | 'in' | 'neutral'
}

const tones = {
  out: 'bg-primary/80',
  in: 'bg-success/80',
  neutral: 'bg-border-strong',
} as const

/**
 * A whole, split in two, as one band. The dashboard uses it for a month's money out against its
 * money in: a proportion is read faster as a length than as two numbers, and the legend keeps the
 * exact figures for the person who wants them. Every part is a `title`, so a hover answers what a
 * shard is without a tooltip library.
 */
export function RatioBand({
  segments,
  ariaLabel,
  className,
  showLegend = true,
}: {
  segments: readonly RatioSegment[]
  ariaLabel: string
  className?: string | undefined
  showLegend?: boolean | undefined
}) {
  const total = segments.reduce((sum, segment) => sum + segment.fraction, 0)

  return (
    <div className={cn('space-y-2.5', className)}>
      {/* a figure drawn as a length, so it is announced as one thing and not as nine spans */}
      <figure
        aria-label={ariaLabel}
        className="bg-surface-raised m-0 flex h-2 w-full gap-px overflow-hidden rounded-full"
      >
        {total === 0
          ? null
          : segments.map((segment) => (
              <span
                key={segment.key}
                title={segment.label}
                className={cn(
                  'h-full transition-[width] duration-300 ease-out',
                  tones[segment.tone],
                )}
                style={{ width: `${String((segment.fraction / total) * 100)}%` }}
              />
            ))}
      </figure>

      {showLegend ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {segments.map((segment) => (
            <Text
              as="span"
              key={segment.key}
              tone="caption"
              className="text-text-muted flex items-center gap-1.5"
            >
              <span
                aria-hidden="true"
                className={cn('size-1.5 rounded-full', tones[segment.tone])}
              />
              {segment.label}
            </Text>
          ))}
        </div>
      ) : null}
    </div>
  )
}
