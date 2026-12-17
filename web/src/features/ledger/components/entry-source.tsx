import { Camera, FileText, Keyboard, Mail, Repeat, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * Where an entry came from, as one mark. Capture and the ledger are separate on purpose, so a row
 * that was typed, shared, mailed, read off a statement, queued by a schedule or written by a
 * correction should say which — without a second column competing with the category.
 */
const marks: Record<string, { Icon: typeof Keyboard; key: SourceKey }> = {
  manual: { Icon: Keyboard, key: 'entry.source.typed' },
  share: { Icon: Camera, key: 'entry.source.shared' },
  email: { Icon: Mail, key: 'entry.source.mail' },
  statement: { Icon: FileText, key: 'entry.source.statement' },
  recurring: { Icon: Repeat, key: 'entry.source.schedule' },
  adjustment: { Icon: RotateCcw, key: 'entry.source.correction' },
}

type SourceKey =
  | 'entry.source.typed'
  | 'entry.source.shared'
  | 'entry.source.mail'
  | 'entry.source.statement'
  | 'entry.source.schedule'
  | 'entry.source.correction'

export function EntrySource({
  source,
  showLabel = false,
}: {
  source: string
  showLabel?: boolean | undefined
}) {
  const { t } = useTranslation()
  const mark = marks[source]

  if (mark === undefined) {
    return null
  }

  const label = t(mark.key)

  return (
    <span
      className={
        showLabel
          ? 'text-text-faint inline-flex shrink-0 items-center gap-1 text-[0.625rem]'
          : 'text-text-faint shrink-0'
      }
      title={label}
    >
      <mark.Icon className="size-3" aria-hidden="true" strokeWidth={1.75} />
      <span className={showLabel ? undefined : 'sr-only'}>{label}</span>
    </span>
  )
}
