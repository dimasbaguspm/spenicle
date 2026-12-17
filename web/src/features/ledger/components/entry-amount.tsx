import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import type { EntryRow } from '../model/row'

/**
 * The signed figure of one row, and the loudest thing on it. A register is read down the amount
 * column, so the number carries the weight and its currency rides as a superscript once per group
 * rather than twice per row. A minus is money out and wears the page's ink; a jade plus is money in.
 */
export function EntryAmount({ row, className }: { row: EntryRow; className?: string }) {
  return (
    <Text
      as="span"
      tone="figure"
      className={cn(
        'text-[0.9375rem] font-medium tracking-tight tabular-nums sm:text-[0.9375rem]',
        row.outgoing ? 'text-text' : 'text-success',
        className,
      )}
    >
      {row.outgoing ? '−' : '+'}
      {row.amount}
    </Text>
  )
}
