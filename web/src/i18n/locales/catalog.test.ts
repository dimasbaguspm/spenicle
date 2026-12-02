import { describe, expect, it } from 'vitest'

import { languageFromDevice } from '..'
import { en } from './en'
import { id } from './id'

type Leaf = { key: string; value: string }

const leaves = (node: unknown, prefix = ''): Leaf[] => {
  if (typeof node !== 'object' || node === null) {
    return []
  }

  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [{ key: `${prefix}${key}`, value }]
      : leaves(value, `${prefix}${key}.`),
  )
}

/**
 * `fallbackLng` is what makes this test necessary: an Indonesian key that was never written renders
 * the English one, which looks finished and is not. The catalog is the contract, so the two files
 * are compared key for key.
 */
describe('the two catalogs', () => {
  const english = leaves(en)
  const indonesian = leaves(id)

  it('carry the same keys, bar the plural forms Indonesian does not inflect', () => {
    // `en` declares `_one` and `_other`; `id` declares `_other` alone, so a singular suffix is the
    // only key allowed to differ — see `shape.ts`
    const expected = english
      .map((leaf) => leaf.key)
      .filter((key) => !key.endsWith('_one'))
      .toSorted()

    expect(indonesian.map((leaf) => leaf.key).toSorted()).toStrictEqual(expected)
  })

  it('leave no message empty and none still holding a key', () => {
    const broken = [...english, ...indonesian].filter(
      (leaf) => leaf.value.trim() === '' || leaf.value === leaf.key,
    )

    expect(broken).toStrictEqual([])
  })
})

describe('languageFromDevice', () => {
  it('reads every tag that means Indonesian, and nothing else', () => {
    const tests: [string, 'en' | 'id'][] = [
      ['id-ID', 'id'],
      ['id', 'id'],
      ['in', 'id'],
      ['IN-id', 'id'],
      ['en-US', 'en'],
      ['en', 'en'],
      ['nl-NL', 'en'],
      ['', 'en'],
    ]

    const wrong = tests.filter(([tag, want]) => languageFromDevice(tag) !== want)

    expect(wrong).toStrictEqual([])
  })
})
