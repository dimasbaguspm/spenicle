import type { Account, AuditRow } from '@/api/types'
import { DateFormat, formatDate } from '@/lib/date'

/** The five ref-carrying pages an activity line can jump to; each one is `//$ref`. */
type EntityTo =
  | '/ledger/$ref'
  | '/manage/accounts/$ref'
  | '/manage/categories/$ref'
  | '/manage/payees/$ref'
  | '/manage/rules/$ref'
  | '/manage/recurring/$ref'

type PlainTo = '/manage/access/token' | '/settings/intake' | '/settings'

export type ActivityRow = {
  ref: string
  when: string
  actor: string
  action: string
  entity: string
  /** the line as a sentence: "logged an entry", "started the instance" */
  headline: string
  /** where the row points, when the entity still has a page */
  to?: EntityTo | undefined
  plainTo?: PlainTo | undefined
  targetRef?: string | undefined
}

const actions: Record<string, string> = {
  create: 'logged',
  update: 'edited',
  reverse: 'reversed',
  approve: 'approved',
  reject: 'rejected',
  revoke: 'revoked',
  reconcile: 'reconciled',
  unreconcile: 'unreconciled',
  start: 'started',
}

/** An article belongs to the noun, not to the action, so the sentence reads like English. */
const articles: Record<string, string> = {
  ledger_entry: 'an',
  account: 'an',
  payee: 'a',
  categorization_rule: 'a',
  recurring_rule: 'a',
  api_token: 'a',
  setting: 'a',
}

const words: Record<string, string> = {
  ledger_entry: 'entry',
  account: 'account',
  payee: 'payee',
  categorization_rule: 'rule',
  api_token: 'token',
  setting: 'setting',
  system: 'system',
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
export function activityRow(row: AuditRow, accounts: readonly Account[]): ActivityRow {
  const kind = row.entity_kind
  const entity = words[kind] ?? kind.replace('_', ' ')
  const action = actions[row.action] ?? row.action
  const article = articles[kind]
  const headline =
    kind === 'system'
      ? `${action} the instance`
      : article === undefined
        ? `${action} ${entity}`
        : `${action} ${article} ${entity}`
  const base = {
    ref: row.ref,
    when: formatDate(row.at, DateFormat.Timestamp),
    actor: row.actor_kind === 'worker' ? 'the worker' : 'you',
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
