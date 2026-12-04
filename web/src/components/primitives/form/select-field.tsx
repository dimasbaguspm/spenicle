import { Controller, type FieldPath, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Field } from '@/components/primitives/field'
import { useFormProvider } from '@/components/primitives/form/use-form-provider'
import { SelectInput } from '@/components/primitives/select-input'

type SelectFieldOption = {
  label: string
  value: string
}

type SelectFieldProps<Schema extends FieldValues> = {
  name: FieldPath<Schema>
  label: string
  options: SelectFieldOption[]
  placeholder?: string | undefined
}

/**
 * Joins the form to the listbox, whose selection is an array of one value and its clear is an
 * empty string: both are folded back to the single string the form stores.
 */
export function SelectField<Schema extends FieldValues>({
  name,
  label,
  options,
  placeholder,
}: SelectFieldProps<Schema>) {
  const form = useFormProvider<Schema>()
  const { t } = useTranslation()

  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <Field
          label={label}
          error={fieldState.error === undefined ? undefined : t(fieldState.error.message as never)}
        >
          <SelectInput
            value={field.value === undefined || field.value === null ? '' : String(field.value)}
            options={options}
            placeholder={placeholder}
            title={label}
            onChange={(next) => {
              field.onChange(next)
            }}
          />
        </Field>
      )}
    />
  )
}
