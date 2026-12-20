import { Schema } from 'effect'
import type { Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import type { Account, Budget, BudgetCreate, BudgetPatch } from '@/shared/api/types'
import { invalidFormKey } from '@/shared/lib/form-error'
import { formatMoney, parseMoney } from '@/shared/lib/money'
import { MoneyField, SelectField } from '@/shared/ui/primitives/form'

export const budgetForm = Schema.Struct({
  accountRef: Schema.String.pipe(Schema.check(Schema.isMinLength(1))),
  amount: Schema.String.pipe(Schema.check(Schema.isMinLength(1))),
})

export type BudgetFormValues = typeof budgetForm.Type

export const budgetResolver: Resolver<BudgetFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(budgetForm)(values), errors: {} }
  } catch {
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

export const editBudgetForm = Schema.Struct({
  amount: Schema.String.pipe(Schema.check(Schema.isMinLength(1))),
})

export type EditBudgetFormValues = typeof editBudgetForm.Type

export const editBudgetResolver: Resolver<EditBudgetFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(editBudgetForm)(values), errors: {} }
  } catch {
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

export function BudgetFields({ accounts }: { accounts: readonly Account[] }) {
  const { t } = useTranslation()
  const options = accounts
    .filter(
      (account) => account.kind === 'expense' && !account.archived && account.name !== 'Unsorted',
    )
    .map((account) => ({ label: account.name, value: account.ref }))

  return (
    <>
      <SelectField<BudgetFormValues>
        name="accountRef"
        label={t('budget.form.category')}
        options={options}
        placeholder={t('budget.form.pickCategory')}
      />
      <MoneyField<BudgetFormValues> name="amount" label={t('budget.form.amount')} placeholder="0" />
    </>
  )
}

export function budgetCreateBody(values: BudgetFormValues, units: number): BudgetCreate {
  return {
    account_ref: values.accountRef,
    amount_minor: parseMoney(values.amount, units).toMinor(),
  }
}

export function budgetPatchBody(values: EditBudgetFormValues, units: number): BudgetPatch {
  return {
    amount_minor: parseMoney(values.amount, units).toMinor(),
  }
}

export function budgetEditValues(budget: Budget, units: number): EditBudgetFormValues {
  return {
    amount: formatMoney(budget.budgeted_minor, units).toDecimal(),
  }
}

export function EditBudgetField() {
  const { t } = useTranslation()

  return <MoneyField<EditBudgetFormValues> name="amount" label={t('budget.form.amount')} />
}
