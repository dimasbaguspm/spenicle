import { describe, expect, it } from 'vitest'

import type { Account } from '@/shared/api/types'

import { auditSummary } from './heading'

const account = (base: string, reconciled: string): Account =>
  ({
    ref: 'a'.repeat(32),
    name: 'Account',
    kind: 'asset',
    currency: 'IDR',
    base_amount_minor: base,
    reconciled_minor: reconciled,
  }) as Account

describe('auditSummary', () => {
  it.each([
    {
      name: 'an asset with nothing matched is still to check',
      base: '57339000',
      reconciled: '0',
      state: 'due',
      matched: '0',
      remaining: '57.339.000',
    },
    {
      name: 'a liability with nothing matched is still to check, not beyond',
      base: '-6000000',
      reconciled: '0',
      state: 'due',
      matched: '0',
      remaining: '6.000.000',
    },
    {
      name: 'a fully matched asset is clear',
      base: '1000',
      reconciled: '1000',
      state: 'allMatched',
      matched: '1.000',
      remaining: '0',
    },
    {
      name: 'matching past a positive balance is over-matched',
      base: '1000',
      reconciled: '1200',
      state: 'overMatched',
      matched: '1.200',
      remaining: '200',
    },
    {
      name: 'matching past a negative balance is over-matched',
      base: '-1000',
      reconciled: '-1200',
      state: 'overMatched',
      matched: '-1.200',
      remaining: '200',
    },
  ])('$name', ({ base, reconciled, state, matched, remaining }) => {
    expect(auditSummary(account(base, reconciled), 0)).toStrictEqual({
      matched,
      remaining,
      state,
    })
  })
})
