import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { queryClient } from '@/api/query'
import { patchRow } from '@/api/optimistic'
import { listSessions, revokeSession } from '@/api/sessions'
import { reportStatus } from '@/lib/status'

/** Every device signed in here. Root-only, like the token list. */
export function useSessions() {
  return useQuery({ queryKey: ['sessions'], queryFn: () => listSessions() })
}

export function useRevokeSession() {
  const { t } = useTranslation()

  return useMutation({
    mutationFn: (ref: string) => revokeSession(ref),
    // the device is signed out the moment it is asked for, and a refusal puts the row back
    onMutate: (ref: string) =>
      patchRow(['sessions'], ref, { revoked_at: new Date().toISOString() }),
    onError: (_error, _ref, rollback) => {
      rollback?.()
    },
    onSuccess: async () => {
      reportStatus({ tone: 'done', message: t('status.revoked') })
      await queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
  })
}
