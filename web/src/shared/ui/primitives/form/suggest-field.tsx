import { Controller, type FieldPath, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Field } from '@/shared/ui/primitives/field'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import {
  SuggestInput,
  type SuggestInputLabels,
  type SuggestOption,
} from '@/shared/ui/primitives/suggest-input'

type SuggestFieldProps<Schema extends FieldValues> = {
  name: FieldPath<Schema>
  label: string
  placeholder?: string | undefined
  options: readonly SuggestOption[]
  labels: SuggestInputLabels
  loading?: boolean | undefined
  disabled?: boolean | undefined
}

/** Joins a form text field to the suggestion list: the form holds what is typed, picked or not. */
export function SuggestField<Schema extends FieldValues>({
  name,
  label,
  placeholder,
  options,
  labels,
  loading,
  disabled,
}: SuggestFieldProps<Schema>) {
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
          <SuggestInput
            name={field.name}
            value={field.value === undefined || field.value === null ? '' : String(field.value)}
            options={options}
            labels={labels}
            placeholder={placeholder}
            loading={loading}
            disabled={disabled}
            onChange={(next) => {
              field.onChange(next)
            }}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  )
}
