import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { ConnectionStart, Paths } from '../../shared/api/types'

export type GoogleStatus =
  Paths['/api/google']['get']['responses'][200]['content']['application/json']
export type GoogleClientBody =
  Paths['/api/google/client']['post']['requestBody']['content']['application/json']

export async function getGoogleStatus(): Promise<GoogleStatus> {
  return unwrap<GoogleStatus>(api.GET('/api/google'))
}

export async function saveGoogleClient(body: GoogleClientBody): Promise<GoogleStatus> {
  return unwrap<GoogleStatus>(api.POST('/api/google/client', { body }))
}

export async function startStoredMailboxAuth(redirectUrl: string): Promise<ConnectionStart> {
  return unwrap<ConnectionStart>(
    api.POST('/api/connections/google/authorize', {
      body: { redirect_url: redirectUrl },
    }),
  )
}

export async function startGoogleLink(): Promise<ConnectionStart> {
  return unwrap<ConnectionStart>(api.POST('/api/auth/google/link'))
}

export async function unlinkGoogleSignIn(): Promise<GoogleStatus> {
  return unwrap<GoogleStatus>(api.DELETE('/api/auth/google'))
}
