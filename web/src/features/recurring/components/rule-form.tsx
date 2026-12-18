import { Schema } from 'effect'
import { invalidFormKey } from '@/shared/lib/form-error'
import type { Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import type {
  Account,
  Payee,
  RecurringCreate,
  RecurringPatch,
  RecurringRule,
} from '@/shared/api/types'
import { Field } from '@/shared/ui/primitives/field'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { Text } from '@/shared/ui/primitives/text'
import { DateField, MoneyField, SelectField, TextField } from '@/shared/ui/primitives/form'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { formatMoney, parseMoney } from '@/shared/lib/money'
import { directions, isCategoryKind, isMoneyKind } from '@/shared/lib/account'

import { OccurrenceList } from './occurrence-list'
import { lastMinor, splitMinor } from '../model/split'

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
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

/** The two ways to say what a rule costs: one figure per occurrence, or a total to divide. */
type ValueModeKey = 'recurring.form.each' | 'recurring.form.split'
type CadenceKey =
  | 'recurring.cadence.monthly'
  | 'recurring.cadence.weekly'
  | 'recurring.cadence.yearly'
  | 'recurring.cadence.daily'

/** The two ways to say what a rule costs, and the four cadences: values, with the words in the catalog. */
export const valueModes: readonly { key: ValueModeKey; value: string }[] = [
  { key: 'recurring.form.each', value: 'amount' },
  { key: 'recurring.form.split', value: 'total' },
] as const

export const cadenceOptions: readonly { key: CadenceKey; value: string }[] = [
  { key: 'recurring.cadence.monthly', value: 'monthly' },
  { key: 'recurring.cadence.weekly', value: 'weekly' },
  { key: 'recurring.cadence.yearly', value: 'yearly' },
  { key: 'recurring.cadence.daily', value: 'daily' },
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
    { label: t('recurring.form.noCategory'), value: '' },
    ...categories.map((account) => ({ label: account.name, value: account.ref })),
  ]

  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind))
    .map((account) => ({ label: account.name, value: account.ref }))

  const kinds = directions.map((direction) => ({
    value: direction.value,
    label: t(direction.key),
  }))
  const modes = valueModes.map((option) => ({ value: option.value, label: t(option.key) }))
  const cadences = cadenceOptions.map((option) => ({
    value: option.value,
    label: t(option.key),
  }))

  return (
    <>
      <Field label={t('recurring.form.kind')}>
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
        label={t('recurring.form.category')}
        options={categoryOptions}
      />
      <SelectField<RecurringFormValues>
        name="payeeRef"
        label={income ? t('recurring.form.receivedFrom') : t('recurring.form.paidTo')}
        options={payees.map((payee) => ({ label: payee.name, value: payee.ref }))}
        placeholder={t('recurring.form.pickPayee')}
      />
      <SelectField<RecurringFormValues>
        name="accountRef"
        label={income ? t('recurring.form.paidInto') : t('recurring.form.paidFrom')}
        options={accountOptions}
        placeholder={t('recurring.form.pickAccount')}
      />
      <Field label={t('recurring.form.cost')}>
        <SegmentGroup
          block
          value={mode}
          options={modes}
          onValueChange={(next) => {
            form.setValue('mode', next, { shouldDirty: true })
          }}
        />
      </Field>

      {mode === 'total' ? (
        <MoneyField<RecurringFormValues>
          name="total"
          label={t('recurring.form.total')}
          placeholder={t('recurring.form.totalPlaceholder')}
        />
      ) : (
        <MoneyField<RecurringFormValues>
          name="amount"
          label={t('recurring.form.amount')}
          placeholder="0"
        />
      )}

      <TextField<RecurringFormValues>
        name="times"
        label={t('recurring.form.times')}
        placeholder={
          mode === 'total'
            ? t('recurring.form.timesPlaceholderTotal')
            : t('recurring.form.timesPlaceholderForever')
        }
        inputMode="numeric"
      />

      {split === undefined ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          {t('recurring.form.splitNote', {
            count: times,
            first: times - 1,
            each: formatMoney(splitMinor(split.toMinor(), times), units).toDisplay(),
            last: formatMoney(lastMinor(split.toMinor(), times), units).toDisplay(),
          })}
        </Text>
      )}
      <SelectField<RecurringFormValues>
        name="cadence"
        label={t('recurring.form.cadence')}
        options={cadences}
      />
      <DateField<RecurringFormValues> name="nextDueOn" label={t('recurring.form.firstDue')} />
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
