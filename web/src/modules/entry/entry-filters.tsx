import { SlidersHorizontal } from 'lucide-react'

import type { Account, Payee } from '@/api/types'
import { Button } from '@/components/primitives/button'
import { Drawer } from '@/components/primitives/drawer'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import {
  DateRangePickerField,
  MultiSelectField,
  QueryForm,
  SelectField,
  TextField,
} from '@/components/primitives/form'
import { accountName, isCategoryKind, isMoneyKind } from '@/lib/account'

import { entryDraft, filterCount, reversedChoices, type EntrySearch } from './filters'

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
  return (
    <div className="grid gap-4">
      <DateRangePickerField<EntrySearch> from="from" to="to" label="When" />
      {hidden.includes('account') ? null : (
        <MultiSelectField<EntrySearch>
          name="account"
          label="Account"
          placeholder="add an account"
          options={accounts
            .filter((account) => isMoneyKind(account.kind))
            .map((account) => ({ label: accountName(account), value: account.ref }))}
        />
      )}
      {hidden.includes('category') ? null : (
        <MultiSelectField<EntrySearch>
          name="category"
          label="Category"
          placeholder="add a category"
          options={accounts
            .filter((account) => isCategoryKind(account.kind))
            .map((account) => ({ label: accountName(account), value: account.ref }))}
        />
      )}
      {hidden.includes('payee') ? null : (
        <MultiSelectField<EntrySearch>
          name="payee"
          label="Payee"
          placeholder="add a payee"
          options={payees.map((payee) => ({ label: payee.name, value: payee.ref }))}
        />
      )}
      <TextField<EntrySearch> name="q" label="Text" placeholder="coffee, rent, taxi" />
      <SelectField<EntrySearch> name="reversed" label="Reversals" options={[...reversedChoices]} />
      <SelectField<EntrySearch>
        name="reconciled"
        label="Reconciled"
        options={[
          { label: 'Any entry', value: '' },
          { label: 'Reconciled only', value: 'true' },
          { label: 'Hide reconciled', value: 'false' },
        ]}
      />
      <TextField<EntrySearch>
        name="refs"
        label="Reference"
        placeholder="the whole 32-character ref"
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
  const active = filterCount(value, hidden)

  return (
    <Panel className="space-y-4 p-4 lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
      <div className="flex items-baseline justify-between gap-2">
        <Text as="p" tone="section">
          Filter
        </Text>
        <Text as="p" tone="caption" className="text-text-faint">
          {total === 0 ? 'none' : `${String(total)} rows`}
          {active === 0 ? '' : `, ${String(active)} on`}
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
  const active = filterCount(value, hidden)

  return (
    <Drawer
      label="Filter"
      side="bottom"
      closeOnContentClick={false}
      trigger={
        <Button tone="quiet" size="sm" className="gap-2">
          <SlidersHorizontal className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          Filter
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
