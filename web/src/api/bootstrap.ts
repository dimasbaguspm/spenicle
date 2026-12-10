import { api } from './client'
import { apiError } from './error'
import type { Bootstrap } from './types'

/** The one cache key the guard reads before it lets a screen mount. */
export const bootstrapKey = ['bootstrap'] as const

/**
 * The one read that needs no credential: it says whether the ledger is opened yet, so the shell can
 * send a fresh instance to the wizard and a claimed one to the sign-in screen before it holds
 * anything.
 */
export async function fetchBootstrap(): Promise<Bootstrap> {
  const { data, error, response } = await api.GET('/api/bootstrap')
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Bootstrap
}
