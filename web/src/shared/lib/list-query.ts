import { text } from './text'

export const listStatuses = ['all', 'active', 'archived'] as const
export type ListStatus = (typeof listStatuses)[number]
export type ListFilterStatus = Exclude<ListStatus, 'all'>

/** What a management list URL carries: a name search and the live/archived switch. */
export type ListSearch = {
  q?: string | undefined
  status?: ListFilterStatus | undefined
}

export function listSearch(raw: Record<string, unknown>): ListSearch {
  const query = text(raw.q)
  const status = listStatuses.find(
    (candidate): candidate is ListFilterStatus => candidate !== 'all' && candidate === raw.status,
  )

  return {
    ...(query === undefined ? {} : { q: query }),
    ...(status === undefined ? {} : { status }),
  }
}

/** The one place a list URL becomes the API's query params. */
export function listApiQuery(search: ListSearch): { query?: string; archived?: 'true' | 'false' } {
  return {
    ...(search.q === undefined ? {} : { query: search.q }),
    ...(search.status === 'active'
      ? { archived: 'false' as const }
      : search.status === 'archived'
        ? { archived: 'true' as const }
        : {}),
  }
}
