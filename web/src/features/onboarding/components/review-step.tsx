import { useTranslation } from 'react-i18next'

import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { parseMoney } from '@/shared/lib/money'

import type { OpeningDraft } from '../model/draft'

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
  const { t } = useTranslation()

  const starting =
    openings.length === 0
      ? t('setup.review.none')
      : openings
          .map(
            (draft) =>
              `${draft.name.trim()} · ${parseMoney(minorOfDraft(draft.amount, units), units).toDisplay()} ${currency}`,
          )
          .join('\n')

  return (
    <section className="space-y-5">
      <Facts divided>
        <Fact label={t('setup.review.ledger')} value={name.trim()} />
        <Fact label={t('setup.review.base')} value={currency} />
        <Fact label={t('setup.review.starting')} value={starting} />
      </Facts>
      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
      <Text as="p" tone="caption" className="text-text-faint">
        {t('setup.review.note')}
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
