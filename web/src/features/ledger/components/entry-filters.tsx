import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/shared/api/types'
import {
  DateRangePickerField,
  MultiSelectField,
  SelectField,
  TextField,
} from '@/shared/ui/primitives/form'
import { accountName, isCategoryKind, isMoneyKind } from '@/shared/lib/account'

import { reversedChoices, type EntrySearch } from '../model/filters'

/** One shared empty list: a fresh `[]` on every render would break equality. */
const none: readonly (keyof EntrySearch)[] = []

type FilterProps = {
  value: EntrySearch
  onApply: (next: EntrySearch) => void
  onClear: () => void
  accounts: readonly Account[]
  payees: readonly Payee[]
  /** the dimensions this page already answers, so asking again would be a second question */
  hidden?: readonly (keyof EntrySearch)[] | undefined
}

/** The controls, as a form: the same provider a record form uses, over a query. */
export function FilterFields({
  accounts,
  payees,
  hidden = none,
}: Pick<FilterProps, 'accounts' | 'payees' | 'hidden'>) {
  const { t } = useTranslation()
  const reversals = reversedChoices.map((choice) => ({
    value: choice.value,
    label: t(choice.key),
  }))

  return (
    <div className="grid gap-4">
      <DateRangePickerField<EntrySearch> from="from" to="to" label={t('entry.filters.when')} />
      {hidden.includes('account') ? null : (
        <MultiSelectField<EntrySearch>
          name="account"
          label={t('entry.filters.account')}
          placeholder={t('entry.filters.addAccount')}
          options={accounts
            .filter((account) => isMoneyKind(account.kind))
            .map((account) => ({ label: accountName(account), value: account.ref }))}
        />
      )}
      {hidden.includes('category') ? null : (
        <MultiSelectField<EntrySearch>
          name="category"
          label={t('entry.filters.category')}
          placeholder={t('entry.filters.addCategory')}
          options={accounts
            .filter((account) => isCategoryKind(account.kind))
            .map((account) => ({ label: accountName(account), value: account.ref }))}
        />
      )}
      {hidden.includes('payee') ? null : (
        <MultiSelectField<EntrySearch>
          name="payee"
          label={t('entry.filters.payee')}
          placeholder={t('entry.filters.addPayee')}
          options={payees.map((payee) => ({ label: payee.name, value: payee.ref }))}
        />
      )}
      <TextField<EntrySearch>
        name="q"
        label={t('entry.filters.text')}
        placeholder={t('entry.filters.textPlaceholder')}
      />
      <SelectField<EntrySearch>
        name="reversed"
        label={t('entry.filters.reversals')}
        options={reversals}
      />
      <SelectField<EntrySearch>
        name="reconciled"
        label={t('entry.filters.reconciled')}
        options={[
          { label: t('entry.filters.anyEntry'), value: '' },
          { label: t('entry.filters.reconciledOnly'), value: 'true' },
          { label: t('entry.filters.hideReconciled'), value: 'false' },
        ]}
      />
      <TextField<EntrySearch>
        name="refs"
        label={t('entry.filters.reference')}
        placeholder={t('entry.filters.referencePlaceholder')}
      />
    </div>
  )
}
