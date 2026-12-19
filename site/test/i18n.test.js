import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { LANGUAGES, META, detect, translate, translations } from '../src/i18n.js'

const forbidden = /[—·→←−⌘]/

test('id catalog has a non-empty translation for every key and no slop glyphs', () => {
  const keys = Object.keys(translations.id)
  assert.ok(keys.length > 100, `expected a full catalog, got ${keys.length} keys`)

  for (const key of keys) {
    const value = translations.id[key]
    assert.equal(typeof value, 'string', key)
    assert.ok(value.trim().length > 0, key)
    assert.doesNotMatch(key, forbidden, key)
    assert.doesNotMatch(value, forbidden, `${key} -> ${value}`)
  }
})

test('every visible text node in index.html is translated', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'))
  const stripped = body
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<pre[\s\S]*?<\/pre>/g, '')
    .replace(/<div class="lang-menu"[\s\S]*?<\/div>/g, '')
    .replace(/<[^>]+>/g, '\u0001')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')

  const missing = []
  for (const raw of stripped.split('\u0001')) {
    const text = raw.replace(/\s+/g, ' ').trim()
    if (text === '' || /^[\d.,/:-]+$/.test(text) || /^\d+$/.test(text)) {
      continue
    }
    if (translations.id[text] === undefined) {
      missing.push(text)
    }
  }
  assert.deepEqual(missing, [])
})

test('every visible text node in api.html is translated', () => {
  const html = readFileSync(new URL('../api.html', import.meta.url), 'utf8')
  const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'))
  const stripped = body
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<pre[\s\S]*?<\/pre>/g, '')
    .replace(/<div class="lang-menu"[\s\S]*?<\/div>/g, '')
    .replace(/<[^>]+>/g, '\u0001')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')

  const missing = []
  for (const raw of stripped.split('\u0001')) {
    const text = raw.replace(/\s+/g, ' ').trim()
    if (text === '' || /^[\d.,/:-]+$/.test(text) || /^\d+$/.test(text)) {
      continue
    }
    if (translations.id[text] === undefined) {
      missing.push(text)
    }
  }
  assert.deepEqual(missing, [])
})

test('language detection follows query, stored choice, then device languages', () => {
  assert.deepEqual(LANGUAGES, ['en', 'id'])
  assert.equal(detect('?lang=id', null, ['en-US']), 'id')
  assert.equal(detect('?lang=en', 'id', ['id-ID']), 'en')
  assert.equal(detect('', 'id', ['en-US']), 'id')
  assert.equal(detect('', null, ['id-ID']), 'id')
  assert.equal(detect('', null, ['fr-FR', 'en-US']), 'en')
  assert.equal(detect('?lang=fr', 'garbage', []), 'en')
})

test('translate falls back to the original and META is localized', () => {
  assert.equal(translate('Product', 'en'), 'Product')
  assert.equal(translate('Product', 'id'), 'Produk')
  assert.equal(translate('never translated', 'id'), 'never translated')
  assert.match(META.id.title, /Spenicle/)
  assert.match(META.id.description, /komputer/i)
})
