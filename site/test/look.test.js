import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import {
  DEFAULT_LOOK,
  normalizeBase,
  parseLook,
  serializeLook,
  validateBase,
} from '../src/look.js'

test('default look is Spenicle palette, Jakarta type, Embers scene', () => {
  assert.deepEqual(parseLook('', null), DEFAULT_LOOK)
  assert.equal(DEFAULT_LOOK.palette, 'spenicle')
  assert.equal(DEFAULT_LOOK.font, 'jakarta')
  assert.equal(DEFAULT_LOOK.scene, 'embers')
  assert.equal(DEFAULT_LOOK.style, 'organic')
  assert.equal(parseLook(null, { palette: 'unknown', font: 'nope' }).palette, 'spenicle')
  assert.equal(parseLook(null, { palette: 'unknown', font: 'nope' }).font, 'jakarta')
})

test('query values win, are validated, and round-trip through serializeLook', () => {
  const query =
    '?palette=daybreak&font=jakarta-editorial&scene=snow&style=glassy&density=72&velocity=140&opacity=-5'
  const look = parseLook(query, null)

  assert.deepEqual(look, {
    palette: 'daybreak',
    font: 'jakarta-editorial',
    scene: 'snow',
    scenePicked: true,
    style: 'glassy',
    density: 72,
    velocity: 100,
    opacity: 0,
  })

  const serialized = serializeLook(look)
  assert.deepEqual(parseLook(`?${serialized}`, null), look)
})

test('stored look is used when query is absent and scenePicked survives', () => {
  const stored = JSON.stringify({
    palette: 'nord',
    font: 'ledger',
    scene: 'aurora',
    scenePicked: true,
    style: 'minimal',
    density: 10,
    velocity: 20,
    opacity: 30,
  })

  const look = parseLook('', stored)
  assert.equal(look.palette, 'nord')
  assert.equal(look.font, 'ledger')
  assert.equal(look.scene, 'aurora')
  assert.equal(look.scenePicked, true)
  assert.equal(look.style, 'minimal')
})

test('invalid stored JSON falls back to defaults', () => {
  assert.deepEqual(parseLook('', '{not json'), DEFAULT_LOOK)
})

test('base URLs are normalized and validated', () => {
  assert.equal(normalizeBase(' http://localhost:8080/// '), 'http://localhost:8080')
  assert.equal(validateBase('http://localhost:8080/'), 'http://localhost:8080')
  assert.equal(validateBase('https://ledger.example.test/prefix/'), 'https://ledger.example.test/prefix')
  assert.equal(validateBase('not a url'), null)
  assert.equal(validateBase(''), null)
  assert.equal(validateBase('http://'), null)
})

test('theme catalogs stay aligned with the app', () => {
  const paletteSource = readFileSync(new URL('../../web/src/shared/theme/palettes.ts', import.meta.url), 'utf8')
  const fontSource = readFileSync(new URL('../../web/src/shared/theme/fonts.ts', import.meta.url), 'utf8')
  const sceneSource = readFileSync(new URL('../../web/src/shared/theme/atmosphere.ts', import.meta.url), 'utf8')

  assert.equal(matches(paletteSource, /id: '[^']+'/g), 24)
  assert.equal(matches(fontSource, /id: '[^']+'/g), 8)
  assert.equal(matches(sceneSource, /\{ id: '[^']+', category:/g), 29)
  assert.deepEqual([...sceneSource.matchAll(/sceneStyleIds: readonly SceneStyleId\[\] = \[([^\]]+)\]/g)][0][1].match(/'/g).length, 8)
})

function matches(source, pattern) {
  return (source.match(pattern) ?? []).length
}
