import type { UseFormReturn } from 'react-hook-form'
import { Controller } from 'react-hook-form'

import type { Account, Payee } from '@/api/types'
import { Field } from '@/components/primitives/field'
import { PanelHead } from '@/components/primitives/panel'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { DateField, TextField } from '@/components/primitives/form'
import { directions } from '@/lib/account'
import type { EntryFormValues } from '@/lib/entry-form'

/**
 * The fields the rail filled in, in the order a person checks them: what kind of money it is, which
 * category it lands in, who it went to, and from where. The direction is not a field of the entry —
 * it is the sign the category's kind gives the amount — so it leads and rewrites the category.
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

  return (
    <>
      <PanelHead eyebrow="The entry it will write" />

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

      <TextField<EntryFormValues>
        name="note"
        label="What was it"
        placeholder="coffee, taxi, salary"
      />

      <Controller
        control={form.control}
        name="payeeRef"
        render={({ field, fieldState }) => (
          <Field label={income ? 'Received from' : 'Paid to'} error={fieldState.error?.message}>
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
          </Field>
        )}
      />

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

      <TextField<EntryFormValues>
        name="amount"
        label="Amount"
        placeholder="0"
        inputMode="decimal"
      />
      <DateField<EntryFormValues> name="occurredOn" label="Day" />

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
    </>
  )
}
