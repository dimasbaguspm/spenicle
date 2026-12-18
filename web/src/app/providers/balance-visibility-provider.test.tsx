import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BalanceVisibilityProvider, useBalanceVisibility } from './balance-visibility-provider'

type VisibilityApi = ReturnType<typeof useBalanceVisibility>

function renderVisibility() {
  let api: VisibilityApi | undefined

  function Probe() {
    api = useBalanceVisibility()

    return null
  }

  render(
    <BalanceVisibilityProvider>
      <Probe />
    </BalanceVisibilityProvider>,
  )

  return () => {
    if (api === undefined) {
      throw new Error('BalanceVisibilityProvider did not render')
    }

    return api
  }
}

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

describe('BalanceVisibilityProvider', () => {
  it('defaults to visible balances', () => {
    const api = renderVisibility()

    expect(api().hidden).toBe(false)
  })

  it('toggles hidden state and persists it per browser', () => {
    const api = renderVisibility()

    act(() => {
      api().toggle()
    })
    expect(api().hidden).toBe(true)
    expect(window.localStorage.getItem('spenicle.balances-hidden')).toBe('yes')

    act(() => {
      api().toggle()
    })
    expect(api().hidden).toBe(false)
    expect(window.localStorage.getItem('spenicle.balances-hidden')).toBeNull()
  })

  it('restores a stored hidden state', () => {
    window.localStorage.setItem('spenicle.balances-hidden', 'yes')
    const api = renderVisibility()

    expect(api().hidden).toBe(true)
  })

  it('follows another tab privacy toggle', () => {
    const api = renderVisibility()

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'spenicle.balances-hidden', newValue: 'yes' }),
      )
    })
    expect(api().hidden).toBe(true)

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'spenicle.balances-hidden', newValue: null }),
      )
    })
    expect(api().hidden).toBe(false)
  })
})
