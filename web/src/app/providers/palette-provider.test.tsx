import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PaletteProvider, usePalette } from './palette-provider'

type PaletteApi = ReturnType<typeof usePalette>

function renderPalette() {
  let api: PaletteApi | undefined

  function Probe() {
    api = usePalette()

    return null
  }

  render(
    <PaletteProvider>
      <Probe />
    </PaletteProvider>,
  )

  return () => {
    if (api === undefined) {
      throw new Error('PaletteProvider did not render')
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
  delete document.documentElement.dataset.palette
  delete document.documentElement.dataset.theme
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('PaletteProvider', () => {
  it('defaults to Spenicle and paints data-palette only', () => {
    const api = renderPalette()

    expect(api().palette).toBe('spenicle')
    expect(document.documentElement.dataset.palette).toBe('spenicle')
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('reads a stored palette and persists a new one', () => {
    window.localStorage.setItem('spenicle.palette', 'gruvbox')
    const api = renderPalette()

    expect(api().palette).toBe('gruvbox')
    expect(document.documentElement.dataset.palette).toBe('gruvbox')

    act(() => {
      api().setPalette('catppuccin')
    })

    expect(window.localStorage.getItem('spenicle.palette')).toBe('catppuccin')
    expect(document.documentElement.dataset.palette).toBe('catppuccin')
  })

  it('falls back to the default palette when storage holds an unknown id', () => {
    window.localStorage.setItem('spenicle.palette', 'missing-theme')
    const api = renderPalette()

    expect(api().palette).toBe('spenicle')
  })

  it('follows another tab palette change and reset', () => {
    const api = renderPalette()

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'spenicle.palette', newValue: 'dracula' }),
      )
    })
    expect(api().palette).toBe('dracula')
    expect(document.documentElement.dataset.palette).toBe('dracula')

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'spenicle.palette', newValue: null }))
    })
    expect(api().palette).toBe('spenicle')
  })
})
