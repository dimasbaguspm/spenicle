import { Schema } from 'effect'
import { invalidFormKey } from '@/lib/form-error'
import type { FieldErrors, Resolver } from 'react-hook-form'

import { DateFormat, formatDate } from '@/lib/date'

/**
 * One schema, two jobs: it is the form's value type and the parse that guards it. The rules mirror
 * the API's own validation tags: a real calendar day, a non-empty amount as a string of minor units,
 * and the refs that must name something. A payee is the one optional ref: an entry may be nobody's.
 */
export const EntryForm = Schema.Struct({
  amount: Schema.NonEmptyString,
  note: Schema.String,
  occurredOn: Schema.String.pipe(Schema.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/))),
  categoryRef: Schema.NonEmptyString,
  accountRef: Schema.NonEmptyString,
  payeeRef: Schema.String,
})

export type EntryFormValues = typeof EntryForm.Type

/**
 * The order a person fills an entry in, on the device this instance is being used from: what it
 * cost, whether it was money out or in, which category and words, who and where, and which day.
 *
 * Every form that writes an entry reads this list, so typing one, correcting one and confirming a
 * capture ask the same questions in the same order. A desk keeps the sentence order instead, because
 * the keyboard there is not the bottleneck and the amount is not the first thing a person reaches for.
 */
export const entryFieldOrder = [
  'amount',
  'kind',
  'category',
  'note',
  'payee',
  'account',
  'day',
] as const

export type EntryField = (typeof entryFieldOrder)[number]

export const entryFieldOrderDesk = [
  'kind',
  'category',
  'note',
  'payee',
  'account',
  'amount',
  'day',
] as const

/**
 * What a form starts as: nothing typed, and nothing picked unless the screen has a reason to pick it.
 * Typing an entry offers the first account and category because those are the two a person has just
 * been looking at; confirming a capture offers nothing, because a guess there is a thing to undo.
 */
export const emptyEntryForm = (
  day = formatDate(new Date(), DateFormat.Iso),
  first: { accountRef?: string | undefined; categoryRef?: string | undefined } = {},
): EntryFormValues => ({
  amount: '',
  note: '',
  occurredOn: day,
  categoryRef: first.categoryRef ?? '',
  accountRef: first.accountRef ?? '',
  payeeRef: '',
})

/**
 * The resolver says which field is missing, not that the form is wrong: a form that answers "the
 * form is not valid" leaves a person hunting six inputs for the one that is empty.
 */
export const entryResolver: Resolver<EntryFormValues> = (values) => {
  const errors: Record<string, { type: string; message: string }> = {}

  if (values.amount.trim() === '') {
    errors.amount = { type: 'required', message: 'form.pickAmount' }
  }

  if (values.categoryRef === '') {
    errors.categoryRef = { type: 'required', message: 'form.pickCategory' }
  }

  if (values.accountRef === '') {
    errors.accountRef = { type: 'required', message: 'form.pickAccount' }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.occurredOn)) {
    errors.occurredOn = { type: 'validate', message: 'form.pickDay' }
  }

  if (Object.keys(errors).length > 0) {
    return { values: {}, errors: errors as FieldErrors<EntryFormValues> }
  }

  try {
    return { values: Schema.decodeUnknownSync(EntryForm)(values), errors: {} }
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}
