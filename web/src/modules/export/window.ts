import { DateFormat, formatDate } from '@/lib/date'

/** The windows a job can be asked for; a window is a decision, so it is one list and one name. */
export const exportWindows = [
  { value: 'all', label: 'All time' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'ytd', label: 'This year' },
  { value: 'last-year', label: 'Last year' },
] as const

export type ExportWindow = (typeof exportWindows)[number]['value']

const iso = (day: Date) => formatDate(day, DateFormat.Iso)

/**
 * The two local days the API takes for a window. `all` sends neither, because an absent bound is
 * an instruction: the job covers the whole ledger. The count windows include today and count it.
 */
export function exportBounds(
  window: ExportWindow,
  now = new Date(),
): { from?: string; to?: string } {
  const year = now.getFullYear()
  const today = iso(now)

  switch (window) {
    case '30d':
      return { from: iso(new Date(year, now.getMonth(), now.getDate() - 29)), to: today }
    case '90d':
      return { from: iso(new Date(year, now.getMonth(), now.getDate() - 89)), to: today }
    case '12m':
      return { from: iso(new Date(year, now.getMonth() - 12, now.getDate() + 1)), to: today }
    case 'ytd':
      return { from: `${String(year)}-01-01`, to: today }
    case 'last-year':
      return { from: `${String(year - 1)}-01-01`, to: `${String(year - 1)}-12-31` }
    case 'all':
      return {}
  }
}
