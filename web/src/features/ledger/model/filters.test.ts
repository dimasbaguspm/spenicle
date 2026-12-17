import { describe, expect, it } from 'vitest'

import { entryQuery, entrySearch, filterCount } from './filters'

describe('entryQuery', () => {
  it('reads the live ledger when the URL says nothing about reversals', () => {
    expect(entryQuery(entrySearch({}), 50).reversed).toBe('false')
    expect(filterCount(entrySearch({}))).toBe(0)
  })

  it('takes the reversal questions the URL may ask', () => {
    const cases = [
      { raw: { reversed: 'false' }, query: 'false', count: 1 },
      { raw: { reversed: 'true' }, query: 'true', count: 1 },
      { raw: { reversed: 'all' }, query: undefined, count: 1 },
    ]

    for (const tc of cases) {
      const search = entrySearch(tc.raw)

      expect(entryQuery(search, 50).reversed).toBe(tc.query)
      expect(filterCount(search)).toBe(tc.count)
    }
  })

  it('drops a reversal answer it does not understand', () => {
    expect(entrySearch({ reversed: 'maybe' }).reversed).toBeUndefined()
    expect(entryQuery(entrySearch({ reversed: 'maybe' }), 50).reversed).toBe('false')
  })
})
