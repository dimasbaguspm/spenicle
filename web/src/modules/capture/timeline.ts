import type { AuditRow } from '@/api/types'
import { DateFormat, formatDate } from '@/lib/date'
import type { TimelineRow } from '@/modules/audit'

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

const actorOf = (kind: string | undefined): string => (kind === 'user' ? 'you' : 'the worker')

/**
 * One capture's life from the journal, newest first. The journal records the status a change moved
 * the row to, so the sentence is chosen from that status rather than from the endpoint that wrote it:
 * a row that came back to `pending` with a draft is the rail answering, the same status without one
 * is a person looking at it.
 */
export function captureTimeline(
  rows: readonly AuditRow[],
  capture: TimelineCapture | undefined,
): TimelineRow[] {
  const rail = capture?.extraction_rail ?? 'the rail'
  const read = (capture?.draft_json ?? '') !== ''

  return rows.map((row) => {
    const snapshot = (row.to ?? {}) as Snapshot
    const status = snapshot.status ?? ''
    const when = formatDate(row.at, DateFormat.Timestamp)

    if (row.action === 'create') {
      return {
        ref: row.ref,
        label: 'Arrived',
        detail: `A ${capture?.kind ?? 'capture'}`,
        related: undefined,
        actor: actorOf(row.actor_kind),
        when,
      }
    }

    if (row.action === 'reject') {
      return {
        ref: row.ref,
        label: 'Rejected',
        detail: capture?.resolution_note,
        related: undefined,
        actor: actorOf(row.actor_kind),
        when,
      }
    }

    if (row.action === 'approve') {
      return {
        ref: row.ref,
        label: 'Approved',
        detail: undefined,
        related: snapshot.resolved_entry_ref,
        actor: actorOf(row.actor_kind),
        when,
      }
    }

    if (row.action === 'retry') {
      return {
        ref: row.ref,
        label: 'Asked the rail again',
        detail: undefined,
        related: undefined,
        actor: actorOf(row.actor_kind),
        when,
      }
    }

    const label =
      status === 'extracting'
        ? 'Sent to the rail'
        : status === 'failed'
          ? 'The rail gave up'
          : status === 'duplicate'
            ? 'Matched an existing entry'
            : read
              ? `Read by ${rail}`
              : 'Waiting for review'

    return {
      ref: row.ref,
      label,
      detail:
        label === `Read by ${rail}` && capture?.extraction_model !== undefined
          ? capture.extraction_model
          : undefined,
      related: snapshot.resolved_entry_ref,
      actor: actorOf(row.actor_kind),
      when,
    }
  })
}
