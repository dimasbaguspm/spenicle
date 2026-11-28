import { Camera, FileText, Keyboard, Mail, Repeat, RotateCcw } from 'lucide-react'

/**
 * Where an entry came from, as one mark. Capture and the ledger are separate on purpose, so a row
 * that was typed, shared, mailed, read off a statement, queued by a schedule or written by a
 * correction should say which — without a second column competing with the category.
 */
const marks: Record<string, { Icon: typeof Keyboard; label: string }> = {
  manual: { Icon: Keyboard, label: 'typed' },
  share: { Icon: Camera, label: 'shared' },
  email: { Icon: Mail, label: 'from a mail' },
  statement: { Icon: FileText, label: 'from a statement' },
  recurring: { Icon: Repeat, label: 'from a schedule' },
  adjustment: { Icon: RotateCcw, label: 'a correction' },
}

export function EntrySource({ source }: { source: string }) {
  const mark = marks[source]

  if (mark === undefined) {
    return null
  }

  return (
    <span className="text-text-faint shrink-0" title={mark.label}>
      <mark.Icon className="size-3" aria-hidden="true" strokeWidth={1.75} />
      <span className="sr-only">{mark.label}</span>
    </span>
  )
}
