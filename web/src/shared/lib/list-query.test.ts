import { describe, expect, it } from 'vitest'

import { listApiQuery, listSearch, listStatuses } from './list-query'

describe('list query', () => {
  it('keeps a trimmed query and a known status', () => {
    expect(listSearch({ q: '  bca ', status: 'archived', other: 'x' })).toStrictEqual({
      q: 'bca',
      status: 'archived',
    })
    expect(listSearch({ q: '   ', status: 'bad' })).toStrictEqual({})
    expect(listStatuses).toStrictEqual(['all', 'active', 'archived'])
  })

  it('maps the UI status to the API archived flag', () => {
    expect(listApiQuery({})).toStrictEqual({})
    expect(listApiQuery({ q: 'kopi' })).toStrictEqual({ query: 'kopi' })
    expect(listApiQuery({ status: 'active' })).toStrictEqual({ archived: 'false' })
    expect(listApiQuery({ status: 'archived' })).toStrictEqual({ archived: 'true' })
  })
})
