import { Fragment, useEffect, type ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Controller } from 'react-hook-form'

import type { Account, Payee } from '@/api/types'
import { Field } from '@/components/primitives/field'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { SelectInput } from '@/components/primitives/select-input'
import { DateField, MoneyField, TextField } from '@/components/primitives/form'
import { directions, isMoneyKind } from '@/lib/account'
import { writeDraft } from '@/lib/draft'
import { entryFieldOrder, entryFieldOrderDesk, type EntryFormValues } from '@/lib/entry-form'

import { NearestPayees } from './nearest-payees'

export type Direction = 'expense' | 'income'

/**
 * The manual form reads top to bottom as one sentence: money out or in, what it was for, what it
 * was, who it was with, where it came from, how much and when. A phone leads with the amount and
 * opens a digit keyboard, because that is the one thing a person already knows when they reach for
 * the screen; a desk keeps the sentence in order, since the keyboard is not the bottleneck there.
 *
 * The draft is the tab's: a reload, a back gesture or a crash restores what was typed, and posting
 * or cancelling throws it away.
 */
export function ManualFields({
  form,
  accounts,
  payees,
  desktop,
  renderCategory,
}: {
  form: UseFormReturn<EntryFormValues>
  accounts: readonly Account[]
  payees: readonly Payee[]
  /** a desk keeps the sentence in order; a phone leads with the amount */
  desktop: boolean
  /** the category field asks the suggestion rail, which is the route's query, so it is injected */
  renderCategory: (args: {
    direction: Direction
    options: { label: string; value: string }[]
  }) => ReactNode
}) {
  const { t } = useTranslation()
  const kinds = directions.map((direction) => ({
    value: direction.value,
    label: t(direction.key),
  }))

  const categoriesOf = (kind: Direction) =>
    accounts
      .filter((account) => account.kind === kind)
      .map((account) => ({ label: account.name, value: account.ref }))

  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind) && !account.archived)
    .map((account) => ({ label: `${account.name} (${account.kind})`, value: account.ref }))

  // the category is the direction: an expense category means money out, automatically
  const categoryRef = form.watch('categoryRef')
  const direction: Direction =
    accounts.find((account) => account.ref === categoryRef)?.kind === 'income'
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
          value={direction}
          options={kinds}
          onValueChange={(next) => {
            form.setValue(
              'categoryRef',
              categoriesOf(next === 'income' ? 'income' : 'expense')[0]?.value ?? '',
              {
                shouldDirty: true,
              },
            )
          }}
        />
      </Field>
    ),
    category: renderCategory({ direction, options: categoriesOf(direction) }),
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

  const order: readonly (keyof typeof fields)[] = desktop ? entryFieldOrderDesk : entryFieldOrder

  return (
    <>
      {order.map((name) => (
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
    form.setValue('categoryRef', payee.default_category_ref, { shouldDirty: true })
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
    ...payees.map((payee) => ({ label: payee.name, value: payee.ref })),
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
