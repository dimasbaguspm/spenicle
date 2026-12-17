import { useNavigate, useSearch } from '@tanstack/react-router'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { useOverview } from '../queries'
import { useMoney } from '@/shared/hooks/use-money'
import { Brief } from '../components/brief'
import { monthsBack } from '../model/series'
import { useAnalyticsCopy } from '../copy'
import { useTranslation } from 'react-i18next'
import { useApiError } from '@/shared/hooks/use-api-error'

/** The five windows, and the title each one earns. `months` is what `monthsBack` turns into a range. */
type Window = {
  value: string
  key:
    | 'analytics.ranges.decade'
    | 'analytics.ranges.year'
    | 'analytics.ranges.half'
    | 'analytics.ranges.quarter'
    | 'analytics.ranges.month'
  titleKey:
    | 'analytics.ranges.decadeTitle'
    | 'analytics.ranges.yearTitle'
    | 'analytics.ranges.halfTitle'
    | 'analytics.ranges.quarterTitle'
    | 'analytics.ranges.monthTitle'
  months: number
}

/** Non-empty tuple: `windows[0]` is a window, so the fallback needs no `undefined` branch. */
const windows: readonly [Window, ...Window[]] = [
  {
    value: '10y',
    key: 'analytics.ranges.decade',
    months: 120,
    titleKey: 'analytics.ranges.decadeTitle',
  },
  {
    value: '12m',
    key: 'analytics.ranges.year',
    months: 12,
    titleKey: 'analytics.ranges.yearTitle',
  },
  {
    value: '6m',
    key: 'analytics.ranges.half',
    months: 6,
    titleKey: 'analytics.ranges.halfTitle',
  },
  {
    value: '3m',
    key: 'analytics.ranges.quarter',
    months: 3,
    titleKey: 'analytics.ranges.quarterTitle',
  },
  {
    value: '1m',
    key: 'analytics.ranges.month',
    months: 1,
    titleKey: 'analytics.ranges.monthTitle',
  },
]

const windowOf = (range: string): Window =>
  windows.find((window) => window.value === range) ?? windows[1] ?? windows[0]

/**
 * Twelve months as a brief, from one call: what the year left, the rhythm it left it in, one
 * ranking that covers both directions of the ledger, another by counterparty, and where the money
 * sat. `GET /api/analytics/overview` answers all of it in one round trip.
 */
export function AnalyticsPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const money = useMoney()
  const { range } = useSearch({ from: '/analytics' })
  const navigate = useNavigate({ from: '/analytics' })
  const window = windowOf(range ?? '12m')
  const copy = useAnalyticsCopy(t(window.titleKey))
  const options = windows.map((option) => ({ label: t(option.key), value: option.value }))
  const { from, to } = monthsBack(window.months)
  const overview = useOverview(from, to)

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <div className="w-48">
            <SelectInput
              aria-label={t('analytics.range')}
              value={window.value}
              options={options}
              onChange={(next) => {
                void navigate({
                  to: '/analytics',
                  search: { range: windowOf(next).value as '10y' | '12m' | '6m' | '3m' | '1m' },
                })
              }}
            />
          </div>
        }
      />

      {overview.data === undefined ? (
        <Panel>
          <Text as="p" tone="muted" className="p-5 sm:p-6">
            {overview.error === null ? t('analytics.reading') : apiError(overview.error)}
          </Text>
        </Panel>
      ) : (
        <>
          <Brief overview={overview.data} scale={money.scale} />
        </>
      )}
    </div>
  )
}

/**
 * One loud figure, then the evidence. The headline is what the year left — kept or short by — and
 * the three numbers beside it are money a person recognises: what came in, what went out, what a
 * month costs. The entry count is a caption, not a tile: it is bookkeeping, not money.
 */
