import type { TFunction } from 'i18next'

import type { Capture } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { formatMoney } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'

import { parseDraft } from './draft'
import { captureStatus, type CaptureStatusInfo } from './status'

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

/** One capture as the queue renders it: what arrived, what it was worth, and where it stands. */
export type CaptureRow = {
  ref: string
  title: string
  preview: string
  figure: string
  when: string
  kindKey: string
  kindLabel: string
  status: CaptureStatusInfo
  readBy: string
}

const kindKeys: Record<string, string> = {
  image: 'capture.kind.image',
  statement: 'capture.kind.statement',
  manual: 'capture.kind.manual',
  email: 'capture.kind.email',
  recurring: 'capture.kind.recurring',
  share: 'capture.kind.share',
}

const firstLine = (text: string): string => {
  const line = text.split('\n').find((row) => row.trim() !== '')

  return (line ?? '').trim()
}

export function captureKindLabel(kind: string | undefined, t: TFunction): string {
  const key = kindKeys[kind ?? '']

  return key === undefined ? absent : t(key as never)
}

export function captureTitle(capture: CaptureLike, t: TFunction): string {
  const merchant = parseDraft(capture.draft_json)?.merchant ?? ''
  const line = firstLine(capture.raw_text ?? '')
  const kindLabel = captureKindLabel(capture.kind ?? '', t)

  return merchant !== ''
    ? merchant
    : line !== ''
      ? line
      : t('capture.row.untitled', {
          kind: kindLabel === absent ? t('capture.timeline.capture') : kindLabel,
        })
}

export function captureRow(
  capture: CaptureLike,
  unitsOf: (code: string) => number,
  t: TFunction,
  currencies?: readonly string[],
): CaptureRow {
  const kind = capture.kind ?? ''
  const status = captureStatus(capture.status, t)
  const raw = (capture.raw_text ?? '').trim()
  const draft = parseDraft(capture.draft_json)
  const merchant = draft?.merchant ?? ''
  const supported =
    draft !== undefined &&
    (draft.currency === '' || currencies === undefined || currencies.includes(draft.currency))
  const read = supported && draft.totalMinor !== ''
  const figure = read
    ? formatMoney(draft.totalMinor, unitsOf(draft.currency)).toDisplay(draft.currency)
    : capture.extraction_error !== undefined && capture.extraction_error !== ''
      ? t('capture.list.notRead')
      : ''

  return {
    ref: capture.ref,
    title: captureTitle(capture, t),
    figure,
    preview: merchant === '' ? '' : firstLine(raw),
    when: formatDate(capture.received_at, DateFormat.Day),
    kindKey: kind,
    kindLabel: captureKindLabel(kind, t),
    status,
    readBy: capture.extraction_rail ?? '',
  }
}
