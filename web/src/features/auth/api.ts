import { api } from '../../shared/api/client'
import { apiError } from '../../shared/api/error'
import { unwrap } from '../../shared/api/unwrap'
import type { PasswordChange } from '../../shared/api/types'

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

/**
 * Rotating the root credential. The caller is the browser and the session cookie is the root
 * credential, so there is nothing to send in a header: the password the route checks is in the body,
 * and an `Authorization: Bearer <password>` would be read as an API token and refused with a `401`.
 */
export async function changePassword(current: string, next: string): Promise<PasswordChange> {
  return unwrap<PasswordChange>(
    api.POST('/api/password', {
      body: { current_password: current, new_password: next },
    }),
  )
}
