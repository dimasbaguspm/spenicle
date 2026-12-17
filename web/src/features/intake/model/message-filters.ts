import type { Paths } from '@/shared/api/types'
import { text } from '@/shared/lib/text'

type MessageFilters = NonNullable<Paths['/api/intake/messages']['get']['parameters']['query']>

/** The statuses a mail can end in; anything else in a URL is dropped. */
export const messageStatuses = ['captured', 'skipped', 'failed', 'gone'] as const

export type MessageStatusFilter = (typeof messageStatuses)[number]

/** What a mailbox URL may carry. Strings only, like every other filter in the app. */
export type MessageSearch = {
  q?: string | undefined
  status?: MessageStatusFilter | undefined
  from?: string | undefined
  watch?: string | undefined
  since?: string | undefined
}

export const noMessageFilters: MessageSearch = {}

/** A URL is untrusted text: keep the keys the mailbox understands and drop everything else. */
export function messageSearch(raw: Record<string, unknown>): MessageSearch {
  const status = text(raw.status)

  return compactMessageSearch({
    q: text(raw.q),
    status: messageStatuses.find((value) => value === status),
    from: text(raw.from),
    watch: text(raw.watch),
    since: text(raw.since),
  })
}

/** Drop the empty keys so a cleared filter does not leave `?q=` behind. */
export function compactMessageSearch(search: MessageSearch): MessageSearch {
  const next: MessageSearch = {}

  for (const key of ['q', 'status', 'from', 'watch', 'since'] as const) {
    const value = search[key]

    if (value !== undefined && value !== '') {
      next[key] = value as never
    }
  }

  return next
}

/** One place where the mailbox URL becomes a request, so no screen spells a query param itself. */
export function messageQuery(search: MessageSearch, limit: number): Omit<MessageFilters, 'cursor'> {
  const query: Omit<MessageFilters, 'cursor'> = { limit }

  if (search.q !== undefined) {
    query.q = search.q
  }

  if (search.status !== undefined) {
    query.status = search.status
  }

  if (search.from !== undefined) {
    query.from = search.from
  }

  if (search.watch !== undefined) {
    query.watch = search.watch
  }

  if (search.since !== undefined) {
    query.since = search.since
  }

  return query
}

/** How many things the reader narrowed; the default view counts zero. */
export function messageFilterCount(search: MessageSearch): number {
  return (['q', 'status', 'from', 'watch', 'since'] as const).filter(
    (key) => search[key] !== undefined && search[key] !== '',
  ).length
}
