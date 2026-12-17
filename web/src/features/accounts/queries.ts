import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { createAccount, listAccounts, patchAccount, type AccountFilters } from './api'
import { queryClient } from '@/shared/api/query'
import { patchRow } from '@/shared/api/optimistic'
import type { AccountCreate, AccountPatch } from '@/shared/api/types'
import { reportStatus } from '@/shared/lib/status'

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
  const { t } = useTranslation()
  return useMutation({
    mutationFn: ({ ref, body }: PatchAccountVars) => patchAccount(ref, body),
    // the row says it before the server does, and a refusal hands the cache back as it was
    onMutate: ({ ref, body }) => patchRow(['accounts'], ref, { ...body }),
    onError: (_error, _vars, rollback) => {
      rollback?.()
    },
    onSuccess: async (_account, { body }) => {
      // an archive leaves the row where it is, so the row alone would be the only answer it gets
      if (body.archived !== undefined) {
        reportStatus({
          tone: 'done',
          message: t(body.archived ? 'status.archived' : 'status.restored'),
        })
      }

      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}
