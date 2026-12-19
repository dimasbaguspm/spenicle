import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { defaultPalette, isPaletteId, palettes } from './palettes'

describe('palettes', () => {
  it('publishes every preset in a stable order', () => {
    expect(palettes.map((palette) => palette.id)).toStrictEqual([
      'spenicle',
      'dracula',
      'catppuccin',
      'gruvbox',
      'nord',
      'solarized',
      'rose-pine',
      'tokyo-night',
      'kanagawa',
      'everforest',
      'monokai',
      'ayu',
      'snowfall',
      'rainfall',
      'terracotta',
      'daybreak',
      'afterglow',
      'midnight',
      'moonlit',
      'meadow',
      'riviera',
      'cinder',
      'velvet',
      'harbor',
    ])
    expect(defaultPalette).toBe('spenicle')
  })

  it('accepts only catalog ids', () => {
    expect(isPaletteId('dracula')).toBe(true)
    expect(isPaletteId('gruvbox')).toBe(true)
    expect(isPaletteId('unknown')).toBe(false)
    expect(isPaletteId(null)).toBe(false)
  })

  it('gives every palette its own atmosphere scene and pre-paint allowlist entry', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')

    expect(new Set(palettes.map((palette) => palette.scene)).size).toBe(palettes.length)

    for (const palette of palettes) {
      expect(html).toContain(`'${palette.id}'`)
    }
  })

  it('carries the manifest link before the pre-paint palette swap', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
    const manifest = html.indexOf('<link rel="manifest" href="/manifest.webmanifest" />')
    const script = html.indexOf('<script>')

    expect(manifest).toBeGreaterThan(-1)
    expect(script).toBeGreaterThan(manifest)
    expect(html).toContain('link[rel="manifest"]')
    expect(html).toContain("'/palettes/' + palette + '/manifest.webmanifest'")
  })
})
