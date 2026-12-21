import createClient from 'openapi-fetch'

import type { paths } from '@/shared/api/generated'

import { apiError } from './error'
import { apiFetch } from './fetch'
import { clearSession } from '@/shared/lib/session'

/**
 * One client, same origin. In production `spenicle http` serves the built SPA and
 * `/api` on the same port, so there is no base URL to configure and no CORS — and the
 * session cookie rides along because the request is same-origin.
 */
export const api = createClient<paths>({ baseUrl: '', fetch: apiFetch })

api.use({
  onResponse({ response }) {
    // a revoked or expired session is not a retry: forget it and let the guard route
    if (response.status === 401) {
      clearSession()
    }

    return response
  },
})

/** unwrap the shared error envelope so a screen can show the code the API named */
export function errorMessage(body: unknown, status: number): string {
  return apiError(status, body).message
}
