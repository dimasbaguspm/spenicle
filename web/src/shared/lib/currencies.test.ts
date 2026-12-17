import { describe, expect, it } from 'vitest'

import { claimCurrencies, currencyLabel } from './currencies'

describe('currencyLabel', () => {
  it('names the currency in the language it was asked for', () => {
    const tests: { code: string; language: string; want: string }[] = [
      { code: 'IDR', language: 'en', want: 'IDR — Indonesian Rupiah' },
      { code: 'IDR', language: 'id', want: 'IDR — Rupiah Indonesia' },
      { code: 'USD', language: 'id', want: 'USD — Dolar Amerika Serikat' },
      { code: 'EUR', language: 'en', want: 'EUR — Euro' },
    ]

    const wrong = tests.filter((test) => currencyLabel(test.code, test.language) !== test.want)

    expect(wrong).toStrictEqual([])
  })

  it('falls back to the code alone rather than to a word it does not have', () => {
    const tests = ['', 'ZZZZ', 'not a code']

    const wrong = tests.filter((code) => currencyLabel(code, 'en') !== code)

    expect(wrong).toStrictEqual([])
  })
})

describe('claimCurrencies', () => {
  it('offers each code once, and always three upper-case letters', () => {
    const codes: readonly string[] = claimCurrencies

    expect(new Set(codes).size).toBe(codes.length)
    expect(codes.filter((code) => !/^[A-Z]{3}$/.test(code))).toStrictEqual([])
  })
})
