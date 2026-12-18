import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { iconByKey, iconPresets } from './catalog'

describe('icon preset catalog', () => {
  it('keys every preset uniquely and keeps every bundled Pepe icon on disk', () => {
    const keys = iconPresets.map((preset) => preset.key)
    expect(new Set(keys).size).toBe(keys.length)
    const pepe = iconPresets.filter((preset) => preset.group === 'pepe')
    expect(pepe).toHaveLength(12)
    for (const preset of pepe) {
      expect(iconByKey.get(preset.key)).toBe(preset)
      expect(preset.src).toMatch(/^\/appearance\/pepe\/pepe-[a-z-]+\.svg$/)
      expect(existsSync(resolve('public', preset.src?.slice(1) ?? ''))).toBe(true)
    }
  })
})
