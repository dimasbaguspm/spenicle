import type { Token } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { absent } from '@/shared/lib/text'

/** One token as a row renders it: its name, preview, scopes and whether it is still live. */
export type TokenRow = {
  ref: string
  name: string
  preview: string
  scopes: string
  isRevoked: boolean
  /** when it was minted: a credential's age is a fact about its risk */
  issued: string
  expires: string
  lastUsed: string
}

export function tokenRow(token: Token): TokenRow {
  return {
    ref: token.ref,
    name: token.name === '' ? absent : token.name,
    preview: token.preview === '' ? absent : token.preview,
    scopes: (token.scopes ?? []).join(', '),
    // the field is `omitempty` on the wire, so absence — not a value — is what "still live" means
    isRevoked: (token.revoked_at ?? '') !== '',
    issued: formatDate(token.created_at, DateFormat.Day),
    expires: formatDate(token.expires_at, DateFormat.Day),
    lastUsed: formatDate(token.last_used_at, DateFormat.Day),
  }
}

/**
 * Whether one token answers a search. A token has no secret to search for, so it is matched on the
 * three things a person can see: the name they gave it, the masked preview, and the scopes it holds.
 */
export function tokenMatches(row: TokenRow, query: string): boolean {
  const needle = query.trim().toLowerCase()

  if (needle === '') {
    return true
  }

  return [row.name, row.preview, row.scopes].join(' ').toLowerCase().includes(needle)
}
