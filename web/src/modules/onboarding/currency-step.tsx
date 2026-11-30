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
  return (
    <section className="space-y-4">
      <Field label="What is the ledger kept in?">
        <SelectInput
          value={currency}
          options={options}
          placeholder="pick a currency"
          onChange={onChange}
        />
      </Field>
      <Text as="p" tone="caption" className="text-text-faint">
        Every balance is reported in this currency and every foreign amount is converted into it at
        the rate of its own day. It is fixed once the instance opens — pick the one you are paid in,
        not the one you save in.
      </Text>
    </section>
  )
}
