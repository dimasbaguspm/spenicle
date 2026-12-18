import { GitCompareArrows } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { Text } from '@/shared/ui/primitives/text'

import { previousWindow } from '../model/reports'

const rangeLabel = (from: string, to: string): string =>
  from === to
    ? formatDate(from, DateFormat.Day)
    : `${formatDate(from, DateFormat.Day)} – ${formatDate(to, DateFormat.Day)}`

/** The two windows on screen whenever comparison is on, so “vs previous” names its baseline. */
export function ComparisonStrip({
  from,
  to,
  className,
}: {
  from: string
  to: string
  className?: string | undefined
}) {
  const { t } = useTranslation()
  const previous = previousWindow(from, to)

  return (
    <div
      className={`border-accent/35 bg-accent/8 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border px-3 py-2 text-xs ${className ?? ''}`}
    >
      <span className="text-accent flex shrink-0 items-center gap-1.5 font-medium">
        <GitCompareArrows className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
        {t('analytics.compareStripLabel')}
      </span>
      <span className="text-text-muted flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>
          <Text as="span" tone="caption" className="text-text-faint mr-1">
            {t('analytics.compareCurrent')}
          </Text>
          <Text as="span" tone="figure" className="text-text text-[0.75rem]">
            {rangeLabel(from, to)}
          </Text>
        </span>
        <span className="text-text-faint" aria-hidden="true">
          vs
        </span>
        <span>
          <Text as="span" tone="caption" className="text-text-faint mr-1">
            {t('analytics.comparePrevious')}
          </Text>
          <Text as="span" tone="figure" className="text-text-muted text-[0.75rem]">
            {rangeLabel(previous.from, previous.to)}
          </Text>
        </span>
      </span>
    </div>
  )
}
