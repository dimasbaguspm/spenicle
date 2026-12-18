import { Fragment, useEffect, type ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Controller } from 'react-hook-form'

import type { Account, Payee } from '@/shared/api/types'
import { Field } from '@/shared/ui/primitives/field'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { DateField, TextField } from '@/shared/ui/primitives/form'
import { accountKindLabel, directions, isMoneyKind } from '@/shared/lib/account'
import { writeDraft } from '@/shared/lib/draft'
import { entryFieldOrder, type EntryFormValues } from '@/shared/lib/entry-form'
import type { MoneyScale } from '@/shared/lib/money'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'

import { NearestPayees } from './nearest-payees'
import { SplitLines } from './split-lines'

export type Direction = 'expense' | 'income'

/**
 * The manual form reads top to bottom as one sentence: money out or in, the lines it paid for, what
 * it was, who it was with, where it came from, and when. A split is that list plus a line, never a
 * second form: one payment, whatever number of categories it covered.
 *
 * The draft is the tab's: a reload, a back gesture or a crash restores what was typed, and posting
 * or cancelling throws it away.
 */
export function ManualFields({
  form,
  accounts,
  payees,
  scale,
  renderSuggestion,
}: {
  form: UseFormReturn<EntryFormValues>
  accounts: readonly Account[]
  payees: readonly Payee[]
  scale: MoneyScale
  /** the category field asks the suggestion rail, which is the route's query, so it is injected */
  renderSuggestion: (args: { direction: Direction; onPick: (ref: string) => void }) => ReactNode
}) {
  const { t } = useTranslation()
  const kinds = directions.map((direction) => ({
    value: direction.value,
    label: t(direction.key),
  }))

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
    .filter((account) => isMoneyKind(account.kind) && !account.archived)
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

  // the category is the direction: an expense category means money out, automatically
  const firstCategory = form.watch('lines')?.[0]?.categoryRef ?? ''
  const direction: Direction =
    accounts.find((account) => account.ref === firstCategory)?.kind === 'income'
      ? 'income'
      : 'expense'
  const income = direction === 'income'

  useEffect(() => {
    const subscription = form.watch((values) => {
      writeDraft(values)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [form])

  const fields = {
    kind: (
      <Field label={t('entry.composeForm.kind')}>
        <SegmentGroup
          block
          value={direction}
          options={kinds}
          onValueChange={(next) => {
            const first = categoriesOf(next === 'income' ? 'income' : 'expense')[0]?.value ?? ''

            form.setValue(
              'lines',
              (form.getValues('lines') ?? []).map((line) => ({
                categoryRef: first,
                amount: line.amount,
              })),
              {
                shouldDirty: true,
              },
            )
          }}
        />
      </Field>
    ),
    lines: (
      <div className="space-y-2">
        <SplitLines form={form} options={categoriesOf(direction)} scale={scale} />
        {renderSuggestion({
          direction,
          onPick: (ref) => {
            form.setValue('lines.0.categoryRef', ref, { shouldDirty: true })
          },
        })}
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
      <PayeeField
        form={form}
        payees={payees}
        label={income ? t('entry.composeForm.receivedFrom') : t('entry.composeForm.paidTo')}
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
              title={income ? t('entry.composeForm.receivedIn') : t('entry.composeForm.paidFrom')}
              value={field.value}
              options={accountOptions}
              placeholder={t('entry.composeForm.pickAccount')}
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
      {entryFieldOrder.map((name) => (
        <Fragment key={name}>{fields[name]}</Fragment>
      ))}
    </>
  )
}

/** Choosing a payee is a decision with consequences, so both the select and a chip go through here. */
export function choosePayee(
  form: UseFormReturn<EntryFormValues>,
  payees: readonly Payee[],
  ref: string,
) {
  form.setValue('payeeRef', ref, { shouldDirty: true })

  const payee = payees.find((row) => row.ref === ref)

  if (payee?.default_account_ref !== undefined) {
    form.setValue('accountRef', payee.default_account_ref, { shouldDirty: true })
  }

  if (payee?.default_category_ref !== undefined) {
    form.setValue('lines.0.categoryRef', payee.default_category_ref, { shouldDirty: true })
  }
}

function PayeeField({
  form,
  payees,
  label,
}: {
  form: UseFormReturn<EntryFormValues>
  payees: readonly Payee[]
  label: string
}) {
  const { t } = useTranslation()
  const options = [
    { label: t('entry.composeForm.noPayee'), value: '' },
    ...payees.map((payee) => ({
      label: payee.name,
      value: payee.ref,
      leading: (
        <AppearanceTile
          value={resolveAppearance(payee.metadata, { entity: 'payee', seed: payee.ref })}
          name={payee.name}
          size="sm"
        />
      ),
    })),
  ]

  return (
    <Controller
      control={form.control}
      name="payeeRef"
      render={({ field, fieldState }) => (
        <Field
          label={label}
          error={fieldState.error === undefined ? undefined : t(fieldState.error.message as never)}
        >
          <div className="space-y-2">
            <SelectInput
              value={field.value}
              options={options}
              placeholder={t('entry.composeForm.nobodyInParticular')}
              title={label}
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
  )
}

/**
 * The photo path: the camera when the device has one, a chosen file when it does not, and one note
 * beside either. The frame comes back as a JPEG through a canvas, so what was on screen is what
 * reaches the queue; a PDF picked from disk stays a `statement` capture, a photo an `image` one.
 */
