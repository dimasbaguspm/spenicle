import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { queryClient } from '@/shared/api/query'
import { patchRow } from '@/shared/api/optimistic'
import {
  createRule,
  listRules,
  patchRule,
  suggestCategory,
  type RuleFilters,
  type SuggestFilters,
} from './api'
import type { RuleCreate, RulePatch } from '@/shared/api/types'
import { reportStatus } from '@/shared/lib/status'

export function useRules(filters: RuleFilters = {}) {
  return useQuery({
    queryKey: ['rules', filters],
    queryFn: () => listRules(filters),
  })
}

export function useCreateRule() {
  return useMutation({
    mutationFn: (body: RuleCreate) => createRule(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rules'] })
    },
  })
}

type PatchVars = {
  ref: string
  body: RulePatch
}

export function usePatchRule() {
  const { t } = useTranslation()

  return useMutation({
    mutationFn: ({ ref, body }: PatchVars) => patchRule(ref, body),
    // the row says it before the server does, and a refusal hands the cache back as it was
    onMutate: ({ ref, body }) => patchRow(['rules'], ref, { ...body }),
    onError: (_error, _vars, rollback) => {
      rollback?.()
    },
    onSuccess: async (_rule, { body }) => {
      // an archive leaves the row where it is, so the row alone would be the only answer it gets
      if (body.archived !== undefined) {
        reportStatus({
          tone: 'done',
          message: t(body.archived ? 'status.archived' : 'status.restored'),
        })
      }

      await queryClient.invalidateQueries({ queryKey: ['rules'] })
    },
  })
}

/** Enabled only once there is something to match, so the panel never asks an empty question. */
export function useSuggestion(filters: SuggestFilters) {
  return useQuery({
    queryKey: ['rules', 'suggest', filters],
    queryFn: () => suggestCategory(filters),
    enabled: (filters.text ?? '') !== '' || filters.payee_ref !== undefined,
  })
}
