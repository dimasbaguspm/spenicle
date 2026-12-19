import type { TFunction } from 'i18next'

import type { Account, ImportBatch, Payee } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'

/** The fields a batch row reads: the list route never inlines the rows, only their count. */
export type BatchLike = Pick<ImportBatch, 'ref' | 'status'> & {
  filename?: string | undefined
  rows_total?: number | undefined
  currency?: string | undefined
  created_at?: string | undefined
}

/** One batch as a row renders it: the file it came from, how much is in it, and where it sits. */
export type BatchRow = {
  ref: string
  title: string
  caption: string
  status: string
  tone: string
  open: boolean
}

/** The fields a statement row reads, all of them optional on the wire. */
export type StatementLike = {
  row_index: number
  occurred_on?: string | undefined
  amount_minor?: string | undefined
  description?: string | undefined
  status?: string | undefined
  clash_kind?: string | undefined
  clash_entry_ref?: string | undefined
  category_ref?: string | undefined
  suggested_category_ref?: string | undefined
  payee_ref?: string | undefined
}

/** One line of the statement: when, what for, how much, and what the upload made of it. */
export type StatementRow = {
  index: number
  day: string
  description: string
  amount: string
  out: boolean
  status: string
  accepted: boolean
  tone: string
  clash: string
  clashRef?: string | undefined
  category: string
  categoryRef?: string | undefined
  payee?: string | undefined
  payeeRef?: string | undefined
  suggested: boolean
}

const muted = 'text-text-muted'

/** status decides the colour; one the API adds later stays muted instead of unstyled. */
const tones: Record<string, string> = {
  draft: 'text-warning',
  pending: 'text-text-muted',
  accepted: 'text-success',
  skipped: 'text-text-faint',
  committing: 'text-info',
  committed: 'text-success',
  rejected: 'text-danger',
}

const statusKeys: Record<string, string> = {
  draft: 'import.status.draft',
  committing: 'import.status.committing',
  committed: 'import.status.committed',
  rejected: 'import.status.rejected',
}

const rowStatusKeys: Record<string, string> = {
  pending: 'import.status.pending',
  accepted: 'import.status.accepted',
  skipped: 'import.status.skipped',
}

const eventKeys: Record<string, string> = {
  uploaded: 'import.event.uploaded',
  resumed: 'import.event.resumed',
  conflict_refused: 'import.event.conflictRefused',
  row_edited: 'import.event.rowEdited',
  row_accepted: 'import.event.rowAccepted',
  row_skipped: 'import.event.rowSkipped',
  committing: 'import.event.committing',
  committed: 'import.event.committed',
  rejected: 'import.event.rejected',
  expired: 'import.event.expired',
}

export function importStatusLabel(status: string | undefined, t: TFunction): string {
  if (status === undefined || status === '') return absent
  const key = statusKeys[status]
  return key === undefined ? status : t(key as never)
}

export function importRowStatusLabel(status: string | undefined, t: TFunction): string {
  if (status === undefined || status === '') return absent
  const key = rowStatusKeys[status]
  return key === undefined ? status : t(key as never)
}

export function importEventLabel(kind: string, t: TFunction): string {
  const key = eventKeys[kind]
  return key === undefined ? kind : t(key as never)
}

export function importActorLabel(actor: string | undefined, t: TFunction): string {
  if (actor === 'worker') return t('settings.activity.actors.worker')
  if (actor === 'user') return t('settings.activity.actors.you')
  return actor ?? absent
}

type ClashKey =
  | 'import.clash.alreadyImported'
  | 'import.clash.duplicate'
  | 'import.clash.possibleDuplicate'
  | 'import.clash.invalidRow'

/** What the clash probe decided at upload, as the key for the sentence a person reads. */
const clashKeys: Record<string, ClashKey> = {
  already_imported: 'import.clash.alreadyImported',
  duplicate: 'import.clash.duplicate',
  possible_duplicate: 'import.clash.possibleDuplicate',
  invalid_row: 'import.clash.invalidRow',
}

export function batchRow(batch: BatchLike, t: TFunction): BatchRow {
  const status = batch.status ?? ''
  const count =
    batch.rows_total === undefined
      ? absent
      : t('import.detail.rowsCount', { count: batch.rows_total })

  return {
    ref: batch.ref,
    title:
      batch.filename === undefined || batch.filename === ''
        ? t('import.statement')
        : batch.filename,
    caption: [count, batch.currency ?? '', formatDate(batch.created_at, DateFormat.Timestamp)]
      .filter((part) => part !== absent && part !== '')
      .join(' - '),
    status: importStatusLabel(status, t),
    tone: tones[status] ?? muted,
    open: status === 'draft' || status === 'committing',
  }
}

export function statementRow(
  row: StatementLike,
  accounts: readonly Account[],
  payees: readonly Payee[],
  scale: MoneyScale,
  t: TFunction,
): StatementRow {
  const amount = formatMoney(row.amount_minor ?? '0', scale.units)
  const category = accounts.find(
    (account) => account.ref === (row.category_ref ?? row.suggested_category_ref),
  )
  const payee = payees.find((name) => name.ref === row.payee_ref)

  return {
    index: row.row_index,
    day: formatDate(row.occurred_on, DateFormat.Iso),
    description: row.description === undefined || row.description === '' ? absent : row.description,
    amount: amount.toDisplay(),
    out: amount.sign() < 0,
    status: importRowStatusLabel(row.status, t),
    accepted: row.status === 'accepted',
    tone: tones[row.status ?? ''] ?? muted,
    clash:
      clashKeys[row.clash_kind ?? ''] === undefined
        ? absent
        : t(clashKeys[row.clash_kind ?? ''] ?? 'import.clash.duplicate'),
    clashRef: row.clash_entry_ref,
    category: category?.name ?? absent,
    categoryRef: category?.ref,
    payee: payee?.name,
    payeeRef: payee?.ref,
    suggested: row.category_ref === undefined && row.suggested_category_ref !== undefined,
  }
}
