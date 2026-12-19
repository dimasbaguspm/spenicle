import assert from 'node:assert/strict'
import test from 'node:test'

import { slides } from '../src/previews.js'

const forbidden = /[—·→←−⌘]/

test('preview slides cover desktop features in both languages', () => {
  assert.ok(slides.length >= 7, `expected at least 7 slides, got ${slides.length}`)

  for (const slide of slides) {
    assert.match(slide.image, /\.webp$/)
    for (const lang of ['en', 'id']) {
      assert.ok(slide[lang]?.title?.trim(), `${slide.id} ${lang} title`)
      assert.ok(slide[lang]?.description?.trim(), `${slide.id} ${lang} description`)
      assert.doesNotMatch(slide[lang].title, forbidden)
      assert.doesNotMatch(slide[lang].description, forbidden)
    }
  }

  assert.equal(new Set(slides.map((slide) => slide.image)).size, slides.length)
})
