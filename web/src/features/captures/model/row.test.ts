import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'

import { captureRow, type CaptureLike } from './row'

const t = ((key: string) => key) as unknown as TFunction

const draft = (currency: string): string =>
  JSON.stringify({
    data: {
      merchant: 'KOPI',
      occurred_on: '2026-12-15',
      currency,
      total: '1000',
      payment_method: 'Cash',
    },
    valid: true,
  })

const capture = (currency: string): CaptureLike => ({
  ref: 'c'.repeat(32),
  kind: 'image',
  status: 'pending',
  received_at: '2026-12-15T08:00:00Z',
  draft_json: draft(currency),
})

describe('captureRow', () => {
  it('leaves the figure blank when the draft currency is not supported', () => {
    const row = captureRow(capture('XYZ'), (code) => (code === 'USD' ? 2 : 0), t, ['IDR', 'USD'])

    expect(row.figure).toBe('')
  })
})
