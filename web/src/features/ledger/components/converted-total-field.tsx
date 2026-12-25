import { useEffect, useRef } from 'react'
import { Controller } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { displayRate } from '@/features/rates'
import type { EntryFormValues } from '@/shared/lib/entry-form'
import {
  formatMoney,
  groupFigure,
  parseMoney,
  plainFigure,
  type MoneyScale,
} from '@/shared/lib/money'
import { Field } from '@/shared/ui/primitives/field'
import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'

import { convertedTotalMinor, rateForBaseTotal } from '../model/conversion'
import type { EditConversion } from '../model/edit'

/**
 * The base-currency total of a foreign entry, edited directly: the rate follows the base total
 * instead of asking a person to do the conversion in their head. Changing a native line keeps the
 * derived rate and moves this figure instead.
 */
export function ConvertedTotalField({
  conversion,
  entryScale,
}: {
  conversion: EditConversion
  entryScale: MoneyScale
}) {
  const { t } = useTranslation()
  const form = useFormProvider<EntryFormValues>()
  const baseScale = conversion.baseScale
  const baseTotal = form.watch('baseTotal') ?? ''
  const rate = form.watch('fxRate') ?? ''
  const amounts = (form.watch('lines') ?? []).map((line) => line.amount).join('|')
  const lines = form.getValues('lines') ?? []
  const lastAmounts = useRef(amounts)

  useEffect(() => {
    if (lastAmounts.current === amounts) {
      return
    }

    lastAmounts.current = amounts
    const currentLines = form.getValues('lines') ?? []
    const currentRate = form.getValues('fxRate') ?? ''
    const total = convertedTotalMinor(currentLines, entryScale.units, baseScale.units, currentRate)
    if (total !== undefined) {
      form.setValue('baseTotal', formatMoney(total, baseScale.units).toDecimal(), {
        shouldDirty: true,
      })
    }
  }, [amounts, baseScale.units, entryScale.units, form])

  const parsedBase = baseTotal.trim() === '' ? undefined : parseMoney(baseTotal, baseScale.units)
  const target = parsedBase === undefined ? undefined : BigInt(parsedBase.toMinor())
  const actual =
    rate === '' ? undefined : convertedTotalMinor(lines, entryScale.units, baseScale.units, rate)
  const mismatch =
    target !== undefined && target > 0n && actual !== undefined && BigInt(actual) !== target

  return (
    <div className="space-y-2">
      <Controller
        control={form.control}
        name="baseTotal"
        render={({ field, fieldState }) => (
          <Field
            label={t('entry.composeForm.convertedTotal', { currency: baseScale.currency })}
            error={
              fieldState.error === undefined ? undefined : t(fieldState.error.message as never)
            }
          >
            <TextInput
              name={field.name}
              inputMode="decimal"
              placeholder="0"
              value={groupFigure(
                typeof field.value === 'string' ? field.value : '',
                baseScale.units,
              )}
              onChange={(event) => {
                const raw = plainFigure(event.target.value, baseScale.units)
                field.onChange(raw)
                const minor = raw === '' ? 0n : BigInt(parseMoney(raw, baseScale.units).toMinor())
                if (minor <= 0n) {
                  form.setValue('fxRate', '', { shouldDirty: true })
                  return
                }
                const derived = rateForBaseTotal(
                  form.getValues('lines') ?? [],
                  entryScale.units,
                  baseScale.units,
                  minor.toString(),
                )
                form.setValue('fxRate', derived ?? '', { shouldDirty: true })
              }}
              onBlur={field.onBlur}
            />
          </Field>
        )}
      />
      {rate === '' ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          {t('entry.composeForm.convertedTotalHint', {
            native: entryScale.currency,
            base: baseScale.currency,
            rate: groupFigure(displayRate(rate), 2),
          })}
        </Text>
      )}
      {mismatch ? (
        <output className="text-text-faint block text-xs">
          {t('entry.composeForm.convertedTotalRounding', {
            actual: formatMoney(actual, baseScale.units).toDisplay(baseScale.currency),
          })}
        </output>
      ) : null}
    </div>
  )
}
