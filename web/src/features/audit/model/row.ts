import type { TFunction } from 'i18next'

import type { AuditRow } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'

/** A journal line as a screen reads it: what happened, what it points at, who and when. */
import type { TimelineRow } from '@/shared/lib/timeline'

export type { TimelineRow }

const actionKeys: Record<string, string> = {
  create: 'settings.activity.actions.create',
  update: 'settings.activity.actions.update',
  reverse: 'settings.activity.actions.reverse',
  approve: 'settings.activity.actions.approve',
  reject: 'settings.activity.actions.reject',
  revoke: 'settings.activity.actions.revoke',
  reconcile: 'settings.activity.actions.reconcile',
  unreconcile: 'settings.activity.actions.unreconcile',
}

/** The reversal rows carry the two refs that make a chain; everything else is a plain event. */
type ReversalSnapshot = {
  reversal_of_ref?: string
  reversal_entry_ref?: string
}

/**
 * One row's history. With a ref, only the lines that concern that entry are kept - its own events,
 * plus a reversal that names it as the parent, which the journal keys to the mirror instead.
 * Without a ref the caller already asked for one entity, so every row belongs.
 */
export function timelineRows(
  rows: readonly AuditRow[],
  ref: string | undefined,
  t: TFunction,
): TimelineRow[] {
  const seen = new Set<string>()

  return rows.flatMap((row) => {
    const snapshot = (row.to ?? {}) as ReversalSnapshot
    const mine = ref === undefined || row.entity_ref === ref
    const reversalOfMe = ref !== undefined && snapshot.reversal_of_ref === ref

    if ((!mine && !reversalOfMe) || seen.has(row.ref)) {
      return []
    }

    seen.add(row.ref)

    const other = mine ? snapshot.reversal_of_ref : snapshot.reversal_entry_ref
    const labelKey = actionKeys[row.action]
    const detail =
      row.action !== 'reverse'
        ? undefined
        : mine
          ? t('settings.activity.reverseOf')
          : t('settings.activity.reversedBy')

    return [
      {
        ref: row.ref,
        label: labelKey === undefined ? row.action : t(labelKey as never),
        detail,
        related: row.action === 'reverse' ? other : undefined,
        actor:
          row.actor_kind === 'worker'
            ? t('settings.activity.actors.worker')
            : t('settings.activity.actors.you'),
        when: formatDate(row.at, DateFormat.Timestamp),
      },
    ]
  })
}
