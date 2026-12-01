import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/api/query'
import { createToken, listTokens, revokeToken, type TokenFilters } from '@/api/tokens'
import type { TokenCreate } from '@/api/types'

/** Reading the token list is root-only: the session cookie is what opens it. */
export function useTokenList(filters: TokenFilters = {}) {
  return useQuery({ queryKey: ['tokens', filters], queryFn: () => listTokens(filters) })
}

export function useRevokeToken() {
  return useMutation({
    mutationFn: (ref: string) => revokeToken(ref),
    onSuccess: async () => {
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
