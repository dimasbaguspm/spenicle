import { describe, expect, it } from 'vitest'

import { matchRange, rankPaletteItems } from './model'

const items = [
  { key: 'screen:/ledger', label: 'Register', hint: 'every entry', group: 'Screens' },
  { key: 'account:1', label: 'Coffee Shop', hint: 'Expense', group: 'Accounts' },
  { key: 'account:2', label: 'Cash', hint: 'Asset', group: 'Accounts' },
  { key: 'payee:1', label: 'Café', hint: 'Payee', group: 'Payees' },
]

describe('rankPaletteItems', () => {
  it('keeps the caller order when the needle is empty', () => {
    expect(rankPaletteItems(items, '  ').map((item) => item.key)).toEqual(
      items.map((item) => item.key),
    )
  })

  it.each([
    ['exact label first', 'cash', ['account:2']],
    [
      'label prefix before label inside',
      'c',
      ['account:1', 'account:2', 'payee:1', 'screen:/ledger'],
    ],
    ['accent-folded label', 'cafe', ['payee:1']],
    ['hint match', 'expense', ['account:1']],
    ['group match', 'screens', ['screen:/ledger']],
    ['multi-word match', 'coffee expense', ['account:1']],
    ['no match', 'missing', []],
  ])('%s', (_name, needle, keys) => {
    expect(rankPaletteItems(items, needle).map((item) => item.key)).toEqual(keys)
  })
})

describe('matchRange', () => {
  it.each([
    ['direct', 'Coffee Shop', 'coffee', { start: 0, end: 6 }],
    ['inside', 'Coffee Shop', 'shop', { start: 7, end: 11 }],
    ['accent-folded', 'Café', 'cafe', { start: 0, end: 4 }],
    ['missing', 'Coffee Shop', 'tea', undefined],
    ['empty', 'Coffee Shop', '  ', undefined],
  ])('%s', (_name, label, needle, expected) => {
    expect(matchRange(label, needle)).toEqual(expected)
  })
})
