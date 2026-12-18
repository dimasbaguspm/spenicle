import { describe, expect, it } from 'vitest'

import { parseDeviceMessage } from './sw-push'
import { localizeNotification, parseActions } from './sw-copy'

describe('service worker push helpers', () => {
  it('localizes known push kinds and action titles for Indonesian', () => {
    const localized = localizeNotification(
      {
        kind: 'capture_ready',
        title: 'Ready for review',
        body: 'A new item is ready for your review.',
      },
      [
        { action: 'review', title: 'Review', url: '/manage/captures/x' },
        { action: 'draft', title: 'Draft', url: '/manage/captures/x/draft' },
      ],
      'id',
    )

    expect(localized.title).toBe('Siap ditinjau')
    expect(localized.body).toBe('Item baru siap untuk kamu tinjau.')
    expect(localized.actions.map((item) => item.title)).toStrictEqual(['Tinjau', 'Draf'])
  })

  it('falls back to English copy and preserves unknown dynamic bodies', () => {
    const localized = localizeNotification(
      { kind: 'entry_posted', title: 'Entry posted', body: 'Kopi Kenangan Rp 46.000' },
      [],
      'en',
    )

    expect(localized).toEqual({
      title: 'Entry posted',
      body: 'Kopi Kenangan Rp 46.000',
      actions: [],
    })
  })

  it('accepts device preference messages and rejects unknown palettes', () => {
    expect(parseDeviceMessage({ type: 'SET_PALETTE', palette: 'kanagawa' })).toStrictEqual({
      palette: 'kanagawa',
    })
    expect(parseDeviceMessage({ type: 'SET_PALETTE', palette: 'unknown' })).toBeNull()
    expect(parseDeviceMessage({ type: 'SET_LOCALE', locale: 'id' })).toStrictEqual({
      locale: 'id',
    })
    expect(parseDeviceMessage({ type: 'SKIP_WAITING' })).toBeNull()
  })

  it('sanitizes actions to unique same-origin paths', () => {
    expect(
      parseActions([
        { action: 'view', title: 'View', url: 'https://evil.example/x' },
        { action: 'view', title: 'Duplicate', url: '/ledger/x' },
        { action: 'edit', title: 'Edit', url: '/ledger/x/edit' },
      ]),
    ).toStrictEqual([
      { action: 'view', title: 'View', url: '/settings/notifications' },
      { action: 'edit', title: 'Edit', url: '/ledger/x/edit' },
    ])
  })
})
