import { describe, expect, it } from 'vitest'

import type { Account, Payee } from '@/shared/api/types'

import { draftDefaults, draftRefs, matchPayee, matchPaymentAccount } from './draft'

const account = (over: Partial<Account> & Pick<Account, 'ref' | 'name' | 'kind'>): Account =>
  ({ archived: false, ...over }) as Account

const payee = (over: Partial<Payee> & Pick<Payee, 'ref' | 'name'>): Payee =>
  ({ archived: false, ...over }) as Payee

const accounts = [
  account({ ref: 'cash', name: 'Cash', kind: 'asset' }),
  account({ ref: 'bca', name: 'BCA', kind: 'asset' }),
  account({ ref: 'grocery', name: 'Grocery', kind: 'expense' }),
  account({ ref: 'unsorted', name: 'Unsorted', kind: 'expense' }),
  account({ ref: 'salary', name: 'Salary', kind: 'income' }),
  account({ ref: 'old', name: 'Old Bank', kind: 'asset', archived: true }),
]

const payees = [
  payee({
    ref: 'kopi',
    name: 'Kopi Kenangan',
    default_account_ref: 'cash',
    default_category_ref: 'grocery',
  }),
  payee({ ref: 'old', name: 'Old Shop', archived: true }),
]

const draft = {
  merchant: 'KOPI KENANGAN',
  occurredOn: '2026-12-15',
  currency: 'IDR',
  totalMinor: '42000',
  paymentMethod: 'BCA Debit',
  reference: 'R-1',
  items: ['Kopi Susu'],
  income: false,
  valid: true,
  violations: [],
}

describe('draftRefs', () => {
  it.each([
    {
      name: 'matches payee, payment account and rule category',
      suggestion: { account_ref: 'unsorted', tier: 'rule_contains' },
      want: {
        payeeRef: 'kopi',
        accountRef: 'bca',
        categoryRef: 'unsorted',
        sources: { payee: 'matched', account: 'payment', category: 'rule' },
      },
    },
    {
      name: 'falls back to the payee defaults when the receipt has no payment account',
      paymentMethod: '',
      suggestion: undefined,
      want: {
        payeeRef: 'kopi',
        accountRef: 'cash',
        categoryRef: 'grocery',
        sources: { payee: 'matched', account: 'payeeDefault', category: 'payeeDefault' },
      },
    },
    {
      name: 'keeps the fallback category visible as a fallback',
      suggestion: { account_ref: 'unsorted', tier: 'none' },
      want: {
        payeeRef: 'kopi',
        accountRef: 'bca',
        categoryRef: 'unsorted',
        sources: { payee: 'matched', account: 'payment', category: 'fallback' },
      },
    },
  ])('$name', ({ suggestion, paymentMethod, want }) => {
    const result = draftRefs({
      draft: { ...draft, ...(paymentMethod === undefined ? {} : { paymentMethod }) },
      payees,
      accounts,
      suggestion,
    })

    expect(result).toStrictEqual(want)
  })

  it('leaves everything empty for a manual capture with no draft', () => {
    expect(draftRefs({ draft: undefined, payees, accounts })).toStrictEqual({
      payeeRef: '',
      accountRef: '',
      categoryRef: '',
      sources: { payee: '', account: '', category: '' },
    })
  })
})

describe('draft matching', () => {
  it('matches folded payee names and ignores archived payees', () => {
    expect(matchPayee('  kopi   kenangan! ', payees)?.ref).toBe('kopi')
    expect(matchPayee('old shop', payees)).toBeUndefined()
  })

  it('matches the payment hint to the account named in it and prefers the longest name', () => {
    expect(matchPaymentAccount('BCA Debit', accounts)?.ref).toBe('bca')
    expect(matchPaymentAccount('Old Bank Debit', accounts)).toBeUndefined()
    expect(matchPaymentAccount('', accounts)).toBeUndefined()
  })

  it('writes the matched refs into the form defaults', () => {
    const values = draftDefaults({
      read: { amount: '42000', occurredOn: '2026-12-15', note: 'Kopi Susu', currency: 'IDR' },
      rawText: 'raw',
      currency: 'IDR',
      refs: {
        payeeRef: 'kopi',
        accountRef: 'bca',
        categoryRef: 'grocery',
        sources: { payee: 'matched', account: 'payment', category: 'rule' },
      },
    })

    expect(values.payeeRef).toBe('kopi')
    expect(values.accountRef).toBe('bca')
    expect(values.currency).toBe('IDR')
    expect(values.lines[0]).toStrictEqual({ categoryRef: 'grocery', amount: '42000' })
    expect(values.occurredOn).toBe('2026-12-15')
    expect(values.note).toBe('Kopi Susu')
  })
})
