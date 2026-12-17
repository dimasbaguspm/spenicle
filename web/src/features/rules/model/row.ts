import type { TFunction } from 'i18next'

import type { Account } from '@/shared/api/types'
import { absent } from '@/shared/lib/text'

/** The fields a rule row reads: what it matches, where, and which category it names. */
export type RuleLike = {
  ref: string
  pattern?: string | undefined
  field?: string | undefined
  match_kind?: string | undefined
  category_ref?: string | undefined
  priority?: number | undefined
  archived?: boolean | undefined
}

export type RuleRow = {
  ref: string
  pattern: string
  matches: string
  category: string
  priority: string
  archived: boolean
}

/** The three match kinds, read as the verb they are. */
const verbKeys: Record<
  string,
  'rule.form.verbExact' | 'rule.form.verbContains' | 'rule.form.verbPrefix'
> = {
  exact: 'rule.form.verbExact',
  contains: 'rule.form.verbContains',
  prefix: 'rule.form.verbPrefix',
}

export function ruleRow(rule: RuleLike, accounts: readonly Account[], t: TFunction): RuleRow {
  const category = accounts.find((account) => account.ref === rule.category_ref)
  const verbKey = verbKeys[rule.match_kind ?? '']
  const verb = verbKey === undefined ? (rule.match_kind ?? t('rule.form.verbMatches')) : t(verbKey)
  const field = rule.field === 'note' ? t('rule.form.note') : t('rule.form.payee')

  return {
    ref: rule.ref,
    pattern: rule.pattern === undefined || rule.pattern === '' ? absent : rule.pattern,
    matches: `${field} ${verb}`,
    category: category?.name ?? absent,
    priority: String(rule.priority ?? 0),
    archived: rule.archived === true,
  }
}
