import { describe, expect, it } from 'vitest'

import {
  compactMessageSearch,
  messageFilterCount,
  messageQuery,
  messageSearch,
} from './message-filters'

describe('messageSearch', () => {
  it.each([
    {
      name: 'keeps every filter the mailbox understands',
      raw: {
        q: 'kopi',
        status: 'captured',
        from: 'shop',
        watch: 'bank.example',
        since: '2026-02-01',
      },
      want: {
        q: 'kopi',
        status: 'captured',
        from: 'shop',
        watch: 'bank.example',
        since: '2026-02-01',
      },
    },
    {
      name: 'drops blanks and unknown keys',
      raw: { q: '  ', status: 'other', from: 3, extra: 'x' },
      want: {},
    },
    {
      name: 'trims text and validates status',
      raw: { q: ' receipt ', status: 'failed' },
      want: { q: 'receipt', status: 'failed' },
    },
  ])('$name', ({ raw, want }) => {
    expect(messageSearch(raw)).toStrictEqual(want)
  })
})

describe('messageQuery', () => {
  it('maps only the filters that are present and always carries the limit', () => {
    expect(messageQuery({ q: 'kopi', status: 'skipped' }, 50)).toStrictEqual({
      q: 'kopi',
      status: 'skipped',
      limit: 50,
    })
  })

  it('counts the active filters and compacts empty keys', () => {
    expect(messageFilterCount(messageSearch({}))).toBe(0)
    expect(messageFilterCount(messageSearch({ q: 'kopi', status: 'captured' }))).toBe(2)
    expect(compactMessageSearch({ q: '', status: undefined, from: 'shop' })).toStrictEqual({
      from: 'shop',
    })
  })
})
