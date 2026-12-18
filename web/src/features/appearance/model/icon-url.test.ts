import { describe, expect, it } from 'vitest'

import { validIconUrl } from './icon-url'

describe('validIconUrl', () => {
  it.each([
    { name: 'https link', raw: 'https://example.com/icon.png', want: true },
    { name: 'http link with spaces', raw: ' http://example.com/a.svg ', want: true },
    { name: 'ftp refused', raw: 'ftp://example.com/icon.png', want: false },
    { name: 'relative refused', raw: '/icon.png', want: false },
    { name: 'credentials refused', raw: 'https://u:p@example.com/icon.png', want: false },
    { name: 'empty refused', raw: '  ', want: false },
    { name: 'too long refused', raw: `https://example.com/${'a'.repeat(2048)}`, want: false },
  ])('$name', ({ raw, want }) => {
    expect(validIconUrl(raw)).toBe(want)
  })
})
