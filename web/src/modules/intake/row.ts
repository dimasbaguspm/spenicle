import type { TFunction } from 'i18next'

import { DateFormat, formatDate } from '@/lib/date'
import { absent } from '@/lib/text'

/** The fields a mail row reads: the reference, its state, and the capture it produced. */
export type MessageLike = {
  ref: string
  status?: string | undefined
  source?: string | undefined
  received_at?: string | undefined
  observed_at?: string | undefined
  last_synced_at?: string | undefined
  skip_reason?: string | undefined
  capture_ref?: string | undefined
}

export type MessageRow = {
  ref: string
  when: string
  detail: string
  status: string
  tone: string
  captureRef?: string | undefined
}

const muted = 'text-text-muted'

/** status decides the colour; one the API adds later stays muted instead of unstyled. */
const tones: Record<string, string> = {
  captured: 'text-success',
  skipped: 'text-text-faint',
  failed: 'text-danger',
  gone: 'text-text-faint',
}

type ReasonKey = 'intake.row.senderNotAllowed' | 'intake.row.noBody' | 'intake.row.duplicate'

/** A skip says why in a word; the words the worker writes are these three. */
const reasonKeys: Record<string, ReasonKey> = {
  sender_not_allowed: 'intake.row.senderNotAllowed',
  no_body: 'intake.row.noBody',
  duplicate: 'intake.row.duplicate',
}

export function messageRow(message: MessageLike, t: TFunction): MessageRow {
  const status = message.status ?? ''
  const reasonKey = reasonKeys[message.skip_reason ?? '']
  const reason = reasonKey === undefined ? (message.skip_reason ?? absent) : t(reasonKey)

  return {
    ref: message.ref,
    when: formatDate(message.received_at, DateFormat.Timestamp),
    detail: [
      message.source ?? t('intake.defaultSource'),
      status === 'skipped' ? reason : absent,
      message.last_synced_at === undefined
        ? absent
        : t('intake.row.synced', {
            date: formatDate(message.last_synced_at, DateFormat.Timestamp),
          }),
    ]
      .filter((part) => part !== absent && part !== '')
      .join(' - '),
    status: status === '' ? absent : status,
    tone: tones[status] ?? muted,
    captureRef: message.capture_ref,
  }
}
