import { analyticsSearch as parseAnalyticsSearch, type AnalyticsSearch } from '@/features/analytics'
import { captureSearch as parseCaptureSearch, type CaptureSearch } from '@/features/captures'
import { messageSearch as parseMessageSearch, type MessageSearch } from '@/features/intake'
import { entrySearch as parseEntrySearch, type EntrySearch } from '@/features/ledger'
import { wizardSearch as parseWizardSearch, type WizardSearch } from '@/features/onboarding'
import { withDrawerSearch } from '@/shared/lib/drawer-router'
import { listSearch } from '@/shared/lib/list-query'

export const analyticsSearch = withDrawerSearch(parseAnalyticsSearch)
export const captureSearch = withDrawerSearch(parseCaptureSearch)
export const entrySearch = withDrawerSearch(parseEntrySearch)
export const messageSearch = withDrawerSearch(parseMessageSearch)
export const welcomeSearch = parseWizardSearch
export { listSearch }
export type { AnalyticsSearch, CaptureSearch, EntrySearch, MessageSearch, WizardSearch }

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

const refPattern = /^[0-9a-f]{32}$/

/** `/ledger/new?mode=manual&capture=<ref>` reviews a capture with the one entry composer. */
export type NewEntrySearch = {
  mode: EntryMode
  capture?: string
}

export const newEntrySearch = withDrawerSearch((raw: Record<string, unknown>): NewEntrySearch => {
  const capture =
    typeof raw.capture === 'string' && refPattern.test(raw.capture) ? raw.capture : undefined
  const mode = (entryModes.find((candidate) => candidate === raw.mode) ?? 'choose') as EntryMode

  return capture === undefined ? { mode } : { mode: 'manual', capture }
})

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
