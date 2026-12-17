import { api } from '../../shared/api/client'
import { apiError } from '../../shared/api/error'
import { unwrap } from '../../shared/api/unwrap'
import type { Paged, Paths, Session, Token, TokenCreate, TokenIssued } from '../../shared/api/types'

type SessionListBody =
  Paths['/api/sessions']['get']['responses'][200]['content']['application/json']

/** Every device signed in to this instance, newest first, revoked rows included. */
export async function listSessions(): Promise<Session[]> {
  const body = await unwrap<SessionListBody>(
    api.GET('/api/sessions', {
      params: { query: { limit: 200 } },
    }),
  )

  return (body.sessions ?? []) as Session[]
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

type TokensBody = Paths['/api/tokens']['get']['responses'][200]['content']['application/json']

export type TokenList = Paged<TokensBody, 'tokens', Token>

/** The two columns the API can narrow on: whether it still opens, and whether it was ever used. */
export type TokenFilters = { status?: 'active' | 'revoked'; used?: 'used' | 'never' }

export async function listTokens(filters: TokenFilters = {}): Promise<TokenList> {
  return unwrap<TokenList>(
    api.GET('/api/tokens', {
      params: { query: { ...filters, limit: 200 } },
    }),
  )
}

export async function revokeToken(ref: string): Promise<Token> {
  return unwrap<Token>(
    api.POST('/api/tokens/{ref}/revoke', {
      params: { path: { ref } },
    }),
  )
}

/**
 * Minting a token needs the root credential, which is the session cookie. The plaintext comes
 * back exactly once, in this response.
 */
export async function createToken(body: TokenCreate): Promise<TokenIssued> {
  return unwrap<TokenIssued>(api.POST('/api/tokens', { body }))
}
