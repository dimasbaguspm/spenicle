import { describe, expect, it } from 'vitest'

import { tokenMatches, tokenRow } from './row'

const row = tokenMatches.bind(null)

describe('tokenMatches', () => {
  const token = tokenRow({
    ref: 'a'.repeat(32),
    name: 'ledger bot',
    preview: 'spl_ab12…9f3c',
    scopes: ['entries:write', 'accounts:read'],
    created_at: '2026-11-01T09:00:00Z',
    expires_at: '2027-11-01T09:00:00Z',
  })

  it.each([
    { name: 'an empty search takes everything', query: '   ', want: true },
    { name: 'the name it was given', query: 'ledger', want: true },
    { name: 'the masked preview', query: 'ab12', want: true },
    { name: 'a scope it holds', query: 'entries:write', want: true },
    { name: 'case does not matter', query: 'BOT', want: true },
    { name: 'a word the row never says', query: 'receipts', want: false },
  ])('$name', ({ query, want }) => {
    expect(row(token, query)).toBe(want)
  })
})
