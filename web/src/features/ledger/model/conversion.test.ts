import { describe, expect, it } from 'vitest'

import { convertedTotalMinor, rateForBaseTotal } from '@/features/ledger/model/conversion'

describe('convertedTotalMinor', () => {
  const cases: {
    name: string
    lines: { amount: string }[]
    entryUnits: number
    baseUnits: number
    rate: string
    want: string | undefined
  }[] = [
    {
      name: 'converts a single USD line to IDR',
      lines: [{ amount: '10.00' }],
      entryUnits: 2,
      baseUnits: 0,
      rate: '16500',
      want: '165000',
    },
    {
      name: 'sums the converted split lines',
      lines: [{ amount: '6.00' }, { amount: '4.00' }],
      entryUnits: 2,
      baseUnits: 0,
      rate: '16500',
      want: '165000',
    },
    {
      name: 'refuses an invalid rate',
      lines: [{ amount: '10.00' }],
      entryUnits: 2,
      baseUnits: 0,
      rate: '0',
      want: undefined,
    },
    {
      name: 'refuses no amounts',
      lines: [{ amount: '' }],
      entryUnits: 2,
      baseUnits: 0,
      rate: '16500',
      want: undefined,
    },
  ]

  it.each(cases)('$name', ({ lines, entryUnits, baseUnits, rate, want }) => {
    expect(convertedTotalMinor(lines, entryUnits, baseUnits, rate)).toBe(want)
  })
})

describe('rateForBaseTotal', () => {
  const cases: {
    name: string
    lines: { amount: string }[]
    target: string
    want: string | undefined
  }[] = [
    {
      name: 'derives an exact rate for a single line',
      lines: [{ amount: '10.00' }],
      target: '165000',
      want: '16500',
    },
    {
      name: 'derives a decimal rate when the target is not a round number',
      lines: [{ amount: '10.00' }],
      target: '165001',
      want: '16500.1',
    },
    {
      name: 'derives a rate for a split total',
      lines: [{ amount: '6.00' }, { amount: '4.00' }],
      target: '165000',
      want: '16500',
    },
    {
      name: 'refuses zero target',
      lines: [{ amount: '10.00' }],
      target: '0',
      want: undefined,
    },
  ]

  it.each(cases)('$name', ({ lines, target, want }) => {
    expect(rateForBaseTotal(lines, 2, 0, target)).toBe(want)
  })

  it('round-trips every derived rate to its target', () => {
    const wrong = cases
      .filter((tc) => tc.want !== undefined)
      .filter((tc) => {
        const rate = rateForBaseTotal(tc.lines, 2, 0, tc.target)

        return rate === undefined || convertedTotalMinor(tc.lines, 2, 0, rate) !== tc.target
      })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })
})
