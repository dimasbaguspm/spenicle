import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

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
  value: string
  /** `inline` puts the label and its value on one line; `stacked` puts the value under it */
  layout?: 'stacked' | 'inline'
  /** a figure, a ref or a code: the one field that reads in the mono face */
  mono?: boolean | undefined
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

/**
 * One labelled fact. Six screens used to spell this markup out, twice in two shapes; the
 * shape is now a prop, so a label is the same weight everywhere and a value reads in the
 * face that suits it.
 */
export function Fact({ label, value, layout = 'stacked', mono = false, className }: FactProps) {
  return (
    <div className={cn(pairLayout[layout], className)}>
      <dt className={labelTone[layout]}>{label}</dt>
      <dd
        className={cn(
          'text-text text-xs sm:text-sm',
          layout === 'inline' && 'truncate',
          mono && 'font-mono',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
