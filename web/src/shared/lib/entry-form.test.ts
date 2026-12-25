import { describe, expect, it } from 'vitest'

import {
  emptyEntryForm,
  entryPayload,
  entryPostings,
  entryResolver,
  linesTotal,
  withEntryDraft,
  type EntryFormValues,
} from './entry-form'

const values = (over: Partial<EntryFormValues> = {}): EntryFormValues => ({
  type: 'expense',
  occurredOn: '2026-12-12',
  note: '',
  payeeRef: '',
  accountRef: 'cash',
  toAccountRef: '',
  currency: 'IDR',
  lines: [{ categoryRef: 'groceries', amount: '60000' }],
  ...over,
})

const resolve = (form: EntryFormValues) =>
  entryResolver(form, {} as never, {} as never) as {
    values: unknown
    errors: Record<string, unknown>
  }

describe('emptyEntryForm', () => {
  it('starts as a list of one empty line and an explicit type', () => {
    const form = emptyEntryForm('2026-12-12', { accountRef: 'cash', currency: 'USD' })

    expect([
      form.type,
      form.accountRef,
      form.toAccountRef,
      form.currency,
      form.lines,
    ]).toStrictEqual(['expense', 'cash', '', 'USD', [{ categoryRef: '', amount: '' }]])
  })
})

describe('linesTotal', () => {
  it('adds the lines without leaving the integers', () => {
    const lines = [
      { categoryRef: 'groceries', amount: '60000' },
      { categoryRef: 'parking', amount: '40000' },
    ]

    expect(linesTotal(lines, 0).toMinor()).toBe('100000')
  })
})

describe('withEntryDraft', () => {
  const base = emptyEntryForm('2026-12-12', { accountRef: 'cash', currency: 'IDR' })

  it('fills an old persisted draft that has no currency from the base currency', () => {
    expect(withEntryDraft(base, { note: 'old' }, 'IDR')).toMatchObject({
      note: 'old',
      currency: 'IDR',
    })
  })

  it('keeps the draft currency when it named one', () => {
    expect(withEntryDraft(base, { currency: 'USD' }, 'IDR').currency).toBe('USD')
  })
})

describe('entryPayload', () => {
  const scale = {
    currency: 'IDR',
    units: 0,
    unitsOf: (code: string) => (code === 'USD' ? 2 : 0),
  }

  it('posts a switched foreign currency with its own minor units', () => {
    expect(
      entryPayload(
        values({
          currency: 'USD',
          lines: [{ categoryRef: 'groceries', amount: '10.00' }],
        }),
        scale,
      ),
    ).toStrictEqual({
      currency: 'USD',
      postings: [
        { account_ref: 'groceries', amount_minor: '1000' },
        { account_ref: 'cash', amount_minor: '-1000' },
      ],
    })
  })
})

describe('entryPostings', () => {
  it('converts a foreign amount at its own units', () => {
    const postings = entryPostings(
      values({ currency: 'USD', lines: [{ categoryRef: 'groceries', amount: '10.00' }] }),
      2,
    )

    expect(postings).toStrictEqual([
      { account_ref: 'groceries', amount_minor: '1000' },
      { account_ref: 'cash', amount_minor: '-1000' },
    ])
  })

  it('splits an expense across its categories and one money leg', () => {
    const postings = entryPostings(
      values({
        lines: [
          { categoryRef: 'groceries', amount: '60000' },
          { categoryRef: 'parking', amount: '40000' },
        ],
      }),
      0,
    )

    expect(postings).toStrictEqual([
      { account_ref: 'groceries', amount_minor: '60000' },
      { account_ref: 'parking', amount_minor: '40000' },
      { account_ref: 'cash', amount_minor: '-100000' },
    ])
    expect(postings.reduce((sum, posting) => sum + BigInt(posting.amount_minor), 0n)).toBe(0n)
  })

  it('turns an income inside out and still balances', () => {
    const postings = entryPostings(
      values({
        type: 'income',
        lines: [{ categoryRef: 'salary', amount: '500000' }],
      }),
      0,
    )

    expect(postings).toStrictEqual([
      { account_ref: 'salary', amount_minor: '-500000' },
      { account_ref: 'cash', amount_minor: '500000' },
    ])
    expect(postings.reduce((sum, posting) => sum + BigInt(posting.amount_minor), 0n)).toBe(0n)
  })

  it('posts a transfer as two money legs in opposite directions', () => {
    const postings = entryPostings(
      values({
        type: 'transfer',
        accountRef: 'cash',
        toAccountRef: 'savings',
        lines: [{ categoryRef: '', amount: '125000' }],
      }),
      0,
    )

    expect(postings).toStrictEqual([
      { account_ref: 'cash', amount_minor: '-125000' },
      { account_ref: 'savings', amount_minor: '125000' },
    ])
    expect(postings.reduce((sum, posting) => sum + BigInt(posting.amount_minor), 0n)).toBe(0n)
  })
})

describe('entryResolver', () => {
  it('keeps edit conversion fields through decoding', () => {
    const result = resolve(values({ baseTotal: '165000', fxRate: '16500' }))

    expect(result.errors).toStrictEqual({})
    expect(result.values).toMatchObject({ baseTotal: '165000', fxRate: '16500' })
  })

  it('refuses a foreign edit with no positive converted total', () => {
    const result = resolve(values({ baseTotal: '', fxRate: '' }))

    expect(result.errors).toMatchObject({
      baseTotal: { message: 'form.pickConvertedTotal' },
    })
  })

  it('accepts a line with a category and an amount', () => {
    expect(resolve(values()).errors).toStrictEqual({})
  })

  it('accepts a transfer with two different accounts and an amount', () => {
    const errors = resolve(
      values({
        type: 'transfer',
        accountRef: 'cash',
        toAccountRef: 'savings',
        lines: [{ categoryRef: '', amount: '125000' }],
      }),
    ).errors

    expect(errors).toStrictEqual({})
  })

  const cases: {
    name: string
    form: EntryFormValues
    field: 'lines' | 'accountRef' | 'toAccountRef' | 'occurredOn' | 'currency'
    want: string
  }[] = [
    {
      name: 'names the missing currency',
      form: values({ currency: '' }),
      field: 'currency',
      want: 'form.pickCurrency',
    },
    {
      name: 'names the line that has no category',
      form: values({
        lines: [
          { categoryRef: 'groceries', amount: '60000' },
          { categoryRef: '', amount: '40000' },
        ],
      }),
      field: 'lines',
      want: 'form.pickCategory',
    },
    {
      name: 'refuses a line that adds nothing',
      form: values({ lines: [{ categoryRef: 'groceries', amount: '0' }] }),
      field: 'lines',
      want: 'form.pickAmount',
    },
    {
      name: 'refuses a negative line, because the direction is not the amount',
      form: values({ lines: [{ categoryRef: 'groceries', amount: '-60000' }] }),
      field: 'lines',
      want: 'form.pickAmount',
    },
    {
      name: 'names the missing account',
      form: values({ accountRef: '' }),
      field: 'accountRef',
      want: 'form.pickAccount',
    },
    {
      name: 'names the missing transfer destination',
      form: values({
        type: 'transfer',
        toAccountRef: '',
        lines: [{ categoryRef: '', amount: '1000' }],
      }),
      field: 'toAccountRef',
      want: 'form.pickToAccount',
    },
    {
      name: 'refuses a transfer into the same account',
      form: values({
        type: 'transfer',
        toAccountRef: 'cash',
        lines: [{ categoryRef: '', amount: '1000' }],
      }),
      field: 'toAccountRef',
      want: 'form.sameAccount',
    },
    {
      name: 'refuses a transfer with no amount',
      form: values({
        type: 'transfer',
        toAccountRef: 'savings',
        lines: [{ categoryRef: '', amount: '' }],
      }),
      field: 'lines',
      want: 'form.pickAmount',
    },
    {
      name: 'names the missing day',
      form: values({ occurredOn: '12-12-2026' }),
      field: 'occurredOn',
      want: 'form.pickDay',
    },
  ]

  it('names the field or the line that is missing', () => {
    const wrong = cases.filter((tc) => {
      const { errors } = resolve(tc.form)

      if (tc.field !== 'lines') {
        return (errors[tc.field] as { message: string }).message !== tc.want
      }

      const lines = errors.lines as Record<number, Record<string, { message: string }>>

      return !Object.values(lines)
        .flatMap((line) => Object.values(line))
        .some((error) => error.message === tc.want)
    })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })
})
