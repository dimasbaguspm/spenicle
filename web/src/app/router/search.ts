import { analyticsSearch as parseAnalyticsSearch, type AnalyticsSearch } from '@/features/analytics'
import { captureSearch as parseCaptureSearch, type CaptureSearch } from '@/features/captures'
import { messageSearch as parseMessageSearch, type MessageSearch } from '@/features/intake'
import { entrySearch as parseEntrySearch, type EntrySearch } from '@/features/ledger'
import { withDrawerSearch } from '@/shared/lib/drawer-router'

export const analyticsSearch = withDrawerSearch(parseAnalyticsSearch)
export const captureSearch = withDrawerSearch(parseCaptureSearch)
export const entrySearch = withDrawerSearch(parseEntrySearch)
export const messageSearch = withDrawerSearch(parseMessageSearch)
export type { AnalyticsSearch, CaptureSearch, EntrySearch, MessageSearch }

export const entityRanges = ['12m', '24m', '36m', '60m'] as const

export type EntityRange = (typeof entityRanges)[number]

export const entityRangeSearch = withDrawerSearch(
  (raw: Record<string, unknown>): { range?: EntityRange } => {
    const range = entityRanges.find((value) => value === raw.range)

    return range === undefined ? {} : { range }
  },
)

export const entryModes = ['choose', 'manual', 'photo', 'voice'] as const

export type EntryMode = (typeof entryModes)[number]

export const newEntrySearch = withDrawerSearch((raw: Record<string, unknown>) => ({
  mode: (entryModes.find((mode) => mode === raw.mode) ?? 'choose') as EntryMode,
}))

export type RecurringPrefillSearch = {
  payee?: string
  account?: string
  category?: string
  amount?: string
}

export const recurringPrefillSearch = withDrawerSearch(
  (raw: Record<string, unknown>): RecurringPrefillSearch => {
    const carried: RecurringPrefillSearch = {}

    for (const key of ['payee', 'account', 'category', 'amount'] as const) {
      const value = raw[key]

      if (typeof value === 'string' && value !== '') {
        carried[key] = value
      }
    }

    return carried
  },
)
