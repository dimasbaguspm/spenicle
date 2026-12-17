import { useTranslation } from 'react-i18next'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'

import { nextDueDays } from '../model/occurrences'

/**
 * The schedule read out loud: the next four days a rule fires, in the same figures the register
 * writes. A person checks a cadence by seeing the dates, not by trusting a word.
 */
export function OccurrenceList({
  cadence,
  first,
  count = 4,
  times = 0,
}: {
  cadence: string
  first: string
  count?: number
  /** the plan's own count: a fixed 3 occurrences is read back as three dates, not four */
  times?: number
}) {
  const { t } = useTranslation()
  const days = nextDueDays(cadence, first, times > 0 ? Math.min(count, times) : count)

  if (days.length === 0) {
    return null
  }

  return (
    <div className="border-border space-y-2 border-t pt-4">
      <Text as="p" tone="section">
        {times > 0 ? t('recurring.form.nextDue', { count: times }) : t('recurring.form.nextDueAny')}
      </Text>
      <List as="ol" className="flex flex-wrap gap-2">
        {days.map((day, index) => (
          <ListItem
            key={day}
            className="border-border text-text-muted rounded-full border px-2 py-0.5 text-[0.6875rem]"
          >
            <Text as="span" tone="figure" className="text-text-muted text-[0.6875rem]">
              {formatDate(day, DateFormat.Day)}
            </Text>
            {index === 0 ? (
              <span className="text-text-faint"> {t('recurring.form.first')}</span>
            ) : null}
          </ListItem>
        ))}
      </List>
    </div>
  )
}
