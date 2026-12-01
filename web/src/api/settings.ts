import { api } from './client'
import { apiError } from './error'
import type { PasswordChange, Settings } from './types'

export async function fetchSettings(): Promise<Settings> {
  const { data, error, response } = await api.GET('/api/settings')
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Settings
}

/**
 * Rotating the root credential. The caller is the browser and the session cookie is the root
 * credential, so there is nothing to send in a header: the password the route checks is in the body,
 * and an `Authorization: Bearer <password>` would be read as an API token and refused with a `401`.
 */
export async function changePassword(current: string, next: string): Promise<PasswordChange> {
  const { data, error, response } = await api.POST('/api/password', {
    body: { current_password: current, new_password: next },
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as PasswordChange
}
