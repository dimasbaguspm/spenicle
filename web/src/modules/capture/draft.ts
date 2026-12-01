import type { Account, Payee } from '@/api/types'
import { isCategoryKind, isMoneyKind } from '@/lib/account'
import { emptyEntryForm, type EntryFormValues } from '@/lib/entry-form'
import { formatMoney } from '@/lib/money'

/**
 * What the rail answered, as `draft_json` carries it: the whole report result, `data` included.
 * Everything here is a suggestion for the review form, so a field the rail could not read stays
 * empty rather than becoming a guess a person has to notice and undo.
 */
export type Draft = {
  merchant: string
  occurredOn: string
  currency: string
  totalMinor: string
  paymentMethod: string
  reference: string
  /** the line items as the document printed them, so the note can hold what was bought */
  items: readonly string[]
  /** a refund is money in: the document's own sign decides the form's direction */
  income: boolean
  valid: boolean
  violations: readonly string[]
}

/** The rail's answer is text or nothing, and every call site wants a string. */
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

type RawResult = {
  data?: unknown
  valid?: unknown
  violations?: readonly { pointer?: unknown; error?: unknown }[]
}

/** an integer in minor units, or nothing: a grouped or decimal figure is refused, not rounded */
const minorOf = (value: unknown): string => {
  const raw = text(value)

  return /^-?\d+$/.test(raw) ? raw : ''
}

const violationOf = (row: { pointer?: unknown; error?: unknown }): string =>
  [text(row.pointer), text(row.error)].filter((part) => part !== '').join(' ')

export function parseDraft(json: string | undefined): Draft | undefined {
  if (json === undefined || json === '') {
    return undefined
  }

  let raw: RawResult

  try {
    raw = JSON.parse(json) as RawResult
  } catch {
    return undefined
  }

  if (raw.data === null || typeof raw.data !== 'object') {
    return undefined
  }

  const row = raw.data as Record<string, unknown>
  const items = Array.isArray(row.items) ? row.items : []

  return {
    merchant: text(row.merchant),
    items: items
      .map((item) => {
        const line = (item ?? {}) as Record<string, unknown>
        const name = text(line.description)
        const quantity = typeof line.quantity === 'number' ? line.quantity : 1

        return name === '' ? '' : quantity > 1 ? `${name} x${quantity}` : name
      })
      .filter((line) => line !== ''),
    income: text(row.total).startsWith('-'),
    occurredOn: text(row.occurred_on),
    currency: text(row.currency).toUpperCase(),
    totalMinor: minorOf(row.total),
    paymentMethod: text(row.payment_method),
    reference: text(row.reference),
    valid: raw.valid !== false,
    violations: (raw.violations ?? [])
      .map((entry) => violationOf(entry))
      .filter((line) => line !== ''),
  }
}

/** a day the ledger can carry: an ISO calendar day, never a timestamp */
const dayOf = (value: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '')

const folded = (value: string): string => value.toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * The payee the rail named, when the instance already knows that name. A merchant nobody saved is
 * not invented here: approving would have to create a row, and that is the ledger's decision.
 */
function payeeOf(merchant: string, payees: readonly Payee[]): Payee | undefined {
  if (merchant === '') {
    return undefined
  }

  return payees.find((payee) => folded(payee.name) === folded(merchant))
}

/**
 * The account a payment method names, longest name first: "BCA Debit" is BCA, and "Kartu BCA" is
 * BCA too, but a bare "Cash" does not swallow "Cashback Card".
 */
function accountOf(method: string, accounts: readonly Account[]): Account | undefined {
  if (method === '') {
    return undefined
  }

  // a receipt prints the local word for cash, and an account is named in English or not at all:
  // "TUNAI" and "KONTAN" are the two Indonesian ones a household here will meet
  const haystack = /\b(tunai|kontan)\b/.test(folded(method)) ? 'cash' : folded(method)

  return [...accounts]
    .filter((account) => account.kind === 'asset' && !account.archived)
    .toSorted((left, right) => right.name.length - left.name.length)
    .find((account) => haystack.includes(folded(account.name)))
}

export type DraftPrefill = {
  amount?: string
  occurredOn?: string
  payeeRef?: string
  accountRef?: string
  categoryRef?: string
  note?: string
}

/** what was bought, or who sold it: the note the entry keeps once the form is confirmed */
const noteOf = (draft: Draft): string => {
  const lines = draft.items.slice(0, 6).join(', ')

  return lines === '' ? draft.merchant : lines.slice(0, 300)
}

/**
 * What the form starts with when a rail answered. The amount is only applied when the document is
 * already in the instance's currency: a foreign total needs a rate, and the form has no field for
 * one, so it is left for the person to price instead of being converted behind their back.
 */
export function draftPrefill(
  draft: Draft | undefined,
  context: {
    accounts: readonly Account[]
    payees: readonly Payee[]
    currency: string
    units: number
  },
): DraftPrefill {
  if (draft === undefined) {
    return {}
  }

  const payee = payeeOf(draft.merchant, context.payees)
  const account = accountOf(draft.paymentMethod, context.accounts)
  const category = context.accounts.find(
    (row) => row.ref === (payee?.default_category_ref ?? '') && !row.archived,
  )
  const sameCurrency = draft.currency === '' || draft.currency === context.currency

  return {
    ...(draft.totalMinor !== '' && sameCurrency
      ? { amount: formatMoney(draft.totalMinor.replace(/^-/, ''), context.units).toDecimal() }
      : {}),
    ...(dayOf(draft.occurredOn) === '' ? {} : { occurredOn: dayOf(draft.occurredOn) }),
    ...(payee === undefined ? {} : { payeeRef: payee.ref }),
    ...(account === undefined ? {} : { accountRef: account.ref }),
    ...(category === undefined ? {} : { categoryRef: category.ref }),
    ...(noteOf(draft) === '' ? {} : { note: noteOf(draft) }),
  }
}

/** The panel above the form: what was read, so a person verifies a figure instead of typing it. */
export function draftFacts(
  draft: Draft | undefined,
  unitsOf: (code: string) => number,
  currency: string,
): { label: string; value: string }[] {
  if (draft === undefined) {
    return []
  }

  const total =
    draft.totalMinor === ''
      ? ''
      : formatMoney(draft.totalMinor, unitsOf(draft.currency)).toDisplay(draft.currency)
  const foreign = draft.currency !== '' && draft.currency !== currency

  return [
    { label: 'Merchant', value: draft.merchant },
    { label: 'Day', value: draft.occurredOn },
    { label: 'Total', value: foreign ? `${total} (not in ${currency})` : total },
    { label: 'Paid with', value: draft.paymentMethod },
    { label: 'Reference', value: draft.reference },
  ].filter((row) => row.value !== '')
}

/** The categories and accounts a draft may pick from, and the income account its kind implies. */
export function draftChoices(accounts: readonly Account[]) {
  return {
    categoryOptions: accounts
      .filter((account) => isCategoryKind(account.kind) && !account.archived)
      .map((account) => ({ label: account.name, value: account.ref })),
    accountOptions: accounts
      .filter((account) => isMoneyKind(account.kind) && !account.archived)
      .map((account) => ({ label: `${account.name} (${account.kind})`, value: account.ref })),
    incomeRef: accounts.find((account) => account.kind === 'income')?.ref,
  }
}

/** The form's own starting value: what the rail read, what is left of the raw text, and the kind. */
export function draftDefaults({
  draft,
  read,
  choices,
  rawText,
}: {
  draft: Draft | undefined
  read: Partial<EntryFormValues>
  choices: ReturnType<typeof draftChoices>
  rawText: string | undefined
}): EntryFormValues {
  const income = draft?.income === true

  return {
    ...emptyEntryForm(undefined, {
      accountRef: choices.accountOptions[0]?.value,
      categoryRef: income ? choices.incomeRef : choices.categoryOptions[0]?.value,
    }),
    ...read,
    ...(income && choices.incomeRef !== undefined ? { categoryRef: choices.incomeRef } : {}),
    ...(read.note === undefined ? { note: rawText ?? '' } : {}),
  }
}
