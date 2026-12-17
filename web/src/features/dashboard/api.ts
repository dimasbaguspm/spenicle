import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { Dashboard } from '../../shared/api/types'

/** The landing screen in one call: window totals, the month series, pending captures, the top category. */
export async function fetchDashboard(from: string, to: string): Promise<Dashboard> {
  return unwrap<Dashboard>(
    api.GET('/api/dashboard', {
      params: { query: { from, to } },
    }),
  )
}
