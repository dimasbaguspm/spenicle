import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FontProvider, useFont } from './font-provider'

type FontApi = ReturnType<typeof useFont>

function renderFont() {
  let api: FontApi | undefined

  function Probe() {
    api = useFont()

    return null
  }

  render(
    <FontProvider>
      <Probe />
    </FontProvider>,
  )

  return () => {
    if (api === undefined) {
      throw new Error('FontProvider did not render')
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
  delete document.documentElement.dataset.font
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('FontProvider', () => {
  it('defaults to Spenicle and paints data-font', () => {
    const api = renderFont()

    expect(api().font).toBe('spenicle')
    expect(document.documentElement.dataset.font).toBe('spenicle')
  })

  it('reads a stored font and persists a new one', () => {
    window.localStorage.setItem('spenicle.font', 'journal')
    const api = renderFont()

    expect(api().font).toBe('journal')
    expect(document.documentElement.dataset.font).toBe('journal')

    act(() => {
      api().setFont('ledger')
    })

    expect(window.localStorage.getItem('spenicle.font')).toBe('ledger')
    expect(document.documentElement.dataset.font).toBe('ledger')
  })

  it('falls back to the default when storage holds an unknown id', () => {
    window.localStorage.setItem('spenicle.font', 'missing-font')
    const api = renderFont()

    expect(api().font).toBe('spenicle')
  })

  it('follows another tab font change and reset', () => {
    const api = renderFont()

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'spenicle.font', newValue: 'journal' }),
      )
    })
    expect(api().font).toBe('journal')
    expect(document.documentElement.dataset.font).toBe('journal')

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'spenicle.font', newValue: null }))
    })
    expect(api().font).toBe('spenicle')
  })
})
