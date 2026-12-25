import type { Account, Entry } from '@/shared/api/types'
import { entryPostings, type EntryFormValues } from '@/shared/lib/entry-form'
import { accountIndex, isCategoryKind, isMoneyKind } from '@/shared/lib/account'
import { scaleForCurrency, formatMoney, type MoneyScale } from '@/shared/lib/money'

/**
 * The fields a client may type into the edit form, as the form itself holds them. A split is the
 * same list of lines a new entry has, and a transfer is the same type with two money accounts.
 */
export type EntryEditValues = EntryFormValues

type EditDraft = {
  /** the starting values, or undefined while the entry and the account index are not both here */
  values: EntryEditValues | undefined
  /** true when the entry is a plain category entry or a two-account transfer the form can move */
  editable: boolean
  /** the accounts the shared entry form may offer: same-currency money legs and live categories */
  accounts: Account[]
  /** the entry's own currency scale: its native amounts are never read at the base scale */
  scale: MoneyScale
}

/**
 * Everything the edit screen derives before a keystroke: the postings as lines or as a transfer,
 * whether the money is live, and the accounts the shared form may pick from. Pure, so the route is
 * the wiring and this is testable.
 */
export function editDraft({
  entry,
  accounts,
  scale,
}: {
  entry: Entry | undefined
  accounts: readonly Account[]
  scale: MoneyScale
}): EditDraft {
  const index = accountIndex(accounts)
  const postings = entry?.postings ?? []
  const entryScale =
    entry === undefined ? scale : scaleForCurrency(entry.currency || scale.currency, scale)
  const currency = entry?.currency || entryScale.currency
  const moneyLegs = postings.filter((posting) => isMoneyKind(index.get(posting.account_ref)?.kind))
  const categoryLegs = postings.filter((posting) =>
    isCategoryKind(index.get(posting.account_ref)?.kind),
  )

  // A transfer is exactly two money legs; a category entry is one money leg against at least one
  // category leg. Anything else keeps its money read-only and says why.
  const transfer = moneyLegs.length === 2 && categoryLegs.length === 0 && postings.length === 2
  const categoryEditable =
    moneyLegs.length === 1 &&
    categoryLegs.length >= 1 &&
    postings.length === moneyLegs.length + categoryLegs.length
  const editable = entry !== undefined && (transfer || categoryEditable)

  const moneyLeg = moneyLegs[0]
  const incoming = moneyLeg === undefined ? false : BigInt(moneyLeg.amount_minor) > 0n
  const outgoingLeg = moneyLegs.find((leg) => BigInt(leg.amount_minor) < 0n) ?? moneyLegs[0]
  const targetLeg =
    moneyLegs.find((leg) => BigInt(leg.amount_minor) > 0n) ??
    moneyLegs.find((leg) => leg !== outgoingLeg)
  const transferAmount =
    outgoingLeg === undefined
      ? '0'
      : formatMoney(
          (BigInt(outgoingLeg.amount_minor) < 0n
            ? -BigInt(outgoingLeg.amount_minor)
            : BigInt(outgoingLeg.amount_minor)
          ).toString(),
          entryScale.units,
        ).toDecimal()

  const values: EntryEditValues | undefined =
    entry === undefined
      ? undefined
      : transfer
        ? {
            type: 'transfer',
            note: entry.note ?? '',
            occurredOn: entry.occurred_on,
            payeeRef: entry.payee?.ref ?? '',
            accountRef: outgoingLeg?.account_ref ?? '',
            toAccountRef: targetLeg?.account_ref ?? '',
            currency,
            lines: [{ categoryRef: '', amount: transferAmount }],
          }
        : {
            type: incoming ? 'income' : 'expense',
            note: entry.note ?? '',
            occurredOn: entry.occurred_on,
            payeeRef: entry.payee?.ref ?? '',
            accountRef: moneyLeg?.account_ref ?? '',
            toAccountRef: '',
            currency,
            lines: categoryLegs.map((posting) => ({
              categoryRef: posting.account_ref,
              amount: formatMoney(posting.amount_minor, entryScale.units).absolute().toDecimal(),
            })),
          }

  // a currency is the transaction's, so the money leg is offered only accounts that hold it: the
  // picker never invites a USD entry onto an IDR balance, which no rule would refuse later
  const sameCurrency = accounts.filter((account) => account.currency === entry?.currency)
  const moneyAccounts = sameCurrency.filter((account) => isMoneyKind(account.kind))
  const money =
    moneyAccounts.length === 0
      ? accounts.filter((account) => isMoneyKind(account.kind))
      : moneyAccounts
  const categories = accounts.filter((account) => isCategoryKind(account.kind) && !account.archived)

  return {
    values,
    editable,
    accounts: [...money, ...categories],
    scale: entryScale,
  }
}

/** The postings an editable entry submits at the entry's own currency units, or nothing. */
export function editPostings(
  values: EntryFormValues,
  draft: Pick<EditDraft, 'editable' | 'scale'>,
): { account_ref: string; amount_minor: string }[] | undefined {
  return draft.editable ? entryPostings(values, draft.scale.units) : undefined
}
