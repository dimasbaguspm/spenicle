import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'

import { createPayee, listPayees, patchPayee, type PayeeFilters } from '@/api/payees'
import { queryClient } from '@/api/query'
import type { PayeeCreate, PayeePatch } from '@/api/types'

type PatchPayeeVars = {
  ref: string
  body: PayeePatch
}

export function usePayees(filters: PayeeFilters = {}) {
  return useQuery({ queryKey: ['payees', filters], queryFn: () => listPayees(filters) })
}

/** The payee list pages the same way the register does: a cursor at a time. */
export function usePayeePages(filters: Omit<PayeeFilters, 'cursor'> = {}) {
  return useInfiniteQuery({
    queryKey: ['payees', 'pages', filters],
    queryFn: ({ pageParam }) =>
      listPayees({ ...filters, ...(pageParam === undefined ? {} : { cursor: pageParam }) }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.next_cursor,
  })
}

export function useCreatePayee() {
  return useMutation({
    mutationFn: (body: PayeeCreate) => createPayee(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['payees'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}

export function usePatchPayee() {
  return useMutation({
    mutationFn: ({ ref, body }: PatchPayeeVars) => patchPayee(ref, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['payees'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}
