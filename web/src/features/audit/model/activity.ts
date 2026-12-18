import type { TFunction } from 'i18next'

import type { Account, AuditRow } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'

/** The five ref-carrying pages an activity line can jump to; each one is `//$ref`. */
type EntityTo =
  | '/ledger/$ref'
  | '/manage/accounts/$ref'
  | '/manage/categories/$ref'
  | '/manage/payees/$ref'
  | '/manage/rules/$ref'
  | '/manage/recurring/$ref'

type PlainTo = '/manage/access/token' | '/settings'

export type ActivityRow = {
  ref: string
  when: string
  actor: string
  action: string
  entity: string
  /** the line as a sentence: "logged an entry", "started the app" */
  headline: string
  /** where the row points, when the entity still has a page */
  to?: EntityTo | undefined
  plainTo?: PlainTo | undefined
  targetRef?: string | undefined
}

const actionKeys: Record<string, string> = {
  create: 'settings.activity.verbs.create',
  update: 'settings.activity.verbs.update',
  reverse: 'settings.activity.verbs.reverse',
  approve: 'settings.activity.verbs.approve',
  reject: 'settings.activity.verbs.reject',
  revoke: 'settings.activity.verbs.revoke',
  reconcile: 'settings.activity.verbs.reconcile',
  unreconcile: 'settings.activity.verbs.unreconcile',
  start: 'settings.activity.verbs.start',
}

const entityKeys: Record<string, string> = {
  ledger_entry: 'settings.activity.entities.entry',
  account: 'settings.activity.entities.account',
  payee: 'settings.activity.entities.payee',
  categorization_rule: 'settings.activity.entities.rule',
  recurring_rule: 'settings.activity.entities.recurring',
  api_token: 'settings.activity.entities.token',
  setting: 'settings.activity.entities.setting',
  system: 'settings.activity.entities.system',
}

/** A category is an account, so the kind decides which of the two pages owns it. */
function accountTo(accounts: readonly Account[], ref: string): EntityTo {
  const kind = accounts.find((account) => account.ref === ref)?.kind

  return kind === 'expense' || kind === 'income'
    ? '/manage/categories/$ref'
    : '/manage/accounts/$ref'
}

/**
 * One journal line as the activity log reads it: what happened, to what, who did it and when, with
 * the way through to the entity itself rather than a hash a person has to paste somewhere.
 */
export function activityRow(
  row: AuditRow,
  accounts: readonly Account[],
  t: TFunction,
): ActivityRow {
  const kind = row.entity_kind
  const verbKey = actionKeys[row.action]
  const entityKey = entityKeys[kind]
  const action = verbKey === undefined ? row.action : t(verbKey as never)
  const entity = entityKey === undefined ? kind.replace('_', ' ') : t(entityKey as never)
  const headline =
    verbKey === undefined || entityKey === undefined
      ? `${action} ${entity}`
      : t('settings.activity.activitySentence', { verb: action, entity })
  const base = {
    ref: row.ref,
    when: formatDate(row.at, DateFormat.Timestamp),
    actor:
      row.actor_kind === 'worker'
        ? t('settings.activity.actors.worker')
        : t('settings.activity.actors.you'),
    action,
    entity,
    headline,
    targetRef: row.entity_ref,
  }

  switch (kind) {
    case 'ledger_entry':
      return { ...base, to: '/ledger/$ref' }
    case 'account':
      return { ...base, to: accountTo(accounts, row.entity_ref) }
    case 'payee':
      return { ...base, to: '/manage/payees/$ref' }
    case 'categorization_rule':
      return { ...base, to: '/manage/rules/$ref' }
    case 'recurring_rule':
      return { ...base, to: '/manage/recurring/$ref' }
    case 'api_token':
      return { ...base, plainTo: '/manage/access/token' }
    case 'setting':
      return { ...base, plainTo: '/settings' }
    default:
      return base
  }
}

/**
 * Whether one journal line answers a search. It matches what the line says — the sentence, the
 * actor, the entity, the action and either ref — because a person hunting a change remembers the
 * words they read on the screen, not the column the word is stored in.
 */
export function activityMatches(row: ActivityRow, query: string): boolean {
  const needle = query.trim().toLowerCase()

  if (needle === '') {
    return true
  }

  return [row.headline, row.actor, row.entity, row.action, row.ref, row.targetRef ?? '']
    .join(' ')
    .toLowerCase()
    .includes(needle)
}
