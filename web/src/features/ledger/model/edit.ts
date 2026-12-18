import type { TFunction } from 'i18next'

import type { Account, Entry, Payee } from '@/shared/api/types'
import { accountIndex, isCategoryKind, isMoneyKind } from '@/shared/lib/account'
import type { EntryFormValues } from '@/shared/lib/entry-form'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'

/**
 * The fields a client may type into the edit form, as the form itself holds them. A split is the
 * same list of lines a new entry has, so correcting one is the same form, not a second one.
 */
export type EntryEditValues = EntryFormValues

type EditDraft = {
  /** the starting values, or undefined while the entry and the account index are not both here */
  values: EntryEditValues | undefined
  /** true when the entry has one money leg and at least one category leg, so the form may move money */
  editable: boolean
  /** the money leg as it stands, kept so the submit can keep the entry's own direction */
  incoming: boolean
  moneyOptions: { label: string; value: string }[]
  categoryOptions: { label: string; value: string }[]
  payeeOptions: { label: string; value: string }[]
}

/**
 * Everything the edit screen derives before a keystroke: the postings as lines, whether the money is
 * live, and the three option lists. Pure, so the route is the wiring and this is testable.
 */
export function editDraft({
  entry,
  accounts,
  payees,
  scale,
  t,
}: {
  entry: Entry | undefined
  accounts: readonly Account[]
  payees: readonly Payee[]
  scale: MoneyScale
  t: TFunction
}): EditDraft {
  const index = accountIndex(accounts)
  const postings = entry?.postings ?? []
  const moneyLegs = postings.filter((posting) => isMoneyKind(index.get(posting.account_ref)?.kind))
  const categoryLegs = postings.filter((posting) =>
    isCategoryKind(index.get(posting.account_ref)?.kind),
  )

  // a transfer is two money legs and a capture approval is the same shape as any entry, so the one
  // shape the form may move money on is one money leg against at least one category leg
  const editable =
    entry !== undefined &&
    moneyLegs.length === 1 &&
    categoryLegs.length >= 1 &&
    postings.length === moneyLegs.length + categoryLegs.length

  const moneyLeg = moneyLegs[0]
  const incoming = moneyLeg === undefined ? false : BigInt(moneyLeg.amount_minor) > 0n

  const values =
    entry === undefined
      ? undefined
      : {
          note: entry.note ?? '',
          occurredOn: entry.occurred_on,
          payeeRef: entry.payee?.ref ?? '',
          accountRef: moneyLeg?.account_ref ?? '',
          lines: categoryLegs.map((posting) => ({
            categoryRef: posting.account_ref,
            amount: formatMoney(posting.amount_minor, scale.units).absolute().toDecimal(),
          })),
        }

  // a currency is the transaction's, so the money leg is offered only accounts that hold it: the
  // picker never invites a USD entry onto an IDR balance, which no rule would refuse later
  const sameCurrency = accounts.filter((account) => account.currency === entry?.currency)
  const moneyAccounts = sameCurrency.filter((account) => isMoneyKind(account.kind))

  return {
    values,
    editable,
    incoming,
    moneyOptions: (moneyAccounts.length === 0
      ? accounts.filter((account) => isMoneyKind(account.kind))
      : moneyAccounts
    ).map((account) => ({ label: account.name, value: account.ref })),
    // the direction is the category's kind: an entry that brings money in picks from the income side
    categoryOptions: accounts
      .filter(
        (account) =>
          isCategoryKind(account.kind) &&
          !account.archived &&
          (account.kind === 'income') === incoming,
      )
      .map((account) => ({ label: account.name, value: account.ref })),
    payeeOptions: [
      { label: t('entry.composeForm.noPayee'), value: '' },
      ...payees.map((payee) => ({ label: payee.name, value: payee.ref })),
    ],
  }
}
