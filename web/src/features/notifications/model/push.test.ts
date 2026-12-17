import { afterEach, describe, expect, it } from 'vitest'

import {
  pushSupport,
  readSubscriptionRef,
  rememberSubscriptionRef,
  subscriptionMatchesKey,
  subscriptionPayload,
  urlBase64ToUint8Array,
} from './push'

const originalIsSecureContext = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
const originalUserAgent = Object.getOwnPropertyDescriptor(navigator, 'userAgent')

afterEach(() => {
  if (originalIsSecureContext === undefined) {
    Reflect.deleteProperty(window, 'isSecureContext')
  } else {
    Object.defineProperty(window, 'isSecureContext', originalIsSecureContext)
  }

  if (originalUserAgent === undefined) {
    Reflect.deleteProperty(navigator, 'userAgent')
  } else {
    Object.defineProperty(navigator, 'userAgent', originalUserAgent)
  }

  rememberSubscriptionRef(null)
})

describe('urlBase64ToUint8Array', () => {
  it('decodes unpadded and padded base64url', () => {
    expect([...urlBase64ToUint8Array('AQID')]).toEqual([1, 2, 3])
    expect([...urlBase64ToUint8Array('_-8')]).toEqual([255, 239])
    expect([...urlBase64ToUint8Array('AQ==')]).toEqual([1])
  })
})

describe('subscriptionPayload', () => {
  it('keeps the endpoint and both browser keys', () => {
    const fake = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      toJSON: () => ({ keys: { p256dh: 'p', auth: 'a' } }),
    } as unknown as PushSubscription

    expect(subscriptionPayload(fake)).toEqual({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      keys: { p256dh: 'p', auth: 'a' },
    })
  })

  it('refuses a subscription without keys', () => {
    const fake = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      toJSON: () => ({ keys: {} }),
    } as unknown as PushSubscription

    expect(() => subscriptionPayload(fake)).toThrow('push subscription is missing its keys')
  })
})

describe('subscriptionMatchesKey', () => {
  it('compares the browser key with the server public key', async () => {
    const matching = {
      options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
    } as unknown as PushSubscription
    const other = {
      options: { applicationServerKey: new Uint8Array([4, 5, 6]).buffer },
    } as unknown as PushSubscription

    await expect(subscriptionMatchesKey(matching, 'AQID')).resolves.toBe(true)
    await expect(subscriptionMatchesKey(other, 'AQID')).resolves.toBe(false)
  })
})

describe('pushSupport', () => {
  it('reports an insecure origin first', () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true })
    expect(pushSupport()).toBe('insecure')
  })

  it('asks an iPhone to install the PWA before offering push', () => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      configurable: true,
    })
    expect(pushSupport()).toBe('ios-install')
  })

  it('reports a browser without push support', () => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      configurable: true,
    })
    expect(pushSupport()).toBe('unsupported')
  })
})

describe('subscription ref storage', () => {
  it('remembers and forgets the server ref', () => {
    const values = new Map<string, string>()
    const fakeStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value)
      },
      removeItem: (key: string) => {
        values.delete(key)
      },
    }
    Object.defineProperty(window, 'localStorage', { value: fakeStorage, configurable: true })

    expect(readSubscriptionRef()).toBeNull()
    rememberSubscriptionRef('0123456789abcdef0123456789abcdef')
    expect(readSubscriptionRef()).toBe('0123456789abcdef0123456789abcdef')
    rememberSubscriptionRef(null)
    expect(readSubscriptionRef()).toBeNull()

    Reflect.deleteProperty(window, 'localStorage')
  })
})
