import { useTranslation } from 'react-i18next'

import { useMoney } from '@/shared/hooks/use-money'
import { Anchor } from '@/shared/ui/primitives/anchor'
import { Panel } from '@/shared/ui/primitives/panel'
import { RatioBand } from '@/shared/ui/primitives/ratio-band'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'

import { DayHeatmap, SourceMix, WeekdayBars } from './habit-patterns'
import { LargestExpenses } from './largest-expenses'
import { ReportState } from './report-state'
import { StatGrid, type StatItem } from './stat-grid'
import { weekdayLabelKeys } from '../model/labels'
import type { AnalyticsQuery } from '../model/filters'
import { displayMinor, minorNumber, sharePercent } from '../model/reports'
import { useHabits } from '../queries'

export function HabitsReport({ query }: { query: AnalyticsQuery }) {
  const { t } = useTranslation()
  const { scale } = useMoney()
  const report = useHabits(query)

  if (report.data === undefined) {
    return <ReportState error={report.error} />
  }

  const data = report.data
  const weekdayPeak = data.weekdays.reduce((best, bucket) =>
    minorNumber(bucket.spend_minor) > minorNumber(best.spend_minor) ? bucket : best,
  )
  const weekdayLabel = t(weekdayLabelKeys[weekdayPeak.weekday] ?? weekdayLabelKeys[0])
  const totalSpend = data.sources
    .reduce((sum, source) => sum + BigInt(source.spend_minor), 0n)
    .toString()
  const recurringShare = sharePercent(data.recurring.spend_minor, totalSpend)
  const biggest = data.largest[0]

  const stats: StatItem[] = [
    {
      key: 'typical',
      label: t('analytics.habits.typical'),
      value: displayMinor(data.average_expense_minor, scale),
    },
    {
      key: 'recurring',
      label: t('analytics.habits.recurring'),
      value: displayMinor(data.recurring.spend_minor, scale),
      caption: t('analytics.habits.recurringShare', { share: recurringShare }),
    },
    {
      key: 'weekday',
      label: t('analytics.habits.busiestWeekday'),
      value: displayMinor(weekdayPeak.spend_minor, scale),
      caption: weekdayLabel,
    },
    {
      key: 'biggest',
      label: t('analytics.habits.biggestExpense'),
      value: biggest === undefined ? '—' : displayMinor(biggest.amount_minor, scale),
      caption:
        biggest === undefined ? undefined : (
          <>
            {biggest.payee_ref !== undefined && biggest.payee_name?.trim() ? (
              <Anchor {...deeplink.payee(biggest.payee_ref)}>{biggest.payee_name.trim()}</Anchor>
            ) : biggest.category_ref !== undefined && biggest.category_name?.trim() ? (
              <Anchor {...deeplink.category(biggest.category_ref)}>
                {biggest.category_name.trim()}
              </Anchor>
            ) : (
              biggest.payee_name?.trim() || biggest.category_name?.trim() || undefined
            )}
          </>
        ),
    },
  ]

  const recurringValue = minorNumber(data.recurring.spend_minor)
  const otherValue = minorNumber(data.recurring.other_spend_minor)

  return (
    <>
      <StatGrid items={stats} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('analytics.habits.weekdayTitle')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.habits.weekdayHint')}
            </Text>
          </div>
          <WeekdayBars weekdays={data.weekdays} scale={scale} />
        </Panel>

        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('analytics.habits.dayTitle')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.habits.dayHint')}
            </Text>
          </div>
          <DayHeatmap days={data.days} scale={scale} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('analytics.habits.sources')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.habits.sourceHint')}
            </Text>
          </div>
          <SourceMix sources={data.sources} scale={scale} />
        </Panel>

        <Panel gap="4" pad="md">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('analytics.habits.recurringTitle')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('analytics.habits.recurringShare', { share: recurringShare })}
            </Text>
          </div>
          <RatioBand
            ariaLabel={t('analytics.habits.recurringTitle')}
            segments={[
              {
                key: 'recurring',
                label: `${t('analytics.habits.recurringLabel')} · ${displayMinor(
                  data.recurring.spend_minor,
                  scale,
                )}`,
                fraction: recurringValue,
                tone: 'out',
              },
              {
                key: 'other',
                label: `${t('analytics.habits.oneOffLabel')} · ${displayMinor(
                  data.recurring.other_spend_minor,
                  scale,
                )}`,
                fraction: otherValue,
                tone: 'neutral',
              },
            ]}
          />
          <div className="border-border/70 grid grid-cols-2 gap-3 border-t pt-3">
            <div className="space-y-0.5">
              <Text as="p" tone="caption" className="text-text-faint">
                {t('analytics.habits.recurringLabel')}
              </Text>
              <Text as="p" tone="figure" className="text-text text-xs">
                {t('analytics.report.entries', { count: data.recurring.entries })}
              </Text>
            </div>
            <div className="space-y-0.5">
              <Text as="p" tone="caption" className="text-text-faint">
                {t('analytics.habits.oneOffLabel')}
              </Text>
              <Text as="p" tone="figure" className="text-text text-xs">
                {t('analytics.report.entries', { count: data.recurring.other_entries })}
              </Text>
            </div>
          </div>
        </Panel>
      </div>

      <Panel gap="4" pad="md">
        <div className="space-y-0.5">
          <Text as="p" tone="section">
            {t('analytics.habits.outliers')}
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {t('analytics.habits.outliersHint', {
              value: displayMinor(data.average_expense_minor, scale),
            })}
          </Text>
        </div>
        <LargestExpenses
          expenses={data.largest}
          scale={scale}
          typical={data.average_expense_minor}
        />
      </Panel>
    </>
  )
}
