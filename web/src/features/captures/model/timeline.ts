import type { TFunction } from 'i18next'

import type { AuditRow } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { absent } from '@/shared/lib/text'
import type { TimelineRow } from '@/shared/lib/timeline'
import { captureKindLabel } from './row'

/** What a captured row is, as far as the timeline needs it. */
export type TimelineCapture = {
  kind?: string | undefined
  status?: string | undefined
  extraction_rail?: string | undefined
  extraction_model?: string | undefined
  draft_json?: string | undefined
  resolution_note?: string | undefined
}

type Snapshot = {
  status?: string
  resolved_entry_ref?: string
}

const actorOf = (kind: string | undefined, t: TFunction): string =>
  kind === 'user' ? t('capture.timeline.you') : t('capture.timeline.worker')

/**
 * One capture's life from the journal, newest first. The journal records the status a change moved
 * the row to, so the sentence is chosen from that status rather than from the endpoint that wrote it:
 * a row that came back to `pending` with a draft is the rail answering, the same status without one
 * is a person looking at it.
 */
export function captureTimeline(
  rows: readonly AuditRow[],
  capture: TimelineCapture | undefined,
  t: TFunction,
): TimelineRow[] {
  const rail = capture?.extraction_rail ?? t('capture.details.rail')
  const read = (capture?.draft_json ?? '') !== ''

  return rows.map((row) => {
    const snapshot = (row.to ?? {}) as Snapshot
    const status = snapshot.status ?? ''
    const when = formatDate(row.at, DateFormat.Timestamp)

    if (row.action === 'create') {
      return {
        ref: row.ref,
        label: t('capture.timeline.arrived'),
        detail: t('capture.timeline.aCapture', {
          kind:
            captureKindLabel(capture?.kind, t) === absent
              ? t('capture.timeline.capture')
              : captureKindLabel(capture?.kind, t),
        }),
        related: undefined,
        actor: actorOf(row.actor_kind, t),
        when,
      }
    }

    if (row.action === 'reject') {
      return {
        ref: row.ref,
        label: t('capture.timeline.rejected'),
        detail: capture?.resolution_note,
        related: undefined,
        actor: actorOf(row.actor_kind, t),
        when,
      }
    }

    if (row.action === 'approve') {
      return {
        ref: row.ref,
        label: t('capture.timeline.approved'),
        detail: undefined,
        related: snapshot.resolved_entry_ref,
        actor: actorOf(row.actor_kind, t),
        when,
      }
    }

    if (row.action === 'retry') {
      return {
        ref: row.ref,
        label: t('capture.timeline.askedAgain'),
        detail: undefined,
        related: undefined,
        actor: actorOf(row.actor_kind, t),
        when,
      }
    }

    const label =
      status === 'extracting'
        ? t('capture.timeline.sent')
        : status === 'failed'
          ? t('capture.timeline.gaveUp')
          : status === 'duplicate'
            ? t('capture.timeline.matched')
            : read
              ? t('capture.timeline.readBy', { rail })
              : t('capture.timeline.waiting')

    return {
      ref: row.ref,
      label,
      detail:
        read && status !== 'extracting' && status !== 'failed'
          ? capture?.extraction_model
          : undefined,
      related: snapshot.resolved_entry_ref,
      actor: actorOf(row.actor_kind, t),
      when,
    }
  })
}
