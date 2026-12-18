import type { PaletteId } from './palettes'

export function paletteAsset(palette: PaletteId, file: string): string {
  return `/palettes/${palette}/${file}`
}

export function paletteManifest(palette: PaletteId): string {
  return paletteAsset(palette, 'manifest.webmanifest')
}

function upsertLink(rel: string, href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)

  if (link === null) {
    link = document.createElement('link')
    link.rel = rel
    document.head.appendChild(link)
  }

  if (link.getAttribute('href') !== href) {
    link.setAttribute('href', href)
  }
}

/** Keep the browser tab, the installed manifest and the touch icon on the chosen palette. */
export function applyPaletteAssets(palette: PaletteId): void {
  if (typeof document === 'undefined') {
    return
  }

  upsertLink('icon', paletteAsset(palette, 'favicon.svg'))
  upsertLink('apple-touch-icon', paletteAsset(palette, 'apple-touch-icon.png'))
  upsertLink('manifest', paletteManifest(palette))
}
