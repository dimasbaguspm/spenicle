import { useTranslation } from 'react-i18next'

import { useLocale } from '@/app/providers'
import { useMoney } from '@/shared/hooks/use-money'
import { currencyLabel } from '@/shared/lib/currencies'
import type { MoneyScale } from '@/shared/lib/money'
import { Field } from '@/shared/ui/primitives/field'
import { SelectField } from '@/shared/ui/primitives/form'
import { Text } from '@/shared/ui/primitives/text'

/** One currency control shared by new, review and edit entry forms. */
export function EntryCurrencyField({
  scale,
  currency,
  locked = false,
}: {
  scale: MoneyScale
  currency: string
  locked?: boolean | undefined
}) {
  const { t } = useTranslation()
  const { language } = useLocale()
  const { currencies } = useMoney()
  const options =
    currencies.length > 0
      ? currencies.map((row) => ({ label: currencyLabel(row.code, language), value: row.code }))
      : [{ label: currencyLabel(scale.currency, language), value: scale.currency }]

  if (locked) {
    return (
      <div className="space-y-2">
        <Field label={t('entry.composeForm.currency')}>
          <Text as="p" tone="body" className="text-sm">
            {currencyLabel(currency, language)}
          </Text>
        </Field>
        <Text as="p" tone="caption" className="text-text-faint">
          {t('entry.composeForm.currencyLocked')}
        </Text>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <SelectField
        name="currency"
        label={t('entry.composeForm.currency')}
        options={options}
        placeholder={t('form.pickCurrency')}
      />
      {currency === scale.currency ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          {t('entry.composeForm.currencyHint', { base: scale.currency })}
        </Text>
      )}
    </div>
  )
}
