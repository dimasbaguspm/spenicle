import { useFieldArray, Controller, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'

import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { linesTotal, type EntryFormValues } from '@/shared/lib/entry-form'
import { formatMoney, groupFigure, plainFigure, type MoneyScale } from '@/shared/lib/money'

type SplitLinesProps = {
  form: UseFormReturn<EntryFormValues>
  options: readonly { label: string; value: string }[]
  scale: MoneyScale
}

/**
 * The categories one payment paid for. A plain entry is a list of one, so there is no second form
 * to learn: the add and remove buttons are the whole difference between lunch and a receipt.
 *
 * The total is derived, never typed. Two figures that can disagree are two figures that will.
 */
export function SplitLines({ form, options, scale }: SplitLinesProps) {
  const { t } = useTranslation()
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'lines' })
  const lines = form.watch('lines') ?? []
  const total = linesTotal(lines, scale.units)

  return (
    <div className="space-y-3">
      {fields.map((field, index) => (
        <div key={field.id} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Controller
              control={form.control}
              name={`lines.${index}.categoryRef` as const}
              render={({ field: input, fieldState }) => (
                <Field
                  label={t('entry.composeForm.line', { n: index + 1 })}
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

          <div className="w-28 shrink-0">
            <Controller
              control={form.control}
              name={`lines.${index}.amount` as const}
              render={({ field: input, fieldState }) => (
                <Field
                  label={t('entry.composeForm.amountLabel')}
                  error={
                    fieldState.error === undefined
                      ? undefined
                      : t(fieldState.error.message as never)
                  }
                >
                  <TextInput
                    name={input.name}
                    inputMode="decimal"
                    placeholder="0"
                    value={groupFigure(input.value ?? '', scale.units)}
                    onChange={(event) => {
                      input.onChange(plainFigure(event.target.value, scale.units))
                    }}
                    onBlur={input.onBlur}
                  />
                </Field>
              )}
            />
          </div>

          <Button
            type="button"
            tone="ghost"
            size="sm"
            className="mt-6"
            aria-label={t('entry.composeForm.removeLine')}
            disabled={fields.length <= 1}
            onClick={() => {
              remove(index)
            }}
          >
            <X className="size-3.5" aria-hidden="true" strokeWidth={2} />
          </Button>
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          tone="quiet"
          size="sm"
          onClick={() => {
            append({ categoryRef: '', amount: '' })
          }}
        >
          {t('entry.composeForm.addLine')}
        </Button>

        <Text as="span" tone="caption" className="text-text-muted tabular-nums">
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
  totalMinor,
  scale,
}: {
  totalMinor: string | undefined
  scale: MoneyScale
}) {
  const { t } = useTranslation()

  if (totalMinor === undefined || totalMinor === '') {
    return null
  }

  return (
    <Text as="span" tone="caption" className="text-text-faint tabular-nums">
      {t('entry.composeForm.readTotal', {
        total: formatMoney(totalMinor, scale.units).absolute().toDisplay(scale.currency),
      })}
    </Text>
  )
}
