import { Schema } from 'effect'
import type { Resolver } from 'react-hook-form'

import type { RecurringCreate, RecurringPatch, RecurringRule } from '@/shared/api/types'
import { invalidFormKey } from '@/shared/lib/form-error'
import { formatMoney, parseMoney } from '@/shared/lib/money'

import { lastMinor, splitMinor } from './split'

export const recurringForm = Schema.Struct({
  payeeRef: Schema.NonEmptyString,
  categoryRef: Schema.String,
  accountRef: Schema.NonEmptyString,
  currency: Schema.String.pipe(Schema.check(Schema.isPattern(/^[A-Z]{3}$/))),
  mode: Schema.NonEmptyString,
  amount: Schema.String,
  total: Schema.String,
  times: Schema.String,
  cadence: Schema.NonEmptyString,
  nextDueOn: Schema.String.pipe(Schema.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/))),
})

export type RecurringFormValues = typeof recurringForm.Type

export const recurringResolver: Resolver<RecurringFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(recurringForm)(values), errors: {} }
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

function splitCost(values: RecurringFormValues, units: number) {
  const times = Number(values.times.trim() === '' ? '0' : values.times)
  const splitting = values.mode === 'total'
  const total = splitting ? parseMoney(values.total, units) : undefined

  if (splitting && (total === undefined || times < 2)) {
    return
  }

  const amount =
    total === undefined
      ? parseMoney(values.amount, units).toMinor()
      : splitMinor(total.toMinor(), times)

  if (BigInt(amount) <= 0n) {
    return
  }

  return { times, splitting, total, amount }
}

/** The form's values as the create body: a split divides a total, a bare amount stands alone. */
export function recurringBody(
  values: RecurringFormValues,
  units: number,
): RecurringCreate | undefined {
  const cost = splitCost(values, units)

  if (cost === undefined) {
    return undefined
  }

  return {
    payee_ref: values.payeeRef,
    account_ref: values.accountRef,
    amount_minor: cost.amount,
    currency: values.currency,
    cadence: values.cadence,
    next_due_on: values.nextDueOn,
    ...(values.categoryRef === '' ? {} : { category_ref: values.categoryRef }),
    ...(cost.times < 2 ? {} : { occurrences: cost.times }),
    ...(cost.total === undefined ? {} : { total_minor: cost.total.toMinor() }),
    ...(values.cadence === 'monthly'
      ? { day_of_month: Number(values.nextDueOn.slice(8, 10)) }
      : {}),
  }
}

/** What an edit may change: the schedule and cost, never the payee, the account or the category. */
export function recurringPatch(
  values: RecurringFormValues,
  units: number,
): RecurringPatch | undefined {
  const cost = splitCost(values, units)

  if (cost === undefined) {
    return undefined
  }

  const schedule: RecurringPatch = {
    cadence: values.cadence,
    next_due_on: values.nextDueOn,
    ...(values.cadence === 'monthly'
      ? { day_of_month: Number(values.nextDueOn.slice(8, 10)) }
      : {}),
  }

  if (cost.total !== undefined) {
    return {
      ...schedule,
      occurrences: cost.times,
      total_minor: cost.total.toMinor(),
    }
  }

  return {
    ...schedule,
    amount_minor: cost.amount,
    ...(cost.times >= 2 ? { occurrences: cost.times } : {}),
  }
}

/** The form as an existing rule fills it, so an edit starts where the rule is. */
export function recurringValues(rule: RecurringRule, units: number): RecurringFormValues {
  return {
    payeeRef: rule.payee_ref,
    categoryRef: rule.category_ref ?? '',
    accountRef: rule.account_ref,
    currency: rule.currency,
    mode: rule.total_minor === undefined ? 'amount' : 'total',
    amount: formatMoney(rule.amount_minor, units).toDecimal(),
    total: rule.total_minor === undefined ? '' : formatMoney(rule.total_minor, units).toDecimal(),
    times: rule.occurrences > 0 ? String(rule.occurrences) : '',
    cadence: rule.cadence,
    nextDueOn: rule.next_due_on,
  }
}

export { lastMinor, splitMinor }
