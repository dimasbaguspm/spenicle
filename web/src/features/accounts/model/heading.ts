import type { Account } from '@/shared/api/types'
import { formatMoney } from '@/shared/lib/money'

export type AuditState = 'due' | 'allMatched' | 'overMatched'

export type AuditSummary = {
  matched: string
  remaining: string
  state: AuditState
}

/**
 * The two reconciliation figures the header reads: what has been matched, and how far the
 * remaining balance still runs in the account's own direction. A negative gap means the matched
 * entries ran past the balance, not that the account is a liability.
 */
export function auditSummary(account: Account, units: number): AuditSummary {
  const balance = BigInt(account.base_amount_minor)
  const matched = BigInt(account.reconciled_minor)
  const gap = balance - matched
  const magnitude = gap < 0n ? -gap : gap
  const sameDirection = gap === 0n || (balance > 0n ? gap > 0n : balance < 0n ? gap < 0n : false)

  return {
    matched: formatMoney(matched.toString(), units).toDisplay(),
    remaining: formatMoney(magnitude.toString(), units).toDisplay(),
    state: gap === 0n ? 'allMatched' : sameDirection ? 'due' : 'overMatched',
  }
}
