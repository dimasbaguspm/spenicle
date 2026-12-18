import { describe, expect, it } from 'vitest'

import { previousWindow } from './reports'

describe('previousWindow', () => {
  it.each([
    {
      name: 'a full month equals the prior month',
      from: '2026-03-01',
      to: '2026-03-31',
      want: { from: '2026-01-29', to: '2026-02-28' },
    },
    {
      name: 'a single day is the day before',
      from: '2026-03-15',
      to: '2026-03-15',
      want: { from: '2026-03-14', to: '2026-03-14' },
    },
    {
      name: 'a year is the prior year',
      from: '2026-01-01',
      to: '2026-12-31',
      want: { from: '2025-01-01', to: '2025-12-31' },
    },
  ])('$name', ({ from, to, want }) => {
    expect(previousWindow(from, to)).toEqual(want)
  })
})
