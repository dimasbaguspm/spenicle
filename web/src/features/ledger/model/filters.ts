import type { EntryFilters } from '@/shared/api/types'
import type { FilterSpec } from '@/shared/lib/filter'
import { text } from '@/shared/lib/text'

/** What a ledger URL may carry. Strings only, because a URL is text and a filter is optional. */
export type EntrySearch = {
  from?: string | undefined
  to?: string | undefined
  account?: string | undefined
  category?: string | undefined
  payee?: string | undefined
  q?: string | undefined
  /**
   * `false` hides the reversal pairs, `true` shows only them, `all` shows both. Absent is the
   * default a register wants: the live ledger, without the rows a correction already replaced.
   */
  reversed?: 'true' | 'false' | 'all' | undefined
  reconciled?: 'true' | 'false' | undefined
  refs?: string | undefined
}

export const noEntryFilters: EntrySearch = {}

/** A URL is untrusted text: keep the keys the ledger understands and drop everything else. */
export function entrySearch(raw: Record<string, unknown>): EntrySearch {
  const reversed = text(raw.reversed)
  const reconciled = text(raw.reconciled)

  return {
    from: text(raw.from),
    to: text(raw.to),
    account: text(raw.account),
    category: text(raw.category),
    payee: text(raw.payee),
    q: text(raw.q),
    reversed:
      reversed === 'true' || reversed === 'false' || reversed === 'all' ? reversed : undefined,
    reconciled: reconciled === 'true' || reconciled === 'false' ? reconciled : undefined,
    refs: text(raw.refs),
  }
}

/** One place where a filter becomes a request, so a screen never spells a query param itself. */
export function entryQuery(search: EntrySearch, limit: number): EntryFilters {
  const query: EntryFilters = { limit }

  if (search.from !== undefined) {
    query.from = search.from
  }

  if (search.to !== undefined) {
    query.to = search.to
  }

  // an account and a category are both accounts on the wire, and the API widens a list:
  // "cash or groceries" is one `account_ref`, never two filters that could contradict
  const touching = [search.account, search.category].filter((list) => list !== undefined)

  if (touching.length > 0) {
    query.account_ref = touching.join(',')
  }

  if (search.payee !== undefined) {
    query.payee_ref = search.payee
  }

  if (search.q !== undefined) {
    query.query = search.q
  }

  // absent is the API's "both", so the screen's default has to be spelled: a register is the
  // live ledger, and the entry a correction replaced is only shown when it is asked for
  if (search.reversed !== 'all') {
    query.reversed = search.reversed ?? 'false'
  }

  if (search.reconciled !== undefined) {
    query.reconciled = search.reconciled
  }

  if (search.refs !== undefined) {
    query.refs = search.refs
  }

  return query
}

const filterKeys = [
  'from',
  'to',
  'account',
  'category',
  'payee',
  'q',
  'reversed',
  'reconciled',
  'refs',
] as const satisfies readonly (keyof EntrySearch)[]

/** How many things the person narrowed — a dimension the page already pins does not count. */
export function filterCount(
  search: EntrySearch,
  hidden: readonly (keyof EntrySearch)[] = [],
): number {
  return filterKeys.filter((key) => !hidden.includes(key) && search[key] !== undefined).length
}

/**
 * The entry filter as one value: the URL's reader, the API's query writer and the count. Any list
 * that narrows entries uses this, so `/ledger` and `/accounts/$ref` cannot drift apart.
 */
export const entryFilterSpec: FilterSpec<EntrySearch, EntryFilters> = {
  empty: noEntryFilters,
  parse: entrySearch,
  toQuery: entryQuery,
  active: filterCount,
}

/**
 * The three answers a list may give about reversals. No label: the control that shows them reads the
 * words from the catalog, so this stays a list of values.
 */
export const reversedChoices = [
  { key: 'entry.filters.live', value: '' },
  { key: 'entry.filters.reversedOnly', value: 'true' },
  { key: 'entry.filters.reversedAndLive', value: 'all' },
] as const

/** A draft is a URL waiting to happen: drop the empty fields before it becomes one. */
export function entryDraft(values: EntrySearch): EntrySearch {
  return entrySearch(values as Record<string, unknown>)
}
