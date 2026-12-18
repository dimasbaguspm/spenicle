import { useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { listAudit, type AuditFilters } from './api'

/** One row's own history, by ref: precise, any age, one request. */
export function useEntityAudit(kind: string, ref: string) {
  return useQuery({
    queryKey: ['audit', kind, ref],
    queryFn: () => listAudit({ entity_kind: kind, entity_ref: ref, limit: 50 }),
  })
}

/**
 * The reversal scan. A reversal is written against the mirror entry it created and only names its
 * parent in `to.reversal_of_ref`, so a page of ledger rows is what lets an entry see the reversal
 * that happened to it; `useEntityAudit` cannot, because the row is not keyed to the parent.
 */
export function useLedgerAudit() {
  return useQuery({
    queryKey: ['audit', 'ledger_entry', 'scan'],
    queryFn: () => listAudit({ entity_kind: 'ledger_entry', limit: 200 }),
  })
}

/** The whole journal, filtered: what the activity screen reads, with no entity pinned. */
export function useActivity(filters: AuditFilters) {
  return useQuery({
    queryKey: ['audit', 'activity', filters],
    queryFn: () => listAudit(filters),
  })
}

/** The activity explorer, a cursor at a time, so the summary and load-more read one chain. */
export function useActivityPages(filters: AuditFilters) {
  return useInfiniteQuery({
    queryKey: ['audit', 'activity', 'pages', filters],
    queryFn: ({ pageParam }) =>
      listAudit({ ...filters, ...(pageParam === undefined ? {} : { cursor: pageParam }) }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.next_cursor,
  })
}
