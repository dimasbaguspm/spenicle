import { Schema } from 'effect'
import { invalidFormKey } from '@/shared/lib/form-error'
import type { FieldErrors, Resolver } from 'react-hook-form'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { parseMoney, scaleForCurrency, type MoneyAmount, type MoneyScale } from '@/shared/lib/money'

/**
 * One entry is a payment and the categories it paid for, or a transfer between two of the
 * person's own accounts. The form holds the type, the money side and the lines, so the total is
 * derived rather than a second field that could disagree.
 */
export const entryTypes = ['expense', 'income', 'transfer'] as const
export type EntryType = (typeof entryTypes)[number]

export const EntryLine = Schema.Struct({
  categoryRef: Schema.String,
  amount: Schema.String,
})

export const EntryForm = Schema.Struct({
  type: Schema.Literals(entryTypes),
  note: Schema.String,
  occurredOn: Schema.String.pipe(Schema.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/))),
  accountRef: Schema.NonEmptyString,
  toAccountRef: Schema.String,
  payeeRef: Schema.String,
  currency: Schema.String.pipe(Schema.check(Schema.isPattern(/^[A-Z]{3}$/))),
  lines: Schema.Array(EntryLine),
  baseTotal: Schema.optionalKey(Schema.String),
  fxRate: Schema.optionalKey(Schema.String),
})

export type EntryLineValues = typeof EntryLine.Type
export type EntryFormValues = typeof EntryForm.Type

/**
 * The order a person fills an expense or income: the type, what it was, who it was with, the
 * categories it paid for, the account it touched, and which day. A transfer reads type, from, to,
 * amount, note, day. Every form that writes an entry reads these two lists.
 */
export const entryFieldOrder = [
  'type',
  'note',
  'payee',
  'currency',
  'lines',
  'account',
  'day',
] as const

export const transferFieldOrder = [
  'type',
  'account',
  'toAccount',
  'currency',
  'lines',
  'note',
  'day',
] as const

export type EntryField = (typeof entryFieldOrder)[number]
export type TransferField = (typeof transferFieldOrder)[number]

/**
 * What a form starts as: one empty line, and nothing picked unless the screen has a reason to pick
 * it. A split is that list plus a line, never a different screen.
 */
export const emptyEntryForm = (
  day = formatDate(new Date(), DateFormat.Iso),
  first: {
    type?: EntryType | undefined
    accountRef?: string | undefined
    categoryRef?: string | undefined
    currency?: string | undefined
  } = {},
): EntryFormValues => ({
  type: first.type ?? 'expense',
  occurredOn: day,
  note: '',
  payeeRef: '',
  accountRef: first.accountRef ?? '',
  toAccountRef: '',
  currency: first.currency ?? '',
  lines: [{ categoryRef: first.categoryRef ?? '', amount: '' }],
})

/** What the typed lines add up to, without ever leaving the integers. */
export function linesTotal(lines: readonly EntryLineValues[], units: number): MoneyAmount {
  return lines.reduce(
    (sum, line) => sum.add(parseMoney(line.amount, units)),
    parseMoney('0', units),
  )
}

/** The persisted draft merged over the fresh form, with the base currency when it has none. */
export function withEntryDraft(
  base: EntryFormValues,
  draft: Partial<EntryFormValues> | null,
  currency: string,
): EntryFormValues {
  return { ...base, ...draft, currency: draft?.currency || currency }
}

/** What the form sends: the chosen currency and the postings at its own minor units. */
export function entryPayload(
  values: EntryFormValues,
  base: MoneyScale,
): { currency: string; postings: { account_ref: string; amount_minor: string }[] } {
  const scale = scaleForCurrency(values.currency || base.currency, base)

  return { currency: scale.currency, postings: entryPostings(values, scale.units) }
}

/**
 * The postings the form becomes: every line on its category and one money leg that carries their
 * sum, or two money legs for a transfer. An expense is positive on the category side, an income is
 * negative there, and the money leg is always the opposite — which keeps both sums at zero.
 */
export function entryPostings(
  values: EntryFormValues,
  units: number,
): { account_ref: string; amount_minor: string }[] {
  const amounts = values.lines.map((line) => parseMoney(line.amount, units))
  const total = linesTotal(values.lines, units)

  if (values.type === 'transfer') {
    return [
      { account_ref: values.accountRef, amount_minor: total.negate().toMinor() },
      { account_ref: values.toAccountRef, amount_minor: total.toMinor() },
    ]
  }

  const income = values.type === 'income'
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
  const transfer = values.type === 'transfer'

  if (transfer) {
    const amount = lines[0]?.amount ?? ''

    if (!amountIsPositive(amount)) {
      lineErrors[0] = { amount: { type: 'required', message: 'form.pickAmount' } }
      errors.lines = lineErrors
    }
  } else {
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
  }

  if (values.accountRef === '') {
    errors.accountRef = { type: 'required', message: 'form.pickAccount' }
  }

  if (transfer) {
    if (values.toAccountRef === '') {
      errors.toAccountRef = { type: 'required', message: 'form.pickToAccount' }
    } else if (values.toAccountRef === values.accountRef) {
      errors.toAccountRef = { type: 'validate', message: 'form.sameAccount' }
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.occurredOn)) {
    errors.occurredOn = { type: 'validate', message: 'form.pickDay' }
  }

  if (!/^[A-Z]{3}$/.test(values.currency)) {
    errors.currency = { type: 'validate', message: 'form.pickCurrency' }
  }

  if (
    values.fxRate !== undefined &&
    (!amountIsPositive(values.baseTotal ?? '') ||
      !/^[0-9]+(\.[0-9]+)?$/.test(values.fxRate) ||
      !/[1-9]/.test(values.fxRate))
  ) {
    errors.baseTotal = { type: 'validate', message: 'form.pickConvertedTotal' }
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
