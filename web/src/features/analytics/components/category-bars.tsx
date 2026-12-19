import { useTranslation } from 'react-i18next'

import { Anchor } from '@/shared/ui/primitives/anchor'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'

import { displayMinor } from '../model/reports'

export type CategoryBarRow = {
  ref: string
  name: string
  total: string
}

/** A ranked category list: a bar for the share and the exact figure beside it. */
export function CategoryBars({
  rows,
  scale,
  tone = 'spend',
  total: givenTotal,
}: {
  rows: readonly CategoryBarRow[]
  scale: MoneyScale
  tone?: 'spend' | 'income' | undefined
  /** the whole when rows are a capped top slice, so each share stays against the true total */
  total?: string | undefined
}) {
  const { t } = useTranslation()

  if (rows.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.report.noData')}
      </Text>
    )
  }

  const total =
    givenTotal === undefined
      ? rows.reduce((sum, row) => sum + BigInt(row.total), 0n)
      : BigInt(givenTotal)
  const peak = rows.reduce(
    (largest, row) => (BigInt(row.total) > largest ? BigInt(row.total) : largest),
    1n,
  )
  const bar =
    tone === 'income'
      ? 'bg-feature-analytics-series-income/65'
      : 'bg-feature-analytics-series-spend/65'

  return (
    <div className="space-y-1">
      {rows.map((row) => {
        const share =
          total === 0n ? 0 : Math.round((Number(BigInt(row.total)) * 100) / Number(total))
        const width = Math.max(2, Math.round((Number(BigInt(row.total)) * 100) / Number(peak)))

        return (
          <div key={row.ref} className="space-y-1.5 py-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <Text as="span" tone="caption" className="text-text min-w-0 truncate">
                <Anchor {...deeplink.category(row.ref)}>{row.name}</Anchor>
              </Text>
              <Text as="span" tone="figure" className="text-text-muted shrink-0 text-xs">
                {displayMinor(row.total, scale)}
                <span className="text-text-faint"> · {share}%</span>
              </Text>
            </div>
            <div className="bg-surface-raised/80 h-1.5 w-full overflow-hidden rounded-full">
              <div
                className={`h-full rounded-full ${bar}`}
                style={{ width: `${String(width)}%` }}
                aria-hidden="true"
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
