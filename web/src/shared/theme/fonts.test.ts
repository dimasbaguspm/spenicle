import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { defaultFont, fonts, isFontId } from './fonts'

describe('fonts', () => {
  it('publishes the eight typography choices in a stable order', () => {
    expect(fonts.map((font) => font.id)).toStrictEqual([
      'spenicle',
      'jakarta',
      'jakarta-editorial',
      'ledger',
      'journal',
      'studio',
      'clear',
      'system',
    ])
    expect(defaultFont).toBe('spenicle')
  })

  it('accepts only catalog ids', () => {
    expect(isFontId('jakarta')).toBe(true)
    expect(isFontId('jakarta-editorial')).toBe(true)
    expect(isFontId('ledger')).toBe(true)
    expect(isFontId('journal')).toBe(true)
    expect(isFontId('unknown')).toBe(false)
    expect(isFontId(null)).toBe(false)
  })

  it('lists every font in the pre-paint allowlist', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')

    for (const font of fonts) {
      expect(html).toContain(`'${font.id}'`)
    }
  })
})
