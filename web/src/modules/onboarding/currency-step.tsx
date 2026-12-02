import { useTranslation } from 'react-i18next'

import { Field } from '@/components/primitives/field'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'

/** The base currency, chosen before anything is priced in it. */
export function CurrencyStep({
  currency,
  options,
  onChange,
}: {
  currency: string
  options: { label: string; value: string }[]
  onChange: (next: string) => void
}) {
  const { t } = useTranslation()

  return (
    <section className="space-y-4">
      <Field label={t('setup.currency.label')}>
        <SelectInput
          value={currency}
          options={options}
          placeholder={t('setup.currency.placeholder')}
          onChange={onChange}
        />
      </Field>
      <Text as="p" tone="caption" className="text-text-faint">
        {t('setup.currency.note')}
      </Text>
    </section>
  )
}
