import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'

import { createAccount, listAccounts, patchAccount, type AccountFilters } from '@/api/accounts'
import { queryClient } from '@/api/query'
import type { AccountCreate, AccountPatch } from '@/api/types'

type PatchAccountVars = {
  ref: string
  body: AccountPatch
}

export function useAccounts(filters: AccountFilters = {}) {
  return useQuery({ queryKey: ['accounts', filters], queryFn: () => listAccounts(filters) })
}

/** The list screen pages: a cursor at a time, appended, until the API stops handing one out. */
export function useAccountPages(filters: Omit<AccountFilters, 'cursor'> = {}) {
  return useInfiniteQuery({
    queryKey: ['accounts', 'pages', filters],
    queryFn: ({ pageParam }) =>
      listAccounts({ ...filters, ...(pageParam === undefined ? {} : { cursor: pageParam }) }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.next_cursor,
  })
}

export function useCreateAccount() {
  return useMutation({
    mutationFn: (body: AccountCreate) => createAccount(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}

export function usePatchAccount() {
  return useMutation({
    mutationFn: ({ ref, body }: PatchAccountVars) => patchAccount(ref, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}
