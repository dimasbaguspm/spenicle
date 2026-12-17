import { SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { Account, Payee } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Drawer } from '@/shared/ui/primitives/drawer'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import {
  DateRangePickerField,
  MultiSelectField,
  QueryForm,
  SelectField,
  TextField,
} from '@/shared/ui/primitives/form'
import { accountName, isCategoryKind, isMoneyKind } from '@/shared/lib/account'

import { entryDraft, filterCount, reversedChoices, type EntrySearch } from '../model/filters'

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
function FilterFields({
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

/** The desktop rail: a fifth of the page, applying each change as it happens. */
export function EntryFilterRail({
  value,
  onApply,
  accounts,
  payees,
  hidden,
  total,
}: Omit<FilterProps, 'onClear'> & { total: number }) {
  const { t } = useTranslation()
  const active = filterCount(value, hidden)

  return (
    <Panel className="space-y-4 p-4 lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
      <div className="flex items-baseline justify-between gap-2">
        <Text as="p" tone="section">
          {t('entry.filters.title')}
        </Text>
        <Text as="p" tone="caption" className="text-text-faint">
          {total === 0 ? t('entry.filters.none') : t('entry.filters.rows', { count: total })}
          {active === 0 ? '' : `, ${t('entry.filters.on', { count: active })}`}
        </Text>
      </div>

      <QueryForm<EntrySearch>
        key={JSON.stringify(value)}
        values={value}
        onApply={onApply}
        normalize={entryDraft}
        live
      >
        <FilterFields accounts={accounts} payees={payees} hidden={hidden} />
      </QueryForm>
    </Panel>
  )
}

/**
 * The phone's filter: a button carrying the active count, and a sheet that keeps a draft until
 * Apply, so a half-typed date costs no request.
 */
export function EntryFilterSheet({
  value,
  onApply,
  onClear,
  accounts,
  payees,
  hidden,
}: FilterProps) {
  const { t } = useTranslation()
  const active = filterCount(value, hidden)

  return (
    <Drawer
      label={t('entry.filters.title')}
      side="bottom"
      closeOnContentClick={false}
      trigger={
        <Button tone="quiet" size="sm" className="gap-2">
          <SlidersHorizontal className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          {t('entry.filters.title')}
          {active === 0 ? null : (
            <span className="bg-accent text-on-accent rounded-full px-1.5 py-0.5 text-[0.625rem] leading-none font-semibold">
              {active}
            </span>
          )}
        </Button>
      }
    >
      {(close) => (
        <QueryForm<EntrySearch>
          key={JSON.stringify(value)}
          values={value}
          onApply={(next) => {
            onApply(next)
            close()
          }}
          onClear={() => {
            onClear()
            close()
          }}
          normalize={entryDraft}
        >
          <FilterFields accounts={accounts} payees={payees} hidden={hidden} />
        </QueryForm>
      )}
    </Drawer>
  )
}
