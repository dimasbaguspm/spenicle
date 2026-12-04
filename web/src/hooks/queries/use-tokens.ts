import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { queryClient } from '@/api/query'
import { patchRow } from '@/api/optimistic'
import { createToken, listTokens, revokeToken, type TokenFilters } from '@/api/tokens'
import type { TokenCreate } from '@/api/types'
import { reportStatus } from '@/lib/status'

/** Reading the token list is root-only: the session cookie is what opens it. */
export function useTokenList(filters: TokenFilters = {}) {
  return useQuery({ queryKey: ['tokens', filters], queryFn: () => listTokens(filters) })
}

export function useRevokeToken() {
  const { t } = useTranslation()

  return useMutation({
    mutationFn: (ref: string) => revokeToken(ref),
    // the row is revoked the moment it is asked for, and a refusal hands the cache back as it was
    onMutate: (ref: string) => patchRow(['tokens'], ref, { revoked_at: new Date().toISOString() }),
    onError: (_error, _ref, rollback) => {
      rollback?.()
    },
    onSuccess: async () => {
      reportStatus({ tone: 'done', message: t('status.revoked') })
      await queryClient.invalidateQueries({ queryKey: ['tokens'] })
    },
  })
}

export function useCreateToken() {
  return useMutation({
    mutationFn: (body: TokenCreate) => createToken(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tokens'] })
    },
  })
}
