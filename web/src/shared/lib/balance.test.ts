import { describe, expect, it } from 'vitest'

import { balanceMask, maskBalance } from './balance'

describe('maskBalance', () => {
  it('keeps the figure when balances are visible', () => {
    expect(maskBalance('1.234.567', false)).toBe('1.234.567')
  })

  it('replaces the figure with the shared mask when hidden', () => {
    expect(maskBalance('-1.234.567', true)).toBe(balanceMask)
    expect(maskBalance('0', true)).toBe(balanceMask)
  })
})
