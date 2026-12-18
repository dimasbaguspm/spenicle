import { useTranslation } from 'react-i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

import type { ActivityRow } from '../model/activity'

/** Four facts over the loaded rows: total, who acted, and where the activity piled up. */
export function ActivitySummary({ rows }: { rows: readonly ActivityRow[] }) {
  const { t } = useTranslation()
  const you = rows.filter((row) => row.actorKind === 'user').length
  const automatic = rows.length - you
  const byDay = new Map<string, number>()

  for (const row of rows) {
    byDay.set(row.day, (byDay.get(row.day) ?? 0) + 1)
  }

  const busiest = [...byDay.entries()].toSorted((left, right) => right[1] - left[1])[0]
  const cells = [
    { key: 'total', label: t('settings.activity.summary.total'), value: String(rows.length) },
    { key: 'you', label: t('settings.activity.summary.you'), value: String(you) },
    { key: 'auto', label: t('settings.activity.summary.automatic'), value: String(automatic) },
    {
      key: 'busiest',
      label: t('settings.activity.summary.busiest'),
      value: busiest === undefined ? '—' : formatDate(busiest[0], DateFormat.Day),
      caption:
        busiest === undefined
          ? undefined
          : t('settings.activity.summary.busiestCount', { count: busiest[1] }),
    },
  ]

  return (
    <Panel className="grid grid-cols-2 gap-x-5 gap-y-4 p-4 sm:gap-x-8 sm:p-5">
      {cells.map((cell) => (
        <div key={cell.key} className="min-w-0 space-y-1">
          <Text
            as="p"
            tone="caption"
            decoration="uppercase"
            className="text-text-faint text-[0.625rem] leading-none tracking-[0.14em]"
          >
            {cell.label}
          </Text>
          <Text
            as="p"
            tone="figure"
            className="text-text text-lg leading-tight break-words sm:text-xl"
          >
            {cell.value}
          </Text>
          {cell.caption === undefined ? null : (
            <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
              {cell.caption}
            </Text>
          )}
        </div>
      ))}
    </Panel>
  )
}
