import { useTranslation } from 'react-i18next'

import type { HabitDay, HabitSource, HabitWeekday } from '@/shared/api/types'
import { EntrySource } from '@/features/ledger'
import { Text } from '@/shared/ui/primitives/text'
import type { MoneyScale } from '@/shared/lib/money'

import { sourceLabelKeys, weekdayLabelKeys } from '../model/labels'
import { displayMinor, minorNumber } from '../model/reports'

export function WeekdayBars({
  weekdays,
  scale,
}: {
  weekdays: readonly HabitWeekday[]
  scale: MoneyScale
}) {
  const { t } = useTranslation()
  const peak = Math.max(1, ...weekdays.map((bucket) => minorNumber(bucket.spend_minor)))

  return (
    <div className="flex h-40 items-stretch gap-2">
      {weekdays.map((bucket, index) => {
        const value = minorNumber(bucket.spend_minor)
        const label = t(weekdayLabelKeys[index] ?? weekdayLabelKeys[0])
        const title = `${label} · ${displayMinor(bucket.spend_minor, scale)} · ${t(
          'analytics.report.entries',
          { count: bucket.entries },
        )}`

        return (
          <div key={bucket.weekday} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end justify-center">
              <div
                className={
                  value === 0
                    ? 'bg-border w-full max-w-7 rounded-t-sm'
                    : 'bg-feature-analytics-series-spend/70 hover:bg-feature-analytics-series-spend w-full max-w-7 rounded-t-sm transition-colors'
                }
                style={{
                  height:
                    value === 0
                      ? '1px'
                      : `${String(Math.max(3, Math.round((value / peak) * 100)))}%`,
                }}
                title={title}
              />
            </div>
            <Text
              as="span"
              tone="caption"
              className="text-text-faint w-full truncate text-center text-[0.625rem]"
            >
              {label}
            </Text>
          </div>
        )
      })}
    </div>
  )
}

export function DayHeatmap({ days, scale }: { days: readonly HabitDay[]; scale: MoneyScale }) {
  const { t } = useTranslation()
  const peak = Math.max(1, ...days.map((bucket) => minorNumber(bucket.spend_minor)))

  return (
    <ul
      aria-label={t('analytics.habits.dayTitle')}
      className="m-0 grid list-none grid-cols-7 gap-1.5 p-0 sm:grid-cols-[repeat(16,minmax(0,1fr))]"
    >
      {days.map((bucket) => {
        const value = minorNumber(bucket.spend_minor)
        const intensity =
          value === 0 ? 0 : Math.min(72, Math.max(12, Math.round((value / peak) * 72)))
        const text = t('analytics.habits.dayCell', {
          day: bucket.day,
          value: displayMinor(bucket.spend_minor, scale),
          count: bucket.entries,
        })

        return (
          <li
            key={bucket.day}
            aria-label={text}
            title={text}
            className="border-border/50 flex aspect-square min-h-8 items-center justify-center rounded-sm border text-[0.625rem]"
            style={
              value === 0
                ? undefined
                : {
                    backgroundColor: `color-mix(in srgb, var(--feature-analytics-series-spend) ${String(intensity)}%, transparent)`,
                    borderColor: 'transparent',
                  }
            }
          >
            <span className="text-text-muted font-mono tabular-nums">{bucket.day}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function SourceMix({
  sources,
  scale,
}: {
  sources: readonly HabitSource[]
  scale: MoneyScale
}) {
  const { t } = useTranslation()
  const ranked = sources.toSorted((left, right) => {
    const bySpend = minorNumber(right.spend_minor) - minorNumber(left.spend_minor)
    if (bySpend !== 0) {
      return bySpend
    }

    return minorNumber(right.income_minor) - minorNumber(left.income_minor)
  })
  const totalSpend = ranked.reduce((sum, row) => sum + BigInt(row.spend_minor), 0n)
  const peak = Math.max(1, ...ranked.map((row) => minorNumber(row.spend_minor)))

  if (ranked.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.habits.noSources')}
      </Text>
    )
  }

  return (
    <div className="space-y-3">
      {ranked.map((row) => {
        const labelKey = sourceLabelKeys[row.source as keyof typeof sourceLabelKeys]
        const label = labelKey === undefined ? row.source : t(labelKey)
        const spend = minorNumber(row.spend_minor)
        const width = Math.max(2, Math.round((spend / peak) * 100))
        const share =
          totalSpend === 0n
            ? 0
            : Math.round((Number(BigInt(row.spend_minor)) * 100) / Number(totalSpend))

        return (
          <div key={row.source} className="space-y-1.5">
            <div className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden="true">
                  <EntrySource source={row.source} />
                </span>
                <Text as="span" tone="caption" className="text-text truncate">
                  {label}
                </Text>
              </span>
              <Text as="span" tone="figure" className="text-text-muted shrink-0 text-xs">
                {displayMinor(row.spend_minor, scale)}
                <span className="text-text-faint"> · {share}%</span>
              </Text>
            </div>
            <div className="bg-surface-raised/80 h-1.5 w-full overflow-hidden rounded-full">
              <div
                className="bg-feature-analytics-series-spend/65 h-full rounded-full"
                style={{ width: `${String(width)}%` }}
                aria-hidden="true"
              />
            </div>
            <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
              {t('analytics.report.entries', { count: row.entries })}
              {BigInt(row.income_minor) === 0n
                ? ''
                : ` · ${t('analytics.brief.moneyIn')} ${displayMinor(row.income_minor, scale)}`}
            </Text>
          </div>
        )
      })}
    </div>
  )
}
