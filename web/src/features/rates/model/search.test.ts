import { describe, expect, it } from 'vitest'

import { ratesFilterCount, ratesSearch } from './search'

describe('rates search', () => {
  it.each([
    {
      name: 'keeps known fields and drops defaults and drawer params',
      raw: {
        day: '2026-01-02',
        q: 'usd',
        sort: 'rate-asc',
        view: 'quote',
        pinned: '1',
        drawer: 'rates-filters',
        drawerId: 'rates',
      },
      want: { day: '2026-01-02', q: 'usd', sort: 'rate-asc', view: 'quote', pinned: '1' },
    },
    {
      name: 'strips default sort and view plus malformed values',
      raw: { day: 'bad', sort: 'code', view: 'base', pinned: '0', q: '  ' },
      want: {},
    },
  ])('$name', ({ raw, want }) => {
    expect(ratesSearch(raw)).toEqual(want)
  })

  it('counts every active narrowing', () => {
    expect(ratesFilterCount(ratesSearch({ day: '2026-01-02', sort: 'code', view: 'base' }))).toBe(1)
    expect(ratesFilterCount(ratesSearch({ q: 'usd', pinned: '1' }))).toBe(2)
  })
})
