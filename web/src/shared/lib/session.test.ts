import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { adoptGoogleReturn, hasSession, markSession } from './session'

let storage = new Map<string, string>()

beforeEach(() => {
  storage = new Map<string, string>()
  const fakeStorage = {
    get length() {
      return storage.size
    },
    clear() {
      storage.clear()
    },
    getItem(key: string) {
      return storage.get(key) ?? null
    },
    key(index: number) {
      return [...storage.keys()][index] ?? null
    },
    removeItem(key: string) {
      storage.delete(key)
    },
    setItem(key: string, value: string) {
      storage.set(key, value)
    },
  } satisfies Storage
  Object.defineProperty(window, 'localStorage', { configurable: true, value: fakeStorage })
  vi.stubGlobal('localStorage', fakeStorage)
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('adoptGoogleReturn', () => {
  it('marks the browser signed in and removes the marker from the URL', () => {
    window.history.replaceState(null, '', '/?google=signed-in&from=mail#top')

    adoptGoogleReturn()

    expect(hasSession()).toBe(true)
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe(
      '/?from=mail#top',
    )
  })

  it('leaves a sign-in error and an empty stored session alone', () => {
    window.history.replaceState(null, '', '/?google=failed')

    adoptGoogleReturn()

    expect(hasSession()).toBe(false)
    expect(`${window.location.pathname}${window.location.search}`).toBe('/?google=failed')
  })

  it('clears a remembered session when a Google login returns unlinked', () => {
    markSession()
    window.history.replaceState(null, '', '/?google=unlinked')

    adoptGoogleReturn()

    expect(hasSession()).toBe(false)
    expect(`${window.location.pathname}${window.location.search}`).toBe('/?google=unlinked')
  })

  it('keeps a remembered session when a link attempt fails on the Google page', () => {
    markSession()
    window.history.replaceState(null, '', '/manage/access/google?google=denied')

    adoptGoogleReturn()

    expect(hasSession()).toBe(true)
  })

  it('does nothing for other queries when a session is already remembered', () => {
    markSession()
    window.history.replaceState(null, '', '/?google=linked')

    adoptGoogleReturn()

    expect(hasSession()).toBe(true)
    expect(`${window.location.pathname}${window.location.search}`).toBe('/?google=linked')
  })
})
