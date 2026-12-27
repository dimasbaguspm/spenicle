import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { createPayee, listPayees, mergePayees, patchPayee, type PayeeFilters } from './api'
import { queryClient } from '@/shared/api/query'
import { patchRow } from '@/shared/api/optimistic'
import type { PayeeCreate, PayeePatch } from '@/shared/api/types'
import { reportStatus } from '@/shared/lib/status'

type PatchPayeeVars = {
  ref: string
  body: PayeePatch
}

export function usePayees(filters: PayeeFilters = {}, enabled = true) {
  return useQuery({ queryKey: ['payees', filters], queryFn: () => listPayees(filters), enabled })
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
  const { t } = useTranslation()

  return useMutation({
    mutationFn: ({ ref, body }: PatchPayeeVars) => patchPayee(ref, body),
    // the row says it before the server does, and a refusal hands the cache back as it was
    onMutate: ({ ref, body }) => patchRow(['payees'], ref, { ...body }),
    onError: (_error, _vars, rollback) => {
      rollback?.()
    },
    onSuccess: async (_payee, { body }) => {
      // an archive leaves the row where it is, so the row alone would be the only answer it gets
      if (body.archived !== undefined) {
        reportStatus({
          tone: 'done',
          message: t(body.archived ? 'status.archived' : 'status.restored'),
        })
      }

      await queryClient.invalidateQueries({ queryKey: ['payees'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}

export function useMergePayees() {
  return useMutation({
    mutationFn: ({
      fromRef,
      toRef,
      relabelEntries,
    }: {
      fromRef: string
      toRef: string
      relabelEntries: boolean
    }) => mergePayees(fromRef, toRef, relabelEntries),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['payees'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      await queryClient.invalidateQueries({ queryKey: ['audit'] })
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
  })
}
