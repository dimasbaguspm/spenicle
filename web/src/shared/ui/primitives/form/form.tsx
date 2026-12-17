import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FormProvider,
  useForm,
  type DefaultValues,
  type FieldValues,
  type Resolver,
  type UseFormReturn,
} from 'react-hook-form'

import { ActionBar } from '@/shared/ui/primitives/action-bar'
import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

type FormProps<Schema extends FieldValues> = {
  defaultValues: DefaultValues<Schema>
  onSubmit: (values: Schema) => void | Promise<void>
  resolver?: Resolver<Schema> | undefined
  onCancel?: (() => void) | undefined
  submitLabel?: string | undefined
  cancelLabel?: string | undefined
  /** replaces the default action row, for a form that submits from somewhere else */
  footer?: ReactNode | undefined
  className?: string | undefined
  /** the form instance is handed over, but the fields do not need it: they read the provider */
  children?: ((form: UseFormReturn<Schema>) => ReactNode) | undefined
}

/**
 * react-hook-form owns the state, the submission and the per-field subscription; this file
 * owns the one `<form>`, the provider that a `*Field` child finds its form through, and the
 * two buttons at the bottom. Rules stay where they belong: a `resolver` (an Effect schema)
 * for the shape, a `Field`'s own `error` for the message a person reads.
 */
export function Form<Schema extends FieldValues>({
  defaultValues,
  onSubmit,
  resolver,
  onCancel,
  submitLabel,
  cancelLabel,
  footer,
  className,
  children,
}: FormProps<Schema>) {
  const { t } = useTranslation()
  const form = useForm<Schema>({ defaultValues, ...(resolver === undefined ? {} : { resolver }) })
  const rootError = form.formState.errors.root?.message

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className={cn('space-y-4', className)}
        onSubmit={(event) => {
          void form.handleSubmit(onSubmit)(event)
        }}
      >
        {children?.(form)}
        {rootError === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {t(rootError as never)}
          </Text>
        )}
        {footer ?? (
          <ActionBar>
            {onCancel === undefined ? null : (
              <Button type="button" tone="quiet" onClick={onCancel}>
                {cancelLabel ?? t('common.cancel')}
              </Button>
            )}
            <Button type="submit" className="flex-1" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? t('common.saving') : (submitLabel ?? t('common.save'))}
            </Button>
          </ActionBar>
        )}
      </form>
    </FormProvider>
  )
}
