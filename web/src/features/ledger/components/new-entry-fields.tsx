import { Fragment, useEffect, type ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Controller } from 'react-hook-form'

import type { Account, Payee } from '@/shared/api/types'
import { Field } from '@/shared/ui/primitives/field'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { DateField } from '@/shared/ui/primitives/form'
import { Text } from '@/shared/ui/primitives/text'
import { accountKindLabel, isMoneyKind } from '@/shared/lib/account'
import { writeDraft } from '@/shared/lib/draft'
import { scaleForCurrency, type MoneyScale } from '@/shared/lib/money'
import {
  entryFieldOrder,
  linesTotal,
  transferFieldOrder,
  type EntryField,
  type EntryFormValues,
  type EntryType,
  type TransferField,
} from '@/shared/lib/entry-form'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'

import { AmountField } from './amount-field'
import { EntryCurrencyField } from './currency-field'
import { EntryTypeField } from './entry-type-field'
import { NoteField } from './note-field'
import { PayeeField } from './payee-field'
import { SplitLines, SplitReference } from './split-lines'

export type Direction = 'expense' | 'income'

export type EntryHints = {
  payee?: string | undefined
  account?: string | undefined
  category?: string | undefined
}

/** The shared manual entry fields; `afterLines` is the edit-only conversion slot. */
export function ManualFields({
  form,
  accounts,
  payees,
  scale,
  hints,
  reference,
  currencyLocked = false,
  afterLines,
  persistDraft = true,
  keepArchivedAccounts = false,
  renderSuggestion,
}: {
  form: UseFormReturn<EntryFormValues>
  accounts: readonly Account[]
  payees: readonly Payee[]
  scale: MoneyScale
  hints?: EntryHints | undefined
  /** the document's own total beside a split: its currency and units are the receipt's, not the form's */
  reference?: { totalMinor: string; scale: MoneyScale } | undefined
  /** an edit keeps the entry currency read-only because the API cannot move it */
  currencyLocked?: boolean | undefined
  /** edit-only content placed right under the amount lines */
  afterLines?: ReactNode | undefined
  /** capture review keeps the form's own values instead of touching the create-draft slot */
  persistDraft?: boolean | undefined
  /** an edit may still point at an archived account it already uses */
  keepArchivedAccounts?: boolean | undefined
  /** the category field asks the suggestion rail, which is the route's query, so it is injected */
  renderSuggestion: (args: { direction: Direction; onPick: (ref: string) => void }) => ReactNode
}) {
  const { t } = useTranslation()
  const rawType = form.watch('type') as EntryType | undefined
  const type = rawType ?? 'expense'
  const transfer = type === 'transfer'
  const direction: Direction = type === 'income' ? 'income' : 'expense'
  const income = direction === 'income'
  const selectedCurrency = form.watch('currency') || scale.currency
  const selectedScale = scaleForCurrency(selectedCurrency, scale)

  const categoriesOf = (kind: Direction) =>
    accounts
      .filter((account) => account.kind === kind && !account.archived)
      .map((account) => ({
        label: account.name,
        value: account.ref,
        leading: (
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
      }))

  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind) && (keepArchivedAccounts || !account.archived))
    .map((account) => ({
      label: `${account.name} (${accountKindLabel(account.kind, t)})`,
      value: account.ref,
      leading: (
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
    }))

  useEffect(() => {
    if (!persistDraft) {
      return
    }

    const subscription = form.watch((values) => {
      writeDraft(values)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [form, persistDraft])

  const changeType = (next: EntryType) => {
    const current = form.getValues()

    form.setValue('type', next, { shouldDirty: true })

    if (next === 'transfer') {
      const amount = linesTotal(current.lines ?? [], selectedScale.units).toDecimal()

      form.setValue(
        'toAccountRef',
        current.toAccountRef === current.accountRef ? '' : current.toAccountRef,
        { shouldDirty: true },
      )
      form.setValue('payeeRef', '', { shouldDirty: true })
      form.setValue('lines', [{ categoryRef: '', amount }], { shouldDirty: true })

      return
    }

    form.setValue('toAccountRef', '', { shouldDirty: true })
    form.setValue(
      'lines',
      (current.lines ?? []).map((line) => {
        const account = accounts.find((row) => row.ref === line.categoryRef)

        return {
          categoryRef: account?.kind === next ? line.categoryRef : '',
          amount: line.amount,
        }
      }),
      { shouldDirty: true },
    )
  }

  const fromLabel = transfer
    ? t('entry.composeForm.transferFrom')
    : income
      ? t('entry.composeForm.receivedIn')
      : t('entry.composeForm.paidFrom')

  const fields: Record<EntryField | TransferField, ReactNode> = {
    type: <EntryTypeField form={form} onChange={changeType} />,
    currency: (
      <EntryCurrencyField scale={scale} currency={selectedCurrency} locked={currencyLocked} />
    ),
    note: (
      <NoteField<EntryFormValues>
        name="note"
        label={t('entry.composeForm.whatWasIt')}
        placeholder={t(
          transfer
            ? 'entry.composeForm.transferNotePlaceholder'
            : 'entry.composeForm.whatWasItPlaceholder',
        )}
      />
    ),
    payee: transfer ? null : (
      <div className="space-y-2">
        <PayeeField
          form={form}
          payees={payees}
          label={income ? t('entry.composeForm.receivedFrom') : t('entry.composeForm.paidTo')}
        />
        {hints?.payee === undefined ? null : (
          <Text as="p" tone="caption" className="text-text-faint">
            {hints.payee}
          </Text>
        )}
      </div>
    ),
    lines: transfer ? (
      <AmountField
        name="lines.0.amount"
        label={t('entry.composeForm.amount', { currency: selectedScale.currency })}
        scale={selectedScale}
      />
    ) : (
      <div className="space-y-3">
        {renderSuggestion({
          direction,
          onPick: (ref) => {
            form.setValue('lines.0.categoryRef', ref, { shouldDirty: true, shouldValidate: true })
          },
        })}
        <SplitLines form={form} options={categoriesOf(direction)} scale={selectedScale} />
        <SplitReference reference={reference} />
        {hints?.category === undefined ? null : (
          <Text as="p" tone="caption" className="text-text-faint">
            {hints.category}
          </Text>
        )}
      </div>
    ),
    account: (
      <Controller
        control={form.control}
        name="accountRef"
        render={({ field, fieldState }) => (
          <Field
            label={fromLabel}
            error={
              fieldState.error === undefined ? undefined : t(fieldState.error.message as never)
            }
          >
            <div className="space-y-2">
              <SelectInput
                title={fromLabel}
                value={field.value}
                options={accountOptions}
                placeholder={t(
                  transfer ? 'entry.composeForm.pickFromAccount' : 'entry.composeForm.pickAccount',
                )}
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
    toAccount: transfer ? (
      <Controller
        control={form.control}
        name="toAccountRef"
        render={({ field, fieldState }) => (
          <Field
            label={t('entry.composeForm.transferTo')}
            error={
              fieldState.error === undefined ? undefined : t(fieldState.error.message as never)
            }
          >
            <SelectInput
              title={t('entry.composeForm.transferTo')}
              value={field.value}
              options={accountOptions}
              placeholder={t('entry.composeForm.pickToAccount')}
              onChange={(next) => {
                field.onChange(next)
              }}
            />
          </Field>
        )}
      />
    ) : null,
    day: <DateField<EntryFormValues> name="occurredOn" label={t('entry.composeForm.day')} />,
  }

  const order: readonly (EntryField | TransferField)[] = transfer
    ? transferFieldOrder
    : entryFieldOrder

  return (
    <>
      {order.map((name) => (
        <Fragment key={name}>
          {fields[name]}
          {name === 'lines' ? afterLines : null}
        </Fragment>
      ))}
    </>
  )
}
