import type { ReactNode } from 'react'

import { Clipboard } from '@/shared/ui/primitives/clipboard'
import { cn } from '@/shared/lib/cn'

type FactsProps = {
  /** `divided` rules between the pairs, which is what a definition list usually wants */
  divided?: boolean | undefined
  /** layout only: a grid of columns belongs to the screen that counts them */
  className?: string | undefined
  children: ReactNode
}

/** A definition list: what a record is, read as label over value. */
export function Facts({ divided = false, className, children }: FactsProps) {
  return <dl className={cn(divided && 'divide-border divide-y', className)}>{children}</dl>
}

type FactProps = {
  label: string
  /** a plain value; a pair that carries a link or a figure passes `children` instead */
  value?: string | undefined
  children?: ReactNode
  /** `inline` puts the label and its value on one line; `stacked` puts the value under it */
  layout?: 'stacked' | 'inline'
  /** a figure, a ref or a code: the one field that reads in the mono face */
  mono?: boolean | undefined
  /** a value too long to read whole gets the copy affordance beside it */
  copy?: boolean | undefined
  /** layout only, for a pair that spans a grid cell */
  className?: string | undefined
}

const labelTone = {
  stacked: 'text-text-faint text-[0.5625rem] tracking-[0.16em] uppercase',
  inline: 'text-text-faint text-xs',
} as const

const pairLayout = {
  stacked: 'space-y-0.5',
  inline: 'flex items-baseline justify-between gap-4',
} as const

const valueTone = {
  stacked: 'text-text text-xs sm:text-sm',
  inline: 'text-text truncate text-xs sm:text-sm',
} as const

/**
 * One labelled fact. Six screens used to spell this markup out, twice in two shapes; the
 * shape is now a prop, so a label is the same weight everywhere and a value reads in the
 * face that suits it. A value that is not a string (a link, a figure, a pair of totals)
 * arrives as children and keeps the pair's layout.
 */
export function Fact({
  label,
  value,
  children,
  layout = 'stacked',
  mono = false,
  copy = false,
  className,
}: FactProps) {
  return (
    <div className={cn(pairLayout[layout], className)}>
      <dt className={labelTone[layout]}>{label}</dt>
      <dd
        className={cn(
          valueTone[layout],
          mono && 'font-mono',
          copy && 'flex min-w-0 items-center gap-1',
        )}
      >
        {children ?? value}
        {copy && value !== undefined ? <Clipboard compact value={value} /> : null}
      </dd>
    </div>
  )
}
