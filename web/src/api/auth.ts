import { api } from './client'
import { apiError } from './error'

/**
 * The one place an instance password is exchanged for a session. The cookie comes back on the
 * response, so the client never sees the credential again — `markSession` is only this browser's
 * memory of the answer.
 */
export async function signIn(password: string): Promise<void> {
  const { error, response } = await api.POST('/api/auth/sign-in', { body: { password } })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }
}

/** Ending this device's session is one call: the other devices keep theirs. */
export async function signOut(): Promise<void> {
  const { error, response } = await api.POST('/api/auth/sign-out')

  // a session that is already gone is still signed out
  if (error !== undefined && response.status !== 401) {
    throw apiError(response.status, error)
  }
}
