import { describe, expect, it } from 'vitest'

import { i18n } from '@/shared/i18n'
import type { Account, Entry, Posting } from '@/shared/api/types'

import { editDraft } from './edit'

const scale = { currency: 'IDR', units: 0 }
const t = i18n.getFixedT('en')

const accounts = [
  { ref: 'cash', name: 'Cash', kind: 'asset', currency: 'IDR' },
  { ref: 'wallet', name: 'Wallet', kind: 'asset', currency: 'IDR' },
  { ref: 'groceries', name: 'Groceries', kind: 'expense', currency: 'IDR' },
  { ref: 'parking', name: 'Parking', kind: 'expense', currency: 'IDR' },
] as unknown as Account[]

const posting = (accountRef: string, amountMinor: string): Posting =>
  ({
    account_ref: accountRef,
    amount_minor: amountMinor,
    base_amount_minor: amountMinor,
    fx_rate: '1',
    fx_source: 'identity',
  }) as unknown as Posting

const entry = (postings: Posting[]): Entry =>
  ({
    ref: 'e'.repeat(32),
    occurred_on: '2026-12-12',
    currency: 'IDR',
    source: 'manual',
    postings,
  }) as unknown as Entry

describe('editDraft', () => {
  it('turns the postings into one line per category', () => {
    const cases: { name: string; postings: Posting[]; editable: boolean; lines: string[] }[] = [
      {
        name: 'a plain expense is one line',
        postings: [posting('groceries', '60000'), posting('cash', '-60000')],
        editable: true,
        lines: ['groceries:60000'],
      },
      {
        name: 'a split is one line per category',
        postings: [
          posting('groceries', '60000'),
          posting('parking', '40000'),
          posting('cash', '-100000'),
        ],
        editable: true,
        lines: ['groceries:60000', 'parking:40000'],
      },
      {
        name: 'a transfer keeps its money read-only',
        postings: [posting('cash', '-100000'), posting('wallet', '100000')],
        editable: false,
        lines: [],
      },
    ]

    const wrong = cases.filter((tc) => {
      const draft = editDraft({ entry: entry(tc.postings), accounts, payees: [], scale, t })
      const lines = (draft.values?.lines ?? []).map((line) => `${line.categoryRef}:${line.amount}`)

      return draft.editable !== tc.editable || JSON.stringify(lines) !== JSON.stringify(tc.lines)
    })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })

  it('keeps the entry own direction on the money leg', () => {
    const expense = editDraft({
      entry: entry([posting('groceries', '60000'), posting('cash', '-60000')]),
      accounts,
      payees: [],
      scale,
      t,
    })
    const income = editDraft({
      entry: entry([posting('groceries', '-60000'), posting('cash', '60000')]),
      accounts,
      payees: [],
      scale,
      t,
    })

    expect([expense.incoming, income.incoming]).toStrictEqual([false, true])
  })
})
