import { describe, expect, it } from 'vitest'

import { compareRates, convertMinor, displayRate, invertRate } from './convert'

describe('rate conversion', () => {
  it('converts minor units with exact decimal arithmetic', () => {
    expect(convertMinor(100_000n, 0, '0.000068685917', 2)).toBe(687n)
    expect(convertMinor(100n, 2, '1.10', 2)).toBe(110n)
    expect(convertMinor(-100n, 2, '1.10', 2)).toBe(-110n)
    expect(convertMinor(100n, 2, 'nope', 2)).toBeUndefined()
  })

  it('inverts and orders decimal rates without floats', () => {
    expect(invertRate('0.5')).toBe('2')
    expect(invertRate('0.000068685917')).toBe('14559.025251')
    expect(compareRates('0.5', '0.50')).toBe(0)
    expect(compareRates('0.4', '0.5')).toBe(-1)
    expect(compareRates('1.25', '1.2')).toBe(1)
    expect(displayRate('0.000068685917')).toBe('0.00006869')
  })
})
