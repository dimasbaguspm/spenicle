import { useMutation } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import { openLedger } from './api'
import type { LedgerSetup } from '@/shared/api/types'

/**
 * The claim write. Nothing the shell cached about a fresh boot survives it, so the whole cache is
 * dropped rather than a list of keys kept in step with this feature.
 */
export function useSetup() {
  return useMutation({
    mutationFn: (body: LedgerSetup) => openLedger(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries()
    },
  })
}
