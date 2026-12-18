import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LocaleProvider, useLocale } from './locale-provider'

type LocaleApi = ReturnType<typeof useLocale>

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
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderLocale() {
  let api: LocaleApi | undefined

  function Probe() {
    api = useLocale()

    return null
  }

  render(
    <LocaleProvider>
      <Probe />
    </LocaleProvider>,
  )

  return () => {
    if (api === undefined) {
      throw new Error('LocaleProvider did not render')
    }

    return api
  }
}

describe('LocaleProvider', () => {
  it('follows another tab language change and returns to system on reset', () => {
    const api = renderLocale()

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'spenicle.locale', newValue: 'id' }))
    })
    expect(api().choice).toBe('id')
    expect(api().language).toBe('id')

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'spenicle.locale', newValue: null }))
    })
    expect(api().choice).toBe('system')
  })
})
