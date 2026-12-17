import { describe, expect, it } from 'vitest'

import { defaultPalette, isPaletteId, palettes } from './palettes'

describe('palettes', () => {
  it('publishes the four presets in a stable order', () => {
    expect(palettes.map((palette) => palette.id)).toStrictEqual([
      'spenicle',
      'dracula',
      'preset-a',
      'preset-b',
    ])
    expect(defaultPalette).toBe('spenicle')
  })

  it('accepts only catalog ids', () => {
    expect(isPaletteId('dracula')).toBe(true)
    expect(isPaletteId('preset-b')).toBe(true)
    expect(isPaletteId('unknown')).toBe(false)
    expect(isPaletteId(null)).toBe(false)
  })
})
