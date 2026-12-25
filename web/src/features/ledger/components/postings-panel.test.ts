import { describe, expect, it } from 'vitest'

import { postingFigure } from './postings-panel'

describe('postingFigure', () => {
  it('formats a foreign posting at its own currency units', () => {
    expect(
      postingFigure(
        { amount_minor: '1000' },
        { currency: 'USD', units: 2, unitsOf: (code) => (code === 'USD' ? 2 : 0) },
      ),
    ).toBe('10.00')
  })
})
