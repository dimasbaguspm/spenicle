import { MutationCache, QueryClient } from '@tanstack/react-query'

import { reportStatus } from '@/shared/lib/status'

import { isApiError } from './error'

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    /**
     * A failed write has to be said somewhere. A form answers for the refusal it expected (422) and
     * a credential that is gone is a redirect (401), so those two stay with the screen; everything
     * else — a dropped connection, a 500, a conflict — would otherwise be silence on a screen that
     * never drew an error line of its own.
     */
    onError: (error) => {
      if (isApiError(error) && (error.status === 422 || error.status === 401)) {
        return
      }

      reportStatus({ tone: 'failed', error })
    },
  }),
  defaultOptions: {
    queries: {
      // the API is on the same host and a ledger is small: one retry is enough
      retry: 1,
      staleTime: 5_000,
      refetchOnWindowFocus: false,
    },
  },
})
