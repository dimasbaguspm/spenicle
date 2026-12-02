import { useTranslation } from 'react-i18next'

import type { Account } from '@/api/types'
import { SelectField, TextField } from '@/components/primitives/form'
import { isCategoryKind, isMoneyKind } from '@/lib/account'

import { PlaceField } from './place-field'
import type { PayeeFormValues } from './schema'

/**
 * The three fields a payee has. A default is what makes a payee worth naming: pick it once, and
 * the entry that mentions this name fills in the account and the category by itself.
 */
export function PayeeFields({
  accounts,
  emptyLabel,
}: {
  accounts: readonly Account[]
  emptyLabel: string
}) {
  const { t } = useTranslation()
  const accountOptions = [
    { label: emptyLabel, value: '' },
    ...accounts
      .filter((account) => isMoneyKind(account.kind) && !account.archived)
      .map((account) => ({ label: account.name, value: account.ref })),
  ]

  const categoryOptions = [
    { label: emptyLabel, value: '' },
    ...accounts
      .filter((account) => isCategoryKind(account.kind) && !account.archived)
      .map((account) => ({ label: account.name, value: account.ref })),
  ]

  return (
    <>
      <TextField<PayeeFormValues>
        name="name"
        label={t('payee.fields.name')}
        placeholder={t('payee.fields.namePlaceholder')}
      />
      <SelectField<PayeeFormValues>
        name="accountRef"
        label={t('payee.fields.defaultAccount')}
        options={accountOptions}
      />
      <SelectField<PayeeFormValues>
        name="categoryRef"
        label={t('payee.fields.defaultCategory')}
        options={categoryOptions}
      />
      <PlaceField />
    </>
  )
}
