import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FormProvider, type DefaultValues, type FieldValues } from 'react-hook-form'

import { useDesktop } from '@/shared/ui/primitives/breakpoint'
import { Button } from '@/shared/ui/primitives/button'
import { Drawer, drawerPanelId } from '@/shared/ui/primitives/drawer'
import { Text } from '@/shared/ui/primitives/text'

import { useQueryForm } from './query-form'

type QueryDrawerProps<Schema extends FieldValues> = {
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  description?: string | undefined
  /** the filter as the URL currently carries it; opening resets the draft to this value */
  values: Schema
  onApply: (values: Schema) => void
  onClear: () => void
  clearDisabled?: boolean | undefined
  normalize?: ((values: Schema) => Schema) | undefined
  submitLabel?: string | undefined
  initialFocusEl?: (() => HTMLElement | null) | undefined
  finalFocusEl?: (() => HTMLElement | null) | undefined
  children: ReactNode
}

function firstField(): HTMLElement | null {
  const panel = document.getElementById(drawerPanelId)

  return (
    panel?.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
    ) ??
    panel?.querySelector<HTMLElement>('button:not([disabled])') ??
    null
  )
}

/**
 * A filter drawer: right slide-over on a desk, bottom sheet on a phone, same fields and the same
 * pinned footer. The body scrolls; Clear and Apply never leave the screen. Opening resets the
 * staged draft to the URL's current filter.
 */
export function QueryDrawer<Schema extends FieldValues>({
  open,
  onOpenChange,
  label,
  description,
  values,
  onApply,
  onClear,
  clearDisabled = false,
  normalize,
  submitLabel,
  initialFocusEl,
  finalFocusEl,
  children,
}: QueryDrawerProps<Schema>) {
  const { t } = useTranslation()
  const desktop = useDesktop()
  const rawId = useId()
  const formId = `query-drawer-${rawId.replaceAll(':', '')}`
  const { form, submit } = useQueryForm({ values, onApply, normalize })
  const wasOpen = useRef(open)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(values as DefaultValues<Schema>)
    }

    wasOpen.current = open
  }, [form, open, values])

  // On a desk the first field is the useful landing; on a phone Ark's first control keeps the
  // keyboard closed until the person asks for a field.
  const focusOnOpen = desktop ? (initialFocusEl ?? firstField) : initialFocusEl

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      label={label}
      description={description}
      side={desktop ? 'right' : 'bottom'}
      initialFocusEl={focusOnOpen}
      finalFocusEl={finalFocusEl}
      footer={
        <>
          <Button type="button" tone="quiet" size="md" disabled={clearDisabled} onClick={onClear}>
            {t('common.clear')}
          </Button>
          <Button type="submit" form={formId} size="md" className="flex-1">
            {submitLabel ?? t('common.apply')}
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form
          id={formId}
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          {children}
          <Text as="p" tone="caption" className="sr-only">
            {t('credential.queryKept')}
          </Text>
        </form>
      </FormProvider>
    </Drawer>
  )
}
