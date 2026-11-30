import { api } from './client'
import { apiError } from './error'
import type { Connection, ConnectionStart, Paths } from './types'

export type ConnectionStartRequest =
  Paths['/api/connections/google']['post']['requestBody']['content']['application/json']

/** Root-only: the session cookie is the credential, so there is nothing to pass. */
export async function getConnection(): Promise<Connection> {
  const { data, error, response } = await api.GET('/api/connections')
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Connection
}

export async function startConnection(body: ConnectionStartRequest): Promise<ConnectionStart> {
  const { data, error, response } = await api.POST('/api/connections/google', { body })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as ConnectionStart
}

export async function revokeConnection(ref: string): Promise<Connection> {
  const { data, error, response } = await api.POST('/api/connections/{ref}/revoke', {
    params: { path: { ref } },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Connection
}
