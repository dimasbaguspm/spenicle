import { describe, expect, it } from 'vitest'

import type { RecurringRule } from '@/shared/api/types'

import { recurringBody, recurringPatch, recurringValues, type RecurringFormValues } from './form'

const base: RecurringFormValues = {
  payeeRef: 'a'.repeat(32),
  categoryRef: 'b'.repeat(32),
  accountRef: 'c'.repeat(32),
  currency: 'IDR',
  mode: 'amount',
  amount: '50000',
  total: '',
  times: '',
  cadence: 'monthly',
  nextDueOn: '2026-01-20',
}

describe('recurring form model', () => {
  it('creates from an amount or a split total', () => {
    expect(recurringBody(base, 0)).toMatchObject({
      amount_minor: '50000',
      currency: 'IDR',
      cadence: 'monthly',
      day_of_month: 20,
    })
    expect(recurringBody({ ...base, mode: 'total', total: '120000', times: '3' }, 0)).toMatchObject(
      { amount_minor: '40000', occurrences: 3, total_minor: '120000' },
    )
    expect(recurringBody({ ...base, amount: '0' }, 0)).toBeUndefined()
    expect(
      recurringBody({ ...base, mode: 'total', total: '120000', times: '1' }, 0),
    ).toBeUndefined()
  })

  it('creates a foreign rule in its own currency and units', () => {
    expect(recurringBody({ ...base, currency: 'USD', amount: '10.00' }, 2)).toMatchObject({
      amount_minor: '1000',
      currency: 'USD',
    })
  })

  it('patches a total plan with total_minor and occurrences, never a hidden amount', () => {
    expect(recurringPatch({ ...base, mode: 'total', total: '120000', times: '3' }, 0)).toEqual({
      cadence: 'monthly',
      next_due_on: '2026-01-20',
      day_of_month: 20,
      occurrences: 3,
      total_minor: '120000',
    })
  })

  it('patches an amount plan in minor units and rejects invalid costs', () => {
    expect(recurringPatch({ ...base, amount: '75000' }, 0)).toEqual({
      cadence: 'monthly',
      next_due_on: '2026-01-20',
      day_of_month: 20,
      amount_minor: '75000',
    })
    expect(recurringPatch({ ...base, amount: '0' }, 0)).toBeUndefined()
  })

  it('fills an edit form from a total-split rule', () => {
    const rule = {
      ref: 'd'.repeat(32),
      payee_ref: base.payeeRef,
      account_ref: base.accountRef,
      amount_minor: '40000',
      total_minor: '120000',
      occurrences: 3,
      currency: 'IDR',
      cadence: 'monthly',
      next_due_on: '2026-01-20',
      state: 'active',
    } as RecurringRule

    expect(recurringValues(rule, 0)).toMatchObject({
      currency: 'IDR',
      mode: 'total',
      amount: '40000',
      total: '120000',
      times: '3',
    })
  })

  it('keeps a foreign rule currency and formats it at its own units', () => {
    const rule = {
      ref: 'd'.repeat(32),
      payee_ref: base.payeeRef,
      account_ref: base.accountRef,
      amount_minor: '1000',
      currency: 'USD',
      cadence: 'monthly',
      next_due_on: '2026-01-20',
      state: 'active',
    } as RecurringRule

    expect(recurringValues(rule, 2)).toMatchObject({ currency: 'USD', amount: '10.00' })
  })
})
