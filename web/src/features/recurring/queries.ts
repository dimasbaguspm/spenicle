import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import {
  createRecurring,
  listRecurring,
  patchRecurring,
  type RecurringCreate,
  type RecurringFilters,
  type RecurringPatch,
} from './api'
import { patchRow } from '@/shared/api/optimistic'
import { queryClient } from '@/shared/api/query'
import { reportStatus } from '@/shared/lib/status'

export function useRecurring(filters: RecurringFilters = {}) {
  return useQuery({
    queryKey: ['recurring', filters],
    queryFn: () => listRecurring(filters),
  })
}

export function useCreateRecurring() {
  return useMutation({
    mutationFn: (body: RecurringCreate) => createRecurring(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['recurring'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}

type PatchVars = {
  ref: string
  body: RecurringPatch
}

export function usePatchRecurring() {
  const { t } = useTranslation()

  return useMutation({
    mutationFn: ({ ref, body }: PatchVars) => patchRecurring(ref, body),
    // the rule says it before the server does, and a refusal hands the cache back as it was
    onMutate: ({ ref, body }) => patchRow(['recurring'], ref, { ...body }),
    onError: (_error, _vars, rollback) => {
      rollback?.()
    },
    onSuccess: async (_rule, { body }) => {
      // a pause is a write that leaves the screen where it is: the row says so, and so does a line
      if (body.state === 'paused' || body.state === 'active') {
        reportStatus({
          tone: 'done',
          message: t(body.state === 'paused' ? 'status.paused' : 'status.resumed'),
        })
      }

      await queryClient.invalidateQueries({ queryKey: ['recurring'] })
    },
  })
}
