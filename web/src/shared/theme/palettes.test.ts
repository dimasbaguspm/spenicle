import { describe, expect, it } from 'vitest'

import { defaultPalette, isPaletteId, palettes } from './palettes'

describe('palettes', () => {
  it('publishes the eight presets in a stable order', () => {
    expect(palettes.map((palette) => palette.id)).toStrictEqual([
      'spenicle',
      'dracula',
      'catppuccin',
      'gruvbox',
      'nord',
      'solarized',
      'rose-pine',
      'tokyo-night',
    ])
    expect(defaultPalette).toBe('spenicle')
  })

  it('accepts only catalog ids', () => {
    expect(isPaletteId('dracula')).toBe(true)
    expect(isPaletteId('gruvbox')).toBe(true)
    expect(isPaletteId('unknown')).toBe(false)
    expect(isPaletteId(null)).toBe(false)
  })
})
