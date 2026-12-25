import { Controller, type FieldPath, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Field } from '@/shared/ui/primitives/field'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { groupFigure, plainFigure } from '@/shared/lib/money'
import { useMoneyScale } from '@/app/providers/money-provider'

type MoneyFieldProps<Schema extends FieldValues> = {
  name: FieldPath<Schema>
  label: string
  placeholder?: string | undefined
  units?: number | undefined
}

/**
 * An amount being typed, grouped while it is read and plain while it is stored. The form holds
 * `1234567`, the screen shows `1.234.567`, and the only thing that changes between them is this
 * field: `parseMoney` on the way out reads what the form holds, so a grouping separator can never
 * reach the wire as a decimal comma and quietly divide a receipt by a thousand.
 *
 * The scale is the shell's, not this field's: `useMoneyScale` is the base currency the ledger is
 * kept in, so the dot belongs to a currency with no fraction wherever the field is used.
 */
export function MoneyField<Schema extends FieldValues>({
  name,
  label,
  placeholder,
  units: overrideUnits,
}: MoneyFieldProps<Schema>) {
  const form = useFormProvider<Schema>()
  const { t } = useTranslation()
  const scale = useMoneyScale()
  const units = overrideUnits ?? scale.units

  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <Field
          label={label}
          error={fieldState.error === undefined ? undefined : t(fieldState.error.message as never)}
        >
          <TextInput
            name={field.name}
            inputMode="decimal"
            placeholder={placeholder}
            value={groupFigure(
              field.value === undefined || field.value === null ? '' : String(field.value),
              units,
            )}
            onChange={(event) => {
              field.onChange(plainFigure(event.target.value, units))
            }}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  )
}
