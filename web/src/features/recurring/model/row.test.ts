import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'

import type { Account, Payee } from '@/shared/api/types'

import { recurringRow, type RecurringLike } from './row'

const t = ((key: string) => key) as unknown as TFunction

const payees = [{ ref: 'p'.repeat(32), name: 'Kopi' }] as unknown as Payee[]
const accounts = [
  { ref: 'cash', name: 'Cash', kind: 'asset', currency: 'IDR' },
  { ref: 'groceries', name: 'Groceries', kind: 'expense', currency: 'IDR' },
] as unknown as Account[]

const rule: RecurringLike = {
  ref: 'r'.repeat(32),
  payee_ref: 'p'.repeat(32),
  account_ref: 'cash',
  amount_minor: '1000',
  currency: 'USD',
  cadence: 'monthly',
  next_due_on: '2026-01-20',
  state: 'active',
}

describe('recurringRow', () => {
  it('formats the amount at the rule currency units', () => {
    const row = recurringRow(
      rule,
      payees,
      accounts,
      {
        currency: 'IDR',
        units: 0,
        unitsOf: (code) => (code === 'USD' ? 2 : 0),
      },
      t,
    )

    expect(row.amount).toBe('10.00 USD')
  })
})
