import { afterEach, describe, expect, it } from 'vitest'

import { patchRow } from './optimistic'
import { queryClient } from './query'

const key = ['accounts', { archived: false }]

describe('patchRow', () => {
  afterEach(() => {
    queryClient.clear()
  })

  it('changes the row a page carries, and nothing else on it', () => {
    queryClient.setQueryData(key, {
      accounts: [
        { ref: 'a1', name: 'Cash', archived: false },
        { ref: 'a2', name: 'Bank', archived: false },
      ],
      meta: { total: 2 },
    })

    patchRow(['accounts'], 'a1', { archived: true })

    expect(queryClient.getQueryData(key)).toEqual({
      accounts: [
        { ref: 'a1', name: 'Cash', archived: true },
        { ref: 'a2', name: 'Bank', archived: false },
      ],
      meta: { total: 2 },
    })
  })

  it('reaches a row in a list that pages', () => {
    queryClient.setQueryData(['captures', 'pages'], {
      pages: [{ captures: [{ ref: 'c1', status: 'pending' }] }, { captures: [{ ref: 'c2' }] }],
      pageParams: [undefined, 'cursor'],
    })

    patchRow(['captures'], 'c1', { status: 'approved' })

    expect(queryClient.getQueryData(['captures', 'pages'])).toEqual({
      pages: [{ captures: [{ ref: 'c1', status: 'approved' }] }, { captures: [{ ref: 'c2' }] }],
      pageParams: [undefined, 'cursor'],
    })
  })

  it('hands the cache back exactly as it was when the write is refused', () => {
    const page = { accounts: [{ ref: 'a1', archived: false }] }
    queryClient.setQueryData(key, page)

    const rollback = patchRow(['accounts'], 'a1', { archived: true })
    rollback()

    expect(queryClient.getQueryData(key)).toEqual(page)
  })

  it('touches nothing when the row is not in the cache', () => {
    const page = { accounts: [{ ref: 'a1', archived: false }] }
    queryClient.setQueryData(key, page)

    patchRow(['accounts'], 'a9', { archived: true })

    expect(queryClient.getQueryData(key)).toBe(page)
  })
})
