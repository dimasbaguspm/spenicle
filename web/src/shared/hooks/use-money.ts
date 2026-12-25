import { useMeta } from '@/shared/hooks/use-meta'
import { formatMoney, type Minor, type MoneyScale } from '@/shared/lib/money'

/**
 * One reading of the base currency: its code, its minor units, and the chain every figure on a
 * screen comes from. A screen passes `scale` down and never re-derives the decimals itself.
 */
export function useMoney() {
  const meta = useMeta()
  const currencies = meta.data?.currencies ?? []
  const currency = meta.data?.settings.base_currency ?? 'USD'
  const units = currencies.find((row) => row.code === currency)?.minor_units ?? 2
  const unitsOf = (code: string): number =>
    currencies.find((row) => row.code === code)?.minor_units ?? units
  const scale: MoneyScale = { currency, units, unitsOf }

  return {
    scale,
    currencies,
    /** one amount, at this instance's scale */
    amount: (minor: Minor) => formatMoney(minor, scale.units),
    /** one amount as a figure, without the code — a column carries that in its heading */
    figure: (minor: Minor) => formatMoney(minor, scale.units).toDisplay(),
  }
}
