import type { UseFormReturn } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Fragment } from 'react'

import type { Account, Payee } from '@/api/types'
import { Field } from '@/components/primitives/field'
import { PanelHead } from '@/components/primitives/panel'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { DateField, MoneyField, TextField } from '@/components/primitives/form'
import { choosePayee } from '@/modules/entry/new-entry-fields'

import { NearestPayees } from '@/modules/entry/nearest-payees'

import { directions } from '@/lib/account'
import { entryFieldOrder, type EntryFormValues } from '@/lib/entry-form'

/**
 * What the rail read, in the form an entry is typed in — and in the same order, so confirming a
 * capture asks the same questions in the same sequence as writing one by hand.
 *
 * The direction is not a field of the entry: it is the sign the category's kind gives the amount, so
 * it sits second and rewrites the category when it changes.
 */
export function DraftFields({
  form,
  accounts,
  payees,
  categoryOptions,
  accountOptions,
  error,
}: {
  form: UseFormReturn<EntryFormValues>
  accounts: readonly Account[]
  payees: readonly Payee[]
  categoryOptions: readonly { label: string; value: string }[]
  accountOptions: readonly { label: string; value: string }[]
  error: string | undefined
}) {
  const categoryRef = form.watch('categoryRef')
  const income = accounts.find((row) => row.ref === categoryRef)?.kind === 'income'

  const fields = {
    amount: <MoneyField<EntryFormValues> name="amount" label="Amount" placeholder="0" />,
    kind: (
      <Field label="Kind">
        <SegmentGroup
          block
          value={income ? 'income' : 'expense'}
          options={[...directions]}
          onValueChange={(next) => {
            form.setValue(
              'categoryRef',
              accounts.find((row) => row.kind === (next === 'income' ? 'income' : 'expense'))
                ?.ref ?? '',
              { shouldDirty: true },
            )
          }}
        />
      </Field>
    ),
    category: (
      <Controller
        control={form.control}
        name="categoryRef"
        render={({ field, fieldState }) => (
          <Field label="Category" error={fieldState.error?.message}>
            <SelectInput
              value={field.value}
              options={[...categoryOptions]}
              placeholder="pick a category"
              onChange={(next) => {
                field.onChange(next)
              }}
            />
          </Field>
        )}
      />
    ),
    note: (
      <TextField<EntryFormValues>
        name="note"
        label="What was it"
        placeholder="coffee, taxi, salary"
      />
    ),
    payee: (
      <Controller
        control={form.control}
        name="payeeRef"
        render={({ field, fieldState }) => (
          <Field label={income ? 'Received from' : 'Paid to'} error={fieldState.error?.message}>
            <div className="space-y-2">
              <SelectInput
                value={field.value}
                options={[
                  { label: 'No payee', value: '' },
                  ...payees.map((payee) => ({ label: payee.name, value: payee.ref })),
                ]}
                placeholder="nobody in particular"
                onChange={(next) => {
                  field.onChange(next)
                }}
              />
              <NearestPayees
                payees={payees}
                selected={field.value}
                onPick={(ref) => {
                  choosePayee(form, payees, ref)
                }}
              />
            </div>
          </Field>
        )}
      />
    ),
    account: (
      <Controller
        control={form.control}
        name="accountRef"
        render={({ field, fieldState }) => (
          <Field label={income ? 'Received in' : 'Paid from'} error={fieldState.error?.message}>
            <SelectInput
              value={field.value}
              options={[...accountOptions]}
              placeholder="pick an account"
              onChange={(next) => {
                field.onChange(next)
              }}
            />
          </Field>
        )}
      />
    ),
    day: <DateField<EntryFormValues> name="occurredOn" label="Day" />,
  }

  return (
    <>
      <PanelHead eyebrow="The entry it will write" />

      {entryFieldOrder.map((name) => (
        <Fragment key={name}>{fields[name]}</Fragment>
      ))}

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
    </>
  )
}
