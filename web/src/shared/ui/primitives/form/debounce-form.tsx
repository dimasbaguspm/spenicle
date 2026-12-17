import { type ReactNode } from 'react'
import {
  FormProvider,
  useForm,
  useWatch,
  type DefaultValues,
  type FieldValues,
  type UseFormReturn,
} from 'react-hook-form'

import { cn } from '@/shared/lib/cn'

import { useDebounced } from './use-debounced'

type DebounceOptions = {
  /** milliseconds of quiet before `onDebounce` runs; radash owns the timer */
  delay: number
}

const defaultOptions: DebounceOptions = { delay: 400 }

type DebounceFormProps<Schema extends FieldValues> = {
  defaultValues: DefaultValues<Schema>
  onDebounce: (values: Schema, form: UseFormReturn<Schema>) => void
  options?: DebounceOptions | undefined
  className?: string | undefined
  children?: ((form: UseFormReturn<Schema>) => ReactNode) | undefined
}

/**
 * The sibling of `Form` for a screen that saves as it types: same provider, no submit button. The
 * timer belongs to `useDebounced`, so this file is the provider and nothing else.
 */
export function DebounceForm<Schema extends FieldValues>({
  defaultValues,
  onDebounce,
  options = defaultOptions,
  className,
  children,
}: DebounceFormProps<Schema>) {
  const form = useForm<Schema>({ defaultValues })
  const values = useWatch({ control: form.control }) as Schema

  useDebounced(
    values,
    (next) => {
      onDebounce(next, form)
    },
    options.delay,
  )

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className={cn('space-y-4', className)}
        onSubmit={(event) => {
          event.preventDefault()
        }}
      >
        {children?.(form)}
      </form>
    </FormProvider>
  )
}
