import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/api/query'
import { createToken, listTokens, revokeToken } from '@/api/tokens'
import type { TokenCreate } from '@/api/types'

/** Reading the token list is root-only: the session cookie is what opens it. */
export function useTokenList() {
  return useQuery({ queryKey: ['tokens'], queryFn: () => listTokens() })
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
