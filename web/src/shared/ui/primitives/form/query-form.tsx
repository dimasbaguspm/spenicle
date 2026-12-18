import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FormProvider, useForm, type DefaultValues, type FieldValues } from 'react-hook-form'

import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import { useDebounced } from './use-debounced'

type QueryFormOptions<Schema extends FieldValues> = {
  /** the filter as the URL currently carries it; the draft starts here */
  values: Schema
  /** called with the draft: on every change when `live`, on submit when not */
  onApply: (values: Schema) => void
  /** a rail applies as it changes; a sheet waits for its Apply */
  live?: boolean
  /** drops empty fields, so the URL never carries `?from=` */
  normalize?: ((values: Schema) => Schema) | undefined
  /** milliseconds of quiet before a live form writes; typing a date should cost one request */
  delay?: number | undefined
}

/** The draft lifecycle shared by the inline filter form and the drawer form. */
export function useQueryForm<Schema extends FieldValues>({
  values,
  onApply,
  live = false,
  normalize,
  delay = 300,
}: QueryFormOptions<Schema>) {
  const form = useForm<Schema>({ defaultValues: values as DefaultValues<Schema> })
  const [draft, setDraft] = useState(values)
  const tidy = (next: Schema): Schema => (normalize === undefined ? next : normalize(next))

  // the draft is the form's own value, read through one subscription: a staged form never
  // subscribes, because it applies on submit and nothing before that is a draft worth keeping
  useEffect(() => {
    if (!live) {
      return
    }

    return form.subscribe({
      formState: { values: true },
      callback: ({ values: next }) => {
        setDraft(next as Schema)
      },
    })
  }, [form, live])

  // a live form types as fast as a person: the write waits for the pause, and a remount (the parent
  // keys this by the URL) cancels the pending tick instead of firing it twice
  useDebounced(
    draft,
    (next) => {
      onApply(tidy(next))
    },
    delay,
    live,
  )

  const submit = () => {
    onApply(tidy(form.getValues()))
  }

  return { form, submit }
}

type QueryFormProps<Schema extends FieldValues> = QueryFormOptions<Schema> & {
  onClear?: (() => void) | undefined
  submitLabel?: string | undefined
  className?: string | undefined
  children: ReactNode
}

/**
 * A form whose value is a query, not a record: the same provider and the same `*Field` bindings as
 * `Form`, but no submission contract to the API. A live one writes each change straight to the
 * URL; a staged one keeps a draft until Apply.
 *
 * The parent keys this by the URL, so a filter that changes from the outside remounts a fresh draft
 * instead of fighting an effect.
 */
export function QueryForm<Schema extends FieldValues>({
  values,
  onApply,
  onClear,
  live = false,
  normalize,
  submitLabel,
  className,
  delay = 300,
  children,
}: QueryFormProps<Schema>) {
  const { t } = useTranslation()
  const { form, submit } = useQueryForm({ values, onApply, live, normalize, delay })

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className={cn('space-y-4', className)}
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        {children}

        {live ? (
          onClear === undefined ? null : (
            <Button type="button" tone="ghost" size="sm" block onClick={onClear}>
              {t('common.clear')}
            </Button>
          )
        ) : (
          <div className="flex items-center gap-2">
            {onClear === undefined ? null : (
              <Button type="button" tone="quiet" size="md" onClick={onClear}>
                {t('common.clear')}
              </Button>
            )}
            <Button type="submit" size="md" block>
              {submitLabel ?? t('common.apply')}
            </Button>
          </div>
        )}

        <Text as="p" tone="caption" className="sr-only">
          {t('credential.queryKept')}
        </Text>
      </form>
    </FormProvider>
  )
}
