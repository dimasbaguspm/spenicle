import { api } from './client'
import { apiError } from './error'
import type { Paged, Paths, Token, TokenCreate, TokenIssued } from './types'

type TokensBody = Paths['/api/tokens']['get']['responses'][200]['content']['application/json']

export type TokenList = Paged<TokensBody, 'tokens', Token>

/** The two columns the API can narrow on: whether it still opens, and whether it was ever used. */
export type TokenFilters = { status?: 'active' | 'revoked'; used?: 'used' | 'never' }

export async function listTokens(filters: TokenFilters = {}): Promise<TokenList> {
  const { data, error, response } = await api.GET('/api/tokens', {
    params: { query: { ...filters, limit: 200 } },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as TokenList
}

export async function revokeToken(ref: string): Promise<Token> {
  const { data, error, response } = await api.POST('/api/tokens/{ref}/revoke', {
    params: { path: { ref } },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Token
}

/**
 * Minting a token needs the root credential, which is the session cookie. The plaintext comes
 * back exactly once, in this response.
 */
export async function createToken(body: TokenCreate): Promise<TokenIssued> {
  const { data, error, response } = await api.POST('/api/tokens', { body })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as TokenIssued
}
