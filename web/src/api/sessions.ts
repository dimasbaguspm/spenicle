import { api } from './client'
import { apiError } from './error'
import type { Paths, Session } from './types'

type SessionListBody =
  Paths['/api/sessions']['get']['responses'][200]['content']['application/json']

/** Every device signed in to this instance, newest first, revoked rows included. */
export async function listSessions(): Promise<Session[]> {
  const { data, error, response } = await api.GET('/api/sessions', {
    params: { query: { limit: 200 } },
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return ((data as SessionListBody).sessions ?? []) as Session[]
}

/** Ending one device's session: the row stays, `revoked_at` stamps it. */
export async function revokeSession(ref: string): Promise<void> {
  const { error, response } = await api.POST('/api/sessions/{ref}/revoke', {
    params: { path: { ref } },
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }
}
