import { Schema } from 'effect'
import type { Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import type { Account, Payee, RecurringCreate, RecurringPatch, RecurringRule } from '@/api/types'
import { Field } from '@/components/primitives/field'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { Text } from '@/components/primitives/text'
import { DateField, MoneyField, SelectField, TextField } from '@/components/primitives/form'
import { useFormProvider } from '@/components/primitives/form/use-form-provider'
import { formatMoney, parseMoney } from '@/lib/money'
import { directions, isCategoryKind, isMoneyKind } from '@/lib/account'

import { OccurrenceList } from './occurrence-list'
import { lastMinor, splitMinor } from './split'

export const recurringForm = Schema.Struct({
  payeeRef: Schema.NonEmptyString,
  categoryRef: Schema.String,
  accountRef: Schema.NonEmptyString,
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
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'the form is not valid'

    return { values: {}, errors: { root: { type: 'validate', message } } }
  }
}

/** The two ways to say what a rule costs: one figure per occurrence, or a total to divide. */
export const valueModes = [
  { label: 'Amount each', value: 'amount' },
  { label: 'Total split', value: 'total' },
] as const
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
  units,
}: {
  accounts: readonly Account[]
  payees: readonly Payee[]
  units: number
}) {
  const { t } = useTranslation()
  const form = useFormProvider<RecurringFormValues>()
  const categoryRef = form.watch('categoryRef')
  const cadence = form.watch('cadence')
  const nextDueOn = form.watch('nextDueOn')
  const mode = form.watch('mode') === 'total' ? 'total' : 'amount'
  const total = form.watch('total')
  const times = Number(form.watch('times') === '' ? '0' : form.watch('times'))
  const split =
    mode === 'total' && total.trim() !== '' && times > 1 ? parseMoney(total, units) : undefined

  const categories = accounts.filter((account) => isCategoryKind(account.kind) && !account.archived)
  const income = accounts.find((account) => account.ref === categoryRef)?.kind === 'income'

  const categoryOptions = [
    { label: 'No category', value: '' },
    ...categories.map((account) => ({ label: account.name, value: account.ref })),
  ]

  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind))
    .map((account) => ({ label: account.name, value: account.ref }))

  const kinds = directions.map((direction) => ({
    value: direction.value,
    label: t(direction.key),
  }))

  return (
    <>
      <Field label="Kind">
        <SegmentGroup
          block
          value={income ? 'income' : 'expense'}
          options={kinds}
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
      <Field label="What it costs">
        <SegmentGroup
          block
          value={mode}
          options={[...valueModes]}
          onValueChange={(next) => {
            form.setValue('mode', next, { shouldDirty: true })
          }}
        />
      </Field>

      {mode === 'total' ? (
        <MoneyField<RecurringFormValues> name="total" label="Total" placeholder="the whole bill" />
      ) : (
        <MoneyField<RecurringFormValues> name="amount" label="Amount" placeholder="0" />
      )}

      <TextField<RecurringFormValues>
        name="times"
        label="Times"
        placeholder={mode === 'total' ? 'how many' : 'forever'}
        inputMode="numeric"
      />

      {split === undefined ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          {`${times} times: ${String(times - 1)} at ${formatMoney(splitMinor(split.toMinor(), times), units).toDisplay()} and the last at ${formatMoney(lastMinor(split.toMinor(), times), units).toDisplay()}`}
        </Text>
      )}
      <SelectField<RecurringFormValues> name="cadence" label="Every" options={cadenceOptions} />
      <DateField<RecurringFormValues> name="nextDueOn" label="First due" />
      <OccurrenceList cadence={cadence} first={nextDueOn} times={times} />
    </>
  )
}

/**
 * The form's values as the create body. A total and a count turn into the per-occurrence figure the
 * rule stores; without them the typed amount stands alone. The day of the month only rides along
 * when the cadence has one.
 */
export function recurringBody(
  values: RecurringFormValues,
  currency: string,
  units: number,
): RecurringCreate | undefined {
  const times = Number(values.times.trim() === '' ? '0' : values.times)
  const splitting = values.mode === 'total'
  const total = splitting ? parseMoney(values.total, units) : undefined

  // a split needs a count to divide by; a bare amount stands on its own and may repeat forever
  if (splitting && (total === undefined || times < 2)) {
    return undefined
  }

  const amount =
    total === undefined
      ? parseMoney(values.amount, units).toMinor()
      : splitMinor(total.toMinor(), times)

  if (BigInt(amount) <= 0n) {
    return undefined
  }

  return {
    payee_ref: values.payeeRef,
    account_ref: values.accountRef,
    amount_minor: amount,
    currency,
    cadence: values.cadence,
    next_due_on: values.nextDueOn,
    ...(values.categoryRef === '' ? {} : { category_ref: values.categoryRef }),
    ...(times < 2 ? {} : { occurrences: times }),
    ...(total === undefined ? {} : { total_minor: total.toMinor() }),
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
    mode: rule.total_minor === undefined ? 'amount' : 'total',
    amount: formatMoney(rule.amount_minor, units).toDecimal(),
    total: rule.total_minor === undefined ? '' : formatMoney(rule.total_minor, units).toDecimal(),
    times: rule.occurrences > 0 ? String(rule.occurrences) : '',
    cadence: rule.cadence,
    nextDueOn: rule.next_due_on,
  }
}
