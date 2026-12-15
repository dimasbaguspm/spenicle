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
import { DateField, TextField } from '@/components/primitives/form'
import { choosePayee } from '@/modules/entry/new-entry-fields'
import { SplitLines, SplitReference } from '@/modules/entry/split-lines'

import { NearestPayees } from '@/modules/entry/nearest-payees'

import { directions } from '@/lib/account'
import { entryFieldOrder, type EntryFormValues } from '@/lib/entry-form'
import type { MoneyScale } from '@/lib/money'
import { resolveAppearance } from '@/modules/appearance/appearance'
import { AppearanceTile } from '@/modules/appearance/appearance-tile'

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
  referenceTotalMinor,
  scale,
  error,
  hints,
}: {
  form: UseFormReturn<EntryFormValues>
  accounts: readonly Account[]
  payees: readonly Payee[]
  categoryOptions: readonly { label: string; value: string }[]
  accountOptions: readonly { label: string; value: string }[]
  // both option lists come from the same accounts array; tiles are attached where the ref resolves
  referenceTotalMinor: string | undefined
  scale: MoneyScale
  error: string | undefined
  hints?:
    | { payee?: string | undefined; account?: string | undefined; category?: string | undefined }
    | undefined
}) {
  const { t } = useTranslation()
  const firstCategory = form.watch('lines')?.[0]?.categoryRef ?? ''
  const income = accounts.find((row) => row.ref === firstCategory)?.kind === 'income'
  // the direction is the category's kind: money out offers expense categories, money in offers income
  const categories = categoryOptions
    .filter(
      (option) =>
        accounts.find((row) => row.ref === option.value)?.kind === (income ? 'income' : 'expense'),
    )
    .map((option) => {
      const account = accounts.find((row) => row.ref === option.value)

      return {
        label: option.label,
        value: option.value,
        leading:
          account === undefined ? undefined : (
            <AppearanceTile
              value={resolveAppearance(account.metadata, {
                entity: 'account',
                kind: account.kind,
                seed: account.ref,
              })}
              name={account.name}
              size="sm"
            />
          ),
      }
    })
  const accountsWithTiles = accountOptions.map((option) => {
    const account = accounts.find((row) => row.ref === option.value)

    return {
      ...option,
      leading:
        account === undefined ? undefined : (
          <AppearanceTile
            value={resolveAppearance(account.metadata, {
              entity: 'account',
              kind: account.kind,
              seed: account.ref,
            })}
            name={account.name}
            size="sm"
          />
        ),
    }
  })
  const payeesWithTiles = payees.map((payee) => ({
    label: payee.name,
    value: payee.ref,
    leading: (
      <AppearanceTile
        value={resolveAppearance(payee.metadata, { entity: 'payee', seed: payee.ref })}
        name={payee.name}
        size="sm"
      />
    ),
  }))
  const kinds = directions.map((direction) => ({
    value: direction.value,
    label: t(direction.key),
  }))

  const fields = {
    kind: (
      <Field label={t('entry.composeForm.kind')}>
        <SegmentGroup
          block
          value={income ? 'income' : 'expense'}
          options={kinds}
          onValueChange={(next) => {
            const first =
              accounts.find((row) => row.kind === (next === 'income' ? 'income' : 'expense'))
                ?.ref ?? ''

            form.setValue(
              'lines',
              (form.getValues('lines') ?? []).map((line) => ({
                categoryRef: first,
                amount: line.amount,
              })),
              { shouldDirty: true },
            )
          }}
        />
      </Field>
    ),
    lines: (
      <div className="space-y-2">
        <SplitLines form={form} options={categories} scale={scale} />
        <SplitReference totalMinor={referenceTotalMinor} scale={scale} />
        {hints?.category === undefined ? null : (
          <Text as="p" tone="caption" className="text-text-faint">
            {hints.category}
          </Text>
        )}
      </div>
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
                options={[{ label: t('entry.composeForm.noPayee'), value: '' }, ...payeesWithTiles]}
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
              {hints?.payee === undefined ? null : (
                <Text as="p" tone="caption" className="text-text-faint">
                  {hints.payee}
                </Text>
              )}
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
            <div className="space-y-2">
              <SelectInput
                value={field.value}
                options={accountsWithTiles}
                placeholder={t('entry.composeForm.pickAccount')}
                title={income ? t('entry.composeForm.receivedIn') : t('entry.composeForm.paidFrom')}
                onChange={(next) => {
                  field.onChange(next)
                }}
              />
              {hints?.account === undefined ? null : (
                <Text as="p" tone="caption" className="text-text-faint">
                  {hints.account}
                </Text>
              )}
            </div>
          </Field>
        )}
      />
    ),
    day: <DateField<EntryFormValues> name="occurredOn" label={t('entry.composeForm.day')} />,
  }

  return (
    <>
      <PanelHead eyebrow={t('capture.draft.entryHeading')} />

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
