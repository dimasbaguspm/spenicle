import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const publicDir = join(process.cwd(), 'public')

const pngSize = (file: string): readonly [number, number] => {
  const bytes = readFileSync(join(publicDir, file))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  return [view.getUint32(16, false), view.getUint32(20, false)]
}

describe('brand assets', () => {
  it('ships one symmetric 1024 mark in the favicon', () => {
    const svg = readFileSync(join(publicDir, 'favicon.svg'), 'utf8')

    expect(svg).toContain('viewBox="0 0 1024 1024"')
    expect(svg).not.toContain('<rect')
    expect(svg).toContain('stroke="#c14f56"')
    expect(svg).toContain('stroke="#dfbe78"')
    expect(svg).toContain('stroke="#ebe5d8"')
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
})
