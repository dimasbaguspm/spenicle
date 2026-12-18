import { describe, expect, it } from 'vitest'

import { defaultLedgerView, isLedgerView, ledgerViews } from './view'

describe('ledger views', () => {
  it('offers list, compact and card layouts with list as the default', () => {
    expect(ledgerViews).toStrictEqual(['register', 'compact', 'cards'])
    expect(defaultLedgerView).toBe('register')
  })

  it('accepts only known view ids', () => {
    expect(isLedgerView('cards')).toBe(true)
    expect(isLedgerView('compact')).toBe(true)
    expect(isLedgerView('table')).toBe(false)
    expect(isLedgerView(null)).toBe(false)
  })
})
