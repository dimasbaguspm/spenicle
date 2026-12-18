import { monthsBack } from './series'

export const analyticsRanges = ['10y', '12m', '6m', '3m', '1m'] as const
export type AnalyticsRange = (typeof analyticsRanges)[number]

export const analyticsReports = [
  'overview',
  'cashflow',
  'spending',
  'income',
  'payees',
  'accounts',
  'habits',
] as const
export type AnalyticsReport = (typeof analyticsReports)[number]

export const analyticsSources = [
  'manual',
  'share',
  'email',
  'statement',
  'recurring',
  'adjustment',
] as const
export type AnalyticsSource = (typeof analyticsSources)[number]

/** What the analytics URL carries. Strings only, because a URL is text. */
export type AnalyticsSearch = {
  range?: AnalyticsRange | undefined
  from?: string | undefined
  to?: string | undefined
  account?: string | undefined
  category?: string | undefined
  payee?: string | undefined
  source?: string | undefined
  compare?: 'previous' | undefined
  report?: AnalyticsReport | undefined
}

export type AnalyticsQuery = {
  from: string
  to: string
  account_ref?: string
  category_ref?: string
  payee_ref?: string
  source?: string
  compare?: 'previous'
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/
const refPattern = /^[0-9a-f]{32}$/
const sourceSet = new Set<string>(analyticsSources)

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

const day = (value: unknown): string | undefined => {
  const raw = text(value)

  return raw !== undefined && dayPattern.test(raw) ? raw : undefined
}

const refList = (value: unknown): string | undefined => {
  const raw = text(value)
  if (raw === undefined) {
    return undefined
  }

  const refs = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => refPattern.test(part))

  return refs.length === 0 ? undefined : refs.join(',')
}

const sourceList = (value: unknown): string | undefined => {
  const raw = text(value)
  if (raw === undefined) {
    return undefined
  }

  const sources = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => sourceSet.has(part))

  return sources.length === 0 ? undefined : sources.join(',')
}

/** A URL is untrusted text: keep the keys analytics understands and drop everything else. */
export function analyticsSearch(raw: Record<string, unknown>): AnalyticsSearch {
  const range = analyticsRanges.find((value) => value === raw.range)
  const report = analyticsReports.find((value) => value === raw.report)

  return {
    range,
    from: day(raw.from),
    to: day(raw.to),
    account: refList(raw.account),
    category: refList(raw.category),
    payee: refList(raw.payee),
    source: sourceList(raw.source),
    compare: raw.compare === 'previous' ? 'previous' : undefined,
    report,
  }
}

/** The fallback range in months; analytics opens on a year. */
export function rangeMonths(range: AnalyticsRange | undefined): number {
  switch (range) {
    case '10y':
      return 120
    case '6m':
      return 6
    case '3m':
      return 3
    case '1m':
      return 1
    default:
      return 12
  }
}

/** The window the URL asks for, with custom endpoints overriding the preset side by side. */
export function analyticsWindow(
  search: AnalyticsSearch,
  now = new Date(),
): { from: string; to: string } {
  const base = monthsBack(rangeMonths(search.range), now)

  return {
    from: search.from ?? base.from,
    to: search.to ?? base.to,
  }
}

/** One place where a URL becomes the API's query, so a report never spells a param itself. */
export function analyticsQuery(search: AnalyticsSearch, now = new Date()): AnalyticsQuery {
  const window = analyticsWindow(search, now)
  const query: AnalyticsQuery = { from: window.from, to: window.to }

  if (search.account !== undefined) {
    query.account_ref = search.account
  }

  if (search.category !== undefined) {
    query.category_ref = search.category
  }

  if (search.payee !== undefined) {
    query.payee_ref = search.payee
  }

  if (search.source !== undefined) {
    query.source = search.source
  }

  if (search.compare === 'previous') {
    query.compare = 'previous'
  }

  return query
}

/** A draft is a URL waiting to happen: sanitize it and drop the empty fields. */
export function analyticsDraft(values: AnalyticsSearch): AnalyticsSearch {
  return analyticsSearch(values as Record<string, unknown>)
}

const filterKeys = ['from', 'to', 'account', 'category', 'payee', 'source'] as const

/** How many filters are actively narrowing the ledger, for the toolbar badge. */
export function analyticsFilterCount(search: AnalyticsSearch): number {
  return filterKeys.filter((key) => search[key] !== undefined).length
}
