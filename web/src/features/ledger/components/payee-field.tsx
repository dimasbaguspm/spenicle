import { Controller, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import type { Payee } from '@/shared/api/types'
import { Field } from '@/shared/ui/primitives/field'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import type { EntryFormValues } from '@/shared/lib/entry-form'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'

import { NearestPayees } from './nearest-payees'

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

export function PayeeField({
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
