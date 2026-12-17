import { DateFormat, formatDate } from '@/shared/lib/date'

type WindowKey =
  | 'export.windows.all'
  | 'export.windows.d30'
  | 'export.windows.d90'
  | 'export.windows.m12'
  | 'export.windows.ytd'
  | 'export.windows.lastYear'

/** The windows a job can be asked for; a window is a decision, so it is one list and one name. */
export const exportWindows: readonly { value: string; key: WindowKey }[] = [
  { value: 'all', key: 'export.windows.all' },
  { value: '30d', key: 'export.windows.d30' },
  { value: '90d', key: 'export.windows.d90' },
  { value: '12m', key: 'export.windows.m12' },
  { value: 'ytd', key: 'export.windows.ytd' },
  { value: 'last-year', key: 'export.windows.lastYear' },
]

export type ExportWindow = 'all' | '30d' | '90d' | '12m' | 'ytd' | 'last-year'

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
