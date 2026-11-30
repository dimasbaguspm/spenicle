import { Facts, Fact } from '@/components/primitives/facts'
import { Text } from '@/components/primitives/text'
import { parseMoney } from '@/lib/money'

import type { OpeningDraft } from './draft'

/** Both decisions, read back: what is about to be locked, and what the opening entry will be. */
export function ReviewStep({
  name,
  currency,
  openings,
  units,
  error,
}: {
  name: string
  currency: string
  openings: readonly OpeningDraft[]
  units: number
  error: string | undefined
}) {
  const starting =
    openings.length === 0
      ? 'none — the ledger starts at zero'
      : openings
          .map(
            (draft) =>
              `${draft.name.trim()} · ${parseMoney(minorOfDraft(draft.amount, units), units).toDisplay()} ${currency}`,
          )
          .join('\n')

  return (
    <section className="space-y-5">
      <Facts divided>
        <Fact label="Ledger" value={name.trim()} />
        <Fact label="Base currency" value={currency} />
        <Fact label="Starting accounts" value={starting} />
      </Facts>
      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
      <Text as="p" tone="caption" className="text-text-faint">
        Opening the ledger locks the currency and posts one balanced entry per account. After this,
        money only moves through entries.
      </Text>
    </section>
  )
}

/** A typed amount as minor units, or zero when it could not be read at this currency's scale. */
function minorOfDraft(amount: string, units: number): string {
  try {
    return parseMoney(amount.trim() === '' ? '0' : amount, units).toMinor()
  } catch {
    return '0'
  }
}
