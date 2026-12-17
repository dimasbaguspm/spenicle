import type { TFunction } from 'i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { absent } from '@/shared/lib/text'

/** The fields a mail row reads: who sent it, what it says, and how the poll left it. */
export type MessageLike = {
  ref: string
  subject?: string | undefined
  from_address?: string | undefined
  from_name?: string | undefined
  snippet?: string | undefined
  status?: string | undefined
  source?: string | undefined
  watch?: { kind?: string | undefined; pattern?: string | undefined } | undefined
  received_at?: string | undefined
  observed_at?: string | undefined
  last_synced_at?: string | undefined
  skip_reason?: string | undefined
  capture_ref?: string | undefined
}

export type MessageStatus = {
  /** the raw API value, which is also the colour key */
  key: string
  label: string
  /** one sentence for the reader: why it is not in the queue, or how it got there */
  note: string
  tone: string
}

export type MessageRow = {
  ref: string
  subject: string
  fromName: string
  fromAddress: string
  snippet: string
  watch: string
  when: string
  status: MessageStatus
  captureRef?: string | undefined
}

const muted = 'text-text-muted'

/** status decides the colour; one the API adds later stays muted instead of unstyled. */
const tones: Record<string, string> = {
  captured: 'text-success',
  skipped: 'text-text-muted',
  failed: 'text-danger',
  gone: 'text-text-faint',
}

const labels: Record<string, string> = {
  captured: 'message.status.captured',
  skipped: 'message.status.skipped',
  failed: 'message.status.failed',
  gone: 'message.status.gone',
}

const notes: Record<string, string> = {
  captured: 'message.reason.captured',
  failed: 'message.reason.failed',
  gone: 'message.reason.gone',
}

const skipNotes: Record<string, string> = {
  no_body: 'message.reason.noBody',
  duplicate: 'message.reason.duplicate',
}

export function messageStatus(message: MessageLike, t: TFunction): MessageStatus {
  const key = message.status ?? ''
  const labelKey = labels[key]
  const noteKey = key === 'skipped' ? skipNotes[message.skip_reason ?? ''] : notes[key]

  return {
    key,
    label: labelKey === undefined ? absent : t(labelKey as never),
    note: noteKey === undefined ? '' : t(noteKey as never),
    tone: tones[key] ?? muted,
  }
}

export function messageRow(message: MessageLike, t: TFunction): MessageRow {
  const address = message.from_address ?? ''
  const name = message.from_name ?? ''
  const sender = name.trim() === '' ? address : name

  return {
    ref: message.ref,
    subject:
      message.subject === undefined || message.subject.trim() === ''
        ? t('message.noSubject')
        : message.subject,
    fromName: sender === '' ? absent : sender,
    fromAddress: address,
    snippet: message.snippet ?? '',
    watch: message.watch?.pattern ?? '',
    when: formatDate(message.received_at, DateFormat.Day),
    status: messageStatus(message, t),
    captureRef: message.capture_ref,
  }
}
