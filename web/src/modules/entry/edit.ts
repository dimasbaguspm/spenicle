import type { Account, Entry, Payee } from '@/api/types'
import { accountIndex, isCategoryKind, isMoneyKind } from '@/lib/account'
import { formatMoney, type MoneyScale } from '@/lib/money'

/** The six things a client may type into the edit form, as the form itself holds them. */
export type EntryEditValues = {
  note: string
  occurredOn: string
  payeeRef: string
  amount: string
  accountRef: string
  categoryRef: string
}

type EditDraft = {
  /** the starting values, or undefined while the entry and the account index are not both here */
  values: EntryEditValues | undefined
  /** true when the entry is the two-leg shape the form may move money on */
  editable: boolean
  /** the money leg as it stands, kept so the submit can keep the entry's own direction */
  incoming: boolean
  moneyOptions: { label: string; value: string }[]
  categoryOptions: { label: string; value: string }[]
  payeeOptions: { label: string; value: string }[]
}

/**
 * Everything the edit screen derives before a keystroke: the two legs, whether the money is live,
 * and the three option lists. Pure, so the route is the wiring and this is testable.
 */
export function editDraft({
  entry,
  accounts,
  payees,
  scale,
}: {
  entry: Entry | undefined
  accounts: readonly Account[]
  payees: readonly Payee[]
  scale: MoneyScale
}): EditDraft {
  const index = accountIndex(accounts)
  const legs =
    entry === undefined
      ? undefined
      : {
          money: entry.postings.find((posting) =>
            isMoneyKind(index.get(posting.account_ref)?.kind),
          ),
          category: entry.postings.find((posting) =>
            isCategoryKind(index.get(posting.account_ref)?.kind),
          ),
        }

  // a two-leg entry is the shape every screen writes; anything else keeps its money read-only here
  const editable =
    entry !== undefined &&
    entry.postings.length === 2 &&
    legs?.money !== undefined &&
    legs.category !== undefined

  const values =
    entry === undefined
      ? undefined
      : {
          note: entry.note ?? '',
          occurredOn: entry.occurred_on,
          payeeRef: entry.payee?.ref ?? '',
          amount:
            legs?.category === undefined
              ? ''
              : formatMoney(legs.category.amount_minor, scale.units).absolute().toDecimal(),
          accountRef: legs?.money?.account_ref ?? '',
          categoryRef: legs?.category?.account_ref ?? '',
        }

  // a currency is the transaction's, so the money leg is offered only accounts that hold it: the
  // picker never invites a USD entry onto an IDR balance, which no rule would refuse later
  const sameCurrency = accounts.filter((account) => account.currency === entry?.currency)
  const moneyAccounts = sameCurrency.filter((account) => isMoneyKind(account.kind))

  const incoming = legs?.money === undefined ? false : BigInt(legs.money.amount_minor) > 0n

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
      { label: 'No payee', value: '' },
      ...payees.map((payee) => ({ label: payee.name, value: payee.ref })),
    ],
  }
}
