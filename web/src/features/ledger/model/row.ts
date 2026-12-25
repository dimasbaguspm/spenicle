import type { Entry } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import { accountName, isCategoryKind, isMoneyKind, type AccountIndex } from '@/shared/lib/account'

/** One entry, already answered: the day, the label, the category and the signed figure. */
export type EntryRow = {
  ref: string
  iso: string
  day: string
  title: string
  note: string
  category: string
  account: string
  /** the other money account of a transfer: the register says where the money went, never its mirror */
  counterparty: string
  amount: string
  /** the signed base-currency figure, so a month can add its rows up without re-reading postings */
  baseMinor: string
  outgoing: boolean
  isReversed: boolean
  isReconciled: boolean
  /** one side of a reversal pair: the book nets it to zero, so no statement can match it alone */
  isPair: boolean
  /** the glyph the money account's kind wears, so a row reads before it is read */
  kind: string | undefined
  /** where it came from: manual, share, email, statement, recurring, adjustment */
  source: string
}

/** A reversal pair counts on neither side of the reconciled figures, so neither side is tickable. */
export function isReversalPair(entry: Entry): boolean {
  return entry.reversed_at !== undefined || (entry.reversal_of_ref ?? '') !== ''
}

/** the payee is what a reader recognises, the note is why: one line holds both when it has them. */
function entryTitle(entry: Entry): string {
  const payee = entry.payee?.name
  const note = entry.note === undefined || entry.note === '' ? undefined : entry.note

  if (payee === undefined || payee === '') {
    return note ?? absent
  }

  return note === undefined ? payee : `${payee}: ${note}`
}

/**
 * The categories one entry paid for. A split cannot name them all in a register cell, so the first
 * one carries the row and the count says the rest exist: a column that shows one of two is wrong,
 * a column that says `+1` is short.
 */
function categoryLabel(names: readonly string[]): string {
  const [first, ...rest] = names.filter((name) => name !== '')

  if (first === undefined) {
    return ''
  }

  return rest.length === 0 ? first : `${first} +${rest.length}`
}

/** One category leg of an entry, as the register shows it when a split is expanded. */
export type EntryLineRow = {
  ref: string
  name: string
  amount: string
  outgoing: boolean
  /** the line's whole-percent share of the entry, so a split reads as proportions and not only figures */
  share: number
}

/**
 * The lines behind one row, in the order they were posted: a plain entry has one, a split has
 * several. Only category legs are lines — the payment leg is already the row's own amount, so
 * repeating it would double the figure a reader is looking at.
 */
export function entryLines(
  entry: Entry,
  accounts: AccountIndex,
  scale: MoneyScale,
): EntryLineRow[] {
  const legs = (entry.postings ?? []).filter((posting) =>
    isCategoryKind(accounts.get(posting.account_ref)?.kind),
  )
  const total = legs.reduce((sum, posting) => {
    const minor = BigInt(posting.amount_minor)

    return sum + (minor < 0n ? -minor : minor)
  }, 0n)

  return legs.map((posting) => {
    const account = accounts.get(posting.account_ref)
    const minor = BigInt(posting.amount_minor)
    const size = minor < 0n ? -minor : minor
    // half away from zero, the same rule the ledger rounds money with
    const share = total === 0n ? 0 : Number((size * 100n + total / 2n) / total)

    return {
      ref: posting.account_ref,
      name: accountName(account),
      amount: formatMoney(posting.base_amount_minor ?? posting.amount_minor, scale.units)
        .absolute()
        .toDisplay(),
      outgoing: account?.kind === 'expense',
      share,
    }
  })
}

/**
 * One call answers every question a register line asks. Reading the sign off the money side is
 * what keeps an expense negative, so no screen compares a field to decide how a row looks.
 */
export function entryRow(
  entry: Entry,
  accounts: AccountIndex,
  scale: MoneyScale,
  focus?: string,
): EntryRow {
  const postings = entry.postings ?? []
  const moneyLegs = postings.filter((posting) =>
    isMoneyKind(accounts.get(posting.account_ref)?.kind),
  )
  // an account page is about one account: its own leg is the row, even when the other leg is money
  // too. Without one, the leg the money left is the row, so a transfer always reads source → target.
  const moneySide =
    moneyLegs.find((posting) => posting.account_ref === focus) ??
    moneyLegs.find((posting) => formatMoney(posting.amount_minor, scale.units).isNegative()) ??
    moneyLegs[0]
  const otherSide = moneyLegs.find((posting) => posting !== moneySide)
  const categoryLegs = postings.filter((posting) =>
    isCategoryKind(accounts.get(posting.account_ref)?.kind),
  )
  // a category page is about the share that landed in it, not the payment: a split has one money
  // leg and several shares, and showing the payment in each of them would double the spending
  const focusLeg =
    focus === undefined ? undefined : postings.find((posting) => posting.account_ref === focus)
  const focusKind = focusLeg === undefined ? undefined : accounts.get(focusLeg.account_ref)?.kind
  const shown = focusLeg ?? moneySide ?? postings[0]
  const baseFigure = formatMoney(
    shown?.base_amount_minor ?? shown?.amount_minor ?? '0',
    scale.units,
  )
  const moneyAccount = moneySide === undefined ? undefined : accounts.get(moneySide.account_ref)

  return {
    ref: entry.ref,
    iso: entry.occurred_on,
    day: formatDate(entry.occurred_on, DateFormat.Day),
    title: entryTitle(entry),
    note: entry.note ?? '',
    category: categoryLabel(
      categoryLegs.map((posting) => accountName(accounts.get(posting.account_ref))),
    ),
    account: moneyAccount === undefined ? absent : accountName(moneyAccount),
    counterparty: otherSide === undefined ? '' : accountName(accounts.get(otherSide.account_ref)),
    amount: baseFigure.absolute().toDisplay(),
    baseMinor: shown?.base_amount_minor ?? shown?.amount_minor ?? '0',
    // a category page reads its own kind, not the posting's sign: an expense line is money out of
    // that category and an income line is money in, whichever side of the entry carried the cash
    outgoing: isCategoryKind(focusKind) ? focusKind === 'expense' : baseFigure.isNegative(),
    isReversed: entry.reversed_at !== undefined,
    isReconciled: entry.reconciled_at !== undefined,
    isPair: isReversalPair(entry),
    kind: moneyAccount?.kind,
    source: entry.source,
  }
}
