import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/api/query'
import { listSessions, revokeSession } from '@/api/sessions'

/** Every device signed in here. Root-only, like the token list. */
export function useSessions() {
  return useQuery({ queryKey: ['sessions'], queryFn: () => listSessions() })
}

export function useRevokeSession() {
  return useMutation({
    mutationFn: (ref: string) => revokeSession(ref),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })
}
