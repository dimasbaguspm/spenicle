import type { TFunction } from 'i18next'

import type { ExportJob } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { absent } from '@/shared/lib/text'

/** The fields an export row reads: a job also carries the window it was asked for. */
export type ExportLike = Pick<ExportJob, 'ref' | 'format' | 'status' | 'bytes' | 'created_at'> & {
  from?: string | undefined
  to?: string | undefined
  finished_at?: string | undefined
  error_message?: string | undefined
}

/** One export job as a row renders it: what it is, over what, how big and when it was asked for. */
export type ExportRow = {
  ref: string
  format: string
  status: string
  label: string
  window: string
  size: string
  when: string
  tone: string
  downloadable: boolean
  error?: string | undefined
}

const muted = 'text-text-muted'

/** status decides the colour; one the API adds later stays muted instead of unstyled. */
const tones: Record<string, string> = {
  running: 'text-warning',
  ready: 'text-success',
  failed: 'text-danger',
  expired: 'text-text-faint',
}

const statusKeys: Record<string, string> = {
  queued: 'export.status.queued',
  running: 'export.status.running',
  ready: 'export.status.ready',
  failed: 'export.status.failed',
  expired: 'export.status.expired',
}

const eventKeys: Record<string, string> = {
  queued: 'export.event.queued',
  resumed: 'export.event.resumed',
  started: 'export.event.started',
  completed: 'export.event.completed',
  failed: 'export.event.failed',
  downloaded: 'export.event.downloaded',
  expired: 'export.event.expired',
  swept: 'export.event.swept',
}

export function exportStatusLabel(status: string | undefined, t: TFunction): string {
  if (status === undefined || status === '') return absent
  const key = statusKeys[status]
  return key === undefined ? status : t(key as never)
}

export function exportEventLabel(kind: string, t: TFunction): string {
  const key = eventKeys[kind]
  return key === undefined ? kind : t(key as never)
}

export function exportActorLabel(actor: string | undefined, t: TFunction): string {
  if (actor === 'worker') return t('settings.activity.actors.worker')
  if (actor === 'user') return t('settings.activity.actors.you')
  return actor ?? absent
}

/** the two formats the API renders; a word it adds later is shown as it came */
const words: Record<string, string> = {
  json: 'JSON',
  csv: 'CSV',
}

function labelOf(format: string, t: TFunction): string {
  if (format === '') {
    return t('export.label')
  }

  return t('export.title', { format: words[format] ?? format.toUpperCase() })
}

/** the window is a pair of days; an open one says which end it was left open at */
function windowOf(job: ExportLike, t: TFunction): string {
  const from = job.from === undefined ? '' : job.from
  const to = job.to === undefined ? '' : job.to

  if (from === '' && to === '') {
    return t('export.window.all')
  }

  const opened = from === '' ? undefined : formatDate(from, DateFormat.Iso)
  const closed = to === '' ? undefined : formatDate(to, DateFormat.Iso)

  if (opened === undefined) {
    return t('export.window.to', { date: closed ?? absent })
  }

  return closed === undefined
    ? t('export.window.from', { date: opened })
    : t('export.window.between', { from: opened, to: closed })
}

const units = ['B', 'KB', 'MB', 'GB'] as const

/** a file size reads in one unit, never in a six-digit count of bytes */
function sizeOf(bytes: number | undefined): string {
  if (bytes === undefined || bytes <= 0) {
    return absent
  }

  let value = bytes
  let unit = 0

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }

  const scale = units.at(unit) ?? 'B'

  return `${unit === 0 ? String(value) : value.toFixed(1)} ${scale}`
}

export function exportRow(job: ExportLike, t: TFunction): ExportRow {
  const format = job.format ?? ''
  const status = job.status ?? ''

  return {
    ref: job.ref,
    format,
    status: exportStatusLabel(status, t),
    label: labelOf(format, t),
    window: windowOf(job, t),
    size: sizeOf(job.bytes),
    when:
      job.finished_at === undefined
        ? formatDate(job.created_at, DateFormat.Timestamp)
        : `${formatDate(job.created_at, DateFormat.Timestamp)}, ${t('export.done', {
            date: formatDate(job.finished_at, DateFormat.Timestamp),
          })}`,
    tone: tones[status] ?? muted,
    downloadable: status === 'ready',
    error: job.error_message,
  }
}
