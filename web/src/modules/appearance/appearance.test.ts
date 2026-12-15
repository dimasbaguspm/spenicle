import { describe, expect, it } from 'vitest'

import {
  appearanceMetadata,
  fallbackIcon,
  normalizeHex,
  parseAppearance,
  resolveAppearance,
} from './appearance'

describe('normalizeHex', () => {
  it.each([
    { raw: '#b23a3f', want: '#B23A3F' },
    { raw: 'c7a', want: '#CC77AA' },
    { raw: ' #3f8a6c ', want: '#3F8A6C' },
    { raw: 'red', want: undefined },
    { raw: '#12345', want: undefined },
  ])('$raw -> $want', ({ raw, want }) => {
    expect(normalizeHex(raw)).toBe(want)
  })
})

describe('parseAppearance', () => {
  it('reads the web app appearance block and ignores unknown or invalid values', () => {
    expect(
      parseAppearance({
        appearance: { icon: 'coffee', color: '#b23a3f' },
        anotherClient: { anything: true },
      }),
    ).toStrictEqual({ icon: 'coffee', iconHash: '', color: '#B23A3F' })
    expect(parseAppearance({ appearance: { icon: 'nope', color: 'red' } })).toStrictEqual({
      icon: '',
      iconHash: '',
      color: '',
    })
    expect(parseAppearance(`{"appearance":{"icon_hash":"${'a'.repeat(64)}"}}`)).toStrictEqual({
      icon: '',
      iconHash: 'a'.repeat(64),
      color: '',
    })
    expect(parseAppearance('not json')).toStrictEqual({ icon: '', iconHash: '', color: '' })
  })

  it('writes only the set fields and prefers an uploaded icon over a preset', () => {
    expect(appearanceMetadata({ icon: 'coffee', iconHash: '', color: '#b23a3f' })).toStrictEqual({
      appearance: { icon: 'coffee', color: '#B23A3F' },
    })
    expect(
      appearanceMetadata({ icon: 'coffee', iconHash: 'b'.repeat(64), color: '' }),
    ).toStrictEqual({ appearance: { icon_hash: 'b'.repeat(64) } })
    expect(appearanceMetadata({ icon: '', iconHash: '', color: '' })).toStrictEqual({})
  })
})

describe('resolveAppearance', () => {
  it('fills a default icon by kind for an account and a monogram for a payee', () => {
    expect(fallbackIcon('asset', 'account')).toBe('wallet')
    expect(fallbackIcon(undefined, 'payee')).toBe('')
    expect(
      resolveAppearance(undefined, { entity: 'account', kind: 'expense', seed: 'a' }).icon,
    ).toBe('receipt')
    expect(resolveAppearance(undefined, { entity: 'payee', seed: 'a' }).color).toMatch(
      /^#[0-9A-F]{6}$/,
    )
  })
})
