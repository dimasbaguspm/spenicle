import type { Capture } from '@/api/types'
import { DateFormat, formatDate } from '@/lib/date'
import { formatMoney } from '@/lib/money'
import { absent } from '@/lib/text'

import { parseDraft } from './draft'

/** The fields a capture row reads: a nested summary or a partial row still satisfies them. */
export type CaptureLike = Pick<Capture, 'ref'> & {
  kind?: string | undefined
  status?: string | undefined
  received_at?: string | undefined
  raw_text?: string | undefined
  draft_json?: string | undefined
  extraction_error?: string | undefined
  extraction_rail?: string | undefined
}

/** One capture as the list renders it: when it arrived, what it was worth, and where it stands. */
export type CaptureRow = {
  ref: string
  time: string
  kind: string
  status: string
  statusTone: string
  needsAttention: boolean
  /** the merchant the rail read, the first line of the text, or the kind of file it was */
  title: string
  /** the amount, or why there is none */
  figure: string
  /** the rest of what arrived, one line of it */
  preview: string
  readBy: string
}

const muted = 'text-text-muted'

/** status decides the colour; one the API adds later stays muted instead of unstyled. */
const tones: Record<string, string> = {
  captured: 'text-success',
  approved: 'text-success',
  pending: 'text-warning',
  extracting: 'text-info',
  duplicate: 'text-info',
  rejected: 'text-danger',
  failed: 'text-danger',
}

const openStatuses = new Set(['pending', 'duplicate', 'extracting'])

const firstLine = (text: string): string => {
  const line = text.split('\n').find((row) => row.trim() !== '')

  return (line ?? '').trim()
}

/** the wire sends RFC3339; an inbox row shows the minute of it, which is all a review needs */
export function captureRow(capture: CaptureLike, unitsOf: (code: string) => number): CaptureRow {
  const kind = capture.kind ?? ''
  const status = capture.status ?? ''
  const raw = (capture.raw_text ?? '').trim()
  const draft = parseDraft(capture.draft_json)
  const merchant = draft?.merchant ?? ''
  const figure =
    draft === undefined || draft.totalMinor === ''
      ? capture.extraction_error === undefined || capture.extraction_error === ''
        ? ''
        : 'not read'
      : formatMoney(draft.totalMinor, unitsOf(draft.currency)).toDisplay(draft.currency)

  return {
    ref: capture.ref,
    time: formatDate(capture.received_at, DateFormat.Timestamp),
    kind: kind === '' ? absent : kind,
    status: status === '' ? absent : status,
    statusTone: tones[status] ?? muted,
    needsAttention: openStatuses.has(status),
    title:
      merchant !== ''
        ? merchant
        : firstLine(raw) !== ''
          ? firstLine(raw)
          : `A ${kind === '' ? 'capture' : kind}`,
    figure,
    preview: merchant === '' ? '' : firstLine(raw),
    readBy: capture.extraction_rail ?? '',
  }
}
