import { describe, expect, it } from 'vitest'

import { analyticsDraft, analyticsFilterCount, analyticsQuery, analyticsSearch } from './filters'

// The fixture is the search reader and query writer in one place: every URL shape below is
// untrusted text, and every query shape is what the API actually receives.
describe('analytics filters', () => {
  it('reads a full analytics URL and drops unknown or malformed values', () => {
    const search = analyticsSearch({
      range: '6m',
      from: '2026-01-05',
      to: 'not-a-day',
      account: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa, nope',
      category: '',
      payee: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      source: 'manual, pigeon',
      compare: 'previous',
      report: 'spending',
      extra: 'ignored',
    })

    expect(search).toEqual({
      range: '6m',
      from: '2026-01-05',
      to: undefined,
      account: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      category: undefined,
      payee: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      source: 'manual',
      compare: 'previous',
      report: 'spending',
    })
  })

  it('turns the URL into the API query and counts the active filters', () => {
    const search = analyticsSearch({
      from: '2026-01-01',
      to: '2026-01-31',
      account: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      payee: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      compare: 'previous',
    })

    expect(analyticsQuery(search, new Date(2026, 1, 20))).toEqual({
      from: '2026-01-01',
      to: '2026-01-31',
      account_ref: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      payee_ref: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      compare: 'previous',
    })
    expect(analyticsFilterCount(search)).toBe(4)
  })

  it('drops empty draft fields before the URL is written', () => {
    expect(
      analyticsDraft({
        report: 'habits',
        from: '2026-01-01',
        account: '',
        source: undefined,
      }),
    ).toEqual({ report: 'habits', from: '2026-01-01' })
  })
})
