import { Schema } from 'effect'
import { invalidFormKey } from '@/shared/lib/form-error'
import type { FieldErrors, Resolver } from 'react-hook-form'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { parseMoney, type MoneyAmount } from '@/shared/lib/money'

/**
 * One entry is a payment and the categories it paid for. A plain coffee is one line; a receipt that
 * paid for groceries and parking is two, and the money still leaves one account. The form holds the
 * lines and nothing else, so the total is the sum rather than a second field that could disagree.
 */
export const EntryLine = Schema.Struct({
  categoryRef: Schema.NonEmptyString,
  amount: Schema.NonEmptyString,
})

export const EntryForm = Schema.Struct({
  note: Schema.String,
  occurredOn: Schema.String.pipe(Schema.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/))),
  accountRef: Schema.NonEmptyString,
  payeeRef: Schema.String,
  lines: Schema.Array(EntryLine),
})

export type EntryLineValues = typeof EntryLine.Type
export type EntryFormValues = typeof EntryForm.Type

/**
 * The order a person fills an entry in: what it was for, the lines it splits into, the words, who
 * and where, and which day. Every form that writes an entry reads this list, so typing one,
 * correcting one and confirming a capture ask the same questions in the same order.
 */
export const entryFieldOrder = ['kind', 'lines', 'note', 'payee', 'account', 'day'] as const

export type EntryField = (typeof entryFieldOrder)[number]

/**
 * What a form starts as: one empty line, and nothing picked unless the screen has a reason to pick
 * it. A split is that list plus a line, never a different screen.
 */
export const emptyEntryForm = (
  day = formatDate(new Date(), DateFormat.Iso),
  first: { accountRef?: string | undefined; categoryRef?: string | undefined } = {},
): EntryFormValues => ({
  occurredOn: day,
  note: '',
  payeeRef: '',
  accountRef: first.accountRef ?? '',
  lines: [{ categoryRef: first.categoryRef ?? '', amount: '' }],
})

/** What the typed lines add up to, without ever leaving the integers. */
export function linesTotal(lines: readonly EntryLineValues[], units: number): MoneyAmount {
  return lines.reduce(
    (sum, line) => sum.add(parseMoney(line.amount, units)),
    parseMoney('0', units),
  )
}

/**
 * The postings the form becomes: every line on its category, and one money leg that carries their
 * sum. An expense is positive on the category side, an income is negative there, and the money leg
 * is always the opposite — which is what keeps the two sums at zero.
 */
export function entryPostings(
  values: EntryFormValues,
  units: number,
  income: boolean,
): { account_ref: string; amount_minor: string }[] {
  const amounts = values.lines.map((line) => parseMoney(line.amount, units))
  const total = linesTotal(values.lines, units)
  const category = (amount: MoneyAmount): MoneyAmount => (income ? amount.negate() : amount)

  return [
    ...values.lines.map((line, index) => ({
      account_ref: line.categoryRef,
      amount_minor: category(amounts[index] ?? parseMoney('0', units)).toMinor(),
    })),
    { account_ref: values.accountRef, amount_minor: category(total).negate().toMinor() },
  ]
}

/** A figure a person typed, at the currency's scale: positive, and not nothing. */
function amountIsPositive(raw: string): boolean {
  const trimmed = raw.trim()

  return /^\d+(\.\d+)?$/.test(trimmed) && /[1-9]/.test(trimmed)
}

/**
 * The resolver says which line and which field is missing, not that the form is wrong: a form that
 * answers "the form is not valid" leaves a person hunting inputs for the one that is empty.
 */
export const entryResolver: Resolver<EntryFormValues> = (values) => {
  const errors: Record<string, unknown> = {}
  const lines = Array.isArray(values.lines) ? values.lines : []
  const lineErrors: Record<number, Record<string, { type: string; message: string }>> = {}

  if (lines.length === 0) {
    errors.lines = { type: 'validate', message: 'form.pickCategory' }
  }

  lines.forEach((line, index) => {
    if (line.categoryRef === '') {
      lineErrors[index] = {
        ...lineErrors[index],
        categoryRef: { type: 'required', message: 'form.pickCategory' },
      }
    }

    if (!amountIsPositive(line.amount)) {
      lineErrors[index] = {
        ...lineErrors[index],
        amount: { type: 'required', message: 'form.pickAmount' },
      }
    }
  })

  if (Object.keys(lineErrors).length > 0) {
    errors.lines = lineErrors
  }

  if (values.accountRef === '') {
    errors.accountRef = { type: 'required', message: 'form.pickAccount' }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.occurredOn)) {
    errors.occurredOn = { type: 'validate', message: 'form.pickDay' }
  }

  if (Object.keys(errors).length > 0) {
    return { values: {}, errors: errors as unknown as FieldErrors<EntryFormValues> }
  }

  try {
    return { values: Schema.decodeUnknownSync(EntryForm)(values), errors: {} }
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}
