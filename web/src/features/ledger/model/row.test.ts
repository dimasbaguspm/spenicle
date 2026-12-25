import { describe, expect, it } from 'vitest'

import type { Account, Entry, Posting } from '@/shared/api/types'
import { accountIndex } from '@/shared/lib/account'

import { entryLines, entryRow } from './row'

const scale = { currency: 'IDR', units: 0 }

const accounts = accountIndex([
  { ref: 'cash', name: 'Cash', kind: 'asset' } as unknown as Account,
  { ref: 'wallet', name: 'Wallet', kind: 'asset' } as unknown as Account,
  { ref: 'groceries', name: 'Groceries', kind: 'expense' } as unknown as Account,
  { ref: 'parking', name: 'Parking', kind: 'expense' } as unknown as Account,
  { ref: 'salary', name: 'Salary', kind: 'income' } as unknown as Account,
])

const posting = (accountRef: string, amountMinor: string, baseMinor = amountMinor): Posting =>
  ({
    account_ref: accountRef,
    amount_minor: amountMinor,
    base_amount_minor: baseMinor,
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

type Case = {
  name: string
  postings: Posting[]
  want: [string, string, boolean, string]
}

describe('entryRow', () => {
  it('answers a register line, split included', () => {
    const cases: Case[] = [
      {
        name: 'a plain expense keeps its one category',
        postings: [posting('groceries', '60000'), posting('cash', '-60000')],
        want: ['Groceries', '60.000', true, ''],
      },
      {
        name: 'a split reads the payment total and counts the other lines',
        postings: [
          posting('groceries', '60000'),
          posting('parking', '40000'),
          posting('cash', '-100000'),
        ],
        want: ['Groceries +1', '100.000', true, ''],
      },
      {
        name: 'a transfer still reads source to target',
        postings: [posting('cash', '-100000'), posting('wallet', '100000')],
        want: ['', '100.000', true, 'Wallet'],
      },
      {
        name: 'an income reads positive against its category',
        postings: [posting('salary', '-500000'), posting('cash', '500000')],
        want: ['Salary', '500.000', false, ''],
      },
    ]

    const wrong = cases.filter((tc) => {
      const row = entryRow(entry(tc.postings), accounts, scale)

      return (
        JSON.stringify([row.category, row.amount, row.outgoing, row.counterparty]) !==
        JSON.stringify(tc.want)
      )
    })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })

  it('reads the share that landed on the account the page is about', () => {
    const split = entry([
      posting('groceries', '60000'),
      posting('parking', '40000'),
      posting('cash', '-100000'),
    ])
    const salary = entry([posting('salary', '-500000'), posting('cash', '500000')])

    const cases: { name: string; row: Entry; focus: string; want: [string, boolean] }[] = [
      {
        name: 'the payment leg on the money account',
        row: split,
        focus: 'cash',
        want: ['100.000', true],
      },
      {
        name: 'its own share on the first expense category',
        row: split,
        focus: 'groceries',
        want: ['60.000', true],
      },
      {
        name: 'its own share on the second expense category',
        row: split,
        focus: 'parking',
        want: ['40.000', true],
      },
      {
        name: 'an income category reads as money in',
        row: salary,
        focus: 'salary',
        want: ['500.000', false],
      },
    ]

    const wrong = cases.filter((tc) => {
      const row = entryRow(tc.row, accounts, scale, tc.focus)

      return JSON.stringify([row.amount, row.outgoing]) !== JSON.stringify(tc.want)
    })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })

  it('keeps the month counting a split once, from the payment leg', () => {
    const row = entryRow(
      entry([
        posting('groceries', '60000'),
        posting('parking', '40000'),
        posting('cash', '-100000'),
      ]),
      accounts,
      scale,
    )

    expect(row.baseMinor).toBe('-100000')
  })

  it('shows a foreign entry in the base currency at the base scale', () => {
    const usd = entry([posting('groceries', '1000', '160000'), posting('cash', '-1000', '-160000')])

    expect(
      entryRow(usd, accounts, {
        currency: 'IDR',
        units: 0,
        unitsOf: (code) => (code === 'USD' ? 2 : 0),
      }),
    ).toMatchObject({ amount: '160.000', baseMinor: '-160000' })
  })
})

describe('entryLines', () => {
  it('names the categories a payment covered, and nothing else', () => {
    const cases: {
      name: string
      postings: Posting[]
      want: [string, string, boolean, number][]
    }[] = [
      {
        name: 'a plain entry is one line',
        postings: [posting('groceries', '60000'), posting('cash', '-60000')],
        want: [['groceries', '60.000', true, 100]],
      },
      {
        name: 'a split is one line per category, with its share',
        postings: [
          posting('groceries', '60000'),
          posting('parking', '40000'),
          posting('cash', '-100000'),
        ],
        want: [
          ['groceries', '60.000', true, 60],
          ['parking', '40.000', true, 40],
        ],
      },
      {
        name: 'an income line reads as money in',
        postings: [posting('salary', '-500000'), posting('cash', '500000')],
        want: [['salary', '500.000', false, 100]],
      },
    ]

    const wrong = cases.filter((tc) => {
      const lines = entryLines(entry(tc.postings), accounts, scale).map((line) => [
        line.ref,
        line.amount,
        line.outgoing,
        line.share,
      ])

      return JSON.stringify(lines) !== JSON.stringify(tc.want)
    })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })

  it('shows a foreign split line in the base currency at the base scale', () => {
    const usd = entry([posting('groceries', '1000', '160000'), posting('cash', '-1000', '-160000')])
    const lines = entryLines(usd, accounts, {
      currency: 'IDR',
      units: 0,
      unitsOf: (code) => (code === 'USD' ? 2 : 0),
    })

    expect(lines.map((line) => line.amount)).toStrictEqual(['160.000'])
  })
})
