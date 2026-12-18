import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { palettes } from './palettes'

const publicDir = join(process.cwd(), 'public')

const pngSize = (file: string): readonly [number, number] => {
  const bytes = readFileSync(join(publicDir, file))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  return [view.getUint32(16, false), view.getUint32(20, false)]
}

const pngColorType = (file: string): number => readFileSync(join(publicDir, file))[25] ?? -1

describe('brand assets', () => {
  it('ships one symmetric 1024 mark in the favicon', () => {
    const svg = readFileSync(join(publicDir, 'favicon.svg'), 'utf8')

    expect(svg).toContain('viewBox="0 0 1024 1024"')
    expect(svg).not.toContain('<rect')
    expect(svg).toContain('stroke="#c04a50"')
    expect(svg).toContain('stroke="#e0c078"')
    expect(svg).toContain('stroke="#ece6d8"')
    expect(svg).toContain('rotate(180 512 512)')
    expect(svg).toContain('cx="512" cy="512"')
    expect(svg.match(/stroke-width="64\.6"/g)).toHaveLength(3)
    expect(svg.match(/<path /g)).toHaveLength(3)
  })

  const sizes = [
    ['icon-192.png', 192, 192],
    ['icon-512.png', 512, 512],
    ['icon-maskable-512.png', 512, 512],
    ['apple-touch-icon.png', 180, 180],
    ['badge-96.png', 96, 96],
  ] as const

  it.each(sizes)('%s is %ix%i', (file, width, height) => {
    expect(pngSize(file)).toEqual([width, height])
  })

  for (const file of [
    'icon-192.png',
    'icon-512.png',
    'icon-maskable-512.png',
    'apple-touch-icon.png',
  ]) {
    it(`root ${file} is opaque RGB`, () => {
      expect(pngColorType(file)).toBe(2)
    })
  }

  it('ships a root manifest with a stable identity and opaque installed icons', () => {
    const manifest = JSON.parse(readFileSync(join(publicDir, 'manifest.webmanifest'), 'utf8')) as {
      id?: string
      scope?: string
      icons: { src: string }[]
    }

    expect(manifest.id).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.icons.map((icon) => icon.src)).toStrictEqual([
      '/icon-192.png',
      '/icon-512.png',
      '/icon-maskable-512.png',
    ])
  })

  it.each(palettes.map((palette) => palette.id))(
    '%s has its own palette icon set and manifest',
    (id) => {
      const dir = join(publicDir, 'palettes', id)
      const favicon = readFileSync(join(dir, 'favicon.svg'), 'utf8')
      const manifest = JSON.parse(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8')) as {
        id?: string
        scope?: string
        icons: { src: string }[]
      }

      expect(favicon).toContain('viewBox="0 0 1024 1024"')
      expect(favicon).not.toContain('<rect')
      expect(manifest.id).toBe('/')
      expect(manifest.scope).toBe('/')
      expect(manifest.icons.map((icon) => icon.src)).toStrictEqual([
        `/palettes/${id}/icon-192.png`,
        `/palettes/${id}/icon-512.png`,
        `/palettes/${id}/icon-maskable-512.png`,
      ])

      for (const [file, width, height] of [
        ['icon-192.png', 192, 192],
        ['icon-512.png', 512, 512],
        ['icon-maskable-512.png', 512, 512],
        ['apple-touch-icon.png', 180, 180],
        ['badge-96.png', 96, 96],
      ] as const) {
        const bytes = readFileSync(join(dir, file))
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

        expect([view.getUint32(16, false), view.getUint32(20, false)]).toEqual([width, height])
        // installed icons are opaque RGB; the notification badge stays transparent RGBA
        expect(bytes[25]).toBe(file === 'badge-96.png' ? 6 : 2)
      }
    },
  )

  it('gives every palette a distinct icon colourway', () => {
    const favicons = palettes.map((palette) =>
      readFileSync(join(publicDir, 'palettes', palette.id, 'favicon.svg'), 'utf8'),
    )

    expect(new Set(favicons).size).toBe(palettes.length)
  })
})
