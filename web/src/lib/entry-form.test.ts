import { describe, expect, it } from 'vitest'

import {
  emptyEntryForm,
  entryPostings,
  entryResolver,
  linesTotal,
  type EntryFormValues,
} from './entry-form'

const values = (over: Partial<EntryFormValues> = {}): EntryFormValues => ({
  occurredOn: '2026-12-12',
  note: '',
  payeeRef: '',
  accountRef: 'cash',
  lines: [{ categoryRef: 'groceries', amount: '60000' }],
  ...over,
})

const resolve = (form: EntryFormValues) =>
  entryResolver(form, {} as never, {} as never) as {
    values: unknown
    errors: Record<string, unknown>
  }

describe('emptyEntryForm', () => {
  it('starts as a list of one empty line', () => {
    const form = emptyEntryForm('2026-12-12', { accountRef: 'cash', categoryRef: 'groceries' })

    expect([form.accountRef, form.lines]).toStrictEqual([
      'cash',
      [{ categoryRef: 'groceries', amount: '' }],
    ])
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

describe('entryPostings', () => {
  it('splits an expense across its categories and one money leg', () => {
    const postings = entryPostings(
      values({
        lines: [
          { categoryRef: 'groceries', amount: '60000' },
          { categoryRef: 'parking', amount: '40000' },
        ],
      }),
      0,
      false,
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
      values({ lines: [{ categoryRef: 'salary', amount: '500000' }] }),
      0,
      true,
    )

    expect(postings).toStrictEqual([
      { account_ref: 'salary', amount_minor: '-500000' },
      { account_ref: 'cash', amount_minor: '500000' },
    ])
    expect(postings.reduce((sum, posting) => sum + BigInt(posting.amount_minor), 0n)).toBe(0n)
  })
})

describe('entryResolver', () => {
  it('accepts a line with a category and an amount', () => {
    expect(resolve(values()).errors).toStrictEqual({})
  })

  const cases: {
    name: string
    form: EntryFormValues
    path: 'lines' | 'accountRef' | 'occurredOn'
    want: string
  }[] = [
    {
      name: 'names the line that has no category',
      form: values({
        lines: [
          { categoryRef: 'groceries', amount: '60000' },
          { categoryRef: '', amount: '40000' },
        ],
      }),
      path: 'lines',
      want: 'form.pickCategory',
    },
    {
      name: 'refuses a line that adds nothing',
      form: values({ lines: [{ categoryRef: 'groceries', amount: '0' }] }),
      path: 'lines',
      want: 'form.pickAmount',
    },
    {
      name: 'refuses a negative line, because the direction is not the amount',
      form: values({ lines: [{ categoryRef: 'groceries', amount: '-60000' }] }),
      path: 'lines',
      want: 'form.pickAmount',
    },
    {
      name: 'names the missing account',
      form: values({ accountRef: '' }),
      path: 'accountRef',
      want: 'form.pickAccount',
    },
    {
      name: 'names the missing day',
      form: values({ occurredOn: '12-12-2026' }),
      path: 'occurredOn',
      want: 'form.pickDay',
    },
  ]

  it('names the field or the line that is missing', () => {
    const wrong = cases.filter((tc) => {
      const { errors } = resolve(tc.form)

      if (tc.path !== 'lines') {
        return (errors[tc.path] as { message: string }).message !== tc.want
      }

      const lines = errors.lines as Record<number, Record<string, { message: string }>>

      return !Object.values(lines)
        .flatMap((line) => Object.values(line))
        .some((error) => error.message === tc.want)
    })

    expect(wrong.map((tc) => tc.name)).toStrictEqual([])
  })
})
