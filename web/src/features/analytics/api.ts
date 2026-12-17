import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { AnalyticsOverview, FocusTotals } from '../../shared/api/types'

/** The brief, once: months, category roots, payees, money accounts and two stats. */
export async function fetchOverview(from: string, to: string): Promise<AnalyticsOverview> {
  return unwrap<AnalyticsOverview>(
    api.GET('/api/analytics/overview', {
      params: { query: { from, to } },
    }),
  )
}

/** One payee or account, month by month: what its own page compares itself against. */
export async function fetchFocus(ref: string, from: string, to: string): Promise<FocusTotals> {
  return unwrap<FocusTotals>(
    api.GET('/api/analytics/focus', {
      params: { query: { ref, from, to } },
    }),
  )
}
