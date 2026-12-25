import { useFieldArray, Controller, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Plus, X } from 'lucide-react'

import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { linesTotal, type EntryFormValues } from '@/shared/lib/entry-form'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'

import { AmountField } from './amount-field'

type SplitLinesProps = {
  form: UseFormReturn<EntryFormValues>
  options: readonly { label: string; value: string }[]
  scale: MoneyScale
}

/**
 * The categories one payment paid for. A plain entry is a list of one, so there is no second form
 * to learn: the add and remove buttons are the whole difference between lunch and a receipt. On a
 * phone each split becomes a small card with its own Line header and a full-width category and
 * amount; a single line has no remove button and keeps the field labels only.
 *
 * The total is derived, never typed. Two figures that can disagree are two figures that will.
 */
export function SplitLines({ form, options, scale }: SplitLinesProps) {
  const { t } = useTranslation()
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'lines' })
  const lines = form.watch('lines') ?? []
  const total = linesTotal(lines, scale.units)
  const multiple = fields.length > 1

  return (
    <div className="space-y-3">
      {fields.map((field, index) => (
        <div
          key={field.id}
          className={cn(
            'space-y-2',
            multiple && 'border-border/70 bg-surface-sunken/20 rounded-lg border p-3',
          )}
        >
          {multiple ? (
            <div className="flex items-center justify-between gap-2">
              <Text as="p" tone="section" className="text-text-faint text-[0.625rem]">
                {t('entry.composeForm.line', { n: index + 1 })}
              </Text>
              <Button
                type="button"
                tone="ghost"
                size="sm"
                className="size-11 shrink-0 px-0"
                aria-label={`${t('entry.composeForm.removeLine')} ${index + 1}`}
                onClick={() => {
                  remove(index)
                }}
              >
                <X className="size-4" aria-hidden="true" strokeWidth={2} />
              </Button>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem] sm:items-start">
            <div className="min-w-0">
              <Controller
                control={form.control}
                name={`lines.${index}.categoryRef` as const}
                render={({ field: input, fieldState }) => (
                  <Field
                    label={t('entry.composeForm.category')}
                    error={
                      fieldState.error === undefined
                        ? undefined
                        : t(fieldState.error.message as never)
                    }
                  >
                    <SelectInput
                      value={input.value ?? ''}
                      options={[...options]}
                      placeholder={t('entry.composeForm.pickCategory')}
                      title={t('entry.composeForm.category')}
                      onChange={(next) => {
                        input.onChange(next)
                      }}
                    />
                  </Field>
                )}
              />
            </div>

            <div className="min-w-0">
              <AmountField
                name={`lines.${index}.amount` as const}
                label={t('entry.composeForm.amountLabel')}
                scale={scale}
              />
            </div>
          </div>
        </div>
      ))}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          tone="quiet"
          size="sm"
          className="w-full sm:w-auto"
          leadingIcon={Plus}
          onClick={() => {
            append({ categoryRef: '', amount: '' })
          }}
        >
          {t(multiple ? 'entry.composeForm.addLineMore' : 'entry.composeForm.addLine')}
        </Button>

        <Text as="span" tone="caption" className="text-text-muted tabular-nums sm:text-right">
          {t('entry.composeForm.total')}: {total.toDisplay(scale.currency)}
        </Text>
      </div>
    </div>
  )
}

/**
 * The read total beside a split the person is allocating, so a figure that differs from the
 * document is visible while it is being typed rather than after it is posted.
 */
export function SplitReference({
  reference,
}: {
  reference: { totalMinor: string; scale: MoneyScale } | undefined
}) {
  const { t } = useTranslation()

  if (reference === undefined || reference.totalMinor === '') {
    return null
  }

  return (
    <Text as="span" tone="caption" className="text-text-faint tabular-nums">
      {t('entry.composeForm.readTotal', {
        total: formatMoney(reference.totalMinor, reference.scale.units)
          .absolute()
          .toDisplay(reference.scale.currency),
      })}
    </Text>
  )
}
