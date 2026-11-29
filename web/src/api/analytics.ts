import { api } from './client'
import { apiError } from './error'
import type { AnalyticsOverview, FocusTotals, Paths } from './types'

type OverviewBody =
  Paths['/api/analytics/overview']['get']['responses'][200]['content']['application/json']

/** The brief, once: months, category roots, payees, money accounts and two stats. */
export async function fetchOverview(from: string, to: string): Promise<AnalyticsOverview> {
  const { data, error, response } = await api.GET('/api/analytics/overview', {
    params: { query: { from, to } },
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as OverviewBody as AnalyticsOverview
}

/** One payee or account, month by month: what its own page compares itself against. */
export async function fetchFocus(ref: string, from: string, to: string): Promise<FocusTotals> {
  const { data, error, response } = await api.GET('/api/analytics/focus', {
    params: { query: { ref, from, to } },
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as FocusTotals
}
