import { describe, expect, it } from 'vitest'

import type { Account, Entry, Posting } from '@/shared/api/types'

import { editDraft, editPostings } from './edit'

const scale = { currency: 'IDR', units: 0 }

const accounts = [
  { ref: 'cash', name: 'Cash', kind: 'asset', currency: 'IDR' },
  { ref: 'wallet', name: 'Wallet', kind: 'asset', currency: 'IDR' },
  { ref: 'groceries', name: 'Groceries', kind: 'expense', currency: 'IDR' },
  { ref: 'parking', name: 'Parking', kind: 'expense', currency: 'IDR' },
  { ref: 'salary', name: 'Salary', kind: 'income', currency: 'IDR' },
] as unknown as Account[]

const posting = (
  accountRef: string,
  amountMinor: string,
  baseMinor = amountMinor,
  fxRate = '1',
  fxSource = 'identity',
): Posting =>
  ({
    account_ref: accountRef,
    amount_minor: amountMinor,
    base_amount_minor: baseMinor,
    fx_rate: fxRate,
    fx_source: fxSource,
  }) as unknown as Posting

const entry = (postings: Posting[], currency = 'IDR'): Entry =>
  ({
    ref: 'e'.repeat(32),
    occurred_on: '2026-12-12',
    currency,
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
        name: 'a transfer edits its two money legs as one amount',
        postings: [posting('cash', '-100000'), posting('wallet', '100000')],
        editable: true,
        lines: [':100000'],
      },
    ]

    const wrong = cases.filter((tc) => {
      const draft = editDraft({ entry: entry(tc.postings), accounts, scale })
      const lines = (draft.values?.lines ?? []).map((line) => `${line.categoryRef}:${line.amount}`)

      return draft.editable !== tc.editable || JSON.stringify(lines) !== JSON.stringify(tc.lines)
    })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })

  it('reads a transfer from and to in their money directions', () => {
    const draft = editDraft({
      entry: entry([posting('cash', '-100000'), posting('wallet', '100000')]),
      accounts,
      scale,
    })

    expect(draft.values?.type).toBe('transfer')
    expect(draft.values?.accountRef).toBe('cash')
    expect(draft.values?.toAccountRef).toBe('wallet')
    expect(draft.values?.lines[0]?.amount).toBe('100000')
  })

  it('keeps the entry own direction on the money leg', () => {
    const expense = editDraft({
      entry: entry([posting('groceries', '60000'), posting('cash', '-60000')]),
      accounts,
      scale,
    })
    const income = editDraft({
      entry: entry([posting('salary', '-500000'), posting('cash', '500000')]),
      accounts,
      scale,
    })

    expect([expense.values?.type, income.values?.type]).toStrictEqual(['expense', 'income'])
  })

  it('reads a foreign entry at its own currency scale', () => {
    const draft = editDraft({
      entry: entry(
        [
          posting('groceries', '1000', '160000', '16000', 'manual'),
          posting('cash', '-1000', '-160000', '16000', 'manual'),
        ],
        'USD',
      ),
      accounts,
      scale: { currency: 'IDR', units: 0, unitsOf: (code) => (code === 'USD' ? 2 : 0) },
    })

    expect(draft.scale).toMatchObject({ currency: 'USD', units: 2 })
    expect(draft.conversion).toMatchObject({ baseTotalMinor: '160000', rate: '16000' })
    expect(draft.values?.currency).toBe('USD')
    expect(draft.values?.lines[0]?.amount).toBe('10.00')
    expect(draft.values?.baseTotal).toBe('160000')
    expect(draft.values?.fxRate).toBe('16000')
    if (draft.values === undefined) {
      throw new Error('expected edit values')
    }
    expect(editPostings(draft.values, draft)).toStrictEqual([
      { account_ref: 'groceries', amount_minor: '1000', fx_rate: '16000' },
      { account_ref: 'cash', amount_minor: '-1000', fx_rate: '16000' },
    ])
    expect(
      editPostings({ ...draft.values, baseTotal: '165000', fxRate: '16500' }, draft),
    ).toStrictEqual([
      { account_ref: 'groceries', amount_minor: '1000', fx_rate: '16500' },
      { account_ref: 'cash', amount_minor: '-1000', fx_rate: '16500' },
    ])
  })

  it('does not attach a rate when the entry is already in the base currency', () => {
    const draft = editDraft({
      entry: entry([posting('groceries', '60000'), posting('cash', '-60000')]),
      accounts,
      scale,
    })

    expect(draft.conversion).toBeUndefined()
    expect(editPostings(draft.values ?? ({} as never), draft)).toStrictEqual([
      { account_ref: 'groceries', amount_minor: '60000' },
      { account_ref: 'cash', amount_minor: '-60000' },
    ])
  })
})
