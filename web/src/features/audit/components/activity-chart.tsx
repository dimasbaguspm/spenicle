import { useTranslation } from 'react-i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import type { ActivityRow } from '../model/activity'

const chartGroupRole = 'group'

type Bucket = { day: string; you: number; app: number; total: number }

/** A small stacked day chart over the loaded rows; clicking a bar narrows to that day. */
export function ActivityChart({
  rows,
  activeDay,
  onPickDay,
}: {
  rows: readonly ActivityRow[]
  activeDay: string | undefined
  onPickDay: (day: string) => void
}) {
  const { t } = useTranslation()
  const days = new Map<string, Bucket>()

  for (const row of rows) {
    const held = days.get(row.day) ?? { day: row.day, you: 0, app: 0, total: 0 }
    if (row.actorKind === 'user') {
      held.you += 1
    } else {
      held.app += 1
    }
    held.total += 1
    days.set(row.day, held)
  }

  const buckets = [...days.values()]
    .toSorted((left, right) => left.day.localeCompare(right.day))
    .slice(-14)
  const max = Math.max(1, ...buckets.map((bucket) => bucket.total))

  return (
    <Panel className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Text as="p" tone="section">
          {t('settings.activity.chart.title')}
        </Text>
        <div className="text-text-faint flex items-center gap-3 text-[0.6875rem]">
          <span className="flex items-center gap-1.5">
            <span className="bg-primary size-2 rounded-full" aria-hidden="true" />
            {t('settings.activity.actors.you')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="bg-accent/80 size-2 rounded-full" aria-hidden="true" />
            {t('settings.activity.actors.worker')}
          </span>
        </div>
      </div>

      {buckets.length === 0 ? (
        <Text as="p" tone="muted" className="py-6 text-sm">
          {t('settings.activity.empty')}
        </Text>
      ) : (
        <div
          className="flex h-36 items-end gap-1.5 sm:h-44 sm:gap-2"
          role={chartGroupRole}
          aria-label={t('settings.activity.chart.label')}
        >
          {buckets.map((bucket) => {
            const active = activeDay === bucket.day
            const youShare = (bucket.you / bucket.total) * 100
            const appShare = (bucket.app / bucket.total) * 100

            return (
              <button
                key={bucket.day}
                type="button"
                aria-label={t('settings.activity.chart.bar', {
                  day: formatDate(bucket.day, DateFormat.Day),
                  count: bucket.total,
                })}
                aria-pressed={active}
                title={t('settings.activity.chart.bar', {
                  day: formatDate(bucket.day, DateFormat.Day),
                  count: bucket.total,
                })}
                onClick={() => {
                  onPickDay(bucket.day)
                }}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-md px-0.5 focus-visible:ring-2 focus-visible:ring-ui-focus-ring/60 focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'flex w-full max-w-8 flex-col justify-end overflow-hidden rounded-t-sm transition-opacity',
                    active ? 'ring-2 ring-accent' : 'opacity-85 group-hover:opacity-100',
                  )}
                  style={{
                    height: `${String(Math.max(10, Math.round((bucket.total / max) * 100)))}%`,
                  }}
                >
                  {bucket.app > 0 ? (
                    <span
                      className="bg-accent/80 w-full"
                      style={{ height: `${String(appShare)}%` }}
                    />
                  ) : null}
                  {bucket.you > 0 ? (
                    <span
                      className="bg-primary w-full"
                      style={{ height: `${String(youShare)}%` }}
                    />
                  ) : null}
                </span>
                <span
                  className={cn(
                    'font-mono text-[0.5625rem]',
                    active ? 'text-accent' : 'text-text-faint',
                  )}
                >
                  {bucket.day.slice(8, 10)}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <Text as="p" tone="caption" className="text-text-faint">
        {t('settings.activity.chart.hint')}
      </Text>
    </Panel>
  )
}
