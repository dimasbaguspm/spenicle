import { Controller, type FieldPath } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Field } from '@/shared/ui/primitives/field'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { groupFigure, plainFigure, type MoneyScale } from '@/shared/lib/money'
import type { EntryFormValues } from '@/shared/lib/entry-form'

/** One amount in the entry form, grouped while typed and plain while stored. */
export function AmountField({
  name,
  label,
  scale,
}: {
  name: FieldPath<EntryFormValues>
  label: string
  scale: MoneyScale
}) {
  const { t } = useTranslation()
  const form = useFormProvider<EntryFormValues>()

  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => {
        const value = typeof field.value === 'string' ? field.value : ''

        return (
          <Field
            label={label}
            error={
              fieldState.error === undefined ? undefined : t(fieldState.error.message as never)
            }
          >
            <TextInput
              name={field.name}
              inputMode="decimal"
              placeholder="0"
              value={groupFigure(value, scale.units)}
              onChange={(event) => {
                field.onChange(plainFigure(event.target.value, scale.units))
              }}
              onBlur={field.onBlur}
            />
          </Field>
        )
      }}
    />
  )
}
