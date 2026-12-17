import type { MonthTotal } from '@/shared/api/types'
import { useTranslation } from 'react-i18next'
import { Text } from '@/shared/ui/primitives/text'
import type { MoneyScale } from '@/shared/lib/money'

import { MonthBars } from './month-bars'
import { monthBars } from '../model/series'

/** The series, or the sentence that says there is nothing to draw yet. */
export function MonthSeries({
  months,
  scale,
  height,
}: {
  months: readonly MonthTotal[]
  scale: MoneyScale
  height?: string | undefined
}) {
  const { t } = useTranslation()
  const bars = monthBars(months, scale)

  if (bars.every((bar) => bar.value === 0)) {
    return (
      <Text as="p" tone="muted">
        {t('credential.nothingMoved')}
      </Text>
    )
  }

  return <MonthBars bars={bars} height={height} />
}
