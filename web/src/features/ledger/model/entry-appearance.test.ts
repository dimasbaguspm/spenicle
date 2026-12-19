import { describe, expect, it } from 'vitest'

import type { Account, Entry, Payee, Posting } from '@/shared/api/types'
import { accountIndex } from '@/shared/lib/account'

import { entryGlyph, payeeIndex } from './entry-appearance'

const accounts = accountIndex([
  {
    ref: 'cash',
    name: 'Cash',
    kind: 'asset',
    metadata: { appearance: { icon: 'wallet', color: '#112233' } },
  },
  {
    ref: 'bank',
    name: 'Bank',
    kind: 'asset',
    metadata: { appearance: { icon: 'bank', color: '#445566' } },
  },
  { ref: 'plain', name: 'Plain', kind: 'asset' },
  { ref: 'groceries', name: 'Groceries', kind: 'expense' },
  {
    ref: 'parking',
    name: 'Parking',
    kind: 'expense',
    metadata: { appearance: { icon: 'car', color: '#778899' } },
  },
] as unknown as Account[])

const payees = payeeIndex([
  {
    ref: 'market',
    name: 'Market',
    metadata: { appearance: { icon: 'cart', color: '#AA5500' } },
  },
] as unknown as Payee[])

const posting = (accountRef: string, amountMinor: string): Posting =>
  ({
    account_ref: accountRef,
    amount_minor: amountMinor,
    base_amount_minor: amountMinor,
    fx_rate: '1',
    fx_source: 'identity',
  }) as unknown as Posting

const entry = (postings: Posting[], payeeRef?: string): Entry =>
  ({
    ref: 'e'.repeat(32),
    occurred_on: '2026-12-12',
    currency: 'IDR',
    source: 'manual',
    payee: payeeRef === undefined ? undefined : { ref: payeeRef, name: 'Market' },
    postings,
  }) as unknown as Entry

describe('entryGlyph', () => {
  it('prefers a styled category, then a styled payee, then a styled payment account', () => {
    const cases: {
      name: string
      entry: Entry
      want: string
    }[] = [
      {
        name: 'styled category wins over styled payee',
        entry: entry([posting('parking', '40000'), posting('cash', '-40000')], 'market'),
        want: 'car',
      },
      {
        name: 'styled payee wins when the category is unstyled',
        entry: entry([posting('groceries', '60000'), posting('cash', '-60000')], 'market'),
        want: 'cart',
      },
      {
        name: 'styled payment account wins when category and payee are unstyled',
        entry: entry([posting('groceries', '60000'), posting('cash', '-60000')]),
        want: 'wallet',
      },
      {
        name: 'first styled category in a split wins',
        entry: entry([
          posting('groceries', '60000'),
          posting('parking', '40000'),
          posting('cash', '-100000'),
        ]),
        want: 'car',
      },
    ]

    for (const testCase of cases) {
      expect(entryGlyph(testCase.entry, accounts, payees)?.value.icon).toBe(testCase.want)
    }
  })

  it('falls back to the first category when nothing is styled', () => {
    const glyph = entryGlyph(
      entry([posting('groceries', '60000'), posting('plain', '-60000')]),
      accounts,
    )

    expect(glyph?.name).toBe('Groceries')
    expect(glyph?.value.icon).toBe('receipt')
  })

  it('reads a transfer as its source account', () => {
    const glyph = entryGlyph(
      entry([posting('bank', '-50000'), posting('cash', '50000')]),
      accounts,
      payees,
    )

    expect(glyph?.name).toBe('Bank')
    expect(glyph?.value.icon).toBe('bank')
  })
})
