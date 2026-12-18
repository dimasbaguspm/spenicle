import { describe, expect, it } from 'vitest'

import {
  addDrawerParams,
  drawerFromSearchStr,
  drawerSearch,
  hasDrawerParams,
  stripDrawerParams,
  withDrawerSearch,
} from './drawer-router'

const ref = '0123456789abcdef0123456789abcdef'

describe('drawer router search', () => {
  it.each([
    {
      name: 'the entries ledger',
      raw: { drawer: 'entry-filters', drawerId: 'ledger', q: 'coffee' },
      want: { drawer: 'entry-filters', drawerId: 'ledger' },
    },
    {
      name: 'an account filter',
      raw: { drawer: 'entry-filters', drawerId: `account-${ref}` },
      want: { drawer: 'entry-filters', drawerId: `account-${ref}` },
    },
    {
      name: 'a category filter',
      raw: { drawer: 'entry-filters', drawerId: `category-${ref}` },
      want: { drawer: 'entry-filters', drawerId: `category-${ref}` },
    },
    {
      name: 'a payee filter',
      raw: { drawer: 'entry-filters', drawerId: `payee-${ref}` },
      want: { drawer: 'entry-filters', drawerId: `payee-${ref}` },
    },
    {
      name: 'the analytics filter',
      raw: { drawer: 'analytics-filters', drawerId: 'analytics' },
      want: { drawer: 'analytics-filters', drawerId: 'analytics' },
    },
  ])('keeps a valid pair for $name', ({ raw, want }) => {
    expect(drawerSearch(raw)).toStrictEqual(want)
  })

  it.each([
    { name: 'nothing', raw: {} },
    { name: 'a missing id', raw: { drawer: 'entry-filters' } },
    { name: 'a missing drawer', raw: { drawerId: 'ledger' } },
    { name: 'an unknown drawer', raw: { drawer: 'unknown', drawerId: 'ledger' } },
    { name: 'an unknown id', raw: { drawer: 'entry-filters', drawerId: 'nowhere' } },
    { name: 'an analytics id on entries', raw: { drawer: 'entry-filters', drawerId: 'analytics' } },
    {
      name: 'an entries id on analytics',
      raw: { drawer: 'analytics-filters', drawerId: 'ledger' },
    },
    {
      name: 'a malformed ref',
      raw: { drawer: 'entry-filters', drawerId: 'account-1234' },
    },
    {
      name: 'a non-string id',
      raw: { drawer: 'entry-filters', drawerId: 42 },
    },
  ])('drops $name', ({ raw }) => {
    expect(drawerSearch(raw)).toStrictEqual({})
  })

  it('composes a route search parser with drawer params', () => {
    const parse = withDrawerSearch((raw: Record<string, unknown>) => ({
      q: typeof raw.q === 'string' ? raw.q : undefined,
    }))

    expect(parse({ q: 'coffee', drawer: 'entry-filters', drawerId: 'ledger' })).toStrictEqual({
      q: 'coffee',
      drawer: 'entry-filters',
      drawerId: 'ledger',
    })
    expect(parse({ q: 'coffee', drawer: 'entry-filters', drawerId: 'bad' })).toStrictEqual({
      q: 'coffee',
    })
  })

  it('opens a drawer over current filters and strips only drawer keys', () => {
    const search = { q: 'coffee', drawer: 'analytics-filters', drawerId: 'analytics' }
    const opened = addDrawerParams(search, { drawer: 'entry-filters', drawerId: 'ledger' })

    expect(opened).toStrictEqual({
      q: 'coffee',
      drawer: 'entry-filters',
      drawerId: 'ledger',
    })
    expect(search).toStrictEqual({
      q: 'coffee',
      drawer: 'analytics-filters',
      drawerId: 'analytics',
    })
    expect(stripDrawerParams(opened)).toStrictEqual({ q: 'coffee' })
  })

  it('reads valid and invalid drawer params from a search string', () => {
    expect(
      drawerFromSearchStr('?from=2026-12-01&drawer=entry-filters&drawerId=ledger'),
    ).toStrictEqual({ drawer: 'entry-filters', drawerId: 'ledger' })
    expect(drawerFromSearchStr('?drawer=entry-filters&drawerId=bad')).toBeUndefined()
    expect(hasDrawerParams('?from=2026-12-01')).toBe(false)
    expect(hasDrawerParams('?drawer=entry-filters&drawerId=bad')).toBe(true)
  })
})
