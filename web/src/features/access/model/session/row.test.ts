import { describe, expect, it } from 'vitest'

import { i18n } from '@/shared/i18n'
import { sessionMatches, sessionRow } from './row'

const t = i18n.getFixedT('en')

const rowOf = (over: { revoked_at?: string }) =>
  sessionRow(
    {
      ref: 'b'.repeat(32),
      user_agent: 'Mozilla/5.0 (Macintosh) Chrome/131.0',
      created_at: '2026-11-20T09:00:00Z',
      expires_at: '2027-02-28T09:00:00Z',
      ...over,
    },
    t,
  )

describe('sessionMatches', () => {
  const row = sessionRow(
    {
      ref: 'a'.repeat(32),
      user_agent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile',
      created_at: '2026-11-20T09:00:00Z',
      last_used_at: '2026-12-01T09:00:00Z',
      expires_at: '2027-02-28T09:00:00Z',
    },
    t,
  )

  it('reads a row without a revoke stamp as still signed in', () => {
    expect(rowOf({}).isRevoked).toBe(false)
  })

  it('reads the empty string the wire actually sends as still signed in', () => {
    expect(rowOf({ revoked_at: '' }).isRevoked).toBe(false)
  })

  it('reads a stamped row as signed out', () => {
    expect(rowOf({ revoked_at: '2026-11-30T09:00:00Z' }).isRevoked).toBe(true)
  })

  it.each([
    { name: 'an empty search takes everything', query: '', want: true },
    { name: 'the platform, which is what a person types', query: 'android', want: true },
    { name: 'the browser', query: 'chrome', want: true },
    { name: 'the whole label', query: 'chrome on android', want: true },
    { name: 'a word the row never says', query: 'firefox', want: false },
  ])('$name', ({ query, want }) => {
    expect(sessionMatches(row, query)).toBe(want)
  })
})
