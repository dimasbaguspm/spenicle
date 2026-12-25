import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'

import { draftFacts } from './facts'
import type { Draft } from './parse'
import { draftDefaults, draftPrefill } from './prefill'

const base: Draft = {
  merchant: 'KOPI KENANGAN',
  occurredOn: '2026-12-15',
  currency: 'IDR',
  totalMinor: '25000',
  paymentMethod: 'Cash',
  reference: 'R-1',
  items: ['Kopi Susu'],
  income: false,
  valid: true,
  violations: [],
}

const context = {
  currency: 'IDR',
  units: 0,
  unitsOf: (code: string) => (code === 'USD' ? 2 : 0),
  currencies: ['IDR', 'USD'],
}

const t = ((key: string) => key) as unknown as TFunction

describe('draftPrefill', () => {
  const cases: {
    name: string
    draft: Partial<Draft>
    wantCurrency: string | undefined
    wantAmount: string | undefined
  }[] = [
    {
      name: 'keeps the base currency and amount for a same-currency draft',
      draft: { currency: 'IDR', totalMinor: '25000' },
      wantCurrency: 'IDR',
      wantAmount: '25000',
    },
    {
      name: 'keeps a foreign draft currency and formats its minor units',
      draft: { currency: 'USD', totalMinor: '1000' },
      wantCurrency: 'USD',
      wantAmount: '10.00',
    },
    {
      name: 'falls back to base with no amount for an unsupported currency',
      draft: { currency: 'XYZ', totalMinor: '1000' },
      wantCurrency: undefined,
      wantAmount: undefined,
    },
    {
      name: 'treats an omitted currency as base',
      draft: { currency: '', totalMinor: '25000' },
      wantCurrency: 'IDR',
      wantAmount: '25000',
    },
  ]

  it.each(cases)('$name', ({ draft, wantCurrency, wantAmount }) => {
    const read = draftPrefill({ ...base, ...draft }, context)

    expect(read.currency).toBe(wantCurrency)
    expect(read.amount).toBe(wantAmount)
  })
})

describe('draftFacts', () => {
  it('omits the total when the draft currency is not supported', () => {
    const facts = draftFacts(
      { ...base, currency: 'XYZ', totalMinor: '1000' },
      (code) => (code === 'USD' ? 2 : 0),
      'IDR',
      t,
      ['IDR', 'USD'],
    )

    expect(facts.some((fact) => fact.label === 'capture.read.total')).toBe(false)
  })
})

describe('draftDefaults', () => {
  it('defaults an old read without currency to the base currency', () => {
    const values = draftDefaults({
      read: { amount: '42000' },
      rawText: 'raw',
      currency: 'IDR',
    })

    expect(values.currency).toBe('IDR')
  })

  it('keeps the prefill currency when the draft named one', () => {
    const values = draftDefaults({
      read: { amount: '10.00', currency: 'USD' },
      rawText: 'raw',
      currency: 'IDR',
    })

    expect(values.currency).toBe('USD')
    expect(values.lines[0]?.amount).toBe('10.00')
  })
})
