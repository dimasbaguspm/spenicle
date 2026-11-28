import { Schema } from 'effect'
import type { Resolver } from 'react-hook-form'

import type { RecurringCreate, RecurringPatch } from '@/api/recurring'
import type { Account, Payee, RecurringRule } from '@/api/types'
import { Field } from '@/components/primitives/field'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { DateField, SelectField, TextField } from '@/components/ui/form'
import { useFormProvider } from '@/components/ui/form/use-form-provider'
import { formatMoney, parseMoney } from '@/lib/money'
import { directions, isCategoryKind, isMoneyKind } from '@/modules/account'

import { OccurrenceList } from './occurrence-list'

export const recurringForm = Schema.Struct({
  payeeRef: Schema.NonEmptyString,
  categoryRef: Schema.String,
  accountRef: Schema.NonEmptyString,
  amount: Schema.NonEmptyString,
  cadence: Schema.NonEmptyString,
  nextDueOn: Schema.String.pipe(Schema.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/))),
})

export type RecurringFormValues = typeof recurringForm.Type

export const recurringResolver: Resolver<RecurringFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(recurringForm)(values), errors: {} }
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'the form is not valid'

    return { values: {}, errors: { root: { type: 'validate', message } } }
  }
}

export const cadenceOptions = [
  { label: 'Every month', value: 'monthly' },
  { label: 'Every week', value: 'weekly' },
  { label: 'Every year', value: 'yearly' },
  { label: 'Every day', value: 'daily' },
]

/**
 * The seven fields a rule needs, in the order the entry form asks them: which way the money runs,
 * what for, who and where, how much, and when it happens again. The last line is the schedule read
 * back as four dates, because a cadence is only understood once it is seen.
 */
export function RecurringFields({
  accounts,
  payees,
}: {
  accounts: readonly Account[]
  payees: readonly Payee[]
}) {
  const form = useFormProvider<RecurringFormValues>()
  const categoryRef = form.watch('categoryRef')
  const cadence = form.watch('cadence')
  const nextDueOn = form.watch('nextDueOn')

  const categories = accounts.filter((account) => isCategoryKind(account.kind))
  const income = accounts.find((account) => account.ref === categoryRef)?.kind === 'income'

  const categoryOptions = [
    { label: 'No category', value: '' },
    ...categories.map((account) => ({ label: account.name, value: account.ref })),
  ]

  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind))
    .map((account) => ({ label: account.name, value: account.ref }))

  return (
    <>
      <Field label="Kind">
        <SegmentGroup
          block
          value={income ? 'income' : 'expense'}
          options={[...directions]}
          onValueChange={(next) => {
            form.setValue('categoryRef', categories.find((row) => row.kind === next)?.ref ?? '', {
              shouldDirty: true,
            })
          }}
        />
      </Field>

      <SelectField<RecurringFormValues>
        name="categoryRef"
        label="Category"
        options={categoryOptions}
      />
      <SelectField<RecurringFormValues>
        name="payeeRef"
        label={income ? 'Received from' : 'Paid to'}
        options={payees.map((payee) => ({ label: payee.name, value: payee.ref }))}
        placeholder="pick a payee"
      />
      <SelectField<RecurringFormValues>
        name="accountRef"
        label={income ? 'Paid into' : 'Paid from'}
        options={accountOptions}
        placeholder="pick an account"
      />
      <TextField<RecurringFormValues> name="amount" label="Amount" placeholder="0" />
      <SelectField<RecurringFormValues> name="cadence" label="Every" options={cadenceOptions} />
      <DateField<RecurringFormValues> name="nextDueOn" label="First due" />
      <OccurrenceList cadence={cadence} first={nextDueOn} />
    </>
  )
}

/** The form's values as the create body: minor units, and the day only when the cadence has one. */
export function recurringBody(
  values: RecurringFormValues,
  currency: string,
  units: number,
): RecurringCreate | undefined {
  const amount = parseMoney(values.amount, units)

  if (amount.sign() <= 0) {
    return undefined
  }

  return {
    payee_ref: values.payeeRef,
    account_ref: values.accountRef,
    amount_minor: amount.toMinor(),
    currency,
    cadence: values.cadence,
    next_due_on: values.nextDueOn,
    ...(values.categoryRef === '' ? {} : { category_ref: values.categoryRef }),
    ...(values.cadence === 'monthly'
      ? { day_of_month: Number(values.nextDueOn.slice(8, 10)) }
      : {}),
  }
}

/** What an edit may change: the schedule, never the payee, the account or the category. */
export function recurringPatch(values: RecurringFormValues, units: number): RecurringPatch {
  const amount = parseMoney(values.amount, units)

  return {
    cadence: values.cadence,
    next_due_on: values.nextDueOn,
    ...(amount.sign() > 0 ? { amount_minor: amount.toMinor() } : {}),
    ...(values.cadence === 'monthly'
      ? { day_of_month: Number(values.nextDueOn.slice(8, 10)) }
      : {}),
  }
}

/** The form as an existing rule fills it, so an edit starts where the rule is. */
export function recurringValues(rule: RecurringRule, units: number): RecurringFormValues {
  return {
    payeeRef: rule.payee_ref,
    categoryRef: rule.category_ref ?? '',
    accountRef: rule.account_ref,
    amount: formatMoney(rule.amount_minor, units).toDecimal(),
    cadence: rule.cadence,
    nextDueOn: rule.next_due_on,
  }
}
