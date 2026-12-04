import type { UseFormReturn } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'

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
  const { t } = useTranslation()
  const categoryRef = form.watch('categoryRef')
  const income = accounts.find((row) => row.ref === categoryRef)?.kind === 'income'
  // the direction is the category's kind: money out offers expense categories, money in offers income
  const categories = categoryOptions.filter(
    (option) =>
      accounts.find((row) => row.ref === option.value)?.kind === (income ? 'income' : 'expense'),
  )
  const kinds = directions.map((direction) => ({
    value: direction.value,
    label: t(direction.key),
  }))

  const fields = {
    amount: (
      <MoneyField<EntryFormValues>
        name="amount"
        label={t('entry.composeForm.amountLabel')}
        placeholder="0"
      />
    ),
    kind: (
      <Field label={t('entry.composeForm.kind')}>
        <SegmentGroup
          block
          value={income ? 'income' : 'expense'}
          options={kinds}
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
          <Field
            label={t('entry.composeForm.category')}
            error={
              fieldState.error === undefined ? undefined : t(fieldState.error.message as never)
            }
          >
            <SelectInput
              value={field.value}
              options={categories}
              placeholder={t('entry.composeForm.pickCategory')}
              title={t('entry.composeForm.category')}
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
        label={t('entry.composeForm.whatWasIt')}
        placeholder={t('entry.composeForm.whatWasItPlaceholder')}
      />
    ),
    payee: (
      <Controller
        control={form.control}
        name="payeeRef"
        render={({ field, fieldState }) => (
          <Field
            label={income ? t('entry.composeForm.receivedFrom') : t('entry.composeForm.paidTo')}
            error={
              fieldState.error === undefined ? undefined : t(fieldState.error.message as never)
            }
          >
            <div className="space-y-2">
              <SelectInput
                value={field.value}
                options={[
                  { label: t('entry.composeForm.noPayee'), value: '' },
                  ...payees.map((payee) => ({ label: payee.name, value: payee.ref })),
                ]}
                placeholder={t('entry.composeForm.nobodyInParticular')}
                title={income ? t('entry.composeForm.receivedFrom') : t('entry.composeForm.paidTo')}
                onChange={(next) => {
                  choosePayee(form, payees, next)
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
          <Field
            label={income ? t('entry.composeForm.receivedIn') : t('entry.composeForm.paidFrom')}
            error={
              fieldState.error === undefined ? undefined : t(fieldState.error.message as never)
            }
          >
            <SelectInput
              value={field.value}
              options={[...accountOptions]}
              placeholder={t('entry.composeForm.pickAccount')}
              title={income ? t('entry.composeForm.receivedIn') : t('entry.composeForm.paidFrom')}
              onChange={(next) => {
                field.onChange(next)
              }}
            />
          </Field>
        )}
      />
    ),
    day: <DateField<EntryFormValues> name="occurredOn" label={t('entry.composeForm.day')} />,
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
