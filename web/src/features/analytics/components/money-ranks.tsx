import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'

import { rankSize as size, type RankRow } from '../model/overview'

/** The two directions, and what they are called on this panel. */
export type RankLabels = {
  spend: string
  receive: string
}

/** Where a row leads: the account behind it, or the payee. */
export type RankTarget = 'category' | 'payee'

/**
 * One ranking for both directions: expense rows grow left in brass, income rows grow right in jade,
 * a hairline down the middle. It is a list rather than a chart because every row is also a way in —
 * the name is a link to the account or the payee it names — and a chart axis cannot hold a link a
 * keyboard can reach.
 */
export function MoneyRanks({
  rows,
  scale,
  labels,
  target,
  limit = 10,
}: {
  rows: readonly RankRow[]
  scale: MoneyScale
  labels: RankLabels
  target: RankTarget
  limit?: number | undefined
}) {
  const { t } = useTranslation()

  if (rows.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.brief.nothingEither')}
      </Text>
    )
  }

  const shown = rows.slice(0, limit)
  const rest = rows.length - shown.length

  // each side against its own largest row: one shared scale would leave a year of rent as a stub
  // beside a year of salary. The figure at the end of the row is the exact one.
  const peak = (negative: boolean) =>
    Math.max(
      1,
      ...shown
        .filter((row) => row.value.startsWith('-') === negative)
        .map((row) => size(row.value)),
    )

  const spentPeak = peak(true)
  const earnedPeak = peak(false)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        {[
          { label: labels.spend, swatch: 'bg-feature-analytics-series-spend' },
          { label: labels.receive, swatch: 'bg-feature-analytics-series-income' },
        ].map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            <span className={`${item.swatch} size-1.5 rounded-full`} aria-hidden="true" />
            <Text as="span" tone="caption" className="text-text-muted">
              {item.label}
            </Text>
          </span>
        ))}
      </div>

      <List className="space-y-2.5">
        {shown.map((row) => {
          const negative = row.value.startsWith('-')
          const width = Math.max(
            1,
            Math.round((size(row.value) / (negative ? spentPeak : earnedPeak)) * 100),
          )
          const name = <span className="truncate">{row.name}</span>

          return (
            <ListItem
              key={row.key}
              className="grid grid-cols-[minmax(5.5rem,8.5rem)_minmax(0,1fr)_auto] items-center gap-3"
            >
              <Text as="span" tone="caption" className="text-text-muted min-w-0">
                {row.ref === undefined ? (
                  name
                ) : (
                  <Link
                    to={target === 'category' ? '/manage/categories/$ref' : '/manage/payees/$ref'}
                    params={{ ref: row.ref }}
                    className="hover:text-text block min-w-0 truncate transition-colors"
                  >
                    {row.name}
                  </Link>
                )}
              </Text>

              <span className="flex items-center" aria-hidden="true">
                <span className="flex flex-1 justify-end">
                  {negative ? (
                    <span
                      className="bg-feature-analytics-series-spend/65 block h-2 rounded-l-sm"
                      style={{ width: `${String(width)}%` }}
                    />
                  ) : null}
                </span>
                <span className="bg-border-strong h-3 w-px shrink-0" />
                <span className="flex flex-1">
                  {negative ? null : (
                    <span
                      className="bg-feature-analytics-series-income/60 block h-2 rounded-r-sm"
                      style={{ width: `${String(width)}%` }}
                    />
                  )}
                </span>
              </span>

              <Text as="span" tone="figure" className="text-text-muted shrink-0 text-xs">
                {formatMoney(row.value, scale.units).absolute().toDisplay()}
              </Text>
            </ListItem>
          )
        })}
      </List>

      {rest <= 0 ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          {t('analytics.brief.more', { count: rest })}
        </Text>
      )}
    </div>
  )
}
