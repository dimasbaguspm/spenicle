import { describe, expect, it } from 'vitest'

import { focusScreenHeadline } from './route-focus'

describe('focusScreenHeadline', () => {
  it('lands on the name of the screen that arrived', () => {
    document.body.innerHTML = '<main id="content"><h1>Register</h1></main>'

    focusScreenHeadline(document)

    expect(document.activeElement?.tagName).toBe('H1')
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1')
  })

  it('lands on the column when the heading has not arrived yet', () => {
    document.body.innerHTML = '<main id="content"><p>loading</p></main>'

    focusScreenHeadline(document)

    expect(document.activeElement?.id).toBe('content')
  })

  it('says nothing about a document with no shell in it', () => {
    document.body.innerHTML = '<div>no column here</div>'

    expect(() => {
      focusScreenHeadline(document)
    }).not.toThrow()
  })
})
