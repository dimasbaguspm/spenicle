import { afterEach, describe, expect, it } from 'vitest'

import { applyPaletteAssets, paletteAsset, paletteManifest } from './palette-assets'

afterEach(() => {
  document.head.innerHTML = ''
})

describe('palette assets', () => {
  it('swaps favicon, touch icon and manifest for the chosen palette', () => {
    document.head.innerHTML = [
      '<link rel="icon" href="/favicon.svg">',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
      '<link rel="manifest" href="/manifest.webmanifest">',
    ].join('')

    applyPaletteAssets('dracula')

    expect(document.head.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe(
      paletteAsset('dracula', 'favicon.svg'),
    )
    expect(document.head.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')).toBe(
      paletteAsset('dracula', 'apple-touch-icon.png'),
    )
    expect(document.head.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(
      paletteManifest('dracula'),
    )
  })

  it('creates missing links for a fresh document', () => {
    applyPaletteAssets('nord')

    expect(document.head.querySelectorAll('link')).toHaveLength(3)
    expect(document.head.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe(
      '/palettes/nord/favicon.svg',
    )
  })
})
