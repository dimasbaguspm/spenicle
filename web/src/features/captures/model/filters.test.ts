import { describe, expect, it } from 'vitest'

import {
  captureMatches,
  captureQuery,
  captureSearch,
  captureViewOf,
  compactCaptureSearch,
} from './filters'

describe('captureSearch', () => {
  it.each([
    {
      name: 'keeps a known view and search',
      raw: { view: 'settled', q: ' kopi ' },
      want: { view: 'settled', q: 'kopi' },
    },
    { name: 'drops the default view from the URL', raw: { view: 'needs' }, want: {} },
    { name: 'drops an unknown view and blank search', raw: { view: 'later', q: '  ' }, want: {} },
    { name: 'keeps all as an explicit view', raw: { view: 'all' }, want: { view: 'all' } },
  ])('$name', ({ raw, want }) => {
    expect(captureSearch(raw)).toStrictEqual(want)
  })
})

describe('captureQuery', () => {
  it.each([
    {
      name: 'needs review asks for the three actionable states',
      search: {},
      view: 'needs',
      status: 'pending,duplicate,failed',
    },
    {
      name: 'reading asks for extracting',
      search: { view: 'reading' as const },
      view: 'reading',
      status: 'extracting',
    },
    {
      name: 'settled asks for the two closed states',
      search: { view: 'settled' as const },
      view: 'settled',
      status: 'approved,rejected',
    },
    {
      name: 'all omits the status filter',
      search: { view: 'all' as const },
      view: 'all',
      status: undefined,
    },
  ])('$name', ({ search, view, status }) => {
    const query = captureQuery(search, 50)

    expect(captureViewOf(search)).toBe(view)
    expect(query.limit).toBe(50)
    expect(query.status).toBe(status)
  })

  it('drops empty keys and keeps the search matchable', () => {
    expect(compactCaptureSearch({ view: undefined, q: '' })).toStrictEqual({})
    expect(captureMatches({ ref: 'abc', raw_text: 'KOPI KENANGAN' }, 'kopi')).toBe(true)
    expect(captureMatches({ ref: 'abc', raw_text: 'KOPI KENANGAN' }, 'parkir')).toBe(false)
  })
})
