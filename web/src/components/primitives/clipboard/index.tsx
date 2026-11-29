import { Clipboard as ArkClipboard } from '@ark-ui/react/clipboard'
import { ClipboardCheck, Copy } from 'lucide-react'

import { Text } from '@/components/primitives/text'

type ClipboardProps = {
  value: string
  label?: string | undefined
  /** a row's own copy affordance: an icon with no plate, so a table stays a table */
  compact?: boolean | undefined
}

/**
 * Ark owns the clipboard call, the copied timeout and the indicator swap; we own the
 * label and the trigger button.
 */
export function Clipboard({ value, label, compact = false }: ClipboardProps) {
  return (
    <ArkClipboard.Root value={value} className="inline-flex items-center gap-2">
      {label === undefined ? null : (
        <ArkClipboard.Label asChild>
          <Text as="span" tone="muted">
            {label}
          </Text>
        </ArkClipboard.Label>
      )}
      <ArkClipboard.Trigger
        className={
          compact
            ? 'text-text-muted hover:text-text focus-visible:ring-accent/50 inline-flex items-center rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none'
            : 'border-border text-text-muted hover:border-border-strong hover:text-text inline-flex items-center gap-1 rounded border px-3 py-1.5 text-sm transition-colors'
        }
      >
        <ArkClipboard.Indicator
          copied={
            <>
              <ClipboardCheck className="size-4" aria-hidden="true" strokeWidth={1.75} />
              <span className="sr-only">Copied</span>
            </>
          }
        >
          <Copy className="size-4" aria-hidden="true" strokeWidth={1.75} />
          <span className="sr-only">Copy</span>
        </ArkClipboard.Indicator>
      </ArkClipboard.Trigger>
    </ArkClipboard.Root>
  )
}
