import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/shared/api/types'
import { DateRangePickerField, MultiSelectField } from '@/shared/ui/primitives/form'
import { accountName, isCategoryKind, isMoneyKind } from '@/shared/lib/account'

import { analyticsSources, type AnalyticsSearch } from '../model/filters'
import { sourceLabelKeys } from '../model/labels'

/** The controls every report shares: one window and three ways to narrow the entries. */
export function AnalyticsFilterFields({
  accounts,
  payees,
}: {
  accounts: readonly Account[]
  payees: readonly Payee[]
}) {
  const { t } = useTranslation()

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <div className="md:col-span-2 xl:col-span-1">
        <DateRangePickerField<AnalyticsSearch>
          from="from"
          to="to"
          label={t('entry.filters.when')}
        />
      </div>

      <MultiSelectField<AnalyticsSearch>
        name="account"
        label={t('entry.filters.account')}
        placeholder={t('entry.filters.addAccount')}
        options={accounts
          .filter((account) => isMoneyKind(account.kind))
          .map((account) => ({ label: accountName(account), value: account.ref }))}
      />

      <MultiSelectField<AnalyticsSearch>
        name="category"
        label={t('entry.filters.category')}
        placeholder={t('entry.filters.addCategory')}
        options={accounts
          .filter((account) => isCategoryKind(account.kind))
          .map((account) => ({ label: accountName(account), value: account.ref }))}
      />

      <MultiSelectField<AnalyticsSearch>
        name="payee"
        label={t('entry.filters.payee')}
        placeholder={t('entry.filters.addPayee')}
        options={payees.map((payee) => ({ label: payee.name, value: payee.ref }))}
      />

      <MultiSelectField<AnalyticsSearch>
        name="source"
        label={t('analytics.filters.source')}
        placeholder={t('analytics.filters.addSource')}
        options={analyticsSources.map((source) => ({
          label: t(sourceLabelKeys[source]),
          value: source,
        }))}
      />
    </div>
  )
}
