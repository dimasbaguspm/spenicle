import type { ReactNode } from 'react'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

/** The five marks an empty screen may wear, named by what is missing rather than by shape. */
export type EmptyGlyph = 'ledger' | 'receipt' | 'import' | 'export' | 'search'

type EmptyStateProps = {
  glyph: ReactNode
  title: string
  /** one sentence: what this screen would hold if it held anything */
  children: ReactNode
  /** the way out, when there is one */
  action?: ReactNode | undefined
  className?: string | undefined
}

/**
 * What a screen says when it has nothing to show. It is the only plate a new instance sees, so it
 * keeps the product's voice — a title, one sentence, one way onward — and the glyph carries the
 * warmth that a grey paragraph cannot.
 */
export function EmptyState({ glyph, title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-start gap-4 px-5 py-10 sm:px-6 sm:py-14', className)}>
      <div className="ui-empty-glyph text-accent/70 h-14 w-14 shrink-0 sm:h-16 sm:w-16">
        {glyph}
      </div>
      <div className="max-w-prose space-y-2">
        <Text as="h2" tone="title" className="text-xl sm:text-2xl">
          {title}
        </Text>
        <Text as="p" tone="muted" className="leading-relaxed">
          {children}
        </Text>
      </div>
      {action === undefined ? null : (
        <div className="flex flex-wrap items-center gap-2">{action}</div>
      )}
    </div>
  )
}

export {
  ExportGlyph,
  ImportGlyph,
  LedgerGlyph,
  MailGlyph,
  ReceiptGlyph,
  SearchGlyph,
} from './glyphs'
