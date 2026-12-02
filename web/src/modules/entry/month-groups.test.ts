import { describe, expect, it } from 'vitest'

import { monthGroups } from './month-groups'
import type { EntryRow } from './row'

const row = (iso: string, baseMinor: string): EntryRow => ({
  ref: iso.replaceAll('-', '').padEnd(32, '0'),
  iso,
  day: iso,
  title: '',
  note: '',
  category: '',
  account: '',
  counterparty: '',
  amount: '',
  baseMinor,
  outgoing: true,
  isReversed: false,
  isReconciled: false,
  isPair: false,
  kind: 'asset',
  source: 'manual',
})

describe('monthGroups', () => {
  it('breaks the register where the month does, and adds each month up', () => {
    const groups = monthGroups(
      [row('2026-03-31', '-1000'), row('2026-03-02', '-2500'), row('2026-02-28', '5000')],
      'en',
    )

    expect(groups.map((group) => [group.key, group.count, group.total])).toEqual([
      ['2026-03', 2, -3500n],
      ['2026-02', 1, 5000n],
    ])
    expect(groups[0]?.label).toBe('March 2026')
  })

  it('returns nothing for a register with nothing in it', () => {
    expect(monthGroups([], 'en')).toEqual([])
  })

  it('names the month in the language it was asked for', () => {
    const tests: { language: string; want: string }[] = [
      { language: 'en', want: 'March 2026' },
      { language: 'id', want: 'Maret 2026' },
    ]

    const wrong = tests.filter(
      (test) => monthGroups([row('2026-03-02', '-1000')], test.language)[0]?.label !== test.want,
    )

    expect(wrong).toStrictEqual([])
  })
})
