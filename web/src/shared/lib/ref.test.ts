import { describe, expect, it } from 'vitest'

import { shortRef } from './ref'

describe('shortRef', () => {
  it.each([
    {
      name: 'cuts a dashless uuid to eight characters',
      input: '0123456789abcdef0123456789abcdef',
      want: '01234567',
    },
    { name: 'keeps a short id whole', input: 'abc123', want: 'abc123' },
    { name: 'keeps an empty id empty', input: '', want: '' },
  ])('$name', ({ input, want }) => {
    expect(shortRef(input)).toBe(want)
  })
})
