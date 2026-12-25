import { describe, expect, it } from 'vitest'

import {
  formatMoney,
  groupFigure,
  parseMoney,
  plainFigure,
  scaleForCurrency,
} from '@/shared/lib/money'

describe('scaleForCurrency', () => {
  it('resolves another currency scale through unitsOf', () => {
    const base = { currency: 'IDR', units: 0, unitsOf: (code: string) => (code === 'USD' ? 2 : 0) }

    expect(scaleForCurrency('USD', base)).toMatchObject({ currency: 'USD', units: 2 })
    expect(scaleForCurrency('XYZ', base)).toMatchObject({ currency: 'XYZ', units: 0 })
  })
})

describe('groupFigure', () => {
  it('spends the dot on the thousands when the currency has no fraction', () => {
    expect(groupFigure('1234567', 0)).toBe('1.234.567')
    expect(groupFigure('999', 0)).toBe('999')
    expect(groupFigure('1000', 0)).toBe('1.000')
  })

  it('keeps the dot for the fraction when the currency has one', () => {
    expect(groupFigure('1234567.89', 2)).toBe('1,234,567.89')
    expect(groupFigure('1234', 2)).toBe('1,234')
    expect(groupFigure('1234.', 2)).toBe('1,234.')
  })

  it('leaves an empty figure empty, so a placeholder can show', () => {
    expect(groupFigure('', 0)).toBe('')
    expect(groupFigure('', 2)).toBe('')
  })
})

describe('plainFigure', () => {
  it('drops the grouping a person typed or pasted', () => {
    expect(plainFigure('1.234.567', 0)).toBe('1234567')
    expect(plainFigure('1,234,567', 2)).toBe('1234567')
  })

  it('keeps one fraction separator, no longer than the currency', () => {
    expect(plainFigure('12.345', 2)).toBe('12.34')
    expect(plainFigure('12..5', 2)).toBe('12.5')
    expect(plainFigure('12.5.6', 2)).toBe('12.56')
  })

  it('keeps a trailing separator so the fraction has somewhere to land', () => {
    expect(plainFigure('12.', 2)).toBe('12.')
    expect(plainFigure('12.', 0)).toBe('12')
  })

  it('refuses everything that is not a figure', () => {
    expect(plainFigure('abc', 2)).toBe('')
    expect(plainFigure('-12', 2)).toBe('12')
  })
})

describe('the round trip through a form', () => {
  it('reads back the amount that was typed, at the currency scale', () => {
    const typed = '1.234.567'
    const stored = plainFigure(typed, 0)

    expect(stored).toBe('1234567')
    expect(parseMoney(stored, 0).toMinor()).toBe('1234567')
    expect(formatMoney(parseMoney(stored, 0).toMinor(), 0).toDisplay()).toBe('1.234.567')
  })

  it('never turns a grouping separator into a decimal comma', () => {
    expect(parseMoney(plainFigure('1,234.56', 2), 2).toMinor()).toBe('123456')
  })
})
