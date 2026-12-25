import { describe, expect, it } from 'vitest'

import type { Account, Entry, Posting } from '@/shared/api/types'

import { recurringPrefill } from './from-entry'

const accounts = [
  { ref: 'cash', name: 'Cash', kind: 'asset', currency: 'IDR' },
  { ref: 'groceries', name: 'Groceries', kind: 'expense', currency: 'IDR' },
] as unknown as Account[]

const posting = (accountRef: string, amountMinor: string): Posting =>
  ({ account_ref: accountRef, amount_minor: amountMinor }) as unknown as Posting

const entry = (currency: string, amountMinor: string): Entry =>
  ({
    ref: 'e'.repeat(32),
    occurred_on: '2026-12-12',
    currency,
    source: 'manual',
    payee: { ref: 'p'.repeat(32), name: 'Kopi' },
    postings: [posting('cash', amountMinor), posting('groceries', amountMinor.replace(/^-/, ''))],
  }) as unknown as Entry

describe('recurringPrefill', () => {
  it('keeps the settled entry currency and formats its own units', () => {
    const prefill = recurringPrefill(entry('USD', '-1000'), accounts, {
      currency: 'IDR',
      units: 0,
      unitsOf: (code) => (code === 'USD' ? 2 : 0),
    })

    expect(prefill).toMatchObject({ currency: 'USD', amount: '10.00' })
  })
})
