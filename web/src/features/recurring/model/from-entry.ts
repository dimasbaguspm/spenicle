import type { Account, Entry } from '@/shared/api/types'
import { formatMoney, scaleForCurrency, type MoneyScale } from '@/shared/lib/money'
import { isCategoryKind, isMoneyKind } from '@/shared/lib/account'

/** The five answers a rule starts from, spelled as the new-rule page reads them. */
export type RecurringPrefill = {
  payee: string
  account: string
  category: string
  amount: string
  currency: string
}

/**
 * A settled payment read as a schedule: the payee it went to, the account it left, the category it
 * was filed under and the amount without its sign, because a rule describes the size of a payment
 * and the category decides which way it runs.
 */
export function recurringPrefill(
  entry: Entry | undefined,
  accounts: readonly Account[],
  scale: MoneyScale,
): RecurringPrefill | undefined {
  if (entry === undefined) {
    return undefined
  }

  const kindOf = (ref: string) => accounts.find((account) => account.ref === ref)?.kind
  const postings = entry.postings ?? []
  const money = postings.find((posting) => isMoneyKind(kindOf(posting.account_ref)))
  const category = postings.find((posting) => isCategoryKind(kindOf(posting.account_ref)))

  if (money === undefined || category === undefined) {
    return undefined
  }

  const entryScale = scaleForCurrency(entry.currency || scale.currency, scale)

  return {
    payee: entry.payee?.ref ?? '',
    account: money.account_ref,
    category: category.account_ref,
    amount: formatMoney(money.amount_minor, entryScale.units).absolute().toDecimal(),
    currency: entryScale.currency,
  }
}
