import { useQuery } from '@tanstack/react-query'

import { fetchFocus, fetchOverview } from '@/api/analytics'

/** The one call the analytics screen makes: everything the brief draws arrives together. */
export function useOverview(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'overview', from, to],
    queryFn: () => fetchOverview(from, to),
  })
}

/** The focused read: one payee or one account, over the same window as the brief beside it. */
export function useFocus(ref: string, from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'focus', ref, from, to],
    queryFn: () => fetchFocus(ref, from, to),
    enabled: ref !== '',
  })
}
