import { analyticsSearch, type AnalyticsSearch } from '@/features/analytics'
import { captureSearch, type CaptureSearch } from '@/features/captures'
import { messageSearch, type MessageSearch } from '@/features/intake'
import { entrySearch, type EntrySearch } from '@/features/ledger'

export { analyticsSearch, captureSearch, entrySearch, messageSearch }
export type { AnalyticsSearch, CaptureSearch, EntrySearch, MessageSearch }

export const entityRanges = ['12m', '24m', '36m', '60m'] as const

export type EntityRange = (typeof entityRanges)[number]

export const entityRangeSearch = (raw: Record<string, unknown>): { range?: EntityRange } => {
  const range = entityRanges.find((value) => value === raw.range)

  return range === undefined ? {} : { range }
}

export const entryModes = ['choose', 'manual', 'photo', 'voice'] as const

export type EntryMode = (typeof entryModes)[number]

export const newEntrySearch = (raw: Record<string, unknown>): { mode: EntryMode } => ({
  mode: entryModes.find((mode) => mode === raw.mode) ?? 'choose',
})

export type RecurringPrefillSearch = {
  payee?: string
  account?: string
  category?: string
  amount?: string
}

export const recurringPrefillSearch = (raw: Record<string, unknown>): RecurringPrefillSearch => {
  const carried: RecurringPrefillSearch = {}

  for (const key of ['payee', 'account', 'category', 'amount'] as const) {
    const value = raw[key]

    if (typeof value === 'string' && value !== '') {
      carried[key] = value
    }
  }

  return carried
}
