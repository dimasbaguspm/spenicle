import { describe, expect, it } from 'vitest'

import { manageGroups } from './groups'

describe('manage hub groups', () => {
  const items = manageGroups.flatMap((group) => group.items)

  it('gives every item its own icon', () => {
    const icons = items.map((item) => item.Icon)

    expect(new Set(icons).size).toBe(items.length)
  })

  it('gives every item its own destination', () => {
    const destinations = items.map((item) => item.to)

    expect(new Set(destinations).size).toBe(items.length)
  })

  it('keeps the settings screens flat under manage', () => {
    const destinations = new Set<string>(items.map((item) => item.to))

    for (const path of [
      '/manage/activity',
      '/manage/appearance',
      '/manage/language',
      '/manage/font',
      '/manage/notifications',
      '/manage/password',
      '/manage/integrations',
    ]) {
      expect(destinations.has(path)).toBe(true)
    }
  })

  it('includes the sign-out-free tour entry and the existing destinations', () => {
    const destinations = new Set<string>(items.map((item) => item.to))

    expect(destinations.has('/welcome')).toBe(true)
    expect(destinations.has('/manage/accounts')).toBe(true)
    expect(destinations.has('/manage/access')).toBe(true)
  })
})
