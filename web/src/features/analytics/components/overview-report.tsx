import { useMoney } from '@/shared/hooks/use-money'

import { Brief } from './brief'
import { ReportState } from './report-state'
import type { AnalyticsQuery } from '../model/filters'
import { useOverview } from '../queries'

export function OverviewReport({ query }: { query: AnalyticsQuery }) {
  const money = useMoney()
  const overview = useOverview(query)

  if (overview.data === undefined) {
    return <ReportState error={overview.error} />
  }

  return <Brief overview={overview.data} scale={money.scale} />
}
