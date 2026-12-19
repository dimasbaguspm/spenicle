import { describe, expect, it } from 'vitest'

import { defaultLedgerView, isLedgerView, ledgerViews } from './view'

describe('ledger views', () => {
  it('offers list and compact layouts with list as the default', () => {
    expect(ledgerViews).toStrictEqual(['register', 'compact'])
    expect(defaultLedgerView).toBe('register')
  })

  it('accepts only known view ids', () => {
    expect(isLedgerView('cards')).toBe(false)
    expect(isLedgerView('compact')).toBe(true)
    expect(isLedgerView('table')).toBe(false)
    expect(isLedgerView(null)).toBe(false)
  })
})
